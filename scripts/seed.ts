/**
 * Writes data/seed/stations.json.gz from raw AFDC responses saved on disk.
 * Usage: npm run seed -- <raw-public.json> <raw-private.json> [fetchedAt ISO]
 * The seed is the snapshot the site falls back to when no newer one is stored.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { slimStations, type RawStation } from "../lib/data/slim";
import type { Dataset } from "../lib/data/types";

const [, , ...args] = process.argv;
const files = args.filter((arg) => arg.endsWith(".json"));
const fetchedAt = args.find((arg) => !arg.endsWith(".json")) ?? new Date().toISOString();
if (files.length === 0) throw new Error("Pass at least one raw AFDC JSON file.");

const raw: RawStation[] = files.flatMap(
  (file) => (JSON.parse(readFileSync(file, "utf8")) as { fuel_stations: RawStation[] }).fuel_stations,
);
const stations = slimStations(raw);
const date = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(
  new Date(fetchedAt),
);
const dataset: Dataset = {
  fetchedAt,
  date,
  source: "U.S. Department of Energy, Alternative Fuels Data Center",
  stations,
};
writeFileSync("data/seed/stations.json.gz", gzipSync(JSON.stringify(dataset), { level: 9 }));
console.log(`${raw.length} raw records -> ${stations.length} stations, snapshot ${date}`);
