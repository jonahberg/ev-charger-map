/**
 * One-time build of the freight corridor files in data/corridors/.
 *
 *   PATH=/opt/homebrew/bin:$PATH npx tsx scripts/build-corridors.ts [--cache <dir>] [--refresh]
 *
 * Downloads go to a cache directory outside the repo (default: the OS temp
 * directory) and are read as data only. Pages never run this; they read the
 * committed JSON. See data/corridors/SOURCES.md for what each file holds.
 *
 * Needs `unzip` on the PATH (macOS and most Linux images have it).
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { assembleRoute, signLabel, type Piece, type Segment } from "../lib/corridors/build/assemble";
import { equidistantConic } from "../lib/corridors/build/conic";
import { readDbf, readShp } from "../lib/corridors/build/shapefile";
import {
  haversineMiles,
  insideRings,
  lineMiles,
  ringArea,
  simplifyIndices,
  type LngLat,
} from "../lib/corridors/geo";
import { locateOnRoute } from "../lib/corridors/place";
import type {
  CorridorsFile,
  HubArea,
  HubsFile,
  InterstatesFile,
  Phase,
  PhaseInfo,
  PortsFile,
  RouteData,
  Stretch,
} from "../lib/corridors/types";
import { STATE_NAMES } from "../lib/data/labels";

// ---------------------------------------------------------------------------
// Settings

const NHFN_LAYER =
  "https://services.arcgis.com/xOi1kZaI0eWDREZv/arcgis/rest/services/NTAD_National_Highway_Freight_Network/FeatureServer/0";
const ZEF_ZIP = "https://driveelectric.gov/files/zef-gis-files.zip";
const FHWA_TABLE =
  "https://www.fhwa.dot.gov/planning/national_highway_system/interstate_highway_system/routefinder/table01.cfm";
const CENSUS_POPULATION =
  "https://www2.census.gov/programs-surveys/popest/datasets/2020-2024/cities/totals/sub-est2024.csv";
const CENSUS_PLACES =
  "https://www2.census.gov/geo/docs/maps-data/data/gazetteer/2024_Gazetteer/2024_Gaz_place_national.zip";

/** Generalisation the freight network service applies before sending geometry (degrees). */
const SOURCE_OFFSET = 0.0002;
/** Douglas-Peucker tolerance for committed lines, in degrees (about 0.14 mi): far below the 5-mile test. */
const TOLERANCE = 0.002;
/** Coordinate decimals in committed files (4 = about 11 m). */
const DECIMALS = 4;

/** Table 1 of the strategy (verified against the PDF, March 2024 edition). */
const STRATEGY: Omit<PhaseInfo, "miles" | "newMiles">[] = [
  { phase: 1, years: "2024–2027", outcome: "Establish hubs", strategyMiles: 12000, strategyShare: 23 },
  { phase: 2, years: "2027–2030", outcome: "Connect hubs", strategyMiles: 19000, strategyShare: 36 },
  { phase: 3, years: "2030–2035", outcome: "Expand corridors", strategyMiles: 37000, strategyShare: 72 },
  { phase: 4, years: "2035–2040", outcome: "Complete network", strategyMiles: 49000, strategyShare: 94 },
];

interface RouteConfig {
  id: string;
  sign: string;
  /** Limits the route to these states, for numbers used by two interstates. */
  states?: string[];
  qualifier?: string;
  /** Signs to bridge along first, where the route splits (FHWA counts I-35 along I-35E). */
  prefer?: string[];
}

const ROUTES: RouteConfig[] = [
  { id: "i-5", sign: "I5" },
  { id: "i-10", sign: "I10" },
  { id: "i-15", sign: "I15" },
  { id: "i-20", sign: "I20" },
  { id: "i-25", sign: "I25" },
  { id: "i-30", sign: "I30" },
  { id: "i-35", sign: "I35", prefer: ["I35E"] },
  { id: "i-40", sign: "I40" },
  { id: "i-44", sign: "I44" },
  { id: "i-45", sign: "I45" },
  { id: "i-55", sign: "I55" },
  { id: "i-65", sign: "I65" },
  { id: "i-70", sign: "I70" },
  { id: "i-75", sign: "I75" },
  { id: "i-76-west", sign: "I76", states: ["CO", "NE"], qualifier: "Colorado and Nebraska" },
  { id: "i-76-east", sign: "I76", states: ["OH", "PA", "NJ"], qualifier: "Ohio to New Jersey" },
  { id: "i-77", sign: "I77" },
  { id: "i-80", sign: "I80" },
  { id: "i-81", sign: "I81" },
  { id: "i-84-west", sign: "I84", states: ["OR", "ID", "UT"], qualifier: "Oregon to Utah" },
  { id: "i-84-east", sign: "I84", states: ["PA", "NY", "CT", "MA"], qualifier: "Pennsylvania to Massachusetts" },
  { id: "i-85", sign: "I85" },
  { id: "i-90", sign: "I90" },
  { id: "i-94", sign: "I94" },
  { id: "i-95", sign: "I95" },
];

