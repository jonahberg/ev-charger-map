"use client";

import Link from "next/link";
import { useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { colorScheme, COLOR_SCHEMES, isColorScheme } from "@/components/theme/color-scheme";
import { SchemeIcon } from "@/components/theme/theme-switch";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandGroupLabel,
  CommandInput,
  CommandItem,
  CommandItemIcon,
  CommandList,
  CommandStatus,
  type CommandData,
  type CommandDataItem,
} from "@/components/ui/command";
import {
  Dialog,
  DialogBackdrop,
  DialogContent,
  DialogDescription,
  DialogShortcut,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { usePreference } from "@/components/ui/preferences";
import { cx } from "@/lib/cx";
import { STATE_NAMES } from "@/lib/data/labels";
import { plural } from "@/lib/format";
import { ACCESS_LABEL, STATUS_LABEL } from "@/lib/hubs/labels";
import { NEAR_MILES, searchNearPlaces, type NearPlace } from "@/lib/hubs/places";
import type { HubStatus } from "@/lib/hubs/types";
import { EMPTY_VIEW, nearMiles, openingView, openingWords, viewHref } from "@/lib/hubs/view";
import {
  hubHref,
  hubKeywords,
  loadSearchIndex,
  matchScore,
  routeHref,
  routeKeywords,
  type SearchHub,
  type SearchIndex,
  type SearchRoute,
} from "@/lib/search-index";
import { NAV, SITE } from "@/lib/site";

/** Pages besides the main navigation that search should find. */
const EXTRA_PAGES = [{ href: "/method", label: "Method" }] as const;

/** Words a page can be found by besides its name. */
const PAGE_KEYWORDS: Record<string, string[]> = {
  "/": ["home", "front page", "list", "map", "find a hub"],
  "/routes": ["interstate", "corridor", "gaps", "range"],
  "/download": ["csv", "json", "geojson", "api", "export", "data"],
  "/method": ["methodology", "how", "sources", "definitions", "federal records", "afdc"],
};

const COPY_LINK = "action:copy-link";
const THEME_PREFIX = "action:theme:";
/** The site is dark only for now; see app/globals.css. */
const THEMES_ENABLED = false;

type Entry =
  | { kind: "page"; label: string }
  | { kind: "action"; label: string }
  | { kind: "route"; route: SearchRoute }
  | { kind: "hub"; hub: SearchHub }
  /** A filter on the front page: a state, an operator, or hubs near a place. */
  | { kind: "filter"; label: string; count: string };

/** How many places a search offers at most. */
const PLACE_RESULTS = 5;

const add = (map: Map<string, HubStatus[]>, key: string, status: HubStatus) =>
  map.set(key, [...(map.get(key) ?? []), status]);

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function themeLabel(value: string): string {
  if (value === "system") return "Use the system theme";
  return `Use the ${value} theme`;
}

/**
 * The site's command palette: a Dialog holding a Command. Opens with
 * Cmd/Ctrl+K or the header's Search button, and jumps to any page or any
 * hub, or runs an action. Hubs load from /search-index.json the first time
 * it opens.
 */
export function CommandMenu({ className }: { className?: string }) {
  // "mod" means Command on Apple devices and Control elsewhere. The server cannot
  // know which, so the shortcut and its label are added once the page is live in
  // the browser; rendering them on the server makes the two disagree.
  const hydrated = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState<SearchIndex | null>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const scheme = usePreference(colorScheme).value;

  function load() {
    if (index) return;
    setStatus("loading");
    loadSearchIndex().then(
      (next) => {
        setIndex(next);
        setStatus("idle");
      },
      () => setStatus("error"),
    );
  }

  const { items, emptyItems, entries } = useMemo(() => {
    const entries = new Map<string, Entry>();
    const pages: CommandDataItem[] = [...NAV, ...EXTRA_PAGES].map((item) => {
      entries.set(item.href, { kind: "page", label: item.label });
      return { value: item.href, label: item.label, keywords: PAGE_KEYWORDS[item.href] };
    });
    const actions: CommandDataItem[] = [
      // Theme choices return here once the light theme has been drawn for the lamp board.
      ...(THEMES_ENABLED ? COLOR_SCHEMES : []).map(({ value }) => ({
        value: `${THEME_PREFIX}${value}`,
        label: themeLabel(value),
        keywords: ["theme", "appearance", "color scheme", value === "dark" ? "night" : "day"],
      })),
      { value: COPY_LINK, label: "Copy the link to this page", keywords: ["share", "url", "address"] },
    ];
    for (const action of actions) entries.set(action.value, { kind: "action", label: action.label });

    // An interstate by its number: "I-10" goes to /routes/i-10.
    const routes: CommandDataItem[] = (index?.routes ?? []).map((route) => {
      const value = routeHref(route.id);
      entries.set(value, { kind: "route", route });
      return { value, label: route.name, keywords: routeKeywords(route) };
    });

    // A hub by its name, operator, city or state.
    const hubs: CommandDataItem[] = (index?.hubs ?? []).map((hub) => {
      const value = hubHref(hub.slug);
      entries.set(value, { kind: "hub", hub });
      return { value, label: hub.name, keywords: hubKeywords(hub) };
    });

    // A state or an operator opens the front page with that filter set: "Texas", "TX", "WattEV". Each says
    // how many hubs the page opens on: its open hubs, or, with none open, the first status that has some.
    const byState = new Map<string, HubStatus[]>();
    const byOperator = new Map<string, HubStatus[]>();
    for (const hub of index?.hubs ?? []) {
      add(byState, hub.state, hub.status);
      add(byOperator, hub.operator, hub.status);
    }
    const states: CommandDataItem[] = [...byState].map(([code, statuses]) => {
      const value = viewHref({ ...EMPTY_VIEW, state: code });
      const label = STATE_NAMES[code] ?? code;
      entries.set(value, { kind: "filter", label, count: openingWords(openingView(statuses)) });
      return { value, label, keywords: [code] };
    });
    const operators: CommandDataItem[] = [...byOperator].map(([name, statuses]) => {
      const value = viewHref({ ...EMPTY_VIEW, operator: name });
      entries.set(value, { kind: "filter", label: name, count: openingWords(openingView(statuses)) });
      return { value, label: name, keywords: ["operator"] };
    });

    // A city or town within 50 miles of a hub, from the few places that match what is typed: "Fresno".
    const places: CommandDataItem[] = index
      ? searchNearPlaces(index.places, query, STATE_NAMES, PLACE_RESULTS).map((place: NearPlace) => {
          const value = viewHref({ ...EMPTY_VIEW, near: place.slug });
          const near = index.hubs
            .filter(
              (hub) =>
                hub.lat !== null &&
                hub.lng !== null &&
                nearMiles(place, { lat: hub.lat, lng: hub.lng }) !== null,
            )
            .map((hub) => hub.status);
          const label = `${place.name}, ${place.state}`;
          // The count the page opens on: "14 open hubs within 50 mi".
          entries.set(value, {
            kind: "filter",
            label: `Near ${label}`,
            count: `${openingWords(openingView(near))} within ${NEAR_MILES} mi`,
          });
          return { value, label, keywords: [STATE_NAMES[place.state] ?? place.state, "near"] };
        })
      : [];

    const base: CommandData = [
      { type: "group", label: "Pages", items: pages },
      { type: "group", label: "Actions", items: actions },
    ];
    const group = (label: string, list: CommandDataItem[]): CommandData =>
      list.length ? [{ type: "group", label, items: list }] : [];
    const all: CommandData = [
      ...base,
      ...group("States", states),
      ...group("Operators", operators),
      ...group("Places", places),
      ...group("Routes", routes),
      ...group("Hubs", hubs),
    ];
    return { items: all, emptyItems: base, entries };
  }, [index, query]);

  async function run(value: string) {
    if (value === COPY_LINK) {
      try {
        await navigator.clipboard.writeText(window.location.href);
        setNotice("Link copied.");
        await wait(700);
        setOpen(false);
      } catch {
        setNotice("Could not copy the link. Copy it from the address bar instead.");
      }
      return;
    }
    if (value.startsWith(THEME_PREFIX)) {
      const next = value.slice(THEME_PREFIX.length);
      if (isColorScheme(next)) colorScheme.set(next);
      setOpen(false);
      return;
    }
    // Pages and hubs render as links, which navigate on their own.
    setOpen(false);
  }

  function renderItems(data: CommandData): ReactNode {
    return data.map((entry) => {
      if (typeof entry === "string") return null;
      if ("type" in entry) {
        if (entry.type !== "group") return null;
        return (
          <CommandGroup key={entry.label}>
            <CommandGroupLabel>{entry.label}</CommandGroupLabel>
            {renderItems(entry.items as CommandData)}
          </CommandGroup>
        );
      }
      const meta = entries.get(entry.value);
      if (!meta) return null;
      const common = { value: entry.value, label: entry.label, keywords: entry.keywords };
      if (meta.kind === "action") {
        const current = entry.value === `${THEME_PREFIX}${scheme}`;
        return (
          <CommandItem key={entry.value} {...common}>
            <CommandItemIcon>
              <ActionIcon value={entry.value} />
            </CommandItemIcon>
            <span className="min-w-0 flex-1">{meta.label}</span>
            {current ? <span className="note text-ink-3">In use</span> : null}
          </CommandItem>
        );
      }
      const link = <Link href={entry.value} prefetch={false} />;
      if (meta.kind === "page") {
        return (
          <CommandItem key={entry.value} {...common} render={link}>
            <CommandItemIcon>
              <PageIcon />
            </CommandItemIcon>
            <span className="min-w-0 flex-1">{meta.label}</span>
          </CommandItem>
        );
      }
      if (meta.kind === "filter") {
        return (
          <CommandItem key={entry.value} {...common} render={link}>
            <CommandItemIcon>
              <FilterIcon />
            </CommandItemIcon>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{meta.label}</span>
              <span className="block truncate text-sm text-ink-2">{meta.count}</span>
            </span>
          </CommandItem>
        );
      }
      if (meta.kind === "route") {
        return (
          <CommandItem key={entry.value} {...common} render={link}>
            <CommandItemIcon>
              <RouteIcon />
            </CommandItemIcon>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{meta.route.name}</span>
              {meta.route.qualifier ? (
                <span className="block truncate text-sm text-ink-2">{meta.route.qualifier}</span>
              ) : null}
            </span>
          </CommandItem>
        );
      }
      const { hub } = meta;
      const open = hub.status === "open";
      return (
        <CommandItem key={entry.value} {...common} render={link}>
          <CommandItemIcon>
            {/* Hubs being built or announced are hollow lamps. */}
            <span
              aria-hidden
              className={cx(
                "block size-2.5",
                open
                  ? "bg-hd shadow-[0_0_10px_1px_color-mix(in_oklab,var(--hd)_45%,transparent)]"
                  : "border-[1.5px] border-hd",
              )}
            />
          </CommandItemIcon>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-medium">{entry.label}</span>
            <span className="block truncate text-sm text-ink-2">
              {hub.city}, {hub.state}
            </span>
          </span>
          <span className="note shrink-0 text-right leading-relaxed text-ink-3 max-sm:hidden">
            {STATUS_LABEL[hub.status]}
            {hub.confidence === "reported" ? ", reported" : ""}
            <span className="block">{ACCESS_LABEL[hub.access]}</span>
          </span>
        </CommandItem>
      );
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) {
          setNotice("");
          setQuery("");
          load();
        }
      }}
    >
      <DialogTrigger
        shortcut={hydrated ? "mod+k" : undefined}
        className={cx(
          "inline-flex h-10 w-full rounded-md bg-paper cursor-pointer items-center gap-2.5 border border-line-strong px-2.5 text-sm text-ink-2 transition-colors hover:border-ink-3 hover:text-ink data-open:border-ink-3 max-lg:w-auto",
          className,
        )}
      >
        <SearchIcon />
        <span className="text-left whitespace-nowrap max-[350px]:sr-only">
          Search<span className="max-lg:sr-only"> hubs, cities, routes</span>
        </span>
        {hydrated ? <DialogShortcut className="ml-auto max-lg:hidden" /> : null}
      </DialogTrigger>
      <DialogBackdrop />
      <DialogContent className="mt-[min(12vh,7rem)] mb-auto [--dialog-height:38rem] [--dialog-width:42rem]">
        <DialogTitle className="sr-only">Search {SITE.name}</DialogTitle>
        <DialogDescription className="sr-only">
          Jump to a hub, an interstate or a page, list the hubs in a state, run by an operator or near a
          place, or run an action.
        </DialogDescription>
        <Command
          items={items}
          emptyItems={emptyItems}
          filter={(item, typed) => matchScore(typed, item.label, item.keywords)}
          // Controlled, so the places that match a query arrive with it and can take the highlight.
          query={query}
          onQueryChange={(next) => setQuery(next)}
          status={status}
          onAction={run}
          className="flex min-h-0 flex-1 flex-col"
        >
          {/* A function child: the list below is a styled wrapper, which Command
              doesn't recognise as its list, and would render a default one beside it. */}
          {() => (
            <>
              <div className="flex items-center gap-3 border-b border-line-strong px-4">
                <SearchIcon className="text-ink-3" />
                <CommandInput
                  aria-label="Search hubs, places and interstates"
                  placeholder="Hub, operator, city, state or I-10"
                />
              </div>
              <CommandStatus className={(state) => (state.status === "idle" ? "sr-only" : undefined)}>
                {(state) =>
                  state.loading
                    ? "Loading hubs."
                    : state.status === "error"
                      ? "Could not load the hubs. Pages and actions still work; close and reopen to try again."
                      : plural(state.count, "result")
                }
              </CommandStatus>
              <CommandEmpty>
                {(state) => (state.empty && !state.loading ? `Nothing matches “${state.query}”.` : null)}
              </CommandEmpty>
              <CommandList aria-label="Results">{(state) => renderItems(state.items)}</CommandList>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-line-strong px-4 py-2.5 text-ink-3 max-sm:has-[[role=status]:empty]:hidden">
                <span className="note max-sm:hidden">Arrow keys to move</span>
                <span className="note max-sm:hidden">Enter to open</span>
                <span className="note max-sm:hidden">Esc to clear or close</span>
                <span role="status" aria-live="polite" className="ml-auto text-sm text-ink">
                  {notice}
                </span>
              </div>
            </>
          )}
        </Command>
      </DialogContent>
    </Dialog>
  );
}

