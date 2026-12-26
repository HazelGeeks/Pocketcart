import React from "react";
import { Platform } from "react-native";
import {
  markSaleAlertsRead,
  syncSaleAlertsForWatchlist,
  type SaleAlert,
} from "../services/saleAlerts";
import { sendSaleAlertPushNotifications } from "../services/pushNotifications";
import { hasSupabaseEnv } from "../services/supabaseClient";
import { getWatchlistAccess, removeWatchlistItem, type WatchlistItem } from "../services/watchlist";
import type { NativeTabId } from "../screens/nativeAppData";
import { isSignInRequiredMessage } from "../utils/serviceErrors";

type UseNativeSaleAlertsOptions = {
  activeTab: NativeTabId;
  alertsUserId?: string;
  showToast: (message: string) => void;
};

export default function useNativeSaleAlerts({
  activeTab,
  alertsUserId,
  showToast,
}: UseNativeSaleAlertsOptions) {
  const [saleAlerts, setSaleAlerts] = React.useState<SaleAlert[]>([]);
  const [alertsLoading, setAlertsLoading] = React.useState(false);
  const [alertsMessage, setAlertsMessage] = React.useState<string | null>(null);
  const [alertsMarkingRead, setAlertsMarkingRead] = React.useState(false);
  const [monitoredItems, setMonitoredItems] = React.useState<WatchlistItem[]>([]);
  const [activeIds, setActiveIds] = React.useState<string[]>([]);
  const [removingId, setRemovingId] = React.useState<string | null>(null);
  const generation = React.useRef(0);

  const notifyCreatedSaleAlerts = React.useCallback(
    (createdAlerts: SaleAlert[]) => {
      if (createdAlerts.length === 0) return;
      if (alertsUserId) {
        void sendSaleAlertPushNotifications(createdAlerts, alertsUserId);
        const notification = (globalThis as { Notification?: typeof Notification }).Notification;
        if (Platform.OS === "web" && notification && notification.permission === "granted") {
          createdAlerts.slice(0, 3).forEach((alert) => {
            try {
              new notification(alert.title, { body: alert.body });
            } catch {
              // Browser notification availability varies by runtime.
            }
          });
        }
      }
      showToast(
        createdAlerts.length === 1 ? "New sale alert." : `${createdAlerts.length} new sale alerts.`,
      );
    },
    [alertsUserId, showToast],
  );

  const loadSaleAlerts = React.useCallback(
    async (items: WatchlistItem[], keepMessage = false) => {
      const request = generation.current;
      if (!hasSupabaseEnv) {
        setSaleAlerts([]);
        return;
      }

      setAlertsLoading(true);
      const { data, error } = await syncSaleAlertsForWatchlist(items);
      if (request !== generation.current) return;
      setSaleAlerts(data.alerts);
      setAlertsLoading(false);
      if (isSignInRequiredMessage(error)) {
        setAlertsMessage(null);
      } else if (error) {
        setAlertsMessage(error);
      } else if (!keepMessage) {
        setAlertsMessage(null);
      }
      notifyCreatedSaleAlerts(data.created);
    },
    [notifyCreatedSaleAlerts],
  );

  const loadWatchlist = React.useCallback(
    async (keepMessage = false) => {
      const request = ++generation.current;
      if (!hasSupabaseEnv) {
        setSaleAlerts([]);
        return;
      }

      const { data, error } = await getWatchlistAccess();
      if (request !== generation.current) return;
      if (isSignInRequiredMessage(error)) {
        setAlertsMessage(null);
      } else if (error) {
        setAlertsMessage(error);
      } else if (!keepMessage) {
        setAlertsMessage(null);
      }
      if (!error && data) {
        setMonitoredItems(data.items); setActiveIds(data.activeIds);
        await loadSaleAlerts(data.items.filter(item => data.activeIds.includes(item.id)), true);
      }
    },
    [loadSaleAlerts],
  );

  React.useEffect(() => {
    if (activeTab !== "home" && activeTab !== "freezer" && activeTab !== "alerts") return;
    void loadWatchlist(true);
  }, [activeTab, loadWatchlist]);

  const markAlertsRead = React.useCallback(async () => {
    setAlertsMarkingRead(true);
    const { error } = await markSaleAlertsRead();
    setAlertsMarkingRead(false);

    if (error) {
      setAlertsMessage(error);
      return;
    }

    setAlertsMessage(null);
    setSaleAlerts((current) =>
      current.map((alert) => ({
        ...alert,
        read_at: alert.read_at ?? new Date().toISOString(),
      })),
    );
    showToast("Alerts marked as read.");
  }, [showToast]);

  const clearWatchlist = React.useCallback(() => {
    generation.current++; setAlertsLoading(false);
    setSaleAlerts([]);
    setMonitoredItems([]); setActiveIds([]);
  }, []);

  const removeMonitoredProduct = async (id: string) => {
    if (removingId) return null;
    setRemovingId(id);
    try {
      const { error } = await removeWatchlistItem(id);
      if (error) return error;
      setMonitoredItems(items => items.filter(item => item.id !== id));
      setActiveIds(ids => ids.filter(value => value !== id));
      showToast("Product alert removed.");
      void loadWatchlist();
      return null;
    } catch {
      return "Couldn’t remove this alert. Please try again.";
    } finally { setRemovingId(null); }
  };

  const unreadAlertCount = React.useMemo(
    () => saleAlerts.filter((alert) => alert.read_at === null).length,
    [saleAlerts],
  );

  return {
    monitoredItems, activeIds, removingId, removeMonitoredProduct,
    alertsLoading,
    alertsMarkingRead,
    alertsMessage,
    clearWatchlist,
    loadWatchlist,
    markAlertsRead,
    saleAlerts,
    unreadAlertCount,
  };
}
