import { describe, expect, it } from "vitest";
import { federalLabels, type FederalLabel } from "@/lib/hubs/federal";
import {
  BLANKET_RULE,
  LOCATOR_TEXT,
  NEW_STATION_URL,
  SIGNS_NOTE,
  blanketRule,
  chargerWords,
  federalOpening,
  federalRows,
  mediumDutyMarks,
  openHubCheck,
  signedSites,
  stationUrl,
} from "@/lib/hubs/federal-summary";
import type { Station } from "@/lib/data/types";
import { station } from "./fixtures";
import { hub } from "./hub-fixtures";

/** One hub per label, plus one that is not open. */
function fixture() {
  const hubs = [
    hub({ slug: "matches", federalReviewed: true, federalIds: [1] }),
    hub({ slug: "planned", federalReviewed: true, federalIds: [2] }),
    hub({ slug: "differs", federalReviewed: true, federalIds: [3] }),
    hub({ slug: "no-mark", federalReviewed: true, federalIds: [4] }),
    hub({ slug: "missing", federalReviewed: true, federalIds: [] }),
    hub({ slug: "nearby", lat: 40, lng: -100 }),
    hub({ slug: "unchecked", lat: 45, lng: -90 }),
    hub({ slug: "building", status: "building", federalReviewed: true, federalIds: [] }),
  ];
  const stations: Station[] = [
    station({ id: 1, lat: 34, lng: -118, vehicleClass: "HD", ports: 12 }),
    station({ id: 2, lat: 34, lng: -118, vehicleClass: "HD", ports: 12, status: "P" }),
    station({ id: 3, lat: 34, lng: -118, vehicleClass: "HD", ports: 24 }),
    station({ id: 4, lat: 34, lng: -118, vehicleClass: null, ports: 1 }),
    station({ id: 5, lat: 40.001, lng: -100, vehicleClass: null, ports: 4 }),
  ];
  return { hubs, labels: federalLabels(hubs, stations) };
}

describe("openHubCheck", () => {
  it("counts open hubs by label, and the ones a reviewer found in federal records", () => {
    const { hubs, labels } = fixture();
    const check = openHubCheck(hubs, labels);
    expect(check.open).toBe(7);
    expect(check.listed).toBe(4);
    expect(check.saysPlanned).toBe(1);
    expect(check.byKind).toEqual({
      missing: 1,
      "says-planned": 1,
      differs: 1,
      "no-truck-mark": 1,
      matches: 1,
      "possible-match": 1,
      "not-checked": 1,
    });
    const sum = Object.values(check.byKind).reduce((total, count) => total + count, 0);
    expect(sum).toBe(check.open);
  });

  it("counts a hub with no label as not yet checked", () => {
    expect(openHubCheck([hub()], {}).byKind["not-checked"]).toBe(1);
  });
});

describe("federalOpening", () => {
  const words = (text: string) => text.split(/\s+/).length;

  it("states how many open hubs the locator lists and how many of those it shows as planned", () => {
    const { hubs, labels } = fixture();
    expect(federalOpening(openHubCheck(hubs, labels))).toBe(
      "The federal station locator lists 4 of the 7 open hubs and shows 1 of those as still planned.",
    );
  });

  it("reads right at the edges, in 30 words or fewer", () => {
    const cases = [
      federalOpening({ open: 52, listed: 23, saysPlanned: 0 }),
      federalOpening({ open: 52, listed: 52, saysPlanned: 3 }),
      federalOpening({ open: 52, listed: 0, saysPlanned: 0 }),
      federalOpening({ open: 52, listed: 1, saysPlanned: 1 }),
      federalOpening({ open: 0, listed: 0, saysPlanned: 0 }),
    ];
    expect(cases[0]).toBe(
      "The federal station locator lists 23 of the 52 open hubs and shows none of them as still planned.",
    );
    expect(cases[1]).toBe(
      "The federal station locator lists all 52 open hubs and shows 3 of those as still planned.",
    );
    expect(cases[2]).toBe("The federal station locator lists none of the 52 open hubs.");
    expect(cases[3]).toBe(
      "The federal station locator lists 1 of the 52 open hubs and shows it as still planned.",
    );
    for (const text of cases) expect(words(text)).toBeLessThanOrEqual(30);
  });
});