// ---------------------------------------------------------------------------
// Downloads

const args = process.argv.slice(2);
const cacheDir = path.resolve(
  args.includes("--cache") ? args[args.indexOf("--cache") + 1] : path.join(os.tmpdir(), "chargefleet-corridors"),
);
const refresh = args.includes("--refresh");
const outDir = path.join(process.cwd(), "data", "corridors");
mkdirSync(cacheDir, { recursive: true });
mkdirSync(outDir, { recursive: true });

const log = (...parts: unknown[]) => console.log(...parts);

async function download(
  url: string,
  file: string,
  validate: (body: Buffer) => string | null = () => null,
  attempts = 5,
): Promise<Buffer> {
  const target = path.join(cacheDir, file);
  if (!refresh && existsSync(target)) {
    const cached = readFileSync(target);
    if (!validate(cached)) return cached;
  }
  let lastError = "";
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const response = await fetch(url, { headers: { "user-agent": "chargefleet-corridor-build" } });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const body = Buffer.from(await response.arrayBuffer());
      const problem = validate(body);
      if (problem) throw new Error(problem);
      mkdirSync(path.dirname(target), { recursive: true });
      writeFileSync(target, body);
      return body;
    } catch (error) {
      lastError = (error as Error).message;
      log(`  retry ${attempt} for ${file}: ${lastError}`);
      await new Promise((resolve) => setTimeout(resolve, 3000 * attempt));
    }
  }
  throw new Error(`Could not download ${url}: ${lastError}`);
}

function unzip(zip: string, dir: string) {
  mkdirSync(dir, { recursive: true });
  execFileSync("unzip", ["-o", "-q", zip, "-d", dir]);
}

function findFiles(dir: string, pattern: RegExp): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) found.push(...findFiles(full, pattern));
    else if (pattern.test(entry.name)) found.push(full);
  }
  return found;
}

interface NhfnProperties {
  OBJECTID: number;
  VERSION: string;
  STATE_CODE: number;
  ROUTEID: string;
  SIGN1: string | null;
  SIGNT1: string | null;
  SIGNN1: string | null;
  ST_NAME: string;
  BEGMP: number;
  ENDMP: number;
  LENGTH: number;
  NHFN_CODE: number;
}
interface NhfnFeature {
  geometry: { type: "LineString" | "MultiLineString"; coordinates: LngLat[] | LngLat[][] } | null;
  properties: NhfnProperties;
}

async function loadNhfn() {
  const meta = JSON.parse((await download(`${NHFN_LAYER}?f=json`, "nhfn/meta.json")).toString("utf8"));
  const countBody = await download(`${NHFN_LAYER}/query?where=1%3D1&returnCountOnly=true&f=json`, "nhfn/count.json");
  const count: number = JSON.parse(countBody.toString("utf8")).count;
  const pageSize = 2000;
  const features: NhfnFeature[] = [];
  for (let offset = 0; offset < count; offset += pageSize) {
    const expected = Math.min(pageSize, count - offset);
    const query = new URLSearchParams({
      where: "1=1",
      outFields: "*",
      orderByFields: "OBJECTID",
      resultOffset: String(offset),
      resultRecordCount: String(pageSize),
      maxAllowableOffset: String(SOURCE_OFFSET),
      geometryPrecision: "5",
      outSR: "4326",
      f: "geojson",
    });
    const body = await download(`${NHFN_LAYER}/query?${query}`, `nhfn/page-${offset}.geojson`, (buffer) => {
      try {
        const page = JSON.parse(buffer.toString("utf8"));
        if (!Array.isArray(page.features)) return "no features array";
        if (page.features.length !== expected) return `expected ${expected} features, got ${page.features.length}`;
        return null;
      } catch {
        return "not JSON";
      }
    });
    features.push(...JSON.parse(body.toString("utf8")).features);
  }
  const ids = new Set(features.map((feature) => feature.properties.OBJECTID));
  if (ids.size !== count || features.length !== count) {
    throw new Error(`Freight network: ${features.length} features, ${ids.size} unique ids, expected ${count}`);
  }
  const versions = [...new Set(features.map((feature) => feature.properties.VERSION))];
  const edited = new Date(meta.editingInfo?.dataLastEditDate ?? 0).toISOString().slice(0, 10);
  log(`Freight network: ${count} segments, VERSION ${versions.join(", ")}, data last edited ${edited}`);
  return { features, versions, edited };
}

// ---------------------------------------------------------------------------
// Helpers

