/**
 * The lamp board: the static US map divided into square cells, one lamp per
 * cell. A lamp's size and brightness follow the number of sites inside it.
 */

/** Cell size in map units: about 26 miles (see USA_UNITS_PER_MILE). */
export const LAMP_CELL = 8.6;

export interface Lamp {
  /** Centre of the cell on the static US map. */
  x: number;
  y: number;
  /** Sites in the cell. */
  count: number;
}

export function cellKey(x: number, y: number, cell = LAMP_CELL): string {
  return `${Math.floor(x / cell)},${Math.floor(y / cell)}`;
}

/** Counts points per cell. Returns one lamp per cell that holds at least one point. */
export function binLamps(points: Iterable<readonly [number, number]>, cell = LAMP_CELL): Lamp[] {
  const counts = new Map<string, number>();
  for (const [x, y] of points) {
    const key = cellKey(x, y, cell);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts].map(([key, count]) => {
    const [column, row] = key.split(",").map(Number);
    return { x: round1(column * cell + cell / 2), y: round1(row * cell + cell / 2), count };
  });
}

/** 0..1 on a log scale, so a cell with 5 sites is clearly lit beside one with 250. */
export function lampLevel(count: number, max: number): number {
  if (count <= 0 || max <= 0) return 0;
  return Math.min(1, Math.log(1 + count) / Math.log(1 + max));
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}
