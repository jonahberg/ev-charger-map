import { networkName, STATUS_LABEL, VEHICLE_CLASS_LABEL } from "@/lib/data/labels";
import type { FinderSite } from "./types";

/** Columns of a download, the same for CSV and GeoJSON. Blank means the federal record does not say. */
const COLUMNS = [
  "afdc_id",
  "name",
  "city",
  "state",
  "latitude",
  "longitude",
  "vehicle_class",
  "status",
  "max_power_kw",
  "dc_fast_ports",
  "connectors",
  "network",
  "afdc_url",
] as const;

type Row = Record<(typeof COLUMNS)[number], string | number | null>;

function row(site: FinderSite): Row {
  return {
    afdc_id: site.id,
    name: site.name,
    city: site.city || null,
    state: site.state,
    latitude: site.lat,
    longitude: site.lng,
    vehicle_class: VEHICLE_CLASS_LABEL[site.vehicleClass ?? "none"],
    status: STATUS_LABEL[site.status],
    max_power_kw: site.maxKw || null,
    dc_fast_ports: site.ports,
    connectors: site.connectors.join("; ") || null,
    network: site.network ? networkName(site.network) : null,
    afdc_url: `https://afdc.energy.gov/stations#/station/${site.id}`,
  };
}

/** Columns written as plain numbers. Every other column is text from the federal record. */
const NUMERIC_COLUMNS: ReadonlySet<(typeof COLUMNS)[number]> = new Set([
  "afdc_id",
  "latitude",
  "longitude",
  "max_power_kw",
  "dc_fast_ports",
]);

/** Characters that make a spreadsheet read a cell as a formula. */
const FORMULA_START = /^[=+\-@\t\r]/;

/**
 * One CSV field. Text that a spreadsheet would run as a formula gets a leading
 * single quote, since operators fill in these records; then any field holding a
 * comma, quote or line break is quoted (RFC 4180). Numbers stay numbers, so a
 * negative longitude still reads as one.
 */
export function csvField(value: string | number | null, numeric: boolean): string {
  if (value === null) return "";
  if (numeric && typeof value === "number") return Number.isFinite(value) ? String(value) : "";
  let text = String(value);
  if (FORMULA_START.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(sites: readonly FinderSite[]): string {
  const lines = [COLUMNS.join(",")];
  for (const site of sites) {
    const values = row(site);
    lines.push(COLUMNS.map((column) => csvField(values[column], NUMERIC_COLUMNS.has(column))).join(","));
  }
  return `${lines.join("\r\n")}\r\n`;
}

export function toGeoJson(sites: readonly FinderSite[]): GeoJSON.FeatureCollection<GeoJSON.Point, Row> {
  return {
    type: "FeatureCollection",
    features: sites.map((site) => ({
      type: "Feature",
      id: site.id,
      geometry: { type: "Point", coordinates: [site.lng, site.lat] },
      properties: row(site),
    })),
  };
}

/** "chargefleet-sites-2026-11-27.csv" */
export function exportFileName(date: string, extension: "csv" | "geojson"): string {
  return `chargefleet-sites-${date}.${extension}`;
}
