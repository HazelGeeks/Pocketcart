import { money } from "../../screens/nativeAppData";
import type { MarketProduct } from "../../services/marketData";
import type { HomeSortMode } from "../../utils/homeProductSort";
import { formatSignedPercent } from "./priceDisplay";

export { displayPriceForProduct, type HomeSortMode } from "../../utils/homeProductSort";

export const SORT_OPTIONS: Array<{ value: HomeSortMode; label: string }> = [
  { value: "deals", label: "Best deals" },
  { value: "lowestPrice", label: "Lowest price" },
  { value: "biggestDrop", label: "Biggest drop" },
];

export function formatPriceLabel(value: number | null): string {
  return value === null ? "No active sale" : money.format(value);
}

export function formatTrendLabel(product: MarketProduct): string | null {
  const preferred = product.preferred_store_price !== null;
  const previous = preferred ? product.preferred_previous_price : product.previous_price;
  const deltaPercent = preferred
    ? product.preferred_price_delta_percent
    : product.price_delta_percent;
  const delta = preferred ? product.preferred_price_delta : product.price_delta;
  if (previous === null || deltaPercent === null) return null;
  const direction = delta === null || delta === 0 ? "Flat" : delta < 0 ? "Down" : "Up";
  return `${direction} ${formatSignedPercent(deltaPercent)}`;
}
