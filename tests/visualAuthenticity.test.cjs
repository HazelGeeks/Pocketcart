const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const projectRoot = path.resolve(__dirname, "..");

function read(relativePath) {
  return fs.readFileSync(path.join(projectRoot, relativePath), "utf8");
}

test("the grocery photo is local and licensed", () => {
  const photoPath = path.join(projectRoot, "assets/photos/fresh-grocery-basket.jpg");
  const sourceNotes = read("assets/photos/README.md");
  const discovery = read("src/components/nativeApp/HomePhotoDiscovery.tsx");

  assert.equal(fs.existsSync(photoPath), true);
  assert.ok(fs.statSync(photoPath).size > 100_000);
  assert.match(sourceNotes, /Unsplash License/);
  assert.equal(discovery.match(/source=\{groceryPhoto\}/g)?.length, 1);
  assert.doesNotMatch(discovery, /Photo picks|Catalog images only/);
});

test("default catalog keeps loaded content visible during background refresh", () => {
  const catalog = read("src/components/nativeApp/HomeCatalogPanel.tsx");

  assert.match(catalog, /props\.loading && props\.products\.length === 0/);
  assert.doesNotMatch(catalog, /showPhotoDiscovery/);
  assert.match(catalog, /props\.onSaleOnly/);
  assert.match(catalog, /<HomePhotoBanner/);
  assert.doesNotMatch(catalog, /HomePhotoPicks/);
});

test("category filters use only icons and hide the row when no categories are available", () => {
  const controls = read("src/components/nativeApp/HomeCatalogControls.tsx");
  const tile = read("src/components/nativeApp/CategoryFilterTile.tsx");

  assert.match(controls, /categories\.length > 0/);
  assert.doesNotMatch(controls, /categoryImageUrls/);
  assert.doesNotMatch(tile, /<Image\b|imageUrl/);
  assert.match(tile, /<CategoryPlaceholderIcon/);
  assert.doesNotMatch(tile, /fresh-grocery-basket/);
});

test("home sorting moves behind the search filter action", () => {
  const controls = read("src/components/nativeApp/HomeCatalogControls.tsx");
  const catalogHook = read("src/hooks/useNativeCatalog.ts");
  const productsService = read("src/services/marketData/products.ts");
  const styles = read("src/screens/nativeAppStyles/homeControlStyles.ts");
  const headerStyles = read("src/screens/nativeAppStyles/headerActionStyles.ts");
  const styleIndex = read("src/screens/nativeAppStyles/index.ts");

  assert.doesNotMatch(controls, /Search groceries and compare current sale prices/);
  assert.match(controls, /accessibilityLabel="Sort and filter products"/);
  assert.match(controls, /<AppIcon name="filter"/);
  const filterSheet = read("src/components/nativeApp/HomeCatalogFilterSheet.tsx");
  assert.match(controls, /<HomeCatalogFilterSheet/);
  assert.match(filterSheet, /<AppSheet title="Sort & filters"/);
  assert.match(filterSheet, /Show only products with an active sale/);
  assert.match(filterSheet, /value=\{draftOnSaleOnly\}/);
  assert.match(catalogHook, /salePreference \?\? !query/);
  assert.match(catalogHook, /onSaleOnly,/);
  assert.match(productsService, /!onSaleOnly \|\| priceSummaries\.data\.has\(product\.id\)/);
  assert.match(catalogHook, /categories: page\?\.categories \?\? \[\]/);
  assert.doesNotMatch(controls, /sortSegmentedControl|sortSegment/);
  assert.match(headerStyles, /headerIconButton:[\s\S]*width: 44,[\s\S]*height: 44/);
  assert.match(styles, /homeFilterButton:[\s\S]*width: 44,[\s\S]*height: 44/);
  assert.match(styleIndex, /\.\.\.homeControlStyles/);
  assert.match(styleIndex, /\.\.\.headerActionStyles/);
});

