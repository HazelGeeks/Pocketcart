import type { MarketProduct } from "../services/marketData/types";
import { productDisplayName } from "./productNames";

export type HomeSortMode = "deals" | "lowestPrice" | "biggestDrop";

export function displayPriceForProduct(product: MarketProduct): number | null {
  return (
    product.preferred_store_price ??
    product.current_price ??
    product.best_store_price ??
    product.previous_price
  );
}

export function sortHomeProducts(
  products: MarketProduct[],
  sortMode: HomeSortMode,
): MarketProduct[] {
  return products.slice().sort((a, b) => {
    const favoriteDifference =
      Number(Boolean(b.preferred_store_id)) - Number(Boolean(a.preferred_store_id));
    if (favoriteDifference !== 0) return favoriteDifference;
    if (sortMode === "biggestDrop") {
      const aDrop =
        (a.preferred_store_price !== null
          ? a.preferred_price_delta_percent
          : a.price_delta_percent) ?? Number.MAX_VALUE;
      const bDrop =
        (b.preferred_store_price !== null
          ? b.preferred_price_delta_percent
          : b.price_delta_percent) ?? Number.MAX_VALUE;
      if (aDrop !== bDrop) return aDrop - bDrop;
    }
    if (sortMode === "lowestPrice" || sortMode === "deals") {
      const aPrice = displayPriceForProduct(a) ?? Number.MAX_VALUE;
      const bPrice = displayPriceForProduct(b) ?? Number.MAX_VALUE;
      if (aPrice !== bPrice) return aPrice - bPrice;
    }
    return productDisplayName(a).localeCompare(productDisplayName(b));
  });
}
