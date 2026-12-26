import React from "react";
import { AppState } from "react-native";
import {
  configurePushNotificationHandler,
  hasDevicePushPermission,
  disableDevicePushToken,
  registerPushTokenForCurrentUser,
} from "../services/pushNotifications";
import type { UserProfile } from "../services/userProfile";
import { isPushRegistrationReady } from "../utils/pushRegistrationState";
import type useNativeOnboarding from "./useNativeOnboarding";

type OnboardingController = ReturnType<typeof useNativeOnboarding>;

const UNLINK_ERROR = "Could not turn off price notifications on this device. Please try again.";

type Options = {
  openSignIn: () => void;
  onboarding: OnboardingController;
  profile: UserProfile | null;
  setMoreLoading: (loading: boolean) => void;
  setMoreMessage: (message: string | null) => void;
  showToast: (message: string) => void;
};

export default function useNativePushSettings({
  openSignIn,
  onboarding,
  profile,
  setMoreLoading,
  setMoreMessage,
  showToast,
}: Options) {
  const registeredProfile = React.useRef<string | null>(null);
  const refreshing = React.useRef<Promise<string | void> | null>(null);
  const {
    persist,
    setStep,
    setMessage,
    setVisible,
    state,
  } = onboarding;
  const [deniedFor, setDeniedFor] = React.useState<string | null>(null);
  const optedIn = Boolean(profile && state.alertsEnabled && profile.id === state.alertsUserId);
  const alertsEnabled = optedIn && deniedFor !== profile?.id;

  React.useEffect(() => {
    if (!optedIn || !profile) return;
    const id = profile.id;
    let generation = 0;
    const subscription = AppState.addEventListener("change", next => {
      const request = ++generation;
      if (next !== "active") return;
      // Check Settings changes locally, without prompting or rewriting tokens.
      void hasDevicePushPermission().then(granted => {
        if (generation === request) setDeniedFor(granted ? null : id);
      }).catch(() => {});
    });
    return () => { generation++; subscription.remove(); };
  }, [optedIn, profile]);

  React.useEffect(() => {
    configurePushNotificationHandler();
  }, []);

  const clearAlerts = React.useCallback(() => {
    registeredProfile.current = null;
    return persist({ ...state, alertsCompleted: true, alertsEnabled: false, alertsUserId: undefined });
  }, [persist, state]);

  React.useEffect(() => {
    if (!profile || !state.alertsEnabled || (state.alertsUserId && state.alertsUserId !== profile.id)) {
      registeredProfile.current = null;
      return;
    }
    if (registeredProfile.current === profile.id) return;
    let active = true;

    const refresh = registerPushTokenForCurrentUser(false, profile.id, !state.alertsUserId)
      .then(async (registration) => {
        if (!active) return;
        if (isPushRegistrationReady(registration)) {
          registeredProfile.current = profile.id;
          setDeniedFor(null);
          if (!state.alertsUserId) void persist({ ...state, alertsUserId: profile.id });
          return;
        }
        // An auth or network failure says nothing about the OS permission.
        // Keep the owner until the server confirms unlinking this device.
        if (registration.permissionDenied) {
          setDeniedFor(profile.id);
          const error = await disableDevicePushToken(profile.id).catch(() => UNLINK_ERROR);
          if (!active) return;
          if (error) {
            setMoreMessage(UNLINK_ERROR);
            return;
          }
          setMoreMessage(registration.message);
          await clearAlerts();
          return profile.id;
        }
        setMoreMessage(
          registration.message ?? "Push alerts could not be linked to this device.",
        );
      })
      .catch(() => {
        if (!active) return;
        setMoreMessage("Push alerts could not be linked to this device.");
      })
      .finally(() => {
        if (refreshing.current === refresh) refreshing.current = null;
      });
    refreshing.current = refresh;

    return () => {
      active = false;
    };
  }, [clearAlerts, persist, profile, setMoreMessage, state]);

  const enableAlerts = React.useCallback(async (
    source: "onboarding" | "settings" = "onboarding",
  ) => {
    if (!profile) {
      setMessage(null);
      setStep("alerts");
      setVisible(true);
      openSignIn();
      return;
    }
    if (source === "settings") setMoreLoading(true);

    try {
      const permission = await registerPushTokenForCurrentUser(true, profile.id);
      const nextAlertsEnabled = isPushRegistrationReady(permission);

      if (source === "settings") setMoreMessage(permission.message ?? null);

      if (!nextAlertsEnabled) {
        if (source === "onboarding") setMessage(permission.message ?? "Couldn’t link alerts. Try again or skip for now.");
        else showToast(permission.message ?? "Push alerts could not be enabled.");
        return;
      }
      registeredProfile.current = profile.id;
      setDeniedFor(null);
      await persist({
        ...state,
        alertsCompleted: true,
        alertsEnabled: true,
        alertsUserId: profile.id,
      });
      if (source === "onboarding") setVisible(false);
      showToast("Alerts enabled.");
    } catch {
      const message = "Notification permission could not be checked.";
      if (source === "settings") setMoreMessage(message);
      else setMessage(message);
      showToast(message);
    } finally {
      if (source === "settings") setMoreLoading(false);
    }
  }, [
    openSignIn,
    profile,
    persist,
    setStep,
    setMessage,
    setMoreLoading,
    setMoreMessage,
    setVisible,
    showToast,
    state,
  ]);

  const disconnectAlerts = React.useCallback(async () => {
    if (!profile || !state.alertsEnabled || (state.alertsUserId && state.alertsUserId !== profile.id)) return null;
    // A pending refresh may already have unlinked a revoked permission.
    if ((await refreshing.current) === profile.id) return null;
    const error = await disableDevicePushToken(profile.id).catch(() => UNLINK_ERROR);
    if (error) return UNLINK_ERROR;
    await clearAlerts();
    return null;
  }, [clearAlerts, profile, state]);

  const disableAlerts = React.useCallback(async () => {
    setMoreLoading(true);
    try {
      const error = await disconnectAlerts();
      setMoreMessage(error ?? "Price notifications are off on this device.");
      showToast(error ?? "Alerts disabled.");
    } finally {
      setMoreLoading(false);
    }
  }, [disconnectAlerts, setMoreLoading, setMoreMessage, showToast]);

  return {
    alertsEnabled,
    disconnectAlerts,
    disableAlerts,
    enableAlerts,
  };
}
