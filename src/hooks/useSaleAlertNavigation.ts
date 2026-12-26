import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Platform } from "react-native";
import * as Notifications from "expo-notifications";
import { supabase } from "../services/supabaseClient";

type Tap = Notifications.NotificationResponse;
type Retry = { owner: string; tap: Tap; attempt: number };

export default function useSaleAlertNavigation(
  userId: string | null,
  openStore: (ids: string[], name: string) => void,
  openProduct: (id: string, isCurrent: () => boolean, storeId?: string | null) => Promise<boolean | undefined>,
  openAlerts: () => void,
  showToast: (message: string) => void,
  connectionReady = true,
  activeTab = "alerts",
) {
  const generation = useRef(0);
  const owner = useRef(userId);
  const retry = useRef<Retry | null>(null);
  const [retryUser, setRetryUser] = useState<string | null>(null);
  const pendingOpen = useRef<((tap: Tap, retrying: boolean) => Promise<void>) | null>(null);
  const clearRetry = useCallback(() => {
    retry.current = null;
    setRetryUser(null);
  }, []);
  const openFlyer = useCallback(
    async (alertId: string, fromTap?: number) => {
      if (!supabase || !userId || owner.current !== userId) return;
      if (fromTap === undefined) clearRetry();
      const current = fromTap ?? ++generation.current;
      try {
        const { data, error } = await supabase.rpc("flyer_notification_destination", {
          p_alert_id: alertId,
        });
        if (current !== generation.current) return;
        if (error) throw new Error("Lookup failed");
        if (!data?.storeIds?.length) {
          showToast("This retailer is no longer available.");
          return true;
        }
        openStore(data.storeIds, data.retailer);
        return true;
      } catch {
        if (current !== generation.current) return;
        if (fromTap === undefined) showToast("Could not open this retailer. Please try again.");
        return false;
      }
    },
    [userId, openStore, showToast, clearRetry],
  );
  const actions = useRef({ openFlyer, openProduct, openAlerts, showToast });
  useEffect(() => {
    actions.current = { openFlyer, openProduct, openAlerts, showToast };
  }, [openFlyer, openProduct, openAlerts, showToast]);

  const retryPending = useCallback(() => {
    const saved = retry.current;
    if (saved && saved.owner === userId && saved.attempt === generation.current)
      void pendingOpen.current?.(saved.tap, true);
  }, [userId]);
  useEffect(() => {
    owner.current = userId;
    generation.current++;
    clearRetry();
    if (Platform.OS === "web" || !userId || !supabase) return;
    const client = supabase;
    let lastRequest: string | undefined;
    const open = async (response: Tap | null, retrying = false) => {
      if (!response) return;
      const request = response.notification.request;
      const payload = request.content.data;
      if (!retrying && request.identifier === lastRequest) return;
      if (payload?.route !== "alerts" || typeof payload.alertId !== "string" || !payload.alertId) {
        if (payload?.kind === "freezer-expiry" && payload.userId === userId) {
          generation.current++;
          clearRetry();
        }
        return;
      }
      clearRetry();
      lastRequest = request.identifier;
      const current = ++generation.current;
      const isCurrent = () => current === generation.current && owner.current === userId;
      try {
        // Only the authenticated inbox can supply the destination and branch.
        const { data, error, status } = await client
          .from("sale_alerts")
          .select("alert_key,product_id,store_id")
          .eq("id", payload.alertId)
          .eq("user_id", userId)
          .single();
        if (!isCurrent()) return;
        if (error) {
          if (error.code === "PGRST116" || status === 403) return;
          throw error;
        }
        if (!data) return;
        if (data.product_id) {
          const opened = await actions.current.openProduct(data.product_id, isCurrent, data.store_id);
          if (opened === false) throw new Error("Product lookup failed");
          if (!opened) return;
        } else if (data.alert_key.startsWith("flyer|")) {
          if (await actions.current.openFlyer(payload.alertId, current) === false)
            throw new Error("Retailer lookup failed");
        } else actions.current.openAlerts();
        if (isCurrent() && Notifications.getLastNotificationResponse()?.notification.request.identifier === request.identifier)
          Notifications.clearLastNotificationResponse();
      } catch {
        if (!isCurrent()) return;
        retry.current = { owner: userId, tap: response, attempt: current };
        setRetryUser(userId);
        actions.current.openAlerts();
        actions.current.showToast("Couldn’t open the alert. Check your connection and retry.");
      }
    };
    pendingOpen.current = open;
    const listener = Notifications.addNotificationResponseReceivedListener(response => { void open(response); });
    void open(Notifications.getLastNotificationResponse());
    return () => {
      generation.current++;
      pendingOpen.current = null;
      listener.remove();
    };
  }, [userId, clearRetry]);

  // Retrying is limited to the alert inbox. Don't interrupt a later shopping task.
  useEffect(() => {
    if (activeTab !== "alerts") {
      if (retry.current) { generation.current++; clearRetry(); }
      return;
    }
    const resume = AppState.addEventListener("change", state => {
      if (state === "active") retryPending();
    });
    return () => resume.remove();
  }, [activeTab, clearRetry, retryPending]);
  useEffect(() => {
    if (connectionReady) retryPending();
  }, [connectionReady, retryPending]);
  return { openFlyer, retryPending, canRetry: Boolean(userId && retryUser === userId) };
}
