"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectItemIndicator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Toggle, ToggleGroup } from "@/components/ui/toggle";
import { cx } from "@/lib/cx";
import { formatNumber } from "@/lib/format";
import { HUB_FILTERS, isFilterId, type FilterId } from "@/lib/hubs/filter";
import { findPlace, NEAR_MILES, type NearPlace } from "@/lib/hubs/places";
import {
  activeShow,
  apiParams,
  EMPTY_VIEW,
  narrow,
  operatorName,
  operatorOptions,
  parseView,
  showCounts,
  stateOptions,
  viewHref,
  type HubView,
  type Scope,
  type ViewOption,
} from "@/lib/hubs/view";
import { loadSearchIndex } from "@/lib/search-index";
import type { BoardRow } from "./board-types";
import { HubMap } from "./hub-map";
import { HubTable } from "./hub-table";
import { OperatorTally, YearTally } from "./hub-tallies";

/**
 * The board with the view the URL asks for. It reads the URL, so the page
 * prerenders the plain view as this component's Suspense fallback and the
 * browser swaps in the linked one.
 */
export function HubBoardFromUrl({ rows }: { rows: BoardRow[] }) {
  const view = parseView(useSearchParams());
  return <HubBoard rows={rows} view={view} />;
}

type PlaceState =
  { status: "none" | "loading" | "unknown" | "failed"; place: null } | { status: "found"; place: NearPlace };

/** The place `near` names, from the search index's places near a hub, fetched only when asked for. */
function useNearPlace(slug: string | null): PlaceState {
  const [found, setFound] = useState<{ slug: string; place: NearPlace | null; failed: boolean } | null>(null);
  useEffect(() => {
    if (!slug) return;
    let live = true;
    loadSearchIndex().then(
      (index) => live && setFound({ slug, place: findPlace(index.places, slug), failed: false }),
      () => live && setFound({ slug, place: null, failed: true }),
    );
    return () => {
      live = false;
    };
  }, [slug]);
  if (!slug) return { status: "none", place: null };
  if (!found || found.slug !== slug) return { status: "loading", place: null };
  if (found.place) return { status: "found", place: found.place };
  return { status: found.failed ? "failed" : "unknown", place: null };
}

type Edges = "start" | "end" | "both";

/* An alpha mask, not a color: it fades the chips themselves toward an edge with more of them past it. */
const FADE: Record<Edges, string> = {
  end: "max-sm:[mask-image:linear-gradient(to_right,black_calc(100%-3rem),transparent)]",
  start: "max-sm:[mask-image:linear-gradient(to_left,black_calc(100%-3rem),transparent)]",
  both: "max-sm:[mask-image:linear-gradient(to_right,transparent,black_3rem,black_calc(100%-3rem),transparent)]",
};

/**
 * Which edges of the sideways-scrolling row `ref` holds have more past them.
 * It starts at "end", what a phone sees before the page runs, and clears where
 * the row does not scroll or has reached that end. Call `measure` on scroll.
 */
