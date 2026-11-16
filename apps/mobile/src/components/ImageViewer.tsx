import React, { useState } from "react";
import { Image, Modal, Pressable, ScrollView, StatusBar, useWindowDimensions, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "@clerk/expo";
import { useEffect } from "react";
import { resolveImageUri } from "../lib/api";
import { AuthImage } from "./AuthImage";

/** Fullscreen viewer. Source is either a local file uri (fresh pick) or a stored imageUrl (private bucket). */
export function ImageViewer({
  visible, onClose, localUri, imageUrl,
}: { visible: boolean; onClose: () => void; localUri?: string | null; imageUrl?: string | null }) {
  const { width, height } = useWindowDimensions();
  const { getToken } = useAuth();
  const [zoomed, setZoomed] = useState(false);
  const [source, setSource] = useState<{ uri: string; headers?: Record<string, string> } | null>(null);

  useEffect(() => {
    if (!visible) return;
    setZoomed(false);
    if (localUri) return setSource({ uri: localUri });
    const uri = resolveImageUri(imageUrl);
    if (!uri) return setSource(null);
    let cancelled = false;
    getToken().then((t) => !cancelled && setSource({ uri, headers: t ? { Authorization: `Bearer ${t}` } : {} }));
    return () => {
      cancelled = true;
    };
  }, [visible, localUri, imageUrl, getToken]);

  return (
    <Modal visible={visible} animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: "#000" }}>
        <StatusBar hidden />
        {source ? (
          zoomed ? (
            <ScrollView contentContainerStyle={{ width: width * 2.5, height: height * 2.5 }} horizontal bounces={false}>
              <ScrollView contentContainerStyle={{ width: width * 2.5, height: height * 2.5 }} nestedScrollEnabled>
                <Pressable onPress={() => setZoomed(false)}>
                  <Image source={source} style={{ width: width * 2.5, height: height * 2.5 }} resizeMode="contain" />
                </Pressable>
              </ScrollView>
            </ScrollView>
          ) : (
            <Pressable style={{ flex: 1 }} onPress={() => setZoomed(true)} accessibilityLabel="Zoom image">
              <Image source={source} style={{ flex: 1 }} resizeMode="contain" />
            </Pressable>
          )
        ) : (
          <View style={{ flex: 1 }} />
        )}
        <Pressable
          onPress={onClose}
          accessibilityLabel="Close image viewer"
          style={{ position: "absolute", top: 40, right: 16, width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(255,255,255,0.2)", alignItems: "center", justifyContent: "center" }}
        >
          <Ionicons name="close" size={26} color="#fff" />
        </Pressable>
      </View>
    </Modal>
  );
}
// AuthImage re-exported for convenience of screens that only need the thumbnail.
export { AuthImage };