describe("signedSites", () => {
  it("lists the open public sites listed for trucks that show a sign, with the signs in words", () => {
    const stations = [
      station({ id: 1, vehicleClass: "HD", name: "Mesa Truck Stop", facility: "TRUCK_STOP", state: "AZ" }),
      station({ id: 2, vehicleClass: "MD", name: "Main St Library" }),
      station({ id: 3, vehicleClass: "MD", name: "Depot", maxKw: 1200, connectors: ["MCS"], state: "CA" }),
      station({ id: 4, vehicleClass: null, name: "Freight Yard", facility: "TRUCK_STOP" }),
      station({ id: 5, vehicleClass: "HD", name: "Freight Yard", status: "P" }),
    ];
    expect(signedSites(stations)).toEqual([
      {
        id: 1,
        name: "Mesa Truck Stop",
        city: "Town",
        state: "AZ",
        signs: ["a truck stop", "truck words in the name"],
      },
      { id: 3, name: "Depot", city: "Town", state: "CA", signs: ["a megawatt charger"] },
    ]);
  });

  it("names the four signs in one line of 16 words or fewer", () => {
    expect(SIGNS_NOTE).toBe(
      "Signs: a megawatt charger, a truck stop, a truck charging operator, truck words in the name.",
    );
    expect(SIGNS_NOTE.split(/\s+/).length).toBeLessThanOrEqual(16);
  });
});

describe("mediumDutyMarks", () => {
  /** `count` open public records on one network, `marked` of them medium-duty. */
  const network = (code: string | null, count: number, marked: number, from: number) =>
    Array.from({ length: count }, (_, index) =>
      station({ id: from + index, network: code, vehicleClass: index < marked ? "MD" : null }),
    );

  it("counts the marks from networks with at least 10 open sites and at least 80% of them marked", () => {
    const stations = [
      ...network("BLANKET", 10, 8, 1), // exactly at both thresholds: counts
      ...network("SMALL", 9, 9, 100), // every site marked, but too few sites
      ...network("MOSTLY", 10, 7, 200), // 70%: does not count
      ...network("Non-Networked", 20, 20, 300), // not a network
      ...network(null, 12, 12, 400), // no network
    ];
    const marks = mediumDutyMarks(stations);
    expect(marks.marked).toBe(8 + 9 + 7 + 20 + 12);
    expect(marks.fromBlanket).toBe(8);
    expect(marks.networks).toEqual([{ code: "BLANKET", sites: 10, marked: 8 }]);
  });

  it("only counts open public records", () => {
    const stations = [
      ...network("BLANKET", 10, 10, 1),
      station({ id: 50, network: "BLANKET", vehicleClass: "MD", status: "P" }),
      station({ id: 51, network: "BLANKET", vehicleClass: "MD", access: "private" }),
    ];
    const marks = mediumDutyMarks(stations);
    expect(marks.marked).toBe(10);
    expect(marks.networks[0]).toEqual({ code: "BLANKET", sites: 10, marked: 10 });
  });

  it("drops a network that falls just under the share", () => {
    const stations = [...network("EDGE", 10, 8, 1), station({ id: 99, network: "EDGE" })];
    expect(mediumDutyMarks(stations).networks).toEqual([]);
    expect(BLANKET_RULE).toEqual({ minSites: 10, minShare: 0.8 });
  });

  it("orders networks by marks and words the rule it used in 16 words or fewer", () => {
    const stations = [...network("A", 10, 9, 1), ...network("B", 20, 20, 100)];
    const marks = mediumDutyMarks(stations);
    expect(marks.networks.map((entry) => entry.code)).toEqual(["B", "A"]);
    expect(blanketRule()).toBe(
      "A network counts with 10 or more open public sites, at least 80% of them medium-duty.",
    );
    expect(blanketRule().split(/\s+/).length).toBeLessThanOrEqual(16);
    expect(blanketRule({ minSites: 25, minShare: 0.9 })).toBe(
      "A network counts with 25 or more open public sites, at least 90% of them medium-duty.",
    );
  });
});

