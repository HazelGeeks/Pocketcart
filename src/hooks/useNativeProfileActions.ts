import React from "react";
import {
  signOutUser,
  updatePassword,
  updateUserProfile,
  type UserProfile,
} from "../services/userProfile";
import { deleteNativeUserAccount } from "../services/nativeSocialAuth";
import type { NativeAccountRoute } from "./nativeAccountTypes";

type SetState<T> = React.Dispatch<React.SetStateAction<T>>;

type Options = {
  clearWatchlist: () => void;
  setAccountRoute: SetState<NativeAccountRoute>;
  setDeleteConfirming: SetState<boolean>;
  setDeletingAccount: SetState<boolean>;
  setMoreLoading: SetState<boolean>;
  setMoreMessage: SetState<string | null>;
  setPendingEmailVerification: SetState<boolean>;
  setProfile: SetState<UserProfile | null>;
  showToast: (message: string) => void;
};

export default function useNativeProfileActions(options: Options) {
  const [actionError, setActionError] = React.useState<{ action: "delete" | "logout"; message: string } | null>(null);
  const clearActionError = React.useCallback(() => setActionError(null), []);
  const updateProfile = React.useCallback(async (nameValue: string, emailValue: string) => {
    const name = nameValue.trim();
    const email = emailValue.trim();
    if (!name || !email) {
      options.setMoreMessage("Name and email are required.");
      return;
    }
    options.setMoreLoading(true);
    const { data, error } = await updateUserProfile({ name, email });
    options.setMoreLoading(false);
    if (error) {
      options.setMoreMessage(error);
      return;
    }
    if (data.profile) options.setProfile(data.profile);
    options.setAccountRoute("settings");
    options.setMoreMessage(
      data.emailChangeRequested
        ? "Profile updated. Check your email to confirm the new address."
        : "Profile updated.",
    );
    options.showToast("Profile updated.");
  }, [options]);

  const savePassword = React.useCallback(async (password: string) => {
    if (password.length < 8) {
      options.setMoreMessage("Password must be at least 8 characters.");
      return;
    }
    options.setMoreLoading(true);
    const { error } = await updatePassword(password);
    options.setMoreLoading(false);
    if (error) {
      options.setMoreMessage(error);
      return;
    }
    options.setAccountRoute("settings");
    options.setMoreMessage("Password updated successfully.");
    options.showToast("Password updated.");
  }, [options]);

  const signOut = React.useCallback(async (disconnectAlerts?: () => Promise<string | null>) => {
    options.setMoreLoading(true);
    setActionError(null);
    const alertError = await disconnectAlerts?.().catch(() => "Could not unlink price notifications.");
    const { error } = await signOutUser().catch(() => ({ error: "Couldn’t log out. Please try again." }));
    options.setMoreLoading(false);
    if (error) {
      setActionError({ action: "logout", message: error });
      return;
    }
    options.setProfile(null);
    options.clearWatchlist();
    options.setDeleteConfirming(false);
    options.setPendingEmailVerification(false);
    options.setAccountRoute("settings");
    const message = alertError ? "Signed out. Price notifications may still arrive on this device. Check system settings." : "Signed out.";
    options.setMoreMessage(message);
    options.showToast(message);
  }, [options]);

  const deleteAccount = React.useCallback(async () => {
    options.setDeletingAccount(true);
    setActionError(null);
    const { error, notice } = await deleteNativeUserAccount()
      .catch(() => ({ error: "Couldn’t delete the account. Please try again.", notice: null }));
    options.setDeletingAccount(false);
    if (error) {
      setActionError({ action: "delete", message: error });
      return;
    }
    options.setDeleteConfirming(false);
    options.setProfile(null);
    options.setPendingEmailVerification(false);
    options.clearWatchlist();
    options.setMoreMessage(notice ?? "Account deleted.");
    options.showToast("Account deleted.");
  }, [options]);

  return { actionError, clearActionError, deleteAccount, savePassword, signOut, updateProfile };
}
