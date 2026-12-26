import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import { hasSupabaseEnv, supabase, supabaseAnonKey, supabaseUrl } from "./supabaseClient";
import type { SaleAlert } from "./saleAlerts";

export type PushRegistrationResult = {
  granted: boolean;
  permissionDenied?: true;
  registered: boolean;
  token: string | null;
  message: string | null;
};

export type PushDeliverySummary = {
  attempted: number;
  sent: number;
  failed: number;
  alerts: number;
  receiptsQueued: number;
  skipped: number;
  error: string | null;
};

const EAS_PROJECT_ID =
  process.env.EXPO_PUBLIC_EAS_PROJECT_ID?.trim() ||
  "b2c314b8-b5ac-443c-b848-819da5ef3d32";

let notificationHandlerConfigured = false;
let deviceToken: string | null = null;

function hasNotificationPermission(
  permission: Notifications.NotificationPermissionsStatus,
): boolean {
  const permissionState = permission as unknown as {
    granted?: boolean;
    status?: string;
  };
  return (
    permissionState.granted === true ||
    permissionState.status === Notifications.PermissionStatus.GRANTED
  );
}

export async function hasDevicePushPermission(): Promise<boolean> {
  return Platform.OS !== "web" && hasNotificationPermission(await Notifications.getPermissionsAsync());
}

export function configurePushNotificationHandler(): void {
  if (notificationHandlerConfigured || Platform.OS === "web") return;
  notificationHandlerConfigured = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: false,
      shouldSetBadge: true,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

async function currentUserId(): Promise<{ userId: string | null; error: string | null }> {
  if (!hasSupabaseEnv || !supabase) {
    return {
      userId: null,
      error: "Supabase is not configured. Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY.",
    };
  }

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error) return { userId: null, error: error.message };
  if (!user) return { userId: null, error: "Sign in to link push alerts to this device." };
  return { userId: user.id, error: null };
}

export async function registerPushTokenForCurrentUser(
  requestPermission = true,
  expectedUserId?: string,
  verifyExisting = false,
): Promise<PushRegistrationResult> {
  if (Platform.OS === "web") {
    return {
      granted: false,
      registered: false,
      token: null,
      message: "Native push notifications are available in the iOS/Android app.",
    };
  }

  const { userId, error: userError } = await currentUserId();
  if (!userId || (expectedUserId && userId !== expectedUserId)) {
    return { granted: false, registered: false, token: null, message: userError ?? "Sign in to link push alerts to this device." };
  }
  configurePushNotificationHandler();

  const existingPermission = await Notifications.getPermissionsAsync();
  const finalPermission = !requestPermission || hasNotificationPermission(existingPermission)
    ? existingPermission
    : await Notifications.requestPermissionsAsync();

  if (!hasNotificationPermission(finalPermission)) {
    return {
      granted: false,
      permissionDenied: true,
      registered: false,
      token: null,
      message: "Notification permission denied. You can enable it later in system settings.",
    };
  }

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("sale-alerts", {
      name: "Sale alerts",
      importance: Notifications.AndroidImportance.DEFAULT,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: "#61e392",
    });
  }

  let token = "";
  try {
    token = (await Notifications.getExpoPushTokenAsync({ projectId: EAS_PROJECT_ID })).data;
    deviceToken = token;
  } catch (error) {
    return {
      granted: true,
      registered: false,
      token: null,
      message: error instanceof Error ? error.message : "Unable to create Expo push token.",
    };
  }

  if (!supabase) {
    return { granted: true, registered: false, token, message: "Push registration requires a configured account service." };
  }
  // Older installs stored the opt-in without an account. Never transfer it to
  // a new account just because the phone already has notification permission.
  if (verifyExisting) {
    const { data, error } = await supabase.from("user_push_tokens").select("enabled")
      .eq("user_id", userId).eq("token", token).maybeSingle();
    if (!data?.enabled || error) {
      return { granted: true, registered: false, token,
        message: error ? "Could not check price notifications." : "Turn on price notifications in Account." };
    }
  }
  const { error } = await supabase
    .from("user_push_tokens")
    .upsert(
      {
        user_id: userId,
        token,
        platform: Platform.OS,
        enabled: true,
        last_seen_at: new Date().toISOString(),
        last_error: null,
      },
      { onConflict: "user_id,token" },
    );

  if (error) {
    return {
      granted: true,
      registered: false,
      token,
      message: error.message.includes("user_push_tokens")
        ? "Push token table is missing. Run the user_push_tokens migration in Supabase."
        : error.message,
    };
  }

  return {
    granted: true,
    registered: true,
    token,
    message: "Push sale alerts are enabled for this device.",
  };
}

export async function disableDevicePushToken(expectedUserId: string): Promise<string | null> {
  const { userId, error: userError } = await currentUserId();
  if (!userId || userId !== expectedUserId || !supabase) {
    return userError ?? "Sign in to update push alerts.";
  }

  const token = deviceToken ?? (await Notifications.getExpoPushTokenAsync({ projectId: EAS_PROJECT_ID })).data;
  deviceToken = token;
  const { error } = await supabase
    .from("user_push_tokens")
    .update({ enabled: false, last_seen_at: new Date().toISOString() })
    .eq("user_id", userId)
    .eq("token", token);
  return error?.message ?? null;
}

function deliverySummary(
  payload: Partial<PushDeliverySummary>,
  error: string | null = null,
): PushDeliverySummary {
  return {
    attempted: payload.attempted ?? 0,
    sent: payload.sent ?? 0,
    failed: payload.failed ?? 0,
    alerts: payload.alerts ?? 0,
    receiptsQueued: payload.receiptsQueued ?? 0,
    skipped: payload.skipped ?? 0,
    error,
  };
}

export async function sendSaleAlertPushNotifications(
  alerts: SaleAlert[],
  expectedUserId: string,
): Promise<PushDeliverySummary> {
  if (!hasSupabaseEnv || !supabase) {
    return deliverySummary({}, "Supabase is not configured.");
  }
  if (alerts.length === 0) return deliverySummary({});
  const alertIds = alerts.map((alert) => alert.id).filter(Boolean);
  if (alertIds.length === 0) return deliverySummary({});

  const session = (await supabase.auth.getSession()).data.session;
  if (!session?.access_token || session.user.id !== expectedUserId) {
    return deliverySummary({}, "Sign in to send push alerts.");
  }

  const endpoint = `${supabaseUrl.replace(/\/$/, "")}/functions/v1/send-sale-alert-push`;
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: supabaseAnonKey,
      Authorization: `Bearer ${session.access_token}`,
    },
    body: JSON.stringify({ alertIds }),
  });

  const payload = (await response.json().catch(() => ({}))) as
    Partial<PushDeliverySummary> & { error?: string };
  if (!response.ok) {
    return deliverySummary(
      payload,
      payload.error ?? `Push alert request failed with ${response.status}.`,
    );
  }

  return deliverySummary(payload);
}
