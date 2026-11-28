/**
 * A small reader for ESRI shapefiles (.shp geometry and .dbf attributes), enough
 * for the federal corridor files: points, polylines and polygons, with or without
 * Z and M values. Used only by scripts/build-corridors.ts, never by pages.
 */

export type ShapeGeometry =
  | { type: "null" }
  | { type: "point"; point: [number, number] }
  | { type: "polyline"; parts: [number, number][][] }
  | { type: "polygon"; rings: [number, number][][] };

const POINT_TYPES = new Set([1, 11, 21]);
const POLYLINE_TYPES = new Set([3, 13, 23]);
const POLYGON_TYPES = new Set([5, 15, 25]);

/** Reads every record of a .shp file, in file order. */
export function readShp(buffer: Uint8Array): ShapeGeometry[] {
  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  if (view.getInt32(0, false) !== 9994) throw new Error("Not a shapefile (bad file code)");
  const fileBytes = view.getInt32(24, false) * 2;
  const end = Math.min(fileBytes, buffer.byteLength);
  const shapes: ShapeGeometry[] = [];
  let offset = 100;
  while (offset + 8 <= end) {
    const contentBytes = view.getInt32(offset + 4, false) * 2;
    const start = offset + 8;
    shapes.push(readRecord(view, start));
    offset = start + contentBytes;
  }
  return shapes;
}

function readRecord(view: DataView, start: number): ShapeGeometry {
  const type = view.getInt32(start, true);
  if (type === 0) return { type: "null" };
  if (POINT_TYPES.has(type)) {
    return { type: "point", point: [view.getFloat64(start + 4, true), view.getFloat64(start + 12, true)] };
  }
  if (POLYLINE_TYPES.has(type) || POLYGON_TYPES.has(type)) {
    const numParts = view.getInt32(start + 36, true);
    const numPoints = view.getInt32(start + 40, true);
    const partsAt = start + 44;
    const pointsAt = partsAt + numParts * 4;
    const starts: number[] = [];
    for (let i = 0; i < numParts; i += 1) starts.push(view.getInt32(partsAt + i * 4, true));
    const parts: [number, number][][] = [];
    for (let p = 0; p < numParts; p += 1) {
      const from = starts[p];
      const to = p + 1 < numParts ? starts[p + 1] : numPoints;
      const part: [number, number][] = [];
      for (let i = from; i < to; i += 1) {
        const at = pointsAt + i * 16;
        part.push([view.getFloat64(at, true), view.getFloat64(at + 8, true)]);
      }
      parts.push(part);
    }
    return POLYGON_TYPES.has(type) ? { type: "polygon", rings: parts } : { type: "polyline", parts };
  }
  throw new Error(`Unsupported shape type ${type}`);
}

export interface DbfField {
  name: string;
  type: string;
  length: number;
}

export type DbfRecord = Record<string, string | number | null>;

/** Reads a .dbf attribute table. Numeric fields become numbers; blanks and asterisks become null. */
export function readDbf(
  buffer: Uint8Array,
  encoding = "utf-8",
): { fields: DbfField[]; records: DbfRecord[] } {
  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  const count = view.getUint32(4, true);
  const headerBytes = view.getUint16(8, true);
  const recordBytes = view.getUint16(10, true);
  const fields: DbfField[] = [];
  for (let at = 32; at < headerBytes - 1 && buffer[at] !== 0x0d; at += 32) {
    const nameBytes = buffer.subarray(at, at + 11);
    const zero = nameBytes.indexOf(0);
    fields.push({
      name: new TextDecoder("ascii").decode(zero >= 0 ? nameBytes.subarray(0, zero) : nameBytes),
      type: String.fromCharCode(buffer[at + 11]),
      length: buffer[at + 16],
    });
  }
  const decoder = new TextDecoder(encoding);
  const records: DbfRecord[] = [];
  // Deleted rows are kept, so row i always describes shape i in the .shp file.
  for (let r = 0; r < count; r += 1) {
    let at = headerBytes + r * recordBytes + 1;
    const record: DbfRecord = {};
    for (const field of fields) {
      const raw = decoder.decode(buffer.subarray(at, at + field.length)).trim();
      at += field.length;
      if (field.type === "N" || field.type === "F") {
        record[field.name] = raw === "" || /^\*+$/.test(raw) ? null : Number(raw);
      } else {
        record[field.name] = raw === "" ? null : raw;
      }
    }
    records.push(record);
  }
  return { fields, records };
}
