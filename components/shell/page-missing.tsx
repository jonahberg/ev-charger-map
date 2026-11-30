"use client";

import { useEffect, useSyncExternalStore } from "react";

/*
 * Whether the page showing is the not-found page. The navigation lives in the layout, which cannot see
 * that a page under /hubs or /routes called notFound(), so the not-found page says so here and the
 * navigation marks no item as current while it shows.
 */
let missing = 0;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function set(change: number) {
  missing += change;
  for (const listener of listeners) listener();
}

/** True while the not-found page is showing. */
export function usePageMissing(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => missing > 0,
    () => false,
  );
}

/** Rendered by the not-found page: while it shows, no navigation item is current. */
export function PageMissing() {
  useEffect(() => {
    set(1);
    return () => set(-1);
  }, []);
  return null;
}
