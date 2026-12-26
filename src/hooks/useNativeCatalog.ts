import React from "react";
import { compareActiveStorePrices } from "../utils/saleSession";
import { useHomeCatalogPages } from "./useHomeCatalogPages";
import { useCatalogStoreFilter } from "./useCatalogStoreFilter";
import {
  buildPriceChart,
  type HomeRoute,
  type NativeTabId,
} from "../screens/nativeAppData";
import {
  listProductPriceDetails,
  listHomeCatalogPage,
  type HomeCatalogQuery,
  type MarketProduct,
  type MarketStorePrice,
} from "../services/marketData";

// Keep the hero, map and alert action on the very same snapshot as the comparison.
export function productWithLatestPrices(
  product: MarketProduct, prices: MarketStorePrice[], preferredStores: string[],
): MarketProduct {
  const scope = new Set(preferredStores);
  const sorted = prices.filter(row => row.product_id === product.id).sort(compareActiveStorePrices);
  const best = sorted[0];
  const preferred = sorted.find(row => scope.has(row.store_id));
  return {
    ...product,
    best_store_id: best?.store_id ?? null, best_store_name: best?.store_name ?? null,
    best_store_area: best?.store_area ?? null, best_store_price: best?.price ?? null,
    current_price: best?.price ?? null, previous_price: best?.previous_price ?? null,
    price_delta: best?.price_delta ?? null, price_delta_percent: best?.price_delta_percent ?? null,
    price_compare_label: best?.comparison_label ?? "",
    price_compare_current_batch: best?.comparison_session_current ?? null,
    price_compare_previous_batch: best?.comparison_session_previous ?? null,
    preferred_store_id: preferred?.store_id ?? null, preferred_store_name: preferred?.store_name ?? null,
    preferred_store_area: preferred?.store_area ?? null, preferred_store_price: preferred?.price ?? null,
    preferred_previous_price: preferred?.previous_price ?? null,
    preferred_price_delta: preferred?.price_delta ?? null,
    preferred_price_delta_percent: preferred?.price_delta_percent ?? null,
    preferred_price_compare_current_batch: preferred?.comparison_session_current ?? null,
  };
}

type UseNativeCatalogOptions = {
  profileId: string | null;
  activeTab: NativeTabId;
  favoriteStoreIds: string[];
  horizontalPad: number;
  onOpenHome: () => void;
  showToast: (message: string) => void;
  width: number;
};