test("the home search prompt can grow with large text while submitted queries stay on one line", () => {
  const styles = read("src/screens/nativeAppStyles/homeControlStyles.ts");
  const controls = read("src/components/nativeApp/HomeCatalogControls.tsx");
  assert.match(styles, /searchCard: \{[^}]*minHeight: 44/);
  assert.doesNotMatch(styles, /(?:searchCard|searchInput): \{[^}]*\b(?:height|maxHeight):/);
  assert.match(controls, /numberOfLines=\{query \? 1 : undefined\} style=\{\[st\.searchInput/);
});

test("home products use a borderless feed with row dividers", () => {
  const productList = read("src/components/nativeApp/HomeProductList.tsx");
  const catalogUtils = read("src/components/nativeApp/homeCatalogUtils.ts");
  const styles = read("src/screens/nativeAppStyles/catalogStyles.ts");

  assert.match(productList, /style=\{st\.homeProductRow\}/);
  assert.doesNotMatch(productList, /First tracked price|No price history/);
  assert.match(productList, /trendLabel && previous !== null/);
  assert.match(productList, /st\.homeProductName[\s\S]*st\.homeDealInline[\s\S]*\{displayName\}/);
  assert.doesNotMatch(productList, /<Text style=\{st\.tag\}>Deal<\/Text>/);
  assert.match(productList, /style=\{st\.homeTrendLine\} numberOfLines=\{1\}/);
  assert.doesNotMatch(productList, /style=\{st\.homeProductMetaRow\}/);
  assert.match(productList, /st\.homeDeltaDown/);
  assert.match(productList, /st\.homeDeltaFlat/);
  assert.match(productList, /st\.homeDeltaUp/);
  assert.match(catalogUtils, /if \(previous === null \|\| deltaPercent === null\) return null/);
  assert.match(styles, /homeDeltaDown: \{ color: semanticPalette\.priceDecrease \}/);
  assert.match(styles, /homeDeltaFlat: \{ color: C\.textMuted \}/);
  assert.match(styles, /homeDeltaUp: \{ color: semanticPalette\.priceIncrease \}/);
  assert.match(styles, /homeProductName:[^}]*lineHeight: 20/);
  assert.match(styles, /homeDealInline:[^}]*paddingHorizontal: 5/);
  assert.match(styles, /homeProductRow:[\s\S]*borderBottomWidth: 1/);
  assert.match(styles, /homeProductRow: \{[^}]*flexWrap: "wrap"/);
  assert.match(styles, /homeProductPriceRow: \{[^}]*width: "100%"/);
  assert.match(productList, /stacked \? st\.homeProductPriceRow : st\.homeProductPriceCol/);
  assert.match(productList, /st\.dealPrice\} numberOfLines=\{stacked \? undefined : 1\}/);
  assert.doesNotMatch(styles, /homeProductRow:[\s\S]*?borderRadius:[\s\S]*?homeProductThumb:/);
});

test("product details use divider sections instead of nested bordered cards", () => {
  const panel = read("src/components/nativeApp/ProductDetailPanel.tsx");
  const detailStyles = read("src/screens/nativeAppStyles/productDetailStyles.ts");
  const historyStyles = read("src/screens/nativeAppStyles/productHistoryStyles.ts");

  assert.match(panel, /<ProductPriceTrendSection/);
  assert.match(panel, /<ProductStoreComparison/);
  assert.doesNotMatch(panel, /productInfoSection/);
  assert.doesNotMatch(panel, /productInfoGrid|productInfoCell/);
  assert.doesNotMatch(detailStyles, /productHeroCard:[^}]*borderWidth/);
  assert.match(detailStyles, /productHeroBody:[^}]*borderBottomWidth: 1/);
  assert.match(detailStyles, /productTrendCard:[^}]*borderBottomWidth: 1/);
  assert.doesNotMatch(detailStyles, /productTrendCard:[^}]*borderRadius/);
  const trendStyles = read("src/screens/nativeAppStyles/productPriceTrendStyles.ts");
  assert.match(trendStyles, /trendSelectedSection:[^}]*borderTopWidth: 1/);
  assert.doesNotMatch(trendStyles, /trendSelectedRow:[^}]*borderWidth/);
  assert.match(historyStyles, /storeCompareRow:[^}]*borderBottomWidth: 1/);
});

