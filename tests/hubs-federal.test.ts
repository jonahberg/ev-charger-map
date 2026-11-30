import { describe, expect, it } from "vitest";
import { federalLabel, federalLabels, indexStations, recordsNear } from "@/lib/hubs/federal";
import type { Hub } from "@/lib/hubs/types";
import { station } from "./fixtures";
import { hub } from "./hub-fixtures";

/** A federal record at the hub's own point: open, heavy-duty, 12 fast ports. */
const own = (overrides: Parameters<typeof station>[0] = {}) =>
  station({ id: 100, lat: 34, lng: -118, status: "E", vehicleClass: "HD", ports: 12, ...overrides });
const reviewed = (overrides: Partial<Hub> = {}) =>
  hub({ federalReviewed: true, federalIds: [100], ...overrides });

function labelOf(target: Hub, stations = [own()]) {
  return federalLabel(target, indexStations(stations, [target]));
}

describe("federal label for a reviewed hub", () => {
  it("matches when the record is open, marked for trucks and lists as many ports", () => {
    const label = labelOf(reviewed());
    expect(label).toMatchObject({ kind: "matches", label: "Matches", detail: null, federalPorts: 12 });
    expect(label.records[0]).toMatchObject({ id: 100, meters: 0 });
  });

  it("is missing with no reviewed record, or when its record has left the snapshot", () => {
    expect(labelOf(reviewed({ federalIds: [] }))).toMatchObject({
      kind: "missing",
      label: "Missing",
      detail: null,
    });
    expect(labelOf(reviewed({ federalIds: [999] })).kind).toBe("missing");
    expect(labelOf(reviewed({ federalIds: [999] })).detail).toBe("Its record is no longer listed");
  });

  it("says planned when the hub is open and every record is planned", () => {
    expect(labelOf(reviewed(), [own({ status: "P" })])).toMatchObject({
      kind: "says-planned",
      label: "Says planned",
    });
  });

  it("differs on status in the other cases", () => {
    expect(labelOf(reviewed(), [own({ status: "T" })])).toMatchObject({
      kind: "differs",
      detail: "Says temporarily unavailable",
    });
    expect(labelOf(reviewed({ status: "building" }))).toMatchObject({ kind: "differs", detail: "Says open" });
    expect(labelOf(reviewed({ status: "announced", chargers: [] }), [own({ status: "P" })]).kind).toBe(
      "matches",
    );
  });

  it("matches a hub not yet open only when a record says planned, and its count agrees", () => {
    const announced = (overrides: Partial<Hub> = {}) => reviewed({ status: "announced", ...overrides });
    // Planned is "permitted or under construction": it agrees with announced and with being built.
    expect(labelOf(announced({ chargers: [] }), [own({ status: "P" })]).kind).toBe("matches");
    expect(labelOf(announced(), [own({ status: "P" })]).kind).toBe("matches");
    expect(labelOf(reviewed({ status: "building" }), [own({ status: "P" })]).kind).toBe("matches");
    expect(labelOf(announced(), [own({ status: "P", ports: 4 })])).toMatchObject({
      kind: "differs",
      detail: "Lists 4 ports",
    });
    expect(labelOf(announced(), [own({ status: "T" })])).toMatchObject({
      kind: "differs",
      detail: "Says temporarily unavailable",
    });
    expect(labelOf(announced(), [own({ status: "E" })])).toMatchObject({
      kind: "differs",
      detail: "Says open",
    });
  });

  it("compares the count with the records whose status agrees with the hub's", () => {
    const two = reviewed({ federalIds: [100, 101] });
    // 6 open and 6 planned ports do not make the 12 chargers an open hub has.
    expect(labelOf(two, [own({ ports: 6 }), own({ id: 101, ports: 6, status: "P" })])).toMatchObject({
      kind: "differs",
      detail: "Lists 6 open ports",
      federalPorts: 12,
    });
    expect(labelOf(two, [own({ ports: 12 }), own({ id: 101, ports: 8, status: "P" })]).kind).toBe("matches");
  });

  it("has no truck mark when no record marks a medium- or heavy-duty class", () => {
    expect(labelOf(reviewed(), [own({ vehicleClass: null })])).toMatchObject({
      kind: "no-truck-mark",
      label: "No truck mark",
    });
    expect(labelOf(reviewed(), [own({ vehicleClass: "LD" })]).kind).toBe("no-truck-mark");
    expect(labelOf(reviewed(), [own({ vehicleClass: "MD" })]).kind).toBe("matches");
  });

  it("differs on the port count, summed across its records", () => {
    const sixty = reviewed({
      chargers: [
        { count: 54, connector: "CCS", kw: 360 },
        { count: 6, connector: "MCS", kw: 1200 },
      ],
    });
    expect(labelOf(sixty, [own({ ports: 24 })])).toMatchObject({
      kind: "differs",
      label: "Differs",
      detail: "Lists 24 ports",
    });
    expect(
      labelOf(reviewed({ chargers: [{ count: 2, connector: "CCS", kw: null }] }), [own({ ports: 1 })]).detail,
    ).toBe("Lists 1 port");
    const two = reviewed({ federalIds: [100, 101] });
    expect(labelOf(two, [own({ ports: 8 }), own({ id: 101, ports: 4 })])).toMatchObject({
      kind: "matches",
      federalPorts: 12,
    });
  });

  it("skips the port count when the hub's total is partial or not stated", () => {
    const partial = reviewed({
      chargers: [
        { count: 4, connector: "CCS", kw: null },
        { count: null, connector: "MCS", kw: null },
      ],
    });
    expect(labelOf(partial, [own({ ports: 30 })]).kind).toBe("matches");
    expect(labelOf(reviewed({ chargers: [] }), [own({ ports: 30 })]).kind).toBe("matches");
  });
});

describe("federal label for an unreviewed hub", () => {
  const near = station({ id: 200, lat: 34.001, lng: -118 }); // about 111 m north
  const far = station({ id: 201, lat: 34.004, lng: -118 }); // about 445 m north

  it("is a possible match with an unreviewed record within 300 m", () => {
    const label = labelOf(hub(), [near, far]);
    expect(label).toMatchObject({ kind: "possible-match", label: "Possible match" });
    expect(label.records.map((entry) => entry.id)).toEqual([200]);
    expect(label.records[0].meters).toBeGreaterThan(100);
    expect(label.records[0].meters).toBeLessThan(120);
  });

  it("is not yet checked with nothing near, or when its point is only its city's center", () => {
    expect(labelOf(hub(), [far])).toMatchObject({
      kind: "not-checked",
      label: "Not yet checked",
      records: [],
    });
    expect(labelOf(hub({ coordsFrom: "city" }), [near]).kind).toBe("not-checked");
    expect(labelOf(hub({ lat: null, lng: null, coordsFrom: null }), [near]).kind).toBe("not-checked");
  });

  it("never offers a record a reviewer matched to another hub", () => {
    const other = reviewed({ slug: "other", federalIds: [200] });
    const labels = federalLabels([hub(), other], [near]);
    expect(labels["example-yard-town"].kind).toBe("not-checked");
  });

  it("finds records across grid cell edges", () => {
    const edge = station({ id: 300, lat: 33.9999, lng: -118.0001 });
    const index = indexStations([edge]);
    expect(recordsNear(index, { lat: 34.0001, lng: -117.9999 }, 300).map((entry) => entry.id)).toEqual([300]);
  });
});