const STATE_CODES = new Map(Object.entries(STATE_NAMES).map(([code, name]) => [name, code]));
const stateCode = (name: string) => {
  const code = STATE_CODES.get(name);
  if (!code) throw new Error(`Unknown state name ${name}`);
  return code;
};
/** State FIPS codes. The freight network's ST_NAME has typos ("Hwaii"), so states are read from STATE_CODE. */
const FIPS: Record<number, string> = {
  1: "AL", 2: "AK", 4: "AZ", 5: "AR", 6: "CA", 8: "CO", 9: "CT", 10: "DE", 11: "DC", 12: "FL", 13: "GA",
  15: "HI", 16: "ID", 17: "IL", 18: "IN", 19: "IA", 20: "KS", 21: "KY", 22: "LA", 23: "ME", 24: "MD",
  25: "MA", 26: "MI", 27: "MN", 28: "MS", 29: "MO", 30: "MT", 31: "NE", 32: "NV", 33: "NH", 34: "NJ",
  35: "NM", 36: "NY", 37: "NC", 38: "ND", 39: "OH", 40: "OK", 41: "OR", 42: "PA", 44: "RI", 45: "SC",
  46: "SD", 47: "TN", 48: "TX", 49: "UT", 50: "VT", 51: "VA", 53: "WA", 54: "WV", 55: "WI", 56: "WY",
  72: "PR",
};
function editDistance(a: string, b: string): number {
  const row = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i += 1) {
    let previous = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const current = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, previous + (a[i - 1] === b[j - 1] ? 0 : 1));
      previous = current;
    }
  }
  return row[b.length];
}
const misspelt = new Map<string, string>();
/** A segment's state: from STATE_CODE, else ST_NAME, else the state name one or two letters away. */
function segmentState(fips: number, name: string): string {
  const code = FIPS[fips] ?? STATE_CODES.get(name);
  if (code) return code;
  const close = [...STATE_CODES].find(([full]) => editDistance(full, name) <= 2);
  if (!close) throw new Error(`Unknown state ${fips} ${name}`);
  misspelt.set(name, close[1]);
  return close[1];
}
const round = (value: number, decimals: number) => Math.round(value * 10 ** decimals) / 10 ** decimals;
const roundPoint = (p: LngLat): [number, number] => [round(p[0], DECIMALS), round(p[1], DECIMALS)];

interface Place {
  name: string;
  state: string;
  population: number;
  point: LngLat;
  radiusMiles: number;
}

/** Census place names without their legal suffix: "Los Angeles city" -> "Los Angeles". */
export function cleanPlaceName(raw: string): string {
  let name = raw.replace(/\s*\(balance\)$/, "").replace(/^(Town|City|Village) of /, "");
  name = name.replace(
    /\s+(city and borough|consolidated government|metropolitan government|metro government|unified government|urban county|municipality|borough|village|town|city|CDP)$/i,
    "",
  );
  // Massachusetts towns incorporated as cities: "Southbridge Town city".
  name = name.replace(/\s+Town$/, "");
  name = name.replace(/^(Nashville)-Davidson$/, "$1");
  name = name.replace(/^(Louisville)\/Jefferson County$/, "$1");
  name = name.replace(/^(Lexington)-Fayette$/, "$1");
  name = name.replace(/^(Athens)-Clarke County$/, "$1");
  name = name.replace(/^(Augusta)-Richmond County$/, "$1");
  name = name.replace(/^(Macon)-Bibb County$/, "$1");
  name = name.replace(/^(Columbus)$/, "$1");
  return name.trim();
}

/**
 * Every Census place (cities, towns and unincorporated CDPs) with its internal
 * point. Population (2024 estimate) is known for incorporated places only; CDPs get 0.
 */
async function loadPlaces(): Promise<Place[]> {
  const population = (await download(CENSUS_POPULATION, "census/sub-est2024.csv")).toString("latin1");
  await download(CENSUS_PLACES, "census/gazetteer-places.zip");
  const dir = path.join(cacheDir, "census", "gazetteer");
  if (!existsSync(dir)) unzip(path.join(cacheDir, "census", "gazetteer-places.zip"), dir);
  const rows = population.split(/\r?\n/);
  const head = rows[0].split(",");
  const people = new Map<string, number>();
  for (const row of rows.slice(1)) {
    const cells = row.split(",");
    if (cells[head.indexOf("SUMLEV")] !== "162") continue;
    people.set(cells[head.indexOf("STATE")] + cells[head.indexOf("PLACE")], Number(cells[head.indexOf("POPESTIMATE2024")]));
  }
  const [gazetteerFile] = findFiles(dir, /\.txt$/);
  const lines = readFileSync(gazetteerFile, "utf8").split(/\r?\n/);
  const header = lines[0].split("\t").map((cell) => cell.trim());
  const col = (name: string) => header.indexOf(name);
  const places: Place[] = [];
  for (const line of lines.slice(1)) {
    const cells = line.split("\t").map((cell) => cell.trim());
    if (cells.length < header.length) continue;
    const state = cells[col("USPS")];
    if (!STATE_NAMES[state]) continue;
    places.push({
      name: cleanPlaceName(cells[col("NAME")]),
      state,
      population: people.get(cells[col("GEOID")]) ?? 0,
      point: [Number(cells[col("INTPTLONG")]), Number(cells[col("INTPTLAT")])],
      radiusMiles: Math.sqrt(Number(cells[col("ALAND_SQMI")]) / Math.PI),
    });
  }
  log(`Census places: ${places.length}, ${places.filter((place) => place.population > 0).length} with a population estimate`);
  return places;
}

