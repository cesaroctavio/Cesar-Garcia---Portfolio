import { useSyncExternalStore } from "react";

// Nothing sticks or opens on scroll when the visitor asked for less motion, or when the window is too
// short for it: a phone on its side, or a page zoomed in a lot. index.html repeats this query.
const FLAT =
  "(prefers-reduced-motion: reduce), (max-height: 439px), (max-height: 559px) and (max-width: 859px) and (orientation: landscape)";

const subscribe = (onChange: () => void) => {
  const query = window.matchMedia(FLAT);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};

/** What the window says right now. */
export const isMotion = () => !window.matchMedia(FLAT).matches;

/** False when the page should lie flat. index.html sets the matching <html class="motion"> before paint. */
export const useMotion = () =>
  useSyncExternalStore(
    subscribe,
    isMotion,
    () => true,
  );
