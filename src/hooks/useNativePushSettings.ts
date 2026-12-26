import React from "react";
import {
  configurePushNotificationHandler,
  disablePushTokensForCurrentUser,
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
  const {
    persist,
    setStep,
    setMessage,
    setVisible,
    state,
  } = onboarding;

  React.useEffect(() => {
    configurePushNotificationHandler();
  }, []);

  React.useEffect(() => {
    if (!profile || !state.alertsEnabled) {
      registeredProfile.current = null;
      return;
    }
    if (registeredProfile.current === profile.id) return;
    let active = true;

    void registerPushTokenForCurrentUser(false)
      .then((registration) => {
        if (!active) return;
        if (isPushRegistrationReady(registration)) {
          registeredProfile.current = profile.id;
          return;
        }
        setMoreMessage(
          registration.message ?? "Push alerts could not be linked to this device.",
        );
        void persist({ ...state, alertsEnabled: false });
      })
      .catch(() => {
        if (!active) return;
        setMoreMessage("Push alerts could not be linked to this device.");
        void persist({ ...state, alertsEnabled: false });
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
      const permission = await registerPushTokenForCurrentUser();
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

  const disableAlerts = React.useCallback(async () => {
    setMoreLoading(true);
    const serverError = profile ? await disablePushTokensForCurrentUser().catch(() => "Check your connection and retry.") : null;
    const message = serverError
      ? `Alerts are off on this device. Server update: ${serverError}`
      : "Price notifications are off for this account.";

    setMoreMessage(message);
    await persist({
      ...state,
      alertsCompleted: true,
      alertsEnabled: false,
    });
    setMoreLoading(false);
    showToast(serverError ? "Alerts disabled with a server warning." : "Alerts disabled.");
  }, [
    persist,
    profile,
    setMoreLoading,
    setMoreMessage,
    showToast,
    state,
  ]);

  return {
    disableAlerts,
    enableAlerts,
  };
}