interface FhwaRoute {
  route: string;
  /** Per state: miles under this route's own number, and miles it shares with other routes. */
  states: { state: string; miles: number; sharedMiles: number; sharedWith: string[] }[];
  total: number;
}

/**
 * Parses Table 1 of FHWA's Interstate route log. Its "Total Miles" counts each
 * mile of road once, under one number; the "Overlap Miles & Route" column lists
 * the miles a route runs on another route's road ("87.22 Mi on I-76").
 */
function parseFhwa(html: string): { asOf: string | null; routes: FhwaRoute[] } {
  const asOf = html.match(/Main Routes[^<]*as of ([A-Za-z]+ \d{4})/)?.[1] ?? null;
  const strip = (s: string) => s.replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").trim();
  const routes: FhwaRoute[] = [];
  let current: FhwaRoute | null = null;
  for (const [, row] of html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const header = row.match(/<th[^>]*rowspan[^>]*>([\s\S]*?)<\/th>/i);
    if (header) {
      current = { route: strip(header[1]), states: [], total: NaN };
      routes.push(current);
    }
    if (!current) continue;
    const cells = [...row.matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/gi)].map((match) => strip(match[1]));
    const offset = header ? 1 : 0;
    const label = cells[offset];
    const miles = Number(cells[offset + 1]?.replace(/,/g, ""));
    if (/^TOTAL$/i.test(label ?? "")) current.total = miles;
    else if (label && STATE_CODES.has(label)) {
      const overlap = cells[offset + 5] ?? "";
      const shared = [...overlap.matchAll(/([\d.]+)\s*Mi/gi)].reduce((sum, match) => sum + Number(match[1]), 0);
      const sharedWith = [...overlap.matchAll(/on I-(\d+[A-Z]?)/g)].map((match) => `I${match[1]}`);
      current.states.push({ state: stateCode(label), miles, sharedMiles: shared, sharedWith });
    }
  }
  return { asOf, routes: routes.filter((route) => Number.isFinite(route.total)) };
}

async function loadFhwa() {
  const isTable = (body: Buffer) => (/Table 1/.test(body.toString("utf8")) ? null : "not the route log table");
  let source = FHWA_TABLE;
  let body: Buffer;
  try {
    body = await download(FHWA_TABLE, "fhwa/table01.html", isTable, 2);
  } catch {
    // The live page has been returning a server error; fall back to the Internet Archive's copy.
    source = `https://web.archive.org/web/2026id_/${FHWA_TABLE}`;
    body = await download(source, "fhwa/table01-archive.html", isTable);
  }
  const parsed = parseFhwa(body.toString("utf8"));
  log(`FHWA route log: ${parsed.routes.length} routes, as of ${parsed.asOf} (${source})`);
  return { ...parsed, source };
}

// ---------------------------------------------------------------------------
// Interstates

function toSegments(features: NhfnFeature[]): (Segment & { length: number; nhfn: NhfnProperties })[] {
  const segments: (Segment & { length: number; nhfn: NhfnProperties })[] = [];
  for (const feature of features) {
    if (!feature.geometry) continue;
    const parts =
      feature.geometry.type === "LineString"
        ? [feature.geometry.coordinates as LngLat[]]
        : (feature.geometry.coordinates as LngLat[][]);
    parts.forEach((coords, part) => {
      if (coords.length < 2) return;
      segments.push({
        id: feature.properties.OBJECTID * 10 + part,
        sign: feature.properties.SIGN1 ?? "",
        interstate: feature.properties.SIGNT1 === "I",
        state: segmentState(feature.properties.STATE_CODE, feature.properties.ST_NAME),
        coords,
        length: part === 0 ? feature.properties.LENGTH : 0,
        nhfn: feature.properties,
      });
    });
  }
  return segments;
}

/**
 * The place a route end is best described by: the nearest place by distance to
 * its edge (its internal point less its radius). A point inside several takes
 * the smallest, so I-10 ends in Santa Monica, not Los Angeles; a point inside
 * one takes it, so I-44 ends in St. Louis, not the village across the river.
 */
function placeForEnd(point: LngLat, places: Place[]): Place | null {
  const scored = places
    .map((place) => {
      const miles = haversineMiles(point, place.point);
      return { place, edge: Math.max(0, miles - place.radiusMiles) };
    })
    .filter((entry) => entry.edge <= 40);
  if (!scored.length) return null;
  // Inside one or more places: the most specific (smallest). Otherwise the nearest edge.
  const inside = scored.filter((entry) => entry.edge === 0);
  if (inside.length) return inside.sort((a, b) => a.place.radiusMiles - b.place.radiusMiles)[0].place;
  return scored.sort((a, b) => a.edge - b.edge || b.place.population - a.place.population)[0].place;
}

