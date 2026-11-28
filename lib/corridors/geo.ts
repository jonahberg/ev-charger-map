/** Small, dependency-free geometry for the corridor analysis. Distances are in statute miles. */

export type LngLat = [number, number];

/** Mean Earth radius (IUGG), in statute miles. */
export const EARTH_RADIUS_MILES = 3958.7613;

const RAD = Math.PI / 180;
const MILES_PER_DEGREE = EARTH_RADIUS_MILES * RAD;

/** Great-circle distance between two points. */
export function haversineMiles(a: LngLat, b: LngLat): number {
  const dLat = (b[1] - a[1]) * RAD;
  const dLng = (b[0] - a[0]) * RAD;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * RAD) * Math.cos(b[1] * RAD) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_MILES * Math.asin(Math.min(1, Math.sqrt(s)));
}

/** Length of a polyline along its vertices. */
export function lineMiles(coords: LngLat[]): number {
  let total = 0;
  for (let i = 1; i < coords.length; i += 1) total += haversineMiles(coords[i - 1], coords[i]);
  return total;
}

/**
 * The closest point to `p` on segment a-b, measured in a flat frame centred on
 * `p` (good to a fraction of a percent for segments tens of miles long).
 * `t` is the fraction of the way from a to b.
 */
export function nearestOnSegment(p: LngLat, a: LngLat, b: LngLat): { miles: number; t: number } {
  const k = Math.cos(p[1] * RAD) * MILES_PER_DEGREE;
  const ax = (a[0] - p[0]) * k;
  const ay = (a[1] - p[1]) * MILES_PER_DEGREE;
  const bx = (b[0] - p[0]) * k;
  const by = (b[1] - p[1]) * MILES_PER_DEGREE;
  const dx = bx - ax;
  const dy = by - ay;
  const lengthSquared = dx * dx + dy * dy;
  const t = lengthSquared === 0 ? 0 : Math.max(0, Math.min(1, -(ax * dx + ay * dy) / lengthSquared));
  return { miles: Math.hypot(ax + t * dx, ay + t * dy), t };
}

/** Degrees of latitude and longitude that cover `miles` around a latitude. */
export function degreesAround(lat: number, miles: number): { lat: number; lng: number } {
  return {
    lat: miles / MILES_PER_DEGREE,
    lng: miles / (MILES_PER_DEGREE * Math.max(0.05, Math.cos(lat * RAD))),
  };
}

/**
 * Douglas-Peucker simplification in a flat frame scaled for latitude. Returns
 * the indices of the vertices to keep (always the first and last, and any in
 * `keep`). `tolerance` is in degrees of latitude. With `planar`, the points are
 * already flat (projected map units) and the tolerance is in those units.
 */
export function simplifyIndices(
  coords: LngLat[],
  tolerance: number,
  keep: Iterable<number> = [],
  planar = false,
): number[] {
  const n = coords.length;
  if (n <= 2) return [...Array(n).keys()];
  const meanLat = coords.reduce((sum, c) => sum + c[1], 0) / n;
  const k = planar ? 1 : Math.cos(meanLat * RAD);
  const marked = new Uint8Array(n);
  marked[0] = 1;
  marked[n - 1] = 1;
  for (const index of keep) if (index >= 0 && index < n) marked[index] = 1;

  // Simplify each stretch between forced vertices separately.
  const anchors: number[] = [];
  for (let i = 0; i < n; i += 1) if (marked[i]) anchors.push(i);
  const stack: [number, number][] = [];
  for (let i = 1; i < anchors.length; i += 1) stack.push([anchors[i - 1], anchors[i]]);
  const tol2 = tolerance * tolerance;
  while (stack.length) {
    const [first, last] = stack.pop()!;
    if (last - first < 2) continue;
    const ax = coords[first][0] * k;
    const ay = coords[first][1];
    const dx = coords[last][0] * k - ax;
    const dy = coords[last][1] - ay;
    const len2 = dx * dx + dy * dy;
    let worst = -1;
    let worstDistance = 0;
    for (let i = first + 1; i < last; i += 1) {
      const px = coords[i][0] * k - ax;
      const py = coords[i][1] - ay;
      const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, (px * dx + py * dy) / len2));
      const ex = px - t * dx;
      const ey = py - t * dy;
      const d2 = ex * ex + ey * ey;
      if (d2 > worstDistance) {
        worstDistance = d2;
        worst = i;
      }
    }
    if (worst >= 0 && worstDistance > tol2) {
      marked[worst] = 1;
      stack.push([first, worst], [worst, last]);
    }
  }
  const kept: number[] = [];
  for (let i = 0; i < n; i += 1) if (marked[i]) kept.push(i);
  return kept;
}

/** Even-odd point-in-polygon over a set of rings (outer rings and holes alike). */
export function insideRings(p: LngLat, rings: LngLat[][]): boolean {
  let inside = false;
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
      const [xi, yi] = ring[i];
      const [xj, yj] = ring[j];
      if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) inside = !inside;
    }
  }
  return inside;
}

/** Signed area of a ring in square degrees; negative when the ring runs clockwise. */
export function ringArea(ring: LngLat[]): number {
  let sum = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    sum += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
  }
  return sum / 2;
}
