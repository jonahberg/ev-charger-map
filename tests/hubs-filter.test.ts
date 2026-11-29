import { describe, expect, it } from "vitest";
import {
  chargerSummary,
  compareBySize,
  federalListed,
  federalText,
  federalTone,
  filterCounts,
  filterHref,
  filtersOf,
  hubTitle,
  openingSentence,
  parseFilter,
} from "@/lib/hubs/filter";
import { hub } from "./hub-fixtures";

describe("filters", () => {
  const list = [
    hub({ slug: "a", access: "any-truck", chargers: [{ count: 6, connector: "MCS", kw: 1200 }] }),
    hub({ slug: "b", access: "account", pullThrough: 4 }),
    hub({ slug: "c", access: "maker-network", pullThrough: true }),
    hub({
      slug: "d",
      status: "building",
      access: "any-truck",
      chargers: [{ count: 2, connector: "MCS", kw: 1200 }],
    }),
    hub({ slug: "e", status: "announced", pullThrough: 6 }),
  ];

  it("counts the feature filters among open hubs only", () => {
    expect(filterCounts(list)).toEqual({
      open: 3,
      "any-truck": 1,
      megawatt: 1,
      "pull-through": 2,
      building: 1,
      announced: 1,
    });
  });

  it("lists the filters that keep a hub", () => {
    expect(filtersOf(list[0])).toEqual(["open", "any-truck", "megawatt"]);
    expect(filtersOf(list[3])).toEqual(["building"]);
  });

  it("reads the filter from the URL and falls back to all open hubs", () => {
    expect(parseFilter("megawatt")).toBe("megawatt");
    expect(parseFilter("nonsense")).toBe("open");
    expect(parseFilter(null)).toBe("open");
    expect(filterHref("open")).toBe("/");
    expect(filterHref("building")).toBe("/?show=building");
  });
});

describe("compareBySize", () => {
  it("puts counted hubs first, largest first, then uncounted, then none stated", () => {
    const hubs = [
      hub({ slug: "none", name: "None", chargers: [] }),
      hub({
        slug: "uncounted",
        name: "Uncounted",
        chargers: [{ count: null, connector: "Megacharger", kw: 750 }],
      }),
      hub({ slug: "small", name: "Small", chargers: [{ count: 4, connector: null, kw: 400 }] }),
      hub({
        slug: "big",
        name: "Big",
        chargers: [
          { count: 54, connector: "CCS", kw: 360 },
          { count: 6, connector: "MCS", kw: 1200 },
        ],
      }),
    ];
    expect([...hubs].sort(compareBySize).map((entry) => entry.slug)).toEqual([
      "big",
      "small",
      "uncounted",
      "none",
    ]);
  });
});

describe("hubTitle", () => {
  it("puts the operator before a bare place name", () => {
    expect(hubTitle({ name: "San Bernardino", operator: "WattEV", state: "CA" })).toBe(
      "WattEV San Bernardino",
    );
  });

  it("drops a state code the name repeats", () => {
    expect(hubTitle({ name: "Baker, CA", operator: "Greenlane", state: "CA" })).toBe("Greenlane Baker");
    expect(hubTitle({ name: "Bloomington, CA Megacharger", operator: "Tesla", state: "CA" })).toBe(
      "Tesla Bloomington Megacharger",
    );
  });

  it("keeps a name that already starts with the operator, or follows a long joint operator", () => {
    expect(hubTitle({ name: "Greenlane Center", operator: "Greenlane", state: "CA" })).toBe(
      "Greenlane Center",
    );
    expect(
      hubTitle({
        name: "Electric Island",
        operator: "Daimler Truck North America and Portland General Electric",
        state: "OR",
      }),
    ).toBe("Electric Island");
  });
});

