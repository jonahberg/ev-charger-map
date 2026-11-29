import { readFileSync } from "node:fs";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { summarize } from "@/lib/data/stats";
import {
  aboutMiles,
  codeFromSlug,
  distanceMiles,
  isState,
  nearestToOutline,
  ordinal,
  rankOf,
  rankText,
  STATE_CODES,
  stateRows,
} from "@/lib/data/states";
import type { Dataset, Station } from "@/lib/data/types";
import { dotPath, stateFrame, stateOutline } from "@/lib/geo/state-map";
import { TILE_COLUMNS, TILE_ROWS, TILES } from "@/lib/geo/tile-grid";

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

describe("stateRows", () => {
  const rows = stateRows([
    station({ id: 1, vehicleClass: "HD", ports: 50 }),
    station({ id: 2, vehicleClass: "MD", ports: 4 }),
    station({ id: 3, vehicleClass: "HD", status: "P" }),
    station({ id: 4, vehicleClass: "MD", status: "P", state: "NV" }),
    station({ id: 5, vehicleClass: "LD" }),
    station({ id: 6, vehicleClass: "HD", access: "private" }),
    station({ id: 7, vehicleClass: "HD", status: "T" }),
    station({ id: 8, state: "ZZ" }),
  ]);
  const ca = rows.find((row) => row.code === "CA")!;

  it("has one row for every state, DC and Puerto Rico", () => {
    expect(rows).toHaveLength(52);
    expect(STATE_CODES.filter(isState)).toHaveLength(50);
  });

  it("counts open public sites by class and leaves private and unavailable sites out", () => {
    expect(ca).toMatchObject({
      open: 3,
      md: 1,
      hd: 1,
      plannedHd: 1,
      plannedMd: 0,
      truckPorts: 54,
      hdPorts: 50,
    });
    expect(rows.find((row) => row.code === "NV")).toMatchObject({ open: 0, plannedMd: 1 });
  });

  it("adds up to the national counts in the committed snapshot", () => {
    const file = path.join(process.cwd(), "data", "seed", "stations.json.gz");
    const dataset = JSON.parse(gunzipSync(readFileSync(file)).toString("utf8")) as Dataset;
    const summary = summarize(dataset);
    const all = stateRows(dataset.stations);
    const sum = (key: "open" | "md" | "hd") => all.reduce((total, row) => total + row[key], 0);
    expect(sum("open")).toBe(summary.open.total);
    expect(sum("md")).toBe(summary.open.MD);
    expect(sum("hd")).toBe(summary.open.HD);
  });
});

describe("ranks", () => {
  const rows = stateRows([
    station({ id: 1, state: "CA", vehicleClass: "HD" }),
    station({ id: 2, state: "CA", vehicleClass: "HD" }),
    station({ id: 3, state: "TX", vehicleClass: "HD" }),
    station({ id: 4, state: "NJ", vehicleClass: "HD" }),
  ]);

  it("shares a rank between equal counts and gives none for zero", () => {
    expect(rankOf(rows, "hd", "CA")).toEqual({ rank: 1, tied: false, of: 52 });
    expect(rankOf(rows, "hd", "TX")).toEqual({ rank: 2, tied: true, of: 52 });
    expect(rankOf(rows, "hd", "NV")).toBeNull();
    expect(rankText({ rank: 2, tied: true, of: 52 })).toBe("tied for 2nd of 52");
  });

  it("writes ordinals", () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 52].map(ordinal)).toEqual([
      "1st",
      "2nd",
      "3rd",
      "4th",
      "11th",
      "12th",
      "13th",
      "21st",
      "22nd",
      "52nd",
    ]);
  });
});

describe("slugs", () => {
  it("accepts lower-case two-letter codes the site knows", () => {
    expect(codeFromSlug("ca")).toBe("CA");
    expect(codeFromSlug("dc")).toBe("DC");
    expect(codeFromSlug("zz")).toBeNull();
    expect(codeFromSlug("CA")).toBeNull();
    expect(codeFromSlug("cal")).toBeNull();
  });
});

describe("distances", () => {
  it("measures great-circle miles", () => {
    // Los Angeles to San Francisco is about 347 miles in a straight line.
    expect(distanceMiles([-118.24, 34.05], [-122.42, 37.77])).toBeGreaterThan(340);
    expect(distanceMiles([-118.24, 34.05], [-122.42, 37.77])).toBeLessThan(355);
  });

  it("ranks sites by distance to the nearest outline vertex", () => {
    const outline: [number, number][] = [
      [0, 0],
      [1, 0],
    ];
    const near = nearestToOutline(
      outline,
      [
        { lng: 5, lat: 0 },
        { lng: 1, lat: 0.1 },
      ],
      1,
    );
    expect(near).toHaveLength(1);
    expect(near[0].site.lng).toBe(1);
    expect(near[0].miles).toBeLessThan(8);
  });

  it("rounds distances for display", () => {
    expect(aboutMiles(2)).toBe("less than 5 miles");
    expect(aboutMiles(42)).toBe("about 40 miles");
    expect(aboutMiles(1234)).toBe("about 1,230 miles");
  });
});

describe("state frames", () => {
  it("fits every state inside its frame, including Alaska across the 180th meridian", () => {
    for (const code of STATE_CODES) {
      const frame = stateFrame(code);
      expect(frame, code).not.toBeNull();
      expect(frame!.width).toBeLessThanOrEqual(760);
      expect(frame!.height).toBeLessThanOrEqual(560);
      expect(frame!.land.length, code).toBeGreaterThan(20);
    }
    const alaska = stateFrame("AK")!;
    // Anchorage and Juneau both land inside the frame.
    expect(alaska.project(-149.9, 61.2)).not.toBeNull();
    expect(alaska.project(-134.4, 58.3)).not.toBeNull();
    // Los Angeles does not.
    expect(alaska.project(-118.24, 34.05)).toBeNull();
    expect(stateOutline("RI").length).toBeGreaterThan(10);
  });

  it("draws one dot per drawing unit", () => {
    expect(
      dotPath([
        [1.2, 1.1],
        [1.4, 0.9],
        [3, 3],
      ]),
    ).toBe("M1 1h0M3 3h0");
  });
});

describe("state tile grid", () => {
  it("places every state, DC and Puerto Rico exactly once, inside the grid", () => {
    const codes = TILES.map((tile) => tile.code);
    expect(new Set(codes).size).toBe(codes.length);
    expect([...codes].sort()).toEqual([...STATE_CODES].sort());
    for (const tile of TILES) {
      expect(tile.column).toBeLessThan(TILE_COLUMNS);
      expect(tile.row).toBeLessThan(TILE_ROWS);
    }
  });
});
