import { describe, expect, it } from "vitest";
import { mileTicks, noteWidth, placeLabels } from "@/lib/corridors/strip";

describe("mileTicks", () => {
  it("uses 100-mile ticks with 500-mile majors on a cross-country route", () => {
    const { minor, major, ticks } = mileTicks(2456);
    expect([minor, major]).toEqual([100, 500]);
    expect(ticks[0]).toEqual({ mile: 100, major: false });
    expect(ticks.filter((tick) => tick.major).map((tick) => tick.mile)).toEqual([500, 1000, 1500, 2000]);
    expect(ticks[ticks.length - 1].mile).toBe(2400);
  });

  it("uses finer ticks on a short route", () => {
    const { minor, major } = mileTicks(285);
    expect([minor, major]).toEqual([10, 50]);
  });

  it("leaves no tick crowding the far end", () => {
    const { ticks } = mileTicks(1010);
    expect(ticks[ticks.length - 1].mile).toBe(950);
  });
});

describe("placeLabels", () => {
  const city = (name: string, at: number, priority: number) => ({ at, size: noteWidth(name), priority, item: name });

  it("keeps the most important label when two collide in one lane", () => {
    const placed = placeLabels([city("Fontana", 100, 1), city("Los Angeles", 110, 9)]);
    expect(placed.map((label) => label.item)).toEqual(["Los Angeles"]);
  });

  it("moves a colliding label to a second lane when there is one", () => {
    const placed = placeLabels([city("Fontana", 100, 1), city("Los Angeles", 110, 9)], { lanes: 2 });
    expect(placed.map((label) => [label.item, label.lane])).toEqual([
      ["Fontana", 1],
      ["Los Angeles", 0],
    ]);
  });

  it("slides labels at the edges back inside the strip", () => {
    const [placed] = placeLabels([city("Jacksonville", 898, 1)], { max: 900 });
    expect(placed.at + noteWidth("Jacksonville") / 2).toBeLessThanOrEqual(900);
  });
});
