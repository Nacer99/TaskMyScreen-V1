import React from "react";
import { Text, View, type StyleProp, type ViewStyle } from "react-native";

type HandleLaterLogoProps = {
  size?: "small" | "medium" | "large";
  primaryColor: string;
  textColor: string;
  align?: "left" | "center" | "right";
  style?: StyleProp<ViewStyle>;
};

const fontSizes = {
  small: 19,
  medium: 30,
  large: 36,
};

export function HandleLaterLogo({
  size = "medium",
  primaryColor,
  textColor,
  align = "left",
  style,
}: HandleLaterLogoProps) {
  const fontSize = fontSizes[size];

  return (
    <View
      accessibilityLabel="HandleLater"
      accessible
      style={[
        {
          alignSelf:
            align === "center"
              ? "center"
              : align === "right"
                ? "flex-end"
                : "flex-start",
        },
        style,
      ]}
    >
      <View style={{ flexDirection: "row", alignItems: "baseline" }}>
        <Text
          style={{
            color: textColor,
            fontSize,
            fontWeight: "800",
            letterSpacing: -0.8,
            includeFontPadding: false,
          }}
        >
          Handle
        </Text>

        <View style={{ alignItems: "stretch" }}>
          <Text
            style={{
              color: primaryColor,
              fontSize,
              fontWeight: "800",
              letterSpacing: -0.8,
              includeFontPadding: false,
            }}
          >
            Later
          </Text>
          <View
            style={{
              height: size === "small" ? 2 : 2.5,
              backgroundColor: primaryColor,
              borderRadius: 2,
              marginTop: 3,
            }}
          />
        </View>
      </View>
    </View>
  );
}
