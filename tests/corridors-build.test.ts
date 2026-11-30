import { describe, expect, it } from "vitest";
import { assembleRoute, findRoadPath, signLabel, type Segment } from "@/lib/corridors/build/assemble";
import { lineMiles, type LngLat } from "@/lib/corridors/geo";

describe("signLabel", () => {
  it("formats published signs", () => {
    expect(signLabel("I94")).toBe("I-94");
    expect(signLabel("I35E")).toBe("I-35E");
    expect(signLabel("US30")).toBe("US 30");
  });
});

/** A straight east-west segment along 40° N between two longitudes, with a vertex every 0.1°. */
function along(id: number, sign: string, from: number, to: number, state = "KS", lat = 40): Segment {
  const coords: LngLat[] = [];
  const steps = Math.round(Math.abs(to - from) / 0.1);
  for (let i = 0; i <= steps; i += 1) coords.push([from + ((to - from) * i) / steps, lat]);
  return { id, sign, interstate: sign.startsWith("I"), state, coords };
}

describe("assembleRoute", () => {
  it("orders shuffled, reversed segments into one west-to-east chain", () => {
    const own = [along(2, "I70", -99, -98), along(1, "I70", -100, -99), along(3, "I70", -97, -98)];
    const result = assembleRoute(own, own, { direction: "west-east" });
    expect(result.components).toBe(1);
    expect(result.pieces).toHaveLength(1);
    const coords = result.pieces[0].coords;
    expect(coords[0]).toEqual([-100, 40]);
    expect(coords[coords.length - 1]).toEqual([-97, 40]);
    expect(result.holes).toEqual([]);
  });

  it("bridges a hole along another route's road and names it", () => {
    // I-70 is missing between -99 and -98, where its traffic runs on I-35's road.
    const own = [along(1, "I70", -100, -99), along(2, "I70", -98, -97)];
    const other = along(3, "I35", -99, -98);
    const result = assembleRoute(own, [...own, other], { direction: "west-east" });
    expect(result.pieces.map((piece) => piece.kind)).toEqual(["route", "via", "route"]);
    expect(result.pieces[1].via).toBe("I-35");
    expect(result.holes).toHaveLength(1);
    expect(result.holes[0].kind).toBe("via");
    const total = result.pieces.reduce((sum, piece) => sum + lineMiles(piece.coords), 0);
    expect(total).toBeCloseTo(
      lineMiles([
        [-100, 40],
        [-97, 40],
      ]),
      0,
    );
  });

  it("follows a preferred branch where the route splits", () => {
    // Two roads span the hole: a short one and a longer one the route officially follows.
    const own = [along(1, "I35", -100, -99), along(2, "I35", -98, -97)];
    const west: Segment = {
      id: 3,
      sign: "I35W",
      interstate: true,
      state: "TX",
      coords: [
        [-99, 40],
        [-98, 40],
      ],
    };
    const east: Segment = {
      id: 4,
      sign: "I35E",
      interstate: true,
      state: "TX",
      coords: [
        [-99, 40],
        [-98.5, 40.15],
        [-98, 40],
      ],
    };
    const shortest = assembleRoute(own, [...own, west, east], { direction: "west-east" });
    expect(shortest.pieces[1].via).toBe("I-35W");
    const preferred = assembleRoute(own, [...own, west, east], { direction: "west-east", prefer: ["I35E"] });
    expect(preferred.pieces[1].via).toBe("I-35E");
  });

  it("joins a hole with no road straight, and marks it", () => {
    const own = [along(1, "I70", -100, -99), along(2, "I70", -98.8, -98)];
    const result = assembleRoute(own, own, { direction: "west-east" });
    expect(result.pieces.map((piece) => piece.kind)).toEqual(["route", "straight", "route"]);
    expect(result.holes[0].kind).toBe("straight");
  });

  it("joins ends that nearly meet as a seam", () => {
    const own = [along(1, "I70", -100, -99), along(2, "I70", -98.995, -98)];
    const result = assembleRoute(own, own, { direction: "west-east" });
    expect(result.pieces.map((piece) => piece.kind)).toEqual(["route", "seam", "route"]);
  });

  it("refuses a hole no road crosses that is too long to join straight", () => {
    const own = [along(1, "I70", -100, -99), along(2, "I70", -98, -97)];
    expect(() => assembleRoute(own, own, { direction: "west-east" })).toThrow(/No road found/);
  });

  it("starts at the south end for odd-numbered routes", () => {
    const own: Segment[] = [
      {
        id: 1,
        sign: "I35",
        interstate: true,
        state: "TX",
        coords: [
          [-97, 31],
          [-97, 30],
        ],
      },
      {
        id: 2,
        sign: "I35",
        interstate: true,
        state: "TX",
        coords: [
          [-97, 32],
          [-97, 31],
        ],
      },
    ];
    const result = assembleRoute(own, own, { direction: "south-north" });
    expect(result.pieces[0].coords[0]).toEqual([-97, 30]);
  });

  it("leaves a short piece that runs alongside the chain off it", () => {
    const own = [along(1, "I95", -100, -98), along(2, "I95", -99.6, -99.4, "NJ", 40.01)];
    const result = assembleRoute(own, own, { direction: "west-east" });
    expect(result.pieces).toHaveLength(1);
    expect(result.offChainMiles).toBeGreaterThan(8);
  });
});

describe("findRoadPath", () => {
  it("hops onto a road that passes near the hole's end, and marks the hop", () => {
    const road = along(1, "I55", -99.5, -98.5, "IL", 40.02);
    const path = findRoadPath([-99.5, 40], [-98.5, 40], [road]);
    expect(path).not.toBeNull();
    expect(path!.parts.map((part) => part.hop)).toEqual([true, false, true]);
    expect(path!.milesBySign.get("I55")).toBeCloseTo(lineMiles(road.coords), 0);
  });
});
