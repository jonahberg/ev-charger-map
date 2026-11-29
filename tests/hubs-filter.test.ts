import { describe, expect, it } from "vitest";
import {
  chargerSummary,
  compareBySize,
  federalListed,
  federalTone,
  filterCounts,
  filterHref,
  filtersOf,
  HUB_FILTERS,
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

  it("counts the feature filters among open hubs only, and every hub last", () => {
    expect(filterCounts(list)).toEqual({
      open: 3,
      "any-truck": 1,
      megawatt: 1,
      "pull-through": 2,
      building: 1,
      announced: 1,
      all: 5,
    });
    expect(HUB_FILTERS.at(-1)).toMatchObject({ id: "all", label: "Every hub" });
  });

  it("lists the filters that keep a hub", () => {
    expect(filtersOf(list[0])).toEqual(["open", "any-truck", "megawatt", "all"]);
    expect(filtersOf(list[3])).toEqual(["building", "all"]);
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

  it("puts hubs shown with their federal record's chargers after every hub whose sources state some", () => {
    const hubs = [
      hub({ slug: "none", name: "None", chargers: [] }),
      hub({ slug: "record-small", name: "Record small", chargers: [], status: "announced" }),
      hub({ slug: "uncounted", name: "Uncounted", chargers: [{ count: null, connector: "MCS", kw: null }] }),
      hub({ slug: "record-big", name: "Record big", chargers: [], status: "announced" }),
      hub({ slug: "small", name: "Small", chargers: [{ count: 4, connector: null, kw: 400 }] }),
    ];
    const federal = (entry: { slug: string }) => ({ "record-small": 36, "record-big": 108 })[entry.slug] ?? 0;
    expect([...hubs].sort((a, b) => compareBySize(a, b, federal)).map((entry) => entry.slug)).toEqual([
      "small",
      "uncounted",
      "record-big",
      "record-small",
      "none",
    ]);
  });
});

describe("chargerSummary", () => {
  const summary = (
    chargers: Parameters<typeof chargerSummary>[0]["chargers"],
    pullThrough: number | boolean | null = null,
  ) => chargerSummary({ chargers, pullThrough });

  it("names the plug, puts megawatt last and ends with the top power", () => {
    expect(
      summary([
        { count: 6, connector: "MCS", kw: 1200 },
        { count: 54, connector: "CCS", kw: 360 },
      ]),
    ).toBe("54 CCS, 6 megawatt, up to 1.2 MW");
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
    ).toBe("41 CCS, up to 400 kW, 12 pull-through");
  });

  it("gives the power when the plug is not stated, and does not repeat it", () => {
    expect(summary([{ count: 18, connector: null, kw: 350 }])).toBe("18 chargers at 350 kW");
    expect(summary([{ count: 26, connector: null, kw: null }])).toBe("26 chargers");
    expect(summary([{ count: 1, connector: null, kw: null }])).toBe("1 charger");
    expect(summary([{ count: 20, connector: null, kw: null }], true)).toBe("20 chargers, pull-through");
  });

  it("says when a count is missing", () => {
    expect(summary([{ count: null, connector: "Megacharger", kw: 750 }])).toBe(
      "Megawatt, count not stated, up to 750 kW",
    );
    expect(summary([{ count: null, connector: null, kw: null }])).toBe("Chargers, count not stated");
    expect(summary([{ count: 2, connector: "MCS", kw: null }])).toBe("2 megawatt");
    expect(
      summary([
        { count: 10, connector: "CCS", kw: 240 },
        { count: null, connector: "CCS", kw: 400 },
      ]),
    ).toBe("At least 10 CCS, up to 400 kW");
  });

  it("gives no top power when a kind of charger states none", () => {
    expect(
      summary([
        { count: 44, connector: "CCS", kw: 360 },
        { count: 2, connector: "MCS", kw: null },
      ]),
    ).toBe("44 CCS, 2 megawatt");
  });

  it("says not stated for an empty list", () => {
    expect(summary([])).toBe("Not stated");
  });
});

describe("federal words", () => {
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
  it("splits open hubs between those confirmed by their operators or hosts and those reported by others", () => {
    expect(openingSentence({ total: 32, confirmed: 24, reported: 8 }, 14)).toBe(
      "32 truck charging hubs are open in the United States: 24 confirmed by their operators or hosts, 8 reported by others. Federal records list 14 of them.",
    );
  });

  it("says each is confirmed when no open hub rests on the press", () => {
    expect(openingSentence({ total: 12, confirmed: 12, reported: 0 }, 0)).toBe(
      "12 truck charging hubs are open in the United States, each confirmed by its operator or host. Federal records list none of them.",
    );
  });

  it("handles no hub, one hub, none confirmed and full coverage", () => {
    expect(openingSentence({ total: 0, confirmed: 0, reported: 0 }, 0)).toBe(
      "No truck charging hub is open in the United States yet.",
    );
    expect(openingSentence({ total: 1, confirmed: 1, reported: 0 }, 1)).toBe(
      "1 truck charging hub is open in the United States, confirmed by its operator or host. Federal records list it.",
    );
    expect(openingSentence({ total: 1, confirmed: 0, reported: 1 }, 0)).toBe(
      "1 truck charging hub is open in the United States: none confirmed by an operator or host, 1 reported by others. Federal records do not list it.",
    );
    expect(openingSentence({ total: 3, confirmed: 1, reported: 2 }, 3)).toBe(
      "3 truck charging hubs are open in the United States: 1 confirmed by its operator or host, 2 reported by others. Federal records list all of them.",
    );
  });

  it("uses reported only for hubs that rest on the press", () => {
    for (const count of [
      { total: 32, confirmed: 24, reported: 8 },
      { total: 12, confirmed: 12, reported: 0 },
      { total: 0, confirmed: 0, reported: 0 },
    ]) {
      const text = openingSentence(count, 3);
      expect(text).not.toMatch(/reported open/);
      expect(text.match(/reported/g)?.length ?? 0).toBe(count.reported ? 1 : 0);
    }
  });

  it("stays within the 30-word opening", () => {
    const words = openingSentence({ total: 80, confirmed: 61, reported: 19 }, 33).split(/\s+/).length;
    expect(words).toBeLessThanOrEqual(30);
  });
});
