import { describe, expect, it } from "vitest";
import {
  computeGrowth,
  computeOverview,
  computePlanned,
  formatShare,
  growthHeading,
  joinNames,
  megawattHeading,
  mixHeading,
  networkTable,
  networksHeading,
  plannedHeading,
  portSummary,
  quarterKey,
  quarterRange,
  siteRow,
  statesHeading,
  statusText,
  summarizeStates,
} from "@/lib/data/overview";
import { stateLede, stateRows } from "@/lib/data/states";
import type { Dataset, Station } from "@/lib/data/types";

function station(overrides: Partial<Station>): Station {
  return {
    id: 1,
    name: "Site",
    street: null,
    city: "Town",
    state: "CA",
    zip: null,
    lat: 34,
    lng: -118,
    network: null,
    status: "E",
    access: "public",
    vehicleClass: null,
    maxKw: 150,
    ports: 4,
    connectors: ["CCS"],
    portGroups: [],
    facility: null,
    owner: null,
    hours: null,
    pricing: null,
    phone: null,
    opened: null,
    expected: null,
    confirmed: null,
    updated: null,
    funding: [],
    restricted: null,
    ...overrides,
  };
}

const DATE = "2026-11-27";

describe("helpers", () => {
  it("formats shares the way readers write them", () => {
    expect(formatShare(12269, 16081)).toBe("76%");
    expect(formatShare(274, 16081)).toBe("1.7%");
    expect(formatShare(128, 3203)).toBe("4%");
    expect(formatShare(1, 100000)).toBe("<0.1%");
    expect(formatShare(0, 10)).toBe("0%");
    expect(formatShare(5, 0)).toBe("0%");
    expect(formatShare(999, 1000)).toBe(">99%");
    expect(formatShare(10, 10)).toBe("100%");
  });

  it("joins names in plain English", () => {
    expect(joinNames([])).toBe("");
    expect(joinNames(["A"])).toBe("A");
    expect(joinNames(["A", "B"])).toBe("A and B");
    expect(joinNames(["A", "B", "C"])).toBe("A, B and C");
  });

  it("describes ports and status from the record", () => {
    expect(
      portSummary([
        { connector: "MCS", kw: 1200, count: 3 },
        { connector: "CCS", kw: 0, count: 2 },
      ]),
    ).toEqual(["3 MCS at 1.2 MW", "2 CCS, power not reported"]);
    expect(statusText({ status: "E", opened: "2024-04-01", expected: null })).toBe("Open since Apr 2024");
    expect(statusText({ status: "E", opened: null, expected: null })).toBe("Open");
    expect(statusText({ status: "P", opened: null, expected: "2026-12-01" })).toBe(
      "Planned, expected Dec 2026",
    );
    expect(statusText({ status: "T", opened: null, expected: null })).toBe("Temporarily unavailable");
  });

  it("counts MCS ports and names independent sites", () => {
    const row = siteRow(
      station({
        network: "Non-Networked",
        connectors: ["MCS", "CCS"],
        portGroups: [
          { connector: "MCS", kw: 1200, count: 3 },
          { connector: "CCS", kw: 360, count: 32 },
        ],
      }),
    );
    expect(row.mcsPorts).toBe(3);
    expect(row.megawatt).toBe(true);
    expect(row.network).toBe("Independent");
  });

  it("lists quarters", () => {
    expect(quarterKey("2026-05-31")).toBe("2026-Q2");
    expect(quarterRange("2025-11-01", "2026-04-01")).toEqual(["2025-Q4", "2026-Q1", "2026-Q2"]);
  });
});

