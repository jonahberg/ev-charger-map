/**
 * Builds the bundled place search from the U.S. Census Bureau gazetteer.
 *
 *   PATH=/opt/homebrew/bin:$PATH npx tsx scripts/build-places.ts
 *
 * Downloads the national place and ZIP Code Tabulation Area files, keeps a
 * name, state, point and zoom level for each, and writes two compact files the
 * map's search box loads on first use:
 *
 *   public/places.json      cities, towns and census-designated places, largest first
 *   public/places-zip.json  ZIP codes, loaded only once someone types a digit
 *
 * Run it when the Census Bureau publishes a new year, then commit both files.
 * Needs the `unzip` command (macOS and most Linux systems have it).
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { cleanPlaceName, zoomForArea, type PlacesPayload, type ZipPayload } from "../lib/finder/places";

const YEAR = 2026;
const BASE = `https://www2.census.gov/geo/docs/maps-data/data/gazetteer/${YEAR}_Gazetteer`;
const SOURCE = `U.S. Census Bureau, ${YEAR} Gazetteer Files`;

async function download(name: string, dir: string): Promise<string> {
  const response = await fetch(`${BASE}/${name}.zip`);
  if (!response.ok) throw new Error(`${name}: HTTP ${response.status}`);
  const zip = path.join(dir, `${name}.zip`);
  writeFileSync(zip, Buffer.from(await response.arrayBuffer()));
  return execFileSync("unzip", ["-p", zip, `${name}.txt`], { maxBuffer: 64 * 1024 * 1024 }).toString("utf8");
}

/** Rows of a pipe-delimited gazetteer file, keyed by its header. */
function rows(text: string): Record<string, string>[] {
  const [header, ...lines] = text.split(/\r?\n/).filter((line) => line.trim());
  const columns = header.split("|").map((column) => column.trim());
  return lines.map((line) => {
    const cells = line.split("|");
    return Object.fromEntries(columns.map((column, index) => [column, (cells[index] ?? "").trim()]));
  });
}

function hundredths(value: number): number {
  return Math.round(value * 100);
}

function buildPlaces(text: string): PlacesPayload {
  const places = rows(text)
    .map((row) => ({
      name: cleanPlaceName(row.NAME),
      state: row.USPS,
      area: Number(row.ALAND_SQMI),
      lat: Number(row.INTPTLAT),
      lng: Number(row.INTPTLONG),
    }))
    .filter(
      (place) =>
        place.name &&
        !place.name.includes("|") &&
        /^[A-Z]{2}$/.test(place.state) &&
        [place.area, place.lat, place.lng].every(Number.isFinite),
    )
    .sort((a, b) => b.area - a.area || a.name.localeCompare(b.name));
  return {
    source: SOURCE,
    names: places.map((place) => place.name).join("|"),
    states: places.map((place) => place.state).join(""),
    lat: places.map((place) => hundredths(place.lat)),
    lng: places.map((place) => hundredths(place.lng)),
    zoom: places.map((place) => zoomForArea(place.area, place.lat) - 4).join(""),
  };
}

function buildZips(text: string): ZipPayload {
  const zips = rows(text)
    .map((row) => ({
      zip: row.GEOID,
      area: Number(row.ALAND_SQMI),
      lat: Number(row.INTPTLAT),
      lng: Number(row.INTPTLONG),
    }))
    .filter((zip) => /^\d{5}$/.test(zip.zip) && [zip.area, zip.lat, zip.lng].every(Number.isFinite))
    .sort((a, b) => a.zip.localeCompare(b.zip));
  const payload: ZipPayload = { source: SOURCE, zip: [], lat: [], lng: [], zoom: "" };
  let previous = { zip: 0, lat: 0, lng: 0 };
  for (const zip of zips) {
    const current = { zip: Number(zip.zip), lat: hundredths(zip.lat), lng: hundredths(zip.lng) };
    payload.zip.push(current.zip - previous.zip);
    payload.lat.push(current.lat - previous.lat);
    payload.lng.push(current.lng - previous.lng);
    payload.zoom += String(zoomForArea(zip.area, zip.lat) - 4);
    previous = current;
  }
  return payload;
}

async function main() {
  const dir = mkdtempSync(path.join(tmpdir(), "gazetteer-"));
  try {
    const places = buildPlaces(await download(`${YEAR}_Gaz_place_national`, dir));
    const zips = buildZips(await download(`${YEAR}_Gaz_zcta_national`, dir));
    mkdirSync("public", { recursive: true });
    writeFileSync("public/places.json", JSON.stringify(places));
    writeFileSync("public/places-zip.json", JSON.stringify(zips));
    console.log(`places.json: ${places.lat.length} places; places-zip.json: ${zips.zip.length} ZIP codes`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

void main();
