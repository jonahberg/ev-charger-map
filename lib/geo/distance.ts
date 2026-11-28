/** Mean radius of the Earth in statute miles. */
const EARTH_RADIUS_MILES = 3958.8;

export interface LatLng {
  lat: number;
  lng: number;
}

const toRadians = (degrees: number) => (degrees * Math.PI) / 180;

/** Great-circle (haversine) distance between two points, in miles. */
export function distanceMiles(a: LatLng, b: LatLng): number {
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(a.lat)) * Math.cos(toRadians(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_MILES * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * The candidates closest to an origin, nearest first, each with its distance in miles.
 * A candidate with the origin's own id is skipped. Ties keep the lower id first.
 */
export function nearest<T extends LatLng & { id: number }>(
  origin: LatLng & { id?: number },
  candidates: readonly T[],
  limit: number,
): (T & { miles: number })[] {
  return candidates
    .filter((candidate) => candidate.id !== origin.id)
    .map((candidate) => ({ ...candidate, miles: distanceMiles(origin, candidate) }))
    .sort((a, b) => a.miles - b.miles || a.id - b.id)
    .slice(0, Math.max(0, limit));
}

/** "0.4 mi" under ten miles, whole miles above: "12 mi", "1,204 mi". */
export function formatMiles(miles: number): string {
  if (miles < 9.95) return `${miles.toFixed(1)} mi`;
  return `${new Intl.NumberFormat("en-US").format(Math.round(miles))} mi`;
}
