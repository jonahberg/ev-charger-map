import { describe, expect, it } from "vitest";
import {
  federalDetails,
  federalFacts,
  federalFactsBySlug,
  federalFallback,
  recordChargers,
  recordChargerText,
  recordWords,
  stationUrl,
} from "@/lib/hubs/federal-detail";
import { station } from "./fixtures";
import { hub } from "./hub-fixtures";

/** A checked date before every record date in these fixtures. */
const ASOF_WORDS = "2024-01-01";

describe("federal record details", () => {
  const stations = [
    station({
      id: 1,
      status: "P",
      expected: "2024-12-01",
      vehicleClass: "HD",
      ports: 36,
      portGroups: [{ connector: "CCS", kw: 240, count: 36 }],
    }),
    station({
      id: 2,
      status: "E",
      expected: "2023-01-01",
      ports: 31,
      portGroups: [
        { connector: "CCS", kw: 240, count: 25 },
        { connector: "MCS", kw: 1200, count: 6 },
      ],
    }),
    station({
      id: 3,
      ports: 1,
      portGroups: [
        { connector: "CHAdeMO", kw: 40, count: 1 },
        { connector: "CCS", kw: 40, count: 1 },
      ],
    }),
    station({
      id: 4,
      ports: 1,
      portGroups: [
        { connector: "CHAdeMO", kw: 40, count: 1 },
        { connector: "CCS", kw: 40, count: 1 },
      ],
    }),
  ];

  it("reads the reviewed records in order, with an expected date only for a planned one, top power first", () => {
    const details = federalDetails([2, 1, 99], stations);
    expect(details.map((detail) => detail.id)).toEqual([2, 1]);
    expect(details[0].expected).toBeNull();
    expect(details[1].expected).toBe("2024-12-01");
    expect(details[0].groups.map((group) => group.connector)).toEqual(["MCS", "CCS"]);
  });

  it("counts each plug when the plugs add up to the ports", () => {
    expect(recordChargers(federalDetails([2], stations)[0])).toEqual({
      ports: null,
      plugs: [
        { count: 6, connector: "MCS", kw: 1200 },
        { count: 25, connector: "CCS", kw: 240 },
      ],
    });
  });

  it("lists the plugs a port carries when a port has two", () => {
    expect(recordChargers(federalDetails([3], stations)[0])).toEqual({
      ports: 1,
      plugs: [
        { count: null, connector: "CCS", kw: 40 },
        { count: null, connector: "CHAdeMO", kw: 40 },
      ],
    });
  });

  it("says what the records say for the Sources table: status, a planned date and the chargers", () => {
    expect(recordWords(federalDetails([1], stations), ASOF_WORDS)).toBe(
      "Planned, expected December 1, 2024: 36 CCS at 240 kW.",
    );
    expect(recordWords(federalDetails([2], stations), ASOF_WORDS)).toBe(
      "Open: 6 MCS at 1.2 MW, 25 CCS at 240 kW.",
    );
    // Records with the same status add up; different ones are said in turn, never compared.
    expect(recordWords(federalDetails([3, 4], stations), ASOF_WORDS)).toBe(
      "Open: 2 ports with CCS at 40 kW and CHAdeMO at 40 kW.",
    );
    expect(recordWords(federalDetails([1, 2], stations), ASOF_WORDS)).toBe(
      "Planned, expected December 1, 2024: 36 CCS at 240 kW. Open: 6 MCS at 1.2 MW, 25 CCS at 240 kW.",
    );
    expect(
      recordWords(
        federalDetails([5], [station({ id: 5, status: "T", ports: 0, portGroups: [] })]),
        ASOF_WORDS,
      ),
    ).toBe("Temporarily unavailable.");
    expect(recordWords([], ASOF_WORDS)).toBe("");
    // A planned date that has passed is no expected opening.
    expect(recordWords(federalDetails([1], stations), "2026-11-28")).toBe("Planned: 36 CCS at 240 kW.");
    expect(recordWords(federalDetails([1], stations), ASOF_WORDS)).not.toMatch(/Marked|heavy-duty|vehicle/);
  });

  it("links each record on the federal locator", () => {
    expect(stationUrl(347227)).toBe("https://afdc.energy.gov/stations/#/station/347227");
  });

  it("says a record's chargers in the hub page's words, without links", () => {
    expect(recordChargerText(federalDetails([1], stations)[0])).toBe("36 CCS at 240 kW");
    expect(recordChargerText(federalDetails([2], stations)[0])).toBe("6 MCS at 1.2 MW, 25 CCS at 240 kW");
    expect(recordChargerText(federalDetails([3], stations)[0])).toBe(
      "1 port with CCS at 40 kW and CHAdeMO at 40 kW",
    );
    expect(recordChargerText({ ports: 4, groups: [] })).toBe("4 ports, plugs not given");
    expect(recordChargerText({ ports: 0, groups: [] })).toBe("");
  });
});

