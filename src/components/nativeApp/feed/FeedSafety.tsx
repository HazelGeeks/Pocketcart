import React from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useQuery, type QueryClient } from "@tanstack/react-query";
import { marketingPalette as C, semanticPalette } from "../../../shared/design/palette";
import { F } from "../../../screens/nativeAppStyles/fonts";
import {
  deleteFeedPost,
  getSafetyDashboard,
  reportReasons,
  reviewFeedItem,
  takeSafetyAction,
  unblockFeedUser,
  type ReportReason,
  type ReviewDecision,
  type SafetyTarget,
} from "../../../services/communityFeed";

function Action({
  label,
  run,
  danger,
  disabled,
}: {
  label: string;
  run: () => void;
  danger?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={run}
      style={({ pressed }) => [s.button, (disabled || pressed) && { opacity: 0.45 }]}
    >
      <Text style={[s.action, danger && { color: semanticPalette.priceIncrease }]}>{label}</Text>
    </Pressable>
  );
}

function Sheet({
  title,
  close,
  children,
  busy,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
  busy: boolean;
}) {
  return (
    <Modal
      visible
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={() => {
        if (!busy) close();
      }}
    >
      <SafeAreaView style={s.page}>
        <View style={s.header}>
          <Text accessibilityRole="header" style={s.title}>
            {title}
          </Text>
          <Action label="Close" run={close} disabled={busy} />
        </View>
        <ScrollView contentContainerStyle={s.content}>{children}</ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

export function SafetyForm({
  target,
  mode,
  close,
  done,
}: {
  target: SafetyTarget;
  mode: "report" | "block";
  close: () => void;
  done: (message: string) => void;
}) {
  const [reason, setReason] = React.useState<ReportReason | null>(null);
  const [block, setBlock] = React.useState(mode === "block");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");
  const reporting = mode === "report";
  async function submit() {
    if (busy || (reporting && !reason)) return;
    setBusy(true);
    try {
      await takeSafetyAction(target, reason, block);
      done(
        reporting
          ? block
            ? "Report sent. User blocked."
            : "Report sent. Content hidden."
          : "User blocked.",
      );
    } catch {
      setError("Could not save this action. Refresh the Feed and try again.");
      setBusy(false);
    }
  }
  return (
    <Sheet title={reporting ? "Report " + target.kind : "Block user?"} close={close} busy={busy}>
      {reporting && (
        <>
          <Text style={s.copy}>
            Choose a reason. We’ll hide this {target.kind} from your Feed and send it to our
            moderators. The author won’t see who reported it.
          </Text>
          <View style={s.card}>
            {(Object.keys(reportReasons) as ReportReason[]).map((key) => (
              <Pressable
                key={key}
                accessibilityRole="radio"
                accessibilityState={{ checked: reason === key }}
                disabled={busy}
                onPress={() => setReason(key)}
                style={s.row}
              >
                <Text style={[s.copy, { flex: 1 }]}>{reportReasons[key]}</Text>
                <Text style={s.action}>{reason === key ? "●" : "○"}</Text>
              </Pressable>
            ))}
          </View>
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: block }}
            disabled={busy}
            onPress={() => setBlock(!block)}
            style={s.row}
          >
            <Text style={s.action}>{block ? "☑" : "☐"} Also block this user</Text>
          </Pressable>
        </>
      )}
      {block && (
        <Text style={s.copy}>
          You won’t see each other’s posts or comments while signed in. Public posts can still be
          viewed when signed out. You can undo this in Feed safety.
        </Text>
      )}
      {!!error && (
        <Text accessibilityRole="alert" style={s.error}>
          {error}
        </Text>
      )}
      <Action
        label={busy ? "Saving…" : reporting ? "Send report" : "Block user"}
        run={() => void submit()}
        disabled={busy || (reporting && !reason)}
        danger={!reporting}
      />
    </Sheet>
  );
}

