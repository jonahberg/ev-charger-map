"use client";

import { useState } from "react";
import { SegmentedControl, SegmentedItem } from "@/components/ui/segmented-control";
import { cx } from "@/lib/cx";
import { formatNumber } from "@/lib/format";
import { USA_HEIGHT, USA_WIDTH } from "@/lib/geo/size";

export interface LampMapCounts {
  all: number;
  mediumOrLarger: number;
  heavy: number;
  heavyPlanned: number;
}

type View = "all" | "md" | "hd";

const mask = (layer: string) => ({ maskImage: `url(/layers/${layer}.svg)` });

/**
 * The country as a board of lamps: white where public fast charging is open,
 * blue and amber where federal records mark a site for trucks.
 */
export function LampMap({ counts }: { counts: LampMapCounts }) {
  const [view, setView] = useState<View>("all");

  const description: Record<View, string> = {
    all: `All ${formatNumber(counts.all)} open public fast-charging sites, with truck sites lit on top.`,
    md: `The ${formatNumber(counts.mediumOrLarger)} open sites that records say a medium-duty truck or larger can reach.`,
    hd: `The ${formatNumber(counts.heavy)} open sites that records say a heavy-duty truck can pull into, and ${formatNumber(counts.heavyPlanned)} planned.`,
  };

  return (
    <section className="flex min-w-0 flex-col border border-line-strong bg-panel">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 border-b border-line-strong p-5">
        <div className="min-w-0 max-w-[56ch]">
          <h2 className="text-lg font-semibold tracking-[-0.01em]">Who can pull in, and where</h2>
          <p aria-live="polite" className="mt-1 text-ink-2">
            {description[view]}
          </p>
        </div>
        <SegmentedControl
          aria-label="Show fast charging a vehicle of this size can reach"
          value={view}
          onValueChange={(next) => {
            if (next) setView(next as View);
          }}
        >
          <SegmentedItem value="all">Any vehicle</SegmentedItem>
          <SegmentedItem value="md">Medium-duty</SegmentedItem>
          <SegmentedItem value="hd">Heavy-duty</SegmentedItem>
        </SegmentedControl>
      </div>

      <div className="px-3 py-2 sm:px-5">
        <div
          className="relative w-full"
          style={{ aspectRatio: `${USA_WIDTH} / ${USA_HEIGHT}` }}
          role="img"
          aria-label="The United States drawn as a board of lamps. White lamps are lit where public fast-charging sites are open, blue lamps where a site is marked for medium-duty trucks, and amber lamps where a site is marked for heavy-duty trucks."
        >
          <div className="map-layer bg-lamp-off" style={mask("lamps-off")} />
          <div
            className={cx(
              "map-layer bg-ink transition-opacity duration-500 motion-reduce:transition-none",
              view === "all" ? "opacity-100" : "opacity-15",
            )}
            style={mask("lamps-on")}
          />
          <div
            className={cx(
              "map-layer bg-md transition-opacity duration-300 motion-reduce:transition-none",
              view === "hd" ? "opacity-0" : "opacity-100",
            )}
            style={mask("lamps-md")}
          />
          <div className="absolute inset-0 drop-shadow-[0_0_6px_var(--hd)]">
            <div className="map-layer bg-hd" style={mask("lamps-hd")} />
          </div>
        </div>
      </div>

      <div className="mt-auto flex flex-wrap items-center justify-between gap-x-8 gap-y-2 border-t border-line-strong px-5 py-3.5">
        <ul className="note flex flex-wrap gap-x-5 gap-y-1.5">
          <li className="flex items-center gap-2">
            <span aria-hidden className="size-2.5 rounded-full bg-hd" /> Heavy-duty
          </li>
          <li className="flex items-center gap-2">
            <span aria-hidden className="size-2 rounded-full bg-md" /> Medium-duty
          </li>
          <li className="flex items-center gap-2">
            <span aria-hidden className="size-2.5 rounded-full border-[1.5px] border-hd" /> Planned
          </li>
          <li className="flex items-center gap-2">
            <span aria-hidden className="size-1.5 rounded-full bg-ink" /> Any fast charger
          </li>
        </ul>
        <p className="note">Each lamp covers about 26 miles. More sites, brighter lamp.</p>
      </div>
    </section>
  );
}
