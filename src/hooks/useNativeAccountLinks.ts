import React from "react";
import { Linking } from "react-native";
import { isGoogleBrowserCallback } from "../services/nativeSocialAuth";
import {
  completeAuthSessionFromUrl,
  type UserProfile,
} from "../services/userProfile";
import {
  classifyAuthCallbackType,
  isAuthCallbackUrl,
} from "../utils/authCallback";
import type {
  NativeAccountRoute,
  NativeAuthMode,
} from "./nativeAccountTypes";

type SetState<T> = React.Dispatch<React.SetStateAction<T>>;

type Options = {
  verification?: { email: string; route: NativeAccountRoute; fromFeed: boolean };
  loadWatchlist: (keepMessage?: boolean) => Promise<void>;
  onOpenMore: () => void;
  setAccountRoute: SetState<NativeAccountRoute>;
  setAuthMode: SetState<NativeAuthMode>;
  setMoreLoading: SetState<boolean>;
  setMoreMessage: SetState<string | null>;
  setPendingEmailVerification: SetState<boolean>;
  setProfile: SetState<UserProfile | null>;
  showToast: (message: string) => void;
};

export default function useNativeAccountLinks(options: Options) {
  const handledUrlsRef = React.useRef<Set<string>>(new Set());
  // A user can skip the survey while the verification request is in flight.
  const currentVerification = React.useRef(options.verification);
  currentVerification.current = options.verification;
  const {
    loadWatchlist,
    onOpenMore,
    setAccountRoute,
    setAuthMode,
    setMoreLoading,
    setMoreMessage,
    setPendingEmailVerification,
    setProfile,
    showToast,
  } = options;

  const handleUrl = React.useCallback(async (url: string | null) => {
    if (!url || handledUrlsRef.current.has(url) || !isAuthCallbackUrl(url)) return;

    handledUrlsRef.current.add(url);
    setMoreLoading(true);
    const { data, error } = await completeAuthSessionFromUrl(url).catch(() => ({
      data: { handled: true, profile: null, type: null },
      error: "Could not open the link. Check your connection and try again.",
    }));
    setMoreLoading(false);
    if (!data.handled) return;

    const pending = currentVerification.current;
    const inSignup = pending?.route === "personalize" || pending?.route === "verify";
    if (error && !data.profile) {
      if (!inSignup) {
        onOpenMore();
        setAccountRoute("settings");
      }
      setMoreMessage(error);
      showToast(inSignup ? "Could not verify your email. Try a new link." : "Unable to complete sign in.");
      return;
    }

    const callbackKind = classifyAuthCallbackType(data.type);
    const sameSignup = pending && (data.type === "signup" || !data.type)
      && pending.email && pending.email === data.profile?.email?.trim().toLowerCase();
    if (!sameSignup || (!inSignup && !pending?.fromFeed)) onOpenMore();
    setAuthMode("signIn");
    setProfile(data.profile);
    setPendingEmailVerification(false);
    if (callbackKind === "passwordRecovery") {
      setAccountRoute("resetPassword");
      setMoreMessage(null);
      showToast("Choose a new password.");
      return;
    }

    const verifiedEmail = callbackKind === "emailVerification" || sameSignup;
    setAccountRoute(sameSignup && inSignup ? "personalize" : "settings");
    setMoreMessage(
      error ? "Signed in. Profile sync is pending." :
        verifiedEmail ? "Email verified. You're signed in." : "Signed in successfully.",
    );
    showToast(verifiedEmail ? "Email verified." : "Signed in.");
    await loadWatchlist(true);
  }, [
    loadWatchlist,
    onOpenMore,
    setAccountRoute,
    setAuthMode,
    setMoreLoading,
    setMoreMessage,
    setPendingEmailVerification,
    setProfile,
    showToast,
  ]);

  React.useEffect(() => {
    let isMounted = true;
    void Linking.getInitialURL().then((url) => {
      if (isMounted) void handleUrl(url);
    });
    const subscription = Linking.addEventListener("url", ({ url }) => {
      if (isGoogleBrowserCallback(url)) {
        handledUrlsRef.current.add(url);
        return;
      }
      void handleUrl(url);
    });
    return () => {
      isMounted = false;
      subscription.remove();
    };
  }, [handleUrl]);
}
