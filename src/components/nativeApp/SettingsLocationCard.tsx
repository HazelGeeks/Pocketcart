import React from "react";
import { AppSheet } from "./AppSheet";
import { Pressable, Text, TextInput, View } from "react-native";
import { marketingPalette as C } from "../../shared/design/palette";
import { st } from "../../screens/nativeAppStyles";
import { AppIcon } from "../icons/AppIcon";

type Props = {
  message: string | null;
  locationLabel: string;
  locationBlocked: boolean;
  hasSavedLocation: boolean;
  onClearLocation: () => void;
  settingsPostalCode: string;
  loading: boolean;
  onChangeSettingsPostalCode: (value: string) => void;
  onShareLocation: () => void;
  onSetPostalLocation: () => void;
};

export function SettingsLocationCard({
  message,
  locationLabel,
  locationBlocked,
  hasSavedLocation,
  onClearLocation,
  settingsPostalCode,
  loading,
  onChangeSettingsPostalCode,
  onShareLocation,
  onSetPostalLocation,
}: Props) {
  const [attempted, setAttempted] = React.useState(false);
  const [editing, setEditing] = React.useState(false);

  return (
    <View style={st.settingsLocationBlock}>
      <View style={st.settingsLocationTopRow}>
        <View style={st.settingsLocationIdentity}>
          <View style={st.settingsRowCopy}>
            <Text style={st.settingsRowTitle}>Shopping area</Text>
            <Text style={st.settingsLocationStatus}>{locationLabel}</Text>
          </View>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={editing ? "Close location editor" : "Change shopping area"}
          accessibilityState={{ expanded: editing }}
          onPress={() => { setAttempted(false); setEditing((current) => !current); }}
          style={({ pressed }) => [
            st.settingsLocationAction,
            pressed && st.settingsRowPressed,
            loading && { opacity: 0.5 },
          ]}
          disabled={loading}
        >
          <Text style={st.settingsLocationActionText}>{editing ? "Done" : "Change"}</Text>
        </Pressable>
      </View>

      <AppSheet title="Shopping area" visible={editing} busy={loading} onClose={() => setEditing(false)}>
        <View style={st.settingsLocationEditor}>
          <Text style={st.settingsLocationStatus}>{locationLabel}</Text>
          {attempted && message ? <Text accessibilityRole="alert" style={st.shoppingWarningText}>{message}</Text> : null}
          <Pressable
            accessibilityRole="button"
            onPress={() => { setAttempted(true); onShareLocation(); }}
            style={({ pressed }) => [
              st.settingsCurrentLocationButton,
              pressed && st.settingsRowPressed,
              loading && { opacity: 0.5 },
            ]}
            disabled={loading}
          >
            <AppIcon name="location" color={C.primaryDeep} size={18} strokeWidth={2} />
            {locationBlocked ? <Text style={st.settingsCurrentLocationButtonText}>Open Settings</Text>
              : hasSavedLocation ? <Text style={st.settingsCurrentLocationButtonText}>Refresh current location</Text>
                : <Text style={st.settingsCurrentLocationButtonText}>Use my current location</Text>}
          </Pressable>

          <View style={st.settingsPostalRow}>
            <TextInput
              accessibilityLabel="Postal code"
              value={settingsPostalCode}
              editable={!loading}
              onChangeText={value => { setAttempted(false); onChangeSettingsPostalCode(value); }}
              placeholder="Enter postal code"
              placeholderTextColor={C.textMuted}
              autoCapitalize="characters"
              autoCorrect={false}
              style={[st.settingsInput, st.settingsPostalInput]}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Update postal code"
              onPress={() => { setAttempted(true); onSetPostalLocation(); }}
              style={({ pressed }) => [
                st.settingsPostalButton,
                pressed && st.settingsPostalButtonPressed,
                loading && { opacity: 0.5 },
              ]}
              disabled={loading}
            >
              <Text style={st.settingsButtonPrimaryText}>Update</Text>
            </Pressable>
          </View>
          {hasSavedLocation ? (
            <Pressable accessibilityRole="button" disabled={loading} style={st.settingsCurrentLocationButton}
              onPress={() => { setAttempted(true); onClearLocation(); }}>
              <Text style={st.settingsCurrentLocationButtonText}>Remove saved shopping area</Text>
            </Pressable>
          ) : null}
        </View>
      </AppSheet>
    </View>
  );
}