function useScrollFade(ref: RefObject<HTMLElement | null>) {
  const [edges, setEdges] = useState<Edges | null>("end");
  const measure = useCallback(() => {
    const row = ref.current;
    if (!row) return;
    const more = row.scrollWidth - row.clientWidth;
    const start = more > 1 && row.scrollLeft > 1;
    const end = more > 1 && row.scrollLeft < more - 1;
    setEdges(start && end ? "both" : start ? "start" : end ? "end" : null);
  }, [ref]);
  useEffect(() => {
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [measure]);
  return { edges, measure };
}

/** Native history updates sync with useSearchParams, so the board follows the URL. */
function go(view: HubView) {
  const href = viewHref(view);
  if (href !== `${window.location.pathname}${window.location.search}`)
    window.history.pushState(null, "", href);
}

const ALL = "all";

/** A compact picker for one dimension of the view: every value with hubs, with counts, most first. */
function Picker({
  label,
  all,
  options,
  value,
  onChange,
}: {
  label: string;
  all: string;
  options: ViewOption[];
  value: string | null;
  onChange: (value: string | null) => void;
}) {
  const items = useMemo(
    () => [{ value: ALL, label: all }, ...options.map(({ value, label }) => ({ value, label }))],
    [all, options],
  );
  return (
    <Select
      items={items}
      value={value ?? ALL}
      onValueChange={(next) => onChange(!next || next === ALL ? null : (next as string))}
    >
      <SelectTrigger aria-label={label} className="h-11 bg-panel text-[0.9375rem] sm:w-48">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>
          <span className="flex-1">{all}</span>
          <SelectItemIndicator />
        </SelectItem>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            <span className={cx("min-w-0 flex-1 truncate", option.count === 0 && "text-ink-3")}>
              {option.label}
            </span>
            <span className="num text-ink-3">{formatNumber(option.count)}</span>
            <SelectItemIndicator className="ml-0" />
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** The filters, the list, the map and the two tallies, all showing the hubs the view keeps. */
export function HubBoard({ rows, view = EMPTY_VIEW }: { rows: BoardRow[]; view?: HubView }) {
  const near = useNearPlace(view.near);
  const place = near.status === "found" ? near.place : null;
  const operator = operatorName(rows, view.operator);
  const scope = useMemo<Scope>(() => ({ state: view.state, operator, place }), [view.state, operator, place]);
  // While the place loads, or when no place near a hub has that slug, the view keeps nothing.
  const placeMissing = view.near !== null && !place;

  const counts = useMemo(() => {
    const all = showCounts(rows, scope);
    if (!placeMissing) return all;
    return Object.fromEntries(Object.keys(all).map((id) => [id, 0])) as Record<FilterId, number>;
  }, [rows, scope, placeMissing]);
  const show = activeShow(view, counts);
  const active = HUB_FILTERS.find((item) => item.id === show) ?? HUB_FILTERS[0];

  // On a phone the chips scroll sideways; keep the pressed one in sight, without scrolling the page.
  const chips = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const pressed = chips.current?.querySelector<HTMLElement>("[data-pressed]");
    const row = pressed?.parentElement;
    if (!pressed || !row || row.scrollWidth <= row.clientWidth) return;
    const box = row.getBoundingClientRect();
    const chip = pressed.getBoundingClientRect();
    if (chip.left < box.left || chip.right > box.right) row.scrollLeft += chip.left - box.left - 20;
  }, [show]);
  const chipRow = useRef<HTMLDivElement>(null);
  const fade = useScrollFade(chipRow);

  const shown = useMemo(
    () => (placeMissing ? [] : narrow(rows, scope, show)),
    [rows, scope, placeMissing, show],
  );
  // Each state and operator carries the count the page would show with it chosen.
  const states = useMemo(() => stateOptions(rows, scope, view.show), [rows, scope, view.show]);
  const operators = useMemo(() => operatorOptions(rows, scope, view.show), [rows, scope, view.show]);
  // The tallies count open hubs in the view's state and place; the years also follow its operator.
  const openHere = placeMissing
    ? []
    : narrow(rows, { ...scope, operator: null }, "open").map((entry) => entry.item);
  const openShown = operator ? openHere.filter((row) => row.operator === operator) : openHere;

  const placeName = place ? `${place.name}, ${place.state}` : null;
  const csv = `/api/v1/hubs.csv?${apiParams(show, { state: view.state, operator, near: view.near }).toString()}`;
  const empty =
    near.status === "loading"
      ? "Finding the place."
      : near.status === "failed"
        ? "Could not load the places. Reload the page to try again."
        : near.status === "unknown"
          ? `No place within ${NEAR_MILES} miles of a hub goes by “${view.near}”.`
          : "No hub on the list fits these filters.";

  return (
    <>
      <div ref={chips} className="flex flex-col gap-3">
        <ToggleGroup
          variant="chips"
          aria-label="Show"
          value={[show]}
          deselectable={false}
          ref={chipRow}
          onScroll={fade.measure}
          // On a phone the chips scroll sideways, so the list starts on the first screen; a fade at an edge
          // says more chips lie that way.
          className={cx(
            "max-sm:-mx-5 max-sm:flex-nowrap max-sm:overflow-x-auto max-sm:px-5 max-sm:[scrollbar-width:none]",
            fade.edges && FADE[fade.edges],
          )}
          onValueChange={(value) => {
            const next = value[0];
            if (isFilterId(next) && next !== show) go({ ...view, show: next });
          }}
        >
          {HUB_FILTERS.map((item) => (
            <Toggle
              key={item.id}
              variant="chips"
              value={item.id}
              disabled={counts[item.id] === 0}
              className="group shrink-0"
            >
              {item.label}
              <span className="num text-ink-2 group-data-pressed:text-paper">
                {formatNumber(counts[item.id])}
              </span>
            </Toggle>
          ))}
        </ToggleGroup>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
            <Picker
              label="State"
              all="All states"
              options={states}
              value={view.state}
              onChange={(state) => go({ ...view, state })}
            />
            <Picker
              label="Operator"
              all="All operators"
              options={operators}
              value={operator}
              onChange={(next) => go({ ...view, operator: next })}
            />
          </div>
          {view.near ? (
            <div className="flex items-center gap-2.5">
              <span className="text-ink-2">
                Within {NEAR_MILES} miles of <span className="text-ink">{placeName ?? view.near}</span>
              </span>
              <Button
                variant="outline"
                size="sm"
                aria-label={`Remove ${placeName ?? "the place"}`}
                onClick={() => go({ ...view, near: null })}
              >
                Remove
              </Button>
            </div>
          ) : null}
          {shown.length ? (
            <a
              href={csv}
              download
              className="note ml-auto underline decoration-line-strong underline-offset-[0.2em] hover:decoration-ink"
            >
              Download {shown.length === 1 ? "this one" : `these ${formatNumber(shown.length)}`} as CSV
            </a>
          ) : null}
        </div>
      </div>

      {/* The list comes first, so a phone reaches it before the map; from lg up the map sits to its left. */}
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,8fr)]">
        <div className="min-w-0 lg:col-start-2 lg:row-start-1">
          <HubTable
            rows={shown}
            label={active.label}
            expected={show === "building" || show === "announced"}
            near={placeName}
            empty={empty}
            withStatus={show === "all"}
          />
        </div>
        <div className="flex min-w-0 flex-col gap-4 lg:col-start-1 lg:row-start-1">
          <HubMap rows={shown.map((entry) => entry.item)} />
          <OperatorTally
            rows={openHere}
            current={operator}
            hrefFor={(name) => viewHref({ ...view, operator: name })}
            onPick={(name) => go({ ...view, operator: name })}
          />
          <YearTally rows={openShown} />
        </div>
      </div>
    </>
  );
}
