import React from "react";
import { Pressable, Text, View } from "react-native";
import type { PriceChart } from "../../screens/nativeAppData";
import { st } from "../../screens/nativeAppStyles";
import type { MarketProduct, MarketStorePrice } from "../../services/marketData";
import { ProductDetailActions, ProductDetailHero } from "./ProductDetailHero";
import { ProductPriceTrendSection } from "./ProductPriceTrendSection";
import { ProductStoreComparison } from "./ProductStoreComparison";
import { buildStorePriceGroups, getProductPriceView } from "./productDetailData";

type ProductDetailPanelProps = {
  alertEnabled: boolean;
  trackedStore?: string;
  pushEnabled: boolean;
  onOpenAlertSettings: () => void;
  onRetryPrices: () => void;
  priceCheckedAt: number | null;
  onManageAlerts: () => void;
  product: MarketProduct | null;
  chart: PriceChart | null;
  actionMessage: string | null;
  historyMessage: string | null;
  historyLoading: boolean;
  storePrices: MarketStorePrice[];
  storePricesLoading: boolean;
  addSubmitting: boolean;
  isInShoppingList: boolean;
  onAddToShoppingList: () => void;
  onAddToWatchlist: () => void;
  onOpenStoreOnMap?: (storeId: string, storeName?: string) => void;
};

export function ProductDetailPanel({
  trackedStore, pushEnabled, onOpenAlertSettings, onRetryPrices, priceCheckedAt,
  alertEnabled,
  onManageAlerts,
  product,
  chart,
  actionMessage,
  historyMessage,
  historyLoading,
  storePrices,
  storePricesLoading,
  addSubmitting,
  isInShoppingList,
  onAddToShoppingList,
  onAddToWatchlist,
  onOpenStoreOnMap,
}: ProductDetailPanelProps) {
  const storePriceGroups = React.useMemo(() => buildStorePriceGroups(storePrices), [storePrices]);

  return (
    <View style={st.sectionStack}>
      {product ? (
        <ProductDetailContent alertEnabled={alertEnabled} onManageAlerts={onManageAlerts}
          {...{ trackedStore, pushEnabled, onOpenAlertSettings, onRetryPrices, priceCheckedAt }}
          product={product}
          chart={chart}
          actionMessage={actionMessage}
          historyMessage={historyMessage}
          historyLoading={historyLoading}
          storePriceGroups={storePriceGroups}
          storePricesLoading={storePricesLoading}
          addSubmitting={addSubmitting}
          isInShoppingList={isInShoppingList}
          onAddToShoppingList={onAddToShoppingList}
          onAddToWatchlist={onAddToWatchlist}
          onOpenStoreOnMap={onOpenStoreOnMap}
        />
      ) : (
        <View style={st.rowCard}>
          <Text style={st.itemMeta}>Product not found. Go back and choose again.</Text>
        </View>
      )}
    </View>
  );
}

type ProductDetailContentProps = Omit<ProductDetailPanelProps, "product" | "storePrices"> & {
  product: MarketProduct;
  storePriceGroups: ReturnType<typeof buildStorePriceGroups>;
};

function ProductDetailContent({
  trackedStore, pushEnabled, onOpenAlertSettings, onRetryPrices, priceCheckedAt,
  alertEnabled,
  onManageAlerts,
  product,
  chart,
  actionMessage,
  historyMessage,
  historyLoading,
  storePriceGroups,
  storePricesLoading,
  addSubmitting,
  isInShoppingList,
  onAddToShoppingList,
  onAddToWatchlist,
  onOpenStoreOnMap,
}: ProductDetailContentProps) {
  const priceView = getProductPriceView(product);
  const canOpenStore = Boolean(priceView.bestStoreId && priceView.bestStoreId !== "unlinked-store" && onOpenStoreOnMap);
  const openStore = () => {
    if (!priceView.bestStoreId) return;
    onOpenStoreOnMap?.(priceView.bestStoreId, priceView.bestStoreName ?? undefined);
  };

  const actions = {
    trackedStore, pushEnabled, onOpenAlertSettings, alertStore: priceView.bestStoreId ? priceView.bestStoreName ?? "Selected store" : "All stores",
    alertEnabled, onManageAlerts, addSubmitting, isInShoppingList, canOpenStore,
    onAddToShoppingList, onAddToWatchlist, onOpenStore: openStore,
  };
  return (
    <View style={st.productDetailStack}>
      {historyMessage ? (
        <View style={st.rowCard}>
          <Text accessibilityRole="alert" style={st.itemMeta}>{historyMessage}</Text>
          <Pressable accessibilityRole="button" onPress={onRetryPrices} style={st.inlinePill}>
            <Text style={st.inlinePillText}>Retry prices</Text>
          </Pressable>
        </View>
      ) : null}
      <ProductDetailHero product={product} priceView={priceView} priceUnavailable={Boolean(historyMessage)}
        priceCheckedAt={priceCheckedAt} {...actions} />

      {actionMessage ? <Text style={st.itemMeta}>{actionMessage}</Text> : null}


      {!historyMessage ? <ProductPriceTrendSection
        chart={chart}
        historyLoading={historyLoading}
      /> : null}

      {!historyMessage ? <ProductStoreComparison rows={storePriceGroups} loading={storePricesLoading} /> : null}
      {storePriceGroups.length > 0 ? <ProductDetailActions {...actions} canOpenStore={false} /> : null}
    </View>
  );
}
