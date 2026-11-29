import { describe, expect, it } from "vitest";
import { federalLabels, type FederalLabel } from "@/lib/hubs/federal";
import {
  BLANKET_RULE,
  NEW_STATION_URL,
  blanketLine,
  chargerWords,
  federalLede,
  federalRows,
  mediumDutyMarks,
  openHubCheck,
  stationUrl,
  type OpenHubCheck,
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

describe("federalLede", () => {
  const check = (open: number, listed: number, saysPlanned: number) =>
    ({ open, listed, saysPlanned }) as OpenHubCheck;

  it("reads as the page's opening sentence", () => {
    expect(federalLede(check(23, 9, 2))).toBe(
      "23 truck charging hubs are reported open. The federal station locator lists 9 of them, and shows 2 of those as still planned.",
    );
  });

  it("stays grammatical at none and one", () => {
    expect(federalLede(check(0, 0, 0))).toBe("0 truck charging hubs are reported open.");
    expect(federalLede(check(1, 0, 0))).toBe(
      "1 truck charging hub is reported open. The federal station locator does not list it.",
    );
    expect(federalLede(check(1, 1, 1))).toBe(
      "1 truck charging hub is reported open. The federal station locator lists it, and shows it as still planned.",
    );
    expect(federalLede(check(5, 0, 0))).toBe(
      "5 truck charging hubs are reported open. The federal station locator lists none of them.",
    );
    expect(federalLede(check(5, 3, 0))).toBe(
      "5 truck charging hubs are reported open. The federal station locator lists 3 of them.",
    );
    expect(federalLede(check(5, 1, 1))).toBe(
      "5 truck charging hubs are reported open. The federal station locator lists 1 of them, and shows it as still planned.",
    );
    expect(federalLede(check(5, 2, 2))).toBe(
      "5 truck charging hubs are reported open. The federal station locator lists 2 of them, and shows all of those as still planned.",
    );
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

  it("orders networks by marks and words the rule it used", () => {
    const stations = [...network("A", 10, 9, 1), ...network("B", 20, 20, 100)];
    const marks = mediumDutyMarks(stations);
    expect(marks.networks.map((entry) => entry.code)).toEqual(["B", "A"]);
    expect(blanketLine(marks)).toBe(
      "medium-duty marks come from 2 networks with 10 or more sites that mark at least 80% of them",
    );
    expect(blanketLine({ ...marks, networks: marks.networks.slice(0, 1) })).toBe(
      "medium-duty marks come from 1 network with 10 or more sites that marks at least 80% of them",
    );
    expect(blanketLine(marks, { minSites: 25, minShare: 0.9 })).toBe(
      "medium-duty marks come from 2 networks with 25 or more sites that mark at least 90% of them",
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
      record: "Open, 12 ports, marked heavy-duty",
      locator: { href: stationUrl(1), text: "View record", id: 1 },
    });
    expect(bySlug.planned.record).toBe("Planned, 12 ports, marked heavy-duty");
    expect(bySlug.differs).toMatchObject({ label: "Differs", detail: "Lists 24 ports" });
    expect(bySlug["no-mark"].record).toBe("Open, 1 port, no vehicle class");
    expect(bySlug.missing).toMatchObject({
      label: "Missing",
      record: "No record found",
      locator: { href: NEW_STATION_URL, text: "Add it", id: null },
    });
    expect(bySlug.nearby.record).toMatch(/^1\d\d m away, Open, 4 ports, no vehicle class$/);
    expect(bySlug.nearby.locator?.href).toBe(stationUrl(5));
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
