import React from "react";
import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { lightColors } from "../lib/theme";
import { Button } from "../components/ui";
import { HandleLaterLogo } from "../components/HandleLaterLogo";

/** Public landing — mirrors the PWA home (src/pages/home.tsx). Always Day Mode: no account, no plan. */
export function HomeScreen({ onSignIn, onCreateAccount }: { onSignIn: () => void; onCreateAccount: () => void }) {
  const c = lightColors;

  return (
    <View style={{ flex: 1, backgroundColor: c.background, alignItems: "center", justifyContent: "center", padding: 24 }}>
      <HandleLaterLogo
  size="large"
  primaryColor={c.primary}
  textColor={c.foreground}
  align="center"
  style={{ marginBottom: 20 }}
/>

<View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: c.primary + "1A", alignItems: "center", justifyContent: "center", marginBottom: 28 }}>
  <Ionicons name="checkmark-circle" size={40} color={c.primary} />
</View>

      <Text style={{ fontSize: 40, fontWeight: "800", color: c.foreground, textAlign: "center", letterSpacing: -1 }}>Capture Ideas.</Text>
      <Text style={{ fontSize: 40, fontWeight: "800", color: c.primary, textAlign: "center", letterSpacing: -1 }}>Make them Tasks.</Text>
      <Text style={{ marginTop: 16, marginBottom: 36, fontSize: 17, color: c.mutedFg, textAlign: "center" }}>
        Get notified at the time that works for you.
      </Text>

      <Button title="Sign in" onPress={onSignIn} style={{ alignSelf: "stretch" }} />

      <View style={{ flexDirection: "row", marginTop: 18 }}>
        <Text style={{ color: c.mutedFg, fontSize: 14 }}>Don't have an account? </Text>
        <Pressable onPress={onCreateAccount} accessibilityRole="button">
          <Text style={{ color: c.primary, fontSize: 14, fontWeight: "600" }}>Create one</Text>
        </Pressable>
      </View>
    </View>
  );
}
