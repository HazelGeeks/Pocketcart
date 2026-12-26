import { sortHomeProducts, type HomeSortMode } from "../../utils/homeProductSort";
import { hasSupabaseEnv, supabase } from "../supabaseClient";
import type { PriceSummaryRpcRow } from "./priceDataHelpers";
import { productPriceSummary } from "./priceSummaries";
import { listProducts, marketProductWithPrices, normalizeProductSearch } from "./products";
import type { MarketProduct, ProductRow } from "./types";

export type HomeCatalogQuery = {
  search: string;
  category: string;
  sort: HomeSortMode;
  onSaleOnly: boolean;
  preferredStoreIds: string[];
  filterStores: boolean;
};

type ServerCursor = { store: number; value: string; name: string; id: string };
export type HomeCatalogCursor = ServerCursor | { legacyId: string };
export type HomeCatalogPage = {
  products: MarketProduct[];
  categories: string[];
  total: number;
  next: HomeCatalogCursor | null;
};

type PageResponse = {
  items: (ProductRow & { sale: PriceSummaryRpcRow | null; preferred: PriceSummaryRpcRow | null })[];
  categories: string[];
  total: number;
  next: ServerCursor | null;
};

// Used by offline demos and installations whose backend hasn't received the page RPC yet.
async function legacyPage(
  query: HomeCatalogQuery,
  after: HomeCatalogCursor | null,
  limit: number,
): Promise<HomeCatalogPage> {
  const result = await listProducts({
    search: query.search,
    onSaleOnly: query.onSaleOnly,
    preferredStoreIds: query.preferredStoreIds,
  });
  if (result.error) throw new Error(result.error);
  const scoped = query.filterStores
    ? result.data.filter((p) => query.preferredStoreIds.includes(p.preferred_store_id ?? ""))
    : result.data;
  const products = sortHomeProducts(
    scoped.filter((p) => query.category === "All" || p.category === query.category),
    query.sort,
  );
  const offset = after
    ? products.findIndex((p) => p.id === ("legacyId" in after ? after.legacyId : after.id)) + 1
    : 0;
  const page = products.slice(offset, offset + limit);
  return {
    products: page,
    total: products.length,
    categories: [...new Set(scoped.map((p) => p.category).filter(Boolean))].sort((a, b) =>
      a.localeCompare(b),
    ),
    next: offset + page.length < products.length ? { legacyId: page[page.length - 1].id } : null,
  };
}

export async function listHomeCatalogPage(
  query: HomeCatalogQuery,
  after: HomeCatalogCursor | null,
  limit: number,
): Promise<HomeCatalogPage> {
  if (!hasSupabaseEnv || !supabase || (after && "legacyId" in after))
    return legacyPage(query, after, limit);
  const search = normalizeProductSearch(query.search);
  const { data, error } = await supabase.rpc("list_home_catalog_page", {
    p_sale_only: query.onSaleOnly,
    p_store_ids: query.preferredStoreIds,
    p_filter_stores: query.filterStores,
    p_search: search,
    p_input: search,
    p_category: query.category,
    p_sort: query.sort,
    p_after: after,
    p_limit: limit,
  });
  if (error?.code === "PGRST202" && !after) return legacyPage(query, null, limit);
  if (error) throw new Error(error.message);
  const page = data as PageResponse;
  return {
    products: page.items.map((row) =>
      marketProductWithPrices(
        row,
        row.sale ? productPriceSummary(row.sale) : undefined,
        row.preferred ? productPriceSummary(row.preferred) : undefined,
      ),
    ),
    categories: page.categories.sort((a, b) => a.localeCompare(b)),
    total: page.total,
    next: page.next,
  };
}
