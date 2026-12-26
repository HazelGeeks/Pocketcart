import { ActivityIndicator, Alert, Linking, Platform, Pressable, Text, View } from "react-native";
import type useBilling from "../../hooks/useBilling";
import { st } from "../../screens/nativeAppStyles";
import { marketingPalette as C } from "../../shared/design/palette";

type Props = { billing: ReturnType<typeof useBilling>; signedIn: boolean; onSignIn: () => void };

export function openStoreSubscriptions() {
  const url = Platform.OS === "ios" ? "https://apps.apple.com/account/subscriptions"
    : "https://play.google.com/store/account/subscriptions";
  void Linking.openURL(url).catch(() => Alert.alert("Could not open subscriptions",
    Platform.OS === "ios" ? "Open Settings, tap your name, then Subscriptions."
      : "Open Google Play, then Payments & subscriptions."));
}
export function SubscriptionPanel({ billing, signedIn, onSignIn }: Props) {
  const disabled = billing.busy || billing.loading;
  return <View style={st.shoppingPage}>
    <View style={st.shoppingRecommendationCard}>
      <Text style={st.shoppingBodyText}>Product alerts are free for everyone. No subscription is required.</Text>
      <Text style={st.shoppingFootnote}>My Freezer and expiry reminders are included, with unlimited food storage.</Text>
      <Text accessibilityLiveRegion="polite" style={st.shoppingBodyText}>{billing.statusLabel}</Text>
      {billing.expirationDate ? <Text style={st.shoppingFootnote}>{billing.willRenew ? "Renews" : "Access until"} {new Date(billing.expirationDate).toLocaleDateString()}</Text> : null}
    </View>
    {billing.loading ? <ActivityIndicator accessibilityLabel="Loading subscription" color={C.primaryDeep} /> : null}
    {billing.message ? <Text accessibilityRole="alert" style={st.shoppingWarningText}>{billing.message}</Text> : null}
    {!signedIn ? <Pressable accessibilityRole="button" onPress={onSignIn} style={st.shoppingEmptyAction}>
      <Text style={st.shoppingEmptyActionText}>Sign in</Text>
    </Pressable> : null}
    {signedIn ? <>
      {billing.configured ? <Pressable accessibilityRole="button" disabled={disabled} onPress={() => void billing.restore()} style={[st.shoppingCompareToggle, disabled && { opacity: 0.4 }]}>
        <Text style={st.shoppingRefreshText}>Restore purchases</Text>
      </Pressable> : <Text style={st.shoppingFootnote}>Restoring purchases in the app is unavailable. You can check your subscriptions in the store.</Text>}
      <Pressable accessibilityRole="button" disabled={disabled}
        onPress={() => billing.configured && !billing.message ? void billing.manage() : openStoreSubscriptions()}
        style={[st.shoppingCompareToggle, disabled && { opacity: 0.4 }]}>
        <Text style={st.shoppingRefreshText}>Manage subscription</Text>
      </Pressable>
      <Pressable accessibilityRole="button" disabled={disabled} onPress={() => void billing.refresh()} style={st.shoppingCompareToggle}>
        <Text style={st.shoppingRefreshText}>Refresh status</Text>
      </Pressable>
    </> : null}
    <View style={{ flexDirection: "row", gap: 20 }}>
      {([['Terms', 'terms'], ['Privacy', 'privacy']] as const).map(([label, path]) => <Pressable key={path} accessibilityRole="link"
        onPress={() => void Linking.openURL(`https://pocketcart.app/${path}`)} style={st.shoppingAddButton}>
        <Text style={st.shoppingFootnote}>{label}</Text>
      </Pressable>)}
    </View>
  </View>;
}
