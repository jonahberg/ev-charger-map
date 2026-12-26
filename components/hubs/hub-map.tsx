"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Button } from "@/components/ui/button";
import { Lamp } from "@/components/ui/lamps";
import {
  createPopoverController,
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { cx } from "@/lib/cx";
import { plural } from "@/lib/format";
import { USA_HEIGHT, USA_WIDTH } from "@/lib/geo/size";
import { STATUS_LABEL } from "@/lib/hubs/labels";
import {
  clusterLamps,
  groupLamps,
  fitHubs,
  NATIONAL as START,
  zoomFocus,
  type MapLamp,
} from "@/lib/hubs/map";
import type { BoardRow } from "./board-types";

type HubLamp = MapLamp<BoardRow & { open: boolean }>;
const HIT = 34;
function bound(n: number, zoom: number) {
  return zoom === 1 ? 0.5 : Math.min(1, Math.max(0, n));
}
function layer(file: string): CSSProperties {
  return { maskImage: `url(/layers/${file}.svg)`, WebkitMaskImage: `url(/layers/${file}.svg)` };
}

function places(lamp: HubLamp) {
  return [...new Set(lamp.items.map((row) => row.city + ", " + row.state))].join(", ");
}

export function HubMap({ rows, highlight }: { rows: BoardRow[]; highlight: string | null }) {
  const frame = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(540);
  const [view, setView] = useState(() => fitHubs(rows));
  const [roads, setRoads] = useState(true);
  const drag = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  const [controller] = useState(() => createPopoverController<HubLamp>());
  useEffect(() => {
    const elem = frame.current;
    if (!elem) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width) setWidth(entry.contentRect.width);
    });
    observer.observe(elem);
    return () => observer.disconnect();
  }, []);
  const lamps = useMemo(
    () =>
      clusterLamps(
        groupLamps(rows.map((row) => ({ ...row, open: row.status === "open" }))),
        ((HIT + 1) * USA_WIDTH) / (width * view.zoom),
      ),
    [rows, width, view.zoom],
  );
  const zoomTo = (zoom: number, x = view.x, y = view.y) =>
    setView({ x: bound(x, zoom), y: bound(y, zoom), zoom });
  const focus = zoomFocus(view, lamps);
  const more = view.zoom < 8;
  const fine = view.zoom >= 4;
  const captions = mapLabels(lamps, view, width);
  const canPan = view.zoom > 1;
  const active = highlight ? lamps.find((l) => l.items.some((item) => item.slug === highlight)) : null;
  const activeHub = active?.items.find((item) => item.slug === highlight);
  return (
    <section
      aria-label="Map of hubs"
      className="overflow-hidden rounded-xl border border-line-strong bg-ocean print:break-inside-avoid"
    >
      <div className="relative flex items-center justify-between gap-2 px-4 pt-3 pb-1 max-[370px]:px-2">
        <label className="flex min-h-10 items-center gap-2.5 text-sm text-ink-2 print:hidden">
          <Switch
            checked={roads}
            onCheckedChange={setRoads}
            className="rounded-full [&>span]:rounded-full data-checked:border-md data-checked:bg-md"
          />
          Interstates
        </label>
        <div className="flex items-center gap-1 print:hidden">
          {canPan && (
            <Button size="sm" variant="quiet" className="max-[370px]:px-1!" onClick={() => setView(START)}>
              U.S.<span className="-ml-1 max-[370px]:sr-only"> map</span>
            </Button>
          )}
          <Button
            aria-label="Zoom out"
            size="sm"
            className="size-9 bg-panel text-xl"
            disabled={!canPan}
            onClick={() => zoomTo(view.zoom / 2)}
          >
            −
          </Button>
          <Button
            aria-label="Zoom in"
            size="sm"
            className="size-9 bg-panel text-xl"
            disabled={!more}
            onClick={() => zoomTo(view.zoom * 2, focus.x, focus.y)}
          >
            +
          </Button>
        </div>
      </div>
      <div className="overflow-hidden px-5 py-3 sm:px-7">
        <div
          ref={frame}
          role="group"
          aria-label="U.S. charging hubs"
          tabIndex={canPan ? 0 : undefined}
          className={cx(
            "relative mx-auto w-full select-none lg:max-w-[max(29rem,calc(135dvh-20rem))]",
            canPan && "touch-none cursor-grab active:cursor-grabbing",
          )}
          style={{ aspectRatio: `${USA_WIDTH}/${USA_HEIGHT}` }}
          onKeyDown={(e) => {
            if (e.target !== e.currentTarget || !canPan) return;
            const delta: Record<string, number[]> = {
              ArrowUp: [0, -1],
              ArrowDown: [0, 1],
              ArrowLeft: [-1, 0],
              ArrowRight: [1, 0],
            };
            if (!delta[e.key]) return;
            e.preventDefault();
            const [dx, dy] = delta[e.key];
            zoomTo(view.zoom, view.x + (dx * 0.2) / view.zoom, view.y + (dy * 0.2) / view.zoom);
          }}
          onPointerDown={(e) => {
            if (!canPan || !e.isPrimary || e.button !== 0 || (e.target as HTMLElement).closest("button"))
              return;
            drag.current = { x: e.clientX, y: e.clientY, left: view.x, top: view.y };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            const d = drag.current;
            if (!d || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
            zoomTo(
              view.zoom,
              d.left + (d.x - e.clientX) / width / view.zoom,
              d.top + (d.y - e.clientY) / e.currentTarget.clientHeight / view.zoom,
            );
          }}
          onLostPointerCapture={() => {
            drag.current = null;
          }}
        >
          <div
            aria-hidden
            className="pointer-events-none absolute"
            style={{
              width: view.zoom * 100 + "%",
              height: view.zoom * 100 + "%",
              left: (0.5 - view.x * view.zoom) * 100 + "%",
              top: (0.5 - view.y * view.zoom) * 100 + "%",
            }}
          >
            <div className="map-layer bg-lamp-off" style={layer(fine ? "region" : "hub-board")} />
            <div className="map-layer bg-lamp-off" style={layer(fine ? "borders" : "states")} />
            {roads && <div className="map-layer bg-road" style={layer(fine ? "highways" : "roads")} />}
          </div>
          {lamps.map((lamp) => {
            const x = 0.5 + (lamp.x / USA_WIDTH - view.x) * view.zoom,
              y = 0.5 + (lamp.y / USA_HEIGHT - view.y) * view.zoom;
            if (x < 0 || x > 1 || y < 0 || y > 1) return null;
            const count = lamp.items.length;
            const mixed = lamp.open && lamp.items.some((item) => !item.open);
            return (
              <PopoverTrigger
                key={lamp.key}
                controller={controller}
                payload={lamp}
                aria-label={places(lamp) + ", " + plural(count, "hub")}
                className="group absolute grid -translate-x-1/2 -translate-y-1/2 cursor-pointer place-items-center rounded-full data-open:z-10"
                style={{ width: HIT, height: HIT, left: x * 100 + "%", top: y * 100 + "%" }}
              >
                <span
                  aria-hidden
                  className={cx(
                    "num grid place-items-center rounded-full border-2 border-hd text-[12px] leading-none font-bold shadow-[0_0_0_3px_var(--ocean),0_0_18px_2px_color-mix(in_oklab,var(--hd)_22%,transparent)] transition-transform group-hover:scale-110 group-data-open:outline-2 group-data-open:outline-offset-3 group-data-open:outline-ink",
                    count > 1 ? (count >= 10 ? "size-7" : "size-6") : "size-3",
                    lamp.open ? "bg-hd text-on-sign" : "bg-ocean text-hd",
                    mixed && "ring-2 ring-hd ring-offset-2 ring-offset-ocean",
                    active === lamp && "outline-2 outline-offset-4 outline-ink",
                  )}
                >
                  {count > 1 ? count : null}
                </span>
                {captions.has(lamp.key) && (
                  <span
                    aria-hidden
                    className="pointer-events-none absolute top-1/2 -translate-y-1/2 rounded bg-ocean/90 px-1.5 py-0.5 text-xs font-medium whitespace-nowrap text-ink"
                    style={captions.get(lamp.key)}
                  >
                    {lamp.items[0].city}
                  </span>
                )}
              </PopoverTrigger>
            );
          })}
          <Popover key={view.zoom} controller={controller} openOnHover delay={100} closeDelay={200}>
            <PopoverContent<HubLamp> side="top" sideOffset={6} className="rounded-lg bg-panel">
              {(state) =>
                state.payload ? (
                  <LampHubs
                    lamp={state.payload}
                    zoom={
                      more &&
                      state.payload.items.length > 1 &&
                      state.payload.items.some(
                        (row) =>
                          row.cell?.x !== state.payload?.items[0].cell?.x ||
                          row.cell?.y !== state.payload?.items[0].cell?.y,
                      )
                        ? () =>
                            zoomTo(view.zoom * 2, state.payload!.x / USA_WIDTH, state.payload!.y / USA_HEIGHT)
                        : undefined
                    }
                  />
                ) : null
              }
            </PopoverContent>
          </Popover>
        </div>
      </div>
      <div className="note flex min-h-12 flex-wrap items-center gap-x-5 gap-y-2 border-t border-line px-4 py-3">
        {activeHub ? (
          <span className="truncate text-ink">
            {activeHub.name}, {activeHub.state}
          </span>
        ) : (
          <>
            {rows.some((r) => r.status === "open") && (
              <span className="flex items-center gap-2">
                <Lamp kind="hd" />
                Open
              </span>
            )}
            {rows.some((r) => r.status !== "open") && (
              <span className="flex items-center gap-2">
                <Lamp kind="hd-planned" />
                Planned
              </span>
            )}
            {canPan ? "Drag to pan" : "Choose a dot to see hubs."}
          </>
        )}
      </div>
    </section>
  );
}

