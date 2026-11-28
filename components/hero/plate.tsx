"use client";

import Link from "next/link";
import { useState } from "react";
import { SegmentedControl, SegmentedItem } from "@/components/ui/segmented-control";
import { cx } from "@/lib/cx";
import { formatNumber, formatPower, plural } from "@/lib/format";
import { USA_HEIGHT, USA_UNITS_PER_MILE, USA_WIDTH } from "@/lib/geo/size";

export interface PlateSite {
  id: number;
  /** Position on the static US map, in its own units. */
  x: number;
  y: number;
  name: string;
  place: string;
  vehicleClass: "HD" | "MD";
  planned: boolean;
  megawatt: boolean;
  maxKw: number;
  ports: number;
}

export interface PlateCallout {
  /** The number shown on the map and in the list beside it. */
  n: number;
  x: number;
  y: number;
}

export interface PlateCounts {
  all: number;
  mediumOrLarger: number;
  heavy: number;
  heavyPlanned: number;
}

type View = "all" | "md" | "hd";

function siteLabel(site: PlateSite): string {
  const kind = site.vehicleClass === "HD" ? "Heavy-duty" : "Medium-duty";
  const status = site.planned ? "planned" : "open";
  return `${site.name}, ${site.place}. ${kind}, ${status}, up to ${formatPower(site.maxKw)}, ${plural(site.ports, "fast port")}.`;
}

const percent = (value: number, total: number) => `${(value / total) * 100}%`;

/**
 * Figure 1: the country drawn by its public fast chargers, with the sites
 * federal records mark for trucks on top. The tabs answer "who can pull in?".
 */
export function Plate({
  sites,
  counts,
  callouts,
  asOf,
}: {
  sites: PlateSite[];
  counts: PlateCounts;
  callouts: PlateCallout[];
  asOf: string;
}) {
  const [view, setView] = useState<View>("all");

  const tabs: { value: View; label: string; detail: string }[] = [
    { value: "all", label: "Any vehicle", detail: `${formatNumber(counts.all)} open sites` },
    { value: "md", label: "Medium-duty trucks", detail: `${formatNumber(counts.mediumOrLarger)} open sites` },
    {
      value: "hd",
      label: "Heavy-duty trucks",
      detail: `${formatNumber(counts.heavy)} open, ${formatNumber(counts.heavyPlanned)} planned`,
    },
  ];

  return (
    <figure className="border border-line-strong">
      <div className="sheet relative overflow-hidden">
        <figcaption className="note flex items-center justify-between gap-4 px-4 pt-3.5 text-ink-3">
          <span>Fig. 1 / Public fast charging, United States</span>
          <span className="num">As of {asOf}</span>
        </figcaption>

        <div
          className="relative mx-auto my-2 w-[94%]"
          style={{ aspectRatio: `${USA_WIDTH} / ${USA_HEIGHT}` }}
          role="group"
          aria-label="Map of public fast-charging sites in the United States"
        >
          <div aria-hidden className="map-layer bg-land" style={{ maskImage: "url(/layers/land.svg)" }} />
          <div
            aria-hidden
            className="map-layer bg-line-strong"
            style={{ maskImage: "url(/layers/borders.svg)" }}
          />
          <div
            aria-hidden
            className={cx(
              "map-layer bg-dust transition-opacity duration-500 motion-reduce:transition-none",
              view === "all" ? "opacity-100" : "opacity-0",
            )}
            style={{ maskImage: "url(/layers/dust.svg)" }}
          />

          {sites.map((site) => {
            const heavy = site.vehicleClass === "HD";
            const hidden = view === "hd" && !heavy;
            return (
              <Link
                key={site.id}
                href={`/map?site=${site.id}`}
                aria-label={siteLabel(site)}
                title={`${site.name}, ${site.place}`}
                tabIndex={hidden ? -1 : undefined}
                aria-hidden={hidden || undefined}
                className={cx(
                  "absolute block -translate-x-1/2 -translate-y-1/2 transition-[opacity,scale] duration-300 hover:scale-150 focus-visible:scale-150 motion-reduce:transition-none",
                  heavy ? (site.megawatt ? "z-20 size-3.5" : "z-20 size-2.5") : "z-10 size-[5px]",
                  site.planned
                    ? heavy
                      ? "border-[1.5px] border-hd bg-paper"
                      : "border border-md bg-paper"
                    : heavy
                      ? "bg-hd shadow-[0_0_0_2px_var(--paper),0_0_22px_3px_color-mix(in_oklab,var(--hd)_45%,transparent)]"
                      : "bg-md shadow-[0_0_0_1px_var(--paper)]",
                  hidden && "pointer-events-none opacity-0",
                )}
                style={{ left: percent(site.x, USA_WIDTH), top: percent(site.y, USA_HEIGHT) }}
              />
            );
          })}

          {callouts.map((callout) => (
            <span
              key={callout.n}
              aria-hidden
              className="pointer-events-none absolute z-30"
              style={{ left: percent(callout.x, USA_WIDTH), top: percent(callout.y, USA_HEIGHT) }}
            >
              <span className="absolute bottom-1.5 left-1.5 h-px w-6 origin-bottom-left -rotate-45 bg-ink" />
              <span className="note absolute bottom-[1.3rem] left-[1.3rem] grid size-[1.125rem] place-items-center bg-ink font-medium text-paper">
                {callout.n}
              </span>
            </span>
          ))}

          <div
            aria-hidden
            className="note absolute right-0 bottom-[3%] text-ink-3"
            style={{ width: percent(500 * USA_UNITS_PER_MILE, USA_WIDTH) }}
          >
            <div className="flex items-center">
              <span className="h-2 w-px bg-ink-3" />
              <span className="h-px flex-1 bg-ink-3" />
              <span className="h-2 w-px bg-ink-3" />
            </div>
            <div className="mt-1.5 text-center">500 mi</div>
          </div>
        </div>

        <ul className="note flex flex-wrap gap-x-5 gap-y-1.5 px-4 pb-3.5 text-ink-2">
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
            <span aria-hidden className="size-[3px] rounded-full bg-dust" /> Any other fast charger
          </li>
        </ul>
      </div>

      <SegmentedControl
        variant="tabs"
        aria-label="Show fast charging a vehicle of this size can reach"
        className="border-t border-line-strong"
        value={view}
        onValueChange={(next) => {
          if (next) setView(next as View);
        }}
      >
        {tabs.map((tab, index) => (
          <SegmentedItem key={tab.value} variant="tabs" value={tab.value}>
            <span className="flex items-center gap-2.5">
              <span className="note grid size-[1.125rem] shrink-0 place-items-center border border-line-strong font-medium group-data-checked:border-ink group-data-checked:bg-ink group-data-checked:text-paper">
                {index + 1}
              </span>
              <span className="font-medium">{tab.label}</span>
            </span>
            <span className="num mt-1 block pl-[1.75rem] text-sm text-ink-2">{tab.detail}</span>
          </SegmentedItem>
        ))}
      </SegmentedControl>
    </figure>
  );
}
