import type { CatalogStoreFilter } from "../../services/catalogStoreFilters";
import React from "react";
import { Keyboard, Pressable, ScrollView, Text, useWindowDimensions, View } from "react-native";
import { st } from "../../screens/nativeAppStyles";
import { marketingPalette as C } from "../../shared/design/palette";
import type { MarketProduct } from "../../services/marketData";
import { HomeSearchSheet } from "./HomeSearchSheet";
import { AppIcon } from "../icons/AppIcon";
import { CategoryFilterTile } from "./CategoryFilterTile";
import { HomeCatalogFilterSheet } from "./HomeCatalogFilterSheet";
import type { HomeSortMode } from "./homeCatalogUtils";

type Props = {
  preferredBrands?: string[];
  onOpenMap: () => void;
  storeFilterIds: string[] | null;
  storeFilterReady: boolean;
  onApplyStoreFilter: (value: CatalogStoreFilter) => void;
  profileId: string | null;
  products: MarketProduct[];
  findSuggestionNames: (term: string) => Promise<string[]>;
  favoriteStoreIds: string[];
  onSelectRetailer: (ids: string[], name: string) => void;
  query: string;
  category: string;
  categories: string[];
  sortMode: HomeSortMode;
  onSaleOnly: boolean;
  storeFilterName: string | null;
  onClearStoreFilter: () => void;
  onLeaveFlyer?: () => void;
  showFlyerBack?: boolean;
  onChangeQuery: (value: string) => void;
  onChangeCategory: (value: string) => void;
  onChangeOnSaleOnly: (value: boolean) => void;
  onChangeSort: (mode: HomeSortMode) => void;
};

export function HomeCatalogControls({
  preferredBrands,
  onOpenMap,
  profileId, products, findSuggestionNames, favoriteStoreIds, onSelectRetailer, storeFilterIds, storeFilterReady, onApplyStoreFilter,
  query,
  category,
  categories,
  sortMode,
  onSaleOnly,
  storeFilterName,
  onClearStoreFilter,
  onLeaveFlyer,
  showFlyerBack = true,
  onChangeQuery,
  onChangeCategory,
  onChangeOnSaleOnly,
  onChangeSort,
}: Props) {
  const [searchOpen, setSearchOpen] = React.useState(false);
  const [filterOpen, setFilterOpen] = React.useState(false);
  const { fontScale } = useWindowDimensions();
  const filters = [
    storeFilterName && `Stores: ${storeFilterName}`,
    onSaleOnly && "On sale",
    category && category !== "All" && category,
    sortMode === "biggestDrop" && "Biggest drop",
    sortMode === "lowestPrice" && "Lowest price",
  ].filter(Boolean).join(" · ");

  return (
    <>
      {searchOpen ? <HomeSearchSheet key={profileId ?? "guest"} query={query} profileId={profileId} products={products} findSuggestionNames={findSuggestionNames} favoriteStoreIds={favoriteStoreIds}
        onClose={() => setSearchOpen(false)}
        onSearch={(value) => {
          setSearchOpen(false);
          onChangeCategory("All");
          onChangeQuery(value);
        }}
        onStore={(ids, name) => { setSearchOpen(false); onSelectRetailer(ids, name); }} /> : null}
      <View style={st.dealSearchRow}>
        <View style={st.homeSearchToolbar}>
          <View style={st.searchCard} key={fontScale}>
            <Pressable accessibilityRole="button" accessibilityLabel={query ? `Edit search: ${query}` : "Search products and stores"}
              onPress={() => setSearchOpen(true)} style={st.homeSearchPrompt}>
              <Text numberOfLines={query ? 1 : undefined} style={[st.searchInput, { color: query ? C.text : C.textMuted }]}>
                {query || "Search products and stores"}
              </Text>
            </Pressable>
            {query ? (
              <Pressable accessibilityRole="button" accessibilityLabel="Clear search"
                onPress={() => onChangeQuery("")} style={st.homeClearSearch}>
                <AppIcon name="close" color={C.primaryDeep} size={19} />
              </Pressable>
            ) : null}
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Store map" onPress={onOpenMap} style={st.homeFilterButton}>
            <AppIcon name="map" color={C.primaryDeep} size={21} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Sort and filter products"
            disabled={!storeFilterReady}
            accessibilityState={{ expanded: filterOpen }}
            onPress={() => { Keyboard.dismiss(); setFilterOpen(true); }}
            style={[st.homeFilterButton, (filterOpen || Boolean(filters)) && st.homeFilterButtonActive]}
          >
            <AppIcon name="filter" color={C.primaryDeep} size={21} strokeWidth={2.2} />
          </Pressable>
        </View>
        {filters || onLeaveFlyer ? (
          <View style={st.homeSaleNotice}>
            <Text style={[st.sectionSub, st.homeSaleMessage]}>{filters}</Text>
            {onLeaveFlyer ? (showFlyerBack && (
              <Pressable accessibilityRole="button" onPress={onLeaveFlyer} style={st.inlinePill}>
                <Text style={st.inlinePillText}>Back to my results</Text>
              </Pressable>
            )) : storeFilterName ? (
              <Pressable accessibilityRole="button" accessibilityLabel="Clear store filter" onPress={onClearStoreFilter} style={st.inlinePill}>
                <Text style={st.inlinePillText}>Clear stores</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
        {filterOpen ? (
          <HomeCatalogFilterSheet preferredBrands={preferredBrands} key={profileId ?? "guest"}
            storeFilter={storeFilterIds ? { ids: storeFilterIds, name: storeFilterName ?? "Selected stores" } : null} onSaleOnly={onSaleOnly} sortMode={sortMode}
            onClose={() => setFilterOpen(false)}
            onApply={(nextOnSaleOnly, nextSortMode, nextStores) => {
              onApplyStoreFilter(nextStores);
              setFilterOpen(false);
              // Sorting or picking stores should preserve automatic sale discovery.
              if (nextOnSaleOnly !== onSaleOnly) onChangeOnSaleOnly(nextOnSaleOnly);
              onChangeSort(nextSortMode);
            }} />
        ) : null}
        {categories.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={st.categoryRow}
          >
            {["All", ...categories].map((option) => {
              const active = category === option;
              return (
                <CategoryFilterTile
                  key={option}
                  active={active}
                  label={option}
                  onPress={() => onChangeCategory(option)}
                />
              );
            })}
          </ScrollView>
        ) : null}
      </View>
    </>
  );
}
