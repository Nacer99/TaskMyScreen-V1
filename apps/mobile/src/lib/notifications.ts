import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import type { Plan, Task } from "./api";
import { isProPlan } from "./api";

const CHANNEL = "reminders";
const CAT_FREE = "task_free";
const CAT_PRO = "task_pro";
export const ACTION_SEE_TASK = "SEE_TASK";
export const ACTION_RESCHEDULE = "RESCHEDULE";
const idFor = (taskId: string) => `task-${taskId}`;

/**
 * Same rules as the PWA engine: FREE gets "See Task" only; PRO gets
 * "See Task" + "Reschedule". Never "Mark Done" — completion happens in the app.
 */
export async function setupNotifications() {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: "Task reminders",
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
    });
  }
  const see = { identifier: ACTION_SEE_TASK, buttonTitle: "See Task", options: { opensAppToForeground: true } };
  const resched = { identifier: ACTION_RESCHEDULE, buttonTitle: "Reschedule", options: { opensAppToForeground: true } };
  await Notifications.setNotificationCategoryAsync(CAT_FREE, [see]);
  await Notifications.setNotificationCategoryAsync(CAT_PRO, [see, resched]);
}

export type PermissionState = "granted" | "denied" | "undetermined";

export async function getPermission(): Promise<PermissionState> {
  const p = await Notifications.getPermissionsAsync();
  return p.granted ? "granted" : p.canAskAgain ? "undetermined" : "denied";
}

export async function requestPermission(): Promise<PermissionState> {
  const p = await Notifications.requestPermissionsAsync();
  return p.granted ? "granted" : p.canAskAgain ? "undetermined" : "denied";
}

export async function cancelTask(taskId: string) {
  await Notifications.cancelScheduledNotificationAsync(idFor(taskId)).catch(() => {});
}

/** Idempotent: re-scheduling the same task replaces its pending notification. */
export async function scheduleTask(task: Task, plan: Plan) {
  await cancelTask(task.id);
  const due = new Date(task.dueAt);
  if (task.completed || Number.isNaN(due.getTime()) || due.getTime() <= Date.now()) return;
  await Notifications.scheduleNotificationAsync({
    identifier: idFor(task.id),
    content: {
      title: task.title,
      body: task.description?.trim() || "Your task is due now.",
      data: { taskId: task.id, plan, dueAt: task.dueAt },
      categoryIdentifier: isProPlan(plan) ? CAT_PRO : CAT_FREE,
      sound: "default",
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: due,
      channelId: CHANNEL,
      // Exact delivery when Android grants SCHEDULE_EXACT_ALARM; the library
      // falls back to best-effort when the permission is missing.
      delivery: "alarmClock",
    },
  });
}

/**
 * Reconcile device alarms with the backend (the source of truth): schedule
 * missing/changed pending tasks, drop alarms for tasks that were completed,
 * deleted or rescheduled elsewhere (e.g. from the PWA).
 */
export async function restoreNotifications(tasks: Task[], plan: Plan) {
  if ((await getPermission()) !== "granted") return;
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  const byId = new Map(scheduled.map((n) => [n.identifier, n]));
  const wanted = new Set<string>();
  for (const t of tasks) {
    if (t.completed || Date.parse(t.dueAt) <= Date.now()) continue;
    const id = idFor(t.id);
    wanted.add(id);
    const existing = byId.get(id);
    const sameDue = (existing?.content.data as { dueAt?: string } | undefined)?.dueAt === t.dueAt;
    const samePlan = (existing?.content.data as { plan?: Plan } | undefined)?.plan === plan;
    if (!existing || !sameDue || !samePlan) await scheduleTask(t, plan);
  }
  for (const n of scheduled) {
    if (n.identifier.startsWith("task-") && !wanted.has(n.identifier)) {
      await Notifications.cancelScheduledNotificationAsync(n.identifier).catch(() => {});
    }
  }
}

export interface TaskNotificationTarget { taskId: string; reschedule: boolean }

export function parseResponse(r: Notifications.NotificationResponse | null): TaskNotificationTarget | null {
  if (!r) return null;
  const data = r.notification.request.content.data as { taskId?: unknown; plan?: Plan } | undefined;
  if (typeof data?.taskId !== "string") return null;
  // Reschedule is Pro-only; the form is additionally read-only for FREE and the API rejects FREE edits.
  const reschedule = r.actionIdentifier === ACTION_RESCHEDULE && !!data.plan && isProPlan(data.plan);
  return { taskId: data.taskId, reschedule };
}

/** Called on sign-out so another account on this device never receives the previous user's reminders. */
export async function cancelAllReminders() {
  await Notifications.cancelAllScheduledNotificationsAsync().catch(() => {});
}
