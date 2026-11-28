import { describe, expect, it } from "vitest";
import {
  assessPull,
  changeCounts,
  diffDatasets,
  isEmptyChangeSet,
  updateChangeIndex,
  type ChangeSet,
} from "@/lib/data/diff";
import { dataset, station } from "./fixtures";

const before = dataset("2026-11-26", [
  station({ id: 1, name: "Kept", vehicleClass: "HD" }),
  station({ id: 2, name: "Opening", status: "P", vehicleClass: "HD", city: "Fontana" }),
  station({ id: 3, name: "Retagged", vehicleClass: "MD" }),
  station({ id: 4, name: "Bigger", maxKw: 150, ports: 4 }),
  station({ id: 5, name: "Gone", state: "NJ", status: "E", maxKw: 50, ports: 2 }),
]);

const after = dataset("2026-11-27", [
  station({ id: 1, name: "Kept", vehicleClass: "HD" }),
  station({ id: 2, name: "Opening", status: "E", vehicleClass: "HD", city: "Fontana" }),
  station({ id: 3, name: "Retagged", vehicleClass: "HD" }),
  station({ id: 4, name: "Bigger", maxKw: 400, ports: 4 }),
  station({ id: 6, name: "New", status: "P", vehicleClass: "MD", maxKw: 1200, ports: 8, access: "private" }),
]);

describe("diffDatasets", () => {
  const set = diffDatasets(before, after);

  it("dates the set by both snapshots", () => {
    expect(set.date).toBe("2026-11-27");
    expect(set.previousDate).toBe("2026-11-26");
  });

  it("lists added sites with the facts needed to place them", () => {
    expect(set.added).toEqual([
      {
        id: 6,
        name: "New",
        city: "Town",
        state: "CA",
        vehicleClass: "MD",
        before: null,
        after: { status: "planned", access: "private", maxKw: 1200, ports: 8 },
      },
    ]);
  });

  it("lists removed sites from the older record", () => {
    expect(set.removed).toEqual([
      {
        id: 5,
        name: "Gone",
        city: "Town",
        state: "NJ",
        vehicleClass: null,
        before: { status: "open", access: "public", maxKw: 50, ports: 2 },
        after: null,
      },
    ]);
  });

  it("names status changes in words", () => {
    expect(set.status).toEqual([
      {
        id: 2,
        name: "Opening",
        city: "Fontana",
        state: "CA",
        vehicleClass: "HD",
        before: "planned",
        after: "open",
      },
    ]);
  });

  it("records vehicle class changes, including a class that becomes reported", () => {
    expect(set.vehicleClass.map(({ id, before, after }) => ({ id, before, after }))).toEqual([
      { id: 3, before: "MD", after: "HD" },
    ]);
    const tagged = diffDatasets(
      dataset("a", [station({ id: 9, vehicleClass: null })]),
      dataset("b", [station({ id: 9, vehicleClass: "HD" })]),
    );
    expect(tagged.vehicleClass[0]).toMatchObject({ id: 9, before: null, after: "HD", vehicleClass: "HD" });
  });

  it("records changes in highest power or port count", () => {
    expect(set.power).toEqual([
      {
        id: 4,
        name: "Bigger",
        city: "Town",
        state: "CA",
        vehicleClass: null,
        before: { maxKw: 150, ports: 4 },
        after: { maxKw: 400, ports: 4 },
      },
    ]);
    const morePorts = diffDatasets(
      dataset("a", [station({ id: 9, ports: 4 })]),
      dataset("b", [station({ id: 9, ports: 6 })]),
    );
    expect(morePorts.power[0]).toMatchObject({ before: { ports: 4 }, after: { ports: 6 } });
  });

  it("ignores sites that did not change and fields it does not track", () => {
    const quiet = diffDatasets(
      dataset("a", [station({ id: 1, hours: "24 hours", pricing: null })]),
      dataset("b", [station({ id: 1, hours: "6am-10pm", pricing: "$0.50/kWh" })]),
    );
    expect(isEmptyChangeSet(quiet)).toBe(true);
  });

  it("sorts every list by id whatever the input order", () => {
    const shuffled = diffDatasets(
      dataset("a", []),
      dataset("b", [station({ id: 30 }), station({ id: 10 }), station({ id: 20 })]),
    );
    expect(shuffled.added.map((change) => change.id)).toEqual([10, 20, 30]);
  });

  it("counts each kind of change", () => {
    expect(changeCounts(set)).toEqual({
      added: 1,
      removed: 1,
      status: 1,
      vehicleClass: 1,
      power: 1,
      total: 5,
    });
  });
});

describe("assessPull", () => {
  it("accepts a complete pull", () => {
    expect(assessPull(16_900, { count: 16_800, date: "2026-11-26" })).toEqual({ ok: true });
    expect(assessPull(10_000, null)).toEqual({ ok: true });
  });

  it("refuses a pull with fewer than 10,000 sites", () => {
    const check = assessPull(9_999, null);
    expect(check.ok).toBe(false);
    if (!check.ok) expect(check.reason).toContain("9,999 sites");
  });

  it("refuses a pull under 80% of the previous snapshot", () => {
    const check = assessPull(13_000, { count: 17_000, date: "2026-11-26" });
    expect(check.ok).toBe(false);
    if (!check.ok) expect(check.reason).toMatch(/under 80% of the 17,000 in the 2026-11-26 snapshot/);
    expect(assessPull(13_600, { count: 17_000, date: "2026-11-26" }).ok).toBe(true);
  });
});

describe("updateChangeIndex", () => {
  const empty = (date: string): ChangeSet => diffDatasets(dataset("x", []), dataset(date, []));
  const withChange = (date: string): ChangeSet => diffDatasets(dataset("x", []), dataset(date, [station()]));

  it("puts the newest set first", () => {
    const index = updateChangeIndex(
      [withChange("2026-11-25"), withChange("2026-11-26")],
      withChange("2026-11-27"),
    );
    expect(index.map((set) => set.date)).toEqual(["2026-11-27", "2026-11-26", "2026-11-25"]);
  });

  it("leaves empty sets out", () => {
    expect(updateChangeIndex([withChange("2026-11-26")], empty("2026-11-27")).map((set) => set.date)).toEqual(
      ["2026-11-26"],
    );
  });

  it("replaces a set for the same date, so a rerun does not double count", () => {
    const rerun = diffDatasets(
      dataset("x", []),
      dataset("2026-11-27", [station({ id: 1 }), station({ id: 2 })]),
    );
    const index = updateChangeIndex([withChange("2026-11-27"), withChange("2026-11-26")], rerun);
    expect(index).toHaveLength(2);
    expect(index[0].added).toHaveLength(2);
    expect(updateChangeIndex([withChange("2026-11-27")], empty("2026-11-27"))).toEqual([]);
  });

  it("keeps 180 days", () => {
    const index = updateChangeIndex(
      [withChange("2026-05-31"), withChange("2026-06-01")],
      withChange("2026-11-27"),
    );
    expect(index.map((set) => set.date)).toEqual(["2026-11-27", "2026-06-01"]);
  });
});
