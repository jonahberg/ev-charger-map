import { describe, expect, it } from "vitest";
import { gapsAlong, longestGap } from "@/lib/corridors/analysis";

describe("gapsAlong", () => {
  it("measures from each end of the route and between stops", () => {
    const gaps = gapsAlong(100, [
      { mile: 70, site: "b" },
      { mile: 20, site: "a" },
    ]);
    expect(gaps).toEqual([
      { from: 0, to: 20, miles: 20, start: null, end: "a" },
      { from: 20, to: 70, miles: 50, start: "a", end: "b" },
      { from: 70, to: 100, miles: 30, start: "b", end: null },
    ]);
    expect(longestGap(gaps)?.miles).toBe(50);
  });

  it("makes the whole route one gap when nothing qualifies", () => {
    expect(gapsAlong(250, [])).toEqual([{ from: 0, to: 250, miles: 250, start: null, end: null }]);
  });

  it("makes no gap between stops at the same mile, or at the very ends", () => {
    const gaps = gapsAlong(100, [
      { mile: 0, site: "start" },
      { mile: 40, site: "x" },
      { mile: 40, site: "y" },
      { mile: 100, site: "end" },
    ]);
    expect(gaps.map((gap) => [gap.from, gap.to])).toEqual([
      [0, 40],
      [40, 100],
    ]);
    expect(gaps[1].start).toBe("y");
  });

  it("gives ties to the first gap along the route", () => {
    const gaps = gapsAlong(90, [
      { mile: 30, site: "a" },
      { mile: 60, site: "b" },
    ]);
    expect(longestGap(gaps)?.from).toBe(0);
    expect(longestGap([])).toBeNull();
  });
});
