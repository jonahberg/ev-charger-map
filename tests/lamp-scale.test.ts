import { describe, expect, it } from "vitest";
import { lampScaleNote, lampsFor, lampUnit, lampUnitNote } from "@/lib/lamp-scale";

describe("lamp scale", () => {
  it("draws one lamp per thing when the largest value fits", () => {
    expect(lampUnit(7, 24)).toBe(1);
    expect(lampUnit(24, 24)).toBe(1);
  });

  it("steps up to a round unit when it does not", () => {
    expect(lampUnit(80, 24)).toBe(5);
    expect(lampUnit(117, 24)).toBe(5);
    expect(lampUnit(312, 24)).toBe(20);
    expect(lampUnit(25, 24)).toBe(2);
  });

  it("keeps the longest row within the room it was given", () => {
    for (const max of [1, 9, 49, 81, 117, 312, 999, 16081]) {
      const unit = lampUnit(max, 24);
      expect(lampsFor(max, unit)).toBeLessThanOrEqual(24);
    }
  });

  it("rounds to the nearest lamp but shows any count above zero", () => {
    expect(lampsFor(0, 5)).toBe(0);
    expect(lampsFor(1, 5)).toBe(1);
    expect(lampsFor(12, 5)).toBe(2);
    expect(lampsFor(13, 5)).toBe(3);
    expect(lampsFor(7, 1)).toBe(7);
  });

  it("states the unit in words", () => {
    expect(lampUnitNote(1, "site")).toBe("One lamp is one site.");
    expect(lampUnitNote(10, "port")).toBe("One lamp is 10 ports.");
    expect(lampUnitNote(1, "fast port")).toBe("One lamp is one fast port.");
  });

  it("says how lamps round only when one lamp stands for more than one thing", () => {
    expect(lampScaleNote(1, "site")).toBe("One lamp is one site.");
    const note = lampScaleNote(5, "site");
    expect(note.startsWith("One lamp is 5 sites.")).toBe(true);
    expect(note).toContain("rounds to the nearest lamp");
    expect(note).toContain("at least one");
  });
});
