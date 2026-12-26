import type { WatchlistItem } from "../../services/watchlist";
import type { ProfilePreferences } from "../../services/profilePreferences";
import { prioritizeCategories } from "../../utils/profilePreferenceNormalization";
import type useNativeCatalog from "../../hooks/useNativeCatalog";
import type useNativeShoppingPlan from "../../hooks/useNativeShoppingPlan";
import type { MarketProduct } from "../../services/marketData";
import { HomeCatalogPanel } from "./HomeCatalogPanel";
import { ProductDetailPanel } from "./ProductDetailPanel";

type Props = {
  preferences?: ProfilePreferences;
  onOpenMap: () => void;
  alert?: WatchlistItem;
  pushEnabled: boolean;
  onOpenAlertSettings: () => void;
  onManageAlerts: () => void;
  catalog: ReturnType<typeof useNativeCatalog>;
  favoriteStoreIds: string[];
  onAddProductToShoppingList: (product: MarketProduct) => void;
  onAddSelectedToWatchlist: () => void;
  onAddShoppingProductFromHome: (productId: string) => void;
  onOpenStoreOnMap: (storeId: string, storeName?: string) => void;
  shopping: ReturnType<typeof useNativeShoppingPlan>;
};

export function NativeHomeTab({
  preferences,
  onOpenMap,
  alert, pushEnabled, onOpenAlertSettings,
  onManageAlerts,
  catalog,
  favoriteStoreIds,
  onAddProductToShoppingList,
  onAddSelectedToWatchlist,
  onAddShoppingProductFromHome,
  onOpenStoreOnMap,
  shopping,
}: Props) {
  if (catalog.route === "catalog") {
    return (
      <HomeCatalogPanel
        onOpenMap={onOpenMap}
        profileId={shopping.profileId}
        storeFilterIds={catalog.storeFilterIds}
        storeFilterReady={catalog.storeFilterReady}
        onApplyStoreFilter={catalog.applyStoreFilter}
        onSelectRetailer={(ids, name) => {
          catalog.setQuery("");
          catalog.setCategory("All");
          catalog.setRetailerFilter(ids, name);
        }}
        query={catalog.query}
        category={catalog.category}
        categories={prioritizeCategories(catalog.categories, preferences?.interestedCategories)}
        preferredBrands={preferences?.favoriteStores}
        message={catalog.message}
        actionMessage={catalog.actionMessage}
        loading={catalog.loading}
        products={catalog.filteredProducts}
        findSuggestionNames={catalog.findSuggestionNames}
        favoriteStoreIds={favoriteStoreIds}
        shoppingProductIds={shopping.productIds}
        shoppingItems={shopping.items}
        onLeaveFlyer={catalog.viewingFlyer ? catalog.leaveFlyer : undefined}
        total={catalog.total}
        hasMore={catalog.hasMore}
        onLoadMore={catalog.loadMore}
        sortMode={catalog.sortMode}
        onSaleOnly={catalog.onSaleOnly}
        showingAll={catalog.showingAll}
        onRefreshSales={catalog.refresh}
        storeFilterName={catalog.storeFilterName}
        onClearStoreFilter={catalog.clearStoreFilter}
        onChangeQuery={catalog.setQuery}
        onChangeCategory={catalog.setCategory}
        onChangeOnSaleOnly={catalog.setOnSaleOnly}
        onChangeSort={catalog.setSortMode}
        onSelectProduct={(productId) => {
          const product = catalog.filteredProducts.find(item => item.id === productId);
          if (product) catalog.openProduct(product);
        }}
        onAddToShoppingList={onAddShoppingProductFromHome}
      />
    );
  }

  return (
    <ProductDetailPanel alertEnabled={Boolean(alert)} onManageAlerts={onManageAlerts}
      trackedStore={alert && (alert.store_id ? alert.store : "All stores")}
      pushEnabled={pushEnabled}
      onOpenAlertSettings={onOpenAlertSettings}
      onRetryPrices={catalog.retryPrices}
      priceCheckedAt={catalog.priceCheckedAt}
      product={catalog.selectedProduct}
      chart={catalog.chart}
      actionMessage={catalog.actionMessage}
      historyMessage={catalog.historyMessage}
      historyLoading={catalog.historyLoading}
      storePrices={catalog.storePrices}
      storePricesLoading={catalog.storePricesLoading}
      addSubmitting={catalog.addSubmitting}
      isInShoppingList={Boolean(
        catalog.selectedProduct && shopping.items.some(item => !item.completed && item.productId === catalog.selectedProduct?.id),
      )}
      onAddToWatchlist={onAddSelectedToWatchlist}
      onAddToShoppingList={() => {
        if (catalog.selectedProduct) {
          onAddProductToShoppingList(catalog.selectedProduct);
        }
      }}
      onOpenStoreOnMap={onOpenStoreOnMap}
    />
  );
}
