import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { hasMegawatt, topKw } from "@/lib/hubs/chargers";
import {
  chargerTotal,
  countHubs,
  hasPullThrough,
  hubCounts,
  isAnyTruck,
  isOpen,
  noTrailers,
} from "@/lib/hubs/stats";
import type { HubList } from "@/lib/hubs/types";
import { hub, source } from "./hub-fixtures";

describe("noTrailers", () => {
  it("reads the operator's own words that trailers are not permitted, and nothing looser", () => {
    expect(noTrailers(hub({ trailerNote: "Trailers: Not permitted" }))).toBe(true);
    expect(noTrailers(hub({ trailerNote: "No trailers at this site." }))).toBe(true);
    expect(noTrailers(hub({ trailerNote: null }))).toBe(false);
    for (const note of [
      "Amenities include 'Truck/trailer parking'.",
      "Pull-through, trailer friendly, no height restrictions",
      '"Pull-through lanes" / "No backing in with a chassis".',
      "Trailers permitted",
      "No trailer parking stated",
    ]) {
      expect(noTrailers(hub({ trailerNote: note })), note).toBe(false);
    }
  });

  it("flags exactly the hubs on the list whose note says so", () => {
    const list = JSON.parse(
      readFileSync(path.join(process.cwd(), "data", "hubs", "hubs.json"), "utf8"),
    ) as HubList;
    const words = /\b(not permitted|no trailers)\b/i;
    const flagged = list.hubs.filter(noTrailers);
    for (const entry of list.hubs) {
      expect(noTrailers(entry), entry.slug).toBe(words.test(entry.trailerNote ?? ""));
    }
    // The four open hubs whose operator says "Trailers: Not permitted" on November 28, 2026, pinned by slug
    // while their notes still say so.
    for (const slug of [
      "wattev-gardena",
      "wattev-port-of-long-beach",
      "wattev-port-of-oakland",
      "wattev-vernon",
    ]) {
      const entry = list.hubs.find((candidate) => candidate.slug === slug);
      if (entry && words.test(entry.trailerNote ?? "")) expect(flagged).toContain(entry);
    }
  });
});

const press = { sources: [source({ kind: "press" })], confidence: "reported" as const };

describe("hub counts", () => {
  it("split every count into confirmed and reported", () => {
    const hubs = [hub(), hub(press), hub({ ...press, status: "building" })];
    expect(countHubs(hubs, isOpen)).toEqual({ total: 2, confirmed: 1, reported: 1 });
    expect(countHubs(hubs)).toEqual({ total: 3, confirmed: 1, reported: 2 });
  });

  it("count open, being built and announced hubs by status", () => {
    const counts = hubCounts([
      hub(),
      hub({ status: "building" }),
      hub({ status: "announced" }),
      hub({ status: "announced" }),
    ]);
    expect(counts.open.total).toBe(1);
    expect(counts.building.total).toBe(1);
    expect(counts.announced.total).toBe(2);
    expect(counts.all.total).toBe(4);
  });

  it("count only stated any-truck access as open to any truck", () => {
    expect(isAnyTruck(hub())).toBe(true);
    for (const access of ["unknown", "reservation", "account", "maker-network"] as const) {
      expect(isAnyTruck(hub({ access }))).toBe(false);
    }
    expect(hubCounts([hub(), hub({ access: "unknown" })]).anyTruck.total).toBe(1);
  });

  it("count megawatt charging from MCS and Megacharger entries only", () => {
    expect(hasMegawatt(hub({ chargers: [{ count: 2, connector: "MCS", kw: null }] }))).toBe(true);
    expect(hasMegawatt(hub({ chargers: [{ count: null, connector: "Megacharger", kw: 1200 }] }))).toBe(true);
    expect(hasMegawatt(hub({ chargers: [{ count: 4, connector: null, kw: 1200 }] }))).toBe(false);
    expect(hasMegawatt(hub({ chargers: [] }))).toBe(false);
  });

  it("count pull-through only where a source states some", () => {
    expect(hasPullThrough(hub({ pullThrough: 12 }))).toBe(true);
    expect(hasPullThrough(hub({ pullThrough: true }))).toBe(true);
    expect(hasPullThrough(hub({ pullThrough: 0 }))).toBe(false);
    expect(hasPullThrough(hub({ pullThrough: false }))).toBe(false);
    expect(hasPullThrough(hub({ pullThrough: null }))).toBe(false);
  });
});

describe("chargerTotal", () => {
  it("adds up the counts and says when some are missing or none are listed", () => {
    expect(
      chargerTotal(
        hub({
          chargers: [
            { count: 54, connector: "CCS", kw: 360 },
            { count: 6, connector: "MCS", kw: 1200 },
          ],
        }),
      ),
    ).toEqual({
      total: 60,
      partial: false,
      stated: true,
    });
    expect(
      chargerTotal(
        hub({
          chargers: [
            { count: 4, connector: "CCS", kw: null },
            { count: null, connector: "MCS", kw: null },
          ],
        }),
      ),
    ).toEqual({
      total: 4,
      partial: true,
      stated: true,
    });
    expect(chargerTotal(hub({ chargers: [] }))).toEqual({ total: 0, partial: false, stated: false });
  });

  it("gives the top power stated, or null", () => {
    expect(
      topKw(
        hub({
          chargers: [
            { count: 4, connector: "CCS", kw: 240 },
            { count: 1, connector: "MCS", kw: 1200 },
          ],
        }),
      ),
    ).toBe(1200);
    expect(topKw(hub({ chargers: [{ count: 4, connector: null, kw: null }] }))).toBeNull();
  });
});
