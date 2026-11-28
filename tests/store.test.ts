import { describe, expect, it, vi } from "vitest";
import {
  PATHS,
  decodeDataset,
  encodeDataset,
  findBaseline,
  isStoreConfigured,
  listSnapshotDates,
  readChangeIndex,
  readLatest,
  readLatestMeta,
  runRefresh,
  type BlobStore,
} from "@/lib/data/store";
import type { Dataset } from "@/lib/data/types";
import { dataset, sites, station } from "./fixtures";

/** An in-memory BlobStore that records the order of writes. */
function memoryStore(initial: Record<string, Uint8Array | string> = {}) {
  const blobs = new Map<string, Uint8Array>();
  const writes: string[] = [];
  const bytes = (body: Uint8Array | string) =>
    typeof body === "string" ? new TextEncoder().encode(body) : body;
  for (const [path, body] of Object.entries(initial)) blobs.set(path, bytes(body));
  const store: BlobStore = {
    read: async (path) => blobs.get(path) ?? null,
    write: async (path, body) => {
      writes.push(path);
      blobs.set(path, bytes(body));
    },
    list: async (prefix) => [...blobs.keys()].filter((path) => path.startsWith(prefix)),
  };
  return { store, blobs, writes };
}

const SEED = dataset("2026-11-20", sites(12_000));
const seed = vi.fn(async () => SEED);

function withChanges(base: Dataset, date: string): Dataset {
  const stations = base.stations.map((site) => (site.id === 1 ? { ...site, status: "P" as const } : site));
  return dataset(date, [...stations, station({ id: 99_999, name: "Brand new" })]);
}

describe("isStoreConfigured", () => {
  it("needs a read-write token or a store id", () => {
    expect(isStoreConfigured({})).toBe(false);
    expect(isStoreConfigured({ BLOB_READ_WRITE_TOKEN: " " })).toBe(false);
    expect(isStoreConfigured({ BLOB_READ_WRITE_TOKEN: "vercel_blob_rw_x_y" })).toBe(true);
    expect(isStoreConfigured({ BLOB_STORE_ID: "store_abc" })).toBe(true);
  });
});

describe("encoding", () => {
  it("round-trips a dataset through gzip", () => {
    const data = dataset("2026-11-27", sites(3));
    expect(decodeDataset(encodeDataset(data))).toEqual(data);
  });

  it("rejects something that is not a dataset", async () => {
    const { gzipSync } = await import("node:zlib");
    expect(() => decodeDataset(gzipSync('{"hello":1}'))).toThrow(/not a dataset/);
  });
});

describe("runRefresh", () => {
  it("diffs the first pull against the seed and writes every file, latest.meta.json last", async () => {
    const { store, writes } = memoryStore();
    const next = withChanges(SEED, "2026-11-27");
    const result = await runRefresh({ store, pull: async () => next, seed });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.previous).toEqual({ date: "2026-11-20", count: 12_000, from: "seed" });
    expect(result.changes.added.map((change) => change.id)).toEqual([99_999]);
    expect(result.changes.status).toMatchObject([{ id: 1, before: "open", after: "planned" }]);
    expect(writes).toEqual([
      "snapshots/2026-11-27.json.gz",
      "changes/2026-11-27.json",
      "changes/index.json",
      "latest.json.gz",
      "latest.meta.json",
    ]);
    expect(result.written).toEqual(writes);

    expect(await readLatestMeta(store)).toEqual({
      date: "2026-11-27",
      fetchedAt: next.fetchedAt,
      count: 12_001,
    });
    expect((await readLatest(store))?.stations).toHaveLength(12_001);
    expect((await readChangeIndex(store)).map((set) => set.date)).toEqual(["2026-11-27"]);
    expect(await listSnapshotDates(store)).toEqual(["2026-11-27"]);
  });

  it("diffs against the newest snapshot before today, so a same-day rerun keeps the day's changes", async () => {
    const { store } = memoryStore();
    const yesterday = dataset("2026-11-26", sites(12_000, 2));
    await runRefresh({ store, pull: async () => yesterday, seed });

    const today = withChanges(yesterday, "2026-11-27");
    const first = await runRefresh({ store, pull: async () => today, seed });
    const rerun = await runRefresh({
      store,
      pull: async () => ({ ...today, fetchedAt: "2026-11-27T20:00:00Z" }),
      seed,
    });

    expect(first.ok && rerun.ok).toBe(true);
    if (!rerun.ok) return;
    expect(rerun.previous).toEqual({ date: "2026-11-26", count: 12_000, from: "snapshot" });
    expect(rerun.changes.added).toHaveLength(1);
    const index = await readChangeIndex(store);
    expect(index.map((set) => set.date)).toEqual(["2026-11-27", "2026-11-26"]);
    expect(index[0].added).toHaveLength(1);
    expect((await readLatestMeta(store))?.fetchedAt).toBe("2026-11-27T20:00:00Z");
  });

  it("refuses a pull with fewer than 10,000 sites and writes nothing", async () => {
    const { store, writes } = memoryStore();
    const result = await runRefresh({ store, pull: async () => dataset("2026-11-27", sites(9_000)), seed });
    expect(result).toMatchObject({
      ok: false,
      pulled: { date: "2026-11-27", count: 9_000 },
      previous: { date: "2026-11-20", count: 12_000, from: "seed" },
    });
    if (!result.ok) expect(result.reason).toContain("at least 10,000");
    expect(writes).toEqual([]);
  });

  it("refuses a pull under 80% of the previous snapshot and writes nothing", async () => {
    const { store, writes } = memoryStore({
      [PATHS.snapshot("2026-11-26")]: encodeDataset(dataset("2026-11-26", sites(20_000))),
    });
    const result = await runRefresh({ store, pull: async () => dataset("2026-11-27", sites(15_000)), seed });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toContain("under 80% of the 20,000 in the 2026-11-26 snapshot");
      expect(result.previous.from).toBe("snapshot");
    }
    expect(writes).toEqual([]);
  });

  it("leaves the stored files alone when a write fails partway", async () => {
    const { store, blobs } = memoryStore();
    const failing: BlobStore = {
      ...store,
      write: async (path, body, type) => {
        if (path === PATHS.latest) throw new Error("Blob is down");
        await store.write(path, body, type);
      },
    };
    await expect(
      runRefresh({ store: failing, pull: async () => withChanges(SEED, "2026-11-27"), seed }),
    ).rejects.toThrow("Blob is down");
    expect(blobs.has(PATHS.latestMeta)).toBe(false);
  });

  it("does not overwrite the change index when it cannot be read", async () => {
    const { store, writes } = memoryStore({ [PATHS.changeIndex]: "not json" });
    await expect(
      runRefresh({ store, pull: async () => withChanges(SEED, "2026-11-27"), seed }),
    ).rejects.toThrow();
    expect(writes).toEqual([]);
  });
});

describe("findBaseline", () => {
  it("skips snapshots dated on or after the new pull", async () => {
    const { store } = memoryStore({
      [PATHS.snapshot("2026-11-25")]: encodeDataset(dataset("2026-11-25", sites(1))),
      [PATHS.snapshot("2026-11-26")]: encodeDataset(dataset("2026-11-26", sites(2))),
      [PATHS.snapshot("2026-11-27")]: encodeDataset(dataset("2026-11-27", sites(3))),
      "snapshots/notes.txt": "ignored",
    });
    const baseline = await findBaseline(store, "2026-11-27", seed);
    expect(baseline.from).toBe("snapshot");
    expect(baseline.dataset.date).toBe("2026-11-26");
  });
});
