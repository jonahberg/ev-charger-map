/**
 * The gaps between stops along a route. Pure functions over plain data, so
 * the route pages' numbers can be tested without the dataset.
 */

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
