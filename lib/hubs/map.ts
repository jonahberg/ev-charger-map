/** Project on the server and group points at the actual screen scale in the browser. */
import { USA_WIDTH, USA_HEIGHT } from "../geo/size";
import { LAMP_CELL } from "../geo/lamps";

/** A point on the static US map, in its own units (975 by 610). */
export interface MapPoint {
  x: number;
  y: number;
}

const round1 = (value: number) => Math.round(value * 10) / 10;

/** The center of the lamp cell a point falls in. */
export function cellCenter(point: MapPoint, cell = LAMP_CELL): MapPoint {
  return {
    x: round1(Math.floor(point.x / cell) * cell + cell / 2),
    y: round1(Math.floor(point.y / cell) * cell + cell / 2),
  };
}

/** One lit lamp: the hubs in its cell. */
export interface MapLamp<T> {
  key: string;
  /** The cell's center on the static map. */
  x: number;
  y: number;
  items: T[];
  /** At least one of its hubs is open: a filled lamp. Otherwise hollow. */
  open: boolean;
  /**
   * How many cells the lamp's hit area reaches out on each side, 0 to 2. Lamps
   * in neighboring cells get 0, so their hit areas tile the board and never
   * cover one another; a lamp on its own gets a larger target.
   */
  reach: number;
}

const MAX_REACH = 2;

/**
 * Groups items into lamps by the cell they sit in, west to east and then north
 * to south, which is also the order a keyboard visits them. Items with no
 * point are left off the map.
 */
export function groupLamps<T extends { cell: MapPoint | null; open: boolean }>(
  items: readonly T[],
  cell = LAMP_CELL,
): MapLamp<T>[] {
  const lamps = new Map<string, MapLamp<T>>();
  for (const item of items) {
    if (!item.cell) continue;
    const key = `${item.cell.x},${item.cell.y}`;
    const lamp = lamps.get(key);
    if (lamp) {
      lamp.items.push(item);
      lamp.open ||= item.open;
    } else {
      lamps.set(key, {
        key,
        x: item.cell.x,
        y: item.cell.y,
        items: [item],
        open: item.open,
        reach: MAX_REACH,
      });
    }
  }
  const list = [...lamps.values()].sort((a, b) => a.x - b.x || a.y - b.y);
  for (const lamp of list) {
    let nearest = Infinity;
    for (const other of list) {
      if (other === lamp) continue;
      const cells = Math.round(Math.max(Math.abs(other.x - lamp.x), Math.abs(other.y - lamp.y)) / cell);
      nearest = Math.min(nearest, cells);
    }
    // Two squares of reach a and b never overlap while a + b < distance.
    lamp.reach = Math.max(0, Math.min(MAX_REACH, Math.floor((nearest - 1) / 2)));
  }
  return list;
}

/** A lamp's drawn diameter in pixels: a bigger lamp holds more hubs, up to five. */
export function lampDiameter(count: number): number {
  return [8, 10, 11, 12, 13][Math.min(5, Math.max(1, count)) - 1];
}

/** Every cell center on land: the unlit lamps of the board. */
export function boardCells(
  inside: (x: number, y: number) => boolean,
  width: number,
  height: number,
  cell = LAMP_CELL,
): MapPoint[] {
  const cells: MapPoint[] = [];
  for (let row = 0; row * cell < height; row++) {
    for (let column = 0; column * cell < width; column++) {
      const x = round1(column * cell + cell / 2);
      const y = round1(row * cell + cell / 2);
      if (inside(x, y)) cells.push({ x, y });
    }
  }
  return cells;
}

/**
 * At national scale several cells can fit under one fingertip. Merge the closest
 * pair of overlapping targets until each can be pressed independently. Use the
 * weighted center, retaining every hub, and re-evaluate on resize or zoom.
 */
export function clusterLamps<T>(lamps: readonly MapLamp<T>[], separation: number): MapLamp<T>[] {
  const groups = [...lamps];
  for (;;) {
    let closest = separation;
    let first = -1;
    let second = -1;
    for (let i = 0; i < groups.length; i++) {
      for (let j = i + 1; j < groups.length; j++) {
        const a = groups[i],
          b = groups[j];
        const d = Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
        if (d < closest) {
          closest = d;
          first = i;
          second = j;
        }
      }
    }
    if (first < 0) break;
    const a = groups[first],
      b = groups[second];
    const t = b.items.length / (a.items.length + b.items.length);
    groups[first] = {
      key: a.key + "|" + b.key,
      items: [...a.items, ...b.items],
      open: a.open || b.open,
      reach: 0,
      x: a.x + t * (b.x - a.x),
      y: a.y + t * (b.y - a.y),
    };
    groups.splice(second, 1);
  }
  return groups.sort((a, b) => a.x - b.x || a.y - b.y);
}

export const NATIONAL = { x: 0.5, y: 0.5, zoom: 1 };

/** All matching points stay in frame, with room to spare for the markers. */
export function fitHubs(rows: readonly { cell: MapPoint | null }[]) {
  const points = rows.flatMap((row) => (row.cell ? [row.cell] : []));
  if (!points.length) return NATIONAL;
  const xs = points.map((p) => p.x / USA_WIDTH);
  const ys = points.map((p) => p.y / USA_HEIGHT);
  const left = Math.min(...xs),
    right = Math.max(...xs),
    top = Math.min(...ys),
    bottom = Math.max(...ys);
  const span = Math.max(right - left, bottom - top);
  const zoom = [4, 2].find((z) => span * z <= 0.78);
  return zoom ? { x: (left + right) / 2, y: (top + bottom) / 2, zoom } : NATIONAL;
}

/** When zooming in on the ocean or an empty stretch, keep the closest visible hub. */
export function zoomFocus(view: typeof NATIONAL, lamps: readonly MapPoint[]) {
  const distance = (p: MapPoint) =>
    Math.max(Math.abs(p.x / USA_WIDTH - view.x), Math.abs(p.y / USA_HEIGHT - view.y)) * view.zoom;
  const nearest = lamps.reduce<MapPoint | null>(
    (best, p) => (!best || distance(p) < distance(best) ? p : best),
    null,
  );
  if (nearest && distance(nearest) > 0.2 && distance(nearest) <= 0.5)
    return { x: nearest.x / USA_WIDTH, y: nearest.y / USA_HEIGHT };
  return view;
}
