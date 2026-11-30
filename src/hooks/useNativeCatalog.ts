import React from "react";
import { productNameSearchText } from "../utils/productNames";
import { useHomeCatalogPages } from "./useHomeCatalogPages";
import { useCatalogStoreFilter } from "./useCatalogStoreFilter";
import {
  buildPreviousPriceRows,
  buildPriceChart,
  type HomeRoute,
  type NativeTabId,
} from "../screens/nativeAppData";
import {
  listProductPriceDetails,
  listProducts,
  type HomeCatalogQuery,
  type MarketProduct,
} from "../services/marketData";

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
  const [onSaleOnly, setOnSaleOnly] = React.useState(true);
  const [query, setQuery] = React.useState("");
  const [debouncedQuery, setDebouncedQuery] = React.useState("");
  const [category, setCategory] = React.useState("All");
  const [selectedProductId, setSelectedProductId] = React.useState("");
  const [linkedProduct, setLinkedProduct] = React.useState<MarketProduct | null>(null);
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
  const storeFilterIds = storeFilter.value?.ids ?? null;
  const storeFilterName = storeFilter.value?.name ?? null;
  const priceDetailsRequestIdRef = React.useRef(0);
  const pendingProductOpenRef = React.useRef(false);

  const storeIdsKey = [...new Set(storeFilterIds ?? favoriteStoreIds)].sort().join("|");
  const filterStores = storeFilterIds !== null;
  const pageQuery = React.useMemo<HomeCatalogQuery>(() => ({
    search: debouncedQuery, category, sort: sortMode, onSaleOnly, filterStores,
    preferredStoreIds: storeIdsKey ? storeIdsKey.split("|") : [],
  }), [debouncedQuery, category, sortMode, onSaleOnly, filterStores, storeIdsKey]);
  const { page, products: filteredProducts, loading, message, loadMore } =
    useHomeCatalogPages(profileId, pageQuery, activeTab === "home" && storeFilter.ready);

  React.useEffect(() => {
    if (page && category !== "All" && !page.categories.includes(category)) setCategory("All");
  }, [category, page]);

  // The search sheet also suggests names outside the pages already scrolled into view.
  const findSuggestionNames = React.useCallback(async (term: string) => {
    const { data } = await listProducts({
      search: term, onSaleOnly: pageQuery.onSaleOnly,
      preferredStoreIds: pageQuery.preferredStoreIds,
    });
    const originalSearch = pageQuery.search.toLowerCase();
    return data.filter((p) =>
      (!pageQuery.filterStores || pageQuery.preferredStoreIds.includes(p.preferred_store_id ?? "")) &&
      (pageQuery.category === "All" || p.category === pageQuery.category) &&
      (!originalSearch || (productNameSearchText(p) + " " + p.category).toLowerCase().includes(originalSearch))
    ).map((p) => p.english_name ?? "");
  }, [pageQuery]);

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

  React.useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query.trim()), 400);
    return () => clearTimeout(timer);
  }, [query]);

  const chart = React.useMemo(() => {
    if (!selectedProduct || priceHistory.length === 0) return null;
    return buildPriceChart(priceHistory, width, horizontalPad);
  }, [horizontalPad, priceHistory, selectedProduct, width]);

  const previousPriceRows = React.useMemo(() => buildPreviousPriceRows(chart), [chart]);

  const loadProductPriceDetails = React.useCallback(async (productId: string) => {
    const requestId = priceDetailsRequestIdRef.current + 1;
    priceDetailsRequestIdRef.current = requestId;
    if (!productId) {
      setPriceHistory([]);
      setStorePrices([]);
      setHistoryLoading(false);
      setStorePricesLoading(false);
      return;
    }
    setHistoryLoading(true);
    setStorePricesLoading(true);
    setPriceHistory([]);
    setStorePrices([]);
    setHistoryMessage(null);
    try {
      const { data, error } = await listProductPriceDetails(productId);
      if (priceDetailsRequestIdRef.current !== requestId) return;
      setPriceHistory(data.history);
      setStorePrices(data.storePrices);
      setHistoryMessage(error ?? null);
    } catch {
      if (priceDetailsRequestIdRef.current === requestId) {
        setHistoryMessage("Prices couldn't be loaded. Please reopen this product to retry.");
      }
    } finally {
      if (priceDetailsRequestIdRef.current === requestId) {
        setHistoryLoading(false);
        setStorePricesLoading(false);
      }
    }
  }, []);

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
    if (route === "catalog") setLinkedProduct(null);
  }, [route]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: clear action feedback after navigation or product changes
  React.useEffect(() => {
    setActionMessage(null);
  }, [route, selectedProductId]);

  React.useEffect(() => {
    if (activeTab !== "home" || route !== "detail" || !selectedProductId) return;
    void loadProductPriceDetails(selectedProductId);
    return () => { priceDetailsRequestIdRef.current += 1; };
  }, [activeTab, loadProductPriceDetails, route, selectedProductId]);

  const setRetailerFilter = React.useCallback(
    (storeIds: string[], storeName: string) => {
      storeFilter.change(storeIds.length ? { ids: storeIds, name: storeName } : null);
      setRoute("catalog");
      setSelectedProductId("");
      onOpenHome();
      showToast(`Showing deals at ${storeName}.`);
    },
    [onOpenHome, showToast, storeFilter.change],
  );

  const setStoreFilter = React.useCallback((id: string, name: string) => {
    setRetailerFilter([id], name);
  }, [setRetailerFilter]);

  const clearStoreFilter = React.useCallback(() => {
    storeFilter.change(null);
  }, [storeFilter.change]);

  const openProduct = React.useCallback(
    (product: MarketProduct) => {
      pendingProductOpenRef.current = true;
      setLinkedProduct(product);
      setSelectedProductId(product.id);
      setRoute("detail");
      onOpenHome();
    },
    [onOpenHome],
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
    onSaleOnly,
    openProduct,
    previousPriceRows,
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
    applyStoreFilter: storeFilter.change,
    storePrices,
    storePricesLoading,
  };
}
