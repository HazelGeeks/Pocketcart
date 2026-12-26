import React from "react";
import { AccessibilityInfo, Image, Pressable, Text, useWindowDimensions, View } from "react-native";
import { useLastCatalogSales } from "../../hooks/useLastCatalogSales";
import { money } from "../../screens/nativeAppData";
import { st } from "../../screens/nativeAppStyles";
import type { MarketProduct } from "../../services/marketData";
import { categoryToIconVariant } from "../../utils/categoryIcon";
import { HOME_PRODUCT_BATCH_SIZE } from "../../utils/infiniteScroll";
import { retailerNameFromStoreDisplayName } from "../../utils/retailerPriceDisplay";
import { HomeProductReveal } from "./HomeProductReveal";
import { CategoryPlaceholderIcon } from "./CategoryPlaceholderIcon";
import {
  displayPriceForProduct,
  formatPriceLabel,
  formatTrendLabel,
} from "./homeCatalogUtils";

type Props = {
  products: MarketProduct[];
  favoriteStoreIds: string[];
  shoppingProductIds: Set<string>;
  shoppingItems?: { productId: string; quantity: number; completed?: boolean }[];
  total: number;
  hasMore: boolean;
  loading: boolean;
  onLoadMore: () => void;
  onSelectProduct: (productId: string) => void;
  onAddToShoppingList: (productId: string) => void;
};