test("home header uses one notification action instead of a live-price status pill", () => {
  const headerCopy = read("src/screens/nativeAppHeader.ts");
  const shell = read("src/components/nativeApp/NativeShell.tsx");
  const screen = read("src/screens/NativeAppScreen.native.tsx");

  assert.doesNotMatch(headerCopy, /Live prices/);
  assert.match(shell, /<AppIcon name="bell"/);
  assert.doesNotMatch(shell, /<AppIcon name="menu"/);
  assert.doesNotMatch(shell, /contextBrandMark|contextStatusPill/);
  assert.match(screen, /onOpenAlerts=\{/);
  assert.match(screen, /unreadAlertCount=\{alerts\.unreadAlertCount\}/);
});

test("Receipts and Food Scan are available from Account Features", () => {
  const tabData = read("src/screens/nativeAppData.ts");
  const scanner = read("src/components/nativeApp/FoodScanPanel.tsx");
  const scanMode = read("src/components/nativeApp/FoodScanModeSelector.tsx");
  const scanNotice = read("src/components/nativeApp/FoodScanNotice.tsx");
  const scanResult = read("src/components/nativeApp/FoodScanResultSurface.tsx");
  const scanProductLink = read("src/components/nativeApp/FoodScanProductLinkCard.tsx");
  const scanStyles = read("src/screens/nativeAppStyles/foodScanStyles.ts");
  const screen = read("src/screens/NativeAppScreen.native.tsx");
  const functionSource = read("supabase/functions/food-scan/analysis.ts");
  const catalog = read("src/hooks/useNativeCatalog.ts");

  assert.doesNotMatch(tabData, /\{ id: "receipts", label: "Receipts" \}/);
  assert.match(read("src/components/nativeApp/MorePanel.tsx"), /label="Receipts"[^\n]*onPress=\{props.onOpenReceipts\}/);
  assert.doesNotMatch(tabData, /\{ id: "scan", label: "Scan" \}/);
  assert.match(read("src/components/nativeApp/MorePanel.tsx"), /label="Scan"[^\n]*onPress=\{props.onOpenScan\}/);
  assert.doesNotMatch(tabData, /\{ id: "alerts", label: "Alerts" \}/);
  assert.match(scanner, /CameraView/);
  assert.doesNotMatch(scanner, /ImagePicker|launchImageLibraryAsync|Choose photo/);
  assert.match(scanner, /foodScanReviewAction/);
  assert.match(scanStyles, /foodScanReviewAction:[\s\S]*flexBasis: 0,[\s\S]*flexGrow: 1/);
  assert.match(scanner, /accessibilityLabel="Retake photo"/);
  assert.match(scanner, /<AppIcon name="retake"/);
  assert.match(scanner, /accessibilityLabel="Analyze photo"/);
  assert.match(scanner, /<AppIcon name="sparkles"/);
  assert.doesNotMatch(scanner, /Preview sample result/);
  assert.match(scanMode, /Fresh food/);
  assert.match(scanMode, /Ingredient label/);
  assert.doesNotMatch(scanner, /AI food guide|Scan food with your camera/);
  assert.match(scanner, /FoodScanResultSurface/);
  assert.match(scanResult, /FoodScanResultView/);
  assert.match(scanResult, /FoodScanProductLinkCard/);
  assert.match(scanProductLink, /Found in PocketCart/);
  assert.match(scanProductLink, /Price history/);
  assert.match(scanProductLink, /onOpenProduct\(product\)/);
  assert.match(screen, /onOpenProduct=\{catalog\.openProduct\}/);
  assert.match(catalog, /pendingProductOpenRef/);
  assert.match(catalog, /setLinkedProduct\(product\)/);
  assert.match(scanResult, /Scan again/);
  assert.match(scanNotice, /cannot detect bacteria/);
  assert.match(screen, /shell\.openAlerts\(\)/);
  assert.match(read("src/hooks/useNativeShellState.ts"), /setActiveTab\("alerts"\)/);
  assert.match(functionSource, /Never claim that meat, fish, dairy/);
  assert.match(functionSource, /Never invent hidden ingredients/);
});

test("home products load automatically from the parent scroll position", () => {
  const screen = read("src/screens/NativeAppScreen.native.tsx");
  const productList = read("src/components/nativeApp/HomeProductList.tsx");

  assert.match(screen, /onScroll=\{handleAppScroll\}/);
  assert.match(screen, /isScrollNearEnd/);
  assert.match(screen, /catalog\.loadMore\(\)/);
  assert.match(productList, /onPress=\{onLoadMore\}/);
  assert.doesNotMatch(productList, /Show 6 more|Show less|homeShowMoreBtn/);
});

test("shopping uses list dividers and reserves tint for the recommended plan", () => {
  const panel = read("src/components/nativeApp/ShoppingListPanel.tsx");
  const row = read("src/components/nativeApp/ShoppingBasketRow.tsx");
  const styles = read("src/screens/nativeAppStyles/shoppingListStyles.ts");

  assert.match(panel, /style=\{st\.shoppingPage\}/);
  assert.match(panel, /<ShoppingListGroups/);
  assert.match(row, /<AppIcon name="delete"/);
  assert.match(row, /disabled=\{item.quantity <= 1\}/);
  assert.match(row, /disabled=\{item.quantity >= 99\}/);
  assert.match(panel, /Clear Cart\?/);
  assert.match(styles, /shoppingItemsCard:[^}]*borderTopWidth: 1/);
  assert.match(styles, /shoppingItemRow:[^}]*borderBottomWidth: 1/);
  assert.doesNotMatch(styles, /shoppingItemsCard:[^}]*borderRadius/);
  assert.match(styles, /shoppingRecommendationCard:[^}]*backgroundColor: C\.primaryGhost/);
  assert.doesNotMatch(styles, /shoppingRecommendationCard:[^}]*borderWidth/);
});

