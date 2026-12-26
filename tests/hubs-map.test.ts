import { describe, expect, it } from "vitest";
import { LAMP_CELL } from "@/lib/geo/lamps";
import {
  boardCells,
  fitHubs,
  NATIONAL,
  zoomFocus,
  cellCenter,
  groupLamps,
  lampDiameter,
  clusterLamps,
} from "@/lib/hubs/map";

const at = (column: number, row: number) => ({
  x: Math.round((column * LAMP_CELL + LAMP_CELL / 2) * 10) / 10,
  y: Math.round((row * LAMP_CELL + LAMP_CELL / 2) * 10) / 10,
});

describe("cellCenter", () => {
  it("snaps a point to the center of its cell", () => {
    expect(cellCenter({ x: 1, y: 1 })).toEqual(at(0, 0));
    expect(cellCenter({ x: 8.7, y: 17.3 })).toEqual(at(1, 2));
  });
});

describe("groupLamps", () => {
  it("puts hubs in one cell on one lamp, filled when any is open", () => {
    const lamps = groupLamps([
      { id: "a", cell: at(10, 4), open: false },
      { id: "b", cell: at(10, 4), open: true },
      { id: "c", cell: at(2, 4), open: false },
      { id: "d", cell: null, open: true },
    ]);
    expect(lamps.map((lamp) => lamp.items.map((item) => item.id))).toEqual([["c"], ["a", "b"]]);
    expect(lamps.map((lamp) => lamp.open)).toEqual([false, true]);
  });

  it("orders lamps west to east, then north to south", () => {
    const lamps = groupLamps([
      { cell: at(5, 9), open: true },
      { cell: at(5, 1), open: true },
      { cell: at(1, 30), open: true },
    ]);
    expect(lamps.map((lamp) => [lamp.x, lamp.y])).toEqual([
      [at(1, 30).x, at(1, 30).y],
      [at(5, 1).x, at(5, 1).y],
      [at(5, 9).x, at(5, 9).y],
    ]);
  });

  it("shrinks hit areas between neighbors so they never overlap", () => {
    const lamps = groupLamps([
      { cell: at(9, 42), open: true },
      { cell: at(10, 42), open: true },
      { cell: at(14, 42), open: true },
      { cell: at(40, 10), open: true },
    ]);
    expect(lamps.map((lamp) => lamp.reach)).toEqual([0, 0, 1, 2]);
    for (const a of lamps) {
      for (const b of lamps) {
        if (a === b) continue;
        const cells = Math.round(Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) / LAMP_CELL);
        expect(a.reach + b.reach).toBeLessThan(cells);
      }
    }
  });
});

describe("lampDiameter", () => {
  it("grows with the hubs a lamp holds, up to five", () => {
    expect(lampDiameter(1)).toBeLessThan(lampDiameter(2));
    expect(lampDiameter(5)).toBe(lampDiameter(40));
  });
});

describe("boardCells", () => {
  it("keeps the cell centers the land test accepts", () => {
    const cells = boardCells((x) => x < 10, 20, 9);
    expect(cells).toEqual([at(0, 0), at(0, 1)]);
  });
});

describe("touch targets", () => {
  it("regroups dense cells at each zoom without dropping or duplicating a hub", () => {
    const items = Array.from({ length: 46 }, (_, id) => ({
      id,
      cell: at(id % 9, Math.floor(id / 9)),
      open: id % 5 === 0,
    }));
    const lamps = groupLamps(items);
    for (const min of [5, 10, 40, 92]) {
      const clustered = clusterLamps(lamps, min);
      expect(clustered.flatMap((group) => group.items.map((item) => item.id)).sort((a, b) => a - b)).toEqual(
        items.map((item) => item.id),
      );
      for (const a of clustered) {
        expect(a.open).toBe(a.items.some((item) => item.open));
        for (const b of clustered)
          if (a !== b) expect(Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y))).toBeGreaterThanOrEqual(min);
      }
    }
  });
});

describe("fitting the selected hubs", () => {
  it("keeps national and empty selections at country scale", () => {
    expect(fitHubs([{ cell: at(1, 3) }, { cell: at(92, 20) }])).toEqual(NATIONAL);
    expect(fitHubs([{ cell: null }])).toEqual(NATIONAL);
  });
  it("keeps West Coast matches together, even near the edge", () => {
    const cells = [
      { x: 38.4, y: 263.3 },
      { x: 104.3, y: 366.2 },
    ];
    const view = fitHubs(cells.map((cell) => ({ cell })));
    expect(view.zoom).toBe(4);
    for (const cell of cells) {
      expect(Math.abs(cell.x / 975 - view.x) * view.zoom).toBeLessThan(0.4);
      expect(Math.abs(cell.y / 610 - view.y) * view.zoom).toBeLessThan(0.4);
    }
    expect(zoomFocus({ x: 0.25, y: 0.5, zoom: 2 }, cells).x).toBeCloseTo(104.3 / 975);
  });
});
