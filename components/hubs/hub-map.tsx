"use client";

import Link from "next/link";
import { useMemo, useState, type CSSProperties } from "react";
import { Lamp } from "@/components/ui/lamps";
import {
  createPopoverController,
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cx } from "@/lib/cx";
import { plural } from "@/lib/format";
import { LAMP_CELL } from "@/lib/geo/lamps";
import { USA_HEIGHT, USA_WIDTH } from "@/lib/geo/size";
import { STATUS_LABEL } from "@/lib/hubs/labels";
import { groupLamps, lampDiameter, type MapLamp } from "@/lib/hubs/map";
import { NO_TRAILERS_LABEL } from "@/lib/hubs/stats";
import type { BoardRow } from "./board-types";

type LampRow = BoardRow & { open: boolean };
type HubLamp = MapLamp<LampRow>;

/** "Gardena, Inglewood and Long Beach, CA": the places a lamp's hubs are in. */
function placeWords(rows: readonly BoardRow[]): string {
  const byState = new Map<string, string[]>();
  for (const row of rows) {
    const cities = byState.get(row.state) ?? [];
    if (!cities.includes(row.city)) cities.push(row.city);
    byState.set(row.state, cities);
  }
  return [...byState]
    .map(([state, cities]) => {
      const list =
        cities.length > 1 ? `${cities.slice(0, -1).join(", ")} and ${cities[cities.length - 1]}` : cities[0];
      return `${list}, ${state}`;
    })
    .join("; ");
}

const pct = (value: number, of: number) => `${(value / of) * 100}%`;

/**
 * The lamp board of the United States with a lamp lit in each 26-mile cell
 * that holds a hub: filled when one of them is open, hollow when they are
 * being built or announced, bigger when it holds more. Pointing at a lamp, or
 * pressing it, opens the list of its hubs.
 */
export function HubMap({ rows, className }: { rows: BoardRow[]; className?: string }) {
  const lamps = useMemo(
    () => groupLamps(rows.map((row) => ({ ...row, open: row.status === "open" }))),
    [rows],
  );
  const [controller] = useState(() => createPopoverController<HubLamp>());
  // The legend names only what the map shows.
  const anyOpen = lamps.some((lamp) => lamp.open);
  const anyHollow = lamps.some((lamp) => !lamp.open);
  const anyShared = lamps.some((lamp) => lamp.items.length > 1);

  return (
    <section
      aria-label="Map of hubs"
      className={cx("flex min-w-0 flex-col border border-line-strong bg-panel", className)}
    >
      <div className="px-4 py-5 sm:px-5">
        <div className="relative w-full" style={{ aspectRatio: `${USA_WIDTH} / ${USA_HEIGHT}` }}>
          <div
            aria-hidden
            className="map-layer bg-lamp-off"
            style={{ maskImage: "url(/layers/hub-board.svg)", WebkitMaskImage: "url(/layers/hub-board.svg)" }}
          />
          {lamps.map((lamp) => {
            const side = (2 * lamp.reach + 1) * LAMP_CELL;
            const diameter = lampDiameter(lamp.items.length);
            return (
              <PopoverTrigger
                key={lamp.key}
                controller={controller}
                payload={lamp}
                aria-label={`${placeWords(lamp.items)}: ${plural(lamp.items.length, "hub")}`}
                className="group absolute -translate-x-1/2 -translate-y-1/2 outline-none focus-visible:outline-none data-open:z-10"
                style={{
                  left: pct(lamp.x, USA_WIDTH),
                  top: pct(lamp.y, USA_HEIGHT),
                  width: pct(side, USA_WIDTH),
                  aspectRatio: "1",
                }}
              >
                <span
                  aria-hidden
                  className={cx(
                    "pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full outline-offset-2 group-focus-visible:outline-2 group-focus-visible:outline-md group-data-open:outline-2 group-data-open:outline-ink",
                    lamp.open
                      ? "bg-hd shadow-[0_0_10px_2px_color-mix(in_oklab,var(--hd)_45%,transparent)]"
                      : "border-[1.5px] border-hd bg-panel",
                  )}
                  style={{ width: diameter, height: diameter } as CSSProperties}
                />
              </PopoverTrigger>
            );
          })}
          <Popover controller={controller} openOnHover delay={60} closeDelay={180}>
            <PopoverContent<HubLamp> side="top" sideOffset={10}>
              {(state) => (state.payload ? <LampHubs lamp={state.payload} /> : null)}
            </PopoverContent>
          </Popover>
        </div>
      </div>
      {lamps.length ? (
        <ul className="note mt-auto flex flex-wrap gap-x-5 gap-y-1.5 border-t border-line-strong px-5 py-3">
          {anyOpen ? (
            <li className="flex items-center gap-2">
              <Lamp kind="hd" /> Open
            </li>
          ) : null}
          {anyHollow ? (
            <li className="flex items-center gap-2">
              <Lamp kind="hd-planned" /> Not open yet
            </li>
          ) : null}
          {anyShared ? <li>Bigger dots hold more hubs.</li> : null}
        </ul>
      ) : null}
    </section>
  );
}

function LampHubs({ lamp }: { lamp: HubLamp }) {
  return (
    <>
      <PopoverTitle className="sr-only">Hubs at this dot</PopoverTitle>
      <ul className="flex flex-col gap-2.5">
        {lamp.items.map((row) => (
          <li key={row.slug}>
            <Link
              href={`/hubs/${row.slug}`}
              className="font-medium underline decoration-line-strong underline-offset-[0.2em] hover:decoration-ink"
            >
              {row.name}
            </Link>
            <span className="note block">
              {row.city}, {row.state}. {STATUS_LABEL[row.status]}
              {row.reported ? ", reported" : ""}. {row.access}
              {row.noTrailers ? `, ${NO_TRAILERS_LABEL.toLowerCase()}` : ""}.
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}
