/**
 * Checks on the committed interstates file (data/corridors/interstates.json),
 * against things that can be reasoned about independently: published route
 * ends and where known truck charging sites sit along I-5 and I-10.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { locateOnRoute } from "@/lib/corridors/place";
import type { InterstatesFile } from "@/lib/corridors/types";
import type { Dataset } from "@/lib/data/types";

const read = <T>(name: string): T =>
  JSON.parse(readFileSync(path.join(process.cwd(), "data", "corridors", name), "utf8")) as T;
const interstates = read<InterstatesFile>("interstates.json");
const route = (id: string) => interstates.routes.find((entry) => entry.id === id)!;

describe("interstate centrelines", () => {
  it("include every major freight interstate", () => {
    const ids = interstates.routes.map((entry) => entry.id);
    for (const id of [
      "i-5",
      "i-10",
      "i-15",
      "i-20",
      "i-25",
      "i-30",
      "i-35",
      "i-40",
      "i-44",
      "i-45",
      "i-55",
    ]) {
      expect(ids).toContain(id);
    }
    for (const id of [
      "i-65",
      "i-70",
      "i-75",
      "i-76-east",
      "i-77",
      "i-80",
      "i-81",
      "i-84-west",
      "i-85",
      "i-90",
    ]) {
      expect(ids).toContain(id);
    }
    expect(ids).toContain("i-94");
    expect(ids).toContain("i-95");
  });

  it.each(interstates.routes.map((entry) => [entry.id, entry] as const))(
    "%s runs from mile 0 to its length, in order, entering each state once",
    (_, entry) => {
      expect(entry.line[0][2]).toBe(0);
      expect(entry.line[entry.line.length - 1][2]).toBeCloseTo(entry.miles, 0);
      for (let i = 1; i < entry.line.length; i += 1)
        expect(entry.line[i][2]).toBeGreaterThanOrEqual(entry.line[i - 1][2]);
      const states = entry.states.map((run) => run.state);
      expect(new Set(states).size).toBe(states.length);
      expect(entry.states[0].from).toBe(0);
      expect(entry.states[entry.states.length - 1].to).toBeCloseTo(entry.miles, 0);
    },
  );

  it.each(interstates.routes.map((entry) => [entry.id, entry] as const))(
    "%s measures its own segments within 1.5% of their LENGTH field",
    (_, entry) => {
      expect(
        Math.abs(entry.ownMiles + entry.offChainMiles - entry.lengthFieldMiles) / entry.lengthFieldMiles,
      ).toBeLessThan(0.015);
    },
  );

  it.each(interstates.routes.map((entry) => [entry.id, entry] as const))(
    "%s comes within 6% of FHWA's route log",
    (_, entry) => {
      // FHWA counts shared road under one number and lists the overlap separately, and the freight
      // network does not always file shared road under the same number; so compare against the closer
      // of the two readings.
      const published = entry.published!;
      const error = Math.min(
        Math.abs(entry.miles - published.miles) / published.miles,
        Math.abs(entry.miles - (published.miles + published.sharedMiles)) /
          (published.miles + published.sharedMiles),
      );
      expect(error).toBeLessThan(0.06);
    },
  );

  it("splits the two I-76s and the two I-84s", () => {
    expect(route("i-76-west").states.map((run) => run.state)).toEqual(["CO", "NE"]);
    expect(route("i-76-east").states.map((run) => run.state)).toEqual(["OH", "PA", "NJ"]);
    expect(route("i-84-west").states.map((run) => run.state)).toEqual(["OR", "ID", "UT"]);
    expect(route("i-84-east").states.map((run) => run.state)).toEqual(["PA", "NY", "CT", "MA"]);
  });

  it("carries I-70 over the Pennsylvania Turnpike and I-90 over the Indiana and Ohio toll roads", () => {
    expect(
      route("i-70").stretches.some((stretch) => stretch.via === "I-76" && stretch.to - stretch.from > 80),
    ).toBe(true);
    expect(
      route("i-90").stretches.some((stretch) => stretch.via === "I-80" && stretch.to - stretch.from > 250),
    ).toBe(true);
  });

  it("runs west to east for even numbers and south to north for odd", () => {
    expect(route("i-10").from.name).toBe("Santa Monica");
    expect(route("i-10").to.name).toBe("Jacksonville");
    expect(route("i-95").from.name).toBe("Miami");
    expect(route("i-95").to.name).toBe("Houlton");
  });
});

describe("known truck charging sites land where they should", () => {
  const seed = JSON.parse(
    gunzipSync(readFileSync(path.join(process.cwd(), "data", "seed", "stations.json.gz"))).toString("utf8"),
  ) as Dataset;
  const wattev = seed.stations.filter((station) => station.network === "WATT_EV");
  const at = (id: string, name: string) =>
    wattev
      .filter((station) => station.name.includes(name))
      .map((station) => locateOnRoute(route(id), [station.lng, station.lat]))
      .find((hit) => hit !== null) ?? undefined;

  it("puts WattEV San Bernardino on I-10 about 70 miles from Santa Monica", () => {
    const hit = at("i-10", "San Bernardino");
    expect(hit).toBeDefined();
    expect(hit!.mile).toBeGreaterThan(60);
    expect(hit!.mile).toBeLessThan(80);
  });

  it("puts WattEV Blythe on I-10 just short of the Arizona line", () => {
    const hit = at("i-10", "Blythe");
    const arizona = route("i-10").states.find((run) => run.state === "AZ")!;
    expect(hit).toBeDefined();
    expect(hit!.mile).toBeLessThan(arizona.from);
    expect(hit!.mile).toBeGreaterThan(arizona.from - 15);
  });

  it("puts WattEV Salem on I-5 in Oregon, about 250 miles north of the California line", () => {
    const hit = at("i-5", "Salem");
    const oregon = route("i-5").states.find((run) => run.state === "OR")!;
    expect(hit).toBeDefined();
    expect(hit!.mile - oregon.from).toBeGreaterThan(240);
    expect(hit!.mile - oregon.from).toBeLessThan(265);
  });

  it("leaves WattEV Gardena off I-5 and I-10 (it sits by I-110 and I-405)", () => {
    expect(at("i-5", "Gardena")).toBeUndefined();
    expect(at("i-10", "Gardena")).toBeUndefined();
  });
});
