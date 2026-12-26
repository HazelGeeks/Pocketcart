import React from "react";
import { AppState, Linking, Pressable, Switch, Text, View } from "react-native";
import {
  type FreezerReminderStatus,
  getFreezerReminderStatus,
  setFreezerRemindersEnabled,
} from "../../services/freezerNotifications";
import { st } from "../../screens/nativeAppStyles";

export function FreezerReminderSettings({ userId }: { userId: string }) {
  const [status, setStatus] = React.useState<FreezerReminderStatus | null>(null);
  const [message, setMessage] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const request = React.useRef(0);
  const saving = React.useRef(false);
  const read = React.useCallback(async (warning: string | null = null) => {
    const id = ++request.current;
    try {
      const next = await getFreezerReminderStatus(userId);
      if (id !== request.current) return;
      setStatus(next);
      setMessage(next.message ?? warning);
    } catch {
      if (id !== request.current) return;
      setStatus(null);
      setMessage("Could not check expiry reminders.");
    }
  }, [userId]);
  React.useEffect(() => {
    void read();
    const resume = AppState.addEventListener("change", state => {
      if (state === "active" && !saving.current) void read();
    });
    return () => { request.current++; resume.remove(); };
  }, [read]);
  const change = async (enabled: boolean) => {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    try {
      const warning = await setFreezerRemindersEnabled(userId, enabled);
      await read(warning);
    } catch {
      await read("Could not update expiry reminders. Please try again.");
    } finally {
      saving.current = false;
      setBusy(false);
    }
  };
  return (
    <View>
      <View style={st.freezerIntroRow}>
        <View style={st.freezerIntroCopy}>
          <Text style={st.settingsRowTitle}>Expiry reminders</Text>
          <Text style={st.freezerHelp}>On this device, separate from price alerts.</Text>
        </View>
        <Switch accessibilityLabel="Expiry reminders" disabled={busy || !status}
          value={status?.enabled ?? false} onValueChange={enabled => void change(enabled)} />
      </View>
      {message ? <Text accessibilityRole="alert" style={st.freezerMessageText}>{message}</Text> : null}
      {!status && message ? (
        <Pressable accessibilityRole="button" onPress={() => void read()} style={st.freezerTextButton}>
          <Text style={st.freezerTextButtonLabel}>Retry</Text>
        </Pressable>
      ) : status && !status.granted && (status.enabled || message) ? (
        <Pressable accessibilityRole="button" disabled={busy} style={st.freezerTextButton}
          onPress={() => {
            if (status.canAskAgain) void change(true);
            else void Linking.openSettings().catch(() => setMessage("Open your device settings to allow notifications for PocketCart."));
          }}>
          <Text style={st.freezerTextButtonLabel}>{status.canAskAgain ? "Allow notifications" : "Open device settings"}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