describe("chargerWords", () => {
  it("adds up the hub's chargers and says when the count is partial or missing", () => {
    expect(chargerWords(hub())).toBe("12 chargers");
    expect(chargerWords(hub({ chargers: [{ count: 1, connector: null, kw: null }] }))).toBe("1 charger");
    expect(
      chargerWords(
        hub({
          chargers: [
            { count: 6, connector: "CCS", kw: null },
            { count: null, connector: "MCS", kw: null },
          ],
        }),
      ),
    ).toBe("at least 6 chargers");
    expect(chargerWords(hub({ chargers: [{ count: null, connector: "Megacharger", kw: 750 }] }))).toBe(
      "chargers not counted",
    );
    expect(chargerWords(hub({ chargers: [] }))).toBeNull();
  });
});

describe("federalRows", () => {
  it("has one row per open hub, the biggest gaps first", () => {
    const { hubs, labels } = fixture();
    const rows = federalRows(hubs, labels);
    expect(rows.map((row) => row.slug)).toEqual([
      "missing",
      "planned",
      "differs",
      "no-mark",
      "matches",
      "nearby",
      "unchecked",
    ]);
  });

  it("says what the record says, and links to it or to the form for a new station", () => {
    const { hubs, labels } = fixture();
    const bySlug = Object.fromEntries(federalRows(hubs, labels).map((row) => [row.slug, row]));

    expect(bySlug.matches).toMatchObject({
      label: "Matches",
      record: "Open, 12 ports, fits heavy trucks",
      locator: { href: stationUrl(1), text: "See the federal record", id: 1 },
    });
    expect(bySlug.planned.record).toBe("Planned, 12 ports, fits heavy trucks");
    expect(bySlug.differs).toMatchObject({ label: "Differs", detail: "Lists 24 ports" });
    expect(bySlug["no-mark"].record).toBe("Open, 1 port, vehicle size not given");
    expect(bySlug.missing).toMatchObject({
      label: "Missing",
      record: "No record found",
      locator: { href: NEW_STATION_URL, text: "Tell the locator it is missing", id: null },
    });
    expect(bySlug.nearby.record).toMatch(/^1\d\d m away, Open, 4 ports, vehicle size not given$/);
    expect(bySlug.nearby.locator).toMatchObject({ href: stationUrl(5), text: LOCATOR_TEXT.nearby });
    expect(bySlug.unchecked).toMatchObject({ label: "Not yet checked", record: null, locator: null });
  });

  it("keeps the reason a reviewed record went missing", () => {
    const gone = hub({ slug: "gone", federalReviewed: true, federalIds: [999] });
    const [row] = federalRows([gone], federalLabels([gone], []));
    expect(row).toMatchObject({ kind: "missing", detail: null, record: "Its record is no longer listed" });
  });

  it("treats a hub with no label as not yet checked", () => {
    const labels: Record<string, FederalLabel> = {};
    expect(federalRows([hub()], labels)[0]).toMatchObject({ kind: "not-checked", locator: null });
  });
});

describe("federal locator links", () => {
  it("point at the station's page or the new-station form", () => {
    expect(stationUrl(347218)).toBe("https://afdc.energy.gov/stations/#/station/347218");
    expect(NEW_STATION_URL).toBe("https://afdc.energy.gov/stations/#/station/new");
  });
});