function buildRoute(
  config: RouteConfig,
  segments: ReturnType<typeof toSegments>,
  places: Place[],
  fhwa: FhwaRoute[],
): { route: RouteData; report: string[] } {
  const own = segments.filter(
    (segment) => segment.sign === config.sign && (!config.states || config.states.includes(segment.state)),
  );
  const number = Number(config.sign.replace(/\D/g, ""));
  const direction = number % 2 === 0 ? "west-east" : "south-north";
  // FHWA's route log says which routes' roads this one runs on; bridge along those first.
  const name = signLabel(config.sign);
  const ownStates = new Set(own.map((segment) => segment.state));
  const group = fhwa.find((entry) => entry.route === name && entry.states.some((row) => ownStates.has(row.state)));
  const rows = group?.states.filter((row) => !config.states || config.states.includes(row.state)) ?? [];
  const prefer = [...new Set([...(config.prefer ?? []), ...rows.flatMap((row) => row.sharedWith)])];
  const assembled = assembleRoute(own, segments, {
    direction,
    prefer,
    trace: process.env.TRACE === config.id ? log : undefined,
  });

  // Flatten the pieces into one line with a mile value per vertex.
  const coords: LngLat[] = [];
  const states: string[] = [];
  const pieceOf: number[] = [];
  const boundaries = new Set<number>();
  assembled.pieces.forEach((piece: Piece, pieceIndex) => {
    piece.coords.forEach((point, index) => {
      const last = coords[coords.length - 1];
      if (last && last[0] === point[0] && last[1] === point[1]) return;
      coords.push(point);
      states.push(piece.states[index]);
      pieceOf.push(pieceIndex);
    });
    boundaries.add(coords.length - 1);
  });
  const miles = [0];
  for (let i = 1; i < coords.length; i += 1) miles.push(miles[i - 1] + haversineMiles(coords[i - 1], coords[i]));
  const total = miles[miles.length - 1];

  // Stretches that are not the route's own road, by mile.
  const stretches: Stretch[] = [];
  assembled.pieces.forEach((piece, pieceIndex) => {
    if (piece.kind === "route") return;
    const indices = pieceOf.flatMap((p, i) => (p === pieceIndex ? [i] : []));
    const fromIndex = Math.max(0, indices[0] - 1);
    const toIndex = indices[indices.length - 1];
    stretches.push({
      kind: piece.kind,
      via: piece.via,
      from: round(miles[fromIndex], 2),
      to: round(miles[toIndex], 2),
    });
    boundaries.add(fromIndex);
    boundaries.add(toIndex);
  });

  // State runs, and a check that the chain enters each state once.
  const runs: RouteData["states"] = [];
  states.forEach((state, i) => {
    const run = runs[runs.length - 1];
    if (run && run.state === state) run.to = miles[i];
    else {
      if (run) {
        run.to = miles[i];
        boundaries.add(i - 1);
        boundaries.add(i);
      }
      runs.push({ state, from: i === 0 ? 0 : miles[i], to: miles[i] });
    }
  });
  runs.forEach((run, i) => {
    if (i > 0) run.from = runs[i - 1].to;
  });
  const report: string[] = [];
  const seen = new Set<string>();
  for (const run of runs) {
    if (seen.has(run.state)) report.push(`  WARNING: ${run.state} appears twice in the state sequence`);
    seen.add(run.state);
  }

  // Simplify, keeping every piece boundary and state change.
  const kept = simplifyIndices(coords, TOLERANCE, boundaries);
  const line: [number, number, number][] = kept.map((i) => [...roundPoint(coords[i]), round(miles[i], 2)]);

  // Places of 50,000 or more within their own radius (3 to 12 miles) of the centreline.
  const shape = { line, stretches };
  const cities: RouteData["cities"] = [];
  for (const place of places) {
    if (place.population < 50000) continue;
    const reach = Math.min(12, Math.max(3, place.radiusMiles));
    const hit = locateOnRoute(shape, place.point, reach);
    if (hit) {
      cities.push({
        name: place.name,
        state: place.state,
        mile: round(hit.mile, 1),
        population: place.population,
        off: round(hit.offMiles, 1),
      });
    }
  }
  cities.sort((a, b) => a.mile - b.mile);

  const ends = [coords[0], coords[coords.length - 1]].map((point) => {
    const place = placeForEnd(point, places);
    if (!place) throw new Error(`No place near the end of ${config.id}`);
    return { name: place.name, state: place.state };
  });

  const lengthFieldMiles = own.reduce((sum, segment) => sum + segment.length, 0);
  const ownMiles = assembled.pieces
    .filter((piece) => piece.kind === "route")
    .reduce((sum, piece) => sum + lineMiles(piece.coords), 0);
  const published = group
    ? {
        miles: round(rows.reduce((sum, row) => sum + row.miles, 0), 2),
        sharedMiles: round(rows.reduce((sum, row) => sum + row.sharedMiles, 0), 2),
      }
    : null;
  const pct = (value: number, base: number) => `${(((value - base) / base) * 100).toFixed(1)}%`;

  report.unshift(
    `${config.id.padEnd(10)} assembled ${total.toFixed(1).padStart(7)} vs FHWA own+shared ${
      published ? (published.miles + published.sharedMiles).toFixed(1).padStart(7) : "   none"
    } (${published ? pct(total, published.miles + published.sharedMiles) : "-"});  own ${ownMiles
      .toFixed(1)
      .padStart(7)} vs LENGTH ${lengthFieldMiles.toFixed(1).padStart(7)} vs FHWA own ${
      published ? published.miles.toFixed(1).padStart(7) : "   none"
    };  pieces ${assembled.components}, off-chain ${assembled.offChainMiles.toFixed(1)}, vertices ${line.length}`,
    `  ${ends[0].name}, ${ends[0].state} to ${ends[1].name}, ${ends[1].state}; states ${runs.map((run) => run.state).join(" ")}`,
    ...assembled.holes
      .filter((hole) => hole.kind !== "seam" || hole.straightMiles > 0.1)
      .map(
        (hole) =>
          `  hole at ${hole.at.map((v) => v.toFixed(3)).join(",")}: ${hole.straightMiles.toFixed(2)} mi straight, ${
            hole.kind === "via" ? `via ${hole.via}` : hole.kind
          } ${hole.miles.toFixed(2)} mi`,
      ),
  );

  return {
    route: {
      id: config.id,
      sign: config.sign,
      name,
      qualifier: config.qualifier ?? null,
      direction,
      from: ends[0],
      to: ends[1],
      miles: round(total, 1),
      lengthFieldMiles: round(lengthFieldMiles, 1),
      ownMiles: round(ownMiles, 1),
      offChainMiles: round(assembled.offChainMiles, 1),
      published,
      line,
      states: runs.map((run) => ({ state: run.state, from: round(run.from, 2), to: round(run.to, 2) })),
      stretches,
      cities,
    },
    report,
  };
}

