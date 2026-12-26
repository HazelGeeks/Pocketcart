import { Image, Pressable, Text, View } from "react-native";
import type { MarketProduct } from "../../services/marketData";
import { money } from "../../screens/nativeAppData";
import { st } from "../../screens/nativeAppStyles";
import { marketingPalette as C } from "../../shared/design/palette";
import { categoryToIconVariant } from "../../utils/categoryIcon";
import { CategoryPlaceholderIcon } from "./CategoryPlaceholderIcon";
import { formatSignedPercent } from "./priceDisplay";
import type { ProductPriceView } from "./productDetailData";

type ProductDetailHeroProps = {
  alertEnabled: boolean;
  alertStore: string;
  trackedStore?: string;
  pushEnabled: boolean;
  onOpenAlertSettings: () => void;
  priceUnavailable?: boolean;
  priceCheckedAt?: number | null;
  onManageAlerts: () => void;
  product: MarketProduct;
  priceView: ProductPriceView;
  addSubmitting: boolean;
  isInShoppingList: boolean;
  canOpenStore: boolean;
  onAddToShoppingList: () => void;
  onAddToWatchlist: () => void;
  onOpenStore: () => void;
};

export function ProductDetailHero({ product, priceView, priceUnavailable, priceCheckedAt, ...actions }: ProductDetailHeroProps) {
  const {
    currentPrice,
    priceDelta,
    priceDeltaPercent,
    isRising,
    isDropping,
    hasTrend,
    storeLine,
    decisionText,
  } = priceView;
  const displayName = product.english_name?.trim() || product.korean_name?.trim() || "Unnamed product";

  return (
    <View style={st.productHeroCard}>
      {product.thumbnail_url ? (
        <Image
          source={{ uri: product.thumbnail_url }}
          style={st.productHeroImage}
          resizeMode="contain"
        />
      ) : (
        <View style={st.productHeroPlaceholder}>
          <CategoryPlaceholderIcon variant={categoryToIconVariant(product.category)} />
          <Text style={st.productHeroPlaceholderText}>
            {product.category || "Product"}
          </Text>
        </View>
      )}

      <View style={st.productHeroBody}>
        <View style={st.productHeroTitleRow}>
          <View style={st.productHeroTitleBlock}>
            <Text style={st.productHeroName}>
              {displayName}
            </Text>
          </View>
          {!priceUnavailable && currentPrice !== null ? (
            <Text style={st.productHeroDecision}>
              {hasTrend
                ? isDropping
                  ? "Buy"
                  : isRising
                    ? "Wait"
                    : "Monitor"
                : "New price"}
            </Text>
          ) : null}
        </View>

        {priceUnavailable ? (
          <Text style={st.productDecisionText}>Current price unavailable.</Text>
        ) : currentPrice === null ? (
          <Text style={st.productDecisionText}>No active sale. You can still add this item to your cart or set a price alert.</Text>
        ) : (
          <>
            <Text style={st.productHeroStore}>
              {priceView.bestStoreName ?? storeLine}
            </Text>

            <View style={st.productHeroPriceRow}>
              <View>
                <Text style={st.summaryLabel}>Current price</Text>
                <Text style={st.productHeroPrice}>
                  {money.format(currentPrice)}
                </Text>
                {product.unit ? (
                  <Text style={st.itemMeta}>per {product.unit}</Text>
                ) : null}
              </View>
              <View style={st.productHeroChangeCard}>
                <Text style={st.summaryLabel}>Change</Text>
                <Text
                  style={[
                    st.productHeroChange,
                    isRising
                      ? st.historyDiffUp
                      : isDropping
                        ? st.historyDiffDown
                        : undefined,
                  ]}
                >
                  {priceDelta !== null && priceDeltaPercent !== null
                    ? formatSignedPercent(priceDeltaPercent)
                    : "-"}
                </Text>
                <Text style={st.itemMeta} numberOfLines={1}>
                  vs last sale
                </Text>
              </View>
            </View>

            <Text style={st.productDecisionText}>{decisionText}</Text>
          </>
        )}

        {priceCheckedAt ? (
          <Text style={st.itemMeta}>Last checked {new Date(priceCheckedAt).toLocaleString("en-CA", {
            month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
          })}</Text>
        ) : null}
        <ProductDetailActions {...actions} />
      </View>
    </View>
  );
}

export function ProductDetailActions({
  addSubmitting, alertEnabled, alertStore, trackedStore, pushEnabled, onOpenAlertSettings,
  isInShoppingList, onAddToShoppingList, onAddToWatchlist,
  onManageAlerts, canOpenStore, onOpenStore,
}: Omit<ProductDetailHeroProps, "product" | "priceView">) {
  return (
    <>
      <View style={st.productHeroActions}>
        <Pressable
          accessibilityRole="button"
          onPress={onAddToShoppingList}
          style={[
            st.shoppingDetailAddBtn,
            { backgroundColor: C.primaryDeep },
            st.productHeroPrimaryAction,
          ]}
        >
          <Text
            style={[
              st.shoppingDetailAddText,
              { color: C.white },
            ]}
          >
            {isInShoppingList ? "Add another" : "Add to cart"}
          </Text>
        </Pressable>
        {canOpenStore ? (
          <Pressable
            accessibilityRole="button"
            onPress={onOpenStore}
            style={[
              st.watchlistSecondaryBtn,
              st.productHeroSecondaryAction,
            ]}
          >
            <Text style={st.watchlistSecondaryText}>View store map</Text>
          </Pressable>
        ) : null}
      </View>
      <Text style={st.shoppingFootnote}>{alertEnabled ? "Tracking" : "Track sales at"} {trackedStore ?? alertStore}</Text>
      <Pressable accessibilityRole="button" disabled={addSubmitting} onPress={alertEnabled ? onManageAlerts : onAddToWatchlist} style={st.shoppingAddButton}>
        <Text style={st.shoppingRefreshText}>{addSubmitting ? "Enabling…" : alertEnabled ? "Alert enabled · Manage" : "Notify me when on sale"}</Text>
      </Pressable>
      {alertEnabled && !pushEnabled ? (
        <Pressable accessibilityRole="button" onPress={onOpenAlertSettings} style={st.shoppingAddButton}>
          <Text style={st.shoppingRefreshText}>In-app alerts only · Open notification settings</Text>
        </Pressable>
      ) : null}
    </>
  );
}
