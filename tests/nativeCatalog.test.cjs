const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
const { hookHarness } = require("./helpers/hookHarness.cjs");
const { sourceModule } = require("./helpers/sourceModule.cjs");
const { HOME_PRODUCT_BATCH_SIZE, nextVisibleProductCount } = sourceModule("src/utils/infiniteScroll.ts", {});
const page = (products = [product], total = products.length, next = null) => ({ products, categories: ["Dairy"], total, next });
const product = { id: "milk", category: "Dairy" };
const emptyDetails = { data: { history: [], storePrices: [] }, error: null };
const deferred = () => {
  let resolve, reject;
  const promise = new Promise((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
};
function catalogHarness(service = {}) {
  const options = {
    profileId: "alice",
    activeTab: "home",
    favoriteStoreIds: [],
    horizontalPad: 16,
    width: 390,
    onOpenHome() {},
    showToast() {},
  };
  const filter = { ready: true, value: null, change() {} };
  const harness = hookHarness((react) => {
    const market = { listHomeCatalogPage: async () => page(), listProductPriceDetails: async () => emptyDetails, ...service };
    const pages = sourceModule("src/hooks/useHomeCatalogPages.ts", {
      react, "../services/marketData": market,
      "../utils/infiniteScroll": { HOME_PRODUCT_BATCH_SIZE, nextVisibleProductCount },
    });
    const exports = {};
    vm.runInNewContext(
      ts.transpileModule(fs.readFileSync("src/hooks/useNativeCatalog.ts", "utf8"), {
        compilerOptions: {
          module: ts.ModuleKind.CommonJS,
          target: ts.ScriptTarget.ES2022,
          esModuleInterop: true,
        },
      }).outputText,
      {
        exports,
        setTimeout,
        clearTimeout,
        require(name) {
          if (name === "react") return react;
          if (name.endsWith("useCatalogStoreFilter"))
            return { useCatalogStoreFilter: () => filter };
          if (name.endsWith("nativeAppData"))
            return { buildPriceChart: () => null, buildPreviousPriceRows: () => [] };
          if (name.endsWith("marketData")) return market;
          if (name.endsWith("useHomeCatalogPages")) return pages;
          if (name.endsWith("productNames")) return {};
          throw Error(name);
        },
      },
    );
    return exports.default;
  });
  return { ...harness, options, render: () => harness.render(options) };
}
test("catalog request exceptions stop loading and allow recovery on the next visit", async (t) => {
  let fail = true;
  const h = catalogHarness({
    listHomeCatalogPage: async () => {
      if (fail) throw Error("Offline");
      return page();
    },
  });
  t.after(h.unmount);
  let state = await h.render();
  assert.equal(state.loading, false);
  assert.match(state.message, /couldn't be loaded/);
  h.options.activeTab = "cart";
  await h.render();
  fail = false;
  h.options.activeTab = "home";
  state = await h.render();
  assert.equal(state.message, null);
  assert.equal(state.filteredProducts[0].id, "milk");
});
test("late catalog failure cannot overwrite a newer account result", async (t) => {
  const old = deferred();
  let calls = 0;
  const h = catalogHarness({
    listHomeCatalogPage: () =>
      ++calls === 1 ? old.promise : Promise.resolve(page()),
  });
  t.after(h.unmount);
  await h.render();
  h.options.profileId = "bob";
  await h.render();
  old.reject(Error("Old account request failed"));
  const state = await h.render();
  assert.equal(state.message, null);
  assert.equal(state.loading, false);
  assert.equal(state.filteredProducts[0].id, "milk");
});
test("price failures clear previous prices and stop both spinners", async (t) => {
  let fail = false;
  const h = catalogHarness({
    listProductPriceDetails: async () => {
      if (fail) throw Error("Offline");
      return { data: { history: [], storePrices: [{ id: "old-store" }] }, error: null };
    },
  });
  t.after(h.unmount);
  let state = await h.render();
  state.openProduct(product);
  state = await h.render();
  assert.equal(state.storePrices.length, 1);
  fail = true;
  state.openProduct({ ...product, id: "bread" });
  state = await h.render();
  assert.equal(state.storePrices.length, 0);
  assert.equal(state.historyLoading, false);
  assert.equal(state.storePricesLoading, false);
  assert.match(state.historyMessage, /reopen this product/);
});
test("leaving product details ignores late success and failure responses", async (t) => {
  for (const fail of [false, true]) {
    const pending = deferred();
    const h = catalogHarness({ listProductPriceDetails: () => pending.promise });
    t.after(h.unmount);
    let state = await h.render();
    state.openProduct(product);
    await h.render();
    h.options.activeTab = "cart";
    await h.render();
    if (fail) pending.reject(Error("Late failure"));
    else pending.resolve({ data: { history: [], storePrices: [{ id: "stale" }] }, error: null });
    state = await h.render();
    assert.equal(state.historyMessage, null);
    assert.equal(state.storePrices.length, 0);
  }
});

test("home uses server totals and categories; scroll retries the same cursor and reveals six at a time", async (t) => {
  const range = (start, count) => Array.from({ length: count }, (_, n) => ({ ...product, id: String(start + n) }));
  const cursor = { store: 1, value: "2.00", name: "Milk", id: "5" };
  let attempts = 0;
  const calls = [];
  const h = catalogHarness({ listHomeCatalogPage: async (query, after, limit) => {
    calls.push({ query, after, limit });
    if (!after) return { ...page(range(0, 6), 26, cursor), categories: ["Dairy", "Produce"] };
    if (++attempts === 1) throw Error("network");
    return page(range(6, 20), 26, null);
  } });
  t.after(h.unmount);
  let state = await h.render();
  assert.equal(state.total, 26);
  assert.equal(state.filteredProducts.length, 6);
  assert.deepEqual(Array.from(state.categories), ["Dairy", "Produce"]);
  state.loadMore(); state.loadMore();
  state = await h.render();
  assert.equal(state.filteredProducts.length, 6);
  assert.ok(state.message);
  state.loadMore();
  state = await h.render();
  assert.equal(state.filteredProducts.length, 12);
  assert.equal(calls[1].after, calls[2].after);
  assert.deepEqual(calls.map((c) => c.limit), [6, 24, 24]);
  state.loadMore();
  state = await h.render();
  assert.equal(state.filteredProducts.length, 18);
  state.setCategory("Produce");
  state = await h.render();
  assert.equal(calls.at(-1).query.category, "Produce");
  assert.equal(calls.at(-1).after, null);
});

test("late next page cannot append to another sort or hide its loading state", async (t) => {
  const pending = deferred();
  const h = catalogHarness({ listHomeCatalogPage: (q, after) => after ? pending.promise :
    Promise.resolve(page([{ ...product, id: q.sort }], 8, { legacyId: q.sort })) });
  t.after(h.unmount);
  let state = await h.render();
  state.loadMore();
  state.setSortMode("biggestDrop");
  state = await h.render();
  pending.resolve(page([{ ...product, id: "stale" }]));
  state = await h.render();
  assert.deepEqual(Array.from(state.filteredProducts, p => p.id), ["biggestDrop"]);
  assert.equal(state.loading, false);
});
