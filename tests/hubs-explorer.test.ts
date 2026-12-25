import { describe, expect, it } from "vitest";
import data from "@/data/hubs/hubs.json";
import { hasMegawattAnyMake, topKw } from "@/lib/hubs/chargers";
import { choicesMatch, explorerHref, exportParams, readExplorer } from "@/lib/hubs/explorer";
import { filterHubs, parseHubQuery } from "@/lib/hubs/export";
import { hasPullThrough } from "@/lib/hubs/stats";
import type { Hub } from "@/lib/hubs/types";

const hubs = data.hubs as Hub[];
const slugs = new Set(hubs.map((hub) => hub.slug));
const read = (query: string) => readExplorer(new URLSearchParams(query), slugs);

describe("fleet filters", () => {
  it("keeps old links and only accepts known, distinct comparisons", () => {
    const [a, b, c, d] = [...slugs];
    const v = read(`show=megawatt&compare=bogus,${a},${a},${b},${c},${d}&kw=bogus&sort=power`);
    expect(v).toMatchObject({ show: "open", megawatt: true, power: null, sort: "power", compare: [a, b, c] });
    expect(read(explorerHref(v).slice(2))).toEqual(v);
    expect(read("show=pull-through").through).toBe(true);
    expect(read("show=any-truck").access).toBe("any-truck");
    expect(parseHubQuery(new URLSearchParams("confirmed=maybe")).ok).toBe(false);
  });
  it("matches the API for every combination of power, access, evidence, lane, megawatt and status", () => {
    for (const access of ["", "any-truck", "account", "reservation", "maker-network", "unknown"])
      for (const kw of ["", "150", "350", "1000"])
        for (const through of [0, 1])
          for (const confirmed of [0, 1])
            for (const mcs of [0, 1])
              for (const show of ["open", "building", "announced", "all"] as const) {
                const view = read(
                  `show=${show}&access=${access}&kw=${kw}&through=${through}&confirmed=${confirmed}&mcs=${mcs}`,
                );
                const parsed = parseHubQuery(exportParams(view, show));
                if (!parsed.ok) throw Error(parsed.error);
                const expected = hubs.filter(
                  (hub) =>
                    (show === "all" || hub.status === show) &&
                    choicesMatch(
                      {
                        accessCode: hub.access,
                        through: hasPullThrough(hub),
                        megawatt: hasMegawattAnyMake(hub),
                        topKw: topKw(hub),
                        reported: hub.confidence === "reported",
                      },
                      view,
                    ),
                );
                expect(filterHubs(hubs, parsed.query).map((h) => h.slug)).toEqual(
                  expected.map((h) => h.slug),
                );
              }
  });
});
