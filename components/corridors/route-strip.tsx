"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { SegmentedControl, SegmentedItem } from "@/components/ui/segmented-control";
import { cx } from "@/lib/cx";
import { formatNumber, formatPower, plural } from "@/lib/format";
import { mileTicks, noteWidth, placeLabels } from "@/lib/corridors/strip";
import { TipBox, useMarkTip } from "./mark-tip";

export interface StripSite {
  id: number;
  name: string;
  place: string;
  network: string;
  mile: number;
  offMiles: number;
  vehicleClass: "HD" | "MD";
  open: boolean;
  planned: boolean;
  megawatt: boolean;
  maxKw: number;
  ports: number;
}

export interface StripGap {
  from: number;
  to: number;
  miles: number;
  longest: boolean;
}

export interface StripProps {
  name: string;
  from: string;
  to: string;
  asOf: string;
  miles: number;
  threshold: number;
  states: { state: string; from: number; to: number }[];
  cities: { name: string; state: string; mile: number; population: number }[];
  stretches: { kind: "via" | "straight" | "seam"; via: string | null; from: number; to: number }[];
  sites: StripSite[];
  /** Gaps between open heavy-duty sites, and between open sites of medium-duty or larger. */
  gaps: { heavy: StripGap[]; truck: StripGap[] };
}

type GapSet = "heavy" | "truck";
const GAP_SETS: { value: GapSet; label: string; legend: string }[] = [
  { value: "heavy", label: "Heavy-duty", legend: "Miles between open heavy-duty sites" },
  {
    value: "truck",
    label: "Medium-duty or larger",
    legend: "Miles between open sites, medium-duty or larger",
  },
];

/** Width the horizontal strip is laid out for (it is never drawn narrower; it scrolls instead). */
const STRIP_WIDTH = 900;
const pct = (mile: number, miles: number) => `${(mile / miles) * 100}%`;

function markClass(site: StripSite) {
  const heavy = site.vehicleClass === "HD";
  return cx(
    "absolute block -translate-x-1/2 -translate-y-1/2 transition-[scale] duration-200 hover:scale-150 focus-visible:scale-150 motion-reduce:transition-none",
    heavy ? (site.megawatt ? "z-20 size-3.5" : "z-20 size-2.5") : "z-10 size-[5px]",
    site.planned
      ? heavy
        ? "border-[1.5px] border-hd bg-paper"
        : "border border-md bg-paper"
      : heavy
        ? "bg-hd shadow-[0_0_0_2px_var(--paper),0_0_18px_2px_color-mix(in_oklab,var(--hd)_45%,transparent)]"
        : "bg-md shadow-[0_0_0_1px_var(--paper)]",
  );
}

function siteLabel(site: StripSite, threshold: number) {
  const kind = site.vehicleClass === "HD" ? "Heavy-duty" : "Medium-duty";
  const status = site.open ? "open" : site.planned ? "planned" : "temporarily unavailable";
  return `${site.name}, ${site.place}. ${kind}, ${status}, up to ${formatPower(site.maxKw)}, ${plural(site.ports, "fast port")}. Mile ${formatNumber(Math.round(site.mile))}, ${site.offMiles.toFixed(1)} miles off the route (within ${threshold}).`;
}

/**
 * The route drawn as one straight line from end to end, scaled by miles: state
 * bands, major cities, every truck site at its mile position, and a dimension
 * line for every gap between open heavy-duty sites. Horizontal on wide screens,
 * vertical on narrow ones; both are the same drawing.
 */
