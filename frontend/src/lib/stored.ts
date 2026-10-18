"use client";

import { useSyncExternalStore } from "react";

/**
 * Reading localStorage in a Client Component without a mount effect.
 *
 * The obvious version — `useState` plus `useEffect(() => setX(localStorage...))` —
 * renders twice on every page and trips `react-hooks/set-state-in-effect`.
 * `useSyncExternalStore` is React's own answer: the server/prerender snapshot is
 * `null`, the client snapshot is the stored value, and hydration is not a mismatch.
 *
 * Writes must go through `setStored` so every reader in the tree updates — a raw
 * `localStorage.setItem` is invisible to React.
 */

const listeners = new Set<() => void>();

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  // `storage` only fires for *other* tabs, hence the listener set for this one.
  window.addEventListener("storage", onChange);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function setStored(key: string, value: string) {
  localStorage.setItem(key, value);
  listeners.forEach((fn) => fn());
}

export function removeStored(key: string) {
  localStorage.removeItem(key);
  listeners.forEach((fn) => fn());
}

export function useStored(key: string): string | null {
  return useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(key),
    () => null,
  );
}

const clientReady = () => true;
const serverReady = () => false;

/** Keep account controls neutral until the browser session is available. */
export function useStorageReady(): boolean {
  return useSyncExternalStore(subscribe, clientReady, serverReady);
}
