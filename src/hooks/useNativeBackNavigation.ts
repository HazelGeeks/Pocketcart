import useScopedState from "./useScopedState";
import { FOOD_SCAN_ENABLED } from "../shared/features";
import React from "react";
import {
  Animated,
  BackHandler,
  PanResponder,
  Platform,
  type GestureResponderHandlers,
} from "react-native";
import type useNativeAccount from "./useNativeAccount";
import type useNativeCatalog from "./useNativeCatalog";
import type useNativeShellState from "./useNativeShellState";
import type useNativeStoreMap from "./useNativeStoreMap";
import type { MarketProduct } from "../services/marketData";
import type { NativeTabId } from "../screens/nativeAppData";
import {
  hasNativeBackDestination,
  shouldStartNativeForwardGesture,
  shouldCompleteNativeForwardGesture,
  shouldCompleteNativeBackGesture,
  shouldStartNativeBackGesture,
} from "../utils/nativeBackNavigation";

type Options = {
  account: ReturnType<typeof useNativeAccount>;
  catalog: ReturnType<typeof useNativeCatalog>;
  gestureEnabled: boolean;
  map: ReturnType<typeof useNativeStoreMap>;
  shell: ReturnType<typeof useNativeShellState>;
  width: number;
};

export default function useNativeBackNavigation({
  account,
  catalog,
  gestureEnabled,
  map,
  shell,
  width,
}: Options) {
  const backTranslateX = React.useRef(new Animated.Value(0)).current;
  const [forwardProduct, setForwardProduct] = useScopedState<MarketProduct | null>(JSON.stringify([shell.activeTab, catalog.query, catalog.category, catalog.onSaleOnly, catalog.sortMode, catalog.storeFilterName, account.profile?.id]), null);
  const [mapOrigin, setMapOrigin] = React.useState<{ tab: NativeTabId; product: MarketProduct | null }>({
    tab: "home", product: null,
  });
  const openMap = (storeId?: string) => {
    setMapOrigin({
      tab: shell.activeTab,
      product: shell.activeTab === "home" && catalog.route === "detail" ? catalog.selectedProduct : null,
    });
    if (storeId) map.openStore(storeId);
    else if (map.userLocation) map.setFocusMode("user");
    shell.openMap();
  };
  const gestureDirection = React.useRef<"back" | "forward">("back");
  const animating = React.useRef(false);
  const canNavigateForward = shell.activeTab === "home" && catalog.route === "catalog" && Boolean(forwardProduct);

  React.useEffect(() => {
    if (catalog.route === "detail") setForwardProduct(null);
  }, [catalog.route, setForwardProduct]);

  const navigateForward = React.useCallback(() => {
    if (!canNavigateForward || !forwardProduct) return;
    catalog.openProduct(forwardProduct);
    setForwardProduct(null);
  }, [canNavigateForward, catalog.openProduct, forwardProduct, setForwardProduct]);

  const canNavigateBack = (shell.activeTab === "home" && catalog.viewingFlyer) || hasNativeBackDestination(
    shell.activeTab,
    catalog.route,
    account.accountRoute,
  );
  const navigateBack = React.useCallback(() => {
    if (shell.activeTab === "map") {
      if (mapOrigin.product) catalog.openProduct(mapOrigin.product);
      else shell.setActiveTab(mapOrigin.tab);
      return true;
    }
    if (shell.activeTab === "scan" || shell.activeTab === "receipts") {
      account.setAccountRoute("settings");
      shell.openMore();
      return true;
    }
    if (shell.activeTab === "alerts") {
      shell.closeAlerts();
      return true;
    }
    if (shell.activeTab === "more" && account.accountRoute !== "settings") {
      account.closeSubpage();
      return true;
    }
    if (shell.activeTab === "home" && catalog.route === "detail") {
      setForwardProduct(catalog.selectedProduct ?? null);
      catalog.setRoute("catalog");
      return true;
    }
    if (shell.activeTab === "home" && catalog.viewingFlyer) {
      catalog.leaveFlyer();
      return true;
    }
    return false;
  }, [
    catalog.viewingFlyer, catalog.leaveFlyer,
    account.accountRoute,
    account.closeSubpage,
    account.setAccountRoute,
    mapOrigin,
    catalog.openProduct,
    shell.setActiveTab,
    shell.openMore,
    catalog.route,
    catalog.selectedProduct,
    catalog.setRoute,
    shell.activeTab,
    shell.closeAlerts,
    setForwardProduct,
  ]);

  const resetBackPosition = React.useCallback(() => {
    Animated.spring(backTranslateX, {
      toValue: 0,
      damping: 24,
      stiffness: 260,
      mass: 0.75,
      useNativeDriver: true,
    }).start();
  }, [backTranslateX]);

  const backPanHandlers = React.useMemo<GestureResponderHandlers>(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (_event, gesture) => {
          if (Platform.OS !== "ios" || !gestureEnabled || animating.current) return false;
          if (canNavigateBack && shouldStartNativeBackGesture(gesture)) {
            gestureDirection.current = "back";
            return true;
          }
          if (canNavigateForward && shouldStartNativeForwardGesture(gesture, width)) {
            gestureDirection.current = "forward";
            return true;
          }
          return false;
        },
        onPanResponderMove: (_event, gesture) => {
          backTranslateX.setValue(gestureDirection.current === "back"
            ? Math.max(0, Math.min(gesture.dx, width))
            : Math.min(0, Math.max(gesture.dx, -width)));
        },
        onPanResponderRelease: (_event, gesture) => {
          const forward = gestureDirection.current === "forward";
          const complete = forward ? shouldCompleteNativeForwardGesture(gesture) : shouldCompleteNativeBackGesture(gesture);
          if (!complete) { resetBackPosition(); return; }
          animating.current = true;
          Animated.timing(backTranslateX, {
            toValue: forward ? -width : width,
            duration: 150,
            useNativeDriver: true,
          }).start(({ finished }) => {
            if (finished) {
              if (forward) navigateForward();
              else navigateBack();
            }
            backTranslateX.setValue(0);
            animating.current = false;
          });
        },
        onPanResponderTerminate: resetBackPosition,
      }).panHandlers,
    [backTranslateX, canNavigateBack, canNavigateForward, gestureEnabled, navigateBack, navigateForward, resetBackPosition, width],
  );

  React.useEffect(() => {
    if (Platform.OS !== "android") return;
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      return navigateBack();
    });
    return () => subscription.remove();
  }, [navigateBack]);

  const selectTab = React.useCallback(
    (tabId: NativeTabId) => {
      if (tabId === "scan" && !FOOD_SCAN_ENABLED) return;
      if (catalog.viewingFlyer) catalog.leaveFlyer();
      if (tabId === "more") {
        account.setAccountRoute("settings");
        if (!account.pendingEmailVerification) account.setMoreMessage(null);
      }
      shell.setActiveTab(tabId);
    },
    [
      catalog.viewingFlyer, catalog.leaveFlyer,
      account.pendingEmailVerification,
      account.setAccountRoute,
      account.setMoreMessage,
      shell.setActiveTab,
    ],
  );

  return { backPanHandlers, backTranslateX, selectTab, openMap, mapOriginTab: mapOrigin.tab, onBack: canNavigateBack ? navigateBack : undefined };
}
