import { categoryPriority, prioritizeCatalog, reversedSearch } from "../../utils/catalogSearch";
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
type PageCursor = ServerCursor | { legacyId: string };
type CatalogPage = {
  products: MarketProduct[];
  categories: string[];
  total: number;
  next: PageCursor | null;
};
type CategoryPage = CatalogPage & { category: string };
export type HomeCatalogCursor = PageCursor | { search: string; pages: CategoryPage[] };
export type HomeCatalogPage = Omit<CatalogPage, "next"> & { next: HomeCatalogCursor | null };

type PageResponse = {
  items: (ProductRow & { sale: PriceSummaryRpcRow | null; preferred: PriceSummaryRpcRow | null })[];
  categories: string[];
  total: number;
  next: ServerCursor | null;
};

// These two catalog categories have legacy uppercase variants. Retain the
// original spelling for RPC filters and combine only their display names.
function categoryLabel(category: string) {
  return category === "PRODUCE" ? "Produce" : category === "MEAT" ? "Meat" : category;
}

// Used by offline demos and installations whose backend hasn't received the page RPC yet.
async function legacyPage(
  query: HomeCatalogQuery,
  after: PageCursor | null,
  limit: number,
): Promise<CatalogPage> {
  const result = await listProducts({
    search: query.search,
    onSaleOnly: query.onSaleOnly,
    preferredStoreIds: query.preferredStoreIds,
  });
  if (result.error) throw new Error(result.error);
  const scoped = query.filterStores
    ? result.data.filter((p) => query.preferredStoreIds.includes(p.preferred_store_id ?? ""))
    : result.data;
  const sorted = sortHomeProducts(
    scoped.filter((p) => query.category === "All" || categoryLabel(p.category) === query.category),
    query.sort,
  );
  const products = query.sort === "deals" ? prioritizeCatalog(sorted, query.search) : sorted;
  const offset = after
    ? products.findIndex((p) => p.id === ("legacyId" in after ? after.legacyId : after.id)) + 1
    : 0;
  const page = products.slice(offset, offset + limit);
  return {
    products: page,
    total: products.length,
    categories: [...new Set(scoped.map((p) => categoryLabel(p.category)).filter(Boolean))].sort((a, b) =>
      a.localeCompare(b),
    ),
    next: offset + page.length < products.length ? { legacyId: page[page.length - 1].id } : null,
  };
}

async function readPage(
  query: HomeCatalogQuery,
  after: PageCursor | null,
  limit: number,
): Promise<CatalogPage> {
  if (!hasSupabaseEnv || !supabase || (after && "legacyId" in after))
    return legacyPage(query, after, limit);
  const search = normalizeProductSearch(query.search);
  const rank = query.sort === "deals" && (Boolean(search) || !query.onSaleOnly);
  const { data, error } = await supabase.rpc("list_home_catalog_page", {
    p_sale_only: query.onSaleOnly,
    p_store_ids: query.preferredStoreIds,
    p_filter_stores: query.filterStores,
    p_search: search,
    p_input: search,
    p_category: query.category,
    p_sort: query.sort,
    p_after: after,
    // Rank a bounded window, not just six alphabetical matches. The app
    // only renders one batch and never sends this client buffer to the RPC.
    p_limit: rank ? Math.max(limit, search ? 80 : 36) : limit,
  });
  if (error?.code === "PGRST202" && !after) return legacyPage(query, null, limit);
  if (error) throw new Error(error.message);
  const page = data as PageResponse;
  const products = page.items.map((row) =>
    marketProductWithPrices(
      row,
      row.sale ? productPriceSummary(row.sale) : undefined,
      row.preferred ? productPriceSummary(row.preferred) : undefined,
    ),
  );
  return {
    products: rank ? prioritizeCatalog(products, search) : products,
    categories: page.categories.sort((a, b) => a.localeCompare(b)),
    total: page.total,
    next: page.next,
  };
}

async function readCategories(
  query: HomeCatalogQuery, after: HomeCatalogCursor | null, limit: number,
): Promise<CategoryPage[]> {
  if (after && "pages" in after) {
    // Each spelling owns a distinct server cursor. Keep unconsumed products
    // from both pages so a page boundary never skips the less common variant.
    return Promise.all(after.pages.map(async page => {
      if (page.products.length >= limit || !page.next) return page;
      const more = await readPage({ ...query, category: page.category }, page.next, limit);
      return { ...more, category: page.category, products: [...page.products, ...more.products] };
    }));
  }
  const first = await readPage(query, after, limit);
  const pages = [{ ...first, category: query.category }];
  if (!after) {
    const alias = first.categories.find(name => name !== query.category && categoryLabel(name) === query.category);
    if (alias) pages.push({ ...await readPage({ ...query, category: alias }, null, limit), category: alias });
  }
  return pages;
}

export async function listHomeCatalogPage(
  query: HomeCatalogQuery,
  after: HomeCatalogCursor | null,
  limit: number,
): Promise<HomeCatalogPage> {
  const original = normalizeProductSearch(query.search);
  const category = categoryLabel(query.category);
  let search = after && "pages" in after ? after.search : original;
  let pages = await readCategories({ ...query, category, search }, after, limit);
  if (!after && pages.every(page => page.total === 0)) {
    const alternate = reversedSearch(search);
    if (alternate) {
      const fallback = await readCategories({ ...query, category, search: alternate }, null, limit);
      if (fallback.some(page => page.total > 0)) {
        pages = fallback;
        search = alternate;
      }
    }
  }
  const categories = [...new Set(pages[0].categories.map(categoryLabel))];
  if (!search) {
    categories.sort((a, b) => categoryPriority(a) - categoryPriority(b));
  }
  let rows = pages[0].products;
  if (pages.length > 1) {
    rows = sortHomeProducts(pages.flatMap(page => page.products), query.sort);
    if (query.sort === "deals") rows = prioritizeCatalog(rows, search);
  }
  const products = rows.slice(0, limit).map(p =>
    p.category === categoryLabel(p.category) ? p : { ...p, category: categoryLabel(p.category) });
  const total = pages.reduce((sum, page) => sum + page.total, 0);
  const taken = new Set(products.map(p => p.id));
  const pending = pages.map(page => ({ ...page, products: page.products.filter(p => !taken.has(p.id)) }));
  const more = pending.some(page => page.next || page.products.length);
  const next = !more ? null : pending.length === 1 && !pending[0].products.length && search === original
    ? pending[0].next : { search, pages: pending };
  return { products, categories, total, next };
}