describe("headings survive any counts", () => {
  it("vehicle class mix", () => {
    expect(mixHeading({ HD: 19, MD: 255, LD: 3538, none: 12269, total: 16081 })).toBe(
      "76% of open fast-charging sites have no vehicle class on record",
    );
    expect(mixHeading({ HD: 1, MD: 0, LD: 1, none: 0, total: 2 })).toBe(
      "Every open fast-charging site reports which vehicles can reach it",
    );
    expect(mixHeading({ HD: 0, MD: 0, LD: 0, none: 0, total: 0 })).toBe(
      "No open fast-charging site is on record",
    );
  });

  it("states with and without a heavy-duty site", () => {
    const some = summarizeStates(
      stateRows([station({ vehicleClass: "HD" }), station({ id: 2, state: "TX", vehicleClass: "HD" })]),
    );
    expect(statesHeading(some)).toBe(
      "2 states have an open heavy-duty site. 48 states, DC and Puerto Rico have none",
    );
    const one = summarizeStates(stateRows([station({ vehicleClass: "HD" })]));
    expect(statesHeading(one)).toBe(
      "1 state has an open heavy-duty site. 49 states, DC and Puerto Rico have none",
    );
    const dc = summarizeStates(stateRows([station({ state: "DC", vehicleClass: "HD" })]));
    expect(statesHeading(dc)).toBe("DC has an open heavy-duty site. 50 states and Puerto Rico have none");
    expect(statesHeading(summarizeStates(stateRows([])))).toBe(
      "No state has an open heavy-duty site on record",
    );
  });

  it("growth", () => {
    const stations = [
      station({ id: 1, vehicleClass: "MD", opened: "2025-03-01", network: "UNIVERSAL" }),
      station({ id: 2, vehicleClass: "MD", opened: "2025-04-01", network: "UNIVERSAL" }),
      station({ id: 3, vehicleClass: "HD", opened: "2019-04-01" }),
      station({ id: 4, vehicleClass: "HD", opened: null }),
      station({ id: 5, vehicleClass: "MD", opened: "2001-01-01" }),
      station({ id: 6, opened: "2025-05-01" }),
    ];
    const growth = computeGrowth(stations, DATE);
    expect(growth.truckTotal).toBe(5);
    expect(growth.undated).toBe(1);
    expect(growth.recent).toEqual({ since: 2024, count: 2 });
    expect(growth.buckets[0]).toMatchObject({ key: "before", from: 2001, to: 2018, MD: 1 });
    expect(growth.buckets.at(-1)).toMatchObject({ key: "2026", from: 2026 });
    expect(growth.buckets.find((bucket) => bucket.key === "2025")).toMatchObject({ MD: 2, HD: 0, all: 3 });
    expect(growth.peak).toMatchObject({
      year: 2025,
      count: 2,
      all: 3,
      networks: [{ name: "Universal EV", count: 2 }],
    });
    expect(growthHeading(growth)).toBe("2 of the 5 open sites marked for trucks opened in 2024 or later");
    expect(growthHeading(computeGrowth([], DATE))).toBe("No open site is marked for trucks yet");
    expect(growthHeading(computeGrowth([station({ vehicleClass: "MD", opened: "2025-01-01" })], DATE))).toBe(
      "Every open site marked for trucks opened in 2024 or later",
    );
  });

  it("networks rank by fast ports and skip independent sites in the heading", () => {
    const hd = networkTable([
      station({ id: 1, vehicleClass: "HD", network: "POWERPUMP", ports: 4 }),
      station({ id: 2, vehicleClass: "HD", network: "POWERPUMP", ports: 4 }),
      station({ id: 3, vehicleClass: "HD", network: "WATT_EV", ports: 50 }),
      station({ id: 4, vehicleClass: "HD", network: "Non-Networked", ports: 80 }),
    ]);
    expect(hd.rows.map((row) => row.name)).toEqual(["Independent", "WattEV", "PowerPump"]);
    expect(networksHeading(hd, networkTable([]))).toBe(
      "WattEV runs 1 of the 4 open heavy-duty sites, with 50 of their 138 fast ports",
    );
    const md = networkTable([station({ vehicleClass: "MD", network: "UNIVERSAL" })]);
    expect(networksHeading(networkTable([]), md)).toBe("Universal EV runs 1 of the 1 open medium-duty sites");
    expect(networksHeading(networkTable([]), networkTable([]))).toBe(
      "No charging network runs an open site marked for trucks",
    );
  });

  it("folds the tail of a network table into one line", () => {
    const table = networkTable(
      [
        station({ id: 1, network: "A", ports: 9 }),
        station({ id: 2, network: "B", ports: 5 }),
        station({ id: 3, network: "C", ports: 1 }),
      ],
      1,
    );
    expect(table.rows).toHaveLength(1);
    expect(table.other).toEqual({ networks: 2, sites: 2, ports: 6 });
  });

  it("megawatt", () => {
    const watt = (id: number, status: "E" | "P", state = "CA") =>
      siteRow(station({ id, status, state, network: "WATT_EV", connectors: ["MCS"], maxKw: 1200 }));
    expect(megawattHeading([watt(1, "E"), watt(2, "E"), watt(3, "P")])).toBe(
      "2 open sites offer megawatt charging, and 1 more is planned, all WattEV sites in California",
    );
    expect(megawattHeading([watt(1, "E")])).toBe(
      "1 open site offers megawatt charging, a WattEV site in California",
    );
    expect(megawattHeading([watt(1, "E"), watt(2, "E", "TX")])).toBe("2 open sites offer megawatt charging");
    expect(megawattHeading([watt(1, "P")])).toBe(
      "No open site offers megawatt charging. 1 is planned, a WattEV site in California",
    );
    expect(megawattHeading([])).toBe("No site on record offers megawatt charging");
  });

  it("planned, with expected dates measured against the snapshot", () => {
    const planned = computePlanned(
      [
        station({ id: 1, status: "P", vehicleClass: "HD", expected: "2024-12-01" }),
        station({ id: 2, status: "P", vehicleClass: "MD", expected: "2026-12-01" }),
        station({ id: 3, status: "P", vehicleClass: "MD", expected: null }),
        station({ id: 4, status: "P", vehicleClass: "LD", expected: "2024-01-01" }),
        station({ id: 5, status: "P", vehicleClass: "HD", access: "private", expected: "2024-01-01" }),
      ],
      DATE,
    );
    expect(planned).toMatchObject({ hd: 1, md: 2, passed: 1, upcoming: 1, undated: 1 });
    expect(planned.sites.map((site) => site.id)).toEqual([1, 2, 3]);
    expect(plannedHeading(planned)).toBe(
      "3 sites marked for trucks are planned. 1 lists an expected opening date that has passed",
    );
    const none = computePlanned([], DATE);
    expect(plannedHeading(none)).toBe("No site marked for trucks is planned on record");
    const one = computePlanned([station({ status: "P", vehicleClass: "HD", expected: "2025-01-01" })], DATE);
    expect(plannedHeading(one)).toBe(
      "1 site marked for trucks is planned, and its expected opening date has passed",
    );
    const ahead = computePlanned(
      [station({ status: "P", vehicleClass: "HD", expected: "2027-01-01" })],
      DATE,
    );
    expect(plannedHeading(ahead)).toBe("1 site marked for trucks is planned");
  });
});