// ---------------------------------------------------------------------------
// Zero-emission freight corridors

interface ZefSegment {
  coords: LngLat[];
  flags: [boolean, boolean, boolean, boolean];
  first: Phase;
  miles: number;
  key: string;
}

function loadZefCorridors(dir: string): ZefSegment[] {
  const [shpFile] = findFiles(dir, /Phase4_Corridors\.shp$/);
  const dbfFile = shpFile.replace(/\.shp$/, ".dbf");
  const prj = readFileSync(shpFile.replace(/\.shp$/, ".prj"), "utf8");
  if (!/USA_Contiguous_Equidistant_Conic/.test(prj) || !/Standard_Parallel_1",33/.test(prj)) {
    throw new Error("Phase 4 corridors are not in the expected projection");
  }
  const shapes = readShp(readFileSync(shpFile));
  const { records } = readDbf(readFileSync(dbfFile));
  if (shapes.length !== records.length) throw new Error("Phase 4 .shp and .dbf disagree");
  const projection = equidistantConic();
  const segments: ZefSegment[] = [];
  shapes.forEach((shape, i) => {
    if (shape.type !== "polyline") return;
    const record = records[i];
    const flags = [1, 2, 3, 4].map((p) => String(record[`Phase${p}`]) === "1") as ZefSegment["flags"];
    const firstIndex = flags.indexOf(true);
    if (firstIndex < 0) return;
    for (const part of shape.parts) {
      const coords = part.map(([x, y]) => projection.inverse(x, y));
      if (coords.length < 2) continue;
      segments.push({
        coords,
        flags,
        first: (firstIndex + 1) as Phase,
        miles: lineMiles(coords),
        key: `${record.ROUTEID}|${record.ST_NAME}`,
      });
    }
  });
  return segments;
}

/** Joins segments that meet end to end into longer lines (only through nodes where exactly two meet). */
function mergeLines(lines: LngLat[][]): LngLat[][] {
  const key = (p: LngLat) => `${p[0].toFixed(5)},${p[1].toFixed(5)}`;
  const byNode = new Map<string, number[]>();
  lines.forEach((line, i) => {
    for (const end of [line[0], line[line.length - 1]]) {
      const k = key(end);
      const list = byNode.get(k);
      if (list) list.push(i);
      else byNode.set(k, [i]);
    }
  });
  const used = new Uint8Array(lines.length);
  const merged: LngLat[][] = [];
  const extend = (chain: LngLat[]) => {
    for (;;) {
      const tail = chain[chain.length - 1];
      const next = (byNode.get(key(tail)) ?? []).filter((i) => !used[i]);
      if (next.length !== 1 || (byNode.get(key(tail)) ?? []).length !== 2) return;
      const i = next[0];
      used[i] = 1;
      const line = key(lines[i][0]) === key(tail) ? lines[i] : [...lines[i]].reverse();
      chain.push(...line.slice(1));
    }
  };
  lines.forEach((line, i) => {
    if (used[i]) return;
    used[i] = 1;
    const chain = [...line];
    extend(chain);
    chain.reverse();
    extend(chain);
    merged.push(chain);
  });
  return merged;
}

