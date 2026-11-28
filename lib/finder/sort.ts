import type { SortKey } from "./state";
import type { FinderSite } from "./types";

/** [west, south, east, north] in degrees. */
export type Bounds = [number, number, number, number];

export function inBounds(site: { lng: number; lat: number }, [west, south, east, north]: Bounds): boolean {
  if (site.lat < south || site.lat > north) return false;
  return west <= east ? site.lng >= west && site.lng <= east : site.lng >= west || site.lng <= east;
}

const EARTH_KM = 6371.0088;
const RAD = Math.PI / 180;

/** Great-circle distance in kilometers. */
export function distanceKm(a: { lng: number; lat: number }, b: { lng: number; lat: number }): number {
  const dLat = (b.lat - a.lat) * RAD;
  const dLng = (b.lng - a.lng) * RAD;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Heavy-duty first, then medium-duty, then every other site. */
function classRank(site: FinderSite): number {
  return site.vehicleClass === "HD" ? 0 : site.vehicleClass === "MD" ? 1 : 2;
}

/**
 * Orders sites for the list: heavy-duty first, then medium-duty, then the rest,
 * and within each by the reader's choice. Ties break on name, then id, so the
 * order never shuffles between renders.
 */
export function sortSites(
  sites: readonly FinderSite[],
  key: SortKey,
  center: { lng: number; lat: number },
): FinderSite[] {
  const distance = new Map<number, number>();
  if (key === "nearest") for (const site of sites) distance.set(site.id, distanceKm(site, center));
  return [...sites].sort((a, b) => {
    const rank = classRank(a) - classRank(b);
    if (rank) return rank;
    const order =
      key === "ports"
        ? b.ports - a.ports || b.maxKw - a.maxKw
        : key === "power"
          ? b.maxKw - a.maxKw || b.ports - a.ports
          : distance.get(a.id)! - distance.get(b.id)!;
    if (order) return order;
    return (a.name ?? "").localeCompare(b.name ?? "") || a.id - b.id;
  });
}
