"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Button, buttonClass } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectItemIndicator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Toggle, ToggleGroup } from "@/components/ui/toggle";
import { Term } from "@/components/shell/term";
import { cx } from "@/lib/cx";
import { formatNumber, formatPower, plural } from "@/lib/format";
import {
  choicesMatch,
  CLEAR,
  explorerHref,
  exportParams,
  POWER_CHOICES,
  readExplorer,
  type Explorer,
} from "@/lib/hubs/explorer";
import { isFilterId } from "@/lib/hubs/filter";
import { ACCESS_LABEL } from "@/lib/hubs/labels";
import { findPlace, NEAR_MILES, type NearPlace } from "@/lib/hubs/places";
import { HUB_ACCESS, type HubAccess } from "@/lib/hubs/types";
import {
  activeShow,
  EMPTY_VIEW,
  narrow,
  operatorName,
  operatorOptions,
  showCounts,
  stateOptions,
  type ViewOption,
} from "@/lib/hubs/view";
import { loadSearchIndex } from "@/lib/search-index";
import type { BoardRow } from "./board-types";
import { Summary } from "./summary";
import { HubMap } from "./hub-map";
import { HubDirectory, Comparison } from "./directory";

interface Props {
  rows: BoardRow[];
  base: string;
}
const INITIAL: Explorer = { ...EMPTY_VIEW, ...CLEAR, sort: "size", compare: [] };

