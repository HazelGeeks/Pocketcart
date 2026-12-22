import { useCallback, useEffect, useRef } from "react";
import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import { supabase } from "../services/supabaseClient";

export default function useSaleAlertNavigation(
  userId: string | null,
  openStore: (ids: string[], name: string) => void,
  openProduct: (id: string, isCurrent: () => boolean) => Promise<void>,
  openAlerts: () => void,
  showToast: (message: string) => void,
) {
  const generation = useRef(0);
  const owner = useRef(userId);
  useEffect(() => {
    owner.current = userId;
    generation.current++;
    return () => {
      generation.current++;
    };
  }, [userId]);
  const openFlyer = useCallback(
    async (alertId: string) => {
      if (!supabase || !userId || owner.current !== userId) return;
      const current = ++generation.current;
      try {
        const { data, error } = await supabase.rpc("flyer_notification_destination", {
          p_alert_id: alertId,
        });
        if (current !== generation.current) return;
        if (error || !data?.storeIds?.length) {
          showToast("This retailer is no longer available.");
          return;
        }
        openStore(data.storeIds, data.retailer);
      } catch {
        if (current === generation.current)
          showToast("Could not open this retailer. Please try again.");
      }
    },
    [userId, openStore, showToast],
  );

  // Changing tabs updates the product opener without replaying the last tap.
  const actions = useRef({ openFlyer, openProduct, openAlerts });
  useEffect(() => {
    actions.current = { openFlyer, openProduct, openAlerts };
  }, [openFlyer, openProduct, openAlerts]);

  useEffect(() => {
    if (Platform.OS === "web" || !userId || !supabase) return;
    const client = supabase;
    let alive = true;
    let lastRequest: string | undefined;
    const open = async (response: Notifications.NotificationResponse | null) => {
      const request = response?.notification.request;
      const payload = request?.content.data;
      if (!alive || !request || request.identifier === lastRequest) return;
      if (payload?.route !== "alerts" || typeof payload.alertId !== "string" || !payload.alertId) {
        if (payload?.kind === "freezer-expiry" && payload.userId === userId) generation.current++;
        return;
      }
      lastRequest = request.identifier;
      const current = ++generation.current;
      const isCurrent = () => alive && current === generation.current;
      try {
        // Resolve destinations from the signed-in user's inbox, never from push data.
        const { data, error } = await client
          .from("sale_alerts")
          .select("alert_key,product_id")
          .eq("id", payload.alertId)
          .eq("user_id", userId)
          .single();
        if (!isCurrent() || error || !data) return;
        if (
          Notifications.getLastNotificationResponse()?.notification.request.identifier ===
          request.identifier
        ) {
          Notifications.clearLastNotificationResponse();
        }
        if (data.product_id) {
          await actions.current.openProduct(data.product_id, isCurrent);
        } else if (data.alert_key.startsWith("flyer|")) {
          await actions.current.openFlyer(payload.alertId);
        } else {
          actions.current.openAlerts();
        }
      } catch {
        /* The inbox remains available if opening a push fails. */
      }
    };
    const listener = Notifications.addNotificationResponseReceivedListener((response) => {
      void open(response);
    });
    void open(Notifications.getLastNotificationResponse());
    return () => {
      alive = false;
      listener.remove();
    };
  }, [userId]);
  return openFlyer;
}
