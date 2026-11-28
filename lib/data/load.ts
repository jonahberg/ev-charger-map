import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import { isStoreConfigured, readLatest, readLatestMeta, vercelBlobStore, type BlobStore } from "./store";
import type { Dataset } from "./types";

/** How long a function instance trusts the dataset it holds before checking storage again. */
export const DATASET_TTL_MS = 10 * 60 * 1000;

let seed: Promise<Dataset> | undefined;

async function readSeed(): Promise<Dataset> {
  const file = path.join(process.cwd(), "data", "seed", "stations.json.gz");
  return JSON.parse(gunzipSync(await readFile(file)).toString("utf8")) as Dataset;
}

/** The snapshot committed with the code. */
export function loadSeed(): Promise<Dataset> {
  seed ??= readSeed().catch((error) => {
    seed = undefined;
    throw error;
  });
  return seed;
}

export interface LoaderDeps {
  seed: () => Promise<Dataset>;
  /** The store to read, or null when storage is not configured. */
  store: () => BlobStore | null;
  ttlMs?: number;
  /** Milliseconds from a monotonic clock. */
  now?: () => number;
  warn?: (message: string) => void;
}

/**
 * Picks the dataset to serve: the stored latest snapshot when storage is
 * configured and that snapshot is not older than the seed, otherwise the seed.
 * Holds the choice for `ttlMs`, then checks the small meta file and downloads
 * the snapshot only when it changed. A storage error keeps the dataset already
 * held (the seed on a cold start) and never throws.
 */
export function createDatasetLoader(deps: LoaderDeps) {
  const ttl = deps.ttlMs ?? DATASET_TTL_MS;
  const now = deps.now ?? (() => performance.now());
  const warn = deps.warn ?? ((message: string) => console.warn(message));
  let held: { dataset: Dataset; checkedAt: number } | undefined;
  let pending: Promise<Dataset> | undefined;

  async function choose(): Promise<Dataset> {
    const fallback = await deps.seed();
    const store = deps.store();
    if (!store) return fallback;
    try {
      const meta = await readLatestMeta(store);
      if (!meta || meta.date < fallback.date) return fallback;
      const current = held?.dataset;
      if (current && current.date === meta.date && current.fetchedAt === meta.fetchedAt) return current;
      const latest = await readLatest(store);
      return latest && latest.date >= fallback.date ? latest : fallback;
    } catch (error) {
      const kept = held?.dataset ?? fallback;
      warn(
        `Stored snapshot unavailable, serving the ${kept === fallback ? "seed" : "held"} snapshot of ${kept.date}: ` +
          (error instanceof Error ? error.message : String(error)),
      );
      return kept;
    }
  }

  return {
    load(): Promise<Dataset> {
      if (held && now() - held.checkedAt < ttl) return Promise.resolve(held.dataset);
      pending ??= choose()
        .then((dataset) => {
          held = { dataset, checkedAt: now() };
          return dataset;
        })
        .finally(() => {
          pending = undefined;
        });
      return pending;
    },
    /** Hands this instance a dataset that was just stored, so it serves it without a read. */
    prime(dataset: Dataset) {
      held = { dataset, checkedAt: now() };
    },
  };
}

const loader = createDatasetLoader({
  seed: loadSeed,
  store: () => (isStoreConfigured() ? vercelBlobStore() : null),
});

/**
 * The current snapshot of every station the site knows about: the newest
 * stored daily snapshot (see lib/data/README.md), or the committed seed.
 * The result is large, so keep it on the server and return small, derived
 * values from cached functions rather than the dataset itself.
 */
export function loadDataset(): Promise<Dataset> {
  return loader.load();
}

/** Called by the refresh after it stores a snapshot. */
export function primeDataset(dataset: Dataset): void {
  loader.prime(dataset);
}
