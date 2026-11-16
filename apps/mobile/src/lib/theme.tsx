import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import * as SecureStore from "expo-secure-store";

export interface Colors {
  background: string; foreground: string; card: string; primary: string; primaryFg: string;
  secondary: string; mutedFg: string; destructive: string; border: string; warning: string;
}

// Same design tokens as the PWA (src/index.css), converted from HSL.
export const lightColors: Colors = {
  background: "#F9FAFB", foreground: "#020817", card: "#FFFFFF", primary: "#3956F9",
  primaryFg: "#FFFFFF", secondary: "#E7EBEF", mutedFg: "#6B7280", destructive: "#EF4343",
  border: "#D7DFEA", warning: "#F97316",
};
export const darkColors: Colors = {
  background: "#0E131B", foreground: "#E8EDF2", card: "#141B24", primary: "#3956F9",
  primaryFg: "#FFFFFF", secondary: "#212831", mutedFg: "#8C95A1", destructive: "#EF4343",
  border: "#222A33", warning: "#FB923C",
};

type Mode = "light" | "dark";
interface ThemeValue { colors: Colors; mode: Mode; canUseDark: boolean; setMode: (m: Mode) => void }
const KEY = "handlelater.theme";
const Ctx = createContext<ThemeValue>({
  colors: lightColors, mode: "light", canUseDark: false, setMode: () => {},
});

/**
 * Dark Mode is a Pro feature. `isPro` comes from GET /users/profile (the
 * backend is the authority): a FREE account always renders Day Mode no
 * matter what was stored on the device.
 */
export function ThemeProvider({ isPro, children }: { isPro: boolean; children: React.ReactNode }) {
  const [stored, setStored] = useState<Mode>("light");
  useEffect(() => {
    SecureStore.getItemAsync(KEY).then((v) => v === "dark" && setStored("dark")).catch(() => {});
  }, []);
  const setMode = useCallback((m: Mode) => {
    if (!isPro && m === "dark") return;
    setStored(m);
    SecureStore.setItemAsync(KEY, m).catch(() => {});
  }, [isPro]);
  const mode: Mode = isPro ? stored : "light";
  const value = useMemo(
    () => ({ colors: mode === "dark" ? darkColors : lightColors, mode, canUseDark: isPro, setMode }),
    [mode, isPro, setMode],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export const useTheme = () => useContext(Ctx);
