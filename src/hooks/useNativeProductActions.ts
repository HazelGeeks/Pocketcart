import { canAddCartProduct, CART_LIMIT_MESSAGE } from "../utils/shoppingListState";
import React from "react";
import type useNativeAccount from "./useNativeAccount";
import type useNativeCatalog from "./useNativeCatalog";
import type useNativeSaleAlerts from "./useNativeSaleAlerts";
import type useNativeShellState from "./useNativeShellState";
import type useNativeShoppingPlan from "./useNativeShoppingPlan";
import type { MarketProduct } from "../services/marketData";
import { addWatchlistItem } from "../services/watchlist";
import { isSignInRequiredMessage } from "../utils/serviceErrors";
import { productDisplayName } from "../utils/productNames";

type Options = {
  account: ReturnType<typeof useNativeAccount>;
  alertsEnabled: boolean;
  alerts: ReturnType<typeof useNativeSaleAlerts>;
  catalog: ReturnType<typeof useNativeCatalog>;
  shell: ReturnType<typeof useNativeShellState>;
  shopping: ReturnType<typeof useNativeShoppingPlan>;
};

export default function useNativeProductActions({
  account,
  alertsEnabled,
  alerts,
  catalog,
  shell,
  shopping,
}: Options) {
  const addProductToWatchlist = React.useCallback(
    async (product: MarketProduct) => {
      if (!account.profile) {
        catalog.setActionMessage(null);
        account.openSignIn();
        return;
      }
      catalog.setAddSubmitting(true);
      const preferred = product.preferred_store_price != null && Boolean(product.preferred_store_id);
      const storeId = preferred ? product.preferred_store_id : product.best_store_id;
      const storeName = preferred ? product.preferred_store_name : product.best_store_name;
      const { error } = await addWatchlistItem({
        productId: product.id,
        storeId,
        name: productDisplayName(product),
        store: storeId ? storeName ?? "Selected store" : "All stores",
      }).catch(() => ({ error: "Couldn’t enable the alert. Please try again." }));
      catalog.setAddSubmitting(false);

      if (error) {
        if (isSignInRequiredMessage(error)) {
          catalog.setActionMessage(null);
          account.openSignIn();
          shell.showToast("Sign in to enable sale alerts.");
          return;
        }
        catalog.setActionMessage(error);
        shell.showToast(error);
        return;
      }

      catalog.setActionMessage(null);
      await alerts.loadWatchlist(true);
      shell.showToast(alertsEnabled ? "Sale alert enabled." : "Tracking in Alerts. Device notifications are off.");
    },
    [account, alerts, alertsEnabled, catalog, shell],
  );

  const addSelectedToWatchlist = React.useCallback(async () => {
    if (catalog.selectedProduct) {
      await addProductToWatchlist(catalog.selectedProduct);
    }
  }, [addProductToWatchlist, catalog.selectedProduct]);

  const addProductToShoppingList = React.useCallback(
    async (product: MarketProduct) => {
      if (shopping.listLoading || shopping.readOnly) {
        shell.showToast(shopping.syncMessage ?? "Loading your Cart. Try again in a moment.");
        return;
      }
      if (!canAddCartProduct(shopping.items, product.id)) { shell.showToast(CART_LIMIT_MESSAGE); return; }
      const alreadyAdded = shopping.items.some(item => item.productId === product.id && !item.completed);
      if (!await shopping.addProduct(product)) {
        shell.showToast("Couldn't add this item. Check your Cart and try again.");
        return;
      }
      shell.showToast(
        alreadyAdded ? "Cart quantity increased." : "Added to cart.",
      );
    },
    [shell, shopping],
  );

  const addShoppingProductFromHome = React.useCallback(
    (productId: string) => {
      const product = catalog.filteredProducts.find((item) => item.id === productId);
      if (product) addProductToShoppingList(product);
    },
    [addProductToShoppingList, catalog.filteredProducts],
  );

  return {
    addProductToShoppingList,
    addSelectedToWatchlist,
    addShoppingProductFromHome,
  };
}
