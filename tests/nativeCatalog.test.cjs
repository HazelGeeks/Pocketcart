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
  let onAppState;
  let now = 1000;
  const harness = hookHarness((react) => {
    const market = { listHomeCatalogPage: async () => page(), listProductPriceDetails: async () => emptyDetails, ...service };
    const pages = sourceModule("src/hooks/useHomeCatalogPages.ts", {
      react, "../services/marketData": market,
      "react-native": { AppState: { addEventListener(event, listener) {
        assert.equal(event, "change");
        onAppState = listener;
        return { remove() { onAppState = null; } };
      } } },
      "../utils/infiniteScroll": { HOME_PRODUCT_BATCH_SIZE, nextVisibleProductCount },
    }, { Date: { now: () => now } });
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
            return { buildPriceChart: () => null };
          if (name.endsWith("marketData")) return market;
          if (name.endsWith("useHomeCatalogPages")) return pages;
          if (name.endsWith("saleSession")) return sourceModule("src/utils/saleSession.ts", {});
          if (name.endsWith("productNames")) return {};
          throw Error(name);
        },
      },
    );
    return exports.default;
  });
  return { ...harness, options, filter, render: () => harness.render(options),
    resumeAfter(ms) { now += ms; onAppState?.("active"); } };
}
const emptyPage = { products: [], categories: [], total: 0, next: null };

test("search waits for the Android dialog before focusing and lets Android resize for the keyboard", () => {
  const Platform = { OS: "android" };
  const frames = [];
  let focusCount = 0;
  const { HomeSearchSheet } = sourceModule("src/components/nativeApp/HomeSearchSheet.tsx", {
    react: {
      createElement: (type, props, ...children) => ({ type, props, children }),
      useEffect() {}, useMemo: fn => fn(), useState: initial => [initial, () => {}],
      useRef: () => ({ current: { focus() { focusCount++; } } }),
    },
    "react-native": { Platform, KeyboardAvoidingView: "KeyboardAvoidingView",
      useWindowDimensions: () => ({ width: 393, fontScale: 1.95 }) },
    "react-native-safe-area-context": {
      useSafeAreaInsets: () => ({ top: 59, bottom: 34, left: 0, right: 0 }),
    }, "../../services/marketData": {},
    "../../services/recentCatalogSearches": {}, "../../shared/design/palette": { marketingPalette: {} },
    "../../utils/catalogSearch": sourceModule("src/utils/catalogSearch.ts", {}),
    "../../utils/storeBrandLogo": {}, "../icons/AppIcon": {}, "./HomeSearchStyles": { searchStyles: {} },
    "./StoreMapResultCard": {},
  }, { requestAnimationFrame: cb => frames.push(cb) });
  for (Platform.OS of ["android", "ios"]) {
    const sheet = HomeSearchSheet({ query: "", products: [], favoriteStoreIds: [] });
    const keyboard = sheet.children[0].children[0];
    assert.equal(keyboard.type, "KeyboardAvoidingView");
    assert.equal(keyboard.props.enabled, Platform.OS === "ios");
    if (Platform.OS === "ios") {
      assert.equal(sheet.children[0].props.style[1].paddingTop, 59);
      assert.equal(sheet.children[0].props.style[1].paddingBottom, 34);
    }
    focusCount = 0;
    sheet.props.onShow();
    if (Platform.OS === "android") {
      assert.equal(focusCount, 0);
      frames.shift()();
    }
    assert.equal(focusCount, 1);
  }
});

test("applying a sort or store alone leaves sale discovery automatic", () => {
  const { HomeCatalogControls } = sourceModule("src/components/nativeApp/HomeCatalogControls.tsx", {
    react: { createElement: (type, props, ...children) => ({ type, props, children }),
      useState: () => [true, () => {}] },
    "react-native": { useWindowDimensions: () => ({ fontScale: 1 }) }, "../../screens/nativeAppStyles": { st: {} },
    "../../shared/design/palette": { marketingPalette: {} },
    "./HomeSearchSheet": {}, "../icons/AppIcon": {}, "./CategoryFilterTile": {},
    "./HomeCatalogFilterSheet": { HomeCatalogFilterSheet: "Filters" },
  });
  for (const onSaleOnly of [true, false]) {
    const changes = [];
    const tree = HomeCatalogControls({
      onSaleOnly, categories: [], onApplyStoreFilter() {}, onChangeSort() {},
      onChangeOnSaleOnly: value => changes.push(value),
    });
    const sheet = tree.children.flatMap(node => node?.children ?? []).find(node => node?.type === "Filters");
    sheet.props.onApply(onSaleOnly, "lowestPrice", { ids: ["store"], name: "Store" });
    assert.deepEqual(changes, []);
    sheet.props.onApply(!onSaleOnly, "lowestPrice", null);
    assert.deepEqual(changes, [!onSaleOnly]);
  }
});

