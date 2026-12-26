import { Linking, Pressable, Switch, Text, View } from "react-native";
import type useBilling from "../../hooks/useBilling";
import type { UserProfile } from "../../services/userProfile";
import type { ProfilePreferences } from "../../services/profilePreferences";
import { marketingPalette as C } from "../../shared/design/palette";
import { st } from "../../screens/nativeAppStyles";
import { SettingsLinkRow, SettingsSection } from "./SettingsMenu";
import { SettingsLocationCard } from "./SettingsLocationCard";
import { FamilyPanel } from "./FamilyPanel";
import { SettingsProfileCard } from "./SettingsProfileCard";
import { openStoreSubscriptions } from "./SubscriptionPanel";
import { FOOD_SCAN_ENABLED } from "../../shared/features";

const PRIVACY_URL = "https://pocketcart.app/privacy";
const TERMS_URL = "https://pocketcart.app/terms";
const SUPPORT_URL = "https://pocketcart.app/support";

type MorePanelProps = {
  billing: ReturnType<typeof useBilling>;
  profile: UserProfile | null;
  loading: boolean;
  message: string | null;
  locationLabel: string;
  locationBlocked: boolean;
  hasSavedLocation: boolean;
  onClearLocation: () => void;
  alertsEnabled: boolean;
  settingsPostalCode: string;
  onChangeSettingsPostalCode: (value: string) => void;
  onShareLocation: () => void;
  onSetPostalLocation: () => void;
  onEnableAlerts: () => void;
  onDisableAlerts: () => void;
  onOpenAppSettings: () => void;
  preferences: ProfilePreferences;
  preferencesPending: boolean;
  onRetryPreferences: () => void;
  accountActionError: { action: "delete" | "logout"; message: string } | null;
  deleteConfirming: boolean;
  deletingAccount: boolean;
  onOpenSignIn: () => void;
  onOpenSignUp: () => void;
  onEditPreferences: () => void;
  onOpenMap: () => void;
  onOpenScan: () => void;
  onOpenReceipts: () => void;
  onOpenSubscription: () => void;
  onEditProfile: () => void;
  onSignOut: () => void;
  onStartDeleteAccount: () => void;
  onCancelDeleteAccount: () => void;
  onConfirmDeleteAccount: () => void;
};

