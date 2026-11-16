import React from "react";
import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { Task } from "../lib/api";
import { useTheme } from "../lib/theme";
import { AuthImage } from "./AuthImage";

const fmt = (iso: string) =>
  new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

export type DueStatus = "overdue" | "soon" | "scheduled";
/** Overdue only when the due moment is actually in the past; "soon" = within the next hour. */
export function dueStatus(dueAt: string, completed: boolean, now = Date.now()): DueStatus {
  if (completed) return "scheduled";
  const diff = Date.parse(dueAt) - now;
  if (diff < 0) return "overdue";
  return diff < 60 * 60 * 1000 ? "soon" : "scheduled";
}

export function TaskCard({
  task, onOpen, onToggle, busy,
}: { task: Task; onOpen: () => void; onToggle: () => void; busy?: boolean }) {
  const { colors } = useTheme();
  const status = dueStatus(task.dueAt, task.completed);
  const accent = status === "overdue" ? colors.destructive : status === "soon" ? colors.warning : colors.primary;
  const label = !task.completed && status === "overdue" ? `Overdue · ${fmt(task.dueAt)}` : fmt(task.dueAt);

  return (
    <Pressable
      onPress={onOpen}
      accessibilityLabel={`Open task ${task.title}`}
      style={{
        flexDirection: "row", gap: 12, padding: 16, borderRadius: 14, borderWidth: 1, marginBottom: 12,
        backgroundColor: colors.card, opacity: task.completed ? 0.6 : 1,
        borderColor: task.completed ? colors.border : status === "overdue" ? colors.destructive : colors.border,
      }}
    >
      <Pressable
        onPress={onToggle}
        disabled={busy}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel={task.completed ? "Mark as incomplete" : "Mark as complete"}
        style={{
          width: 26, height: 26, borderRadius: 13, borderWidth: 2, marginTop: 2, alignItems: "center", justifyContent: "center",
          borderColor: task.completed ? colors.primary : colors.mutedFg, backgroundColor: task.completed ? colors.primary : "transparent",
        }}
      >
        {task.completed && <Ionicons name="checkmark" size={16} color={colors.primaryFg} />}
      </Pressable>
      <View style={{ flex: 1 }}>
        <Text numberOfLines={1} style={{ fontSize: 16, fontWeight: "600", color: task.completed ? colors.mutedFg : colors.foreground, textDecorationLine: task.completed ? "line-through" : "none" }}>
          {task.title}
        </Text>
        {!!task.description && (
          <Text numberOfLines={2} style={{ marginTop: 2, fontSize: 14, color: colors.mutedFg }}>{task.description}</Text>
        )}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 8 }}>
          <Ionicons name={status === "overdue" && !task.completed ? "alert-circle-outline" : "time-outline"} size={14} color={task.completed ? colors.mutedFg : accent} />
          <Text style={{ fontSize: 12, fontWeight: "500", color: task.completed ? colors.mutedFg : accent }}>
            {task.completed ? "Completed" : label}
          </Text>
        </View>
      </View>
      {!!task.imageUrl && <AuthImage imageUrl={task.imageUrl} style={{ width: 56, height: 56, borderRadius: 10 }} />}
    </Pressable>
  );
}
