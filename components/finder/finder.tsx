"use client";

import "./finder.css";
import { useSearchParams } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Drawer, DrawerContent, DrawerHandle, DrawerTitle, type SnapPoint } from "@/components/ui/drawer";
import { createToaster, ToastRegion } from "@/components/ui/toast";
import type { Station } from "@/lib/data/types";
import {
  applyFilters,
  bestLoosening,
  describeFilters,
  facetCounts,
  loosen,
  REACH_NOUN,
} from "@/lib/finder/filter";
import type { Place } from "@/lib/finder/places";
import type { FinderMeta } from "@/lib/finder/server";
import { inBounds, sortSites, type Bounds } from "@/lib/finder/sort";
import {
  activeFilters,
  DEFAULT_FILTERS,
  parseState,
  pickFilters,
  stateQuery,
  type Filters,
  type FinderState,
  type SortKey,
} from "@/lib/finder/state";
import { toFinderSite, type FinderSite } from "@/lib/finder/types";
import { formatNumber, plural } from "@/lib/format";
import { useMediaQuery } from "@/lib/use-media-query";
import { ExportMenu } from "./export-menu";
import { FilterPanel, type FacetCounts } from "./filter-panel";
import { FinderMap, type FinderMapHandle, type MapMove } from "./finder-map";
import { PlaceSearch } from "./place-search";
import { SiteList } from "./site-list";
import { SiteSheet } from "./site-sheet";
import { useContextSites, useSavedSites, useTopOffset } from "./use-finder-data";

/** With every fast-charging site on, the list stops after this many rows and says so. */
const LIST_CAP = 200;
/** How much of the phone sheet shows at rest, in CSS pixels. Matches the first snap point. */
const SHEET_PEEK = 152;
/** Width of the details sheet on wide screens (26rem), in CSS pixels. */
const SHEET_WIDTH = 416;
const SNAP_POINTS: SnapPoint[] = [`${SHEET_PEEK}px`, 0.55, 1];

function boundsAround(sites: readonly FinderSite[]): Bounds | null {
  if (!sites.length) return null;
  let [west, south, east, north] = [180, 90, -180, -90];
  for (const site of sites) {
    west = Math.min(west, site.lng);
    east = Math.max(east, site.lng);
    south = Math.min(south, site.lat);
    north = Math.max(north, site.lat);
  }
  return [west, south, east, north];
}

