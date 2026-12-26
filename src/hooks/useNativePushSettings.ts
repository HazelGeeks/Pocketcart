import React from "react";
import {
  configurePushNotificationHandler,
  disableDevicePushToken,
  registerPushTokenForCurrentUser,
} from "../services/pushNotifications";
import type { UserProfile } from "../services/userProfile";
import { isPushRegistrationReady } from "../utils/pushRegistrationState";
import type useNativeOnboarding from "./useNativeOnboarding";

type OnboardingController = ReturnType<typeof useNativeOnboarding>;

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
  const refreshing = React.useRef<Promise<unknown> | null>(null);
  const {
    persist,
    setStep,
    setMessage,
    setVisible,
    state,
  } = onboarding;
  const alertsEnabled = Boolean(profile && state.alertsEnabled && profile.id === state.alertsUserId);

  React.useEffect(() => {
    configurePushNotificationHandler();
  }, []);

  React.useEffect(() => {
    if (!profile || !state.alertsEnabled || (state.alertsUserId && state.alertsUserId !== profile.id)) {
      registeredProfile.current = null;
      return;
    }
    if (registeredProfile.current === profile.id) return;
    let active = true;

    refreshing.current = registerPushTokenForCurrentUser(false, profile.id, !state.alertsUserId)
      .then((registration) => {
        if (!active) return;
        if (isPushRegistrationReady(registration)) {
          registeredProfile.current = profile.id;
          if (!state.alertsUserId) void persist({ ...state, alertsUserId: profile.id });
          return;
        }
        setMoreMessage(
          registration.message ?? "Push alerts could not be linked to this device.",
        );
        if (!registration.granted) void persist({ ...state, alertsEnabled: false, alertsUserId: undefined });
      })
      .catch(() => {
        if (!active) return;
        setMoreMessage("Push alerts could not be linked to this device.");
      });

    return () => {
      active = false;
    };
  }, [persist, profile, setMoreMessage, state]);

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

      if (!nextAlertsEnabled && source === "onboarding") {
        setMessage(permission.message ?? "Couldn’t link alerts. Try again or skip for now.");
        return;
      }
      if (nextAlertsEnabled) registeredProfile.current = profile.id;
      await persist({
        ...state,
        alertsCompleted: true,
        alertsEnabled: nextAlertsEnabled,
        alertsUserId: nextAlertsEnabled ? profile.id : undefined,
      });
      if (source === "onboarding") setVisible(false);
      showToast(
        nextAlertsEnabled
          ? "Alerts enabled."
          : permission.message ?? "Push alerts could not be enabled.",
      );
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
    // Finish a pending registration before disabling its token.
    await refreshing.current;
    const error = await disableDevicePushToken(profile.id).catch(() => "Check your connection.");
    if (error) return "Could not turn off price notifications on this device. Please try again.";
    registeredProfile.current = null;
    await persist({ ...state, alertsCompleted: true, alertsEnabled: false, alertsUserId: undefined });
    return null;
  }, [persist, profile, state]);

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
