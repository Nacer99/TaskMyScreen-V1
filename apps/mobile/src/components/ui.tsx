import React from "react";
import { ActivityIndicator, Platform, Pressable, StatusBar, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../lib/theme";

export function Button({
  title, onPress, variant = "primary", disabled, loading, style,
}: {
  title: string; onPress: () => void; variant?: "primary" | "outline" | "ghost" | "destructive";
  disabled?: boolean; loading?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const bg = variant === "primary" ? colors.primary : variant === "destructive" ? colors.destructive : "transparent";
  const fg = variant === "primary" || variant === "destructive" ? colors.primaryFg : colors.foreground;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      style={[{
        height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 8,
        backgroundColor: bg, borderWidth: variant === "outline" ? 1 : 0, borderColor: colors.border,
        opacity: disabled ? 0.5 : 1,
      }, style]}
    >
      {loading && <ActivityIndicator color={fg} />}
      <Text style={{ color: fg, fontSize: 16, fontWeight: "600" }}>{title}</Text>
    </Pressable>
  );
}

export function IconButton({
  name, onPress, label, color,
}: { name: React.ComponentProps<typeof Ionicons>["name"]; onPress: () => void; label: string; color?: string }) {
  const { colors } = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={8}
      style={{ width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" }}>
      <Ionicons name={name} size={22} color={color ?? colors.mutedFg} />
    </Pressable>
  );
}

export function Header({ title, onBack, right }: { title: string; onBack?: () => void; right?: React.ReactNode }) {
  const { colors } = useTheme();
  const statusBarHeight = Platform.OS === "android" ? (StatusBar.currentHeight ?? 0) : 0;

  return (
    <View style={{
      flexDirection: "row",
      alignItems: "center",
      height: 56 + statusBarHeight,
      paddingTop: statusBarHeight,
      paddingHorizontal: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      backgroundColor: colors.background,
    }}>
      {onBack && <IconButton name="arrow-back" onPress={onBack} label="Back" color={colors.foreground} />}
      <Text style={{ flex: 1, fontSize: 18, fontWeight: "600", color: colors.foreground, marginLeft: onBack ? 4 : 8 }}>{title}</Text>
      {right}
    </View>
  );
}

export function Centered({ children }: { children: React.ReactNode }) {
  return <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 24, gap: 12 }}>{children}</View>;
}

export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  const { colors } = useTheme();
  return (
    <Centered>
      <Ionicons name="cloud-offline-outline" size={36} color={colors.mutedFg} />
      <Text style={{ color: colors.foreground, textAlign: "center", fontSize: 15 }}>{message}</Text>
      <Button title="Try again" onPress={onRetry} variant="outline" style={{ paddingHorizontal: 28 }} />
    </Centered>
  );
}
