import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  chargerSummary,
  compareBySize,
  filterCounts,
  filterHref,
  filtersOf,
  HUB_FILTERS,
  openingSentence,
  parseFilter,
  teslaOnlyLine,
} from "@/lib/hubs/filter";
import type { Hub, HubList } from "@/lib/hubs/types";
import { hub, source } from "./hub-fixtures";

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
    access: Hub["access"] = "any-truck",
  ) => chargerSummary({ access, chargers, pullThrough });

  it("names the plug, puts megawatt last and ends with the top power", () => {
    expect(
      summary([
        { count: 6, connector: "MCS", kw: 1200 },
        { count: 54, connector: "CCS", kw: 360 },
      ]),
    ).toBe("54 CCS, 6 MCS, up to 1.2 MW");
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
    expect(summary([{ count: null, connector: "Megacharger", kw: 750 }], null, "maker-network")).toBe(
      "Megachargers, count not stated, up to 750 kW",
    );
    expect(summary([{ count: null, connector: null, kw: null }])).toBe("Chargers, count not stated");
    expect(summary([{ count: 2, connector: "MCS", kw: null }])).toBe("2 MCS");
    expect(
      summary([
        { count: 10, connector: "CCS", kw: 240 },
        { count: null, connector: "CCS", kw: 400 },
      ]),
    ).toBe("At least 10 CCS, up to 400 kW");
  });

  it("says no 'up to' when a kind of charger states no power, only what is stated", () => {
    expect(
      summary([
        { count: 44, connector: "CCS", kw: 360 },
        { count: 2, connector: "MCS", kw: null },
      ]),
    ).toBe("44 CCS at 360 kW, 2 MCS");
    // Only one of the two groups has a stated power.
    expect(
      summary(
        [
          { count: 72, connector: null, kw: 400 },
          { count: 4, connector: null, kw: null },
        ],
        4,
      ),
    ).toBe("76 chargers, 72 at 400 kW, 4 pull-through");
    expect(
      summary([
        { count: 30, connector: "CCS", kw: null },
        { count: 6, connector: "MCS", kw: null },
      ]),
    ).toBe("30 CCS, 6 MCS");
    for (const text of ["44 CCS at 360 kW, 2 MCS", "76 chargers, 72 at 400 kW"])
      expect(text).not.toMatch(/up to/);
  });

  it("counts unnamed plugs in the total and requires evidence of shared power", () => {
    const item = hub({
      chargers: [
        { count: 9, connector: null, kw: null },
        { count: 3, connector: "MCS", kw: 1500 },
      ],
      sources: [source({ quote: "One 1,500 kW power unit connected to three MCS dispensers" })],
      notes: "Private research notes",
    });
    expect(chargerSummary(item)).toBe("12 chargers, including 3 MCS sharing 1.5 MW");
    for (const quote of [
      "One 1,500 kW power unit connected to two MCS dispensers",
      "One 1,200 kW power unit connected to three MCS dispensers",
      "Three MCS dispensers at 1,500 kW",
    ]) {
      expect(chargerSummary({ ...item, sources: [source({ quote })] })).toBe(
        "12 chargers, including 3 MCS at 1.5 MW",
      );
    }
    expect(
      chargerSummary({ ...item, chargers: [{ count: null, connector: null, kw: null }, item.chargers[1]] }),
    ).not.toContain("including");
  });

  it("says not stated for an empty list", () => {
    expect(summary([])).toBe("Not stated");
  });

  it("leaves Megachargers at a hub open to other trucks out of the count and the top power", () => {
    const ontario = {
      access: "any-truck" as const,
      pullThrough: 6,
      chargers: [
        { count: 4, connector: "CCS" as const, kw: 400 },
        { count: 2, connector: "Megacharger" as const, kw: 750 },
      ],
    };
    expect(chargerSummary(ontario)).toBe("4 CCS, up to 400 kW, 6 pull-through");
    expect(teslaOnlyLine(ontario)).toBe("2 Megachargers for Tesla Semi only");
    expect(teslaOnlyLine({ ...ontario, chargers: [{ count: 1, connector: "Megacharger", kw: 750 }] })).toBe(
      "1 Megacharger for Tesla Semi only",
    );
    expect(
      teslaOnlyLine({ ...ontario, chargers: [{ count: null, connector: "Megacharger", kw: 750 }] }),
    ).toBe("Megachargers for Tesla Semi only, count not stated");
    // Only Tesla-only chargers: the summary leaves the words to teslaOnlyLine.
    expect(chargerSummary({ ...ontario, pullThrough: null, chargers: ontario.chargers.slice(1) })).toBe("");
  });

  it("changes nothing at a Tesla Semi only hub, whose access already says so", () => {
    const tesla = {
      access: "maker-network" as const,
      pullThrough: null,
      chargers: [{ count: 6, connector: "Megacharger" as const, kw: 1200 }],
    };
    expect(chargerSummary(tesla)).toBe("6 Megachargers, up to 1.2 MW");
    expect(teslaOnlyLine(tesla)).toBeNull();
    expect(
      teslaOnlyLine({ ...tesla, access: "any-truck", chargers: [{ count: 4, connector: "MCS", kw: 1200 }] }),
    ).toBeNull();
  });
});