function loadHubs(dir: string, places: Place[]): HubsFile["sets"] {
  const files: { pattern: RegExp; phases: Phase[] }[] = [
    { pattern: /Phase1_Phase2_Hubs\.shp$/, phases: [1, 2] },
    { pattern: /Phase3_Hubs\.shp$/, phases: [3] },
    { pattern: /Phase4_Hubs\.shp$/, phases: [4] },
  ];
  return files.map(({ pattern, phases }) => {
    const [file] = findFiles(dir, pattern);
    const prj = readFileSync(file.replace(/\.shp$/, ".prj"), "utf8");
    if (!/GCS_WGS_1984/.test(prj) || /PROJCS/.test(prj)) throw new Error(`${file} is not in WGS84`);
    const rings = readShp(readFileSync(file)).flatMap((shape) => (shape.type === "polygon" ? shape.rings : []));
    // Shapefile outer rings run clockwise (negative area); holes run the other way.
    const outers = rings.filter((ring) => ringArea(ring) < 0);
    const holes = rings.filter((ring) => ringArea(ring) > 0);
    const areas: HubArea[] = outers.map((outer) => {
      const own = holes.filter((hole) => insideRings(hole[0], [outer]));
      const all = [outer, ...own];
      const within = places.filter((place) => insideRings(place.point, all));
      const inside = within
        .filter((place) => place.population > 0)
        .sort((a, b) => b.population - a.population)
        .slice(0, 2);
      // Puerto Rico has no incorporated places with estimates here; name the area by its state.
      const states = [...new Set(within.map((place) => place.state))];
      const name =
        inside.length === 2
          ? `${inside[0].name} and ${inside[1].name}`
          : inside.length === 1
            ? inside[0].name
            : states.length === 1
              ? STATE_NAMES[states[0]]
              : "Unnamed area";
      return { name, rings: all.map((ring) => ring.map(roundPoint)) };
    });
    const assigned = areas.reduce((n, area) => n + area.rings.length - 1, 0);
    if (assigned !== holes.length) throw new Error(`${file}: ${holes.length - assigned} holes without an outer ring`);
    log(`Hubs for phase ${phases.join(" and ")}: ${areas.length} areas (${holes.length} holes)`);
    return { phases, areas };
  });
}

function loadPorts(dir: string): PortsFile["ports"] {
  const [file] = findFiles(dir, /Phase1_Phase2_Facilities\.shp$/);
  const shapes = readShp(readFileSync(file));
  const { records } = readDbf(readFileSync(file.replace(/\.shp$/, ".dbf")));
  const ports: PortsFile["ports"] = [];
  records.forEach((record, i) => {
    if (record.TYPE !== "Principal_Ports") return;
    const shape = shapes[i];
    if (shape.type !== "point") return;
    // Three of the 23 rows repeat a port with no geometry; they are skipped here.
    const [lng, lat] = roundPoint(shape.point);
    ports.push({
      name: String(record.PORT ?? record.FACILITY_C ?? "Port").replace(/,\s*[A-Z]{2}$/, ""),
      city: String(record.CITY ?? ""),
      state: String(record.STATE ?? ""),
      lng,
      lat,
    });
  });
  return ports.sort((a, b) => a.name.localeCompare(b.name));
}

// ---------------------------------------------------------------------------

