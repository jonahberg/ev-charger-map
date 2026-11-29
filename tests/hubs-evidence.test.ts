/**
 * The evidence test is a port of the November 28, 2026 audit's `signals`.
 * Each of the 274 rows in its table (q1_tagged_sites_evidence.csv) is rebuilt
 * as a station and must give the four signals the audit wrote down.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { Connector } from "@/lib/data/types";
import { isMarkedForTrucks, markedEvidence, TRUCK_OPERATORS, truckEvidence } from "@/lib/hubs/evidence";
import { station } from "./fixtures";

function rows(file: string): Record<string, string>[] {
  const text = readFileSync(path.join(process.cwd(), "data", "hubs", "research", "audit", file), "utf8");
  const parse = (line: string) => {
    const cells: string[] = [];
    let cell = "";
    let quoted = false;
    for (let i = 0; i < line.length; i += 1) {
      const char = line[i];
      if (quoted) {
        if (char === '"' && line[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else if (char === '"') quoted = false;
        else cell += char;
      } else if (char === '"') quoted = true;
      else if (char === ",") {
        cells.push(cell);
        cell = "";
      } else cell += char;
    }
    cells.push(cell);
    return cells;
  };
  const [header, ...body] = text.trim().split("\n").map(parse);
  return body.map((cells) => Object.fromEntries(header.map((name, index) => [name, cells[index] ?? ""])));
}

const audit = rows("q1_tagged_sites_evidence.csv");

describe("truckEvidence", () => {
  it("reproduces the audit's signals for all 274 sites it checked", () => {
    expect(audit).toHaveLength(274);
    for (const row of audit) {
      const connectors = row.connectors ? (row.connectors.split("+") as Connector[]) : [];
      const evidence = truckEvidence(
        station({
          name: row.name,
          network: row.network || null,
          facility: row.facility || null,
          maxKw: Number(row.max_kw),
          connectors,
          portGroups: [],
        }),
      );
      const expected = {
        megawatt: row.sig_mcs === "1",
        truckStop: row.sig_truck_stop_facility === "1",
        truckOperator: row.sig_truck_operator === "1",
        truckName: row.sig_truck_name === "1",
      };
      expect({ id: row.afdc_id, ...evidence }).toEqual({
        id: row.afdc_id,
        ...expected,
        any: Number(row.truck_signal_score) > 0,
      });
    }
    expect(audit.filter((row) => Number(row.truck_signal_score) > 0)).toHaveLength(7);
  });

  it("reads each sign on its own", () => {
    const base = {
      name: "Corner Market",
      network: null,
      facility: "CONVENIENCE_STORE",
      maxKw: 150,
      connectors: ["CCS" as const],
    };
    expect(truckEvidence(station(base)).any).toBe(false);
    expect(truckEvidence(station({ ...base, maxKw: 1200 })).megawatt).toBe(true);
    expect(
      truckEvidence(station({ ...base, portGroups: [{ connector: "MCS", kw: 0, count: 1 }] })).megawatt,
    ).toBe(true);
    expect(truckEvidence(station({ ...base, facility: "TRUCK_STOP" })).truckStop).toBe(true);
    expect(truckEvidence(station({ ...base, network: "WATT_EV" })).truckOperator).toBe(true);
    expect(truckEvidence(station({ ...base, name: "Zeem Solutions LAX" })).truckOperator).toBe(true);
    expect(truckEvidence(station({ ...base, name: "Harbor Drayage Yard" })).truckName).toBe(true);
    expect(truckEvidence(station({ ...base, name: "Ford Truck Center" })).truckName).toBe(false);
  });

  it("keeps the operator list in one place", () => {
    expect(TRUCK_OPERATORS.networks).toContain("WATT_EV");
    expect(TRUCK_OPERATORS.names).toContain("greenlane");
  });
});

describe("markedEvidence", () => {
  it("counts open public sites marked medium- or heavy-duty, and those with a sign", () => {
    const sites = [
      station({ id: 1, vehicleClass: "HD", facility: "TRUCK_STOP" }),
      station({ id: 2, vehicleClass: "MD" }),
      station({ id: 3, vehicleClass: "HD", status: "P", facility: "TRUCK_STOP" }),
      station({ id: 4, vehicleClass: "HD", access: "private" }),
      station({ id: 5, vehicleClass: null, facility: "TRUCK_STOP" }),
    ];
    expect(sites.filter(isMarkedForTrucks).map((site) => site.id)).toEqual([1, 2]);
    expect(markedEvidence(sites)).toEqual({ marked: 2, withSign: 1 });
  });
});
