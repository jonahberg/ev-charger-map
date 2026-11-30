import { describe, expect, it } from "vitest";
import { federalFactsBySlug } from "@/lib/hubs/federal-detail";
import {
  BLANKET_RULE,
  SIGN_WORDS,
  federalFigures,
  mediumDutyMarks,
  whyNotFederal,
  type FederalFigures,
} from "@/lib/hubs/federal-summary";
import { station } from "./fixtures";
import { hub } from "./hub-fixtures";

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

  it("drops a network that falls just under the share, and orders the rest by marks", () => {
    const edge = [...network("EDGE", 10, 8, 1), station({ id: 99, network: "EDGE" })];
    expect(mediumDutyMarks(edge).networks).toEqual([]);
    expect(BLANKET_RULE).toEqual({ minSites: 10, minShare: 0.8 });
    const two = [...network("A", 10, 9, 1), ...network("B", 20, 20, 100)];
    expect(mediumDutyMarks(two).networks.map((entry) => entry.code)).toEqual(["B", "A"]);
  });
});

describe("federalFigures", () => {
  it("counts the open hubs a reviewer found in the snapshot, and the snapshot's marks", () => {
    const hubs = [
      hub({ slug: "listed", federalReviewed: true, federalIds: [1] }),
      hub({ slug: "gone", federalReviewed: true, federalIds: [99] }),
      hub({ slug: "missing", federalReviewed: true, federalIds: [] }),
      hub({ slug: "planned", status: "announced", federalReviewed: true, federalIds: [2] }),
    ];
    const blanket = Array.from({ length: 10 }, (_, index) =>
      station({ id: 100 + index, network: "BLANKET", vehicleClass: "MD" }),
    );
    const stations = [
      station({ id: 1, vehicleClass: "HD", name: "Mesa Truck Stop", facility: "TRUCK_STOP" }),
      station({ id: 2, vehicleClass: "HD", status: "P" }),
      ...blanket,
    ];
    const figures = federalFigures(hubs, federalFactsBySlug(hubs, stations), stations, (code) =>
      code.toLowerCase(),
    );
    expect(figures).toEqual({
      open: 3,
      listed: 1,
      marked: 11,
      withSign: 1,
      mediumDuty: 10,
      fromBlanket: 10,
      networks: ["blanket"],
    });
  });
});

describe("whyNotFederal", () => {
  const figures: FederalFigures = {
    open: 32,
    listed: 14,
    marked: 274,
    withSign: 7,
    mediumDuty: 255,
    fromBlanket: 228,
    networks: ["Universal EV", "Quickcharge", "7Charge", "Nayax Energy", "Circle K"],
  };

  it("says why in three sentences, every number from the figures and the four signs named", () => {
    const sentences = whyNotFederal(figures);
    expect(sentences).toEqual([
      "The federal station locator lists 14 of the 32 open hubs.",
      "Of the 274 open public sites it marks for medium- or heavy-duty trucks, 7 show a sign of serving them: a megawatt charger, a truck stop, a truck charging operator or truck words in the name.",
      "Of the 255 it marks medium-duty, 228 belong to Universal EV, Quickcharge, 7Charge, Nayax Energy and Circle K, networks that mark at least 80% of their sites that way.",
    ]);
    for (const sign of Object.values(SIGN_WORDS)) expect(sentences[1]).toContain(sign);
  });

  it("reads right at the edges", () => {
    const at = (overrides: Partial<FederalFigures>) => whyNotFederal({ ...figures, ...overrides });
    expect(at({ listed: 0 })[0]).toBe("The federal station locator lists none of the 32 open hubs.");
    expect(at({ listed: 32 })[0]).toBe("The federal station locator lists all 32 open hubs.");
    expect(at({ open: 1, listed: 0 })[0]).toBe("The federal station locator does not list the one open hub.");
    expect(at({ open: 0, listed: 0 })[0]).toMatch(/^Of the 274/);
    expect(at({ withSign: 1 })[1]).toContain(", 1 shows a sign of serving them: ");
    expect(at({ withSign: 0 })[1]).toContain(
      ", none shows a sign of serving them, such as a megawatt charger",
    );
    expect(at({ marked: 0, withSign: 0 })[1]).toBe(
      "It marks no open public site for medium- or heavy-duty trucks.",
    );
    expect(at({ networks: ["Universal EV"] })[2]).toContain(
      "Universal EV, a network that marks at least 80% of its",
    );
    expect(at({ networks: ["A", "B", "C", "D", "E", "F"] })[2]).toContain("belong to 6 networks that mark");
    expect(at({ networks: [] })).toHaveLength(2);
    expect(whyNotFederal(figures, { minSites: 10, minShare: 0.9 })[2]).toContain("at least 90%");
  });
});
