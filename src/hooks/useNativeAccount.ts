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
  sessionProfile?: UserProfile | null;
  familyReady?: boolean;
  activeTab: NativeTabId;
  clearWatchlist: () => void;
  loadWatchlist: (keepMessage?: boolean) => Promise<void>;
  onOpenMore: () => void;
  showToast: (message: string) => void;
};

export default function useNativeAccount(options: Options) {
  const [remoteProfile, setProfile] = React.useState<UserProfile | null>(null);
  const { sessionProfile } = options;
  // A transient profile lookup failure does not mean the local session signed out.
  const profile = sessionProfile === undefined || remoteProfile?.id === sessionProfile?.id
    ? remoteProfile : sessionProfile;
  const sessionId = sessionProfile?.id;
  const profileRequest = React.useRef(0);
  const retryProfile = React.useRef(false);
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
  // Unsaved answers live only for this visit, across the guest -> verified profile reload.
  const draft = React.useRef<{ owner: string; answers: ProfilePreferences } | null>(null);
  const verificationEmail = pendingEmailVerification ? signUpEmail.trim().toLowerCase() : "";
  const surveyOwner = accountRoute === "personalize"
    ? profile?.email?.trim().toLowerCase() || profile?.id || verificationEmail
    : null;
  React.useEffect(() => {
    if (!surveyOwner || draft.current?.owner !== surveyOwner) draft.current = null;
  }, [surveyOwner]);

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
    const request = ++profileRequest.current;
    setMoreLoading(true);
    const { data, error } = await getCurrentUserProfile().catch(() => ({
      data: null, error: "Couldn’t refresh your profile. Check your connection and try again.",
    }));
    if (request !== profileRequest.current) return;
    retryProfile.current = Boolean(error);
    if (data || !error) setProfile(data);
    setMoreLoading(false);
    if (error) setMoreMessage(error);
    else if (!keepMessage) setMoreMessage(null);
  }, []);

  React.useEffect(() => {
    if (sessionId || options.sessionProfile === undefined) void loadProfile();
    else { setProfile(null); setMoreLoading(false); }
    return () => { profileRequest.current++; };
  }, [loadProfile, sessionId, options.sessionProfile === undefined]);

  React.useEffect(() => {
    if (options.activeTab === "more" || (options.familyReady && retryProfile.current)) void loadProfile(true);
  }, [loadProfile, options.activeTab, options.familyReady]);

  useNativeAccountLinks({
    verification: verificationEmail ? {
      email: verificationEmail, route: accountRoute, fromFeed: options.activeTab === "feed",
    } : undefined,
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
      profileRequest.current++;
      retryProfile.current = false;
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
    surveyDraft: surveyOwner && draft.current?.owner === surveyOwner ? draft.current.answers : null,
    updateSurveyDraft(answers: ProfilePreferences) {
      if (surveyOwner) draft.current = { owner: surveyOwner, answers };
    },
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
