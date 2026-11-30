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
}

function pointOf(hub: Hub): { lat: number; lng: number } | null {
  return hub.lat === null || hub.lng === null ? null : { lat: hub.lat, lng: hub.lng };
}

export function nearbyHubs(origin: Hub, hubs: readonly Hub[], limit = 3): NearbyHub[] {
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
    });
  }
  return found
    .sort((a, b) => a.miles - b.miles || a.hub.slug.localeCompare(b.hub.slug))
    .slice(0, Math.max(0, limit));
}

/**
 * "12 mi", or "About 12 mi" when a point is a city's center. Two hubs placed on
 * the same city's center read "Same town", since no distance was measured.
 */
export function distanceText(nearby: Pick<NearbyHub, "miles" | "approximate">): string {
  if (!nearby.approximate) return formatMiles(nearby.miles);
  if (nearby.miles < 1) return "Same town";
  return `About ${formatMiles(nearby.miles)}`;
}
