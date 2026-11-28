import { describe, expect, it } from "vitest";
import {
  compare,
  describeAge,
  median,
  methodFacts,
  monthsBetween,
  parseSiteId,
  readRecord,
  relation,
  type Peer,
} from "@/lib/data/site-page";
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
    network: "WATT_EV",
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
    confirmed: "2026-06-01",
    updated: null,
    funding: [],
    restricted: null,
    ...overrides,
  };
}

describe("parseSiteId", () => {
  it("accepts plain positive integers", () => {
    expect(parseSiteId("347218")).toBe(347218);
    expect(parseSiteId("1")).toBe(1);
  });

  it("rejects anything that is not one canonical id", () => {
    for (const raw of ["", "0", "0347218", "347218abc", "-5", "1.5", "1e5", " 12", "99999999999"]) {
      expect(parseSiteId(raw)).toBeNull();
    }
  });
});

describe("median", () => {
  it("takes the middle value, and the lower middle for an even count", () => {
    expect(median([5, 1, 3])).toBe(3);
    expect(median([4, 1, 3, 2])).toBe(2);
    expect(median([])).toBe(0);
  });
});

describe("dates", () => {
  it("counts whole months only once the day is reached", () => {
    expect(monthsBetween("2024-06-13", "2026-11-27")).toBe(29);
    expect(monthsBetween("2026-10-28", "2026-11-27")).toBe(0);
    expect(monthsBetween("2026-10-27", "2026-11-27")).toBe(1);
  });

  it("describes an age in years, months or days", () => {
    expect(describeAge("2024-06-13", "2026-11-27")).toBe("2 years and 5 months");
    expect(describeAge("2025-11-27", "2026-11-27")).toBe("1 year");
    expect(describeAge("2026-07-15", "2026-11-27")).toBe("4 months");
    expect(describeAge("2026-11-15", "2026-11-27")).toBe("12 days");
    expect(describeAge("2026-11-27", "2026-11-27")).toBe("0 days");
  });
});

describe("relation", () => {
  const words = { more: "more ports", fewer: "fewer ports", most: "the most ports", fewest: "the fewest ports" };

  it("names the larger side of the comparison", () => {
    expect(relation(compare(50, [2, 4, 12, 108]), words, "the other 4")).toBe("more ports than 3 of the other 4");
    expect(relation(compare(4, [2, 12, 30, 50]), words, "the other 4")).toBe("fewer ports than 3 of the other 4");
  });

  it("handles extremes and ties", () => {
    expect(relation(compare(108, [2, 4]), words, "the other 2")).toBe("more ports than any other");
    expect(relation(compare(2, [4, 50]), words, "the other 2")).toBe("fewer ports than any other");
    expect(relation(compare(1200, [1200, 1200, 360]), words, "x")).toBe("the most ports, shared with 2 others");
    expect(relation(compare(2, [2, 4]), words, "x")).toBe("the fewest ports, shared with 1 other");
    expect(relation(compare(4, [4, 4]), words, "x")).toBe("the same as all 2 others");
  });
});