export function HubBoardFromUrl(props: Props) {
  const params = useSearchParams();
  const view = readExplorer(params, new Set(props.rows.map((row) => row.slug)));
  return <HubBoard {...props} view={view} />;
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
      <SelectTrigger aria-label={label} className={cx("h-10 bg-panel text-sm", value && "border-ink-3")}>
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
            {option.count >= 0 && <span className="num text-ink-3">{formatNumber(option.count)}</span>}
            <SelectItemIndicator className="ml-0" />
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

const PHASES = [
  ["open", "Open"],
  ["building", "Being built"],
  ["announced", "Announced"],
  ["all", "All"],
] as const;
const SORT = [
  { value: "name", label: "Name" },
  { value: "power", label: "Highest power" },
  { value: "review", label: "Latest review" },
].map((option) => ({ ...option, count: -1 }));
const choiceStyle =
  "focus-visible:outline-md inline-flex min-h-10 items-center justify-center rounded-md border border-line-strong px-3 text-sm font-medium max-sm:px-2 max-sm:text-[13px] text-ink-2 hover:text-ink hover:border-ink-3 data-pressed:border-hd data-pressed:bg-hd/10 data-pressed:text-hd";

export function HubBoard({ rows, base, view = INITIAL }: Props & { view?: Explorer }) {
  const near = useNearPlace(view.near);
  const place = near.place;
  const placeMissing = !!view.near && !place;
  const operator = operatorName(rows, view.operator);
  const scope = { state: view.state, operator, place };
  const subset = placeMissing ? [] : rows.filter((row) => choicesMatch(row, view));
  const counts = showCounts(subset, scope);
  const show = activeShow(view, counts);
  const shown = narrow(subset, scope, show);
  if (!place) {
    if (view.sort === "power") shown.sort((a, b) => (b.item.topKw ?? 0) - (a.item.topKw ?? 0));
    if (view.sort === "name") shown.sort((a, b) => a.item.name.localeCompare(b.item.name));
    if (view.sort === "review") shown.sort((a, b) => b.item.checked.localeCompare(a.item.checked));
  }
  const selected = view.compare.flatMap((slug) => rows.filter((row) => row.slug === slug));
  const [highlight, setHighlight] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<boolean | null>(null);
  const extras = [view.access, view.through, view.megawatt, view.confirmed, view.power].filter(
    Boolean,
  ).length;
  const showMore = expanded ?? extras > 0;
  const filtered = !!(extras || view.state || view.operator || view.near || view.show);
  const name = place ? place.name + ", " + place.state : null;
  const states = stateOptions(subset, scope, view.show);
  const operators = operatorOptions(subset, scope, view.show);
  const withoutAccess = narrow(
    rows.filter((row) => choicesMatch(row, { ...view, access: null })),
    scope,
    show,
  );
  const access = HUB_ACCESS.map((value) => ({
    value,
    label: ACCESS_LABEL[value],
    count: withoutAccess.filter(({ item }) => item.accessCode === value).length,
  }));
  const powers = POWER_CHOICES.map((value) => ({
    value: String(value),
    label: formatPower(value) + "+",
    count: -1,
  }));
  const displayed = shown.map((entry) => entry.item);
  const reported = displayed.filter((row) => row.reported).length;
  const confirmed = displayed.length - reported;
  const stateCount = new Set(displayed.map((row) => row.state)).size;
  const split = PHASES.find((option) => option[0] === show)?.[1];
  const share = new URL(explorerHref(view), base).href;
  const query = exportParams({ ...view, operator }, show).toString();
  const csv = "/api/v1/hubs.csv?" + query;
  const summary = (
    <Summary
      rows={displayed}
      view={{ ...view, operator }}
      place={name}
      share={new URL(explorerHref({ ...view, compare: [] }), base).href}
      query={query}
    />
  );
  function change(patch: Partial<Explorer>) {
    const href = explorerHref({ ...view, ...patch });
    if (href !== window.location.pathname + window.location.search) window.history.pushState(null, "", href);
  }
  function toggle(slug: string) {
    change({
      compare: view.compare.includes(slug)
        ? view.compare.filter((item) => item !== slug)
        : [...view.compare, slug],
    });
  }
  const empty =
    near.status === "loading"
      ? "Finding the place…"
      : near.status === "failed"
        ? "Could not load places. Reload to try again."
        : near.status === "unknown"
          ? "No matching place near a hub."
          : "No hubs match these filters.";
  const mapKey = explorerHref({ ...view, compare: [], sort: "size" });
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-3 print:hidden">
        <ToggleGroup
          aria-label="Hub status"
          deselectable={false}
          value={[show]}
          variant="chips"
          className="grid! w-full grid-cols-4 gap-1! rounded-lg border border-line-strong bg-panel p-1 sm:flex! sm:w-auto"
          onValueChange={([value]) => {
            if (isFilterId(value)) change({ show: value });
          }}
        >
          {PHASES.map(([phase, label]) => (
            <Toggle
              key={phase}
              value={phase}
              variant="chips"
              className="group flex-col-reverse gap-0! rounded-md border-0! bg-transparent! px-0! text-[12px]! text-ink-2! hover:bg-land! data-pressed:bg-land! data-pressed:text-ink! max-[380px]:text-[10px]! sm:flex-row sm:gap-2! sm:px-4! sm:text-[15px]!"
            >
              {label}
              <span className="num text-base font-semibold tracking-tight text-ink group-data-pressed:text-hd sm:text-lg">
                {counts[phase]}
              </span>
            </Toggle>
          ))}
        </ToggleGroup>
        <div className="ml-auto hidden flex-wrap items-center gap-2 lg:flex">
          {summary}
          <CopyButton
            label="Copy filtered view link"
            key={share}
            text={share}
            caption="Copy link"
            manualFallback
            className="h-10!"
          />
          {!!shown.length && (
            <a className={buttonClass("outline")} href={csv} download>
              <svg
                className="size-4"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                aria-hidden
              >
                <path d="M8 1v9m-4-4 4 4 4-4M2 10v4h12v-4" />
              </svg>
              Download CSV
            </a>
          )}
        </div>
        <div className="flex w-full flex-wrap items-center gap-2">
          <div className="grid min-w-0 flex-1 basis-[calc(100%-6rem)] grid-cols-2 gap-2 sm:flex-none sm:grid-cols-[10rem_12rem]">
            <Picker
              label="State"
              all="States"
              value={view.state}
              options={states}
              onChange={(state) => change({ state })}
            />
            <Picker
              label="Operator"
              all="Operators"
              value={operator}
              options={operators}
              onChange={(operator) => change({ operator })}
            />
          </div>
          <Button
            className="px-2! sm:px-4! xl:hidden"
            aria-expanded={showMore}
            aria-controls="fleet-filters"
            onClick={() => setExpanded(!showMore)}
          >
            <svg
              viewBox="0 0 20 20"
              className="size-4"
              stroke="currentColor"
              fill="none"
              strokeWidth="1.6"
              aria-hidden
            >
              <path d="M2 6h4m4 0h8M2 14h8m4 0h4" />
              <circle cx="8" cy="6" r="2" />
              <circle cx="12" cy="14" r="2" />
            </svg>
            <span className={cx(extras > 0 && "max-[430px]:sr-only")}>Filters</span>
            {extras ? <span className="text-hd">{extras}</span> : null}
          </Button>
          <div
            id="fleet-filters"
            className={cx(
              "w-full flex-wrap items-center gap-2 xl:flex xl:w-auto",
              showMore ? "flex" : "hidden",
            )}
          >
            <div className="grid w-full grid-cols-2 gap-2 sm:w-auto sm:grid-cols-[11rem_9rem]">
              <Picker
                label="Access"
                all="All access types"
                value={view.access}
                options={access}
                onChange={(access) => change({ access: access as HubAccess | null })}
              />
              <Picker
                label="Minimum stated power"
                all="Any power"
                value={view.power ? String(view.power) : null}
                options={powers}
                onChange={(power) => change({ power: power ? Number(power) : null })}
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                className={choiceStyle}
                aria-pressed={view.through}
                data-pressed={view.through ? "" : undefined}
                onClick={() => change({ through: !view.through })}
              >
                Pull-through
              </Button>
              <Button
                className={choiceStyle}
                title="MCS plugs available beyond the Tesla Semi network. Account and reservation rules still apply."
                aria-pressed={view.megawatt}
                data-pressed={view.megawatt ? "" : undefined}
                onClick={() => change({ megawatt: !view.megawatt })}
              >
                MCS, any make
              </Button>
              <Button
                className={choiceStyle}
                aria-pressed={view.confirmed}
                data-pressed={view.confirmed ? "" : undefined}
                onClick={() => change({ confirmed: !view.confirmed })}
              >
                Confirmed only
              </Button>
            </div>
          </div>
          {extras > 0 && !showMore && (
            <span className="min-w-0 flex-1 basis-[calc(100%-5rem)] text-xs text-ink-2 sm:basis-auto xl:hidden">
              {[
                view.access && ACCESS_LABEL[view.access],
                view.power && formatPower(view.power) + "+",
                view.through && "Pull-through",
                view.megawatt && "MCS, any make",
                view.confirmed && "Confirmed only",
              ]
                .filter(Boolean)
                .join(", ")}
            </span>
          )}
          {filtered && (
            <Button
              variant="quiet"
              size="sm"
              className="ml-auto underline sm:ml-0"
              onClick={() => {
                change({ ...INITIAL, compare: view.compare });
                setExpanded(false);
              }}
            >
              Reset
            </Button>
          )}
        </div>
        {view.near && (
          <div className="flex items-center gap-3 text-sm">
            Within {NEAR_MILES} miles of {name ?? view.near}{" "}
            <Button size="sm" onClick={() => change({ near: null })}>
              Remove
            </Button>
          </div>
        )}
      </div>
      {selected.length > 1 && (
        <div id="comparison" className="scroll-mt-4">
          <Comparison rows={selected} clear={() => change({ compare: [] })} remove={toggle} share={share} />
        </div>
      )}
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.22fr)_minmax(0,1fr)]">
        <div className="min-w-0 lg:sticky lg:top-4 print:static">
          <div
            className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-1 text-sm text-ink-2"
            aria-live="polite"
            aria-atomic
          >
            {displayed.length > 0 ? (
              <>
                <span className="font-medium text-ink">
                  {plural(displayed.length, "hub")} in {plural(stateCount, "state")}
                </span>
                <span>
                  {confirmed} confirmed by operators or hosts
                  {reported > 0 && (
                    <>
                      , <Term id="reported">{reported} reported</Term>
                    </>
                  )}
                </span>
              </>
            ) : (
              <span>{empty}</span>
            )}
          </div>
          <HubMap key={mapKey} rows={displayed} highlight={highlight} />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-1 lg:hidden print:hidden">
            {summary}
            <CopyButton
              key={share}
              text={share}
              label="Copy filtered view link"
              caption="Copy link"
              manualFallback
              className="h-9!"
            />
            {!!shown.length && (
              <a href={csv} download className={buttonClass("outline", "sm") + " h-9!"}>
                CSV
              </a>
            )}
          </div>
        </div>
        <div className="min-w-0 overflow-hidden rounded-xl border border-line-strong bg-panel">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-strong px-4 py-3 sm:px-5">
            <h2 className="text-lg font-semibold tracking-tight">
              {show === "building" ? "Hubs being built" : split + " hubs"}
            </h2>
            {name ? (
              <span className="note">Nearest first</span>
            ) : (
              <div className="w-42 print:hidden">
                <Picker
                  label="Sort hubs"
                  all="Most chargers"
                  options={SORT}
                  value={view.sort === "size" ? null : view.sort}
                  onChange={(sort) => change({ sort: (sort ?? "size") as Explorer["sort"] })}
                />
              </div>
            )}
          </div>
          {shown.length ? (
            <HubDirectory
              rows={shown}
              near={name}
              selected={view.compare}
              locate={setHighlight}
              toggle={toggle}
              showStatus={show === "all"}
            />
          ) : (
            <div className="space-y-3 p-5">
              <p>{empty}</p>
              {near.status !== "loading" && (
                <Button
                  onClick={() => {
                    change({ ...INITIAL, compare: view.compare });
                    setExpanded(false);
                  }}
                >
                  Clear filters
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
      {selected.length > 0 && (
        <div className="sticky bottom-3 z-20 mx-auto mt-3 flex w-fit max-w-full flex-wrap items-center gap-3 rounded-lg border border-ink-3 bg-panel p-2 pl-4 text-sm font-medium print:hidden">
          {selected.length === 1 ? (
            <span>Choose another hub to compare</span>
          ) : (
            <a className={buttonClass("solid", "sm")} href="#comparison">
              Compare {selected.length} hubs
            </a>
          )}
          <Button size="sm" variant="quiet" onClick={() => change({ compare: [] })}>
            Clear
          </Button>
        </div>
      )}
    </>
  );
}
