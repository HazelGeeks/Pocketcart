import { Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { st } from "../../screens/nativeAppStyles";

type NativeAppOnboardingProps = {
  visible: boolean;
  step: "location" | "alerts";
  locationPostalCode: string;
  locationBlocked?: boolean;
  signedIn: boolean;
  requesting?: boolean;
  message?: string | null;
  onChangePostalCode: (value: string) => void;
  onShareLocation: () => void;
  onSetPostalLocation: () => void;
  onSkipLocation: () => void;
  onSignIn: () => void;
  onFinish: (enabled: boolean) => void;
};

export function NativeAppOnboarding({
  visible, step, locationPostalCode, locationBlocked, signedIn, requesting = false, message, onChangePostalCode,
  onShareLocation, onSetPostalLocation, onSkipLocation, onSignIn, onFinish,
}: NativeAppOnboardingProps) {
  if (!visible) return null;
  const location = step === "location";
  const submitPostal = () => {
    Keyboard.dismiss();
    if (!requesting) onSetPostalLocation();
  };
  return (
    <KeyboardAvoidingView accessibilityViewIsModal style={st.onboardingBackdrop}
      behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" style={{ width: "100%" }}
        contentContainerStyle={{ flexGrow: 1, justifyContent: "center", alignItems: "center", padding: 16 }}>
        <View style={st.onboardingCard}>
          <Text style={st.sectionSub}>{location ? "Step 1 / 2 · Location" : "Step 2 / 2 · Price alerts"}</Text>
          <Text style={st.onboardingTitle}>{location ? "Find deals near you" : "Get price alerts"}</Text>
          <Text style={st.onboardingMeta}>
            {location
              ? "Enter your postal code or allow location access to find nearby stores."
              : signedIn
                ? "Get notified when watched products go on sale. Enabling alerts may ask for notification permission."
                : "Sign in to link alerts to your account. You can choose whether to allow notifications after signing in."}
          </Text>
          {location ? (
            <TextInput accessibilityLabel="Postal code" value={locationPostalCode} editable={!requesting}
              onChangeText={onChangePostalCode} placeholder="Postal code" placeholderTextColor={st.onboardingMeta.color}
              autoCapitalize="characters" autoCorrect={false} returnKeyType="done" onSubmitEditing={submitPostal} style={st.formInput} />
          ) : null}
          {message ? <Text accessibilityRole="alert" style={st.shoppingWarningText}>{message}</Text> : null}
          <View style={st.onboardingActions}>
            <Pressable accessibilityRole="button" disabled={requesting}
              onPress={location ? submitPostal : signedIn ? () => onFinish(true) : onSignIn}
              style={[st.authBtn, st.authBtnPrimary, st.onboardingBtn]}>
              <Text style={st.authBtnPrimaryText}>
                {location ? "Use my postal code" : requesting ? "Enabling…" : signedIn ? "Enable price alerts" : "Sign in to set up alerts"}
              </Text>
            </Pressable>
            {location ? (
              <Pressable accessibilityRole="button" disabled={requesting}
                onPress={() => { Keyboard.dismiss(); onShareLocation(); }}
                style={[st.authBtn, st.authBtnSecondary, st.onboardingBtn]}>
                <Text style={st.authBtnSecondaryText}>
                  {locationBlocked ? "Open Settings" : requesting ? "Locating…" : "Use my current location"}
                </Text>
              </Pressable>
            ) : null}
          </View>
          <Pressable accessibilityRole="button" disabled={requesting}
            onPress={() => { Keyboard.dismiss(); if (location) onSkipLocation(); else onFinish(false); }} style={st.onboardingSkip}>
            <Text style={st.onboardingSkipText}>Skip for now</Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