function LampHubs({ lamp, zoom }: { lamp: HubLamp; zoom?: () => void }) {
  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <PopoverTitle>{plural(lamp.items.length, "hub")}</PopoverTitle>
        {zoom && (
          <Button size="sm" onClick={zoom}>
            Zoom in here
          </Button>
        )}
      </div>
      <ul className="mt-2 max-h-[min(45dvh,22rem)] overflow-y-auto overscroll-contain">
        {lamp.items.map((row) => (
          <li key={row.slug} className="border-t border-line">
            <Link
              href={`/hubs/${row.slug}`}
              className="block py-2 font-medium hover:text-hd"
              prefetch={false}
            >
              {row.name}
              <span className="note mt-1 block font-normal">
                {row.city}, {row.state}. {STATUS_LABEL[row.status]}
                {row.reported ? ", reported" : ""}. {row.access}
                {row.noTrailers ? ", no trailers" : ""}
                {row.full ? ", operator reports full capacity" : ""}.
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

/** Label single-city markers where the name clears every tap target and previously placed label. */
function mapLabels(lamps: HubLamp[], view: typeof START, width: number) {
  const result = new Map<string, CSSProperties>();
  if (view.zoom === 1) return result;
  const height = (width * USA_HEIGHT) / USA_WIDTH;
  const points = lamps.map((l) => ({
    l,
    x: (0.5 + (l.x / USA_WIDTH - view.x) * view.zoom) * width,
    y: (0.5 + (l.y / USA_HEIGHT - view.y) * view.zoom) * height,
  }));
  const taken = points.map(({ x, y }) => ({ left: x - 17, right: x + 17, top: y - 17, bottom: y + 17 }));
  for (const { l, x, y } of points) {
    const city = l.items[0].city;
    if (x < 0 || x > width || y < 10 || y > height - 10 || l.items.some((r) => r.city !== city)) continue;
    const w = city.length * 8 + 16;
    for (const side of [1, -1]) {
      const left = side === 1 ? x + 18 : x - 18 - w,
        right = left + w;
      if (
        left < 0 ||
        right > width ||
        taken.some((r) => r.left < right && r.right > left && r.top < y + 11 && r.bottom > y - 11)
      )
        continue;
      result.set(l.key, side === 1 ? { left: "100%" } : { right: "100%" });
      taken.push({ left, right, top: y - 11, bottom: y + 11 });
      break;
    }
  }
  return result;
}
