import type { NativeAccountRoute, NativeAuthMode } from "../hooks/useNativeAccount";
import type { HomeRoute, NativeTabId } from "./nativeAppData";

type HeaderOptions = {
  accountRoute: NativeAccountRoute;
  activeTab: NativeTabId;
  authMode: NativeAuthMode;
  homeRoute: HomeRoute;
};

export function getNativeHeaderContent(options: HeaderOptions) {
  if (options.activeTab === "home") {
    return options.homeRoute === "detail" ? { title: "Product Details" } : { title: "Discover" };
  }
  if (options.activeTab === "shopping") {
    return { title: "Cart" };
  }
  if (options.activeTab === "feed") return { title: "Feed" };
  if (options.activeTab === "freezer") return { title: "My Freezer" };
  if (options.activeTab === "receipts") return { title: "Receipts" };
  if (options.activeTab === "map") {
    return { title: "Store map" };
  }
  if (options.activeTab === "alerts") {
    return { title: "Notifications" };
  }
  if (options.activeTab === "scan") {
    return { title: "Food Scan" };
  }
  if (options.accountRoute === "auth") {
    return options.authMode === "signIn" ? { title: "Sign In" } : { title: "Create Account" };
  }
  const accountHeaders: Partial<Record<NativeAccountRoute, { title: string }>> = {
    settings: { title: "Account" },
    guestSettings: { title: "Settings" },
    verify: { title: "Verify Email" },
    editPreferences: { title: "Shopping Profile" },
    personalize: { title: "Shopping Profile" },
    freezer: { title: "My Freezer" },
    subscription: { title: "Pocketcart Plus" },
    editProfile: { title: "Edit Profile" },
    resetPassword: { title: "New Password" },
  };
  return accountHeaders[options.accountRoute] ?? { title: "Settings" };
}
