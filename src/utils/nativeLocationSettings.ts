import type { NativeOnboardingState } from "./nativeOnboardingState";

export function getLocationSettingsLabel(state: NativeOnboardingState): string {
  if (state.locationMode === "share" && state.locationLatitude !== null && state.locationLongitude !== null) {
    return "Current location";
  }
  if (state.locationMode !== "skip" && state.postalCode) {
    return `Postal code ${state.postalCode}`;
  }
  return "Not set";
}
