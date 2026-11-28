import { describe, expect, it } from "vitest";
import { assembleRoute, findRoadPath, signLabel, type Segment } from "@/lib/corridors/build/assemble";
import { equidistantConic } from "@/lib/corridors/build/conic";
import { readDbf, readShp } from "@/lib/corridors/build/shapefile";
import { lineMiles, type LngLat } from "@/lib/corridors/geo";

describe("equidistantConic (USA Contiguous Equidistant Conic)", () => {
  const projection = equidistantConic();

  it("matches a vertex of the federal corridor file to the freight network's own coordinates", () => {
    // The first vertex of the first Phase 4 corridor record (Alaska, I-1), in metres, and the same
    // vertex in the freight network service's WGS84 geometry, rounded by the service to 5 decimals:
    // [-149.54345, 60.5347]. They agree to that rounding (about a metre).
    const [lng, lat] = projection.inverse(-3025829.7472123983, 3309730.9292101115);
    expect(Math.abs(lng - -149.54345)).toBeLessThan(1e-5);
    expect(Math.abs(lat - 60.5347)).toBeLessThan(1e-5);
  });

  it("puts the projection origin (96° W, 39° N) at zero", () => {
    const [x, y] = projection.forward(-96, 39);
    expect(Math.abs(x)).toBeLessThan(1e-6);
    expect(Math.abs(y)).toBeLessThan(1e-6);
  });

  it("keeps distances true along the central meridian", () => {
    // Along a meridian the projection is equidistant: on GRS 1980, 1° of latitude centred on 39° N
    // is 111,132.95 - 559.82 cos 78° + 1.18 cos 156° = 111,015.5 m.
    const [, y1] = projection.forward(-96, 38.5);
    const [, y2] = projection.forward(-96, 39.5);
    expect(y2 - y1).toBeCloseTo(111015.5, -1);
  });

  it("round-trips points across the country", () => {
    for (const [lng, lat] of [
      [-122.4, 37.8],
      [-80.2, 25.8],
      [-68.0, 46.1],
      [-157.8, 21.3],
    ]) {
      const [x, y] = projection.forward(lng, lat);
      const [lng2, lat2] = projection.inverse(x, y);
      expect(lng2).toBeCloseTo(lng, 8);
      expect(lat2).toBeCloseTo(lat, 8);
    }
  });
});

/** Writes a minimal polyline shapefile and its table, to test the reader. */
function polylineShapefile(lines: LngLat[][]): Uint8Array {
  const records = lines.map((points) => 44 + 4 + points.length * 16);
  const length = 100 + records.reduce((sum, bytes) => sum + 8 + bytes, 0);
  const buffer = new ArrayBuffer(length);
  const view = new DataView(buffer);
  view.setInt32(0, 9994, false);
  view.setInt32(24, length / 2, false);
  view.setInt32(28, 1000, true);
  view.setInt32(32, 3, true);
  let at = 100;
  lines.forEach((points, index) => {
    view.setInt32(at, index + 1, false);
    view.setInt32(at + 4, records[index] / 2, false);
    const start = at + 8;
    view.setInt32(start, 3, true);
    view.setInt32(start + 36, 1, true);
    view.setInt32(start + 40, points.length, true);
    view.setInt32(start + 44, 0, true);
    points.forEach(([x, y], i) => {
      view.setFloat64(start + 48 + i * 16, x, true);
      view.setFloat64(start + 56 + i * 16, y, true);
    });
    at = start + records[index];
  });
  return new Uint8Array(buffer);
}

function dbf(fields: { name: string; type: "C" | "N"; length: number }[], rows: string[][]): Uint8Array {
  const headerBytes = 32 + fields.length * 32 + 1;
  const recordBytes = 1 + fields.reduce((sum, field) => sum + field.length, 0);
  const bytes = new Uint8Array(headerBytes + rows.length * recordBytes + 1);
  const view = new DataView(bytes.buffer);
  bytes[0] = 3;
  view.setUint32(4, rows.length, true);
  view.setUint16(8, headerBytes, true);
  view.setUint16(10, recordBytes, true);
  fields.forEach((field, i) => {
    const at = 32 + i * 32;
    bytes.set(new TextEncoder().encode(field.name), at);
    bytes[at + 11] = field.type.charCodeAt(0);
    bytes[at + 16] = field.length;
  });
  bytes[headerBytes - 1] = 0x0d;
  rows.forEach((row, r) => {
    let at = headerBytes + r * recordBytes;
    bytes[at] = 0x20;
    at += 1;
    fields.forEach((field, i) => {
      const text = row[i].padEnd(field.length, " ").slice(0, field.length);
      bytes.set(new TextEncoder().encode(text), at);
      at += field.length;
    });
  });
  return bytes;
}

describe("shapefile reader", () => {
  it("reads polylines in file order", () => {
    const shapes = readShp(
      polylineShapefile([
        [
          [1, 2],
          [3, 4],
        ],
        [
          [5, 6],
          [7, 8],
          [9, 10],
        ],
      ]),
    );
    expect(shapes).toEqual([
      { type: "polyline", parts: [[[1, 2], [3, 4]]] },
      { type: "polyline", parts: [[[5, 6], [7, 8], [9, 10]]] },
    ]);
  });

  it("reads table rows, turning numbers into numbers and blanks or asterisks into null", () => {
    const { fields, records } = readDbf(
      dbf(
        [
          { name: "SIGN1", type: "C", length: 6 },
          { name: "Phase1", type: "C", length: 2 },
          { name: "STRAHNET", type: "N", length: 10 },
        ],
        [
          ["I10", "1", "**********"],
          ["", "0", "3"],
        ],
      ),
    );
    expect(fields.map((field) => field.name)).toEqual(["SIGN1", "Phase1", "STRAHNET"]);
    expect(records).toEqual([
      { SIGN1: "I10", Phase1: "1", STRAHNET: null },
      { SIGN1: null, Phase1: "0", STRAHNET: 3 },
    ]);
  });
});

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
    expect(total).toBeCloseTo(lineMiles([[-100, 40], [-97, 40]]), 0);
  });

  it("follows a preferred branch where the route splits", () => {
    // Two roads span the hole: a short one and a longer one the route officially follows.
    const own = [along(1, "I35", -100, -99), along(2, "I35", -98, -97)];
    const west: Segment = { id: 3, sign: "I35W", interstate: true, state: "TX", coords: [[-99, 40], [-98, 40]] };
    const east: Segment = {
      id: 4,
      sign: "I35E",
      interstate: true,
      state: "TX",
      coords: [[-99, 40], [-98.5, 40.15], [-98, 40]],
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
      { id: 1, sign: "I35", interstate: true, state: "TX", coords: [[-97, 31], [-97, 30]] },
      { id: 2, sign: "I35", interstate: true, state: "TX", coords: [[-97, 32], [-97, 31]] },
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
