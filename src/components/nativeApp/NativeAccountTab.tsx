import { Linking, Text, View } from "react-native";
import type useNativeAccount from "../../hooks/useNativeAccount";
import type useNativeOnboarding from "../../hooks/useNativeOnboarding";
import type useNativePermissions from "../../hooks/useNativePermissions";
import { st } from "../../screens/nativeAppStyles";
import { GuestAccountPanel } from "./GuestAccountPanel";
import {
  EditProfilePanel,
  EmailVerificationPanel,
  ResetPasswordPanel,
} from "./AccountFlowPanels";
import { SubscriptionPanel } from "./SubscriptionPanel";
import { MorePanel } from "./MorePanel";
import { MyFreezerPanel } from "./MyFreezerPanel";
import { PersonalizationPanel } from "./PersonalizationPanel";

type Props = {
  account: ReturnType<typeof useNativeAccount>;
  onboarding: ReturnType<typeof useNativeOnboarding>;
  permissions: ReturnType<typeof useNativePermissions>;
  storeOptions: string[];
  onOpenMap: () => void;
  onOpenScan: () => void;
  onOpenReceipts: () => void;
};

export function NativeAccountTab({
  account,
  onboarding,
  permissions,
  storeOptions,
  onOpenMap,
  onOpenScan,
  onOpenReceipts,
}: Props) {
  const route = account.displayRoute;
  if (route === "settings" && !account.profile) {
    return <GuestAccountPanel onSignIn={account.openSignIn} onSignUp={account.openSignUp}
      message={account.accountRoute === "auth" ? null : account.moreMessage} />;
  }
  if (route === "subscription") return <SubscriptionPanel billing={account.billing} signedIn={Boolean(account.profile)} onSignIn={account.openSignIn} />;
  if (route === "settings" || route === "guestSettings") {
    return (
      <MorePanel
        billing={account.billing}
        onOpenSubscription={() => account.setAccountRoute("subscription")}
        profile={account.profile}
        loading={account.moreLoading}
        message={account.moreMessage}
        locationLabel={permissions.locationSettingsLabel}
        locationBlocked={permissions.locationBlocked}
        hasSavedLocation={permissions.hasSavedLocation}
        onClearLocation={permissions.clearLocation}
        alertsEnabled={permissions.alertsEnabled}
        settingsPostalCode={onboarding.postalCode}
        onChangeSettingsPostalCode={onboarding.setPostalCode}
        onShareLocation={() => {
          void permissions.shareLocation("settings");
        }}
        onSetPostalLocation={() => {
          void permissions.usePostalLocation("settings");
        }}
        onEnableAlerts={() => {
          void permissions.enableAlerts("settings");
        }}
        onDisableAlerts={() => {
          void permissions.disableAlerts();
        }}
        onOpenAppSettings={() => {
          void Linking.openSettings();
        }}
        preferences={account.profilePreferences}
        deleteConfirming={account.deleteConfirming}
        deletingAccount={account.deletingAccount}
        onOpenSignIn={account.openSignIn}
        onOpenSignUp={account.openSignUp}
        onEditPreferences={() => account.setAccountRoute("editPreferences")}
        preferencesPending={account.preferencesPending}
        onRetryPreferences={account.retryPreferences}
        accountActionError={account.accountActionError}
        onOpenMap={onOpenMap}
        onOpenScan={onOpenScan}
        onOpenReceipts={onOpenReceipts}
        onEditProfile={() => {
          account.setMoreMessage(null);
          account.setAccountRoute("editProfile");
        }}
        onSignOut={() => void account.signOut(permissions.disconnectAlerts)}
        onStartDeleteAccount={() => { account.clearActionError(); account.setDeleteConfirming(true); }}
        onCancelDeleteAccount={() => { account.clearActionError(); account.setDeleteConfirming(false); }}
        onConfirmDeleteAccount={() => {
          void account.deleteAccount();
        }}
      />
    );
  }

  if (route === "freezer" && account.profile) {
    return <MyFreezerPanel userId={account.profile.id} />;
  }

  if (route === "verify") {
    return (
      <EmailVerificationPanel
        email={account.signUpEmail}
        onContinue={() => account.setAccountRoute("personalize")}
        onLater={() => account.setAccountRoute("settings")}
      />
    );
  }

  if (route === "personalize" || route === "editPreferences") {
    if (!account.profilePreferencesLoaded && !account.surveyDraft) {
      return (
        <View style={st.authCard}>
          <Text style={st.authDescription}>Loading your shopping profile...</Text>
        </View>
      );
    }
    return (
      <PersonalizationPanel key={account.profile?.id ?? account.signUpEmail}
        editing={route === "editPreferences"}
        error={account.preferencesError}
        initialPreferences={account.surveyDraft ?? account.profilePreferences}
        onDraftChange={account.updateSurveyDraft}
        storeOptions={storeOptions}
        saving={account.preferencesSaving}
        onSave={(next) => {
          void account.savePersonalization(next);
        }}
        onSkip={account.skipPersonalization}
      />
    );
  }

  if (route === "editProfile" && account.profile) {
    return (
      <EditProfilePanel
        profile={account.profile}
        loading={account.moreLoading}
        message={account.moreMessage}
        onSave={(name, email) => {
          void account.updateProfile(name, email);
        }}
      />
    );
  }

  if (route === "resetPassword") {
    return (
      <ResetPasswordPanel
        loading={account.moreLoading}
        message={account.moreMessage}
        onSave={(password) => {
          void account.savePassword(password);
        }}
      />
    );
  }

  return null;
}
