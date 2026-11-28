/** Placing points (charging sites, cities) on a route's centreline. */
import { degreesAround, nearestOnSegment, type LngLat } from "./geo";
import type { Stretch } from "./types";

/** A site counts as on a route when it is within this many miles of the centreline, in a straight line. */
export const ON_ROUTE_MILES = 5;

export interface RouteShape {
  /** Vertices as [longitude, latitude, mile from the start]. */
  line: [number, number, number][];
  stretches: Stretch[];
}

export interface Placement {
  /** Straight-line distance from the point to the centreline. */
  offMiles: number;
  /** Mile position of the nearest point on the centreline. */
  mile: number;
}

interface Chunk {
  from: number;
  to: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

const CHUNK = 24;
const chunkCache = new WeakMap<RouteShape["line"], { chunks: Chunk[]; skip: Uint8Array }>();

/**
 * Line segments inside a straight join (a hole with no mapped road) are skipped,
 * so nothing is placed on a road that is not there.
 */
function index(shape: RouteShape) {
  const cached = chunkCache.get(shape.line);
  if (cached) return cached;
  const { line } = shape;
  const straight = shape.stretches.filter((stretch) => stretch.kind === "straight");
  const skip = new Uint8Array(Math.max(0, line.length - 1));
  for (let i = 0; i < line.length - 1; i += 1) {
    const a = line[i][2];
    const b = line[i + 1][2];
    if (straight.some((stretch) => a >= stretch.from - 1e-6 && b <= stretch.to + 1e-6)) skip[i] = 1;
  }
  const chunks: Chunk[] = [];
  for (let from = 0; from < line.length - 1; from += CHUNK) {
    const to = Math.min(line.length - 1, from + CHUNK);
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = from; i <= to; i += 1) {
      minX = Math.min(minX, line[i][0]);
      maxX = Math.max(maxX, line[i][0]);
      minY = Math.min(minY, line[i][1]);
      maxY = Math.max(maxY, line[i][1]);
    }
    chunks.push({ from, to, minX, maxX, minY, maxY });
  }
  const built = { chunks, skip };
  chunkCache.set(shape.line, built);
  return built;
}

/**
 * The nearest point on the centreline to `point`, if it lies within `maxMiles`.
 * Mile positions are interpolated between vertices, so they follow the
 * full-detail centreline the route was measured on.
 */
export function locateOnRoute(shape: RouteShape, point: LngLat, maxMiles = ON_ROUTE_MILES): Placement | null {
  const { chunks, skip } = index(shape);
  const { line } = shape;
  const pad = degreesAround(point[1], maxMiles);
  let best: Placement | null = null;
  for (const chunk of chunks) {
    if (
      point[0] < chunk.minX - pad.lng ||
      point[0] > chunk.maxX + pad.lng ||
      point[1] < chunk.minY - pad.lat ||
      point[1] > chunk.maxY + pad.lat
    ) {
      continue;
    }
    for (let i = chunk.from; i < chunk.to; i += 1) {
      if (skip[i]) continue;
      const a = line[i];
      const b = line[i + 1];
      const hit = nearestOnSegment(point, [a[0], a[1]], [b[0], b[1]]);
      if (hit.miles <= maxMiles && (!best || hit.miles < best.offMiles)) {
        best = { offMiles: hit.miles, mile: a[2] + hit.t * (b[2] - a[2]) };
      }
    }
  }
  return best;
}
