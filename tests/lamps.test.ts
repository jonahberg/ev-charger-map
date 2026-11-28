import { describe, expect, it } from "vitest";
import { binLamps, cellKey, LAMP_CELL, lampLevel } from "@/lib/geo/lamps";

describe("binLamps", () => {
  it("counts points per cell and centres each lamp in its cell", () => {
    const lamps = binLamps([
      [1, 1],
      [2, 3],
      [LAMP_CELL + 1, 1],
    ]);
    expect(lamps).toHaveLength(2);
    const first = lamps.find((lamp) => lamp.count === 2);
    expect(first).toMatchObject({ x: 4.3, y: 4.3, count: 2 });
    expect(lamps.find((lamp) => lamp.count === 1)).toMatchObject({ x: 12.9, y: 4.3 });
  });

  it("puts points on either side of a cell edge in different cells", () => {
    expect(cellKey(LAMP_CELL - 0.01, 0)).not.toBe(cellKey(LAMP_CELL + 0.01, 0));
  });
});

describe("lampLevel", () => {
  it("is 0 for an empty cell and 1 for the fullest", () => {
    expect(lampLevel(0, 278)).toBe(0);
    expect(lampLevel(278, 278)).toBe(1);
  });

  it("uses a log scale so small counts are still clearly lit", () => {
    const five = lampLevel(5, 278);
    expect(five).toBeGreaterThan(0.25);
    expect(five).toBeLessThan(0.4);
    expect(lampLevel(50, 278)).toBeGreaterThan(five);
  });
});
