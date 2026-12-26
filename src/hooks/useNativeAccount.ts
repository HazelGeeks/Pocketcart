import React from "react";
import useBilling from "./useBilling";
import type { NativeTabId } from "../screens/nativeAppData";
import type { ProfilePreferences } from "../services/profilePreferences";
import { hasSupabaseEnv } from "../services/supabaseClient";
import {
  getCurrentUserProfile,
  type UserProfile,
} from "../services/userProfile";
import type {
  NativeAccountRoute,
  NativeAuthMode,
} from "./nativeAccountTypes";
import useNativeAccountLinks from "./useNativeAccountLinks";
import useNativeAuthActions from "./useNativeAuthActions";
import useNativeProfileActions from "./useNativeProfileActions";
import useProfilePreferences from "./useProfilePreferences";

export type { NativeAccountRoute, NativeAuthMode } from "./nativeAccountTypes";

type Options = {
  activeTab: NativeTabId;
  clearWatchlist: () => void;
  loadWatchlist: (keepMessage?: boolean) => Promise<void>;
  onOpenMore: () => void;
  showToast: (message: string) => void;
};

export default function useNativeAccount(options: Options) {
  const [profile, setProfile] = React.useState<UserProfile | null>(null);
  const [accountRoute, setAccountRoute] = React.useState<NativeAccountRoute>("settings");
  const [moreLoading, setMoreLoading] = React.useState(false);
  const [moreMessage, setMoreMessage] = React.useState<string | null>(null);
  const [authMode, setAuthMode] = React.useState<NativeAuthMode>("signIn");
  const [authReturnRoute, setAuthReturnRoute] = React.useState<NativeAccountRoute>("settings");
  const [socialAuthLoading, setSocialAuthLoading] = React.useState<
    "apple" | "google" | null
  >(null);
  const [signInEmail, setSignInEmail] = React.useState("");
  const [signInPassword, setSignInPassword] = React.useState("");
  const [signUpName, setSignUpName] = React.useState("");
  const [signUpEmail, setSignUpEmail] = React.useState("");
  const [signUpPassword, setSignUpPassword] = React.useState("");
  const [deleteConfirming, setDeleteConfirming] = React.useState(false);
  const [deletingAccount, setDeletingAccount] = React.useState(false);
  const [preferencesError, setPreferencesError] = React.useState<string | null>(null);
  const [preferencesSaving, setPreferencesSaving] = React.useState(false);
  const [pendingEmailVerification, setPendingEmailVerification] = React.useState(false);

  const billing = useBilling(profile?.id ?? null);
  const preferences = useProfilePreferences(
    profile?.id ?? null,
    profile?.email ?? (pendingEmailVerification && accountRoute === "personalize" ? signUpEmail : null),
  );

  const loadProfile = React.useCallback(async (keepMessage = false) => {
    if (!hasSupabaseEnv) {
      setProfile(null);
      return;
    }
    setMoreLoading(true);
    const { data, error } = await getCurrentUserProfile();
    setProfile(data);
    setMoreLoading(false);
    if (error) setMoreMessage(error);
    else if (!keepMessage) setMoreMessage(null);
  }, []);

  React.useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  React.useEffect(() => {
    if (options.activeTab === "more") void loadProfile(true);
  }, [loadProfile, options.activeTab]);

  useNativeAccountLinks({
    loadWatchlist: options.loadWatchlist,
    onOpenMore: options.onOpenMore,
    setAccountRoute,
    setAuthMode,
    setMoreLoading,
    setMoreMessage,
    setPendingEmailVerification,
    setProfile,
    showToast: options.showToast,
  });

  const authActions = useNativeAuthActions({
    loadProfile,
    loadWatchlist: options.loadWatchlist,
    setAccountRoute,
    setMoreLoading,
    setMoreMessage,
    setPendingEmailVerification,
    setProfile,
    setSignInPassword,
    setSignUpPassword,
    setSocialAuthLoading,
    showToast: options.showToast,
    signInEmail,
    signInPassword,
    signUpEmail,
    signUpName,
    signUpPassword,
  });
  const profileActions = useNativeProfileActions({
    onSignedOut() {
      setProfile(null);
      setSignInEmail("");
      setSignInPassword("");
      setSignUpName("");
      setSignUpEmail("");
      setSignUpPassword("");
      setPendingEmailVerification(false);
      setDeleteConfirming(false);
      setAccountRoute("settings");
      options.clearWatchlist();
    },
    setAccountRoute,
    setDeletingAccount,
    setMoreLoading,
    setMoreMessage,
    setProfile,
    showToast: options.showToast,
  });

  const savePersonalization = React.useCallback(async (next: ProfilePreferences) => {
    if (preferencesSaving) return;
    setPreferencesError(null);
    setPreferencesSaving(true);
    const result = await preferences.save(next);
    setPreferencesSaving(false);
    if (result === "failed") {
      setPreferencesError("Couldn't save your answers. Check your connection or device storage and try again.");
      return;
    }
    setAccountRoute("settings");
    const message = result === "synced"
      ? "Shopping profile updated."
      : pendingEmailVerification
        ? "Saved on this device. Verify your email to sync."
        : "Saved on this device. Retry sync in Account.";
    setMoreMessage(result === "synced" || pendingEmailVerification ? message : null);
    options.showToast(message);
  }, [options.showToast, pendingEmailVerification, preferences, preferencesSaving]);

  const skipPersonalization = React.useCallback(() => {
    if (preferencesSaving) return;
    setPreferencesError(null);
    setAccountRoute("settings");
  }, [preferencesSaving]);

  const openAuth = React.useCallback((mode: NativeAuthMode) => {
    setAuthReturnRoute(accountRoute === "auth" ? authReturnRoute : accountRoute);
    setAuthMode(mode);
    setMoreMessage(null);
    setAccountRoute("auth");
  }, [accountRoute, authReturnRoute]);
  const openSignIn = React.useCallback(() => openAuth("signIn"), [openAuth]);
  const openSignUp = React.useCallback(() => openAuth("signUp"), [openAuth]);
  const closeSubpage = React.useCallback(() => {
    if (accountRoute === "personalize" || accountRoute === "editPreferences") return skipPersonalization();
    if (accountRoute === "auth") {
      if (moreLoading || socialAuthLoading) return;
      setAccountRoute(authReturnRoute);
      setMoreMessage(null);
      setSignInPassword("");
      setSignUpPassword("");
    } else setAccountRoute("settings");
  }, [accountRoute, authReturnRoute, moreLoading, skipPersonalization, socialAuthLoading]);

  return {
    billing,
    accountRoute,
    displayRoute: accountRoute === "auth" ? authReturnRoute : accountRoute,
    authMode,
    closeSubpage,
    deleteAccount: profileActions.deleteAccount,
    deleteConfirming,
    deletingAccount,
    moreLoading,
    moreMessage,
    openSignIn,
    openSignUp,
    pendingEmailVerification,
    preferencesSaving,
    preferencesError,
    preferencesPending: preferences.pendingSync,
    retryPreferences: preferences.retry,
    profile,
    profilePreferences: preferences.preferences,
    profilePreferencesLoaded: preferences.loaded,
    requestReset: authActions.requestReset,
    savePassword: profileActions.savePassword,
    savePersonalization,
    setAccountRoute,
    setAuthMode,
    setDeleteConfirming,
    setMoreLoading,
    setMoreMessage,
    setSignInEmail,
    setSignInPassword,
    setSignUpEmail,
    setSignUpName,
    setSignUpPassword,
    signIn: authActions.signIn,
    signInEmail,
    signInPassword,
    signInWithProvider: authActions.signInWithProvider,
    signOut: profileActions.signOut,
    signUp: authActions.signUp,
    signUpEmail,
    signUpName,
    signUpPassword,
    socialAuthLoading,
    skipPersonalization,
    accountActionError: profileActions.actionError,
    clearActionError: profileActions.clearActionError,
    updateProfile: profileActions.updateProfile,
  };
}