/** One spelling for a query string, so the finder's own writes compare equal to what Next reports. */
function normalizeQuery(query: string): string {
  return new URLSearchParams(query).toString();
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/**
 * The map finder: filters, search and a list of the sites in view beside a
 * MapLibre map, with a details sheet for the selected site. Everything a
 * reader sets is written to the address bar, so any view can be shared.
 */
export function Finder({ stations, meta }: { stations: Station[]; meta: FinderMeta }) {
  const params = useSearchParams();
  const [state, setState] = useState<FinderState>(() => parseState(new URLSearchParams(params.toString())));
  // A link to /map with other settings, followed while already here, replaces the
  // filters and selection; the address bar updates the finder writes itself are ignored.
  const query = normalizeQuery(params.toString());
  const [seenQuery, setSeenQuery] = useState(query);
  const [written, setWritten] = useState(query);
  if (query !== seenQuery) {
    setSeenQuery(query);
    if (query !== written) {
      setWritten(query);
      setState((current) => ({ ...parseState(new URLSearchParams(query)), view: current.view }));
    }
  }
  const wide = useMediaQuery("(min-width: 1024px)", true);
  const root = useRef<HTMLDivElement>(null);
  const top = useTopOffset(root);
  const map = useRef<FinderMapHandle>(null);
  const [mapReady, setMapReady] = useState(false);
  const [move, setMove] = useState<MapMove | null>(null);
  const [hoveredId, setHoveredId] = useState<number | null>(null);
  const [snap, setSnap] = useState<SnapPoint>(SNAP_POINTS[0]);
  const [locating, setLocating] = useState(false);
  const [toaster] = useState(() => createToaster());
  const [records, setRecords] = useState(() => new Map<number, Station>());
  const { saved, toggle } = useSavedSites();

  const trucks = useMemo(() => stations.map(toFinderSite), [stations]);
  const stationById = useMemo(() => new Map(stations.map((station) => [station.id, station])), [stations]);
  const every = state.reach === "every";
  const context = useContextSites(every);
  const everyReady = context.status === "ready";

  const scope = useMemo(
    () => (every && everyReady ? [...trucks, ...context.sites] : trucks),
    [every, everyReady, trucks, context.sites],
  );
  const siteById = useMemo(() => {
    const byId = new Map<number, FinderSite>();
    for (const site of context.sites) byId.set(site.id, site);
    for (const record of records.values())
      if (!byId.has(record.id)) byId.set(record.id, toFinderSite(record));
    for (const site of trucks) byId.set(site.id, site);
    return byId;
  }, [trucks, context.sites, records]);
  const lookup = useCallback((id: number) => siteById.get(id), [siteById]);

  const { reach, minKw, connectors, status, network, state: region, saved: savedOnly } = state;
  const filters = useMemo<Filters>(
    () => ({ reach, minKw, connectors, status, network, state: region, saved: savedOnly }),
    [reach, minKw, connectors, status, network, region, savedOnly],
  );
  const matching = useMemo(() => applyFilters(scope, filters, saved), [scope, filters, saved]);
  const matchingTrucks = useMemo(() => matching.filter((site) => site.truck), [matching]);
  const matchingContext = useMemo(
    () => (every ? matching.filter((site) => !site.truck) : null),
    [every, matching],
  );

  const inView = useMemo(
    () => (move ? matching.filter((site) => inBounds(site, move.bounds)) : matching),
    [matching, move],
  );
  const sorted = useMemo(
    () => sortSites(inView, state.sort, move?.view ?? { lng: -96, lat: 38.5 }),
    [inView, state.sort, move],
  );
  const rows = useMemo(() => (every ? sorted.slice(0, LIST_CAP) : sorted), [every, sorted]);
  const numbers = useMemo(() => new Map(rows.map((site, index) => [site.id, index + 1])), [rows]);

  const counts: FacetCounts = useMemo(
    () => ({
      reach: {
        hd: trucks.filter((site) => site.vehicleClass === "HD").length,
        trucks: trucks.length,
        every: trucks.length + meta.contextCount,
      },
      networks: facetCounts(scope, filters, saved, "network"),
      states: facetCounts(scope, filters, saved, "state"),
      saved: saved.size,
    }),
    [trucks, meta.contextCount, scope, filters, saved],
  );

  const selected = state.site ? (siteById.get(state.site) ?? null) : null;
  const hovered = hoveredId ? (siteById.get(hoveredId) ?? null) : null;

  // Keep the address bar in step, a moment after the last change.
  useEffect(() => {
    const timer = setTimeout(() => {
      const query = stateQuery(state);
      const url = `${window.location.pathname}${query}`;
      if (url === `${window.location.pathname}${window.location.search}`) return;
      setWritten(normalizeQuery(query));
      window.history.replaceState(null, "", url);
    }, 250);
    return () => clearTimeout(timer);
  }, [state]);

  // Latest values for callbacks that run later, like an export waiting on names.
  const latest = useRef({ state, context, trucks, saved });
  useEffect(() => {
    latest.current = { state, context, trucks, saved };
  });

  const update = useCallback(
    (next: Partial<FinderState>) => setState((current) => ({ ...current, ...next })),
    [],
  );

  const notify = useCallback(
    (title: string, description?: string, type: "success" | "error" | "info" = "success") => {
      if (type === "error") toaster.error(title, { description });
      else if (type === "info") toaster.info(title, { description });
      else toaster.success(title, { description, duration: 3500 });
    },
    [toaster],
  );

  // On wide screens the details sheet covers the right of the map; center sites beside it.
  const sheetInset = wide ? SHEET_WIDTH : 0;

  const select = useCallback(
    (id: number | null, options: { fly?: boolean } = {}) => {
      update({ site: id });
      if (id && options.fly) {
        const site = siteById.get(id);
        if (site) map.current?.flyTo(site.lng, site.lat, undefined, sheetInset);
      }
      if (id && !wide) setSnap(SNAP_POINTS[0]);
    },
    [siteById, update, wide, sheetInset],
  );

  // Escape anywhere in the finder closes the details sheet, unless a field or popup used it first.
  const onKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      if (event.key !== "Escape" || event.defaultPrevented || !latest.current.state.site) return;
      const target = event.target as HTMLElement;
      if (target.closest("input, textarea, select, [role=menu], [role=listbox][data-slot$=content]")) return;
      update({ site: null });
    },
    [update],
  );

  const onMove = useCallback((next: MapMove) => {
    setMove(next);
    setState((current) => ({ ...current, view: next.view }));
  }, []);

  const onPlace = useCallback(
    (place: Place) => {
      map.current?.flyTo(place.lng, place.lat, place.zoom, latest.current.state.site ? sheetInset : 0);
      if (!wide) setSnap(SNAP_POINTS[0]);
    },
    [wide, sheetInset],
  );

  const nearMe = useCallback(() => {
    if (!("geolocation" in navigator)) {
      notify("This browser cannot share a location", "Search for a city or ZIP code instead.", "error");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false);
        const { longitude, latitude } = position.coords;
        map.current?.showUser(longitude, latitude);
        map.current?.flyTo(longitude, latitude, 9);
        update({ sort: "nearest" });
        if (!wide) setSnap(SNAP_POINTS[0]);
      },
      (error) => {
        setLocating(false);
        if (error.code === error.PERMISSION_DENIED) {
          notify(
            "Location is blocked for this site",
            "Allow it in your browser's site settings, or search for a city or ZIP code instead.",
            "error",
          );
        } else {
          notify("Your location could not be found", "Search for a city or ZIP code instead.", "error");
        }
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 },
    );
  }, [notify, update, wide]);

  const copyView = useCallback(async () => {
    const url = `${window.location.origin}${window.location.pathname}${stateQuery(latest.current.state)}`;
    if (await copyText(url)) notify("Link copied", url);
    else notify("The link could not be copied", "Copy it from the address bar instead.", "error");
  }, [notify]);

  // Every public site has its own page, so that is the link to share.
  const copySite = useCallback(
    async (id: number) => {
      const url = `${window.location.origin}/sites/${id}`;
      if (await copyText(url)) notify("Link copied", url);
      else notify("The link could not be copied", url, "error");
    },
    [notify],
  );

  const toggleSaved = useCallback(
    (id: number) => {
      const wasSaved = saved.has(id);
      if (!toggle(id))
        notify("This browser is not keeping saved sites", "Its storage may be turned off.", "error");
      else notify(wasSaved ? "Removed from saved sites" : "Saved in this browser");
    },
    [notify, saved, toggle],
  );

  const onRecord = useCallback((station: Station) => {
    setRecords((current) => (current.has(station.id) ? current : new Map(current).set(station.id, station)));
  }, []);

  // A shared link to one site, with no saved view, opens on that site.
  const [linkedView] = useState(() => state.view);
  const deepLinked = useRef(false);
  useEffect(() => {
    if (deepLinked.current || !mapReady || !selected || linkedView) return;
    deepLinked.current = true;
    map.current?.flyTo(selected.lng, selected.lat, 9, sheetInset);
  }, [mapReady, selected, linkedView, sheetInset]);

  const prepareExport = useCallback(async () => {
    const now = latest.current;
    if (now.state.reach !== "every" || now.context.named || now.context.namesFailed) {
      return applyFilters(
        now.state.reach === "every" ? [...now.trucks, ...now.context.sites] : now.trucks,
        pickFilters(now.state),
        now.saved,
      );
    }
    notify("Waiting for site names", "The download starts once they arrive.", "info");
    await new Promise<void>((resolve) => {
      const check = () =>
        latest.current.context.named || latest.current.context.namesFailed
          ? resolve()
          : setTimeout(check, 200);
      check();
    });
    const ready = latest.current;
    return applyFilters([...ready.trucks, ...ready.context.sites], pickFilters(ready.state), ready.saved);
  }, [notify]);

  // The sentence over the list: what is shown, always.
  const scopeTotal = counts.reach[state.reach] ?? 0;
  const described = describeFilters(filters);
  const narrowed = activeFilters(filters).some((key) => key !== "reach");
  const loading = every && !everyReady;
  const countLine = loading
    ? context.status === "error"
      ? "Every fast-charging site could not load."
      : "Loading every public fast-charging site."
    : `${narrowed ? `${formatNumber(matching.length)} of ` : ""}${plural(scopeTotal, "public site")} ${REACH_NOUN[state.reach]}${
        described.length ? `: ${described.join(", ")}` : ""
      }.`;
  const viewLine = loading || !move ? null : `${formatNumber(inView.length)} in this view.`;

  const loosening = useMemo(
    () => (matching.length ? null : bestLoosening(scope, filters, saved, every && everyReady)),
    [matching.length, scope, filters, saved, every, everyReady],
  );

  let empty: ReactNode = null;
  if (loading) {
    empty =
      context.status === "error" ? (
        <div className="px-4 py-6">
          <Button size="sm" onClick={context.retry}>
            Try again
          </Button>
        </div>
      ) : (
        <p className="px-4 py-6 text-sm text-ink-2">Loading the sites.</p>
      );
  } else if (!matching.length) {
    empty = (
      <div className="px-4 py-6">
        <p className="text-[0.9375rem] text-ink">No sites match these filters.</p>
        {loosening ? (
          <p className="mt-1 text-sm text-ink-2">
            {loosening.label} to see {plural(loosening.count, "site")}.
          </p>
        ) : null}
        <div className="mt-3 flex flex-wrap gap-2">
          {loosening ? (
            <Button size="sm" variant="solid" onClick={() => update(loosen(filters, loosening.key))}>
              {loosening.label}
            </Button>
          ) : null}
          <Button size="sm" onClick={() => update(DEFAULT_FILTERS)}>
            Reset the filters
          </Button>
        </div>
      </div>
    );
  } else if (!inView.length) {
    empty = (
      <div className="px-4 py-6">
        <p className="text-[0.9375rem] text-ink">
          None of the {plural(matching.length, "matching site")} {matching.length === 1 ? "is" : "are"} in
          this view.
        </p>
        <Button
          size="sm"
          variant="solid"
          className="mt-3"
          onClick={() => {
            const bounds = boundsAround(matching);
            if (bounds) map.current?.fitTo(bounds);
          }}
        >
          Show {matching.length === 1 ? "it" : "them"} on the map
        </Button>
      </div>
    );
  }

  const caption =
    every && sorted.length > LIST_CAP ? (
      <p className="px-4 py-4 text-sm text-ink-2">
        The list stops at the first {formatNumber(LIST_CAP)} of {formatNumber(sorted.length)} sites in this
        view, truck sites first. Zoom in to see the rest.
      </p>
    ) : every && everyReady && context.namesFailed ? (
      <p className="px-4 py-3 text-sm text-ink-2">
        The names of the other sites could not load. Open a site to see its federal record.
      </p>
    ) : every && everyReady && !context.named ? (
      <p className="px-4 py-3 text-sm text-ink-3">Loading site names.</p>
    ) : null;

  const setCount = activeFilters(filters).filter((key) => key !== "reach").length;
  const panel = (
    <div className="flex h-full min-h-0 flex-col">
      <div className="border-b border-line px-4 pt-3 pb-3">
        <PlaceSearch sites={scope} onSite={(site) => select(site.id, { fly: true })} onPlace={onPlace} />
        <div className="mt-3 flex items-start justify-between gap-3">
          <p className="num min-w-0 text-sm leading-snug text-ink-2" aria-live="polite">
            <span className="text-ink">{countLine}</span> {viewLine}
          </p>
          <div className="flex shrink-0 items-center gap-1.5">
            {activeFilters(filters).length ? (
              <Button size="sm" variant="quiet" onClick={() => update(DEFAULT_FILTERS)}>
                Reset
              </Button>
            ) : null}
            <ExportMenu
              count={loading ? 0 : matching.length}
              date={meta.date}
              prepare={prepareExport}
              onCopyLink={copyView}
              onDone={(message) => notify(message)}
            />
          </div>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <Collapsible defaultOpen={wide} className="border-b border-line-strong">
          <CollapsibleTrigger className="px-4 py-2.5 hover:bg-panel">
            <span className="note text-ink-2">Filters{setCount ? ` (${setCount} set)` : ""}</span>
          </CollapsibleTrigger>
          <CollapsiblePanel>
            <div className="border-t border-line">
              <FilterPanel filters={filters} counts={counts} onChange={update} />
            </div>
          </CollapsiblePanel>
        </Collapsible>
        <SiteList
          rows={loading ? [] : rows}
          numbers={numbers}
          selectedId={state.site}
          hoveredId={hoveredId}
          sort={state.sort}
          caption={caption}
          empty={empty}
          onSort={(sort: SortKey) => update({ sort })}
          onSelect={(id) => select(id, { fly: true })}
          onHover={setHoveredId}
        />
      </div>
    </div>
  );

  return (
    <div
      ref={root}
      onKeyDown={onKeyDown}
      className="relative h-[calc(100dvh-var(--finder-top))] min-h-[28rem] [--finder-top:6.5rem] lg:grid lg:grid-cols-[22rem_minmax(0,1fr)] lg:[--finder-top:0px] xl:grid-cols-[25rem_minmax(0,1fr)]"
      style={
        {
          "--finder-sheet-peek": `${SHEET_PEEK}px`,
          ...(top === null ? {} : { "--finder-top": `${top}px` }),
        } as CSSProperties
      }
    >
      <h1 className="sr-only">Map of truck charging sites</h1>
      {wide ? (
        <aside aria-label="Find sites" className="min-h-0 border-r border-line-strong">
          {panel}
        </aside>
      ) : null}

      <div className="relative h-full min-h-0">
        <FinderMap
          ref={map}
          trucks={matchingTrucks}
          context={matchingContext}
          selected={selected}
          hovered={hovered}
          numbers={numbers}
          initialView={state.view}
          bottomInset={wide ? 0 : SHEET_PEEK}
          lookup={lookup}
          onSelect={(id) => select(id, { fly: true })}
          onHover={setHoveredId}
          onMove={onMove}
          onReady={() => setMapReady(true)}
        />
        {!mapReady ? (
          <div className="pointer-events-none absolute inset-0 grid place-items-center">
            <p className="note border border-line-strong bg-panel px-3 py-2 text-ink-2" role="status">
              Loading the map
            </p>
          </div>
        ) : null}
        <div className="absolute top-3 left-3 flex flex-col items-start gap-2">
          <Button size="sm" className="bg-panel" onClick={nearMe} disabled={locating}>
            <svg
              aria-hidden
              viewBox="0 0 16 16"
              className="size-3.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            >
              <circle cx="8" cy="8" r="3.5" />
              <path d="M8 1v3M8 12v3M1 8h3M12 8h3" />
            </svg>
            {locating ? "Finding you" : "Near me"}
          </Button>
          {every && context.status === "loading" ? (
            <p className="note border border-line-strong bg-panel px-2.5 py-1.5 text-ink-2" role="status">
              Loading every fast-charging site
            </p>
          ) : null}
        </div>
        <Legend every={every} className={wide ? "bottom-3 left-3" : "top-14 left-3"} />
      </div>

      {!wide ? (
        <Drawer
          open
          dismissible={false}
          modal={false}
          side="bottom"
          snapPoints={SNAP_POINTS}
          snapPoint={snap}
          onSnapPointChange={(next) => setSnap(next)}
        >
          <DrawerContent
            initialFocus="none"
            className="h-[calc(100dvh-var(--finder-top))] border-t border-line-strong data-[side=bottom]:max-h-[calc(100dvh-var(--finder-top))]"
          >
            <DrawerHandle aria-label="Resize the list of sites" />
            <DrawerTitle className="sr-only">Find sites</DrawerTitle>
            <div className="min-h-0 flex-1">{panel}</div>
          </DrawerContent>
        </Drawer>
      ) : null}

      <SiteSheet
        id={state.site}
        known={state.site ? stationById.get(state.site) : undefined}
        wide={wide}
        saved={state.site ? saved.has(state.site) : false}
        onClose={() => update({ site: null })}
        onToggleSaved={toggleSaved}
        onCopyLink={copySite}
        onRecord={onRecord}
      />
      <ToastRegion toaster={toaster} aria-label="Notices" />
    </div>
  );
}

function Legend({ every, className }: { every: boolean; className: string }) {
  const items: { mark: string; label: string }[] = [
    { mark: "size-2.5 rounded-full bg-hd shadow-[0_0_6px_var(--hd)]", label: "Heavy-duty" },
    { mark: "size-3.5 rounded-full bg-hd shadow-[0_0_6px_var(--hd)]", label: "Heavy-duty, megawatt" },
    { mark: "size-2 rounded-full bg-md", label: "Medium-duty" },
    { mark: "size-2.5 rounded-full border-[1.5px] border-hd", label: "Planned" },
  ];
  if (every) items.push({ mark: "size-1 rounded-full bg-dust", label: "Any other fast charger" });
  return (
    <ul
      aria-label="Legend"
      className={`note absolute flex flex-col gap-1.5 border border-line-strong bg-panel px-3 py-2.5 text-ink-2 ${className}`}
    >
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-2.5">
          <span aria-hidden className="grid w-3.5 place-items-center">
            <span className={item.mark} />
          </span>
          {item.label}
        </li>
      ))}
    </ul>
  );
}
