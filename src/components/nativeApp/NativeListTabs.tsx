import { View } from "react-native";
import type useNativeSaleAlerts from "../../hooks/useNativeSaleAlerts";
import type useNativeShoppingPlan from "../../hooks/useNativeShoppingPlan";
import type { NativeTabId } from "../../screens/nativeAppData";
import { SaleAlertsPanel } from "./SaleAlertsPanel";
import { ShoppingListPanel } from "./ShoppingListPanel";

type Props = {
  horizontalPad: number;
  onOpenFlyerStore: (id: string) => void;
  onOpenProduct: (id: string, isCurrent?: () => boolean, storeId?: string | null) => void;
  activeTab: NativeTabId;
  alerts: ReturnType<typeof useNativeSaleAlerts>;
  onBrowseDeals: () => void;
  onSignIn: () => void;
  shopping: ReturnType<typeof useNativeShoppingPlan>;
};

export function NativeListTabs({ horizontalPad, onOpenProduct, onOpenFlyerStore, activeTab, alerts, onBrowseDeals, shopping, onSignIn }: Props) {
  if (activeTab === "shopping") {
    return (
      <ShoppingListPanel
        horizontalPad={horizontalPad}
        familyName={shopping.familyName}
        personalItems={shopping.personalItems}
        onImportPersonal={shopping.importPersonal}
        onReservePurchase={shopping.reservePurchase}
        readOnly={shopping.readOnly}
        onRetry={() => { void shopping.reload(); void shopping.loadPrices(); }}
        userId={shopping.profileId} onSignIn={onSignIn} onStored={shopping.markStored}
        items={shopping.items}
        onAddProduct={shopping.addProduct}
        onAddCustom={shopping.addCustomItem}
        onToggleCompleted={shopping.toggleCompleted}
        loading={shopping.pricesLoading}
        listLoading={shopping.listLoading}
        message={shopping.syncMessage ?? shopping.message}
        recommendation={shopping.recommendation}
        onBrowseDeals={onBrowseDeals}
        onChangeQuantity={shopping.changeQuantity}
        onClear={shopping.clear}
        onRemove={shopping.removeProduct}
      />
    );
  }

  if (activeTab !== "alerts") return null;
  return (
    <View>
      <SaleAlertsPanel onOpenProduct={onOpenProduct} onOpenFlyerStore={onOpenFlyerStore}
        monitoredItems={alerts.monitoredItems}
        removingId={alerts.removingId} onRemoveProduct={alerts.removeMonitoredProduct}
        alerts={alerts.saleAlerts}
        loading={alerts.alertsLoading}
        markingRead={alerts.alertsMarkingRead}
        message={alerts.alertsMessage}
        unreadCount={alerts.unreadAlertCount}
        onMarkRead={() => {
          void alerts.markAlertsRead();
        }}
      />
    </View>
  );
}
