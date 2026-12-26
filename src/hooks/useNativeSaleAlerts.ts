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
  userId: string | null;
  activeTab: NativeTabId;
  alertsUserId?: string;
  showToast: (message: string) => void;
};

export default function useNativeSaleAlerts({
  activeTab,
  userId,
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
  const scope = React.useMemo(() => ({ userId }), [userId]);
  const current = React.useRef(scope);
  const visible = current.current === scope && Boolean(userId);

  React.useEffect(() => {
    current.current = scope;
    generation.current++;
    setAlertsMessage(null);
    setAlertsLoading(false);
    setAlertsMarkingRead(false);
    setRemovingId(null);
    setSaleAlerts([]);
    setMonitoredItems([]);
    setActiveIds([]);
    return () => { generation.current++; };
  }, [scope]);

  const notifyCreatedSaleAlerts = React.useCallback(
    (createdAlerts: SaleAlert[]) => {
      if (createdAlerts.length === 0) return;
      if (alertsUserId && alertsUserId === userId) {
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
    [alertsUserId, userId, showToast],
  );

  const loadSaleAlerts = React.useCallback(
    async (items: WatchlistItem[], keepMessage = false) => {
      const request = generation.current;
      if (!hasSupabaseEnv) {
        setSaleAlerts([]);
        return;
      }

      setAlertsLoading(true);
      const { data, error } = await syncSaleAlertsForWatchlist(items, userId).catch(() => ({
        data: { alerts: [], created: [] }, error: "Couldn’t load alerts. Please try again.",
      }));
      if (request !== generation.current) return;
      setSaleAlerts(data.alerts.filter(item => item.user_id === userId));
      setAlertsLoading(false);
      if (isSignInRequiredMessage(error)) {
        setAlertsMessage(null);
      } else if (error) {
        setAlertsMessage(error);
      } else if (!keepMessage) {
        setAlertsMessage(null);
      }
      notifyCreatedSaleAlerts(data.created.filter(item => item.user_id === userId));
    },
    [notifyCreatedSaleAlerts, userId],
  );

  const loadWatchlist = React.useCallback(
    async (keepMessage = false) => {
      if (!scope.userId || current.current !== scope) return;
      const request = ++generation.current;
      if (!hasSupabaseEnv) {
        setSaleAlerts([]);
        return;
      }

      setAlertsLoading(true);
      const { data, error } = await getWatchlistAccess().catch(() => ({
        data: null, error: "Couldn’t load alerts. Please try again.",
      }));
      if (request !== generation.current) return;
      if (isSignInRequiredMessage(error)) {
        setAlertsMessage(null);
      } else if (error) {
        setAlertsMessage(error);
      } else if (!keepMessage) {
        setAlertsMessage(null);
      }
      if (!error && data) {
        const owned = data.items.filter(item => item.user_id === scope.userId);
        const active = owned.filter(item => data.activeIds.includes(item.id));
        setMonitoredItems(owned);
        setActiveIds(active.map(item => item.id));
        await loadSaleAlerts(active, true);
      } else setAlertsLoading(false);
    },
    [loadSaleAlerts, scope],
  );

  React.useEffect(() => {
    if (activeTab !== "home" && activeTab !== "freezer" && activeTab !== "alerts") return;
    void loadWatchlist(true);
  }, [activeTab, loadWatchlist]);

  const markAlertsRead = React.useCallback(async () => {
    if (!scope.userId || current.current !== scope) return;
    setAlertsMarkingRead(true);
    const { error } = await markSaleAlertsRead().catch(() => ({ error: "Couldn’t mark alerts as read." }));
    if (current.current !== scope) return;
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
  }, [showToast, scope]);

  const clearWatchlist = React.useCallback(() => {
    generation.current++; setAlertsLoading(false);
    setSaleAlerts([]);
    setMonitoredItems([]); setActiveIds([]);
  }, []);

  const removeMonitoredProduct = async (id: string) => {
    if (removingId || !scope.userId || current.current !== scope) return null;
    setRemovingId(id);
    try {
      const { error } = await removeWatchlistItem(id);
      if (current.current !== scope) return null;
      if (error) return error;
      setMonitoredItems(items => items.filter(item => item.id !== id));
      setActiveIds(ids => ids.filter(value => value !== id));
      showToast("Product alert removed.");
      void loadWatchlist();
      return null;
    } catch {
      return "Couldn’t remove this alert. Please try again.";
    } finally { if (current.current === scope) setRemovingId(null); }
  };

  const unreadAlertCount = React.useMemo(
    () => saleAlerts.filter((alert) => alert.read_at === null).length,
    [saleAlerts],
  );

  return {
    monitoredItems: visible ? monitoredItems : [],
    activeIds: visible ? activeIds : [],
    removingId: visible ? removingId : null,
    removeMonitoredProduct,
    alertsLoading: visible && alertsLoading,
    alertsMarkingRead: visible && alertsMarkingRead,
    alertsMessage: visible ? alertsMessage : null,
    clearWatchlist,
    loadWatchlist,
    markAlertsRead,
    saleAlerts: visible ? saleAlerts : [],
    unreadAlertCount: visible ? unreadAlertCount : 0,
  };
}
