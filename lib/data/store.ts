/**
 * Daily snapshots on Vercel Blob (a private store), and the refresh that
 * writes them. Layout:
 *
 *   snapshots/YYYY-MM-DD.json.gz   gzipped Dataset, one per day
 *   latest.json.gz                 gzipped Dataset, the newest good pull
 *   latest.meta.json               { date, fetchedAt, count }
 *   changes/YYYY-MM-DD.json        ChangeSet against the previous day's snapshot
 *   changes/index.json             the last 180 days of non-empty change sets, newest first
 *
 * Storage goes through the small BlobStore interface so the refresh can be
 * tested against an in-memory store. See lib/data/README.md for setup.
 */
import { gunzipSync, gzipSync } from "node:zlib";
import { get, list, put } from "@vercel/blob";
import { assessPull, diffDatasets, updateChangeIndex, type ChangeSet } from "./diff";
import type { Dataset } from "./types";

export interface BlobStore {
  /** The blob's bytes, or null when it does not exist. */
  read(pathname: string): Promise<Uint8Array | null>;
  write(pathname: string, body: Uint8Array | string, contentType: string): Promise<void>;
  /** Pathnames that start with the prefix. */
  list(prefix: string): Promise<string[]>;
}

export interface LatestMeta {
  date: string;
  fetchedAt: string;
  count: number;
}

export const PATHS = {
  latest: "latest.json.gz",
  latestMeta: "latest.meta.json",
  changeIndex: "changes/index.json",
  snapshot: (date: string) => `snapshots/${date}.json.gz`,
  changes: (date: string) => `changes/${date}.json`,
} as const;

const SNAPSHOT_PATTERN = /^snapshots\/(\d{4}-\d{2}-\d{2})\.json\.gz$/;

/**
 * True when Blob credentials are present: a read-write token, or a store id
 * that the SDK pairs with the deployment's OIDC token.
 */
export function isStoreConfigured(env: Record<string, string | undefined> = process.env): boolean {
  return Boolean(env.BLOB_READ_WRITE_TOKEN?.trim() || env.BLOB_STORE_ID?.trim());
}

/** The project's private Blob store. Reads skip the Blob CDN so a fresh overwrite is seen at once. */
export function vercelBlobStore(): BlobStore {
  return {
    async read(pathname) {
      const result = await get(pathname, { access: "private", useCache: false });
      if (!result || result.statusCode !== 200) return null;
      return new Uint8Array(await new Response(result.stream).arrayBuffer());
    },
    async write(pathname, body, contentType) {
      await put(pathname, typeof body === "string" ? body : Buffer.from(body), {
        access: "private",
        contentType,
        addRandomSuffix: false,
        allowOverwrite: true,
        cacheControlMaxAge: 60,
      });
    },
    async list(prefix) {
      const pathnames: string[] = [];
      let cursor: string | undefined;
      do {
        const page = await list({ prefix, cursor, limit: 1000 });
        pathnames.push(...page.blobs.map((blob) => blob.pathname));
        cursor = page.hasMore ? page.cursor : undefined;
      } while (cursor);
      return pathnames;
    },
  };
}

// Encoding --------------------------------------------------------------------

export function encodeDataset(dataset: Dataset): Uint8Array {
  return gzipSync(JSON.stringify(dataset), { level: 9 });
}

export function decodeDataset(bytes: Uint8Array): Dataset {
  const dataset = JSON.parse(gunzipSync(bytes).toString("utf8")) as Dataset;
  if (!dataset || typeof dataset.date !== "string" || !Array.isArray(dataset.stations)) {
    throw new Error("Stored snapshot is not a dataset.");
  }
  return dataset;
}

function decodeJson<T>(bytes: Uint8Array): T {
  return JSON.parse(Buffer.from(bytes).toString("utf8")) as T;
}

// Reads -----------------------------------------------------------------------

export async function readLatestMeta(store: BlobStore): Promise<LatestMeta | null> {
  const bytes = await store.read(PATHS.latestMeta);
  if (!bytes) return null;
  const meta = decodeJson<LatestMeta>(bytes);
  if (typeof meta?.date !== "string" || typeof meta.fetchedAt !== "string") {
    throw new Error("latest.meta.json is malformed.");
  }
  return meta;
}

export async function readLatest(store: BlobStore): Promise<Dataset | null> {
  const bytes = await store.read(PATHS.latest);
  return bytes ? decodeDataset(bytes) : null;
}

