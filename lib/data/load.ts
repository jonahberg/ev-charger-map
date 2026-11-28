import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import type { Dataset } from "./types";

let seed: Promise<Dataset> | undefined;

async function readSeed(): Promise<Dataset> {
  const file = path.join(process.cwd(), "data", "seed", "stations.json.gz");
  return JSON.parse(gunzipSync(await readFile(file)).toString("utf8")) as Dataset;
}

/**
 * The current snapshot of every station the site knows about.
 * Today this is the snapshot committed with the code; the daily refresh
 * (see lib/data/README.md) will put newer snapshots in front of it.
 * The result is large, so keep it on the server and return small, derived
 * values from cached functions rather than the dataset itself.
 */
export function loadDataset(): Promise<Dataset> {
  seed ??= readSeed();
  return seed;
}
