import React, { useEffect, useState } from "react";
import { Alert, Linking, Pressable, ScrollView, Switch, Text, View } from "react-native";
import { useClerk } from "@clerk/expo";
import { isProPlan, type Plan } from "../lib/api";
import { useNav } from "../lib/navigation";
import { cancelAllReminders, getPermission, type PermissionState } from "../lib/notifications";
import { useTheme } from "../lib/theme";
import { Button, Header } from "../components/ui";

export function SettingsScreen({ plan, email }: { plan: Plan; email: string }) {
  const { colors, mode, canUseDark, setMode } = useTheme();
  const nav = useNav();
  const { signOut } = useClerk();
  const [perm, setPerm] = useState<PermissionState>("undetermined");
  useEffect(() => { getPermission().then(setPerm).catch(() => {}); }, []);

  const Row = ({ label, children }: { label: string; children: React.ReactNode }) => (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 16, borderBottomWidth: 1, borderBottomColor: colors.border }}>
      <Text style={{ color: colors.foreground, fontSize: 16 }}>{label}</Text>
      {children}
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Header title="Settings" onBack={nav.back} />
      <ScrollView>
        <View style={{ margin: 16, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, overflow: "hidden" }}>
          <Row label="Account"><Text style={{ color: colors.mutedFg, flexShrink: 1, marginLeft: 12 }} numberOfLines={1}>{email}</Text></Row>
          <Row label="Plan"><Text style={{ color: colors.primary, fontWeight: "700" }}>{plan === "lifetime" ? "Lifetime" : plan === "pro" ? "Pro" : "Free"}</Text></Row>
          <Row label="Dark Mode">
            {canUseDark ? (
              <Switch value={mode === "dark"} onValueChange={(v) => setMode(v ? "dark" : "light")} trackColor={{ true: colors.primary }} />
            ) : (
              <Pressable onPress={() => nav.push({ name: "upgrade" })}><Text style={{ color: colors.primary, fontWeight: "600" }}>Pro feature</Text></Pressable>
            )}
          </Row>
          <Row label="Notifications">
            {perm === "granted" ? (
              <Text style={{ color: colors.mutedFg }}>On</Text>
            ) : (
              <Pressable onPress={() => Linking.openSettings()}><Text style={{ color: colors.primary, fontWeight: "600" }}>Turn on</Text></Pressable>
            )}
          </Row>
          {!isProPlan(plan) && (
            <Row label="Upgrade"><Pressable onPress={() => nav.push({ name: "upgrade" })}><Text style={{ color: colors.primary, fontWeight: "600" }}>See Pro plans</Text></Pressable></Row>
          )}
        </View>
        <View style={{ padding: 16 }}>
          <Button title="Sign out" variant="outline" onPress={() => Alert.alert("Sign out?", undefined, [
            { text: "Cancel", style: "cancel" },
            { text: "Sign out", style: "destructive", onPress: async () => { await cancelAllReminders(); await signOut(); } },
          ])} />
        </View>
      </ScrollView>
    </View>
  );
}
