"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { colorScheme, COLOR_SCHEMES, isColorScheme } from "@/components/theme/color-scheme";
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
import { formatPower, plural } from "@/lib/format";
import {
  matchScore,
  siteHref,
  siteKeywords,
  stateHref,
  stateKeywords,
  type SearchIndex,
  type SearchSite,
  type SearchState,
} from "@/lib/search-index";
import { NAV, SITE } from "@/lib/site";

/** Words a page can be found by besides its name. */
const PAGE_KEYWORDS: Record<string, string[]> = {
  "/": ["home", "front page", "summary", "counts"],
  "/map": ["interactive", "find", "nearby", "list of sites"],
  "/states": ["by state", "ranking", "compare"],
  "/methodology": ["method", "how", "definitions", "sources", "afdc", "vehicle class"],
  "/data": ["download", "csv", "json", "api", "export", "snapshot"],
};

const COPY_LINK = "action:copy-link";
const THEME_PREFIX = "action:theme:";

type Entry =
  | { kind: "page"; label: string }
  | { kind: "action"; label: string }
  | { kind: "state"; state: SearchState }
  | { kind: "site"; site: SearchSite };

let request: Promise<SearchIndex> | undefined;

/** Fetches the palette's index once per page load; a failure can be retried by reopening. */
function loadIndex(): Promise<SearchIndex> {
  request ??= fetch("/search-index.json").then((response) => {
    if (!response.ok) throw new Error(`Search index: ${response.status}`);
    return response.json() as Promise<SearchIndex>;
  });
  request.catch(() => (request = undefined));
  return request;
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function themeLabel(value: string): string {
  if (value === "system") return "Use the system theme";
  return `Use the ${value} theme`;
}

/**
 * The site's command palette: a Dialog holding a Command. Opens with
 * Cmd/Ctrl+K or the header's Search button, and jumps to any page, any
 * state or any site federal records mark for trucks, or runs an action.
 * States and sites load from /search-index.json the first time it opens.
 */
export function CommandMenu({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState<SearchIndex | null>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const [notice, setNotice] = useState("");
  const scheme = usePreference(colorScheme).value;

  function load() {
    if (index) return;
    setStatus("loading");
    loadIndex().then(
      (next) => {
        setIndex(next);
        setStatus("idle");
      },
      () => setStatus("error"),
    );
  }

  const { items, emptyItems, entries } = useMemo(() => {
    const entries = new Map<string, Entry>();
    const pages: CommandDataItem[] = NAV.map((item) => {
      entries.set(item.href, { kind: "page", label: item.label });
      return { value: item.href, label: item.label, keywords: PAGE_KEYWORDS[item.href] };
    });
    const actions: CommandDataItem[] = [
      ...COLOR_SCHEMES.map(({ value }) => ({
        value: `${THEME_PREFIX}${value}`,
        label: themeLabel(value),
        keywords: ["theme", "appearance", "color scheme", value === "dark" ? "night" : "day"],
      })),
      { value: COPY_LINK, label: "Copy the link to this page", keywords: ["share", "url", "address"] },
    ];
    for (const action of actions) entries.set(action.value, { kind: "action", label: action.label });

    const states: CommandDataItem[] = (index?.states ?? []).map((state) => {
      const value = stateHref(state.code);
      entries.set(value, { kind: "state", state });
      return { value, label: state.name, keywords: stateKeywords(state) };
    });
    const sites: CommandDataItem[] = (index?.sites ?? []).map((site) => {
      const value = siteHref(site.id);
      entries.set(value, { kind: "site", site });
      return { value, label: site.name, keywords: siteKeywords(site) };
    });

    const base: CommandData = [
      { type: "group", label: "Pages", items: pages },
      { type: "group", label: "Actions", items: actions },
    ];
    const all: CommandData = [
      ...base,
      ...(states.length ? [{ type: "group" as const, label: "States", items: states }] : []),
      ...(sites.length ? [{ type: "group" as const, label: "Sites marked for trucks", items: sites }] : []),
    ];
    return { items: all, emptyItems: base, entries };
  }, [index]);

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
    // Pages, states and sites render as links, which navigate on their own.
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
            {current ? <span className="text-sm text-ink-3">In use</span> : null}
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
      if (meta.kind === "state") {
        const { state } = meta;
        return (
          <CommandItem key={entry.value} {...common} render={link}>
            <CommandItemIcon>
              <span className="num text-[0.6875rem] font-bold">{state.code}</span>
            </CommandItemIcon>
            <span className="min-w-0 flex-1">{state.name}</span>
            <span className="num text-sm text-ink-3">
              {state.openTruckSites
                ? `${plural(state.openTruckSites, "open site")} marked for trucks`
                : "No open sites marked for trucks"}
            </span>
          </CommandItem>
        );
      }
      const { site } = meta;
      const heavy = site.vehicleClass === "HD";
      const planned = site.status !== "E";
      return (
        <CommandItem key={entry.value} {...common} render={link}>
          <CommandItemIcon>
            <span
              aria-hidden
              className={cx(
                "block rounded-full",
                heavy ? "size-3" : "size-2.5",
                planned
                  ? cx("border-2 bg-paper", heavy ? "border-hd" : "border-md")
                  : heavy
                    ? "bg-hd"
                    : "bg-md",
              )}
            />
          </CommandItemIcon>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-semibold">{site.name}</span>
            <span className="num block truncate text-sm text-ink-2">
              {site.city}, {site.state}. {site.network}. {formatPower(site.maxKw)}, {plural(site.ports, "fast port")}.
            </span>
          </span>
          <span className="hidden shrink-0 text-right text-sm text-ink-3 sm:block">
            {heavy ? "Heavy-duty" : "Medium-duty"}
            <span className="block">
              {site.status === "E" ? "Open" : site.status === "P" ? "Planned" : "Temporarily unavailable"}
            </span>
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
          load();
        }
      }}
    >
      <DialogTrigger
        shortcut="mod+k"
        className={cx(
          "inline-flex h-9 cursor-default items-center gap-2 border border-line px-2.5 text-sm text-ink-2 hover:border-line-strong hover:text-ink data-open:text-ink",
          className,
        )}
      >
        <SearchIcon />
        <span className="max-sm:sr-only">Search</span>
        <DialogShortcut className="max-sm:hidden" />
      </DialogTrigger>
      <DialogBackdrop />
      <DialogContent className="mt-[min(12vh,7rem)] mb-auto w-[min(40rem,calc(100%-1.5rem))] max-h-[min(36rem,calc(100dvh-4rem))]">
        <DialogTitle className="sr-only">Search {SITE.name}</DialogTitle>
        <DialogDescription className="sr-only">
          Jump to a page, a state or a site that federal records mark for trucks, or run an action.
        </DialogDescription>
        <Command
          items={items}
          emptyItems={emptyItems}
          filter={(item, query) => matchScore(query, item.label, item.keywords)}
          status={status}
          onAction={run}
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="flex items-center gap-3 border-b border-line px-4">
            <SearchIcon className="text-ink-3" />
            <CommandInput
              aria-label="Search pages, states and sites"
              placeholder="Search pages, states and sites"
            />
          </div>
          <CommandStatus className={(state) => (state.status === "idle" ? "sr-only" : undefined)}>
            {(state) =>
              state.loading
                ? "Loading states and sites."
                : state.status === "error"
                  ? "Could not load states and sites. Pages and actions still work; close and reopen to try again."
                  : plural(state.count, "result")
            }
          </CommandStatus>
          <CommandEmpty>
            {(state) =>
              state.empty && !state.loading ? `Nothing matches “${state.query}”.` : null
            }
          </CommandEmpty>
          <CommandList aria-label="Results">{(state) => renderItems(state.items)}</CommandList>
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-line px-4 py-2 text-xs text-ink-3">
            <span>Arrow keys move, Enter opens, Escape closes.</span>
            <span role="status" aria-live="polite" className="text-ink-2">
              {notice}
            </span>
          </div>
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
      <svg aria-hidden viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
        <path d="M6.5 9.5 9.5 6.5" />
        <path d="M7 4.5 8.5 3a2.5 2.5 0 0 1 3.5 3.5L10.5 8" />
        <path d="M9 11.5 7.5 13A2.5 2.5 0 0 1 4 9.5L5.5 8" />
      </svg>
    );
  }
  if (value.endsWith("light")) {
    return (
      <svg aria-hidden viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
        <circle cx="8" cy="8" r="3" />
        <path d="M8 1.5v1.5M8 13v1.5M1.5 8H3M13 8h1.5M3.4 3.4l1 1M11.6 11.6l1 1M3.4 12.6l1-1M11.6 4.4l1-1" />
      </svg>
    );
  }
  if (value.endsWith("dark")) {
    return (
      <svg aria-hidden viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round">
        <path d="M13.5 9.5A5.75 5.75 0 0 1 6.5 2.5a5.75 5.75 0 1 0 7 7z" />
      </svg>
    );
  }
  return (
    <svg aria-hidden viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round">
      <rect x="1.75" y="2.75" width="12.5" height="8.5" />
      <path d="M5.5 13.75h5M8 11.25v2.5" />
    </svg>
  );
}