describe("the megawatt chip on the real list", () => {
  const list = JSON.parse(
    readFileSync(path.join(process.cwd(), "data", "hubs", "hubs.json"), "utf8"),
  ) as HubList;
  const chip = HUB_FILTERS.find((filter) => filter.id === "megawatt");

  it("is labeled for any make", () => {
    expect(chip?.label).toBe("Megawatt, any make");
  });

  it("keeps an open hub only for an MCS plug at a hub that is not Tesla Semi only", () => {
    for (const entry of list.hubs) {
      const anyMake =
        entry.status === "open" &&
        entry.access !== "maker-network" &&
        entry.chargers.some((charger) => charger.connector === "MCS");
      expect(chip?.keep(entry), entry.slug).toBe(anyMake);
    }
  });

  it("leaves out TA Ontario, whose only megawatt plugs are Megachargers", () => {
    const ontario = list.hubs.find((entry) => entry.slug === "bp-pulse-ta-ontario-truck-charging-station");
    // Pinned by the rule: while its megawatt plugs are Megachargers alone, the chip leaves it out.
    const megawatt = ontario?.chargers.filter(
      (charger) => charger.connector === "MCS" || charger.connector === "Megacharger",
    );
    if (!ontario || !megawatt?.length || megawatt.some((charger) => charger.connector !== "Megacharger"))
      return;
    expect(chip?.keep(ontario)).toBe(false);
    expect(filtersOf(ontario)).not.toContain("megawatt");
  });
});

describe("openingSentence", () => {
  it("splits open hubs between those confirmed by their operators or hosts and those reported by others", () => {
    expect(openingSentence({ total: 32, confirmed: 24, reported: 8 })).toBe(
      "32 truck charging hubs are open in the United States: 24 confirmed by their operators or hosts, 8 reported by others.",
    );
  });

  it("says each is confirmed when no open hub rests on the press", () => {
    expect(openingSentence({ total: 12, confirmed: 12, reported: 0 })).toBe(
      "12 truck charging hubs are open in the United States, each confirmed by its operator or host.",
    );
  });

  it("handles no hub, one hub and none confirmed, in one sentence that never names federal records", () => {
    const cases = [
      [{ total: 0, confirmed: 0, reported: 0 }, "No truck charging hub is open in the United States yet."],
      [
        { total: 1, confirmed: 1, reported: 0 },
        "1 truck charging hub is open in the United States, confirmed by its operator or host.",
      ],
      [
        { total: 1, confirmed: 0, reported: 1 },
        "1 truck charging hub is open in the United States: none confirmed by an operator or host, 1 reported by others.",
      ],
      [
        { total: 3, confirmed: 1, reported: 2 },
        "3 truck charging hubs are open in the United States: 1 confirmed by its operator or host, 2 reported by others.",
      ],
    ] as const;
    for (const [count, text] of cases) {
      expect(openingSentence(count)).toBe(text);
      expect(text).not.toMatch(/federal/i);
      expect(text.match(/\./g)).toHaveLength(1);
    }
  });

  it("uses reported only for hubs that rest on the press", () => {
    for (const count of [
      { total: 32, confirmed: 24, reported: 8 },
      { total: 12, confirmed: 12, reported: 0 },
      { total: 0, confirmed: 0, reported: 0 },
    ]) {
      const text = openingSentence(count);
      expect(text).not.toMatch(/reported open/);
      expect(text.match(/reported/g)?.length ?? 0).toBe(count.reported ? 1 : 0);
    }
  });

  it("stays within the 30-word opening", () => {
    const words = openingSentence({ total: 80, confirmed: 61, reported: 19 }).split(/\s+/).length;
    expect(words).toBeLessThanOrEqual(30);
  });
});