test("empty catalog actions distinguish a failed request, a store filter and an unfiltered search", () => {
  const { HomeCatalogPanel } = sourceModule("src/components/nativeApp/HomeCatalogPanel.tsx", {
    react: { createElement: (type, props, ...children) => ({ type, props, children }) },
    "react-native": { Text: "Text", View: "View", Pressable: "Pressable" },
    "../../screens/nativeAppStyles": { st: {} },
    "./HomeCatalogControls": {}, "./HomePhotoDiscovery": {}, "./HomeProductList": {},
  });
  const actions = [];
  const buttons = overrides => {
    const handlers = {};
    function visit(node) {
      if (node?.type === "Pressable") handlers[node.children[0].children[0]] = node.props.onPress;
      else node?.children?.forEach(visit);
    }
    visit(HomeCatalogPanel({
      products: [], onLoadMore: () => actions.push("retry"),
      onClearStoreFilter: () => actions.push("clear stores"),
      onChangeOnSaleOnly: value => actions.push(value),
      onChangeCategory: value => actions.push(value),
      onChangeQuery: value => actions.push(value),
      ...overrides,
    }));
    return handlers;
  };
  const failed = buttons({ onSaleOnly: true, message: "Offline" });
  assert.deepEqual(Object.keys(failed), ["Try again"]);
  failed["Try again"]();
  const filtered = buttons({ query: "milk", storeFilterName: "Store" });
  assert.deepEqual(actions, ["retry"]);
  filtered["Search all products"]();
  assert.deepEqual(actions, ["retry", "clear stores", false, "All"]);
  const flyer = buttons({ onSaleOnly: true, storeFilterName: "Flyer store", onLeaveFlyer: () => actions.push("restore") });
  assert.deepEqual(Object.keys(flyer), ["Back to my results"]);
  flyer["Back to my results"]();
  assert.deepEqual(actions, ["retry", "clear stores", false, "All", "restore"]);
  const search = buttons({ query: "milk" });
  assert.deepEqual(Object.keys(search), ["Clear search"]);
  search["Clear search"]();
  assert.equal(actions.at(-1), "");
});

test("a gap between flyers shows the all-products page, keeps its cursor, and can refresh back to sales", async (t) => {
  const calls = [];
  const cursor = { legacyId: "milk" };
  let sales = emptyPage;
  const h = catalogHarness({ listHomeCatalogPage: async (q, after, limit) => {
    calls.push([q.onSaleOnly, after, limit]);
    if (q.onSaleOnly) return sales;
    return after ? page([{ ...product, id: "bread" }], 2) : page([product], 2, cursor);
  } });
  t.after(h.unmount);
  let state = await h.render();
  assert.equal(state.showingAll, true);
  assert.equal(state.onSaleOnly, false);
  assert.equal(state.total, 2);
  state.loadMore();
  state = await h.render();
  assert.deepEqual(Array.from(state.filteredProducts, p => p.id), ["milk", "bread"]);
  assert.deepEqual(calls, [[true, null, 6], [false, null, 6], [false, cursor, 24]]);
  sales = page([{ ...product, id: "new-sale" }]);
  await state.refresh();
  state = await h.render();
  assert.equal(state.onSaleOnly, true);
  assert.equal(state.showingAll, false);
  assert.equal(state.total, 1);
  assert.equal(state.filteredProducts[0].id, "new-sale");
  assert.deepEqual(calls.at(-1), [true, null, 6]);
});

test("foreground refresh respects cache age and only runs on the active home tab", async (t) => {
  const calls = [];
  const h = catalogHarness({ listHomeCatalogPage: async q => {
    calls.push(q.onSaleOnly);
    return calls.length === 1 ? emptyPage : page();
  } });
  t.after(h.unmount);
  await h.render();
  h.resumeAfter(59000);
  assert.equal((await h.render()).showingAll, true);
  h.resumeAfter(1000);
  assert.equal((await h.render()).onSaleOnly, true);
  h.options.activeTab = "cart";
  await h.render();
  h.resumeAfter(60000);
  assert.deepEqual(calls, [true, false, true]);
});

test("explicit sale and store filters never silently widen an empty search", async (t) => {
  const calls = [];
  const h = catalogHarness({ listHomeCatalogPage: async q => {
    calls.push([q.onSaleOnly, q.filterStores]);
    return emptyPage;
  } });
  t.after(h.unmount);
  h.filter.value = { ids: ["store"], name: "Store" };
  let state = await h.render();
  assert.equal(state.showingAll, false);
  state.setOnSaleOnly(true);
  h.filter.value = null;
  state = await h.render();
  assert.equal(state.showingAll, false);
  state.setOnSaleOnly(false);
  state = await h.render();
  assert.equal(state.onSaleOnly, false);
  assert.deepEqual(calls, [[true, true], [true, false], [false, false]]);
});

test("a late all-products fallback cannot replace a deliberate sale-only choice", async (t) => {
  const pending = deferred();
  const h = catalogHarness({ listHomeCatalogPage: async q => q.onSaleOnly ? emptyPage : pending.promise });
  t.after(h.unmount);
  const loading = await h.render();
  assert.equal(loading.loading, true);
  loading.setOnSaleOnly(true);
  await h.render();
  pending.resolve(page());
  const state = await h.render();
  assert.equal(state.showingAll, false);
  assert.equal(state.loading, false);
  assert.equal(state.total, 0);
});

