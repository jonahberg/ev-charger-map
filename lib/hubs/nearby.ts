/**
 * The hubs nearest to one hub, by straight line. A hub without a point has no
 * neighbors and is nobody's neighbor. When either point is a city's center,
 * the distance is only approximate, and the page says so.
 */
import { distanceMiles, formatMiles } from "../geo/distance";
import type { Hub } from "./types";

export interface NearbyHub {
  hub: Hub;
  miles: number;
  /** One of the two points is a city's center, not the hub's own. */
  approximate: boolean;
  /** The two hubs are in the same city and state. */
  sameTown: boolean;
}

function pointOf(hub: Hub): { lat: number; lng: number } | null {
  return hub.lat === null || hub.lng === null ? null : { lat: hub.lat, lng: hub.lng };
}

/**
 * The open hubs nearest to a hub, then the nearest not open yet, each group
 * nearest first: up to `open` of the first and `other` of the second, so a
 * hub's neighbors lead with places a truck can charge today.
 */
export function nearbyHubs(
  origin: Hub,
  hubs: readonly Hub[],
  { open = 3, other = 2 }: { open?: number; other?: number } = {},
): NearbyHub[] {
  const from = pointOf(origin);
  if (!from) return [];
  const found: NearbyHub[] = [];
  for (const hub of hubs) {
    if (hub.slug === origin.slug) continue;
    const to = pointOf(hub);
    if (!to) continue;
    found.push({
      hub,
      miles: distanceMiles(from, to),
      approximate: origin.coordsFrom === "city" || hub.coordsFrom === "city",
      sameTown: origin.city === hub.city && origin.state === hub.state,
    });
  }
  found.sort((a, b) => a.miles - b.miles || a.hub.slug.localeCompare(b.hub.slug));
  return [
    ...found.filter((entry) => entry.hub.status === "open").slice(0, Math.max(0, open)),
    ...found.filter((entry) => entry.hub.status !== "open").slice(0, Math.max(0, other)),
  ];
}

/**
 * "12 mi", or "About 12 mi" when a point is a city's center. Two hubs in the
 * same town placed at its center read "Same town", since no distance was
 * measured; `sameTown` must say they are, or the distance shows.
 */
export function distanceText(
  nearby: Pick<NearbyHub, "miles" | "approximate"> & { sameTown?: boolean },
): string {
  if (!nearby.approximate) return formatMiles(nearby.miles);
  if (nearby.miles < 1 && nearby.sameTown) return "Same town";
  return `About ${formatMiles(nearby.miles)}`;
}
