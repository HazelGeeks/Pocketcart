import type { CatalogStoreFilter } from "../../services/catalogStoreFilters";
import { Pressable, Text, View } from "react-native";
import { st } from "../../screens/nativeAppStyles";
import type { MarketProduct } from "../../services/marketData";
import { HomeCatalogControls } from "./HomeCatalogControls";
import { HomePhotoBanner } from "./HomePhotoDiscovery";
import { HomeProductList } from "./HomeProductList";
import type { HomeSortMode } from "./homeCatalogUtils";

type Props = {
  preferredBrands?: string[];
  onOpenMap: () => void;
  storeFilterIds: string[] | null;
  storeFilterReady: boolean;
  onApplyStoreFilter: (value: CatalogStoreFilter) => void;
  profileId: string | null;
  onSelectRetailer: (ids: string[], name: string) => void;
  query: string;
  category: string;
  categories: string[];
  message: string | null;
  actionMessage: string | null;
  loading: boolean;
  products: MarketProduct[];
  findSuggestionNames: (term: string) => Promise<string[]>;
  favoriteStoreIds: string[];
  sortMode: HomeSortMode;
  onSaleOnly: boolean;
  showingAll: boolean;
  onRefreshSales: () => void;
  shoppingProductIds: Set<string>;
  shoppingItems?: { productId: string; quantity: number; completed?: boolean }[];
  total: number;
  hasMore: boolean;
  onLoadMore: () => void;
  storeFilterName: string | null;
  onClearStoreFilter: () => void;
  onLeaveFlyer?: () => void;
  onChangeQuery: (value: string) => void;
  onChangeCategory: (value: string) => void;
  onChangeOnSaleOnly: (value: boolean) => void;
  onChangeSort: (mode: HomeSortMode) => void;
  onSelectProduct: (productId: string) => void;
  onAddToShoppingList: (productId: string) => void;
};

export function HomeCatalogPanel(props: Props) {
  const hasResults = props.products.length > 0;
  const browsing = !props.query && props.category === "All" && !props.storeFilterName && !props.onLeaveFlyer;
  return (
    <View style={st.sectionStack}>
      {browsing && hasResults ? <HomePhotoBanner /> : null}
      <HomeCatalogControls
        preferredBrands={props.preferredBrands}
        onOpenMap={props.onOpenMap}
        key={props.profileId ?? "guest"}
        profileId={props.profileId}
        storeFilterIds={props.storeFilterIds}
        storeFilterReady={props.storeFilterReady}
        onApplyStoreFilter={props.onApplyStoreFilter}
        products={props.products}
        findSuggestionNames={props.findSuggestionNames}
        favoriteStoreIds={props.favoriteStoreIds}
        onSelectRetailer={props.onSelectRetailer}
        query={props.query}
        category={props.category}
        categories={props.categories}
        sortMode={props.sortMode}
        onSaleOnly={props.onSaleOnly}
        storeFilterName={props.storeFilterName}
        onClearStoreFilter={props.onClearStoreFilter}
        onLeaveFlyer={props.onLeaveFlyer}
        showFlyerBack={hasResults || props.loading || Boolean(props.message)}
        onChangeQuery={props.onChangeQuery}
        onChangeCategory={props.onChangeCategory}
        onChangeOnSaleOnly={props.onChangeOnSaleOnly}
        onChangeSort={props.onChangeSort}
      />
      {props.message ? (
        <View style={st.rowCard}>
          <Text style={st.itemMeta}>{props.message}</Text>
          <Pressable accessibilityRole="button" onPress={props.onLoadMore}><Text style={st.inlinePillText}>Try again</Text></Pressable>
        </View>
      ) : null}
      {props.actionMessage ? (
        <View style={st.rowCard}>
          <Text style={st.itemMeta}>{props.actionMessage}</Text>
        </View>
      ) : null}
      {props.showingAll && props.products.length > 0 && !props.message ? (
        <View style={st.homeSaleNotice}>
          <Text style={[st.itemMeta, st.homeSaleMessage]} accessibilityLiveRegion="polite">
            {props.category === "All" ? "No active sales. Showing all products." : "No active sales in this category."}
          </Text>
          <Pressable accessibilityRole="button" disabled={props.loading} onPress={props.onRefreshSales} style={st.inlinePill}>
            <Text style={st.inlinePillText}>{props.loading ? "Checking…" : "Check for sales"}</Text>
          </Pressable>
        </View>
      ) : null}
      {props.loading && props.products.length === 0 ? (
        <View style={st.rowCard}>
          <Text style={st.itemMeta}>Loading products...</Text>
        </View>
      ) : props.products.length === 0 && props.message ? null : props.products.length === 0 ? (
        <View style={st.rowCard}>
          <Text style={st.itemMeta}>
            {props.storeFilterName
              ? "No matching products at the selected stores."
              : props.onSaleOnly
                ? "No matching sales right now."
                : "No products match your search or filters."}
          </Text>
          {props.onLeaveFlyer ? (
            <Pressable accessibilityRole="button" style={st.inlinePill} onPress={props.onLeaveFlyer}>
              <Text style={st.inlinePillText}>Back to my results</Text>
            </Pressable>
          ) : props.storeFilterName || props.onSaleOnly ? (
            <Pressable accessibilityRole="button" style={st.inlinePill} onPress={() => {
              if (props.storeFilterName) props.onClearStoreFilter();
              props.onChangeOnSaleOnly(false);
              props.onChangeCategory("All");
            }}>
              <Text style={st.inlinePillText}>
                {props.query ? "Search all products" : "View all products"}
              </Text>
            </Pressable>
          ) : null}
          {props.query && !props.onLeaveFlyer ? (
            <Pressable accessibilityRole="button" style={st.inlinePill} onPress={() => props.onChangeQuery("")}>
              <Text style={st.inlinePillText}>Clear search</Text>
            </Pressable>
          ) : null}
        </View>
      ) : (
        <HomeProductList
          products={props.products}
          favoriteStoreIds={props.favoriteStoreIds}
          shoppingProductIds={props.shoppingProductIds}
          shoppingItems={props.shoppingItems}
          total={props.total}
          hasMore={props.hasMore}
          loading={props.loading}
          onLoadMore={props.onLoadMore}
          onSelectProduct={props.onSelectProduct}
          onAddToShoppingList={props.onAddToShoppingList}
        />
      )}
    </View>
  );
}
