import { useSyncExternalStore } from "react";

export function useMedya(sorgu: string): boolean {
  return useSyncExternalStore(
    (haber) => {
      const m = window.matchMedia(sorgu);
      m.addEventListener("change", haber);
      return () => m.removeEventListener("change", haber);
    },
    () => window.matchMedia(sorgu).matches,
  );
}
