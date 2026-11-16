
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  type ImageStyle,
  type StyleProp,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "@clerk/expo";
import { resolveImageUri } from "../lib/api";
import { useTheme } from "../lib/theme";

/**
 * Task images live in a private bucket behind GET /api/storage/:userId/:file,
 * which needs the Clerk Bearer token. React Native's <Image> accepts request
 * headers, so no blob conversion is needed (unlike the PWA).
 */
export function AuthImage({
  imageUrl,
  style,
  resizeMode = "cover",
}: {
  imageUrl: string | null | undefined;
  style: StyleProp<ImageStyle>;
  resizeMode?: "cover" | "contain";
}) {
  const { getToken } = useAuth();
  const { colors } = useTheme();

  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;

  const [source, setSource] = useState<{
    uri: string;
    headers: Record<string, string>;
  } | null>(null);

  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const uri = resolveImageUri(imageUrl);

    setSource(null);
    setFailed(false);
    setLoading(true);

    if (!uri) {
      setFailed(true);
      setLoading(false);
      return;
    }

    getTokenRef.current()
      .then((token) => {
        if (cancelled) return;

        setSource({
          uri,
          headers: token
            ? { Authorization: `Bearer ${token}` }
            : {},
        });
      })
      .catch((error) => {
        if (cancelled) return;

        console.error("[AuthImage] Failed to get authentication token:", error);
        setFailed(true);
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [imageUrl]);

  if (failed) {
    return (
      <View
        style={[
          style as object,
          {
            backgroundColor: colors.secondary,
            alignItems: "center",
            justifyContent: "center",
          },
        ]}
      >
        <Ionicons
          name="image-outline"
          size={22}
          color={colors.mutedFg}
        />
      </View>
    );
  }

  return (
    <View>
      {source && (
        <Image
          source={source}
          style={style}
          resizeMode={resizeMode}
          onLoadEnd={() => setLoading(false)}
          onError={() => {
            setFailed(true);
            setLoading(false);
          }}
        />
      )}

      {loading && (
        <View
          style={[
            style as object,
            {
              position: "absolute",
              alignItems: "center",
              justifyContent: "center",
            },
          ]}
        >
          <ActivityIndicator color={colors.primary} />
        </View>
      )}
    </View>
  );
}
