import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import * as Notifications from "expo-notifications";
import { useClerk } from "@clerk/expo";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { API_BASE } from "./config";
import { ApiError, isProPlan } from "./lib/api";
import { NavigationProvider, useNav } from "./lib/navigation";
import { parseResponse, setupNotifications } from "./lib/notifications";
import { useProfile } from "./lib/queries";
import { ThemeProvider, useTheme } from "./lib/theme";
import { Button, Centered, ErrorState } from "./components/ui";
import { SettingsScreen } from "./screens/SettingsScreen";
import { TaskFormScreen } from "./screens/TaskFormScreen";
import { TasksScreen } from "./screens/TasksScreen";
import { UpgradeScreen } from "./screens/UpgradeScreen";
import type { Plan, UserProfile } from "./lib/api";

interface MainAppProps {
  sharedImageUri?: string | null;
  onSharedImageConsumed?: () => void;
}

/** Authenticated application (dashboard, tasks, upgrade, settings). Rendered only for a signed-in Clerk user. */
export function MainApp({
  sharedImageUri,
  onSharedImageConsumed,
}: MainAppProps = {}) {
  const [client] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 15_000 } } }),
  );

  if (!API_BASE) {
    return (
      <Centered>
        <ErrorState message="App configuration is missing (EXPO_PUBLIC_API_BASE_URL)." onRetry={() => {}} />
      </Centered>
    );
  }

  return (
    <QueryClientProvider client={client}>
      <Shell
        sharedImageUri={sharedImageUri}
        onSharedImageConsumed={onSharedImageConsumed}
      />
    </QueryClientProvider>
  );
}

function Shell({
  sharedImageUri,
  onSharedImageConsumed,
}: MainAppProps) {
  const profile = useProfile();
  const { signOut } = useClerk();

  useEffect(() => {
    setupNotifications().catch(() => {});
  }, []);

  // The backend decides the plan; never default a signed-in user to FREE on a transient error.
  if (profile.isLoading) {
    return (
      <Centered>
        <ActivityIndicator size="large" color="#3956F9" />
      </Centered>
    );
  }

  if (profile.isError || !profile.data) {
    return (
      <View style={{ flex: 1, backgroundColor: "#F9FAFB", justifyContent: "center" }}>
        <ErrorState
          message={profile.error instanceof ApiError ? profile.error.message : "Couldn't load your account."}
          onRetry={() => profile.refetch()}
        />
        <View style={{ paddingHorizontal: 24, paddingBottom: 32 }}>
          <Button title="Sign out" variant="outline" onPress={() => signOut()} />
        </View>
      </View>
    );
  }

  return (
    <ThemeProvider isPro={isProPlan(profile.data.plan)}>
      <NavigationProvider>
        <Router
          profile={profile.data}
          sharedImageUri={sharedImageUri}
          onSharedImageConsumed={onSharedImageConsumed}
        />
      </NavigationProvider>
    </ThemeProvider>
  );
}

function Router({
  profile,
  sharedImageUri,
  onSharedImageConsumed,
}: {
  profile: UserProfile;
} & MainAppProps) {
  const nav = useNav();
  const { colors, mode } = useTheme();
  const plan: Plan = profile.plan;
  const response = Notifications.useLastNotificationResponse();
  const handled = useRef<string | null>(null);
  const handledSharedImage = useRef<string | null>(null);

  // Notification tap / "See Task" / "Reschedule" -> open that task's edit page directly (also on cold start).
  useEffect(() => {
    if (!response) return;

    const key = `${response.notification.request.identifier}:${response.actionIdentifier}:${response.notification.date}`;
    if (handled.current === key) return;

    handled.current = key;

    const target = parseResponse(response);
    if (!target) return;

    nav.reset({ name: "tasks" });
    nav.push({ name: "task-form", id: target.taskId, reschedule: target.reschedule });
  }, [response, nav]);

  // An image shared from Android opens a new task after the profile is ready.
  useEffect(() => {
    if (!sharedImageUri || handledSharedImage.current === sharedImageUri) return;

    handledSharedImage.current = sharedImageUri;

    nav.reset({ name: "tasks" });
    nav.push({
      name: "task-form",
      sharedImageUri,
    });

    onSharedImageConsumed?.();
  }, [sharedImageUri, nav, onSharedImageConsumed]);

  const route = nav.route;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <StatusBar style={mode === "dark" ? "light" : "dark"} />

      {route.name === "tasks" && (
        <TasksScreen plan={plan} monthlyUsed={profile.monthlyTasksUsed} />
      )}

      {route.name === "task-form" && (
        <TaskFormScreen
          key={`${route.id ?? "new"}:${route.sharedImageUri ?? ""}`}
          id={route.id}
          reschedule={route.reschedule}
          plan={plan}
          sharedImageUri={route.sharedImageUri}
        />
      )}

      {route.name === "upgrade" && <UpgradeScreen plan={plan} />}

      {route.name === "settings" && (
        <SettingsScreen plan={plan} email={profile.email} />
      )}
    </View>
  );
}