describe("readRecord", () => {
  const snapshotDate = "2026-11-27";
  const peers: Peer[] = [
    { id: 1, ports: 50, maxKw: 1200 },
    { id: 2, ports: 4, maxKw: 150 },
    { id: 3, ports: 12, maxKw: 240 },
    { id: 4, ports: 2, maxKw: 0 },
  ];

  it("reads a heavy-duty record: class, comparison with its peers, and age", () => {
    const site = station({ id: 1, vehicleClass: "HD", ports: 50, maxKw: 1200, confirmed: "2024-06-13", updated: "2026-05-12" });
    const [cls, comparison, age] = readRecord(site, { snapshotDate, blankShare: 0.766, peers });
    expect(cls).toContain("heavy-duty truck (Class 7–8) can physically reach this site");
    expect(cls).toContain("says nothing about capacity");
    expect(comparison).toBe(
      "The median open public site marked heavy-duty has 4 fast ports and a top power of 240 kW. This one has 50 fast ports at up to 1.2 MW: more ports than any other, and a higher top power than any other.",
    );
    expect(age).toBe(
      "The Department of Energy last confirmed the record on Jun 13, 2024, 2 years and 5 months before this snapshot. The record itself was last changed on May 12, 2026.",
    );
  });

  it("leaves unrated peers out of the power comparison and says so", () => {
    const site = station({ id: 3, vehicleClass: "HD", ports: 12, maxKw: 240 });
    const comparison = readRecord(site, { snapshotDate, blankShare: 0.7, peers })[1];
    expect(comparison).toContain("more ports than 2 of the other 3");
    expect(comparison).toContain("a higher top power than 1 of the 2 that report power");
  });

  it("does not compare power for a site whose record gives none", () => {
    const site = station({ id: 4, vehicleClass: "HD", ports: 2, maxKw: 0 });
    expect(readRecord(site, { snapshotDate, blankShare: 0.7, peers })[1]).toContain("its record gives no power rating");
  });

  it("says blank means not reported, with the share, and makes no power comparison", () => {
    const paragraphs = readRecord(station({ vehicleClass: null, maxKw: 350 }), { snapshotDate, blankShare: 0.766, peers: [] });
    expect(paragraphs).toHaveLength(2);
    expect(paragraphs[0]).toContain("as it is for 77% of open public fast-charging sites");
    expect(paragraphs[0]).toContain("not cars only");
    expect(paragraphs[0]).toContain("whatever its power");
  });

  it("flags a non-networked record older than AFDC's two-year cycle", () => {
    const site = station({ network: "Non-Networked", confirmed: "2023-01-10" });
    expect(readRecord(site, { snapshotDate, blankShare: 0.7, peers: [] }).at(-1)).toContain(
      "longer than the every-other-year check AFDC describes for non-networked sites",
    );
  });

  it("notes a planned site whose expected date has passed, and a private site", () => {
    const site = station({ status: "P", expected: "2025-12-31", access: "private", vehicleClass: "MD" });
    const paragraphs = readRecord(site, { snapshotDate, blankShare: 0.7, peers: [{ id: 9, ports: 4, maxKw: 150 }] });
    expect(paragraphs[0]).toContain("lists the site as private");
    expect(paragraphs.at(-1)).toContain("still listed as planned, though the opening date in the record, Dec 31, 2025, has passed");
  });

  it("says when a tagged site has no peers", () => {
    const site = station({ id: 7, vehicleClass: "MD" });
    expect(readRecord(site, { snapshotDate, blankShare: 0.7, peers: [{ id: 7, ports: 4, maxKw: 150 }] })[1]).toBe(
      "It is the only open public site marked medium-duty.",
    );
    expect(readRecord({ ...site, status: "P" }, { snapshotDate, blankShare: 0.7, peers: [] })[1]).toBe(
      "No open public site is marked medium-duty to compare it with.",
    );
  });

  it("compares a planned site with the open ones without saying it has ports yet", () => {
    const site = station({ id: 20, vehicleClass: "HD", status: "P", ports: 48, maxKw: 240 });
    const comparison = readRecord(site, { snapshotDate, blankShare: 0.7, peers })[1];
    expect(comparison).toContain("This one is planned with 48 fast ports at up to 240 kW");
    expect(comparison).toContain("more ports than 3 of the 4");
    expect(comparison).not.toContain("This one has");
  });

  it("says when a record was confirmed on the snapshot date", () => {
    expect(readRecord(station({ confirmed: snapshotDate }), { snapshotDate, blankShare: 0.7, peers: [] }).at(-1)).toBe(
      "The Department of Energy last confirmed the record on Nov 27, 2026, the date of this snapshot.",
    );
  });

  it("handles a record with no confirmation date", () => {
    expect(readRecord(station({ confirmed: null }), { snapshotDate, blankShare: 0.7, peers: [] }).at(-1)).toBe(
      "The record does not say when the Department of Energy last confirmed it.",
    );
  });
});

describe("methodFacts", () => {
  const dataset: Dataset = {
    fetchedAt: "2026-11-28T05:30:30Z",
    date: "2026-11-27",
    source: "test",
    stations: [
      station({ id: 1, vehicleClass: "HD", ports: 50, maxKw: 1200, connectors: ["MCS", "CCS"], confirmed: "2024-06-13", facility: "TRUCK_STOP" }),
      station({ id: 2, vehicleClass: "HD", ports: 4, maxKw: 150, facility: "GAS_STATION" }),
      station({ id: 3, vehicleClass: "MD", status: "P" }),
      station({ id: 4, vehicleClass: null, maxKw: 350, facility: "TRAVEL_CENTER" }),
      station({ id: 5, vehicleClass: "LD", status: "T" }),
      station({ id: 6, vehicleClass: null, state: "PR" }),
      station({ id: 7, vehicleClass: "HD", access: "private" }),
    ],
  };
  const facts = methodFacts(dataset);

  it("counts public sites by status and class, and private sites apart", () => {
    expect(facts.records).toBe(7);
    expect(facts.publicSites).toEqual({ total: 6, open: 4, planned: 1, unavailable: 1 });
    expect(facts.publicClasses).toEqual({ HD: 2, MD: 1, LD: 1, none: 2, total: 6 });
    expect(facts.blankShare).toBeCloseTo(2 / 6);
    // Open public sites are 1, 2, 4 and 6; 4 and 6 are blank.
    expect(facts.blankShareOpen).toBeCloseTo(2 / 4);
    expect(facts.privateSites).toEqual({ total: 1, truck: 1 });
  });

  it("lists places outside the 50 states and DC", () => {
    expect(facts.outside).toEqual([{ state: "PR", count: 1 }]);
  });

  it("measures how uneven the heavy-duty tag is", () => {
    expect(facts.heavy).toEqual({
      total: 2,
      open: 2,
      planned: 0,
      minPorts: 4,
      maxPorts: 50,
      minKw: 150,
      maxKw: 1200,
      small: 1,
      atFuelStops: 1,
      confirmedBeforeClassChange: 1,
    });
  });

  it("counts what the site refuses to guess at", () => {
    expect(facts.untaggedHighPower).toBe(1);
    expect(facts.untaggedTruckStops).toBe(1);
    expect(facts.megawatt).toEqual({ open: 1, planned: 0 });
  });

  it("gives the fetch time in Pacific time", () => {
    // ICU may put a narrow no-break space before PM.
    expect(facts.fetchedLabel.replace(/\s/g, " ")).toBe("November 27, 2026 at 9:30 PM");
  });
});
