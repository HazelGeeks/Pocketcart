import type useNativeCatalog from "../../hooks/useNativeCatalog";
import type useNativeShoppingPlan from "../../hooks/useNativeShoppingPlan";
import type { MarketProduct } from "../../services/marketData";
import { HomeCatalogPanel } from "./HomeCatalogPanel";
import { ProductDetailPanel } from "./ProductDetailPanel";

type Props = {
  onOpenMap: () => void;
  alertEnabled: boolean;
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
  onOpenMap,
  alertEnabled,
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
        categories={catalog.categories}
        message={catalog.message}
        actionMessage={catalog.actionMessage}
        loading={catalog.loading}
        products={catalog.filteredProducts}
        findSuggestionNames={catalog.findSuggestionNames}
        favoriteStoreIds={favoriteStoreIds}
        shoppingProductIds={shopping.productIds}
        total={catalog.total}
        hasMore={catalog.hasMore}
        onLoadMore={catalog.loadMore}
        sortMode={catalog.sortMode}
        onSaleOnly={catalog.onSaleOnly}
        storeFilterName={catalog.storeFilterName}
        onClearStoreFilter={catalog.clearStoreFilter}
        onChangeQuery={catalog.setQuery}
        onChangeCategory={catalog.setCategory}
        onChangeOnSaleOnly={catalog.setOnSaleOnly}
        onChangeSort={catalog.setSortMode}
        onSelectProduct={(productId) => {
          catalog.setSelectedProductId(productId);
          catalog.setRoute("detail");
        }}
        onAddToShoppingList={onAddShoppingProductFromHome}
      />
    );
  }

  return (
    <ProductDetailPanel alertEnabled={alertEnabled} onManageAlerts={onManageAlerts}
      product={catalog.selectedProduct}
      chart={catalog.chart}
      actionMessage={catalog.actionMessage}
      historyMessage={catalog.historyMessage}
      historyLoading={catalog.historyLoading}
      storePrices={catalog.storePrices}
      storePricesLoading={catalog.storePricesLoading}
      addSubmitting={catalog.addSubmitting}
      isInShoppingList={Boolean(
        catalog.selectedProduct && shopping.productIds.has(catalog.selectedProduct.id),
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