export function SafetyCenter({
  close,
  userId,
  client,
  refresh,
}: {
  close: () => void;
  userId: string;
  client: QueryClient;
  refresh: () => void;
}) {
  const q = useQuery(
    { queryKey: ["feed-safety", userId], queryFn: getSafetyDashboard, gcTime: 0 },
    client,
  );
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");
  const [loaded, setLoaded] = React.useState<Record<string, string>>({});
  const [failedPhotos, setFailedPhotos] = React.useState<string[]>([]);
  async function save(task: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await task();
      refresh();
      await q.refetch();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  function confirm(label: string, message: string, task: () => Promise<void>) {
    Alert.alert(label + "?", message, [
      { text: "Cancel", style: "cancel" },
      { text: label, style: "destructive", onPress: () => void save(task) },
    ]);
  }
  function review(item: SafetyTarget, decision: ReviewDecision) {
    const task = () => reviewFeedItem(item, decision);
    if (decision === "approve")
      confirm(
        "Approve",
        "This content will be public. All open reports on it will be closed.",
        task,
      );
    else if (decision === "remove")
      confirm("Remove", "Hide this content from everyone and close its reports.", task);
    else
      confirm(
        "Suspend author",
        "Hide all of this author’s Feed content and prevent further posts, comments and likes.",
        task,
      );
  }
  return (
    <Sheet title="Feed safety" close={close} busy={busy}>
      <Text style={s.copy}>
        Share grocery finds respectfully. No harassment, hate, explicit images, scams, links or
        personal contact details. Use the options on a post or comment to report it or block the
        author.
      </Text>
      <View style={s.actions}>
        <Action
          label="Contact support"
          run={() =>
            void Linking.openURL("https://pocketcart.app/support").catch(() =>
              setError("Visit pocketcart.app/support for help."),
            )
          }
        />
        <Action
          label="Refresh"
          disabled={busy || q.isFetching}
          run={() => {
            setFailedPhotos([]);
            void q.refetch();
          }}
        />
      </View>
      {(busy || q.isPending) && <ActivityIndicator />}
      {(error || q.isError) && (
        <Text accessibilityRole="alert" style={s.error}>
          {error || "Could not load safety settings. Please refresh."}
        </Text>
      )}
      {q.data && (
        <>
          <Text style={s.section}>Blocked users</Text>
          {!q.data.blocks.length && <Text style={s.muted}>You haven’t blocked anyone.</Text>}
          {q.data.blocks.map((row) => (
            <View key={row.id} style={[s.card, s.row]}>
              <View style={{ flex: 1 }}>
                <Text style={s.copy}>{row.label}</Text>
                <Text style={s.muted}>{new Date(row.created).toLocaleString()}</Text>
              </View>
              <Action
                label="Unblock"
                disabled={busy}
                run={() =>
                  confirm("Unblock", "You’ll see each other’s posts and comments again.", () =>
                    unblockFeedUser(row.id),
                  )
                }
              />
            </View>
          ))}
          {!!q.data.pending.length && <Text style={s.section}>Your photos awaiting review</Text>}
          {q.data.pending.map((row) => (
            <View key={row.id} style={s.card}>
              <Text style={s.copy}>{row.caption || "Photo post"}</Text>
              <Text style={s.muted}>{new Date(row.created).toLocaleString()}</Text>
              <Action
                label="Delete post"
                danger
                disabled={busy}
                run={() =>
                  confirm("Delete post", "This also removes your photo.", () =>
                    deleteFeedPost(row.id),
                  )
                }
              />
            </View>
          ))}
          {q.data.queue && (
            <>
              <Text style={s.section}>Moderator queue</Text>
              {!q.data.queue.length && (
                <Text style={s.muted}>No open reports or photos to review.</Text>
              )}
              {q.data.queue.map((item) => {
                const unavailable = !!item.photo && (!item.url || failedPhotos.includes(item.id));
                return (
                  <View key={item.kind + item.id} style={s.card}>
                    <Text style={s.section}>
                      {item.reasons.length ? "Reported " + item.kind : "Photo awaiting review"}
                    </Text>
                    <Text style={s.muted}>{new Date(item.submitted).toLocaleString()}</Text>
                    {!!item.reasons.length && (
                      <Text style={s.error}>
                        {item.reasons.map((r) => reportReasons[r]).join(" · ")}
                      </Text>
                    )}
                    {!!item.body && <Text style={s.copy}>{item.body}</Text>}
                    {item.url && !unavailable && (
                      <Image
                        source={{ uri: item.url }}
                        style={s.image}
                        resizeMode="contain"
                        accessibilityLabel="Photo awaiting moderation"
                        onLoad={() => setLoaded((prev) => ({ ...prev, [item.id]: item.url! }))}
                        onError={() => setFailedPhotos((prev) => [...prev, item.id])}
                      />
                    )}
                    {unavailable && (
                      <Text style={s.error}>Photo unavailable. Refresh before approving.</Text>
                    )}
                    <View style={s.actions}>
                      <Action
                        label="Approve"
                        disabled={
                          busy || unavailable || (!!item.photo && loaded[item.id] !== item.url)
                        }
                        run={() => review(item, "approve")}
                      />
                      <Action
                        label="Remove"
                        danger
                        disabled={busy}
                        run={() => review(item, "remove")}
                      />
                      <Action
                        label="Suspend author"
                        danger
                        disabled={busy}
                        run={() => review(item, "suspend")}
                      />
                    </View>
                  </View>
                );
              })}
            </>
          )}
        </>
      )}
    </Sheet>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.bg },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    borderBottomColor: C.line,
    borderBottomWidth: 1,
  },
  title: { fontFamily: F.extraBold, fontSize: 21, color: C.text },
  content: { padding: 20, gap: 14 },
  card: {
    backgroundColor: C.white,
    padding: 14,
    borderRadius: 16,
    gap: 6,
    borderColor: C.line,
    borderWidth: 1,
  },
  section: { fontFamily: F.extraBold, color: C.text, fontSize: 17 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    minHeight: 48,
  },
  actions: { flexDirection: "row", flexWrap: "wrap", columnGap: 18 },
  action: { fontFamily: F.bold, color: C.primaryDeep, fontSize: 16 },
  button: { minHeight: 46, justifyContent: "center", alignItems: "center" },
  copy: { fontFamily: F.regular, fontSize: 16, lineHeight: 23, color: C.text },
  muted: { fontFamily: F.regular, fontSize: 14, color: C.textMuted },
  error: { color: semanticPalette.priceIncrease, fontFamily: F.semibold },
  image: { width: "100%", height: 225, backgroundColor: C.primaryGhost, borderRadius: 10 },
});
