/** Layout for the route strip: place labels that do not collide. */

export interface LabelCandidate<T> {
  /** Centre position along the strip, in pixels. */
  at: number;
  /** Extent along the strip, in pixels. */
  size: number;
  /** Higher goes first. */
  priority: number;
  item: T;
}

/**
 * Places labels in up to `lanes` rows without overlap, most important first.
 * Lane 0 is nearest the line; a label in a farther lane has a tick that runs
 * down through the nearer lanes, so no label may sit across another's tick.
 * Labels that fit nowhere are dropped. Returns the placed ones in strip order.
 */
export function placeLabels<T>(
  candidates: LabelCandidate<T>[],
  {
    lanes = 1,
    gap = 6,
    min = 0,
    max = Infinity,
  }: { lanes?: number; gap?: number; min?: number; max?: number } = {},
): { item: T; at: number; lane: number }[] {
  const placed: { item: T; at: number; lane: number; from: number; to: number; tick: number }[] = [];
  for (const candidate of [...candidates].sort((a, b) => b.priority - a.priority)) {
    // Keep labels inside the strip by sliding them in from the edges.
    const half = candidate.size / 2;
    const at = Math.min(Math.max(candidate.at, min + half), max - half);
    const from = at - half - gap / 2;
    const to = at + half + gap / 2;
    const tick = candidate.at;
    for (let lane = 0; lane < lanes; lane += 1) {
      const fits = placed.every((other) => {
        if (other.lane === lane) return to <= other.from || from >= other.to;
        if (other.lane > lane) return other.tick <= from || other.tick >= to;
        return tick <= other.from || tick >= other.to;
      });
      if (fits) {
        placed.push({ item: candidate.item, at, lane, from, to, tick });
        break;
      }
    }
  }
  return placed.sort((a, b) => a.at - b.at).map(({ item, at, lane }) => ({ item, at, lane }));
}
