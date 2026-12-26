import React from "react";
import { Linking } from "react-native";
import { requestLocationPermissionAndPosition } from "../services/nativePermissions";
import type { UserProfile } from "../services/userProfile";
import { getLocationSettingsLabel } from "../utils/nativeLocationSettings";
import type useNativeOnboarding from "./useNativeOnboarding";
import type { NativeOnboardingState } from "./useNativeOnboarding";
import useNativePushSettings from "./useNativePushSettings";

type OnboardingController = ReturnType<typeof useNativeOnboarding>;
type LocationSource = "onboarding" | "settings" | "map";

type UseNativePermissionsOptions = {
  focusMapOnUser: (latitude: number, longitude: number) => void;
  onboarding: OnboardingController;
  profile: UserProfile | null;
  openSignIn: () => void;
  setMapMessage: (message: string | null) => void;
  setMapQuery: (query: string) => void;
  setMoreLoading: (loading: boolean) => void;
  setMoreMessage: (message: string | null) => void;
  showToast: (message: string) => void;
};

export default function useNativePermissions({
  focusMapOnUser,
  onboarding,
  profile,
  openSignIn,
  setMapMessage,
  setMapQuery,
  setMoreLoading,
  setMoreMessage,
  showToast,
}: UseNativePermissionsOptions) {
  const [requesting, setRequesting] = React.useState(false);
  const {
    locationAccess,
    setLocationAccess,
    persist,
    postalCode,
    setMessage,
    setStep,
    setVisible,
    state,
  } = onboarding;

  const locationBlocked = locationAccess === "blocked";
  const locationSettingsLabel = getLocationSettingsLabel(state);
  const pushSettings = useNativePushSettings({
    openSignIn,
    onboarding,
    profile,
    setMoreLoading,
    setMoreMessage,
    showToast,
  });

  const shareLocation = React.useCallback(async (
    source: LocationSource = "onboarding",
  ) => {
    setRequesting(true);
    if (source === "settings") setMoreLoading(true);

    try {
      if (locationBlocked) {
        if (source === "map") setMapMessage(null);
        else if (source === "settings") setMoreMessage(null);
        else setMessage(null);
        await Linking.openSettings();
        return;
      }
      const permission = await requestLocationPermissionAndPosition();
      if (!permission.granted || permission.latitude === undefined || permission.longitude === undefined) {
        if (permission.blocked) setLocationAccess("blocked");
        const message = permission.message ?? "Location unavailable. Enter your postal code or try again.";
        if (source === "map") setMapMessage(permission.blocked ? null : message);
        else if (source === "settings") setMoreMessage(message);
        else setMessage(message);
        return;
      }
      setLocationAccess("granted");
      const nextState: NativeOnboardingState = {
        ...state,
        locationCompleted: true,
        locationMode: "share",
        postalCode: null,
        locationLatitude: permission.latitude,
        locationLongitude: permission.longitude,
        locationUpdatedAt: permission.locatedAt ?? Date.now(),
        alertsCompleted: source === "onboarding" ? false : state.alertsCompleted,
      };
      setMapQuery("");
      if (source === "map") {
        setMapMessage(null);
        focusMapOnUser(permission.latitude, permission.longitude);
      }
      if (source === "settings") setMoreMessage("Using your current location.");
      await persist(nextState);
      if (source === "onboarding") setStep("alerts");
      showToast(source === "map" ? "Map centered on your location." : "Using your current location.");
    } catch {
      const message = locationBlocked
        ? "Open your device Settings and allow location access for PocketCart."
        : "Location permission could not be checked.";
      if (source === "settings") setMoreMessage(message);
      else if (source === "map") setMapMessage(message);
      else setMessage(message);
      showToast(message);
    } finally {
      setRequesting(false);
      if (source === "settings") setMoreLoading(false);
    }
  }, [
    focusMapOnUser,
    locationBlocked,
    setLocationAccess,
    persist,
    setMapMessage,
    setMapQuery,
    setMessage,
    setMoreLoading,
    setMoreMessage,
    setStep,
    showToast,
    state,
  ]);

  const usePostalLocation = React.useCallback(async (
    source: "onboarding" | "settings" = "onboarding",
  ) => {
    const normalized = postalCode.trim();
    if (!normalized) {
      const message = "Enter your postal code.";
      if (source === "settings") setMoreMessage(message);
      else setMessage(message);
      return;
    }

    const nextState: NativeOnboardingState = {
      ...state,
      locationCompleted: true,
      locationMode: "postal",
      postalCode: normalized,
      locationLatitude: null,
      locationLongitude: null,
      locationUpdatedAt: undefined,
      alertsCompleted: source === "onboarding" ? false : state.alertsCompleted,
      alertsEnabled: state.alertsEnabled,
    };
    setMessage(null);
    if (source === "settings") setMoreMessage(`Saved postal code ${normalized}.`);
    await persist(nextState);
    setMapQuery(normalized);
    if (source === "onboarding") setStep("alerts");
    showToast(`Saved postal code ${normalized}.`);
  }, [
    persist,
    postalCode,
    setMapQuery,
    setMessage,
    setMoreMessage,
    setStep,
    showToast,
    state,
  ]);

  const skipLocation = React.useCallback(async () => {
    setMessage(null);
    await persist({
      ...state,
      locationCompleted: true,
      locationMode: "skip",
      postalCode: null,
      locationLatitude: null,
      locationLongitude: null,
      locationUpdatedAt: undefined,
      alertsCompleted: false,
      alertsEnabled: state.alertsEnabled,
    });
    setStep("alerts");
    showToast("Location setup skipped. You can set it later.");
  }, [persist, setMessage, setStep, showToast, state]);

  const clearLocation = React.useCallback(async () => {
    setMoreLoading(true);
    const removed = await persist({
      ...state,
      locationMode: "skip",
      postalCode: null,
      locationLatitude: null,
      locationLongitude: null,
      locationUpdatedAt: undefined,
    }, true);
    setMoreLoading(false);
    if (!removed) {
      setMoreMessage("Couldn’t remove your saved shopping area. Please try again.");
      return;
    }
    setMapQuery("");
    setMapMessage(null);
    setMoreMessage("Saved shopping area removed.");
    showToast("Saved shopping area removed.");
  }, [persist, setMapMessage, setMapQuery, setMoreLoading, setMoreMessage, showToast, state]);

  const finishAlertsStep = React.useCallback(async (alertsEnabled: boolean) => {
    if (alertsEnabled) {
      setRequesting(true);
      try {
        await pushSettings.enableAlerts("onboarding");
      } finally {
        setRequesting(false);
      }
      return;
    }

    await persist({
      ...state,
      alertsCompleted: true,
      alertsEnabled: false,
    });
    setVisible(false);
    showToast("Alerts disabled.");
  }, [persist, pushSettings, setVisible, showToast, state]);

  return {
    clearLocation,
    hasSavedLocation: state.locationMode !== "skip",
    locationBlocked,
    finishAlertsStep,
    locationSettingsLabel,
    ...pushSettings,
    requesting,
    shareLocation,
    skipLocation,
    usePostalLocation,
  };
}
