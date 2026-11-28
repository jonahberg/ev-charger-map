"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type RefObject,
} from "react";
import {
  decodeContext,
  withNames,
  type ContextNamesPayload,
  type ContextPayload,
} from "@/lib/finder/context";
import {
  decodePlaces,
  decodeZips,
  type PlaceIndex,
  type PlacesPayload,
  type ZipIndex,
  type ZipPayload,
} from "@/lib/finder/places";
import type { FinderSite } from "@/lib/finder/types";

export type LoadStatus = "idle" | "loading" | "ready" | "error";

export interface ContextSites {
  status: LoadStatus;
  sites: FinderSite[];
  /** True once names and cities have arrived. */
  named: boolean;
  /** True when the dots loaded but their names did not (or came from another snapshot). */
  namesFailed: boolean;
  retry: () => void;
}

type ContextState = Omit<ContextSites, "retry">;

async function getJson<T>(url: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return (await response.json()) as T;
}

/** The gray context sites, fetched the first time `enabled` is true, names a moment after the dots. */
export function useContextSites(enabled: boolean): ContextSites {
  const [state, setState] = useState<ContextState>({
    status: "idle",
    sites: [],
    named: false,
    namesFailed: false,
  });
  const [attempt, setAttempt] = useState(0);
  const wanted = enabled || state.status !== "idle";

  useEffect(() => {
    if (!wanted) return;
    const controller = new AbortController();
    void (async () => {
      setState((current) => (current.status === "ready" ? current : { ...current, status: "loading" }));
      try {
        const payload = await getJson<ContextPayload>("/map/data/context", controller.signal);
        const sites = decodeContext(payload);
        setState({ status: "ready", sites, named: false, namesFailed: false });
        const names = await getJson<ContextNamesPayload>("/map/data/context-names", controller.signal);
        const named = withNames(sites, names, payload.date);
        // A refresh between the two requests leaves the names for another snapshot; show none.
        if (named === sites) throw new Error("Site names come from a different snapshot.");
        setState({ status: "ready", sites: named, named: true, namesFailed: false });
      } catch (error) {
        if (controller.signal.aborted) return;
        console.warn(error);
        setState((current) =>
          current.status === "ready" ? { ...current, namesFailed: true } : { ...current, status: "error" },
        );
      }
    })();
    return () => controller.abort();
    // Loads once; `attempt` runs it again after a failure.
  }, [wanted, attempt]);

  const retry = useCallback(() => setAttempt((count) => count + 1), []);
  return { ...state, retry };
}

/** The bundled Census place search, loaded on first use. ZIP codes load only once a digit is typed. */
export function usePlaces() {
  const [places, setPlaces] = useState<PlaceIndex | null>(null);
  const [zips, setZips] = useState<ZipIndex | null>(null);
  const [status, setStatus] = useState<LoadStatus>("idle");
  const started = useRef({ places: false, zips: false });

  const loadPlaces = useCallback(() => {
    if (started.current.places) return;
    started.current.places = true;
    setStatus("loading");
    fetch("/places.json")
      .then((response) =>
        response.ok ? (response.json() as Promise<PlacesPayload>) : Promise.reject(response.status),
      )
      .then((payload) => {
        setPlaces(decodePlaces(payload));
        setStatus("ready");
      })
      .catch(() => {
        started.current.places = false;
        setStatus("error");
      });
  }, []);

  const loadZips = useCallback(() => {
    if (started.current.zips) return;
    started.current.zips = true;
    fetch("/places-zip.json")
      .then((response) =>
        response.ok ? (response.json() as Promise<ZipPayload>) : Promise.reject(response.status),
      )
      .then((payload) => setZips(decodeZips(payload)))
      .catch(() => {
        started.current.zips = false;
      });
  }, []);

  return { places, zips, status, loadPlaces, loadZips };
}

/**
 * How far down the page an element starts, in CSS pixels, measured after
 * layout and again on resize. Below the `lg` breakpoint the site's navigation
 * is a bar across the top whose height depends on the screen; the finder
 * sizes itself to the space under it. Null until measured.
 */
export function useTopOffset(element: RefObject<HTMLElement | null>): number | null {
  const [top, setTop] = useState<number | null>(null);
  useLayoutEffect(() => {
    const measure = () => {
      const node = element.current;
      if (node) setTop(Math.max(0, Math.round(node.getBoundingClientRect().top + window.scrollY)));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(document.body);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [element]);
  return top;
}

const SAVED_KEY = "chargefleet:saved-sites";
const listeners = new Set<() => void>();
let savedCache: { raw: string | null; ids: ReadonlySet<number> } = { raw: null, ids: new Set() };
const EMPTY_SET: ReadonlySet<number> = new Set();

function readSaved(): ReadonlySet<number> {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(SAVED_KEY);
  } catch {
    return savedCache.ids;
  }
  if (raw === savedCache.raw) return savedCache.ids;
  let ids: number[] = [];
  try {
    const parsed: unknown = JSON.parse(raw ?? "[]");
    if (Array.isArray(parsed)) ids = parsed.filter((id): id is number => Number.isInteger(id) && id > 0);
  } catch {
    ids = [];
  }
  savedCache = { raw, ids: new Set(ids) };
  return savedCache.ids;
}

function subscribeSaved(notify: () => void) {
  listeners.add(notify);
  const onStorage = (event: StorageEvent) => {
    if (event.key === SAVED_KEY) notify();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(notify);
    window.removeEventListener("storage", onStorage);
  };
}

/** Sites saved in this browser, kept in localStorage and shared across tabs. */
export function useSavedSites() {
  const saved = useSyncExternalStore(subscribeSaved, readSaved, () => EMPTY_SET);
  const toggle = useCallback((id: number) => {
    const next = new Set(readSaved());
    if (next.has(id)) next.delete(id);
    else next.add(id);
    try {
      window.localStorage.setItem(SAVED_KEY, JSON.stringify([...next]));
    } catch {
      return false;
    }
    for (const notify of listeners) notify();
    return true;
  }, []);
  return { saved, toggle };
}
