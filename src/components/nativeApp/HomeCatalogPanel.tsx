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
  shoppingProductIds: Set<string>;
  total: number;
  hasMore: boolean;
  onLoadMore: () => void;
  storeFilterName: string | null;
  onClearStoreFilter: () => void;
  onChangeQuery: (value: string) => void;
  onChangeCategory: (value: string) => void;
  onChangeOnSaleOnly: (value: boolean) => void;
  onChangeSort: (mode: HomeSortMode) => void;
  onSelectProduct: (productId: string) => void;
  onAddToShoppingList: (productId: string) => void;
};

export function HomeCatalogPanel(props: Props) {
  return (
    <View style={st.sectionStack}>
      <HomePhotoBanner />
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
      {props.loading && props.products.length === 0 ? (
        <View style={st.rowCard}>
          <Text style={st.itemMeta}>Loading products...</Text>
        </View>
      ) : props.products.length === 0 && props.message ? null : props.products.length === 0 ? (
        <View style={st.rowCard}>
          <Text style={st.itemMeta}>
            {props.storeFilterName && props.onSaleOnly
              ? "No current sales at the selected stores yet."
              : props.onSaleOnly
                ? "No current sales right now. Check back after the next weekly update."
                : "No products match your search or filters."}
          </Text>
        </View>
      ) : (
        <HomeProductList
          products={props.products}
          favoriteStoreIds={props.favoriteStoreIds}
          shoppingProductIds={props.shoppingProductIds}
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