export async function readSnapshot(store: BlobStore, date: string): Promise<Dataset | null> {
  const bytes = await store.read(PATHS.snapshot(date));
  return bytes ? decodeDataset(bytes) : null;
}

/** Dates of every stored daily snapshot, oldest first. */
export async function listSnapshotDates(store: BlobStore): Promise<string[]> {
  return (await store.list("snapshots/"))
    .map((pathname) => SNAPSHOT_PATTERN.exec(pathname)?.[1])
    .filter((date): date is string => Boolean(date))
    .sort();
}

/** The stored change index, or an empty list before the first refresh. Throws on a read error. */
export async function readChangeIndex(store: BlobStore): Promise<ChangeSet[]> {
  const bytes = await store.read(PATHS.changeIndex);
  if (!bytes) return [];
  const index = decodeJson<ChangeSet[]>(bytes);
  if (!Array.isArray(index)) throw new Error("changes/index.json is not a list.");
  return index;
}

// Refresh ---------------------------------------------------------------------

export interface RefreshDeps {
  store: BlobStore;
  /** Pulls a new dataset from AFDC. */
  pull: () => Promise<Dataset>;
  /** The committed seed, used as the baseline before the first stored snapshot. */
  seed: () => Promise<Dataset>;
}

export interface RefreshBaseline {
  date: string;
  count: number;
  from: "snapshot" | "seed";
}

export type RefreshResult =
  | { ok: true; dataset: Dataset; previous: RefreshBaseline; changes: ChangeSet; written: string[] }
  | { ok: false; reason: string; pulled: { date: string; count: number }; previous: RefreshBaseline };

/**
 * The snapshot a new pull is compared with: the newest stored snapshot dated
 * before it, so a second run on the same day still diffs against yesterday.
 * Falls back to the seed before anything is stored.
 */
export async function findBaseline(
  store: BlobStore,
  beforeDate: string,
  seed: () => Promise<Dataset>,
): Promise<{ dataset: Dataset; from: "snapshot" | "seed" }> {
  const dates = (await listSnapshotDates(store)).filter((date) => date < beforeDate);
  for (const date of dates.reverse()) {
    const dataset = await readSnapshot(store, date);
    if (dataset) return { dataset, from: "snapshot" };
  }
  return { dataset: await seed(), from: "seed" };
}

/** Writes a checked pull. latest.meta.json goes last, so readers never see it ahead of latest.json.gz. */
export async function saveRefresh(
  store: BlobStore,
  dataset: Dataset,
  changes: ChangeSet,
  index: ChangeSet[],
): Promise<string[]> {
  const snapshot = encodeDataset(dataset);
  const meta: LatestMeta = { date: dataset.date, fetchedAt: dataset.fetchedAt, count: dataset.stations.length };
  const writes: [string, Uint8Array | string, string][] = [
    [PATHS.snapshot(dataset.date), snapshot, "application/gzip"],
    [PATHS.changes(dataset.date), JSON.stringify(changes), "application/json"],
    [PATHS.changeIndex, JSON.stringify(index), "application/json"],
    [PATHS.latest, snapshot, "application/gzip"],
    [PATHS.latestMeta, JSON.stringify(meta), "application/json"],
  ];
  for (const [pathname, body, contentType] of writes) await store.write(pathname, body, contentType);
  return writes.map(([pathname]) => pathname);
}

/**
 * Pulls, checks, diffs and stores one snapshot. Refuses a pull that looks
 * broken and says why. Errors from AFDC or storage are thrown to the caller.
 */
export async function runRefresh({ store, pull, seed }: RefreshDeps): Promise<RefreshResult> {
  const dataset = await pull();
  const baseline = await findBaseline(store, dataset.date, seed);
  const previous: RefreshBaseline = {
    date: baseline.dataset.date,
    count: baseline.dataset.stations.length,
    from: baseline.from,
  };

  const check = assessPull(dataset.stations.length, previous);
  if (!check.ok) {
    return { ok: false, reason: check.reason, pulled: { date: dataset.date, count: dataset.stations.length }, previous };
  }

  const changes = diffDatasets(baseline.dataset, dataset);
  const index = updateChangeIndex(await readChangeIndex(store), changes);
  const written = await saveRefresh(store, dataset, changes, index);
  return { ok: true, dataset, previous, changes, written };
}
