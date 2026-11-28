/**
 * The corridor analysis: which charging sites sit on a route and where, the
 * gaps between them, and how the federal corridor phases are covered. Pure
 * functions over plain data, so every number on the corridor pages can be
 * tested without the dataset.
 */
import { degreesAround, insideRings, nearestOnSegment, type LngLat } from "./geo";
import { locateOnRoute, ON_ROUTE_MILES, type RouteShape } from "./place";
import type { HubArea, Phase } from "./types";

export interface Located {
  lng: number;
  lat: number;
}

export interface Placed<S> {
  site: S;
  /** Mile position along the route's centreline. */
  mile: number;
  /** Straight-line miles from the site to the centreline. */
  offMiles: number;
}

/** Every site within `maxMiles` of the route, in route order (then nearest first). */
export function placeSites<S extends Located>(
  shape: RouteShape,
  sites: S[],
  maxMiles = ON_ROUTE_MILES,
): Placed<S>[] {
  const placed: Placed<S>[] = [];
  for (const site of sites) {
    const hit = locateOnRoute(shape, [site.lng, site.lat], maxMiles);
    if (hit) placed.push({ site, mile: hit.mile, offMiles: hit.offMiles });
  }
  return placed.sort((a, b) => a.mile - b.mile || a.offMiles - b.offMiles);
}

export interface Gap<S> {
  /** Mile positions of the two ends. */
  from: number;
  to: number;
  miles: number;
  /** The site at each end, or null where the gap runs to an end of the route. */
  start: S | null;
  end: S | null;
}

/**
 * The stretches between consecutive stops along a route of `length` miles,
 * including from the start of the route to the first stop and from the last
 * stop to the end. With no stops, the whole route is one gap. Stops at the same
 * mile make no gap.
 */
export function gapsAlong<S>(length: number, stops: { mile: number; site: S }[]): Gap<S>[] {
  const sorted = [...stops].sort((a, b) => a.mile - b.mile);
  const gaps: Gap<S>[] = [];
  let from = 0;
  let start: S | null = null;
  for (const stop of sorted) {
    const mile = Math.min(Math.max(stop.mile, 0), length);
    if (mile - from > 1e-9) gaps.push({ from, to: mile, miles: mile - from, start, end: stop.site });
    from = mile;
    start = stop.site;
  }
  if (length - from > 1e-9 || !gaps.length)
    gaps.push({ from, to: length, miles: length - from, start, end: null });
  return gaps;
}

/** The longest gap, or null for none. Ties go to the first along the route. */
export function longestGap<G extends { miles: number }>(gaps: G[]): G | null {
  let best: G | null = null;
  for (const gap of gaps) if (!best || gap.miles > best.miles) best = gap;
  return best;
}

export interface PhaseLine {
  phase: Phase;
  coords: [number, number][];
}

/** A grid over corridor line segments, for "which phase's corridors is this point near". */
export interface CorridorIndex {
  cell: number;
  cells: Map<string, { a: LngLat; b: LngLat; phase: Phase }[]>;
}

export function indexCorridors(lines: PhaseLine[], cell = 0.25): CorridorIndex {
  const cells: CorridorIndex["cells"] = new Map();
  for (const line of lines) {
    for (let i = 1; i < line.coords.length; i += 1) {
      const a = line.coords[i - 1];
      const b = line.coords[i];
      const entry = { a, b, phase: line.phase };
      for (
        let x = Math.floor(Math.min(a[0], b[0]) / cell);
        x <= Math.floor(Math.max(a[0], b[0]) / cell);
        x += 1
      ) {
        for (
          let y = Math.floor(Math.min(a[1], b[1]) / cell);
          y <= Math.floor(Math.max(a[1], b[1]) / cell);
          y += 1
        ) {
          const key = `${x}:${y}`;
          const list = cells.get(key);
          if (list) list.push(entry);
          else cells.set(key, [entry]);
        }
      }
    }
  }
  return { cell, cells };
}

/**
 * The earliest phase whose corridors pass within `maxMiles` of a point, or
 * null. Corridors are cumulative, so a point near a Phase 1 corridor is on the
 * corridors of every phase.
 */
export function earliestPhaseNear(
  index: CorridorIndex,
  point: LngLat,
  maxMiles = ON_ROUTE_MILES,
): Phase | null {
  const pad = degreesAround(point[1], maxMiles);
  const { cell } = index;
  let best: Phase | null = null;
  for (
    let x = Math.floor((point[0] - pad.lng) / cell);
    x <= Math.floor((point[0] + pad.lng) / cell);
    x += 1
  ) {
    for (
      let y = Math.floor((point[1] - pad.lat) / cell);
      y <= Math.floor((point[1] + pad.lat) / cell);
      y += 1
    ) {
      for (const entry of index.cells.get(`${x}:${y}`) ?? []) {
        if (best !== null && entry.phase >= best) continue;
        if (nearestOnSegment(point, entry.a, entry.b).miles <= maxMiles) best = entry.phase;
      }
    }
  }
  return best;
}

/** For each hub area, whether at least one of the points lies inside it (holes excluded). */
export function hubsReached(areas: HubArea[], points: LngLat[]): boolean[] {
  return areas.map((area) => points.some((point) => insideRings(point, area.rings)));
}
