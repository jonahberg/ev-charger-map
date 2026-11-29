/**
 * The gate on the committed hub list, data/hubs/hubs.json: every record has a
 * source with its URL, publisher, read date and quote; every status, access
 * and other enum is known; no two records share a slug or a street address.
 * It checks rules, not counts, since research files keep replacing records.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { HubList } from "@/lib/hubs/types";
import { compareHubs, findDuplicates, validateHub } from "@/lib/hubs/validate";

const list = JSON.parse(
  readFileSync(path.join(process.cwd(), "data", "hubs", "hubs.json"), "utf8"),
) as HubList;

describe("data/hubs/hubs.json", () => {
  it("has a build time and at least one hub", () => {
    expect(Number.isNaN(Date.parse(list.generated))).toBe(false);
    expect(list.hubs.length).toBeGreaterThan(0);
  });

  it.each(list.hubs.map((hub) => [hub.slug, hub] as const))("%s is a sound record", (_, hub) => {
    expect(validateHub(hub)).toEqual([]);
  });

  it("holds one record per slug and per street address", () => {
    expect(findDuplicates(list.hubs)).toEqual([]);
  });

  it("is sorted by state, city and name", () => {
    expect(list.hubs.map((hub) => hub.slug)).toEqual([...list.hubs].sort(compareHubs).map((hub) => hub.slug));
  });

  it("calls every hub that rests on press alone reported", () => {
    for (const hub of list.hubs) {
      if (hub.sources.every((source) => source.kind === "press")) expect(hub.confidence).toBe("reported");
    }
  });

  it("gives a reviewed federal id only to a reviewed hub", () => {
    for (const hub of list.hubs) if (hub.federalIds.length) expect(hub.federalReviewed).toBe(true);
  });

  // Pages show hub.name as it is, so a name has to read well on its own (see decisions.json).
  describe("names", () => {
    it.each(list.hubs.map((hub) => [hub.slug, hub] as const))(
      "%s has a short name and operator",
      (_, hub) => {
        expect(hub.name.length).toBeLessThanOrEqual(40);
        expect(hub.operator.length).toBeLessThanOrEqual(30);
      },
    );

    it.each(list.hubs.map((hub) => [hub.slug, hub] as const))("%s names no state", (_, hub) => {
      expect(hub.name).not.toMatch(new RegExp(`(,|\\s)${hub.state}\\b`));
      expect(hub.name).not.toMatch(/,\s*[A-Z]{2}\b/);
    });

    it.each(list.hubs.map((hub) => [hub.slug, hub] as const))("%s names its operator once", (_, hub) => {
      const name = hub.name.toLowerCase();
      const operator = hub.operator.toLowerCase();
      expect(name.indexOf(operator)).toBe(name.lastIndexOf(operator));
    });

    it("gives every hub its own name", () => {
      const names = list.hubs.map((hub) => hub.name);
      expect(new Set(names).size).toBe(names.length);
    });
  });
});
