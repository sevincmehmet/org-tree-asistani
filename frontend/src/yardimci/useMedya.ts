import { useSyncExternalStore } from "react";

/** Medya sorgusunu izler (ör. "(min-width: 1024px)"). */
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
