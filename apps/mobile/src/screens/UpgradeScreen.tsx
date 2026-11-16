import React, { useState } from "react";
import { Alert, Pressable, ScrollView, Text, View } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { Ionicons } from "@expo/vector-icons";
import { ApiError, isProPlan, type Plan, type PriceType } from "../lib/api";
import { useNav } from "../lib/navigation";
import { useCapture, useCheckout } from "../lib/queries";
import { useTheme } from "../lib/theme";
import { Button, Header } from "../components/ui";

// Display catalogue — identical to the PWA. The amount actually charged is
// defined server-side (payments/paypal.ts); the app never sends a price.
const PLANS = [
  { id: "monthly" as PriceType, name: "Monthly", price: "$4.99", period: "/mo", detail: "Try Pro month to month", badge: null, highlighted: false },
  { id: "annual" as PriceType, name: "Annual", price: "$39.99", period: "/yr", detail: "$3.33 / month · Save 33%", badge: "Best Value", highlighted: true },
  { id: "lifetime" as PriceType, name: "Lifetime", price: "$79.99", period: " once", detail: "Pay once, use forever", badge: "Premium", highlighted: false },
];
const COMPARISON = [
  { free: "20 tasks / month", pro: "Unlimited tasks" },
  { free: "Fixed-time reminders only", pro: "Reschedule from alerts" },
  { free: "Day Mode only", pro: "Dark Mode + Day Mode" },
];

type Status = { kind: "idle" } | { kind: "working"; text: string } | { kind: "success" } | { kind: "pending" } | { kind: "error"; text: string };

