const assert = require("node:assert/strict");
const test = require("node:test");
const { sourceModule } = require("./helpers/sourceModule.cjs");

const defaultQuery = { category: "All", search: "", onSaleOnly: true, sort: "deals",
  preferredStoreIds: [], filterStores: false };
function service(rpc, listProducts = async () => { throw Error("Unexpected full catalog request"); }) {
  const { listHomeCatalogPage } = sourceModule("src/services/marketData/homePage.ts", {
    "../../utils/catalogSearch": sourceModule("src/utils/catalogSearch.ts", {}),
    "../../utils/homeProductSort": sourceModule("src/utils/homeProductSort.ts", {
      "./productNames": sourceModule("src/utils/productNames.ts", {}),
    }),
    "../supabaseClient": { hasSupabaseEnv: true, supabase: { rpc } },
    "./priceSummaries": { productPriceSummary: (row) => row },
    "./products": { listProducts, normalizeProductSearch: (s) => s.trim(),
      marketProductWithPrices: (p, sale, favorite) => ({ ...p, sale, favorite }) },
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
  assert.deepEqual(Array.from(result.categories), ["Produce", "Dairy"]);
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

const row = (name, category = "Produce") => ({ id: name, english_name: name, korean_name: "", category });
test("search prioritizes food and exact names before unrelated compounds and keeps the server cursor", async () => {
  const cursor = { store: 1, value: "1e+100", name: "Gala Apple", id: "fruit" };
  const items = [row("Applewood Butane Gas", "Houseware"), row("Gala Apple"), row("Apple"), row("Apple (5 lb)")];
  let calls = 0;
  const fetch = service(async (_, args) => {
    calls++;
    if (calls === 2) assert.equal(args.p_after, cursor);
    return { data: { items: calls === 1 ? items : [row("Red Apple")], total: 5, categories: [], next: calls === 1 ? cursor : null } };
  });
  const query = { ...defaultQuery, search: "apple", onSaleOnly: false };
  const p1 = await fetch(query, null, 2);
  assert.deepEqual(Array.from(p1.products, r => r.id), ["Apple", "Apple (5 lb)"]);
  const p2 = await fetch(query, p1.next, 2);
  assert.deepEqual(Array.from(p2.products, r => r.id), ["Gala Apple", "Applewood Butane Gas"]);
  assert.equal(calls, 1);
  const p3 = await fetch(query, p2.next, 2);
  assert.equal(p3.products[0].id, "Red Apple");
  assert.equal(p3.next, null);
});

test("when literal query has no matches, reversed terms retain filters on every page", async () => {
  const calls = [];
  const fetch = service(async (_, args) => {
    calls.push(args.p_search);
    assert.equal(args.p_search, args.p_input);
    assert.equal(args.p_filter_stores, true);
    assert.equal(args.p_category, "Produce");
    const items = args.p_search === "peeled garlic" ? [row(args.p_after ? "Other Peeled Garlic" : "Peeled Garlic (5 lb)")] : [];
    return { data: { items, total: items.length ? 2 : 0, categories: [], next: items.length && !args.p_after ? { id: "a" } : null } };
  });
  const query = { ...defaultQuery, search: "garlic peeled", filterStores: true, category: "Produce" };
  const result = await fetch(query, null, 1);
  assert.equal(result.total, 2);
  assert.equal(result.products[0].id, "Peeled Garlic (5 lb)");
  assert.equal((await fetch(query, result.next, 1)).next, null);
  assert.deepEqual(calls, ["garlic peeled", "peeled garlic", "peeled garlic"]);
});

test("home without sales prioritizes fresh food, but explicit price sorting preserves server order", async () => {
  const items = [row("Mini fridge", "Appliance"), row("Organic milk", "Dairy"), row("Apple")];
  const fetch = service(async () => ({ data: { items, total: 3, next: null, categories: ["Appliance", "Dairy", "Produce"] } }));
  const query = { ...defaultQuery, onSaleOnly: false };
  const browse = await fetch(query, null, 6);
  assert.deepEqual(Array.from(browse.products, r => r.id), ["Apple", "Organic milk", "Mini fridge"]);
  assert.deepEqual(Array.from(browse.categories), ["Produce", "Dairy", "Appliance"]);
  const selected = await fetch({ ...query, category: "Produce" }, null, 6);
  assert.deepEqual(Array.from(selected.categories), Array.from(browse.categories));
  const priced = await fetch({ ...query, sort: "lowestPrice" }, null, 6);
  assert.equal(priced.products[0].id, "Mini fridge");
});

test("Produce and Meat variants merge sorted pages without dropping an alias-only search", async () => {
  for (const category of ["Produce", "Meat"]) {
    const upper = category.toUpperCase();
    const prices = { [category]: [1, 2, 4, 9, 10], [upper]: [3, 5, 6, 7, 8] };
    const fetch = service(async (_, args) => {
      const categories = args.p_search ? [upper] : [category, upper];
      const rows = categories.includes(args.p_category) ? prices[args.p_category] : [];
      const start = args.p_after?.offset ?? 0;
      const end = start + args.p_limit;
      const items = rows.slice(start, end).map(n => ({
        ...row(String(n), args.p_category), current_price: n, preferred_store_price: null,
      }));
      return { data: { items, total: rows.length, categories, next: end < rows.length ? { offset: end } : null } };
    });
    for (const search of ["", "fruit"]) {
      const query = { ...defaultQuery, category, search, sort: "lowestPrice", onSaleOnly: false };
      const ids = [];
      let result;
      do {
        result = await fetch(query, result?.next ?? null, 2);
        assert.deepEqual(Array.from(result.categories), [category]);
        assert.ok(result.products.every(p => p.category === category));
        ids.push(...result.products.map(p => p.current_price));
        assert.ok(ids.length <= 10);
      } while (result.next);
      assert.deepEqual(ids, search ? prices[upper] : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
      assert.equal(ids.length, result.total);
    }
  }
});
