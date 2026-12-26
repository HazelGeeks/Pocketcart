const assert = require("node:assert/strict");
const test = require("node:test");
const { sourceModule } = require("./helpers/sourceModule.cjs");
const { hookHarness } = require("./helpers/hookHarness.cjs");

const react = {
  createElement: (type, props, ...children) => ({ type, props, children: children.flat() }),
  useEffect() {}, useMemo: fn => fn(), useState: initial => [initial, () => {}],
  useRef: initial => ({ current: initial }),
};
const basic = {
  react,
  "react-native": { Pressable: "Button", View: "View", Text: "Text",
    useWindowDimensions: () => ({ width: 393, fontScale: 1.9 }) },
  "../../screens/nativeAppStyles": { st: {} },
};
function findButtons(node) {
  if (!node?.children) return [];
  const matches = node.type === "Button" ? [node] : [];
  return matches.concat(node.children.flatMap(findButtons));
}
const sort = sourceModule("src/utils/homeProductSort.ts", { "./productNames": {} });
const apple = { id: "p", english_name: "Apple", current_price: null, best_store_price: null,
  previous_price: 4, preferred_store_price: null, category: "Produce" };

test("opening a card and adding one more are separate accessibility controls with current quantity", () => {
  const { HomeProductList } = sourceModule("src/components/nativeApp/HomeProductList.tsx", {
    ...basic,
    "../../hooks/useLastCatalogSales": { useLastCatalogSales: () => new Map([["p", { price: 4, ended: "Sep 20, 2026" }]]) },
    "../../screens/nativeAppData": { money: { format: number => "$" + number } },
    "../../utils/categoryIcon": { categoryToIconVariant() {} },
    "../../utils/infiniteScroll": { HOME_PRODUCT_BATCH_SIZE: 6 },
    "../../utils/retailerPriceDisplay": {}, "./HomeProductReveal": {}, "./CategoryPlaceholderIcon": {},
    "./homeCatalogUtils": { ...sort, formatPriceLabel: n => n ?? "No active sale", formatTrendLabel: () => null },
  });
  const calls = [];
  const render = item => findButtons(HomeProductList({
    products: [apple], favoriteStoreIds: [], shoppingProductIds: new Set(["p"]),
    shoppingItems: [{ productId: "p", ...item }], total: 1,
    onSelectProduct: id => calls.push("open:" + id),
    onAddToShoppingList: id => calls.push("add:" + id),
  }));
  const buttons = render({ quantity: 3 });
  assert.equal(buttons.length, 2);
  assert.match(buttons[0].props.accessibilityLabel, /Open Apple.*No active sale.*Last sale.*Sep 20/);
  assert.equal(findButtons(buttons[0]).length, 1);
  assert.equal(buttons[1].props.accessibilityLabel, "Add another, Apple, 3 in cart");
  buttons[0].props.onPress();
  buttons[1].props.onPress();
  assert.deepEqual(calls, ["open:p", "add:p"]);
  assert.equal(render({ quantity: 99 })[1].props.disabled, true);
  assert.match(render({ quantity: 3, completed: true })[1].props.accessibilityLabel, /Add back/);
});

test("a successful search hides the banner and offers one-tap clearing without reopening search", () => {
  const { HomeCatalogPanel } = sourceModule("src/components/nativeApp/HomeCatalogPanel.tsx", {
    ...basic, "./HomeCatalogControls": {}, "./HomePhotoDiscovery": { HomePhotoBanner: "Banner" }, "./HomeProductList": {},
  });
  const { HomeCatalogControls } = sourceModule("src/components/nativeApp/HomeCatalogControls.tsx", {
    ...basic, "../../shared/design/palette": { marketingPalette: {} },
    "./HomeSearchSheet": {}, "../icons/AppIcon": {}, "./CategoryFilterTile": {}, "./HomeCatalogFilterSheet": {},
  });
  const changes = [];
  const props = { query: "apple", products: [apple], category: "All", categories: [],
    onChangeQuery: value => changes.push(value) };
  assert.equal(HomeCatalogPanel(props).children[0], null);
  assert.equal(HomeCatalogPanel({ ...props, query: "" }).children[0].type, "Banner");
  const clear = findButtons(HomeCatalogControls(props)).find(item => item.props.accessibilityLabel === "Clear search");
  clear.props.onPress();
  assert.deepEqual(changes, [""]);
});

test("only visible products without an active sale are checked for ended prices in small batches", async () => {
  const calls = [];
  const h = hookHarness(react => sourceModule("src/hooks/useLastCatalogSales.ts", {
    react, "../utils/homeProductSort": sort, "../utils/infiniteScroll": { HOME_PRODUCT_BATCH_SIZE: 6 },
    "../services/marketData/lastCatalogSales": { listLastCatalogSales: async ids => {
      calls.push(Array.from(ids));
      return new Map(ids.map(id => [id, { price: 1.99, ended: "Dec 12, 2026" }]));
    } },
  }).useLastCatalogSales);
  const visible = [apple, { ...apple, id: "active", current_price: 3 }];
  const result = await h.render(visible);
  assert.equal(result.get("p").price, 1.99);
  assert.equal(result.has("active"), false);
  await h.render([...visible, { ...apple, id: "next" }]);
  assert.deepEqual(calls, [["p"], ["next"]]);
  await h.render([]);
  assert.equal((await h.render([])).size, 0);
  h.unmount();
});
