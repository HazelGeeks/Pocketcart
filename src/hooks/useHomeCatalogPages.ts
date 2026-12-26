import React from "react";
import { AppState } from "react-native";
import {
  listHomeCatalogPage,
  type HomeCatalogPage,
  type HomeCatalogQuery,
} from "../services/marketData";
import { HOME_PRODUCT_BATCH_SIZE, nextVisibleProductCount } from "../utils/infiniteScroll";

type LoadedPage = HomeCatalogPage & { visible: number; loadedAt: number; key: string; showingAll: boolean };
const CACHE_MS = 60_000;
const MAX_CACHED_QUERIES = 8;

export function useHomeCatalogPages(
  owner: string | null,
  query: HomeCatalogQuery,
  enabled: boolean,
  allowSaleFallback = false,
  detailOpen = false,
) {
  const viewingDetail = React.useRef(detailOpen);
  viewingDetail.current = detailOpen;
  const key = JSON.stringify([owner, query, allowSaleFallback]);
  const cache = React.useRef(new Map<string, LoadedPage>());
  const [page, setPage] = React.useState<LoadedPage | null>(null);
  const [activation, setActivation] = React.useState(0);
  const [loading, setLoading] = React.useState(false);
  const [message, setMessage] = React.useState<string | null>(null);
  const generation = React.useRef(0);
  const pending = React.useRef(false);
  const failedPage = React.useRef<LoadedPage | null>(null);

  const remember = React.useCallback((next: LoadedPage) => {
    const entries = cache.current;
    entries.delete(next.key);
    entries.set(next.key, next);
    if (entries.size > MAX_CACHED_QUERIES) entries.delete(entries.keys().next().value!);
    setPage(next);
  }, []);

  const fetchPage = React.useCallback(
    async (previous: LoadedPage | null) => {
      if (!enabled || pending.current) return;
      pending.current = true;
      const request = generation.current;
      setMessage(null);
      setLoading(true);
      try {
        // A cursor belongs to the filter that produced it. Keep browsing the
        // same catalog until a first-page refresh checks for new sales.
        let showingAll = previous?.showingAll ?? false;
        let result = await listHomeCatalogPage(
          showingAll ? { ...query, onSaleOnly: false } : query,
          previous?.next ?? null,
          previous ? HOME_PRODUCT_BATCH_SIZE * 4 : HOME_PRODUCT_BATCH_SIZE,
        );
        if (generation.current !== request) return;
        if (!previous && allowSaleFallback && result.total === 0 && !result.categories.length) {
          showingAll = true;
          result = await listHomeCatalogPage({ ...query, onSaleOnly: false }, null, HOME_PRODUCT_BATCH_SIZE);
          if (generation.current !== request) return;
        }
        const products = new Map(previous?.products.map((p) => [p.id, p]));
        for (const product of result.products) products.set(product.id, product);
        remember({
          ...result,
          showingAll,
          key,
          products: [...products.values()],
          visible: nextVisibleProductCount(previous?.visible ?? 0, products.size),
          loadedAt: previous?.loadedAt ?? Date.now(),
        });
      } catch {
        if (generation.current === request) {
          failedPage.current = previous;
          setMessage("Products couldn't be loaded. Please try again.");
        }
      } finally {
        if (generation.current === request) {
          pending.current = false;
          setLoading(false);
        }
      }
    },
    [allowSaleFallback, enabled, key, query, remember],
  );

  React.useEffect(() => {
    setMessage(null);
    setLoading(false);
    if (!enabled) return;
    const saved = cache.current.get(key);
    if (saved) setPage(saved);
    if (!saved || saved.loadedAt + CACHE_MS <= Date.now()) void fetchPage(null);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") setActivation(n => n + 1);
      const latest = cache.current.get(key);
      // The open detail rechecks prices on every foreground event. Refresh
      // the underlying list too so Back doesn't reintroduce an expired deal.
      if (state === "active" && (viewingDetail.current || !latest || latest.loadedAt + CACHE_MS <= Date.now())) {
        void fetchPage(null);
      }
    });
    return () => {
      subscription.remove();
      generation.current += 1;
      pending.current = false;
    };
  }, [enabled, key, fetchPage]);

  const current = page?.key === key ? page : null;
  const loadMore = React.useCallback(() => {
    if (!enabled || pending.current) return;
    if (message || !current) {
      void fetchPage(message ? failedPage.current : null);
      return;
    }
    if (current.visible < current.products.length) {
      remember({
        ...current,
        visible: nextVisibleProductCount(current.visible, current.products.length),
      });
    } else if (current.next) {
      void fetchPage(current);
    }
  }, [enabled, current, fetchPage, remember, message]);
  const products = React.useMemo(
    () => current?.products.slice(0, current.visible) ?? [],
    [current],
  );

  return {
    activation,
    refresh: () => fetchPage(null),
    page: current,
    products,
    loadMore,
    loading: loading || (enabled && !current && !message),
    message,
  };
}
