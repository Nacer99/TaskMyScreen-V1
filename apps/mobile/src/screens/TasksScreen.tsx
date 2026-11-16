import React, { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Alert, FlatList, Linking, Platform, Pressable, RefreshControl, StatusBar, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { MONTHLY_LIMIT } from "../config";
import { ApiError, isProPlan, type Plan, type Task } from "../lib/api";
import { useNav } from "../lib/navigation";
import {
  cancelTask, getPermission, requestPermission, restoreNotifications, scheduleTask, type PermissionState,
} from "../lib/notifications";
import { useTheme } from "../lib/theme";
import { useTasks, useUpdateTask } from "../lib/queries";
import { Centered, ErrorState, IconButton } from "../components/ui";
import { TaskCard } from "../components/TaskCard";
import { HandleLaterLogo } from "../components/HandleLaterLogo";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export function TasksScreen({ plan, monthlyUsed }: { plan: Plan; monthlyUsed: number }) {
  const { colors, mode, canUseDark, setMode } = useTheme();
  const insets = useSafeAreaInsets();
  const statusBarHeight = Platform.OS === "android" ? (StatusBar.currentHeight ?? 0) : 0;
  const nav = useNav();
  const [tab, setTab] = useState<"pending" | "completed">("pending");
  const { data: tasks, isLoading, isError, error, refetch, isRefetching } = useTasks();
  const update = useUpdateTask();
  const [perm, setPerm] = useState<PermissionState>("undetermined");
  const [busyId, setBusyId] = useState<string | null>(null);
  const isPro = isProPlan(plan);
  const atLimit = !isPro && monthlyUsed >= MONTHLY_LIMIT;

  // Ask once the app is usable (Android 13+ needs the runtime permission), then keep device alarms in sync with the backend.
  useEffect(() => {
    requestPermission().then(setPerm).catch(() => getPermission().then(setPerm));
  }, []);
  useEffect(() => {
    if (tasks && perm === "granted") restoreNotifications(tasks, plan).catch(() => {});
  }, [tasks, plan, perm]);

  const visible = useMemo(
    () => (tasks ?? []).filter((t) => (tab === "pending" ? !t.completed : t.completed)),
    [tasks, tab],
  );
  const pendingCount = (tasks ?? []).filter((t) => !t.completed).length;
  const completedCount = (tasks ?? []).length - pendingCount;

  const toggle = async (t: Task) => {
    setBusyId(t.id);
    try {
      const updated = await update.mutateAsync({ id: t.id, data: { completed: !t.completed } });
      if (updated.completed) await cancelTask(t.id);
      else await scheduleTask(updated, plan);
    } catch (e) {
      Alert.alert("Couldn't update the task", e instanceof ApiError ? e.message : "Please try again.");
    } finally {
      setBusyId(null);
    }
  };

  const addTask = () => (atLimit ? nav.push({ name: "upgrade" }) : nav.push({ name: "task-form" }));

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={{ flexDirection: "row", alignItems: "center", height: 56 + statusBarHeight, paddingTop: statusBarHeight, paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: colors.border }}>
        <Pressable onPress={() => nav.reset({ name: "tasks" })} style={{ flexDirection: "row", alignItems: "center", gap: 8 }} accessibilityLabel="handleLater home">
          <View style={{ backgroundColor: colors.primary + "1A", padding: 6, borderRadius: 8 }}>
            <Ionicons name="checkbox-outline" size={20} color={colors.primary} />
          </View>
          <HandleLaterLogo
            size="small"
            primaryColor={colors.primary}
            textColor={colors.foreground}
          />
        </Pressable>
        {isPro && (
          <View style={{ marginLeft: 8, backgroundColor: colors.primary + "22", paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 }}>
            <Text style={{ color: colors.primary, fontSize: 11, fontWeight: "700" }}>{plan === "lifetime" ? "LIFETIME" : "PRO"}</Text>
          </View>
        )}
        <View style={{ flex: 1 }} />
        {canUseDark ? (
          <IconButton name={mode === "dark" ? "sunny-outline" : "moon-outline"} label={mode === "dark" ? "Switch to Day Mode" : "Switch to Dark Mode"} onPress={() => setMode(mode === "dark" ? "light" : "dark")} />
        ) : (
          <IconButton name="lock-closed-outline" label="Dark Mode is a Pro feature" onPress={() => nav.push({ name: "upgrade" })} />
        )}
        <IconButton name="settings-outline" label="Settings" onPress={() => nav.push({ name: "settings" })} />
      </View>

      {!isPro && (
        <Pressable onPress={() => nav.push({ name: "upgrade" })} style={{ margin: 16, marginBottom: 0, padding: 12, borderRadius: 12, backgroundColor: colors.card, borderWidth: 1, borderColor: atLimit ? colors.destructive : colors.border }}>
          <Text style={{ color: atLimit ? colors.destructive : colors.foreground, fontWeight: "600" }}>
            {monthlyUsed} / {MONTHLY_LIMIT} tasks this month
          </Text>
          <Text style={{ color: colors.mutedFg, fontSize: 12, marginTop: 2 }}>{atLimit ? "Limit reached — upgrade for unlimited tasks" : "Upgrade to Pro for unlimited tasks"}</Text>
        </Pressable>
      )}

      {perm === "denied" && (
        <Pressable onPress={() => Linking.openSettings()} style={{ margin: 16, marginBottom: 0, padding: 12, borderRadius: 12, backgroundColor: colors.secondary }}>
          <Text style={{ color: colors.foreground, fontWeight: "600" }}>Notifications are turned off</Text>
          <Text style={{ color: colors.mutedFg, fontSize: 12, marginTop: 2 }}>Reminders can't alert you. Tap to open Settings.</Text>
        </Pressable>
      )}

      <View style={{ flexDirection: "row", margin: 16, padding: 4, borderRadius: 12, backgroundColor: colors.secondary }}>
        {(["pending", "completed"] as const).map((k) => (
          <Pressable key={k} onPress={() => setTab(k)} accessibilityRole="tab" style={{ flex: 1, paddingVertical: 8, borderRadius: 9, alignItems: "center", backgroundColor: tab === k ? colors.card : "transparent" }}>
            <Text style={{ fontWeight: "600", color: tab === k ? colors.foreground : colors.mutedFg }}>
              {k === "pending" ? `Pending (${pendingCount})` : `Completed (${completedCount})`}
            </Text>
          </Pressable>
        ))}
      </View>

      {isLoading ? (
        <Centered><ActivityIndicator color={colors.primary} /></Centered>
      ) : isError ? (
        <ErrorState message={error instanceof ApiError ? error.message : "Couldn't load your tasks."} onRetry={() => refetch()} />
      ) : (
        <FlatList
          data={visible}
          keyExtractor={(t) => t.id}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 110 + insets.bottom, flexGrow: 1 }}
          refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => { void refetch(); }} tintColor={colors.primary} />}
          renderItem={({ item }) => (
            <TaskCard task={item} busy={busyId === item.id} onOpen={() => nav.push({ name: "task-form", id: item.id })} onToggle={() => toggle(item)} />
          )}
          ListEmptyComponent={
            <Centered>
              <Ionicons name={tab === "pending" ? "sparkles-outline" : "checkmark-done-outline"} size={36} color={colors.mutedFg} />
              <Text style={{ color: colors.mutedFg, textAlign: "center" }}>
                {tab === "pending" ? "No pending tasks. Tap + to capture an idea." : "Nothing completed yet."}
              </Text>
            </Centered>
          }
        />
      )}

      <Pressable onPress={addTask} accessibilityRole="button" accessibilityLabel="New task"
        style={{ position: "absolute", right: 20, bottom: insets.bottom + 28, width: 60, height: 60, borderRadius: 30, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center", elevation: 6 }}>
        <Ionicons name="add" size={30} color={colors.primaryFg} />
      </Pressable>
    </View>
  );
}