describe("chargerSummary", () => {
  const summary = (
    chargers: Parameters<typeof chargerSummary>[0]["chargers"],
    pullThrough: number | boolean | null = null,
  ) => chargerSummary({ chargers, pullThrough });

  it("names the plug and puts megawatt last", () => {
    expect(
      summary([
        { count: 6, connector: "MCS", kw: 1200 },
        { count: 54, connector: "CCS", kw: 360 },
      ]),
    ).toBe("54 CCS, 6 megawatt");
  });

  it("adds up entries of one plug at different powers", () => {
    expect(
      summary(
        [
          { count: 12, connector: "CCS", kw: 400 },
          { count: 29, connector: "CCS", kw: 240 },
        ],
        12,
      ),
    ).toBe("41 CCS, 12 pull-through");
  });

  it("gives the power when the plug is not stated", () => {
    expect(summary([{ count: 18, connector: null, kw: 350 }])).toBe("18 chargers at 350 kW");
    expect(summary([{ count: 26, connector: null, kw: null }])).toBe("26 chargers");
    expect(summary([{ count: 1, connector: null, kw: null }])).toBe("1 charger");
    expect(summary([{ count: 20, connector: null, kw: null }], true)).toBe("20 chargers, pull-through");
  });

  it("says when a count is missing", () => {
    expect(summary([{ count: null, connector: "Megacharger", kw: 750 }])).toBe("Megawatt, count not stated");
    expect(summary([{ count: null, connector: null, kw: null }])).toBe("Chargers, count not stated");
    expect(summary([{ count: 2, connector: "MCS", kw: null }])).toBe("2 megawatt");
    expect(
      summary([
        { count: 10, connector: "CCS", kw: 240 },
        { count: null, connector: "CCS", kw: 400 },
      ]),
    ).toBe("At least 10 CCS");
  });

  it("says not stated for an empty list", () => {
    expect(summary([])).toBe("Not stated");
  });
});

describe("federal words", () => {
  it("shows how a record differs instead of the bare label", () => {
    expect(federalText({ kind: "differs", label: "Differs", detail: "Lists 24 ports" })).toBe(
      "Lists 24 ports",
    );
    expect(federalText({ kind: "missing", label: "Missing", detail: "Its record is no longer listed" })).toBe(
      "Missing",
    );
    expect(federalText({ kind: "matches", label: "Matches", detail: null })).toBe("Matches");
  });

  it("counts a hub as listed only when reviewed records were found", () => {
    expect(federalListed({ federalPorts: 24 })).toBe(true);
    expect(federalListed({ federalPorts: 0 })).toBe(true);
    expect(federalListed({ federalPorts: null })).toBe(false);
  });

  it("gives each label a tone", () => {
    expect(federalTone("matches")).toBe("ok");
    expect(federalTone("says-planned")).toBe("differs");
    expect(federalTone("missing")).toBe("missing");
    expect(federalTone("possible-match")).toBe("unsure");
  });
});

describe("openingSentence", () => {
  it("splits open hubs between operators and the press", () => {
    expect(openingSentence({ total: 23, confirmed: 17, reported: 6 }, 9)).toBe(
      "23 truck charging hubs are reported open in the United States: 17 by their operators, 6 in the press. Federal records list 9 of them.",
    );
  });

  it("drops the press when no open hub rests on it", () => {
    expect(openingSentence({ total: 12, confirmed: 12, reported: 0 }, 0)).toBe(
      "12 truck charging hubs are open in the United States, by their operators' account. Federal records list none of them.",
    );
  });

  it("handles one hub and full coverage", () => {
    expect(openingSentence({ total: 1, confirmed: 1, reported: 0 }, 1)).toBe(
      "1 truck charging hub is open in the United States, by its operator's account. Federal records list it.",
    );
    expect(openingSentence({ total: 3, confirmed: 1, reported: 2 }, 3)).toBe(
      "3 truck charging hubs are reported open in the United States: 1 by its operator, 2 in the press. Federal records list all of them.",
    );
  });

  it("stays within the 30-word opening", () => {
    const words = openingSentence({ total: 80, confirmed: 61, reported: 19 }, 33).split(/\s+/).length;
    expect(words).toBeLessThanOrEqual(30);
  });
});