describe("computeOverview", () => {
  const dataset: Dataset = {
    fetchedAt: "2026-11-28T05:30:30Z",
    date: DATE,
    source: "test",
    stations: [
      station({
        id: 1,
        vehicleClass: "HD",
        ports: 50,
        connectors: ["MCS", "CCS"],
        maxKw: 1200,
        opened: "2024-04-01",
      }),
      station({ id: 2, vehicleClass: "MD", state: "IL", network: "UNIVERSAL", opened: "2025-01-01" }),
      station({ id: 3, vehicleClass: "HD", status: "P", expected: "2026-12-01" }),
      station({ id: 4, vehicleClass: "LD" }),
      station({ id: 5 }),
      station({ id: 6, status: "T" }),
      station({ id: 7, vehicleClass: "HD", access: "private" }),
    ],
  };
  const overview = computeOverview(dataset);

  it("keeps private sites out of every public count", () => {
    expect(overview.mix).toEqual({ HD: 1, MD: 1, LD: 1, none: 1, total: 4 });
    expect(overview.privateSites).toBe(1);
    expect(overview.heavy.map((site) => site.id)).toEqual([1, 3]);
    expect(overview.networks.hd.sites).toBe(1);
  });

  it("counts planned, unavailable and megawatt sites", () => {
    expect(overview.plannedAll).toBe(1);
    expect(overview.unavailableAll).toBe(1);
    expect(overview.megawatt.map((site) => site.id)).toEqual([1]);
    expect(overview.planned.passed).toBe(0);
  });

  it("finds the medium-duty leader and its network", () => {
    expect(overview.states.mdLeader).toEqual({
      name: "Illinois",
      sites: 1,
      network: "Universal EV",
      networkSites: 1,
    });
    expect(overview.states.statesWithHd).toBe(1);
    expect(overview.states.hd.map((bar) => bar.code)).toEqual(["CA"]);
  });
});

describe("stateLede", () => {
  const rows = stateRows([
    station({ id: 1, state: "CA", vehicleClass: "HD" }),
    station({ id: 2, state: "CA", vehicleClass: "MD" }),
    station({ id: 3, state: "CA", vehicleClass: "MD", status: "P" }),
    station({ id: 4, state: "TX", vehicleClass: "MD" }),
    station({ id: 5, state: "TX" }),
    station({ id: 6, state: "VA" }),
    station({ id: 7, state: "VA" }),
    station({ id: 8, state: "NV", vehicleClass: "HD" }),
    station({ id: 9, state: "PR" }),
  ]);
  const lede = (code: string) => stateLede(rows.find((row) => row.code === code)!);

  it("writes each case from the counts", () => {
    expect(lede("CA")).toBe(
      "California has 2 open public fast-charging sites. Federal records mark 1 for medium-duty trucks and 1 for heavy-duty. 1 more site marked for trucks is planned.",
    );
    expect(lede("TX")).toBe(
      "Texas has 2 open public fast-charging sites. Federal records mark 1 for medium-duty trucks and none for heavy-duty.",
    );
    expect(lede("VA")).toBe(
      "Virginia has 2 open public fast-charging sites. Federal records mark none of them for medium- or heavy-duty trucks.",
    );
    expect(lede("NV")).toBe(
      "Nevada has 1 open public fast-charging site. Federal records mark 1 for heavy-duty trucks and none for medium-duty.",
    );
    expect(lede("PR")).toBe(
      "Puerto Rico has 1 open public fast-charging site. Federal records do not mark it for medium- or heavy-duty trucks.",
    );
    expect(lede("WY")).toBe("Wyoming has no open public fast-charging site on record.");
    expect(lede("DC")).toBe("DC has no open public fast-charging site on record.");
  });
});
