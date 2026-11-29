/**
 * Builds public/places.json, the bundled census places, from the U.S. Census
 * Bureau gazetteer.
 *
 *   PATH=/opt/homebrew/bin:$PATH npx tsx scripts/build-places.ts
 *
 * Downloads the national place file and keeps a name, state, point and zoom
 * level for each city, town and census-designated place, largest first. The
 * hub build reads it for city centers (scripts/build-hubs.ts).
 *
 * Run it when the Census Bureau publishes a new year, then commit the file.
 * Needs the `unzip` command (macOS and most Linux systems have it).
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { cleanPlaceName, zoomForArea, type PlacesPayload } from "../lib/finder/places";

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

async function main() {
  const dir = mkdtempSync(path.join(tmpdir(), "gazetteer-"));
  try {
    const places = buildPlaces(await download(`${YEAR}_Gaz_place_national`, dir));
    mkdirSync("public", { recursive: true });
    writeFileSync("public/places.json", JSON.stringify(places));
    console.log(`places.json: ${places.lat.length} places`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

void main();
