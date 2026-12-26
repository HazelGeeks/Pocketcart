import React from "react";
import { AppState } from "react-native";
import type { CustomerInfo, PurchasesPackage } from "react-native-purchases";
import { billingConfigured, billingError, loadBilling, manageBillingSubscription, PLUS_ENTITLEMENT,
  purchaseBillingPackage, purchasesEnabled, restoreBillingPurchases, setBillingUser, verifyBillingAccess, observeBillingChanges } from "../services/billingClient";

type Snapshot = { owner: string; info: CustomerInfo | null; packages: PurchasesPackage[]; isPlus: boolean | null };
export default function useBilling(userId: string | null) {
  const [snapshot, setSnapshot] = React.useState<Snapshot | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [message, setMessage] = React.useState<string | null>(null);
  const currentUser = React.useRef(userId); currentUser.current = userId;
  const generation = React.useRef(0);
  const operating = React.useRef(false);
  const refresh = React.useCallback(async (received?: CustomerInfo) => {
    if (currentUser.current !== userId) return;
    const request = ++generation.current;
    setMessage(null); setLoading(true);
    try {
      await setBillingUser(userId);
      if (request !== generation.current || currentUser.current !== userId) return;
      if (!userId) { setSnapshot(null); return; }
      let result: { info: CustomerInfo | null; packages: PurchasesPackage[] } = { info: null, packages: [] };
      let isPlus: boolean | null = null;
      let warning: string | null = null;
      if (billingConfigured) {
        try { result = await loadBilling(userId); } catch (error) { warning = billingError(error); }
      }
      try { isPlus = await verifyBillingAccess(); } catch (error) { warning = billingError(error); }
      if (request !== generation.current || currentUser.current !== userId) return;
      // The store's restore response may be newer than the following status lookup.
      if (received?.entitlements.active[PLUS_ENTITLEMENT] && !result.info?.entitlements.active[PLUS_ENTITLEMENT]) {
        result.info = received;
      }
      if (isPlus === false && (warning || result.info?.entitlements.active[PLUS_ENTITLEMENT])) isPlus = null;
      setSnapshot({ ...result, owner: userId, isPlus }); setMessage(warning);
      return warning ? null : isPlus;
    } catch (error) {
      if (request === generation.current) { setSnapshot(null); setMessage(billingError(error)); }
    } finally { if (request === generation.current) setLoading(false); }
  }, [userId]);
  React.useEffect(() => {
    setSnapshot(null); setMessage(null);
    let alive = true;
    let removeUpdates = () => {};
    void refresh().then(async () => {
      if (!alive || !userId) return;
      const remove = await observeBillingChanges(userId, () => { if (!operating.current) void refresh(); });
      if (alive) removeUpdates = remove; else remove();
    }).catch(() => {});
    const subscription = AppState.addEventListener("change", state => {
      if (state === "active" && !operating.current) void refresh();
    });
    return () => { alive = false; generation.current++; subscription.remove(); removeUpdates(); };
  }, [refresh, userId]);

  const execute = async (action: "purchase" | "restore" | "manage", packageId?: string) => {
    if (!userId || operating.current || loading) return;
    operating.current = true; setBusy(true); setMessage(null);
    try {
      let received: CustomerInfo | undefined;
      if (action === "purchase") received = await purchaseBillingPackage(userId, packageId ?? "");
      else if (action === "restore") received = await restoreBillingPurchases(userId);
      else await manageBillingSubscription(userId);
      if (currentUser.current !== userId) return;
      const active = await refresh(received);
      if (currentUser.current === userId && active === false) setMessage(action === "restore"
        ? "No active Plus subscription was found for this account."
        : action === "purchase" ? "Purchase received. Please refresh your subscription status shortly." : null);
    } catch (error) { if (currentUser.current === userId) setMessage(billingError(error)); }
    finally { operating.current = false; setBusy(false); }
  };
  const state = snapshot?.owner === userId ? snapshot : null;
  const entitlement = state?.info?.entitlements.active[PLUS_ENTITLEMENT];
  const statusLabel = !userId ? "Sign in to check your subscription."
    : loading || busy || (!state && !message) ? "Checking your subscription…"
    : state?.isPlus ? "Your subscription is active."
    : entitlement ? "Purchase found. Subscription verification is pending."
    : state?.isPlus === false ? "No active subscription."
    : "Could not verify your subscription. Refresh to try again.";
  return {
    statusLabel,
    planStatus: state?.isPlus === true ? "plus" as const : state?.isPlus === false ? "general" as const : "unknown" as const,
    configured: billingConfigured, purchasesEnabled, isPlus: state?.isPlus ?? false,
    storeActive: Boolean(entitlement), expirationDate: entitlement?.expirationDate ?? null,
    willRenew: entitlement?.willRenew ?? false, packages: state?.packages ?? [], loading, busy, message,
    refresh, purchase: (id: string) => execute("purchase", id),
    restore: () => execute("restore"), manage: () => execute("manage"),
  };
}
