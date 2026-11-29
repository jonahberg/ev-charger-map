import { describe, expect, it } from "vitest";
import { placeLabels } from "@/lib/corridors/strip";

/** About the width of a label in the 13px note face. */
const noteWidth = (text: string) => text.length * 7.5;

describe("placeLabels", () => {
  const city = (name: string, at: number, priority: number) => ({
    at,
    size: noteWidth(name),
    priority,
    item: name,
  });

  it("keeps the most important label when two collide in one lane", () => {
    const placed = placeLabels([city("Fontana", 100, 1), city("Los Angeles", 110, 9)]);
    expect(placed.map((label) => label.item)).toEqual(["Los Angeles"]);
  });

  it("moves a colliding label to a second lane when there is one", () => {
    // The labels overlap, but Fontana's tick (x = 160) clears the Los Angeles label (x = 69..151).
    const placed = placeLabels([city("Fontana", 160, 1), city("Los Angeles", 110, 9)], { lanes: 2 });
    expect(placed.map((label) => [label.item, label.lane])).toEqual([
      ["Los Angeles", 0],
      ["Fontana", 1],
    ]);
  });

  it("never lets a label sit across the tick of a label in a farther lane", () => {
    // Los Angeles slides in from the edge to cover x = 0..82; Fontana's tick at x = 60 would cross it.
    const placed = placeLabels([city("Los Angeles", 5, 9), city("Fontana", 60, 1)], {
      lanes: 2,
      min: 0,
      max: 900,
    });
    expect(placed.map((label) => label.item)).toEqual(["Los Angeles"]);
  });

  it("slides labels at the edges back inside the strip", () => {
    const [placed] = placeLabels([city("Jacksonville", 898, 1)], { max: 900 });
    expect(placed.at + noteWidth("Jacksonville") / 2).toBeLessThanOrEqual(900);
  });
});