export function RouteStrip(props: StripProps) {
  const { name, from, to, asOf, miles, threshold, states, cities, stretches, sites } = props;
  const [gapSet, setGapSet] = useState<GapSet>("heavy");
  const gaps = props.gaps[gapSet];
  const { ref, tip, handlers } = useMarkTip();
  const ticks = useMemo(() => mileTicks(miles), [miles]);
  const drawn = sites.filter((site) => site.open || site.planned);
  // Planned under open, medium under heavy, so the marks that matter most sit on top.
  const order = drawn
    .map((site, index) => ({ site, index }))
    .sort(
      (a, b) =>
        Number(b.site.planned) - Number(a.site.planned) ||
        Number(a.site.vehicleClass === "HD") - Number(b.site.vehicleClass === "HD"),
    );
  const notable = stretches.filter((stretch) => stretch.kind !== "seam");
  const tipSite = tip ? drawn[tip.index] : null;

  // Horizontal layout, in pixels at STRIP_WIDTH.
  const px = (mile: number) => (mile / miles) * STRIP_WIDTH;
  const cityLabels = placeLabels(
    cities.map((city) => ({
      at: px(city.mile),
      size: noteWidth(city.name),
      priority: city.population,
      item: city,
    })),
    { lanes: 2, gap: 10, min: 0, max: STRIP_WIDTH },
  );
  const gapFits = (gap: StripGap) => px(gap.miles) >= noteWidth(formatNumber(Math.round(gap.miles))) + 14;

  // Vertical layout: a fixed number of pixels per mile.
  const height = Math.round(Math.min(1600, Math.max(560, miles * 0.5)));
  const py = (mile: number) => (mile / miles) * height;
  const cityRows = placeLabels(
    cities.map((city) => ({ at: py(city.mile), size: 13, priority: city.population, item: city })),
    { lanes: 1, gap: 3, min: 0, max: height },
  );

  const legend = (
    <ul className="note flex flex-wrap gap-x-5 gap-y-2 px-4 pb-3.5 text-ink-2">
      <li className="flex items-center gap-2">
        <span aria-hidden className="size-2.5 bg-hd" /> Heavy-duty
      </li>
      <li className="flex items-center gap-2">
        <span aria-hidden className="size-[5px] bg-md" /> Medium-duty
      </li>
      <li className="flex items-center gap-2">
        <span aria-hidden className="size-2.5 border-[1.5px] border-hd" /> Planned
      </li>
      <li className="flex items-center gap-2">
        <span aria-hidden className="flex w-6 items-center">
          <span className="h-2 w-px bg-ink-3" />
          <span className="h-px flex-1 bg-ink-3" />
          <span className="h-2 w-px bg-ink-3" />
        </span>
        {GAP_SETS.find((set) => set.value === gapSet)!.legend}
      </li>
      {notable.some((stretch) => stretch.kind === "via") ? (
        <li className="flex items-center gap-2">
          <span aria-hidden className="w-6 border-t-2 border-dashed border-ink" /> On another route&rsquo;s
          road
        </li>
      ) : null}
      {notable.some((stretch) => stretch.kind === "straight") ? (
        <li className="flex items-center gap-2">
          <span aria-hidden className="w-6 border-t-2 border-dotted border-ink-3" /> Not in the federal map,
          joined straight
        </li>
      ) : null}
    </ul>
  );

  return (
    <figure className="border border-line-strong">
      <div ref={ref} className="sheet relative" {...handlers}>
        <figcaption className="note flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 pt-3.5 text-ink-3">
          <span>
            Fig. 1 / {name}, {from} to {to}, {formatNumber(Math.round(miles))} mi
          </span>
          <span className="num shrink-0">As of {asOf}</span>
        </figcaption>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 pt-3">
          <span className="note text-ink-3">Gaps between</span>
          <SegmentedControl
            aria-label="Measure gaps between"
            value={gapSet}
            onValueChange={(next) => {
              if (next) setGapSet(next as GapSet);
            }}
          >
            {GAP_SETS.map((set) => (
              <SegmentedItem key={set.value} value={set.value}>
                {set.label}
              </SegmentedItem>
            ))}
          </SegmentedControl>
        </div>

        {/* Horizontal strip */}
        <div className="hidden overflow-x-auto px-4 pt-4 pb-2 lg:block">
          <div
            className="relative h-[232px] w-full"
            style={{ minWidth: STRIP_WIDTH }}
            role="group"
            aria-label={`Strip map of ${name}, ${formatNumber(Math.round(miles))} miles, with ${plural(drawn.length, "truck site")} within ${threshold} miles`}
          >
            {states.map((run, index) => (
              <div
                key={run.state}
                aria-hidden
                className={cx(
                  "absolute inset-y-0 border-line",
                  index % 2 ? "bg-panel" : "",
                  index > 0 && "border-l",
                )}
                style={{ left: pct(run.from, miles), width: pct(run.to - run.from, miles) }}
              >
                {px(run.to - run.from) >= 26 ? (
                  <span className="note absolute bottom-1 left-1/2 -translate-x-1/2 text-ink-3">
                    {run.state}
                  </span>
                ) : null}
              </div>
            ))}

            {cityLabels.map(({ item: city, at, lane }) => (
              <div key={`${city.name}-${city.state}`} aria-hidden>
                <span
                  className={cx("absolute w-px bg-line-strong", lane ? "top-[22px]" : "top-[42px]")}
                  style={{ left: pct(city.mile, miles), height: lane ? 78 : 58 }}
                />
                <span
                  className={cx(
                    "note absolute -translate-x-1/2 whitespace-nowrap text-ink-2",
                    lane ? "top-[6px]" : "top-[26px]",
                  )}
                  style={{ left: `${(at / STRIP_WIDTH) * 100}%` }}
                >
                  {city.name}
                </span>
              </div>
            ))}

            {/* The route, end to end. */}
            <div aria-hidden className="absolute top-[99px] right-0 left-0 h-0.5 bg-ink" />
            <span aria-hidden className="absolute top-[92px] left-0 h-4 w-0.5 bg-ink" />
            <span aria-hidden className="absolute top-[92px] right-0 h-4 w-0.5 bg-ink" />
            {notable.map((stretch) => (
              <div
                key={`${stretch.from}`}
                aria-hidden
                className="absolute top-[99px] h-0.5 bg-paper"
                style={{ left: pct(stretch.from, miles), width: pct(stretch.to - stretch.from, miles) }}
              >
                <span
                  className={cx(
                    "absolute inset-x-0 top-0 border-t-2",
                    stretch.kind === "via" ? "border-dashed border-ink" : "border-dotted border-ink-3",
                  )}
                />
                {stretch.kind === "via" &&
                px(stretch.to - stretch.from) >= noteWidth(`on ${stretch.via}`) + 4 ? (
                  <span className="note absolute -top-4 left-1/2 -translate-x-1/2 whitespace-nowrap text-ink-3">
                    on {stretch.via}
                  </span>
                ) : null}
              </div>
            ))}

            {ticks.ticks.map((tick) => (
              <div key={tick.mile} aria-hidden>
                <span
                  className={cx("absolute top-[101px] w-px", tick.major ? "h-2 bg-ink-2" : "h-1 bg-ink-3")}
                  style={{ left: pct(tick.mile, miles) }}
                />
                {tick.major ? (
                  <span
                    className="note num absolute top-[112px] -translate-x-1/2 text-ink-3"
                    style={{ left: pct(tick.mile, miles) }}
                  >
                    {formatNumber(tick.mile)}
                  </span>
                ) : null}
              </div>
            ))}

            {gaps.map((gap) => (
              <div
                key={gap.from}
                aria-hidden
                className="absolute top-[152px] h-4"
                style={{ left: pct(gap.from, miles), width: pct(gap.miles, miles) }}
              >
                <span className={cx("absolute top-0 left-0 h-4 w-px", gap.longest ? "bg-ink" : "bg-ink-3")} />
                <span
                  className={cx("absolute top-0 right-0 h-4 w-px", gap.longest ? "bg-ink" : "bg-ink-3")}
                />
                <span className={cx("absolute inset-x-0 top-2 h-px", gap.longest ? "bg-ink" : "bg-ink-3")} />
                {gapFits(gap) ? (
                  <span
                    className={cx(
                      "num absolute -top-4 left-1/2 -translate-x-1/2 text-xs whitespace-nowrap",
                      gap.longest ? "font-medium text-ink" : "text-ink-2",
                    )}
                  >
                    {formatNumber(Math.round(gap.miles))}
                  </span>
                ) : null}
                {gap.longest && px(gap.miles) >= noteWidth("Longest gap") ? (
                  <span className="note absolute top-5 left-1/2 -translate-x-1/2 whitespace-nowrap text-ink">
                    Longest gap
                  </span>
                ) : null}
              </div>
            ))}

            {order.map(({ site, index }) => (
              <Link
                key={site.id}
                href={`/sites/${site.id}`}
                data-tip={index}
                aria-label={siteLabel(site, threshold)}
                className={markClass(site)}
                style={{ left: pct(site.mile, miles), top: 100 }}
              />
            ))}
          </div>
        </div>

        {/* Vertical strip */}
        <div className="px-4 pt-4 pb-2 lg:hidden">
          <div
            className="relative mx-auto w-full max-w-[24rem]"
            style={{ height: height + 24 }}
            role="group"
            aria-label={`Strip map of ${name}, ${formatNumber(Math.round(miles))} miles, with ${plural(drawn.length, "truck site")} within ${threshold} miles`}
          >
            <div className="absolute inset-x-0 top-3" style={{ height }}>
              {states.map((run, index) => (
                <div
                  key={run.state}
                  aria-hidden
                  className={cx(
                    "absolute inset-x-0 border-line",
                    index % 2 ? "bg-panel" : "",
                    index > 0 && "border-t",
                  )}
                  style={{ top: py(run.from), height: py(run.to - run.from) }}
                >
                  {py(run.to - run.from) >= 16 ? (
                    <span className="note absolute top-1 left-1 text-ink-3">{run.state}</span>
                  ) : null}
                </div>
              ))}

              {cityRows.map(({ item: city, at }) => (
                <div key={`${city.name}-${city.state}`} aria-hidden>
                  <span
                    className="note absolute right-[calc(100%-9rem)] -translate-y-1/2 text-right whitespace-nowrap text-ink-2"
                    style={{ top: at }}
                  >
                    {city.name}
                  </span>
                  <span
                    className="absolute left-[9.25rem] h-px w-3 bg-line-strong"
                    style={{ top: py(city.mile) }}
                  />
                </div>
              ))}

              <div aria-hidden className="absolute inset-y-0 left-[10.25rem] w-0.5 bg-ink" />
              <span aria-hidden className="absolute top-0 left-[9.75rem] h-0.5 w-4 bg-ink" />
              <span aria-hidden className="absolute bottom-0 left-[9.75rem] h-0.5 w-4 bg-ink" />
              {notable.map((stretch) => (
                <span
                  key={`${stretch.from}`}
                  aria-hidden
                  className="absolute left-[10.25rem] w-0.5 bg-paper"
                  style={{ top: py(stretch.from), height: Math.max(1, py(stretch.to - stretch.from)) }}
                >
                  <span
                    className={cx(
                      "absolute inset-y-0 left-0 border-l-2",
                      stretch.kind === "via" ? "border-dashed border-ink" : "border-dotted border-ink-3",
                    )}
                  />
                </span>
              ))}

              {ticks.ticks.map((tick) => (
                <div key={tick.mile} aria-hidden>
                  <span
                    className={cx(
                      "absolute left-[10.375rem] h-px",
                      tick.major ? "w-2 bg-ink-2" : "w-1 bg-ink-3",
                    )}
                    style={{ top: py(tick.mile) }}
                  />
                  {tick.major ? (
                    <span
                      className="note num absolute left-[11.125rem] -translate-y-1/2 text-ink-3"
                      style={{ top: py(tick.mile) }}
                    >
                      {formatNumber(tick.mile)}
                    </span>
                  ) : null}
                </div>
              ))}

              {gaps.map((gap) => (
                <div
                  key={gap.from}
                  aria-hidden
                  className="absolute left-[14rem] w-4"
                  style={{ top: py(gap.from), height: py(gap.miles) }}
                >
                  <span
                    className={cx("absolute top-0 left-0 h-px w-4", gap.longest ? "bg-ink" : "bg-ink-3")}
                  />
                  <span
                    className={cx("absolute bottom-0 left-0 h-px w-4", gap.longest ? "bg-ink" : "bg-ink-3")}
                  />
                  <span
                    className={cx("absolute inset-y-0 left-2 w-px", gap.longest ? "bg-ink" : "bg-ink-3")}
                  />
                  {py(gap.miles) >= 16 ? (
                    <span
                      className={cx(
                        "num absolute top-1/2 left-6 -translate-y-1/2 text-xs whitespace-nowrap",
                        gap.longest ? "font-medium text-ink" : "text-ink-2",
                      )}
                    >
                      {formatNumber(Math.round(gap.miles))} mi
                      {gap.longest ? <span className="note mt-0.5 block text-ink">Longest gap</span> : null}
                    </span>
                  ) : null}
                </div>
              ))}

              {order.map(({ site, index }) => (
                <Link
                  key={site.id}
                  href={`/sites/${site.id}`}
                  data-tip={index}
                  aria-label={siteLabel(site, threshold)}
                  className={markClass(site)}
                  style={{ left: "10.3125rem", top: py(site.mile) }}
                />
              ))}
            </div>
          </div>
        </div>

        {legend}

        {tipSite && tip ? (
          <TipBox tip={tip}>
            <p className="font-medium">{tipSite.name}</p>
            <p className="text-ink-2">
              {tipSite.place}, {tipSite.network}
            </p>
            <p className="num mt-1 text-ink-2">
              {tipSite.vehicleClass === "HD" ? "Heavy-duty" : "Medium-duty"},{" "}
              {tipSite.open ? "open" : "planned"}. {formatPower(tipSite.maxKw)},{" "}
              {plural(tipSite.ports, "fast port")}
            </p>
            <p className="num mt-1 text-ink-2">
              Mile {formatNumber(Math.round(tipSite.mile))}, {tipSite.offMiles.toFixed(1)} mi off the route
            </p>
          </TipBox>
        ) : null}
      </div>
    </figure>
  );
}