test("account uses a profile header and open divider menu groups", () => {
  const headerCopy = read("src/screens/nativeAppHeader.ts");
  const shell = read("src/components/nativeApp/NativeShell.tsx");
  const styles = read("src/screens/nativeAppStyles/settingsStyles.ts");
  const overview = read("src/screens/nativeAppStyles/accountOverviewStyles.ts");
  const locationCard = read("src/components/nativeApp/SettingsLocationCard.tsx");
  const locationCopy = read("src/utils/nativeLocationSettings.ts");

  assert.match(headerCopy, /title: "Settings"/);
  assert.doesNotMatch(headerCopy, /status:/);
  assert.doesNotMatch(shell, /contextStatusPill/);
  assert.match(overview, /settingsPage:[^}]*gap: 28/);
  assert.match(overview, /settingsProfileCard:[^}]*alignItems: "center"/);
  assert.match(overview, /settingsAccountTitle:/);
  assert.match(styles, /settingsGroup:[^}]*borderTopWidth: 1/);
  assert.match(styles, /settingsGroup:[^}]*borderBottomWidth: 1/);
  assert.doesNotMatch(styles, /settingsGroup:[^}]*borderRadius/);
  assert.match(styles, /settingsLocationBlock:[^}]*paddingVertical: 10/);
  assert.match(styles, /settingsInput:[\s\S]*minHeight: 44/);
  assert.match(overview, /settingsLinkRow:[\s\S]*minHeight: 68/);
  assert.match(styles, /settingsSummaryRow:[^}]*borderBottomWidth/);
  assert.match(locationCard, />Shopping area</);
  assert.match(locationCard, /<AppSheet title="Shopping area" visible=\{editing\}/);
  assert.match(locationCard, /editing \? "Done" : "Change"/);
  assert.match(locationCard, />Use my current location</);
  assert.match(locationCard, />Update</);
  assert.doesNotMatch(locationCard, /Use your location or save a postal code/);
  assert.doesNotMatch(locationCopy, /locationLatitude\.toFixed/);
});

test("consumer feature icons use the shared Lucide icon set instead of emoji glyphs", () => {
  const features = read("src/sections/FeaturesSection.tsx");
  const appIcon = read("src/components/icons/AppIcon.tsx");

  assert.match(features, /<AppIcon/);
  assert.match(appIcon, /lucide-react-native/);
  assert.doesNotMatch(features, /[◎♡☰⚡]/u);
});
