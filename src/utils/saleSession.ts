export type SaleSessionInput = {
  validFrom?: string | null;
  validTo?: string | null;
  observedAt: string;
};

export function normalizeSessionDate(value: string | null | undefined): string | null {
  const source = value?.trim();
  if (!source) return null;
  const parsed = new Date(source);
  return Number.isNaN(parsed.getTime()) ? source : parsed.toISOString();
}

export function saleSessionStart(input: SaleSessionInput): string {
  return normalizeSessionDate(input.validFrom) ??
    normalizeSessionDate(input.observedAt) ??
    input.observedAt;
}

function saleSessionEnd(input: SaleSessionInput): string | null {
  return normalizeSessionDate(input.validTo);
}

export function saleSessionKey(input: SaleSessionInput): string {
  return `${saleSessionStart(input)}\u0000${saleSessionEnd(input) ?? "open"}`;
}

export function saleSessionStartFromKey(key: string): string {
  return key.split("\u0000", 1)[0] ?? key;
}

type ActiveStorePrice = {
  valid_from: string | null;
  valid_to: string | null;
  observed_at: string;
  price: number;
  store_id: string;
};

// Input contains only active prices. Match list_product_price_summaries and
// scheduled notifications within each scope, including overlapping flyers.
export function compareActiveStorePrices(a: ActiveStorePrice, b: ActiveStorePrice): number {
  const start = (row: ActiveStorePrice) => Date.parse(row.valid_from ?? row.observed_at) || 0;
  const end = (row: ActiveStorePrice) => row.valid_to ? Date.parse(row.valid_to) : Infinity;
  return start(b) - start(a) || end(b) - end(a)
    || a.price - b.price || a.store_id.localeCompare(b.store_id);
}
