const assert = require("node:assert/strict");
const test = require("node:test");
const { sourceModule } = require("./helpers/sourceModule.cjs");

const defaultQuery = { category: "All", search: "", onSaleOnly: true, sort: "deals",
  preferredStoreIds: [], filterStores: false };
function service(rpc, listProducts = async () => { throw Error("Unexpected full catalog request"); }) {
  const { listHomeCatalogPage } = sourceModule("src/services/marketData/homePage.ts", {
    "../../utils/homeProductSort": { sortHomeProducts: (items) => items },
    "../supabaseClient": { hasSupabaseEnv: true, supabase: { rpc } },
    "./priceSummaries": { productPriceSummary: (row) => row },
    "./products": { listProducts, normalizeProductSearch: (s) => s.trim(),
      marketProductWithPrices: (p, sale, favorite) => ({ id: p.id, sale, favorite }) },
  });
  return listHomeCatalogPage;
}

test("home forwards the opaque price cursor and keeps total, categories and favorite prices", async () => {
  const cursor = { store: 1, value: "1e+100", name: "우유", id: "milk" };
  const fetch = service(async (name, args) => {
    assert.equal(name, "list_home_catalog_page");
    assert.deepEqual(Array.from(args.p_store_ids), ["near"]);
    assert.equal(args.p_after, cursor);
    assert.equal(args.p_filter_stores, true);
    assert.equal(args.p_limit, 24);
    return { data: { items: [{ id: "other", sale: { current_price: 4 }, preferred: { current_price: 5 } }],
      categories: ["Snacks", "Dairy"], total: 32, next: null }, error: null };
  });
  const result = await fetch({ ...defaultQuery, preferredStoreIds: ["near"], filterStores: true }, cursor, 24);
  assert.equal(result.products[0].sale.current_price, 4);
  assert.equal(result.products[0].favorite.current_price, 5);
  assert.equal(result.total, 32);
  assert.deepEqual(Array.from(result.categories), ["Dairy", "Snacks"]);
  assert.equal(result.next, null);
});

test("an empty filtered page includes categories without a second catalog request", async () => {
  const calls = [];
  const fetch = service(async (name, args) => {
    calls.push([name, args.p_category]);
    return { data: { items: [], categories: ["Produce", "Dairy"], total: 0, next: null }, error: null };
  });
  const result = await fetch({ ...defaultQuery, category: "Snacks" }, null, 24);
  assert.deepEqual(calls, [["list_home_catalog_page", "Snacks"]]);
  assert.equal(result.products.length, 0);
  assert.deepEqual(Array.from(result.categories), ["Dairy", "Produce"]);
});

test("older databases retain local pagination and store filtering; transient errors remain retriable", async () => {
  let rpcCalls = 0;
  const fetch = service(async () => {
    rpcCalls++;
    return { error: { code: "PGRST202" } };
  }, async () => ({ data: [
    { id: "a", category: "Dairy", preferred_store_id: "store" },
    { id: "b", category: "Dairy", preferred_store_id: "other" },
    { id: "c", category: "Dairy", preferred_store_id: "store" },
    { id: "d", category: "Snacks", preferred_store_id: "store" },
  ], error: null }));
  const query = { ...defaultQuery, category: "Dairy", filterStores: true, preferredStoreIds: ["store"] };
  const first = await fetch(query, null, 1);
  const second = await fetch(query, first.next, 1);
  assert.deepEqual(Array.from(first.categories), ["Dairy", "Snacks"]);
  assert.equal(first.total, 2);
  assert.equal(first.products[0].id, "a");
  assert.equal(second.products[0].id, "c");
  assert.equal(second.next, null);
  assert.equal(rpcCalls, 1);
  await assert.rejects(service(async () => ({ error: { code: "503", message: "offline" } }))(query, null, 6), /offline/);
});
