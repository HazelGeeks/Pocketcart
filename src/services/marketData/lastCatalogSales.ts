import { hasSupabaseEnv, supabase } from "../supabaseClient";
import { buildSessionLabel } from "./priceDataHelpers";
import { parseNumber } from "./shared";

export type LastCatalogSale = { price: number; ended: string };

// Active prices come exclusively from the catalog RPC. This optional lookup
// must never promote an expired price to the cart, sort order or alerts.
export async function listLastCatalogSales(ids: string[]) {
  const sales = new Map<string, LastCatalogSale>();
  if (!ids.length || !hasSupabaseEnv || !supabase) return sales;
  const { data, error } = await supabase.from("product_prices")
    .select("product_id,price,valid_to")
    .in("product_id", ids)
    .lt("valid_to", new Date().toISOString())
    .order("valid_to", { ascending: false })
    .order("price", { ascending: true })
    .limit(300);
  if (error) return sales;
  for (const row of data ?? []) {
    if (!row.valid_to || sales.has(row.product_id)) continue;
    const price = parseNumber(row.price);
    if (price === null) continue;
    const ended = buildSessionLabel(row.valid_to);
    if (ended !== "unknown") sales.set(row.product_id, { price, ended });
  }
  return sales;
}
