/**
 * Writes data/seed/stations.json.gz, the snapshot the site falls back to when
 * no newer one is stored.
 *
 * From raw AFDC responses saved on disk:
 *   npm run seed -- <raw-public.json> <raw-private.json> [fetchedAt ISO]
 *
 * Live from the AFDC API (two requests), with the key in AFDC_API_KEY:
 *   AFDC_API_KEY=... npm run seed
 *
 * Options: --out <file> writes somewhere else; --retries <n> sets retries per
 * request in live mode (default 2).
 */
import { readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { AFDC_SOURCE, fetchDataset, snapshotDate } from "../lib/data/afdc";
import { slimStations, type RawStation } from "../lib/data/slim";
import type { Dataset } from "../lib/data/types";

function option(args: string[], name: string): string | undefined {
  const index = args.indexOf(name);
  if (index === -1) return undefined;
  const value = args[index + 1];
  if (!value) throw new Error(`${name} needs a value.`);
  args.splice(index, 2);
  return value;
}

async function main() {
  const args = process.argv.slice(2);
  const out = option(args, "--out") ?? "data/seed/stations.json.gz";
  const retries = option(args, "--retries");
  const files = args.filter((arg) => arg.endsWith(".json"));

  let dataset: Dataset;
  let rawCount: number | null = null;
  if (files.length > 0) {
    const fetchedAt = args.find((arg) => !arg.endsWith(".json")) ?? new Date().toISOString();
    const raw: RawStation[] = files.flatMap(
      (file) => (JSON.parse(readFileSync(file, "utf8")) as { fuel_stations: RawStation[] }).fuel_stations,
    );
    rawCount = raw.length;
    dataset = { fetchedAt, date: snapshotDate(fetchedAt), source: AFDC_SOURCE, stations: slimStations(raw) };
  } else {
    const apiKey = process.env.AFDC_API_KEY?.trim();
    if (!apiKey) throw new Error("Pass raw AFDC JSON files, or set AFDC_API_KEY to pull live.");
    dataset = await fetchDataset({ apiKey, retries: retries === undefined ? undefined : Number(retries) });
  }

  writeFileSync(out, gzipSync(JSON.stringify(dataset), { level: 9 }));
  const from = rawCount === null ? "live pull" : `${rawCount} raw records`;
  console.log(`${from} -> ${dataset.stations.length} stations, snapshot ${dataset.date}, written to ${out}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