function SearchIcon({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 16 16"
      className={cx("size-4 shrink-0", className)}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
    >
      <circle cx="7" cy="7" r="4.75" />
      <path d="M10.5 10.5 14 14" />
    </svg>
  );
}

/** A pin: the front page with a filter set. */
function FilterIcon() {
  return (
    <svg aria-hidden viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M8 14.5s4.5-4.2 4.5-7.75a4.5 4.5 0 0 0-9 0C3.5 10.3 8 14.5 8 14.5z" />
      <circle cx="8" cy="6.75" r="1.6" />
    </svg>
  );
}

function RouteIcon() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
    >
      <path d="M5.5 14 7 2M10.5 14 9 2M8 3.5V5M8 7v2M8 11v2" />
    </svg>
  );
}

function PageIcon() {
  return (
    <svg aria-hidden viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M3.5 1.75h6l3 3v9.5h-9z" />
      <path d="M9.5 1.75v3h3" />
    </svg>
  );
}

function ActionIcon({ value }: { value: string }) {
  if (value === COPY_LINK) {
    return (
      <svg
        aria-hidden
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      >
        <path d="M6.5 9.5 9.5 6.5" />
        <path d="M7 4.5 8.5 3a2.5 2.5 0 0 1 3.5 3.5L10.5 8" />
        <path d="M9 11.5 7.5 13A2.5 2.5 0 0 1 4 9.5L5.5 8" />
      </svg>
    );
  }
  return <SchemeIcon value={value.slice(THEME_PREFIX.length)} />;
}