async function main() {
  log(`Cache: ${cacheDir}`);
  const built = new Date().toISOString().slice(0, 10);
  const [nhfn, places, fhwa] = await Promise.all([loadNhfn(), loadPlaces(), loadFhwa()]);

  await download(ZEF_ZIP, "zef/zef-gis-files.zip", (body) =>
    body.length > 30_000_000 && body[0] === 0x50 && body[1] === 0x4b ? null : "not the 40 MB zip",
  );
  const zefDir = path.join(cacheDir, "zef", "files");
  if (refresh || !existsSync(zefDir)) {
    const outer = path.join(cacheDir, "zef", "outer");
    unzip(path.join(cacheDir, "zef", "zef-gis-files.zip"), outer);
    for (const inner of findFiles(outer, /\.zip$/)) unzip(inner, path.join(zefDir, path.basename(inner, ".zip")));
  }

  // Interstates.
  const segments = toSegments(nhfn.features);
  if (misspelt.size) log(`State names read as the nearest spelling: ${[...misspelt].map(([k, v]) => `${k}=${v}`).join(", ")}`);
  const routes: RouteData[] = [];
  log("\nInterstates (miles)");
  for (const config of ROUTES) {
    const { route, report } = buildRoute(config, segments, places, fhwa.routes);
    routes.push(route);
    for (const line of report) log(line);
  }

  // Corridors by phase.
  const zef = loadZefCorridors(zefDir);
  // Cross-check: pair each corridor segment with the freight network record of the
  // same route and state whose two ends lie within 50 m of its own.
  const nhfnByKey = new Map<string, NhfnFeature[]>();
  for (const feature of nhfn.features) {
    if (feature.geometry?.type !== "LineString") continue;
    const key = `${feature.properties.ROUTEID}|${feature.properties.ST_NAME}`;
    const list = nhfnByKey.get(key);
    if (list) list.push(feature);
    else nhfnByKey.set(key, [feature]);
  }
  const endsMatch = (a: LngLat[], b: LngLat[]) => {
    const [a0, a1] = [a[0], a[a.length - 1]];
    const [b0, b1] = [b[0], b[b.length - 1]];
    const tolerance = 0.03;
    return (
      (haversineMiles(a0, b0) < tolerance && haversineMiles(a1, b1) < tolerance) ||
      (haversineMiles(a0, b1) < tolerance && haversineMiles(a1, b0) < tolerance)
    );
  };
  const phases: PhaseInfo[] = STRATEGY.map((entry) => ({ ...entry, miles: 0, newMiles: 0 }));
  let matched = 0;
  const matchedIds = new Set<number>();
  const combos = new Map<string, number>();
  for (const segment of zef) {
    const combo = segment.flags.map(Number).join("");
    combos.set(combo, (combos.get(combo) ?? 0) + 1);
    const feature = (nhfnByKey.get(segment.key) ?? []).find(
      (candidate) =>
        !matchedIds.has(candidate.properties.OBJECTID) &&
        endsMatch(segment.coords, candidate.geometry!.coordinates as LngLat[]),
    );
    if (feature) {
      matched += 1;
      matchedIds.add(feature.properties.OBJECTID);
    }
    segment.flags.forEach((on, i) => {
      if (!on) return;
      phases[i].miles += segment.miles;
    });
    phases[segment.first - 1].newMiles += segment.miles;
  }
  const unmatched = nhfn.features.filter((feature) => !matchedIds.has(feature.properties.OBJECTID));
  const nhfnTotalMiles = nhfn.features.reduce((sum, feature) => sum + feature.properties.LENGTH, 0);
  log(`\nCorridor segments: ${zef.length}; matched to a freight network record by route, state and both ends: ${matched}`);
  log(`Phase flag combinations (P1 P2 P3 P4 -> segments): ${[...combos].map(([k, v]) => `${k}:${v}`).join(" ")}`);
  log("  The corridor file is not cut at the same places as the freight network, so phase miles are measured on its own geometry.");
  for (const phase of phases) {
    log(
      `Phase ${phase.phase}: ${phase.miles.toFixed(0)} mi measured (${phase.newMiles.toFixed(0)} first in this phase); Table 1 says ${phase.strategyMiles} (${phase.strategyShare}% of the network); ${((phase.miles / nhfnTotalMiles) * 100).toFixed(1)}% of the network's LENGTH total`,
    );
  }
  log(`Freight network LENGTH total ${nhfnTotalMiles.toFixed(0)} mi; records with no corridor match: ${unmatched.length}`);

  const lines: CorridorsFile["lines"] = [];
  for (const phase of [1, 2, 3, 4] as Phase[]) {
    const merged = mergeLines(zef.filter((segment) => segment.first === phase).map((segment) => segment.coords));
    for (const coords of merged) {
      const kept = simplifyIndices(coords, TOLERANCE);
      const out = kept.map((i) => roundPoint(coords[i]));
      if (out.length >= 2) lines.push({ phase, coords: out });
    }
  }
  for (const phase of phases) {
    phase.miles = Math.round(phase.miles);
    phase.newMiles = Math.round(phase.newMiles);
  }

  const hubs = loadHubs(zefDir, places);
  const ports = loadPorts(zefDir);
  log(`Principal ports (phases 1 and 2): ${ports.length}`);

  const files: [string, unknown][] = [
    ["interstates.json", { built, routes } satisfies InterstatesFile],
    ["zef-corridors.json", { built, phases, lines } satisfies CorridorsFile],
    ["zef-hubs.json", { built, sets: hubs } satisfies HubsFile],
    ["zef-ports.json", { built, ports } satisfies PortsFile],
  ];
  log("\nFiles");
  let gzipTotal = 0;
  for (const [name, value] of files) {
    const text = `${JSON.stringify(value)}\n`;
    writeFileSync(path.join(outDir, name), text);
    const gz = gzipSync(text).length;
    gzipTotal += gz;
    log(`  ${name.padEnd(20)} ${(text.length / 1024).toFixed(0).padStart(5)} KB, ${(gz / 1024).toFixed(0).padStart(4)} KB gzipped`);
  }
  log(`  total ${(gzipTotal / 1024).toFixed(0)} KB gzipped`);
  log(`\nSources: NHFN VERSION ${nhfn.versions.join(", ")}, edited ${nhfn.edited}; FHWA as of ${fhwa.asOf} from ${fhwa.source}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
