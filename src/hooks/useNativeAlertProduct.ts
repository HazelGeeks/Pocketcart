import React from "react";
import { listProducts, type MarketProduct } from "../services/marketData";

export default function useNativeAlertProduct(
  activeTab: string,
  openProduct: (product: MarketProduct, storeId?: string | null) => void,
  showToast: (message: string) => void,
) {
  const generation = React.useRef(0);
  const ownerTab = React.useRef(activeTab);
  React.useEffect(() => {
    ownerTab.current = activeTab;
    generation.current++;
    return () => {
      generation.current++;
    };
  }, [activeTab]);
  return React.useCallback(
    async (id: string, isCurrent: () => boolean = () => true, storeId?: string | null) => {
      if (ownerTab.current !== activeTab) return;
      const request = ++generation.current;
      try {
        const result = await listProducts({ productIds: [id], onSaleOnly: false, preferredStoreIds: storeId ? [storeId] : [] });
        if (request !== generation.current || !isCurrent()) return;
        if (result.error || !result.data[0]) {
          showToast("Could not load this product. Please try again.");
          return false;
        }
        openProduct(result.data[0], storeId);
        return true;
      } catch {
        if (request !== generation.current || !isCurrent()) return;
        showToast("Could not load this product. Please try again.");
        return false;
      }
    },
    [activeTab, openProduct, showToast],
  );
}
