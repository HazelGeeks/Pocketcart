import type { NativeOnboardingState } from "./nativeOnboardingState";

export function getLocationSettingsLabel(state: NativeOnboardingState): string {
  if (state.locationMode === "share" && state.locationLatitude !== null && state.locationLongitude !== null) {
    if (!state.locationUpdatedAt) return "Saved location · Date unknown";
    const when = new Date(state.locationUpdatedAt).toLocaleString(undefined, {
      month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit",
    });
    return `Saved location · ${when}`;
  }
  if (state.locationMode !== "skip" && state.postalCode) {
    return `Postal code ${state.postalCode}`;
  }
  return "Not set";
}
