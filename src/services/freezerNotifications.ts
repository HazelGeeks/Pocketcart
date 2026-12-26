import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { buildFreezerReminders } from "../utils/freezerReminders";
import { listMyFreezerItems } from "./myFreezer";
import { configurePushNotificationHandler } from "./pushNotifications";

const KIND = "freezer-expiry";
const preferenceKey = (userId: string) => `freezer-reminders:${userId}`;
let activeUserId: string | null | undefined;
let queue: Promise<unknown> = Promise.resolve();
export type FreezerReminderStatus = { enabled: boolean; granted: boolean; canAskAgain: boolean; message: string | null };
export async function getFreezerReminderStatus(userId: string, scheduled?: Notifications.NotificationRequest[]): Promise<FreezerReminderStatus> {
  if (Platform.OS === "web") return { enabled: false, granted: false, canAskAgain: false, message: "Reminders are available in the mobile app." };
  const preference = await AsyncStorage.getItem(preferenceKey(userId));
  // Previous builds scheduled expiry reminders without writing an explicit preference.
  // Keep those schedules, but never treat sale-alert permission as a new opt-in.
  const legacy = preference === null && (scheduled ?? await Notifications.getAllScheduledNotificationsAsync())
    .some(entry => entry.content.data?.kind === KIND && entry.content.data?.userId === userId);
  if (legacy && scheduled) await AsyncStorage.setItem(preferenceKey(userId), "on");
  const enabled = preference === "on" || legacy;
  const permission = await Notifications.getPermissionsAsync();
  const granted = permission.granted || permission.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;
  const blocked = !granted && !permission.canAskAgain;
  return { enabled, granted, canAskAgain: permission.canAskAgain, message: blocked
    ? "Device notifications are blocked. Allow them in Settings to receive expiry reminders."
    : !granted && enabled ? "Expiry reminders are paused. Allow notifications on this device." : null };
}

export function setFreezerReminderUser(userId: string | null, inventoryReady = true) {
  activeUserId = userId;
  return refreshFreezerReminders(userId, inventoryReady);
}

// Serialize reconciliation so a save, resume and logout cannot leave stale schedules.
export function refreshFreezerReminders(userId: string | null, inventoryReady = true): Promise<string | null> {
  const run = async (): Promise<string | null> => {
    if (Platform.OS === "web" || userId !== activeUserId) return null;
    try {
      const scheduled = await Notifications.getAllScheduledNotificationsAsync();
      for (const entry of scheduled) {
        if (userId !== activeUserId) return null;
        if (entry.content.data?.kind === KIND && entry.content.data?.userId !== userId) {
          await Notifications.cancelScheduledNotificationAsync(entry.identifier);
        }
      }
      if (!userId || userId !== activeUserId || !inventoryReady) return null;
      const status = await getFreezerReminderStatus(userId, scheduled);
      const existing = scheduled.filter((entry) => entry.content.data?.kind === KIND && entry.content.data?.userId === userId);
      let plans: ReturnType<typeof buildFreezerReminders> = [];
      if (status.enabled && status.granted) {
        const result = await listMyFreezerItems(userId);
        if (result.error) return result.error; // Preserve schedules during a temporary read failure.
        if (userId !== activeUserId) return null;
        plans = buildFreezerReminders(result.data);
      }
      const otherCount = scheduled.filter((entry) => entry.content.data?.kind !== KIND).length;
      // Leave room for other app notifications within iOS's pending request budget.
      const capacity = Math.max(0, 60 - otherCount);
      const desired = plans.slice(0, capacity);
      for (const entry of existing) {
        if (!desired.some((plan) => entry.content.data?.signature === plan.signature)) {
          await Notifications.cancelScheduledNotificationAsync(entry.identifier);
        }
      }
      configurePushNotificationHandler();
      if (Platform.OS === "android") await Notifications.setNotificationChannelAsync(KIND, {
        name: "Food date reminders", importance: Notifications.AndroidImportance.DEFAULT,
      });
      for (const plan of desired) {
        if (userId !== activeUserId) return null;
        if (existing.some((entry) => entry.content.data?.signature === plan.signature)) continue;
        await Notifications.scheduleNotificationAsync({
          identifier: `freezer:${userId}:${plan.key}`,
          content: { title: plan.title, body: plan.body, sound: "default",
            data: { kind: KIND, userId, signature: plan.signature } },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(plan.at), channelId: KIND },
        });
      }
      return plans.length > capacity ? "Nearest reminder dates scheduled. Open the app regularly to schedule later dates." : status.message;
    } catch { return "Reminders could not be updated. Reopen My Freezer to retry."; }
  };
  const next = queue.then(run, run);
  queue = next;
  return next;
}

export async function setFreezerRemindersEnabled(userId: string, enabled: boolean) {
  if (Platform.OS === "web") return "Reminders are available in the mobile app.";
  if (enabled) {
    if (Platform.OS === "android") await Notifications.setNotificationChannelAsync(KIND, {
      name: "Food date reminders", importance: Notifications.AndroidImportance.DEFAULT,
    });
    const permission = await Notifications.requestPermissionsAsync();
    if (!permission.granted && permission.ios?.status !== Notifications.IosAuthorizationStatus.PROVISIONAL) {
      return "Allow notifications in your device settings to receive food reminders.";
    }
  }
  const write = () => AsyncStorage.setItem(preferenceKey(userId), enabled ? "on" : "off");
  // Serialize explicit choices with one-time adoption of older schedules.
  const persisted = queue.then(write, write);
  queue = persisted;
  await persisted;
  return refreshFreezerReminders(userId);
}
