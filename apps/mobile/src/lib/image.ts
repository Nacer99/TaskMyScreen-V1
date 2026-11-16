import * as ImageManipulator from "expo-image-manipulator";

// Screenshot-oriented compression, applied to every plan (FREE and PRO alike):
// longest side capped at 1200px, JPEG 82% — keeps on-screen text legible.
export const MAX_SOURCE_BYTES = 5 * 1024 * 1024;
export const SUPPORTED_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
const MAX_DIMENSION = 1200;
const QUALITY = 0.82;

export async function compressImage(asset: { uri: string; width: number; height: number }): Promise<string> {
  const longest = Math.max(asset.width, asset.height);
  const actions: ImageManipulator.Action[] =
    longest > MAX_DIMENSION
      ? [{ resize: asset.width >= asset.height ? { width: MAX_DIMENSION } : { height: MAX_DIMENSION } }]
      : [];
  const result = await ImageManipulator.manipulateAsync(asset.uri, actions, {
    compress: QUALITY,
    format: ImageManipulator.SaveFormat.JPEG,
  });
  return result.uri;
}