test("suggestions use the same store and sale scope as the submitted name, with a bounded first page", async (t) => {
  const calls = [];
  const name = "Peeled Garlic (5 lb)";
  const h = catalogHarness({ listHomeCatalogPage: async (q, after, limit) => {
    calls.push([q.search, q.category, q.onSaleOnly, q.filterStores, ...q.preferredStoreIds, after, limit]);
    return page([{ ...product, english_name: name }]);
  } });
  t.after(h.unmount);
  let state = await h.render();
  state.setCategory("Dairy");
  state = await h.render();
  assert.deepEqual(Array.from(await state.findSuggestionNames("peeled garlic")), [name]);
  assert.deepEqual(calls.at(-1), ["peeled garlic", "All", false, false, null, 12]);
  state.setCategory("All");
  state.setQuery(name);
  state = await h.render();
  assert.deepEqual(calls.at(-1), [name, "All", false, false, null, 6]);
  state.setOnSaleOnly(true);
  h.filter.value = { ids: ["store"], name: "Store" };
  state = await h.render();
  await state.findSuggestionNames(name);
  assert.deepEqual(calls.slice(-2), [
    [name, "All", true, true, "store", null, 6],
    [name, "All", true, true, "store", null, 12],
  ]);
});

test("submitting a suggestion immediately hides unrelated products while the new page loads", async (t) => {
  const pending = deferred();
  const h = catalogHarness({ listHomeCatalogPage: async q => q.search ? pending.promise : page() });
  t.after(h.unmount);
  let state = await h.render();
  assert.equal(state.filteredProducts[0].id, "milk");
  state.setQuery("Peeled Garlic (5 lb)");
  state = await h.render();
  assert.equal(state.loading, true);
  assert.equal(state.filteredProducts.length, 0);
  pending.resolve(page([{ ...product, id: "garlic" }]));
  state = await h.render();
  assert.equal(state.filteredProducts[0].id, "garlic");
});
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
  assert.match(state.historyMessage, /Check your connection/);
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

test("a flyer is temporary and restores the earlier search, store and sale mode", async (t) => {
  const h = catalogHarness();
  t.after(h.unmount);
  h.filter.value = { ids: ["original"], name: "My store" };
  h.filter.change = () => assert.fail("no persistent filter writes from a flyer");
  let value = await h.render();
  value.setQuery("milk");
  value.setSortMode("lowestPrice");
  value.setOnSaleOnly(false);
  value = await h.render();
  value.openFlyer(["temporary"], "Flyer");
  value = await h.render();
  assert.equal(value.storeFilterName, "Flyer");
  assert.equal(value.query, "");
  assert.equal(value.onSaleOnly, true);
  value.openFlyer(["second"], "Second");
  value = await h.render();
  value.clearStoreFilter();
  value = await h.render();
  assert.equal(value.storeFilterName, "My store");
  assert.equal(value.query, "milk");
  assert.equal(value.onSaleOnly, false);
  assert.equal(value.sortMode, "lowestPrice");
  value.openFlyer(["third"], "Third");
  value = await h.render();
  h.options.profileId = "another";
  value = await h.render();
  assert.equal(value.viewingFlyer, false);
  assert.equal(value.query, "");
  value.setQuery("eggs");
  value = await h.render();
  assert.equal(value.onSaleOnly, false);
});

test("resuming the same detail refreshes its displayed branch, price, history and expiry", async (t) => {
  const prices = [];
  let version = 0;
  const h = catalogHarness({
    listHomeCatalogPage: async () => page([{ ...product, current_price: version === 2 ? null : 2 }]),
    listProductPriceDetails: async (id, force) => {
      prices.push([id, force]);
      return {
        data: {
          history: [],
          storePrices: version === 2 ? [] : [
            { id: "1", product_id: id, store_id: "B", store_name: "Other", price: 2 },
            { id: "2", product_id: id, store_id: "A", store_name: "My store", price: version ? 5.50 : 3.25 },
          ],
        },
        checkedAt: 1000 + version,
        error: null,
      };
    },
  });
  t.after(h.unmount);
  h.options.favoriteStoreIds = ["A"];
  (await h.render()).openProduct(product);
  let state = await h.render();
  assert.equal(state.selectedProduct.preferred_store_price, 3.25);
  assert.equal(state.selectedProduct.preferred_store_id, "A");
  assert.equal(state.selectedProduct.current_price, 2);
  version++;
  h.resumeAfter(65000);
  state = await h.render();
  assert.equal(state.priceCheckedAt, 1001);
  assert.equal(state.selectedProduct.preferred_store_price, 5.5);
  assert.equal(state.storePrices[1].price, 5.5);
  version++;
  h.resumeAfter(5000);
  state = await h.render();
  assert.equal(state.selectedProduct.current_price, null);
  assert.equal(state.selectedProduct.preferred_store_id, null);
  assert.equal(state.storePrices.length, 0);
  state.setRoute("catalog");
  state = await h.render();
  assert.equal(state.filteredProducts[0].current_price, null);
  assert.deepEqual(prices, [["milk", false], ["milk", true], ["milk", true]]);
});