describe("federal facts", () => {
  const planned = (id: number, expected: string | null, ports: number, kw = 240) =>
    station({
      id,
      status: "P",
      expected,
      vehicleClass: "HD",
      ports,
      maxKw: kw,
      portGroups: [{ connector: "CCS", kw, count: ports }],
    });

  it("sums the reviewed records: status, the latest planned date, ports, top power and the plugs", () => {
    const facts = federalFacts(
      federalDetails([1, 2], [planned(1, "2026-12-01", 48), planned(2, "2027-03-01", 12, 400)]),
    );
    expect(facts).toMatchObject({
      status: "planned",
      expected: "2027-03-01",
      chargers: 60,
      topKw: 400,
      words: "12 CCS at 400 kW, 48 CCS at 240 kW",
    });
    expect(facts?.records.map((record) => [record.id, record.name, record.maxKw])).toEqual([
      [1, "Site", 240],
      [2, "Site", 400],
    ]);
  });

  it("merges plugs of one kind and power, names each status once, and takes dates only from planned records", () => {
    const open = station({ id: 3, status: "E", expected: "2023-01-01", ports: 4, maxKw: 0, portGroups: [] });
    const facts = federalFacts(federalDetails([1, 2, 3], [planned(1, null, 6), planned(2, null, 4), open]));
    expect(facts).toMatchObject({ status: "planned; open", expected: null, chargers: 14, topKw: 240 });
    expect(facts?.words).toBe("14 ports with CCS at 240 kW");
  });

  it("is null without a record, and gives no power when no record states one", () => {
    expect(federalFacts([])).toBeNull();
    const bare = station({ id: 5, ports: 2, maxKw: 0, portGroups: [{ connector: "CCS", kw: 0, count: 2 }] });
    expect(federalFacts(federalDetails([5], [bare]))).toMatchObject({ topKw: null, words: "2 CCS" });
  });

  it("keys the facts by slug, only for reviewed hubs with a record in the snapshot", () => {
    const facts = federalFactsBySlug(
      [
        hub({ slug: "reviewed", federalReviewed: true, federalIds: [1] }),
        hub({ slug: "gone", federalReviewed: true, federalIds: [99] }),
        hub({ slug: "unreviewed", federalReviewed: false, federalIds: [] }),
        hub({ slug: "missing", federalReviewed: true, federalIds: [] }),
      ],
      [planned(1, "2026-12-01", 48)],
    );
    expect(Object.keys(facts)).toEqual(["reviewed"]);
    expect(facts.reviewed.words).toBe("48 CCS at 240 kW");
  });
});

describe("federalFallback", () => {
  /** The list's checked date. */
  const ASOF = "2026-11-28";
  const facts = {
    status: "planned",
    expected: "2026-12-01",
    chargers: 48,
    topKw: 240,
    words: "48 CCS at 240 kW",
    records: [],
  };

  it("fills in what the sources of a hub not open yet leave out", () => {
    expect(federalFallback(hub({ status: "announced", chargers: [], expected: null }), facts, ASOF)).toEqual({
      chargers: "48 CCS at 240 kW",
      expected: "December 1, 2026",
      // The same figures for the files, so a file never holds one the pages do not show.
      chargerCount: 48,
      expectedDate: "2026-12-01",
    });
  });

  it("keeps the sources' own word wherever they give one", () => {
    const stated = hub({
      status: "building",
      chargers: [{ count: 30, connector: "CCS", kw: null }],
      expected: "Q1 2027",
    });
    expect(federalFallback(stated, facts, ASOF)).toMatchObject({ chargers: null, expected: null });
    expect(
      federalFallback(hub({ status: "announced", chargers: [], expected: "2026" }), facts, ASOF),
    ).toMatchObject({
      chargers: "48 CCS at 240 kW",
      expected: null,
    });
  });

  it("never gives a date that has passed as an expected opening", () => {
    const planned = hub({ status: "announced", chargers: [], expected: null });
    expect(federalFallback(planned, { ...facts, expected: "2024-12-01" }, ASOF)).toMatchObject({
      chargers: "48 CCS at 240 kW",
      expected: null,
    });
    expect(federalFallback(planned, { ...facts, expected: "2026-11-27" }, ASOF).expected).toBeNull();
    expect(federalFallback(planned, { ...facts, expected: "2026-11-28" }, ASOF).expected).toBe(
      "November 28, 2026",
    );
    // A month still under way has not passed.
    expect(federalFallback(planned, { ...facts, expected: "2026-11" }, ASOF).expected).toBe("November 2026");
  });

  it("never fills in an open hub, or one with no reviewed record", () => {
    expect(federalFallback(hub({ status: "open", chargers: [], expected: null }), facts, ASOF)).toMatchObject(
      {
        chargers: null,
        expected: null,
      },
    );
    expect(federalFallback(hub({ status: "announced", chargers: [] }), null, ASOF)).toMatchObject({
      chargers: null,
      expected: null,
    });
    expect(
      federalFallback(
        hub({ status: "announced", chargers: [] }),
        { ...facts, expected: null, words: "" },
        ASOF,
      ),
    ).toMatchObject({ chargers: null, expected: null });
  });
});
