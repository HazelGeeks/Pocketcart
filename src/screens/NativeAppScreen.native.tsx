import useNativeAlertProduct from "../hooks/useNativeAlertProduct";
import { FOOD_SCAN_ENABLED } from "../shared/features";
import React from "react";
import { FamilyProvider, useFamily } from "../contexts/FamilyContext";
import useFamilyNavigation from "../hooks/useFamilyNavigation";
import {
  Animated,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { NativeFeedTab } from "../components/nativeApp/feed/NativeFeedTab";
import { NativeFreezerTab } from "../components/nativeApp/NativeFreezerTab";
import { NativeReceiptsTab } from "../components/nativeApp/receipts/NativeReceiptsTab";
import { FoodScanPanel } from "../components/nativeApp/FoodScanPanel";
import { NativeAuthSheet } from "../components/nativeApp/NativeAuthSheet";
import { NativeAccountTab } from "../components/nativeApp/NativeAccountTab";
import { NativeAppOnboarding } from "../components/nativeApp/NativeAppOnboarding";
import { NativeHomeTab } from "../components/nativeApp/NativeHomeTab";
import { NativeListTabs } from "../components/nativeApp/NativeListTabs";
import { NativeMapTab } from "../components/nativeApp/NativeMapTab";
import { NativeBottomTabs, NativeContextHeader } from "../components/nativeApp/NativeShell";
import useSaleAlertNavigation from "../hooks/useSaleAlertNavigation";
import useFreezerReminders from "../hooks/useFreezerReminders";
import useFavoriteStores from "../hooks/useFavoriteStores";
import useLayout from "../hooks/useLayout";
import useNativeAccount from "../hooks/useNativeAccount";
import useNativeBackNavigation from "../hooks/useNativeBackNavigation";
import useNativeBottomBarVisibility from "../hooks/useNativeBottomBarVisibility";
import useNativeCatalog from "../hooks/useNativeCatalog";
import useNativeDetailScroll from "../hooks/useNativeDetailScroll";
import useNativeOnboarding from "../hooks/useNativeOnboarding";
import useNativePermissions from "../hooks/useNativePermissions";
import useNativeProductActions from "../hooks/useNativeProductActions";
import useNativeSaleAlerts from "../hooks/useNativeSaleAlerts";
import useNativeShellState from "../hooks/useNativeShellState";
import useNativeShoppingPlan from "../hooks/useNativeShoppingPlan";
import useNativeStoreMap from "../hooks/useNativeStoreMap";
import { isScrollNearEnd } from "../utils/infiniteScroll";
import { getNativeHeaderContent } from "./nativeAppHeader";
import { st } from "./nativeAppStyles";
export default function NativeAppScreen() { return <FamilyProvider><NativeAppContent /></FamilyProvider>; }
function NativeAppContent() {
  const { pad, w } = useLayout();
  const insets = useSafeAreaInsets();
  const tabs = useNativeShellState();
  const onboarding = useNativeOnboarding();
  const homeWasNearEndRef = React.useRef(false);
  const family = useFamily();
  const alerts = useNativeSaleAlerts({
    userId: family.userId,
    activeTab: tabs.activeTab,
    alertsUserId: onboarding.state.alertsEnabled ? onboarding.state.alertsUserId : undefined,
    showToast: tabs.showToast,
  });
  const account = useNativeAccount({
    sessionProfile: family.sessionReady ? family.sessionProfile : undefined,
    familyReady: family.ready,
    activeTab: tabs.activeTab,
    clearWatchlist: alerts.clearWatchlist,
    loadWatchlist: alerts.loadWatchlist,
    onOpenMore: tabs.openMore,
    showToast: tabs.showToast,
  });
  // Sign-in overlays the current tab. Only the full-page signup steps temporarily
  // render Account, leaving the underlying product, tab and scroll position intact.
  const signup = account.displayRoute === "verify" || account.displayRoute === "personalize";
  const shell = signup ? { ...tabs, activeTab: "more" as const } : tabs;
  const guestAccount = shell.activeTab === "more" && !account.profile && account.displayRoute === "settings";
  useFamilyNavigation(account, shell.openMore, onboarding.setVisible);
  const favoriteStores = useFavoriteStores(account.profile?.id ?? null, shell.showToast);
  const catalog = useNativeCatalog({
    profileId: account.profile?.id ?? null,
    activeTab: tabs.activeTab,
    favoriteStoreIds: favoriteStores.storeIds,
    horizontalPad: pad,
    onOpenHome: shell.openHome,
    showToast: shell.showToast,
    width: w,
  });
  const hideOnboarding = React.useCallback(() => {
    onboarding.setVisible(false);
  }, [onboarding.setVisible]);
  const map = useNativeStoreMap({
    showSurvey: account.displayRoute === "personalize" || account.displayRoute === "editPreferences",
    activeTab: shell.activeTab,
    favoriteStoreIds: favoriteStores.storeIds,
    onboardingState: onboarding.mapState,
    onHideOnboarding: hideOnboarding,
    showToast: shell.showToast,
  });
  const permissions = useNativePermissions({
    focusMapOnUser: map.focusUserLocation,
    onboarding,
    profile: account.profile,
    openSignIn: account.openSignIn,
    setMapMessage: map.setMessage,
    setMapQuery: map.setQuery,
    setMoreLoading: account.setMoreLoading,
    setMoreMessage: account.setMoreMessage,
    showToast: shell.showToast,
  });
  const shopping = useNativeShoppingPlan({
    activeTab: shell.activeTab,
    favoriteStoreIds: favoriteStores.storeIds,
    profileId: account.profile?.id ?? null,
    productById: catalog.productById,
  });
  const showUndo = shell.activeTab === "shopping" && shopping.undoCount > 0;
  const [undoHeight, setUndoHeight] = React.useState(52);
  const undoDisabled = shopping.undoBusy || shopping.undoBlocked;
  const showFlyerDeals = catalog.openFlyer;
  const openFreezerReminder = React.useCallback(() => { shell.setActiveTab("freezer"); }, [shell.setActiveTab]);
  useFreezerReminders(account.profile?.id ?? null, openFreezerReminder);
  const navigation = useNativeBackNavigation({
    account,
    catalog,
    gestureEnabled: !onboarding.visible && account.accountRoute !== "auth",
    map,
    shell,
    width: w,
  });
  const scrollKey = shell.activeTab === "home" ? (catalog.route === "detail" ? `detail:${catalog.selectedProduct?.id ?? ""}` : `home:${catalog.query}:${catalog.category}:${catalog.storeFilterName}:${catalog.sortMode}:${catalog.onSaleOnly}`) : `${shell.activeTab}:${shell.activeTab === "more" ? account.displayRoute : ""}`;
  const { scrollRef: detailScrollRef, initialOffset, recordOffset } = useNativeDetailScroll(scrollKey);
  const bottomBar = useNativeBottomBarVisibility({ autoHide: false,
    activeTab: shell.activeTab,
    bottomInset: insets.bottom,
    screenKey: `${shell.activeTab}:${catalog.route}:${account.accountRoute}`,
  });
  const productActions = useNativeProductActions({
    account,
    alerts,
    catalog,
    shell,
    shopping,
    alertsEnabled: permissions.alertsEnabled,
  });
  const openAlertProduct = useNativeAlertProduct(shell.activeTab, catalog.openProduct, shell.showToast);
  const openAlerts = React.useCallback(() => {
    catalog.setRoute("catalog");
    shell.openAlerts();
  }, [catalog.setRoute, shell.openAlerts]);
  const { openFlyer: openFlyerStore, retryPending, canRetry } = useSaleAlertNavigation(
    account.profile?.id ?? null, showFlyerDeals, openAlertProduct, openAlerts, shell.showToast,
    family.ready, shell.activeTab,
  );
  const header = getNativeHeaderContent({
    accountRoute: account.displayRoute,
    activeTab: shell.activeTab,
    authMode: account.authMode,
    homeRoute: catalog.route,
  });
  const handleAppScroll = React.useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
      recordOffset(contentOffset.y); bottomBar.handleScroll(contentOffset.y);
      if (shell.activeTab !== "home" || catalog.route !== "catalog") {
        homeWasNearEndRef.current = false;
        return;
      }
      const nearEnd = isScrollNearEnd({
        contentHeight: contentSize.height,
        scrollY: contentOffset.y,
        viewportHeight: layoutMeasurement.height,
      });
      if (nearEnd && !homeWasNearEndRef.current) {
        if (catalog.hasMore) catalog.loadMore();
      }
      homeWasNearEndRef.current = nearEnd;
    },
    [recordOffset, bottomBar.handleScroll, catalog.route, catalog.hasMore, catalog.loadMore, shell.activeTab],
  );
  // biome-ignore lint/correctness/useExhaustiveDependencies: filters reset pagination
  React.useEffect(() => {
    homeWasNearEndRef.current = false;
  }, [
    catalog.category, catalog.onSaleOnly, catalog.query, catalog.sortMode, catalog.storeFilterName,
  ]);
  return (
    <Animated.View
      {...navigation.backPanHandlers}
      style={[st.root, shell.activeTab === "more" && { backgroundColor: "white" }, { transform: [{ translateX: navigation.backTranslateX }] }]}
    >
      <NativeContextHeader
        onOpenSettings={guestAccount ? () => account.setAccountRoute("guestSettings") : undefined}
        showCartHelp={shell.activeTab === "shopping"}
        showFreezerHelp={shell.activeTab === "freezer"}
        showReceiptsHelp={shell.activeTab === "receipts"}
        title={header.title}
        topInset={insets.top}
        pad={pad}
        onBack={navigation.onBack}
        onOpenAlerts={
          (shell.activeTab === "home" && catalog.route === "catalog") ||
          (shell.activeTab === "more" && account.displayRoute === "settings") ||
          shell.activeTab === "shopping" || shell.activeTab === "feed" ||
          shell.activeTab === "freezer" || shell.activeTab === "receipts"
            ? openAlerts : undefined
        }
        unreadAlertCount={alerts.unreadAlertCount}
      />
      {tabs.activeTab === "feed" ? (
        <View style={signup ? { display: "none" } : { flex: 1 }}>
          <NativeFeedTab
            userId={account.profile?.id ?? null}
            userEmail={account.profile?.email ?? null}
            pendingEmail={account.pendingEmailVerification ? account.signUpEmail : null}
            pad={pad}
            bottomInset={insets.bottom}
            authOpen={account.accountRoute === "auth" || signup}
            onSignIn={account.openSignIn}
          />
        </View>
      ) : null}
      {shell.activeTab === "map" ? (
        <NativeMapTab
          bottomInset={insets.bottom}
          favoriteStores={favoriteStores}
          horizontalPad={pad}
          map={map}
          onViewStoreInHome={catalog.setStoreFilter}
          permissions={permissions}
          topInset={0}
        />
      ) : shell.activeTab === "feed" ? null : (
        <ScrollView key={scrollKey} ref={detailScrollRef} contentOffset={{ x: 0, y: initialOffset }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
          style={st.scroll}
          contentContainerStyle={[
            st.scrollContent,
            guestAccount && { flexGrow: 1 },
            {
              paddingHorizontal: pad,
              paddingBottom:
                shell.activeTab === "more" && account.displayRoute !== "settings"
                  ? 24 + Math.max(insets.bottom, 10)
                  : (showUndo ? 124 + undoHeight : 112) + Math.max(insets.bottom, 10),
            },
          ]}
          showsVerticalScrollIndicator={false}
          onScroll={handleAppScroll}
          scrollEventThrottle={16}
        >
          {shell.activeTab === "home" ? (
            <NativeHomeTab
              preferences={account.profile ? account.profilePreferences : undefined}
              alert={alerts.monitoredItems.find(item => item.product_id === catalog.selectedProduct?.id && alerts.activeIds.includes(item.id))}
              pushEnabled={permissions.alertsEnabled}
              onOpenAlertSettings={() => { account.setAccountRoute("settings"); shell.openMore(); }}
              onManageAlerts={openAlerts}
              catalog={catalog}
              favoriteStoreIds={favoriteStores.storeIds}
              onAddProductToShoppingList={productActions.addProductToShoppingList}
              onAddSelectedToWatchlist={productActions.addSelectedToWatchlist}
              onAddShoppingProductFromHome={productActions.addShoppingProductFromHome}
              onOpenMap={() => navigation.openMap()}
              onOpenStoreOnMap={navigation.openMap}
              shopping={shopping}
            />
          ) : null}
          {shell.activeTab === "alerts" && canRetry ? (
            <Pressable accessibilityRole="button" style={st.shoppingAddButton} onPress={retryPending}>
              <Text style={st.shoppingRefreshText}>Retry opening this alert</Text>
            </Pressable>
          ) : null}
          <NativeListTabs horizontalPad={pad} onOpenProduct={openAlertProduct} onOpenFlyerStore={openFlyerStore}
            onSignIn={account.openSignIn}
            activeTab={shell.activeTab}
            alerts={alerts}
            onBrowseDeals={shell.openHome}
            shopping={shopping}
          />
          {shell.activeTab === "freezer" ? <NativeFreezerTab cartItems={shopping.items} userId={account.profile?.id ?? null} onSignIn={account.openSignIn} /> : null}
          {FOOD_SCAN_ENABLED && shell.activeTab === "scan" ? <FoodScanPanel onOpenProduct={catalog.openProduct} /> : null}
          {shell.activeTab === "receipts" ? <NativeReceiptsTab key={account.profile?.id ?? "guest"} userId={account.profile?.id ?? null} onSignIn={account.openSignIn} /> : null}
          {shell.activeTab === "more" ? (
            <NativeAccountTab
              account={account}
              onOpenMap={() => navigation.openMap()}
              onOpenScan={() => navigation.selectTab("scan")}
              onOpenReceipts={() => navigation.selectTab("receipts")}
              onboarding={onboarding}
              permissions={permissions}
              storeOptions={map.personalizationStoreOptions}
            />
          ) : null}
        </ScrollView>
      )}
      {shell.activeTab !== "more" || account.displayRoute === "settings" ? (
        <NativeBottomTabs
          activeTab={shell.activeTab === "map" ? navigation.mapOriginTab : shell.activeTab}
          bottomInset={insets.bottom}
          hidden={bottomBar.hidden}
          pad={pad}
          translateY={bottomBar.translateY}
          unreadAlertCount={alerts.unreadAlertCount}
          onSelectTab={navigation.selectTab}
        />
      ) : null}
      {account.accountRoute === "auth" ? <NativeAuthSheet account={account} /> : null}
      <NativeAppOnboarding
        visible={onboarding.visible && !signup && account.accountRoute !== "auth" && account.accountRoute !== "resetPassword"}
        step={onboarding.step}
        locationBlocked={permissions.locationBlocked}
        locationPostalCode={onboarding.postalCode}
        signedIn={Boolean(account.profile)}
        onSignIn={account.openSignIn}
        requesting={permissions.requesting}
        message={onboarding.message}
        onChangePostalCode={value => { onboarding.setMessage(null); onboarding.setPostalCode(value); }}
        onShareLocation={() => void permissions.shareLocation("onboarding")}
        onSetPostalLocation={() => void permissions.usePostalLocation("onboarding")}
        onSkipLocation={permissions.skipLocation}
        onFinish={enabled => void permissions.finishAlertsStep(enabled)}
      />
      {showUndo ? (
        <View onLayout={event => setUndoHeight(event.nativeEvent.layout.height)}
          style={[st.shoppingUndoBar, { left: pad, right: pad, bottom: 94 + Math.max(insets.bottom, 10) }]}>
          <Text accessibilityLiveRegion="polite" style={[st.shoppingBodyText, st.shoppingItemCopy]}>
            {shopping.undoBusy ? "Saving…"
              : shopping.undoBlocked ? "Make room in your Cart to undo."
              : shopping.undoFailed ? "Couldn't undo. Try again."
              : `${shopping.undoCount} ${shopping.undoCount === 1 ? "item" : "items"} removed`}
          </Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Undo removal" disabled={undoDisabled} onPress={shopping.undoRemove}
            style={[st.shoppingAddButton, undoDisabled && st.shoppingControlDisabled]}>
            <Text style={st.shoppingRefreshText}>Undo</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Dismiss most recent removal" disabled={shopping.undoBusy}
            onPress={shopping.dismissUndo} style={[st.headerIconButton, shopping.undoBusy && st.shoppingControlDisabled]}>
            <Text style={st.shoppingBodyText}>✕</Text>
          </Pressable>
        </View>
      ) : null}
      {shell.toastMessage ? (
        <View
          pointerEvents="none"
          style={[
            st.toastWrap,
            {
              left: pad,
              right: pad,
              bottom:
                shell.activeTab === "more" && account.displayRoute !== "settings"
                  ? 18 + Math.max(insets.bottom, 10)
                  : (showUndo ? 102 + undoHeight : 94) + Math.max(insets.bottom, 10),
            },
          ]}
        >
          <Text style={st.toastText}>{shell.toastMessage}</Text>
        </View>
      ) : null}
    </Animated.View>
  );
}
