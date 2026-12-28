import { useSyncExternalStore } from "react";
import { text } from "@/content";

export type Lang = keyof typeof text;

const KEY = "lang";
const listeners = new Set<() => void>();
let current: Lang | null = null;

const isLang = (value: string | null): value is Lang => value === "en" || value === "es";

function saved() {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null; // storage blocked: the choice still applies for this visit
  }
}

// A shared link (?lang=es) wins over the visitor's last choice.
function read(): Lang {
  if (!current) {
    const asked = new URLSearchParams(location.search).get(KEY);
    const last = saved();
    current = isLang(asked) ? asked : isLang(last) ? last : "en";
  }
  return current;
}

const subscribe = (onChange: () => void) => {
  listeners.add(onChange);
  return () => {
    listeners.delete(onChange);
  };
};

export function setLang(next: Lang) {
  current = next;
  try {
    localStorage.setItem(KEY, next);
  } catch {
    /* storage blocked */
  }
  // Keep ?lang= in step, or a reload would undo the choice.
  const url = new URL(location.href);
  if (url.searchParams.has(KEY)) {
    url.searchParams.set(KEY, next);
    history.replaceState(history.state, "", url);
  }
  listeners.forEach((listener) => listener());
}

/** The page's language. The prerendered HTML is English; a saved or linked choice applies on hydration. */
export const useLang = () => useSyncExternalStore(subscribe, read, () => "en" as const);

/** All the copy, in the page's language. */
export const useText = () => text[useLang()];
