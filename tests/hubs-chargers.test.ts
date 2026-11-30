import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  hasMegawatt,
  hasMegawattAnyMake,
  isTeslaOnly,
  megawattTeslaOnly,
  mergeChargers,
  offeredChargers,
  statedPower,
  teslaOnlyChargers,
  topKw,
  topPowerWords,
} from "@/lib/hubs/chargers";
import type { HubChargers, HubList } from "@/lib/hubs/types";
import { hub } from "./hub-fixtures";

const ccs: HubChargers = { count: 4, connector: "CCS", kw: 400 };
const mega: HubChargers = { count: 2, connector: "Megacharger", kw: 750 };
const mcs: HubChargers = { count: 3, connector: "MCS", kw: 1200 };

describe("Tesla-only chargers", () => {
  it("are every Megacharger, and every charger at a Tesla Semi only hub", () => {
    expect(isTeslaOnly({ access: "any-truck" }, mega)).toBe(true);
    expect(isTeslaOnly({ access: "any-truck" }, mcs)).toBe(false);
    expect(isTeslaOnly({ access: "any-truck" }, ccs)).toBe(false);
    expect(isTeslaOnly({ access: "maker-network" }, mcs)).toBe(true);
    expect(isTeslaOnly({ access: "maker-network" }, ccs)).toBe(true);
  });

  it("leave a hub open to other trucks offering only its other chargers", () => {
    const ontario = hub({ access: "any-truck", chargers: [ccs, mega] });
    expect(offeredChargers(ontario)).toEqual([ccs]);
    expect(teslaOnlyChargers(ontario)).toEqual([mega]);
  });

  it("change nothing at a Tesla Semi only hub, whose access already says so", () => {
    const tesla = hub({ access: "maker-network", chargers: [mega] });
    expect(offeredChargers(tesla)).toEqual([mega]);
    expect(teslaOnlyChargers(tesla)).toEqual([]);
  });
});

describe("megawatt", () => {
  it("of any kind is an MCS or Megacharger plug", () => {
    expect(hasMegawatt(hub({ chargers: [mega] }))).toBe(true);
    expect(hasMegawatt(hub({ chargers: [mcs] }))).toBe(true);
    expect(hasMegawatt(hub({ chargers: [{ count: 4, connector: null, kw: 1200 }] }))).toBe(false);
  });

  it("for any make is an MCS plug at a hub that is not Tesla Semi only", () => {
    expect(hasMegawattAnyMake(hub({ access: "any-truck", chargers: [ccs, mcs] }))).toBe(true);
    expect(hasMegawattAnyMake(hub({ access: "reservation", chargers: [mcs] }))).toBe(true);
    expect(hasMegawattAnyMake(hub({ access: "any-truck", chargers: [ccs, mega] }))).toBe(false);
    // Tesla's own sites whose plugs a source calls MCS are still Tesla Semi only.
    expect(hasMegawattAnyMake(hub({ access: "maker-network", chargers: [mcs] }))).toBe(false);
  });

  it("is Tesla only when every megawatt plug is, and never for a hub with none", () => {
    expect(megawattTeslaOnly(hub({ access: "any-truck", chargers: [ccs, mega] }))).toBe(true);
    expect(megawattTeslaOnly(hub({ access: "maker-network", chargers: [mcs] }))).toBe(true);
    expect(megawattTeslaOnly(hub({ access: "any-truck", chargers: [mcs, mega] }))).toBe(false);
    expect(megawattTeslaOnly(hub({ access: "any-truck", chargers: [ccs] }))).toBe(false);
  });
});

describe("power", () => {
  it("is the highest power a source states, and whether every kind states one", () => {
    expect(statedPower([ccs, mcs])).toEqual({ kw: 1200, complete: true, count: 3 });
    expect(
      statedPower([
        { count: 72, connector: null, kw: 400 },
        { count: 4, connector: null, kw: null },
      ]),
    ).toEqual({ kw: 400, complete: false, count: 72 });
    expect(statedPower([{ count: null, connector: "CCS", kw: 350 }])).toEqual({
      kw: 350,
      complete: true,
      count: null,
    });
    expect(statedPower([{ count: 4, connector: null, kw: null }])).toBeNull();
    expect(statedPower([])).toBeNull();
  });

  it("in words says the top power only when every kind states one, and what is stated otherwise", () => {
    expect(topPowerWords([ccs, mcs])).toEqual({ words: "1.2 MW", complete: true });
    expect(
      topPowerWords([
        { count: 72, connector: null, kw: 400 },
        { count: 4, connector: null, kw: null },
      ]),
    ).toEqual({ words: "72 at 400 kW", complete: false });
    expect(
      topPowerWords([
        { count: null, connector: "CCS", kw: 360 },
        { count: 2, connector: "MCS", kw: null },
      ]),
    ).toEqual({ words: "some at 360 kW", complete: false });
    expect(topPowerWords([{ count: 2, connector: "MCS", kw: null }])).toBeNull();
  });

  it("for the files leaves a Megacharger out at a hub open to other trucks", () => {
    expect(topKw(hub({ access: "any-truck", chargers: [ccs, mega] }))).toBe(400);
    expect(topKw(hub({ access: "maker-network", chargers: [mega] }))).toBe(750);
    expect(topKw(hub({ access: "any-truck", chargers: [mega] }))).toBeNull();
  });
});

describe("mergeChargers", () => {
  it("shows entries with the same plug and power once, their counts added up", () => {
    const twice = { count: 10, connector: null, kw: 350 };
    expect(mergeChargers([twice, twice])).toEqual([{ count: 20, connector: null, kw: 350 }]);
    expect(mergeChargers([ccs, mega, { ...ccs, count: 2 }])).toEqual([{ ...ccs, count: 6 }, mega]);
  });

  it("keeps different powers and plugs apart, and never invents a count", () => {
    expect(mergeChargers([ccs, { ...ccs, kw: 240 }])).toEqual([ccs, { ...ccs, kw: 240 }]);
    const unknown = { count: null, connector: "MCS" as const, kw: null };
    expect(mergeChargers([unknown, unknown])).toEqual([unknown]);
    expect(mergeChargers([{ ...unknown, count: 2 }, unknown])).toEqual([{ ...unknown, count: 2 }, unknown]);
  });
});

describe("on the real list", () => {
  const list = JSON.parse(
    readFileSync(path.join(process.cwd(), "data", "hubs", "hubs.json"), "utf8"),
  ) as HubList;

  it("never counts a Megacharger toward a hub that is not Tesla Semi only", () => {
    for (const entry of list.hubs) {
      const offered = offeredChargers(entry);
      if (entry.access !== "maker-network") {
        expect(
          offered.some((charger) => charger.connector === "Megacharger"),
          entry.slug,
        ).toBe(false);
      }
      expect(offered.length + teslaOnlyChargers(entry).length, entry.slug).toBe(entry.chargers.length);
    }
  });

  it("gives TA Ontario the top power of its CCS chargers, not its Megachargers", () => {
    const ontario = list.hubs.find((entry) => entry.slug === "bp-pulse-ta-ontario-truck-charging-station");
    if (!ontario) return;
    const ccsPowers = ontario.chargers
      .filter((charger) => charger.connector !== "Megacharger" && charger.kw !== null)
      .map((charger) => charger.kw as number);
    expect(topKw(ontario)).toBe(ccsPowers.length ? Math.max(...ccsPowers) : null);
  });
});