export function MorePanel(props: MorePanelProps) {
  return (
    <View style={st.settingsPage}>
      {props.profile ? <SettingsProfileCard {...props} /> : null}

      {props.message ? (
        <View style={st.settingsMessage} accessibilityRole="alert">
          <Text style={st.settingsMessageText}>{props.message}</Text>
        </View>
      ) : null}

      {props.profile ? <MyAccountSection {...props} /> : null}
      <SettingsSection label="Features">
        <SettingsLinkRow label="Store map" value="Find nearby stores" icon="map" onPress={props.onOpenMap} />
        <View style={st.settingsDivider} />
        {FOOD_SCAN_ENABLED ? <>
          <SettingsLinkRow label="Scan" value="Food & ingredient scanner" icon="scan" onPress={props.onOpenScan} />
          <View style={st.settingsDivider} />
        </> : null}
        <SettingsLinkRow label="Receipts" value="Preview · Purchase records" icon="receipt" onPress={props.onOpenReceipts} />
      </SettingsSection>
      {props.profile ? <FamilyPanel onSignIn={props.onOpenSignIn} onSignUp={props.onOpenSignUp} /> : null}
      <PreferencesSection {...props} />
      <SupportSection />
      <AccountSection {...props} />
      {props.profile && props.accountActionError?.action === "logout" ? (
        <Text accessibilityRole="alert" style={st.shoppingWarningText}>{props.accountActionError.message}</Text>
      ) : null}
      {props.profile ? (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: props.loading || props.deletingAccount }}
          disabled={props.loading || props.deletingAccount}
          onPress={props.onSignOut}
          style={({ pressed }) => [st.settingsLogout, pressed && st.settingsRowPressed]}
        >
          <Text style={st.settingsLogoutText}>{props.loading ? "Please wait…" : "Log Out"}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function MyAccountSection(props: MorePanelProps) {
  return (
    <SettingsSection label="My account">
      {props.profile ? (
        <>
          <SettingsLinkRow label="Personal information" value="Name & email" icon="edit" onPress={props.onEditProfile} disabled={props.loading} />
          <View style={st.settingsDivider} />
        </>
      ) : null}
      <SettingsLinkRow label="Shopping profile" value={props.preferences.completed ? "Your interests and favorite stores" : "Personalize your deals"} icon="filter" onPress={props.onEditPreferences} />
      <View style={st.settingsDivider} />
      {props.preferencesPending ? (
        <SettingsLinkRow label="Retry sync" value="Saved on this device only" onPress={props.onRetryPreferences} />
      ) : null}
      <SettingsLinkRow label="Pocketcart Plus" value="Subscription & purchases" icon="sparkles" onPress={props.onOpenSubscription} />
    </SettingsSection>
  );
}

function PreferencesSection({
  profile,
  message,
  locationLabel,
  locationBlocked,
  hasSavedLocation,
  onClearLocation,
  alertsEnabled,
  settingsPostalCode,
  loading,
  onChangeSettingsPostalCode,
  onShareLocation,
  onSetPostalLocation,
  onEnableAlerts,
  onDisableAlerts,
  onOpenAppSettings,
}: MorePanelProps) {
  return (
    <SettingsSection label="Preferences">
      <SettingsLocationCard message={message}
        locationLabel={locationLabel}
        locationBlocked={locationBlocked}
        hasSavedLocation={hasSavedLocation}
        onClearLocation={onClearLocation}
        settingsPostalCode={settingsPostalCode}
        loading={loading}
        onChangeSettingsPostalCode={onChangeSettingsPostalCode}
        onShareLocation={onShareLocation}
        onSetPostalLocation={onSetPostalLocation}
      />

      <View style={st.settingsDivider} />

      <View style={st.settingsToggleRow}>
        <View style={st.settingsRowCopy}>
          <Text style={st.settingsRowTitle}>Price notifications</Text>
          <Text style={st.settingsHelp}>{profile ? "Receive sale alerts on this device while signed in." : "Sign in to set up alerts for watched products."}</Text>
        </View>
        <Switch
          accessibilityLabel="Price notifications"
          value={alertsEnabled}
          onValueChange={(enabled) => {
            if (enabled) onEnableAlerts();
            else onDisableAlerts();
          }}
          disabled={loading}
          trackColor={{ false: "#D7E2DA", true: C.primaryLight }}
          thumbColor={alertsEnabled ? C.primaryDeep : C.white}
          ios_backgroundColor="#D7E2DA"
        />
      </View>

      <View style={st.settingsDivider} />

      <SettingsLinkRow label="Open App Settings" value="Permissions" onPress={onOpenAppSettings} />
    </SettingsSection>
  );
}

function SupportSection() {
  return (
    <>
      <SettingsSection label="Support">
        <SettingsLinkRow label="Help & Support" value="Questions, issues, and feedback" onPress={() => openExternalUrl(SUPPORT_URL)} />
      </SettingsSection>
      <SettingsSection label="Our policies">
        <SettingsLinkRow label="Terms of Service" onPress={() => openExternalUrl(TERMS_URL)} />
        <View style={st.settingsDivider} />
        <SettingsLinkRow label="Privacy Policy" onPress={() => openExternalUrl(PRIVACY_URL)} />
      </SettingsSection>
    </>
  );
}

function AccountSection({
  accountActionError,
  loading,
  profile,
  deleteConfirming,
  deletingAccount,
  onStartDeleteAccount,
  onCancelDeleteAccount,
  onConfirmDeleteAccount,
}: MorePanelProps) {
  if (!profile) return null;

  return (
    <SettingsSection label="Account actions">
      {deleteConfirming ? (
        <View style={st.settingsDangerBlock}>
          <Text style={st.settingsRowTitle}>Delete your account?</Text>
          <Text style={st.settingsHelp}>
            This permanently deletes your profile, shopping preferences, receipts and receipt photos, My Freezer inventory, and saved price alert subscriptions. Shared family items remain with the family if other members are still present.
          </Text>
          <Text style={st.settingsHelp}>Deleting your account does not cancel a paid store subscription. Cancel it separately to stop renewals.</Text>
          <SettingsLinkRow label="Manage store subscriptions" onPress={openStoreSubscriptions} disabled={deletingAccount} />
          {accountActionError?.action === "delete" ? (
            <Text accessibilityRole="alert" style={st.shoppingWarningText}>{accountActionError.message}</Text>
          ) : null}
          <View style={st.settingsButtonRow}>
            <Pressable
              accessibilityRole="button"
              onPress={onCancelDeleteAccount}
              style={[st.settingsButton, st.settingsButtonSecondary]}
              disabled={deletingAccount || loading}
            >
              <Text style={st.settingsButtonSecondaryText}>Cancel</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={onConfirmDeleteAccount}
              style={[st.settingsButton, st.settingsButtonDanger]}
              disabled={deletingAccount || loading}
            >
              <Text style={st.settingsButtonPrimaryText}>
                {deletingAccount ? "Deleting…" : "Delete Account"}
              </Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <SettingsLinkRow label="Delete Account" disabled={loading} destructive onPress={onStartDeleteAccount} />
      )}
    </SettingsSection>
  );
}

function openExternalUrl(url: string) {
  void Linking.openURL(url);
}
