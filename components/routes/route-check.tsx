"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { Term } from "@/components/shell/term";
import { Field, FieldLabel } from "@/components/ui/field";
import { NumberInput, NumberInputControl, NumberInputGroup } from "@/components/ui/number-input";
import { SegmentedControl, SegmentedItem } from "@/components/ui/segmented-control";
import {
  Select,
  SelectContent,
  SelectEmpty,
  SelectInput,
  SelectList,
  SelectItem,
  SelectItemIndicator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { cx } from "@/lib/cx";
import { formatDate, formatNumber, plural } from "@/lib/format";
import { SITE } from "@/lib/site";
import {
  allowanceNote,
  answerLabel,
  checkStretch,
  correctedSearch,
  defaultQuery,
  DRIVER_LABEL,
  DRIVERS,
  endsWithoutHub,
  MAX_RANGE,
  MIN_RANGE,
  noHubSentence,
  parseQuery,
  PLANNED_LABEL,
  PLANNED_PARAM,
  queryString,
  rangeDifference,
  RANGES,
  screenStops,
  stretchMiles,
  usableCounts,
  type Driver,
  type Leg,
  type Range,
  type RoutePlace,
  type StretchQuery,
} from "@/lib/hubs/routes";
import type { RouteCheckData, RouteHub } from "@/app/routes/_lib/queries";
import { StopsTable } from "./stops-table";
import { StretchesTable } from "./stretches-table";
import { StretchStrip, type StripLabel } from "./stretch-strip";

type Change = (next: StretchQuery) => void;

/** A segmented control that fills its row on a phone, with its choices in equal columns. */
const WHOLE_ROW = "grid! w-full grid-cols-3";

/** The name a leg end goes by in a sentence: the town of its hub, or the place the stretch starts or ends. */
function endName(leg: Leg<RouteHub>, side: "start" | "end", from: RoutePlace, to: RoutePlace): string {
  const stop = leg[side];
  if (!stop) return side === "start" ? from.name : to.name;
  const other = leg[side === "start" ? "end" : "start"];
  // Two hubs in one town would read "from Long Beach to Long Beach"; name the hubs instead.
  return other && other.hub.city === stop.hub.city ? stop.hub.name : stop.hub.city;
}

/**
 * Any whole number of miles, typed beside the three presses. The address
 * changes once the number is committed (Enter or leaving the box), not on
 * every keystroke; an empty box goes back to the range shown.
 */
function RangeInput({ range, onCommit }: { range: Range; onCommit: (range: Range) => void }) {
  const [draft, setDraft] = useState<number | null>(range);
  const [shown, setShown] = useState(range);
  if (shown !== range) {
    setShown(range);
    setDraft(range);
  }
  return (
    <NumberInput
      value={draft}
      min={MIN_RANGE}
      max={MAX_RANGE}
      step={1}
      largeStep={50}
      locale="en-US"
      onValueChange={(next) => setDraft(next)}
      onValueCommit={(next) => {
        if (next === null) setDraft(range);
        else if (next !== range) onCommit(Math.round(next));
      }}
    >
      <NumberInputGroup className="shrink-0 rounded-md">
        <NumberInputControl
          className="text-base"
          aria-label={`Truck range in miles, ${MIN_RANGE} to ${MAX_RANGE}`}
        />
        <span aria-hidden>mi</span>
      </NumberInputGroup>
    </NumberInput>
  );
}

function Controls({
  data,
  query,
  counts,
  onChange,
}: {
  data: RouteCheckData;
  query: StretchQuery;
  counts: Record<Driver, number>;
  onChange: Change;
}) {
  const items = useMemo(
    () => data.places.map((place) => ({ value: place.id, label: `${place.name}, ${place.state}` })),
    [data.places],
  );
  // Picking the other end's place swaps the two, so From and To never match.
  const setPlace = (side: "from" | "to", id: string) => {
    const other = side === "from" ? "to" : "from";
    onChange({ ...query, [side]: id, [other]: query[other] === id ? query[side] : query[other] });
  };
  const place = (side: "from" | "to") => (
    <Field className="flex min-w-0 flex-col gap-1.5">
      <FieldLabel>{side === "from" ? "From" : "To"}</FieldLabel>
      <Select
        items={items}
        value={query[side]}
        onValueChange={(next) => next && setPlace(side, next as string)}
      >
        <SelectTrigger className="h-10 text-[0.9375rem]">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectInput
            aria-label={side === "from" ? "Search starting points" : "Search destinations"}
            placeholder="City or state code"
            className="h-10 text-base!"
          />
          <SelectEmpty>No matching cities on {data.name}.</SelectEmpty>
          <SelectList className="min-h-0 overflow-y-auto">
            {items.map((item) => (
              <SelectItem key={item.value} value={item.value} label={item.label} className="min-h-10">
                <span className="flex-1">{item.label}</span>
                <SelectItemIndicator />
              </SelectItem>
            ))}
          </SelectList>
        </SelectContent>
      </Select>
    </Field>
  );

  // On a phone each control takes a whole row, and its choices share the row in equal parts.
  return (
    <div className="@container print:hidden">
      <div className="grid grid-cols-1 items-end gap-x-5 gap-y-3 @3xl:grid-cols-[minmax(0,1fr)_21rem] @6xl:grid-cols-[minmax(0,1fr)_21rem_26rem]">
        <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-1.5">
          {place("from")}
          <Button
            variant="quiet"
            aria-label="Reverse route"
            title="Reverse route"
            className="w-10 px-0!"
            onClick={() => onChange({ ...query, from: query.to, to: query.from })}
          >
            <svg
              aria-hidden
              viewBox="0 0 20 20"
              className="size-5 shrink-0"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M2 6H18L14 2M18 14H2L6 18" />
            </svg>
          </Button>
          {place("to")}
        </div>
        <Field className="flex min-w-0 flex-col gap-1.5">
          <FieldLabel>Truck range</FieldLabel>
          <div className="flex min-w-0 gap-2">
            <SegmentedControl
              aria-label="Truck range"
              className={cx(WHOLE_ROW, "min-w-0 flex-1")}
              // A typed range that is not one of the three presses none of them.
              value={(RANGES as readonly number[]).includes(query.range) ? String(query.range) : null}
              onValueChange={(next) => {
                if (next) onChange({ ...query, range: Number(next) });
              }}
            >
              {RANGES.map((range) => (
                <SegmentedItem
                  key={range}
                  value={String(range)}
                  className="min-h-10 min-w-0 num cursor-pointer! px-0! max-[370px]:text-xs"
                >
                  {range} mi
                </SegmentedItem>
              ))}
            </SegmentedControl>
            <RangeInput range={query.range} onCommit={(range) => onChange({ ...query, range })} />
          </div>
        </Field>
        <Field className="flex min-w-0 flex-col gap-1.5 @3xl:col-span-2 @3xl:max-w-[30rem] @6xl:col-span-1">
          <FieldLabel>Access</FieldLabel>
          <SegmentedControl
            className="grid! w-full grid-cols-[1fr_1.5fr_1fr]"
            aria-label="Access"
            value={query.driver}
            onValueChange={(next) => {
              if (next) onChange({ ...query, driver: next as Driver });
            }}
          >
            {DRIVERS.map((driver) => (
              <SegmentedItem
                key={driver}
                value={driver}
                aria-label={`${DRIVER_LABEL[driver]}, ${plural(counts[driver], "hub")} on this route`}
                className="min-h-10 min-w-0 cursor-pointer! px-1! leading-tight whitespace-normal!"
              >
                {DRIVER_LABEL[driver]}
                <span aria-hidden className="num ml-1.5 opacity-60">
                  {formatNumber(counts[driver])}
                </span>
              </SegmentedItem>
            ))}
          </SegmentedControl>
        </Field>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-6 text-sm text-ink-2">
        <label className="flex min-h-10 cursor-pointer items-center gap-2.5 hover:text-ink [&>button]:cursor-pointer">
          <Switch checked={query.planned} onCheckedChange={(planned) => onChange({ ...query, planned })} />
          {PLANNED_LABEL}
        </label>
        {query.confirmed || data.hubs.some(({ hub }) => hub.confidence === "reported") ? (
          <label className="flex min-h-10 cursor-pointer items-center gap-2.5 hover:text-ink [&>button]:cursor-pointer">
            <Switch
              checked={Boolean(query.confirmed)}
              onCheckedChange={(confirmed) => onChange({ ...query, confirmed })}
            />
            Confirmed hubs only
          </label>
        ) : null}
        {query.excludeBans || data.hubs.some(({ hub }) => hub.noTrailers) ? (
          <label className="flex min-h-10 cursor-pointer items-center gap-2.5 hover:text-ink [&>button]:cursor-pointer">
            <Switch
              checked={Boolean(query.excludeBans)}
              onCheckedChange={(excludeBans) => onChange({ ...query, excludeBans })}
            />
            Exclude hubs that prohibit trailers
          </label>
        ) : null}
      </div>
    </div>
  );
}

/** The controls, the answer, the strip and the stops, for one stretch. */
function RouteCheckView({
  data,
  query,
  onChange,
}: {
  data: RouteCheckData;
  query: StretchQuery;
  onChange: Change;
}) {
  const from = data.places.find((place) => place.id === query.from) ?? data.places[0];
  const to = data.places.find((place) => place.id === query.to) ?? data.places[data.places.length - 1];
  const { fromMile, toMile } = stretchMiles(from, to);
  const placed = screenStops(data.hubs, query);
  const check = checkStretch(placed, fromMile, toMile, query.range, query.driver, query.planned);
  const counts = usableCounts(placed, fromMile, toMile, query.planned);
  const { longest, longestMiles } = check;
  const startName = endName(longest, "start", from, to);
  const finishName = endName(longest, "end", from, to);
  const counted = check.stops.filter((stop) => stop.usable);
  const open = counted.filter((stop) => stop.hub.status === "open");
  const reported = open.filter((stop) => stop.hub.confidence === "reported").length;
  const link = data.url + queryString(query, data.places);
  // No pass if a truck reaches a place with nowhere to charge.
  const noHub = noHubSentence(
    endsWithoutHub(placed, from, to, query.driver, query.planned),
    query.driver,
    query.confirmed || query.excludeBans || query.planned,
  );
  const current = query.planned ? checkStretch(placed, fromMile, toMile, query.range, query.driver) : null;

  const labels = (() => {
    const low = Math.min(fromMile, toMile);
    const high = Math.max(fromMile, toMile);
    const along = (mile: number) => Math.abs(mile - fromMile);
    const named = new Set<string>([from.name, to.name]);
    const out: StripLabel[] = [
      { key: "from", name: from.name, at: 0, priority: Infinity },
      { key: "to", name: to.name, at: check.length, priority: Infinity },
    ];
    // The towns at each end of the longest stretch, so the drawing matches the sentence.
    for (const stop of [longest.start, longest.end]) {
      if (!stop || named.has(stop.hub.city)) continue;
      named.add(stop.hub.city);
      out.push({ key: `hub-${stop.hub.slug}`, name: stop.hub.city, at: stop.at, priority: 1e12 });
    }
    for (const place of data.places) {
      if (place.mile <= low || place.mile >= high || named.has(place.name)) continue;
      out.push({ key: place.id, name: place.name, at: along(place.mile), priority: place.population ?? 0 });
    }
    return out;
  })();

  return (
    <>
      <Controls data={data} query={query} counts={counts} onChange={onChange} />

      <section
        aria-label="Route summary"
        className="min-w-0 break-inside-avoid rounded-lg border border-line-strong bg-panel print:[print-color-adjust:exact]"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-strong px-5 py-3">
          <p className="min-w-0 font-medium">
            {from.name}, {from.state} to {to.name}, {to.state}
            <span className="num ml-3 inline-block text-ink-2">
              {formatNumber(Math.round(check.length))} mi
            </span>
          </p>
          <div className="flex min-w-0 flex-wrap items-center gap-2 print:hidden">
            <CopyButton
              key={link}
              text={link}
              caption="Copy route link"
              label="Copy route link"
              manualFallback
            />
            <Button size="sm" onClick={() => window.print()}>
              Print
            </Button>
          </div>
          <p className="hidden w-full print:block">
            {SITE.name} by {SITE.author.name}. Latest review {formatDate(data.checked)}.{" "}
            {DRIVER_LABEL[query.driver]}. {formatNumber(query.range)} mi range.
            {query.confirmed ? " Confirmed hubs only." : null}
            {query.excludeBans ? " Excludes hubs that prohibit trailers." : null}
          </p>
        </div>
        <div
          aria-label="Range comparison"
          role="region"
          aria-live="polite"
          className="flex flex-wrap items-center gap-x-10 gap-y-3 px-5 pt-5 pb-3 sm:px-8"
        >
          <div>
            <h2 className="note">
              {query.planned ? "Longest gap if planned hubs open" : answerLabel(query.driver)}
            </h2>
            <p className="mt-1 flex items-baseline gap-2">
              {check.approximate ? <span className="text-lg font-medium text-ink-2">About</span> : null}
              <span className="readout text-[3.25rem] sm:text-[4rem]">{formatNumber(longestMiles)}</span>
              <span className="text-lg font-medium text-ink-2">mi</span>
            </p>
          </div>
          <div className="min-w-0 flex-1 basis-64">
            <p className="text-xl leading-snug font-semibold text-balance">
              {startName} to {finishName}
            </p>
            <p className="mt-1 text-ink-2">
              {rangeDifference(longest.miles, query.range)}.{noHub ? ` ${noHub}` : null}
            </p>
          </div>
          {current ? (
            <p className="w-full border-l-2 border-md pl-3 text-sm">
              {counted.length === open.length
                ? "No planned hubs match these filters."
                : current.longestMiles > longestMiles
                  ? `Without planned hubs, the longest gap is ${current.approximate ? "about " : ""}${formatNumber(current.longestMiles)} mi.`
                  : "Opening these hubs would leave the longest gap unchanged."}
            </p>
          ) : null}
        </div>

        <StretchStrip
          routeName={data.name}
          fromName={from.name}
          toName={to.name}
          length={check.length}
          labels={labels}
          stops={check.stops}
          longest={longest}
          longestMiles={longestMiles}
          usable={check.usable}
          driver={query.driver}
          planned={query.planned}
          note={allowanceNote()}
        />
        <p className="note border-t border-line px-5 py-3 sm:px-8">
          {open.length ? (
            <>
              {plural(open.length, "open hub")} ({formatNumber(open.length - reported)} confirmed,{" "}
              {formatNumber(reported)} <Term id="reported">reported</Term>)
            </>
          ) : (
            "No listed open hubs match these filters"
          )}
          {query.planned && counted.length > open.length
            ? `. The estimate includes ${plural(counted.length - open.length, "planned hub")}`
            : null}
          .
        </p>
      </section>

      {check.legs.length > 1 ? (
        <StretchesTable legs={check.legs} longest={longest} range={query.range} from={from} to={to} />
      ) : null}

      {check.stops.length ? (
        <StopsTable from={from} to={to} length={check.length} stops={check.stops} driver={query.driver} />
      ) : null}
    </>
  );
}

/*
 * Runs while the browser parses the prerendered HTML, before the first paint: when the address names a
 * stretch, it hides the default answer until the browser has drawn the linked one, so a link never shows
 * the wrong numbers first. If the page's script never runs, the default shows again after a few seconds.
 */
const HIDE_DEFAULT = `(function(){var n=document.currentScript&&document.currentScript.previousElementSibling;if(!n||!/[?&](from|to|range|driver|confirmed|excludeBans|${PLANNED_PARAM})=/.test(location.search))return;n.setAttribute("data-pending","");setTimeout(function(){n.removeAttribute("data-pending")},4000)})()`;

/**
 * A script for the server-rendered HTML only: on the client it is inert text, so React neither runs it
 * nor warns about it (see the Next.js guide on preventing a flash before hydration).
 */
function InlineScript({ html }: { html: string }) {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

/** The page as the prerendered HTML holds it: the default stretch, before the URL is read. */
export function RouteCheckFallback({ data }: { data: RouteCheckData }) {
  return (
    <>
      <div className="contents data-pending:invisible">
        <RouteCheckView data={data} query={defaultQuery(data.places)} onChange={() => {}} />
      </div>
      <InlineScript html={HIDE_DEFAULT} />
    </>
  );
}

/** The route check, with its controls kept in the URL so an answer can be linked. The URL is the state. */
export function RouteCheck({ data }: { data: RouteCheckData }) {
  const params = useSearchParams();
  const query = parseQuery(params, data.places);
  // Native history updates sync with useSearchParams, so the check follows the URL.
  const change: Change = (next) => {
    window.history.replaceState(null, "", `${window.location.pathname}${queryString(next, data.places)}`);
  };
  // An address that names what the page could not use (range=20, an unknown town) is put right, so it
  // never says something the page does not show.
  const search = params.toString();
  useEffect(() => {
    const corrected = correctedSearch(
      search,
      parseQuery(new URLSearchParams(search), data.places),
      data.places,
    );
    if (corrected !== null) window.history.replaceState(null, "", `${window.location.pathname}${corrected}`);
  }, [search, data.places]);
  return <RouteCheckView data={data} query={query} onChange={change} />;
}
