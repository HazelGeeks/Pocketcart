import type { AdminStyles } from "../../screens/adminScreenStyles";
import { Pressable, Text, View } from "react-native";

type AdminStatusPanelsProps = {
  styles: AdminStyles;
};

export function AdminNoticePanel({
  notice,
  styles: st,
  onDismiss,
}: AdminStatusPanelsProps & { notice: string; onDismiss: () => void }) {
  return (
    <View style={st.noticeCard}>
      <Text style={st.noticeText}>{notice}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Dismiss admin message"
        hitSlop={8}
        onPress={onDismiss}
        style={st.noticeDismissButton}
      >
        <Text aria-hidden style={st.noticeDismissText}>
          ×
        </Text>
      </Pressable>
    </View>
  );
}