export function HomeProductList({
  products,
  favoriteStoreIds,
  shoppingProductIds,
  shoppingItems,
  total,
  hasMore,
  loading,
  onLoadMore,
  onSelectProduct,
  onAddToShoppingList,
}: Props) {
  const { width, fontScale } = useWindowDimensions();
  const stacked = width < 360 || fontScale > 1.15;
  const lastSales = useLastCatalogSales(products);
  const initialVisibleCount = React.useRef(products.length).current;
  const [reduceMotion, setReduceMotion] = React.useState(true);
  React.useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (active) setReduceMotion(enabled);
    }).catch(() => {});
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduceMotion);
    return () => { active = false; subscription.remove(); };
  }, []);
  const favoriteStoreIdSet = React.useMemo(() => new Set(favoriteStoreIds), [favoriteStoreIds]);

  return (
    <View key={fontScale} style={st.homeProductList}>
      <View style={st.homeResultsRow}>
        <Text style={st.itemMeta}>
          Showing {products.length} of {total}
        </Text>
      </View>
      {products.map((product, index) => {
        const displayName = product.english_name?.trim() || product.korean_name || "Unnamed product";
        const preferred = product.preferred_store_price !== null;
        const effectiveDelta = preferred ? product.preferred_price_delta : product.price_delta;
        const displayPrice = displayPriceForProduct(product);
        const previous = preferred ? product.preferred_previous_price : product.previous_price;
        const trendLabel = formatTrendLabel(product);
        const trendStyle =
          effectiveDelta === null || effectiveDelta === 0
            ? st.homeDeltaFlat
            : effectiveDelta < 0
              ? st.homeDeltaDown
              : st.homeDeltaUp;
        const hasTrend = Boolean(trendLabel && previous !== null);
        const storeName = product.preferred_store_name ?? product.best_store_name;
        const retailerName = storeName ? retailerNameFromStoreDisplayName(storeName) : null;
        const lastSale = displayPrice === null ? lastSales.get(product.id) : undefined;
        const priceLabel = formatPriceLabel(displayPrice);
        const recentLabel = lastSale ? `Last sale ${money.format(lastSale.price)} · ended ${lastSale.ended}` : null;
        const item = shoppingItems?.find(item => item.productId === product.id);
        const quantity = item ? (item.completed ? 0 : item.quantity) : Number(shoppingProductIds.has(product.id));
        const inList = quantity > 0;
        const atLimit = quantity >= 99;
        const action = atLimit ? "Cart limit" : inList ? "Add another" : item?.completed ? "Add back" : "Add to cart";
        const favorite = Boolean(
          product.preferred_store_id && favoriteStoreIdSet.has(product.preferred_store_id),
        );
        return (
          <HomeProductReveal key={product.id} animate={index >= initialVisibleCount} reduceMotion={reduceMotion}
            delay={(index % HOME_PRODUCT_BATCH_SIZE) * 35}>
            <View style={st.homeProductRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={[`Open ${displayName}`, product.category, product.unit, retailerName, priceLabel, recentLabel, trendLabel].filter(Boolean).join(", ")}
                onPress={() => onSelectProduct(product.id)}
                style={[st.homeProductOpen, stacked && st.homeProductOpenStacked]}
              >
                {product.thumbnail_url ? (
                  <Image
                    source={{ uri: product.thumbnail_url }}
                    style={[st.homeProductThumb, !hasTrend && st.homeProductThumbCompact]}
                    resizeMode="contain"
                  />
                ) : (
                  <View style={[st.homeProductThumbPlaceholder, !hasTrend && st.homeProductThumbCompact]}>
                    <CategoryPlaceholderIcon variant={categoryToIconVariant(product.category)} />
                  </View>
                )}
                <View style={st.homeProductMain}>
                  <View style={st.homeProductTitleRow}>
                    <Text style={[st.itemName, st.homeProductName]} numberOfLines={stacked ? undefined : 2}>
                      {effectiveDelta !== null && effectiveDelta < 0 ? (
                        <Text style={st.homeDealInline}>Deal</Text>
                      ) : null}
                      {effectiveDelta !== null && effectiveDelta < 0 ? " " : null}
                      {displayName}
                    </Text>
                    {favorite ? <Text style={st.homeFavoriteTag}>My store</Text> : null}
                  </View>
                  <Text style={st.itemMeta} numberOfLines={stacked ? undefined : 1}>
                    {product.category}
                    {product.unit ? ` / ${product.unit}` : ""}
                  </Text>
                  {retailerName ? <Text style={st.homeStoreLine} numberOfLines={stacked ? undefined : 1}>
                    {retailerName}
                  </Text> : null}
                  {recentLabel ? <Text style={st.itemMeta}>{recentLabel}</Text> : null}
                  {hasTrend && previous !== null ? (
                    <Text style={st.homeTrendLine} numberOfLines={1}>
                      <Text style={[st.homeDeltaText, trendStyle]}>{trendLabel}</Text>
                      <Text style={st.itemMeta}> Last {money.format(previous)}</Text>
                    </Text>
                  ) : null}
                </View>
              </Pressable>
              <View style={stacked ? st.homeProductPriceRow : st.homeProductPriceCol}>
                {displayPrice === null ? (
                  <Text style={st.itemMeta} accessible={false}>{priceLabel}</Text>
                ) : (
                  <Text style={st.dealPrice} numberOfLines={stacked ? undefined : 1} accessible={false}>{priceLabel}</Text>
                )}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${action}, ${displayName}${inList ? `, ${quantity} in cart` : ""}`}
                  accessibilityState={{ disabled: atLimit }}
                  disabled={atLimit}
                  onPress={() => onAddToShoppingList(product.id)}
                  style={[st.homeListBtn, inList && st.homeListBtnActive]}
                >
                  <Text style={[st.homeListBtnText, inList && st.homeListBtnTextActive]}>
                    {action}
                  </Text>
                  {inList ? <Text style={st.itemMeta}>{quantity} in cart</Text> : null}
                </Pressable>
              </View>
            </View>
          </HomeProductReveal>
        );
      })}
      {hasMore ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Load more products" disabled={loading} onPress={onLoadMore} style={st.homeFeedFooter}>
          <Text style={st.itemMeta}>{loading ? "Loading more…" : "Load more"}</Text>
        </Pressable>
      ) : products.length > HOME_PRODUCT_BATCH_SIZE ? (
        <View style={st.homeFeedFooter}><Text style={st.itemMeta}>You're all caught up</Text></View>
      ) : null}
    </View>
  );
}
