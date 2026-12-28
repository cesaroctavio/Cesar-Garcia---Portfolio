import { useSyncExternalStore } from "react";

const REDUCED = "(prefers-reduced-motion: reduce)";

const subscribe = (onChange: () => void) => {
  const query = window.matchMedia(REDUCED);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};

/** False when the visitor asked for less motion. index.html sets the matching <html class="motion"> before paint. */
export const useMotion = () =>
  useSyncExternalStore(
    subscribe,
    () => !window.matchMedia(REDUCED).matches,
    () => true,
  );
