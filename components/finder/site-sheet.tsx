"use client";

import { useEffect, useState } from "react";
import { Button, buttonClass } from "@/components/ui/button";
import { Drawer, DrawerClose, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { Toggle } from "@/components/ui/toggle";
import type { Station } from "@/lib/data/types";
import { SiteDetails, SiteLinks } from "./site-details";

type Loaded = { id: number; station: Station | null; error: boolean };

/** Fetches the full record of a site the page did not ship, like a gray context dot. */
function useRecord(id: number | null, known: Station | undefined) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [attempt, setAttempt] = useState(0);
  const needed = id !== null && !known;
  useEffect(() => {
    if (!needed || id === null) return;
    const controller = new AbortController();
    fetch(`/map/data/site/${id}`, { signal: controller.signal })
      .then(async (response) => {
        if (response.status === 404) return setLoaded({ id, station: null, error: false });
        if (!response.ok) throw new Error(String(response.status));
        setLoaded({ id, station: (await response.json()) as Station, error: false });
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoaded({ id, station: null, error: true });
      });
    return () => controller.abort();
  }, [id, needed, attempt]);
  if (id === null) return { station: null, state: "none" as const, retry: () => {} };
  if (known) return { station: known, state: "ready" as const, retry: () => {} };
  const current = loaded?.id === id ? loaded : null;
  const retry = () => {
    setLoaded(null);
    setAttempt((count) => count + 1);
  };
  if (!current) return { station: null, state: "loading" as const, retry };
  if (current.error) return { station: null, state: "error" as const, retry };
  return {
    station: current.station,
    state: current.station ? ("ready" as const) : ("missing" as const),
    retry,
  };
}

/**
 * The details sheet for the selected site: from the right on wide screens,
 * from the bottom on phones. Truck sites come with the page; any other site's
 * record is fetched when it opens.
 */
export function SiteSheet({
  id,
  known,
  wide,
  saved,
  hasPage,
  onClose,
  onToggleSaved,
  onCopyLink,
  onRecord,
}: {
  id: number | null;
  known: Station | undefined;
  wide: boolean;
  saved: boolean;
  /** Whether the site has its own page on this site (truck sites do). */
  hasPage: boolean;
  onClose: () => void;
  onToggleSaved: (id: number) => void;
  onCopyLink: (id: number) => void;
  onRecord: (station: Station) => void;
}) {
  const record = useRecord(id, known);
  // Keep showing the last site while the sheet slides shut.
  const [shown, setShown] = useState<{ id: number; station: Station | null; state: string } | null>(null);
  if (id !== null && (shown?.id !== id || shown.station !== record.station || shown.state !== record.state)) {
    setShown({ id, station: record.station, state: record.state });
  }

  useEffect(() => {
    if (record.station && !known) onRecord(record.station);
  }, [record.station, known, onRecord]);

  const station = shown?.station ?? null;
  return (
    <Drawer
      open={id !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      side={wide ? "right" : "bottom"}
      modal={false}
    >
      <DrawerContent
        initialFocus="none"
        className="data-[side=bottom]:max-h-[78dvh] data-[side=bottom]:border-t data-[side=bottom]:border-line-strong data-[side=right]:mt-[4.25rem] data-[side=right]:h-[calc(100dvh-4.25rem)] data-[side=right]:border-l data-[side=right]:border-line-strong"
      >
        <div className="flex items-start justify-between gap-3 border-b border-line px-5 pt-4 pb-3">
          <div className="min-w-0">
            <p className="note num text-ink-3">Federal record {shown ? `no. ${shown.id}` : ""}</p>
            <DrawerTitle className="mt-1.5">
              {station?.name ?? (shown?.state === "missing" ? "Site not found" : "Loading the site")}
            </DrawerTitle>
            <DrawerDescription className="mt-1">
              {station
                ? `${station.city}, ${station.state}`
                : shown?.state === "error"
                  ? "The record could not load."
                  : " "}
            </DrawerDescription>
          </div>
          <DrawerClose aria-label="Close site details">
            <svg
              aria-hidden
              viewBox="0 0 16 16"
              className="size-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            >
              <path d="M3 3l10 10M13 3L3 13" />
            </svg>
          </DrawerClose>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pt-4 pb-6">
          {station ? (
            <SiteDetails
              site={station}
              actions={
                <>
                  {hasPage ? (
                    <a href={`/sites/${station.id}`} className={buttonClass("solid", "sm")}>
                      Open the site page
                    </a>
                  ) : null}
                  <Button size="sm" onClick={() => onCopyLink(station.id)}>
                    Copy link
                  </Button>
                  <Toggle
                    pressed={saved}
                    onPressedChange={() => onToggleSaved(station.id)}
                    aria-label="Save this site in this browser"
                    className="border border-line-strong font-medium"
                  >
                    {saved ? "Saved" : "Save"}
                  </Toggle>
                  <SiteLinks site={station} />
                </>
              }
            />
          ) : shown?.state === "error" ? (
            <Button size="sm" onClick={record.retry}>
              Try again
            </Button>
          ) : shown?.state === "missing" ? (
            <p className="text-ink-2">No public site in the current federal data has this number.</p>
          ) : (
            <div aria-hidden className="space-y-3">
              {[0, 1, 2, 3, 4].map((row) => (
                <div key={row} className="h-5 animate-pulse bg-panel motion-reduce:animate-none" />
              ))}
            </div>
          )}
        </div>
      </DrawerContent>
    </Drawer>
  );
}
