"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Field, FieldLabel } from "@/components/ui/field";
import { NumberInput, NumberInputControl, NumberInputGroup } from "@/components/ui/number-input";
import { SegmentedControl, SegmentedItem } from "@/components/ui/segmented-control";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectItemIndicator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { cx } from "@/lib/cx";
import { formatNumber, plural } from "@/lib/format";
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
  PLANNED_NOTE,
  PLANNED_PARAM,
  queryString,
  RANGES,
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
const WHOLE_ROW = "max-sm:grid max-sm:w-full max-sm:grid-cols-3";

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
      <NumberInputGroup className="shrink-0">
        <NumberInputControl aria-label={`Truck range in miles, ${MIN_RANGE} to ${MAX_RANGE}`} />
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
    <Field className="flex w-full min-w-0 flex-col gap-1.5 sm:w-52">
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
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              <span className="flex-1">{item.label}</span>
              <SelectItemIndicator />
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );

  // On a phone each control takes a whole row, and its choices share the row in equal parts.
  return (
    <div className="flex flex-wrap items-end gap-x-4 gap-y-4">
      <div className="grid w-full grid-cols-2 gap-3 sm:flex sm:w-auto sm:gap-4">
        {place("from")}
        {place("to")}
      </div>
      <Field className="flex w-full flex-col gap-1.5 sm:w-auto">
        <FieldLabel>Truck range</FieldLabel>
        <div className="flex w-full gap-2 sm:w-auto">
          <SegmentedControl
            aria-label="Truck range"
            className={cx(WHOLE_ROW, "max-sm:flex-1")}
            // A typed range that is not one of the three presses none of them.
            value={(RANGES as readonly number[]).includes(query.range) ? String(query.range) : null}
            onValueChange={(next) => {
              if (next) onChange({ ...query, range: Number(next) });
            }}
          >
            {RANGES.map((range) => (
              <SegmentedItem key={range} value={String(range)} className="min-h-10 num">
                {range} mi
              </SegmentedItem>
            ))}
          </SegmentedControl>
          <RangeInput range={query.range} onCommit={(range) => onChange({ ...query, range })} />
        </div>
      </Field>
      <Field className="flex w-full flex-col gap-1.5 sm:w-auto">
        <FieldLabel>Who is driving</FieldLabel>
        <SegmentedControl
          className={WHOLE_ROW}
          value={query.driver}
          onValueChange={(next) => {
            if (next) onChange({ ...query, driver: next as Driver });
          }}
        >
          {DRIVERS.map((driver) => (
            <SegmentedItem
              key={driver}
              value={driver}
              aria-label={`${DRIVER_LABEL[driver]}, ${plural(counts[driver], "hub")} on this stretch`}
              className="min-h-10 max-sm:px-2 max-sm:leading-tight max-sm:whitespace-normal"
            >
              {DRIVER_LABEL[driver]}
              <span aria-hidden className="num ml-1.5 opacity-60">
                {formatNumber(counts[driver])}
              </span>
            </SegmentedItem>
          ))}
        </SegmentedControl>
      </Field>
      {/* The label sits level with the other controls' boxes, not their small labels. */}
      <label className="flex min-h-10 cursor-default items-center gap-2.5 text-[0.9375rem] text-ink-2 hover:text-ink">
        <Switch checked={query.planned} onCheckedChange={(planned) => onChange({ ...query, planned })} />
        {PLANNED_LABEL}
      </label>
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
  const check = useMemo(
    () => checkStretch(data.hubs, fromMile, toMile, query.range, query.driver, query.planned),
    [data.hubs, fromMile, toMile, query.range, query.driver, query.planned],
  );
  const counts = useMemo(
    () => usableCounts(data.hubs, fromMile, toMile, query.planned),
    [data.hubs, fromMile, toMile, query.planned],
  );
  const { longest, longestMiles } = check;
  const startName = endName(longest, "start", from, to);
  const finishName = endName(longest, "end", from, to);
  // A stretch within range is no pass if the truck arrives where it cannot charge.
  const noHub = noHubSentence(endsWithoutHub(data.hubs, from, to, query.driver, query.planned), query.driver);

  const labels = useMemo<StripLabel[]>(() => {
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
  }, [data.places, from, to, fromMile, toMile, check.length, longest]);

  return (
    <>
      <Controls data={data} query={query} counts={counts} onChange={onChange} />

      <section
        aria-label="Answer"
        aria-live="polite"
        className="flex flex-wrap items-center gap-x-10 gap-y-4 border border-line-strong bg-panel p-5 sm:px-7 sm:py-6"
      >
        <div>
          <h2 className="note">{answerLabel(query.driver)}</h2>
          <p className="mt-2 flex items-baseline gap-2">
            {check.approximate ? <span className="text-lg font-medium text-ink-2">About</span> : null}
            <span className="readout text-[3.5rem] sm:text-[4rem]">{formatNumber(longestMiles)}</span>
            <span className="text-lg font-medium text-ink-2">mi</span>
          </p>
        </div>
        <p className="max-w-[36ch] min-w-0 flex-1 basis-72 text-xl leading-snug font-semibold text-balance">
          {check.usable
            ? `It runs from ${startName} to ${finishName}.`
            : `It runs the whole way from ${from.name} to ${to.name}.`}{" "}
          <span className="text-ink-2">
            That is {check.withinRange ? "within" : "beyond"} a {formatNumber(query.range)}-mile range.
          </span>
          {noHub ? <> {noHub}</> : null}
        </p>
        {query.planned ? <p className="note w-full text-ink-2">{PLANNED_NOTE}</p> : null}
      </section>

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

      <StretchesTable legs={check.legs} longest={longest} range={query.range} from={from} to={to} />

      <StopsTable from={from} to={to} length={check.length} stops={check.stops} driver={query.driver} />
    </>
  );
}

/*
 * Runs while the browser parses the prerendered HTML, before the first paint: when the address names a
 * stretch, it hides the default answer until the browser has drawn the linked one, so a link never shows
 * the wrong numbers first. If the page's script never runs, the default shows again after a few seconds.
 */
const HIDE_DEFAULT = `(function(){var n=document.currentScript&&document.currentScript.previousElementSibling;if(!n||!/[?&](from|to|range|driver|${PLANNED_PARAM})=/.test(location.search))return;n.setAttribute("data-pending","");setTimeout(function(){n.removeAttribute("data-pending")},4000)})()`;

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