export function UpgradeScreen({ plan }: { plan: Plan }) {
  const { colors } = useTheme();
  const nav = useNav();
  const checkout = useCheckout();
  const capture = useCapture();
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [orderId, setOrderId] = useState<string | null>(null);
  const isPro = isProPlan(plan);

  // The plan only changes after the backend verifies the PayPal capture.
  const confirm = async (id: string) => {
    setStatus({ kind: "working", text: "Confirming your payment with PayPal…" });
    try {
      await capture.mutateAsync(id);
      setStatus({ kind: "success" });
    } catch (e) {
      if (e instanceof ApiError && e.status === 202) setStatus({ kind: "pending" });
      else setStatus({ kind: "error", text: e instanceof ApiError ? e.message : "We couldn't confirm your payment." });
    }
  };

  const choose = async (priceType: PriceType) => {
    setStatus({ kind: "working", text: "Opening PayPal…" });
    try {
      const { url } = await checkout.mutateAsync(priceType);
      if (!url) throw new ApiError(0, "No checkout URL was returned.");
      const m = url.match(/[?&]token=([^&#]+)/); // PayPal's approval URL carries the order id as `token`
      if (!m) throw new ApiError(0, "Unexpected PayPal response.");
      const id = decodeURIComponent(m[1]);
      setOrderId(id);
      await WebBrowser.openBrowserAsync(url); // resolves when the user comes back from PayPal
      await confirm(id);
    } catch (e) {
      const text = e instanceof ApiError && e.status === 503 ? "PayPal is not yet configured. Please try again later." : e instanceof ApiError ? e.message : "Couldn't start checkout.";
      setStatus({ kind: "error", text });
      Alert.alert("Payment", text);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Header title="Upgrade to Pro" onBack={nav.back} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 48, gap: 16 }}>
        {isPro && (
          <View style={{ padding: 14, borderRadius: 14, backgroundColor: "#22C55E1A", borderWidth: 1, borderColor: "#22C55E55" }}>
            <Text style={{ color: "#22C55E", fontWeight: "700" }}>You're on {plan === "lifetime" ? "Lifetime" : "Pro"}</Text>
            <Text style={{ color: colors.mutedFg, marginTop: 2 }}>All Pro features are unlocked.</Text>
          </View>
        )}
        {status.kind === "working" && (
          <View style={{ padding: 14, borderRadius: 14, backgroundColor: colors.secondary }}><Text style={{ color: colors.mutedFg }}>{status.text}</Text></View>
        )}
        {status.kind === "success" && (
          <View style={{ padding: 14, borderRadius: 14, backgroundColor: "#22C55E1A", borderWidth: 1, borderColor: "#22C55E55" }}>
            <Text style={{ color: "#22C55E", fontWeight: "700" }}>Payment successful! Welcome to Pro.</Text>
          </View>
        )}
        {status.kind === "pending" && (
          <View style={{ padding: 14, borderRadius: 14, backgroundColor: colors.secondary, gap: 8 }}>
            <Text style={{ color: colors.foreground, fontWeight: "600" }}>Payment not completed yet</Text>
            <Text style={{ color: colors.mutedFg }}>If you finished paying in PayPal, check again in a moment.</Text>
            {orderId && <Button title="Check payment status" variant="outline" onPress={() => confirm(orderId)} />}
          </View>
        )}
        {status.kind === "error" && (
          <View style={{ padding: 14, borderRadius: 14, borderWidth: 1, borderColor: colors.destructive, gap: 8 }}>
            <Text style={{ color: colors.destructive, fontWeight: "600" }}>{status.text}</Text>
            {orderId && <Button title="Check payment status" variant="outline" onPress={() => confirm(orderId)} />}
          </View>
        )}

        <View style={{ alignItems: "center", paddingVertical: 8 }}>
          <Text style={{ fontSize: 24, fontWeight: "800", color: colors.foreground }}>Unlock Your Full Potential</Text>
          <Text style={{ marginTop: 6, color: colors.mutedFg }}>Unlimited tasks and smart reminders.</Text>
        </View>

        <View style={{ borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, overflow: "hidden" }}>
          <View style={{ flexDirection: "row", padding: 12, borderBottomWidth: 1, borderBottomColor: colors.border }}>
            <Text style={{ flex: 1, color: colors.mutedFg, fontWeight: "700" }}>FREE</Text>
            <Text style={{ flex: 1, color: colors.primary, fontWeight: "700" }}>PRO</Text>
          </View>
          {COMPARISON.map((row, i) => (
            <View key={i} style={{ flexDirection: "row", padding: 12, gap: 8, borderBottomWidth: i < COMPARISON.length - 1 ? 1 : 0, borderBottomColor: colors.border }}>
              <Text style={{ flex: 1, color: colors.mutedFg }}>{row.free}</Text>
              <View style={{ flex: 1, flexDirection: "row", gap: 6 }}>
                <Ionicons name="checkmark-circle" size={18} color={colors.primary} />
                <Text style={{ flex: 1, color: colors.foreground }}>{row.pro}</Text>
              </View>
            </View>
          ))}
        </View>

        {PLANS.map((p) => (
          <View key={p.id} style={{ padding: 16, borderRadius: 16, borderWidth: p.highlighted ? 2 : 1, borderColor: p.highlighted ? colors.primary : colors.border, backgroundColor: colors.card, gap: 10 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Text style={{ fontSize: 17, fontWeight: "700", color: colors.foreground }}>{p.name}</Text>
              {p.badge && (
                <View style={{ backgroundColor: colors.primary + "22", borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2 }}>
                  <Text style={{ color: colors.primary, fontSize: 11, fontWeight: "700" }}>{p.badge}</Text>
                </View>
              )}
            </View>
            <View style={{ flexDirection: "row", alignItems: "baseline" }}>
              <Text style={{ fontSize: 30, fontWeight: "800", color: colors.foreground }}>{p.price}</Text>
              <Text style={{ color: colors.mutedFg }}>{p.period}</Text>
            </View>
            <Text style={{ color: colors.mutedFg }}>{p.detail}</Text>
            <Button title={isPro ? "Already Pro" : `Choose ${p.name}`} onPress={() => choose(p.id)} disabled={isPro || status.kind === "working"} variant={p.highlighted ? "primary" : "outline"} />
          </View>
        ))}
        <Pressable onPress={nav.back} style={{ alignItems: "center", padding: 8 }}>
          <Text style={{ color: colors.mutedFg }}>Maybe later</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}
