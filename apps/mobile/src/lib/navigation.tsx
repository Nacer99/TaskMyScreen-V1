import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { BackHandler } from "react-native";

export type Route =
  | { name: "tasks" }
  | { name: "task-form"; id?: string; reschedule?: boolean; sharedImageUri?: string }
  | { name: "upgrade" }
  | { name: "settings" };

interface Nav {
  route: Route;
  push: (r: Route) => void;
  replace: (r: Route) => void;
  back: () => void;
  reset: (r: Route) => void;
}
const Ctx = createContext<Nav | null>(null);

/** Minimal stack navigator mirroring the PWA routes: /tasks, /tasks/new, /tasks/:id/edit, /upgrade. */
export function NavigationProvider({ children }: { children: React.ReactNode }) {
  const [stack, setStack] = useState<Route[]>([{ name: "tasks" }]);
  const push = useCallback((r: Route) => setStack((s) => [...s, r]), []);
  const replace = useCallback((r: Route) => setStack((s) => [...s.slice(0, -1), r]), []);
  const reset = useCallback((r: Route) => setStack([r]), []);
  const back = useCallback(() => setStack((s) => (s.length > 1 ? s.slice(0, -1) : s)), []);

  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (stack.length > 1) {
        back();
        return true;
      }
      return false; // at the root: let Android leave the app
    });
    return () => sub.remove();
  }, [stack.length, back]);

  const value = useMemo(
    () => ({ route: stack[stack.length - 1], push, replace, back, reset }),
    [stack, push, replace, back, reset],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export function useNav(): Nav {
  const v = useContext(Ctx);
  if (!v) throw new Error("useNav must be used inside NavigationProvider");
  return v;
}