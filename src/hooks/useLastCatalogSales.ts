import React from "react";
import { listLastCatalogSales, type LastCatalogSale } from "../services/marketData/lastCatalogSales";
import type { MarketProduct } from "../services/marketData";
import { displayPriceForProduct } from "../utils/homeProductSort";
import { HOME_PRODUCT_BATCH_SIZE } from "../utils/infiniteScroll";

export function useLastCatalogSales(products: MarketProduct[]) {
  const [sales, setSales] = React.useState(new Map<string, LastCatalogSale>());
  const visible = products.filter(product => displayPriceForProduct(product) === null).map(p => p.id).join("|");
  const checked = React.useRef(new Set<string>());
  React.useEffect(() => {
    const ids = visible ? visible.split("|") : [];
    const previous = checked.current;
    const needed = ids.filter(id => !previous.has(id));
    checked.current = new Set(ids.filter(id => previous.has(id)));
    let active = true;
    const load = async () => {
      const results = new Map<string, LastCatalogSale>();
      for (let offset = 0; offset < needed.length; offset += HOME_PRODUCT_BATCH_SIZE) {
        const batch = needed.slice(offset, offset + HOME_PRODUCT_BATCH_SIZE);
        const rows = await listLastCatalogSales(batch);
        if (!active) return;
        for (const [id, sale] of rows) results.set(id, sale);
      }
      checked.current = new Set(ids);
      setSales(current => new Map([...current, ...results].filter(([id]) => checked.current.has(id))));
    };
    void load().catch(() => {}); // An unavailable history must not block the catalog.
    return () => { active = false; };
  }, [visible]);
  return sales;
}