export default function useNativeCatalog({
  profileId,
  activeTab,
  favoriteStoreIds,
  horizontalPad,
  onOpenHome,
  showToast,
  width,
}: UseNativeCatalogOptions) {
  const [route, setRoute] = React.useState<HomeRoute>("catalog");
  const [sortMode, setSortMode] = React.useState<"deals" | "lowestPrice" | "biggestDrop">("deals");
  // Until a shopper chooses a filter, lead with deals and search all products.
  const [salePreference, setOnSaleOnly] = React.useState<boolean | null>(null);
  // The search sheet owns the draft and debounces suggestions. This is the
  // submitted value, so never show the previous results under a new label.
  const [query, setQuery] = React.useState("");
  const [category, setCategory] = React.useState("All");
  const [selectedProductId, setSelectedProductId] = React.useState("");
  const [linkedProduct, setLinkedProduct] = React.useState<MarketProduct | null>(null);
  const [linkedStore, setLinkedStore] = React.useState<string | null>(null);
  const [priceHistory, setPriceHistory] = React.useState<
    Awaited<ReturnType<typeof listProductPriceDetails>>["data"]["history"]
  >([]);
  const [storePrices, setStorePrices] = React.useState<
    Awaited<ReturnType<typeof listProductPriceDetails>>["data"]["storePrices"]
  >([]);
  const [historyLoading, setHistoryLoading] = React.useState(false);
  const [storePricesLoading, setStorePricesLoading] = React.useState(false);
  const [historyMessage, setHistoryMessage] = React.useState<string | null>(null);
  const [actionMessage, setActionMessage] = React.useState<string | null>(null);
  const [addSubmitting, setAddSubmitting] = React.useState(false);
  const storeFilter = useCatalogStoreFilter(profileId, showToast);
  const [flyer, setFlyer] = React.useState<{
    ids: string[]; name: string;
    previous: { query: string; category: string; salePreference: boolean | null; sortMode: typeof sortMode };
  } | null>(null);
  const storeFilterIds = flyer?.ids ?? storeFilter.value?.ids ?? null;
  const storeFilterName = flyer?.name ?? storeFilter.value?.name ?? null;
  const [priceCheckedAt, setPriceCheckedAt] = React.useState<number | null>(null);
  const priorOwner = React.useRef(profileId);
  React.useEffect(() => {
    const previous = priorOwner.current;
    priorOwner.current = profileId;
    // A guest signing in at a product must be able to finish that action.
    if (!previous || previous === profileId) return;
    setFlyer(null);
    setQuery("");
    setCategory("All");
    setSortMode("deals");
    setOnSaleOnly(null);
    setLinkedProduct(null);
    setRoute("catalog");
    setSelectedProductId("");
  }, [profileId]);
  const priceDetailsRequestIdRef = React.useRef(0);
  const pendingProductOpenRef = React.useRef(false);

  const storeIdsKey = [...new Set(storeFilterIds ?? favoriteStoreIds)].sort().join("|");
  const filterStores = storeFilterIds !== null;
  const onSaleOnly = salePreference ?? !query;
  const pageQuery = React.useMemo<HomeCatalogQuery>(() => ({
    search: query, category, sort: sortMode, onSaleOnly, filterStores,
    preferredStoreIds: storeIdsKey ? storeIdsKey.split("|") : [],
  }), [query, category, sortMode, onSaleOnly, filterStores, storeIdsKey]);
  const { page, products: filteredProducts, loading, message, loadMore, refresh, activation } =
    useHomeCatalogPages(
      profileId, pageQuery, activeTab === "home" && storeFilter.ready,
      salePreference === null && !filterStores && !query,
      route === "detail",
    );

  React.useEffect(() => {
    if (page && category !== "All" && !page.categories.includes(category)) setCategory("All");
  }, [category, page]);

  // Match the result page's filters, including the reset to All categories on submit.
  const findSuggestionNames = React.useCallback(async (term: string) => {
    const result = await listHomeCatalogPage({
      ...pageQuery, search: term, category: "All", onSaleOnly: salePreference ?? false,
    }, null, 12);
    return result.products.map((p) => p.korean_name?.toLowerCase().includes(term.toLowerCase())
      ? p.korean_name : p.english_name || p.korean_name || "");
  }, [pageQuery, salePreference]);

  const selectedProduct = React.useMemo(
    () =>
      (linkedProduct?.id === selectedProductId ? linkedProduct : null) ??
      filteredProducts.find((product) => product.id === selectedProductId) ??
      filteredProducts[0] ??
      null,
    [filteredProducts, linkedProduct, selectedProductId],
  );

  const productById = React.useMemo(
    () =>
      new Map(
        [...(page?.products ?? []), ...(linkedProduct ? [linkedProduct] : [])].map((product) => [
          product.id,
          product,
        ]),
      ),
    [linkedProduct, page],
  );

  const chart = React.useMemo(() => {
    if (!selectedProduct || priceHistory.length === 0) return null;
    return buildPriceChart(priceHistory, width, horizontalPad);
  }, [horizontalPad, priceHistory, selectedProduct, width]);

  const loadProductPriceDetails = React.useCallback(async (productId: string, force = false) => {
    const requestId = priceDetailsRequestIdRef.current + 1;
    priceDetailsRequestIdRef.current = requestId;
    if (!productId) {
      setPriceHistory([]);
      setStorePrices([]);
      setHistoryLoading(false);
      setStorePricesLoading(false);
      return;
    }
    if (!force) setPriceCheckedAt(null);
    setHistoryLoading(true);
    setStorePricesLoading(true);
    setPriceHistory([]);
    setStorePrices([]);
    setHistoryMessage(null);
    try {
      const { data, error, checkedAt } = await listProductPriceDetails(productId, force);
      if (priceDetailsRequestIdRef.current !== requestId) return;
      if (error) throw new Error(error);
      setLinkedProduct(current => current?.id === productId
        ? productWithLatestPrices(current, data.storePrices, linkedStore ? [linkedStore] : storeIdsKey ? storeIdsKey.split("|") : [])
        : current);
      setPriceCheckedAt(checkedAt ?? Date.now());
      setPriceHistory(data.history);
      setStorePrices(data.storePrices);
    } catch {
      if (priceDetailsRequestIdRef.current === requestId) {
        setHistoryMessage("Prices couldn’t be refreshed. Check your connection and try again.");
      }
    } finally {
      if (priceDetailsRequestIdRef.current === requestId) {
        setHistoryLoading(false);
        setStorePricesLoading(false);
      }
    }
  }, [linkedStore, storeIdsKey]);

  React.useEffect(() => {
    if (activeTab !== "home") return;
    if (pendingProductOpenRef.current) pendingProductOpenRef.current = false;
    else setRoute("catalog");
  }, [activeTab]);

  React.useEffect(() => {
    if (linkedProduct?.id === selectedProductId) return;
    if (filteredProducts.length === 0) {
      setSelectedProductId("");
      return;
    }
    if (!filteredProducts.some((product) => product.id === selectedProductId)) {
      setSelectedProductId(filteredProducts[0].id);
    }
  }, [filteredProducts, linkedProduct, selectedProductId]);

  React.useEffect(() => {
    if (route === "catalog") { setLinkedProduct(null); setLinkedStore(null); }
  }, [route]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: clear action feedback after navigation or product changes
  React.useEffect(() => {
    setActionMessage(null);
  }, [route, selectedProductId]);

  const lastActivation = React.useRef(activation);
  React.useEffect(() => {
    const resumed = activation !== lastActivation.current;
    lastActivation.current = activation;
    if (activeTab !== "home" || route !== "detail" || !selectedProductId) return;
    void loadProductPriceDetails(selectedProductId, resumed);
    return () => { priceDetailsRequestIdRef.current += 1; };
  }, [activation, activeTab, loadProductPriceDetails, route, selectedProductId]);

  const openFlyer = React.useCallback((ids: string[], name: string) => {
    if (!ids.length) return;
    setFlyer(current => ({ ids, name, previous: current?.previous ?? { query, category, salePreference, sortMode } }));
    setQuery("");
    setCategory("All");
    setOnSaleOnly(true);
    setRoute("catalog");
    setSelectedProductId("");
    onOpenHome();
  }, [category, query, salePreference, sortMode, onOpenHome]);

  const leaveFlyer = React.useCallback(() => {
    if (!flyer) return;
    setQuery(flyer.previous.query);
    setCategory(flyer.previous.category);
    setSortMode(flyer.previous.sortMode);
    setOnSaleOnly(flyer.previous.salePreference);
    setFlyer(null);
  }, [flyer]);

  const setRetailerFilter = React.useCallback(
    (storeIds: string[], storeName: string) => {
      if (flyer) { setFlyer(null); setOnSaleOnly(flyer.previous.salePreference); }
      storeFilter.change(storeIds.length ? { ids: storeIds, name: storeName } : null);
      setRoute("catalog");
      setSelectedProductId("");
      onOpenHome();
      showToast(`Showing deals at ${storeName}.`);
    },
    [flyer, onOpenHome, showToast, storeFilter.change],
  );

  const setStoreFilter = React.useCallback((id: string, name: string) => {
    setRetailerFilter([id], name);
  }, [setRetailerFilter]);

  const clearStoreFilter = React.useCallback(() => {
    if (flyer) leaveFlyer();
    else storeFilter.change(null);
  }, [flyer, leaveFlyer, storeFilter.change]);

  const openProduct = React.useCallback(
    (product: MarketProduct, storeId?: string | null) => {
      setLinkedStore(storeId ?? null);
      pendingProductOpenRef.current = activeTab !== "home";
      setLinkedProduct(product);
      setSelectedProductId(product.id);
      setRoute("detail");
      onOpenHome();
    },
    [activeTab, onOpenHome],
  );

  return {
    actionMessage,
    addSubmitting,
    categories: page?.categories ?? [],
    category,
    total: page?.total ?? 0,
    hasMore: Boolean(page && (page.next || page.visible < page.products.length)),
    loadMore,
    chart,
    clearStoreFilter,
    filteredProducts,
    findSuggestionNames,
    historyLoading,
    historyMessage,
    loading: loading || !storeFilter.ready,
    message,
    onSaleOnly: onSaleOnly && !page?.showingAll,
    showingAll: page?.showingAll ?? false,
    refresh,
    priceCheckedAt,
    retryPrices: () => void loadProductPriceDetails(selectedProductId, true),
    viewingFlyer: Boolean(flyer),
    openFlyer, leaveFlyer,
    openProduct,
    productById,
    query,
    route,
    selectedProduct,
    setActionMessage,
    setAddSubmitting,
    setCategory,
    setOnSaleOnly,
    setQuery,
    setRoute,
    setSelectedProductId,
    setSortMode,
    setStoreFilter,
    setRetailerFilter,
    sortMode,
    storeFilterName,
    storeFilterIds,
    storeFilterReady: storeFilter.ready,
    applyStoreFilter: (value: Parameters<typeof storeFilter.change>[0]) => {
      if (!flyer) storeFilter.change(value);
      else if (value) setFlyer({ ...flyer, ...value });
      else leaveFlyer();
    },
    storePrices,
    storePricesLoading,
  };
}
