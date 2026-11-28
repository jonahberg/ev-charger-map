"use client";

import Link from "next/link";
import { useState } from "react";
import { SegmentedControl, SegmentedItem } from "@/components/ui/segmented-control";
import { cx } from "@/lib/cx";
import { formatNumber, formatPower, plural } from "@/lib/format";
import { USA_HEIGHT, USA_WIDTH } from "@/lib/geo/size";

export interface PictureSite {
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

export interface PictureCounts {
  all: number;
  mediumOrLarger: number;
  heavy: number;
  heavyPlanned: number;
}

type View = "all" | "md" | "hd";

const VIEWS: { value: View; label: string }[] = [
  { value: "all", label: "Any vehicle" },
  { value: "md", label: "Medium-duty trucks" },
  { value: "hd", label: "Heavy-duty trucks" },
];

function caption(view: View, counts: PictureCounts): string {
  if (view === "all") {
    return `${formatNumber(counts.all)} public sites with fast charging are open. Each gray dot is one or more of them.`;
  }
  if (view === "md") {
    return `Federal records say a medium-duty truck or larger can reach ${formatNumber(counts.mediumOrLarger)} of those sites.`;
  }
  return `Federal records say a heavy-duty truck can reach ${formatNumber(counts.heavy)}. ${plural(counts.heavyPlanned, "more is", "more are")} planned.`;
}

function label(site: PictureSite): string {
  const kind = site.vehicleClass === "HD" ? "Heavy-duty" : "Medium-duty";
  const status = site.planned ? "planned" : "open";
  return `${site.name}, ${site.place}. ${kind}, ${status}, up to ${formatPower(site.maxKw)}, ${plural(site.ports, "fast port")}.`;
}

/**
 * The front page's picture: the country drawn by its car chargers, with the
 * sites trucks can use on top. The control answers "who can charge here?".
 */
export function TruckPicture({ sites, counts }: { sites: PictureSite[]; counts: PictureCounts }) {
  const [view, setView] = useState<View>("all");

  return (
    <div>
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <SegmentedControl
          aria-label="Show fast charging for"
          value={view}
          onValueChange={(next) => {
            if (next) setView(next as View);
          }}
        >
          {VIEWS.map((item) => (
            <SegmentedItem key={item.value} value={item.value}>
              {item.label}
            </SegmentedItem>
          ))}
        </SegmentedControl>
        <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink-2">
          <li className="flex items-center gap-2">
            <span aria-hidden className="size-3 rounded-full bg-hd" /> Heavy-duty
          </li>
          <li className="flex items-center gap-2">
            <span aria-hidden className="size-2 rounded-full bg-md" /> Medium-duty
          </li>
          <li className="flex items-center gap-2">
            <span aria-hidden className="size-3 rounded-full border-2 border-hd bg-paper" /> Planned
          </li>
        </ul>
      </div>

      <figure className="mt-4">
        <div
          className="relative w-full"
          style={{ aspectRatio: `${USA_WIDTH} / ${USA_HEIGHT}` }}
          role="group"
          aria-label="Map of public fast-charging sites in the United States"
        >
          <div aria-hidden className="map-layer bg-land" style={{ maskImage: "url(/layers/land.svg)" }} />
          <div aria-hidden className="map-layer bg-paper" style={{ maskImage: "url(/layers/borders.svg)" }} />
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
                aria-label={label(site)}
                title={`${site.name}, ${site.place}`}
                tabIndex={hidden ? -1 : undefined}
                aria-hidden={hidden || undefined}
                className={cx(
                  "absolute block -translate-x-1/2 -translate-y-1/2 rounded-full transition-[opacity,scale] duration-300 hover:scale-150 focus-visible:scale-150 motion-reduce:transition-none",
                  heavy ? "z-20 size-3" : "z-10 size-[7px]",
                  site.megawatt && "size-4",
                  site.planned
                    ? heavy
                      ? "border-2 border-hd bg-paper"
                      : "border-[1.5px] border-md bg-paper"
                    : heavy
                      ? "bg-hd shadow-[0_0_0_2px_var(--paper)]"
                      : "bg-md shadow-[0_0_0_1.5px_var(--paper)]",
                  hidden && "pointer-events-none opacity-0",
                )}
                style={{ left: `${(site.x / USA_WIDTH) * 100}%`, top: `${(site.y / USA_HEIGHT) * 100}%` }}
              />
            );
          })}
        </div>
        <figcaption aria-live="polite" className="mt-3 text-[0.9375rem] text-ink-2">
          {caption(view, counts)}
        </figcaption>
      </figure>
    </div>
  );
}
