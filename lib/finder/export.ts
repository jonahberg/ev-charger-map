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

/** Quotes a CSV field when it holds a comma, quote or line break (RFC 4180). */
function csvField(value: string | number | null): string {
  if (value === null) return "";
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(sites: readonly FinderSite[]): string {
  const lines = [COLUMNS.join(",")];
  for (const site of sites) {
    const values = row(site);
    lines.push(COLUMNS.map((column) => csvField(values[column])).join(","));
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
