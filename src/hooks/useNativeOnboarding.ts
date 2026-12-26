import AsyncStorage from "@react-native-async-storage/async-storage";
import React from "react";
import { AppState } from "react-native";
import { readLocationAccess, type LocationAccess } from "../services/nativePermissions";
import {
  normalizeStoredOnboardingState,
  type NativeOnboardingState,
} from "../utils/nativeOnboardingState";

export type { NativeOnboardingState } from "../utils/nativeOnboardingState";

type OnboardingStep = "location" | "alerts";

const STORAGE_KEY = "pc-native-onboarding-v1";

const INITIAL_STATE: NativeOnboardingState = {
  locationCompleted: false,
  locationMode: "skip",
  postalCode: null,
  locationLatitude: null,
  locationLongitude: null,
  alertsCompleted: false,
  alertsEnabled: false,
};

export default function useNativeOnboarding() {
  const [state, setState] = React.useState(INITIAL_STATE);
  const [visible, setVisible] = React.useState(false);
  const [step, setStep] = React.useState<OnboardingStep>("location");
  const [postalCode, setPostalCode] = React.useState("");
  const [message, setMessage] = React.useState<string | null>(null);
  const [locationAccess, updateAccess] = React.useState<LocationAccess>("unknown");
  const accessRequest = React.useRef(0);
  const setLocationAccess = React.useCallback((next: LocationAccess) => {
    accessRequest.current++;
    updateAccess(next);
  }, []);

  React.useEffect(() => {
    const check = () => {
      const request = ++accessRequest.current;
      void readLocationAccess().then(access => {
        if (request === accessRequest.current) updateAccess(access);
      });
    };
    check();
    const subscription = AppState.addEventListener("change", next => {
      if (next === "active") check();
      else if (next === "background") setLocationAccess("unknown");
    });
    return () => { subscription.remove(); accessRequest.current++; };
  }, [setLocationAccess]);

  const persist = React.useCallback(async (nextState: NativeOnboardingState, requireSave = false) => {
    const write = AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(nextState))
      .then(() => true).catch(() => false);
    // Keep the "Remove" action available if a requested deletion fails.
    if (requireSave && !await write) return false;
    setState(nextState);
    setPostalCode(nextState.postalCode ?? "");
    setMessage(null);
    return write;
  }, []);

  React.useEffect(() => {
    let active = true;

    const load = async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (!active) return;

        if (!raw) {
          setVisible(true);
          setStep("location");
          return;
        }

        const normalized = normalizeStoredOnboardingState(
          JSON.parse(raw) as Partial<NativeOnboardingState>,
        );
        setState(normalized);
        setPostalCode(normalized.postalCode ?? "");

        if (!normalized.locationCompleted) {
          setVisible(true);
          setStep("location");
        } else if (!normalized.alertsCompleted) {
          setVisible(true);
          setStep("alerts");
        } else {
          setVisible(false);
        }
      } catch {
        if (!active) return;
        setVisible(true);
        setStep("location");
        await AsyncStorage.removeItem(STORAGE_KEY).catch(() => {});
      }
    };

    void load();
    return () => {
      active = false;
    };
  }, []);

  return {
    locationAccess,
    setLocationAccess,
    mapState: state.locationMode === "share" && locationAccess !== "granted"
      ? { ...state, locationLatitude: null, locationLongitude: null }
      : state,
    message,
    persist,
    postalCode,
    setMessage,
    setPostalCode,
    setStep,
    setVisible,
    state,
    step,
    visible,
  };
}
