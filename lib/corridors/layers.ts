import "server-only";
/** SVG mask layers for the national corridor map, drawn on the same projection as the hero map. */
import { simplifyIndices, type LngLat } from "./geo";
import { CORRIDORS, HUBS } from "./data";
import { projectUsa } from "@/lib/geo/usa";
import type { Phase } from "./types";

export const CORRIDOR_LAYERS = [
  "phase-1",
  "phase-2",
  "phase-3",
  "phase-4",
  "hubs-1",
  "hubs-3",
  "hubs-4",
] as const;
export type CorridorLayer = (typeof CORRIDOR_LAYERS)[number];

/** Line weight of each phase on the map, in map units (about pixels at full width). Earlier is heavier. */
export const PHASE_WEIGHT: Record<Phase, number> = { 1: 2.4, 2: 1.9, 3: 1.4, 4: 1.1 };

/** Projected path data for a line, split where it leaves the map, simplified to a third of a map unit. */
function linePath(coords: [number, number][]): string {
  const runs: LngLat[][] = [[]];
  for (const [lng, lat] of coords) {
    const point = projectUsa(lng, lat);
    if (point) runs[runs.length - 1].push(point);
    else if (runs[runs.length - 1].length) runs.push([]);
  }
  return runs
    .filter((run) => run.length >= 2)
    .map((run) => {
      // The projected plane is already flat, so simplify on it directly.
      const kept = simplifyIndices(run, 0.35, [], true);
      return kept.map((i, n) => `${n ? "L" : "M"}${run[i][0].toFixed(1)} ${run[i][1].toFixed(1)}`).join("");
    })
    .join("");
}

function ringPath(rings: [number, number][][]): string {
  return rings
    .map((ring) => {
      const points = ring.flatMap(([lng, lat]) => {
        const point = projectUsa(lng, lat);
        return point ? [point] : [];
      });
      if (points.length < 3) return "";
      return `${points.map(([x, y], n) => `${n ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("")}Z`;
    })
    .join("");
}

/** The body of one layer's SVG (without the outer element). */
export function corridorLayerBody(layer: CorridorLayer): string {
  if (layer.startsWith("phase-")) {
    const phase = Number(layer.slice(6)) as Phase;
    const d = CORRIDORS.lines
      .filter((line) => line.phase === phase)
      .map((line) => linePath(line.coords))
      .join("");
    return `<path d="${d}" fill="none" stroke="#000" stroke-width="${PHASE_WEIGHT[phase]}" stroke-linecap="round" stroke-linejoin="round"/>`;
  }
  const phase = Number(layer.slice(5)) as Phase;
  const set = HUBS.sets.find((entry) => entry.phases.includes(phase))!;
  const d = set.areas.map((area) => ringPath(area.rings)).join("");
  return `<path d="${d}" fill="#000" fill-opacity="0.16" fill-rule="evenodd" stroke="#000" stroke-opacity="0.7" stroke-width="0.7"/>`;
}
