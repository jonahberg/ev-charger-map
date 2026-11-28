import { describe, expect, it, vi } from "vitest";
import { createDatasetLoader } from "@/lib/data/load";
import { PATHS, encodeDataset, type BlobStore } from "@/lib/data/store";
import { dataset, sites } from "./fixtures";

// load.ts is server-only; vi.mock is hoisted above the imports.
vi.mock("server-only", () => ({}));

const SEED = dataset("2026-11-27", sites(3));

function storeWith(latest: ReturnType<typeof dataset> | null) {
  const files = new Map<string, Uint8Array>();
  const put = (value: ReturnType<typeof dataset>) => {
    files.set(PATHS.latest, encodeDataset(value));
    files.set(
      PATHS.latestMeta,
      new TextEncoder().encode(
        JSON.stringify({ date: value.date, fetchedAt: value.fetchedAt, count: value.stations.length }),
      ),
    );
  };
  if (latest) put(latest);
  const reads: string[] = [];
  const store: BlobStore = {
    read: async (path) => {
      reads.push(path);
      return files.get(path) ?? null;
    },
    write: async () => {},
    list: async () => [],
  };
  return { store, reads, put, files };
}

function clock() {
  let time = 0;
  return { now: () => time, advance: (ms: number) => (time += ms) };
}

describe("createDatasetLoader", () => {
  it("serves the seed when storage is not configured", async () => {
    const loader = createDatasetLoader({ seed: async () => SEED, store: () => null });
    expect(await loader.load()).toBe(SEED);
  });

  it("serves the stored snapshot when it is not older than the seed", async () => {
    const stored = dataset("2026-11-28", sites(4));
    const { store } = storeWith(stored);
    const loader = createDatasetLoader({ seed: async () => SEED, store: () => store });
    expect((await loader.load()).date).toBe("2026-11-28");

    const sameDay = storeWith(dataset("2026-11-27", sites(5)));
    const loaderSameDay = createDatasetLoader({ seed: async () => SEED, store: () => sameDay.store });
    expect((await loaderSameDay.load()).stations).toHaveLength(5);
  });

  it("serves the seed when the stored snapshot is older, without downloading it", async () => {
    const { store, reads } = storeWith(dataset("2026-11-20", sites(9)));
    const loader = createDatasetLoader({ seed: async () => SEED, store: () => store });
    expect(await loader.load()).toBe(SEED);
    expect(reads).toEqual([PATHS.latestMeta]);
  });

  it("serves the seed when nothing is stored yet", async () => {
    const { store } = storeWith(null);
    const loader = createDatasetLoader({ seed: async () => SEED, store: () => store });
    expect(await loader.load()).toBe(SEED);
  });

  it("falls back to the seed on a storage error and never throws", async () => {
    const warn = vi.fn();
    const broken: BlobStore = {
      read: async () => {
        throw new Error("network down");
      },
      write: async () => {},
      list: async () => [],
    };
    const loader = createDatasetLoader({ seed: async () => SEED, store: () => broken, warn });
    await expect(loader.load()).resolves.toBe(SEED);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("network down"));
  });

  it("holds the dataset for the TTL, then checks the meta file and downloads only on a change", async () => {
    const time = clock();
    const { store, reads, put } = storeWith(dataset("2026-11-28", sites(4)));
    const loader = createDatasetLoader({
      seed: async () => SEED,
      store: () => store,
      ttlMs: 1000,
      now: time.now,
    });

    const first = await loader.load();
    expect(reads).toEqual([PATHS.latestMeta, PATHS.latest]);

    time.advance(500);
    expect(await loader.load()).toBe(first);
    expect(reads).toHaveLength(2);

    time.advance(600);
    expect(await loader.load()).toBe(first);
    expect(reads).toEqual([PATHS.latestMeta, PATHS.latest, PATHS.latestMeta]);

    put(dataset("2026-11-29", sites(6)));
    time.advance(1001);
    const next = await loader.load();
    expect(next.date).toBe("2026-11-29");
    expect(reads.slice(3)).toEqual([PATHS.latestMeta, PATHS.latest]);
  });

  it("keeps a stored snapshot it already holds when storage fails later", async () => {
    const time = clock();
    const { store, files } = storeWith(dataset("2026-11-28", sites(4)));
    const loader = createDatasetLoader({
      seed: async () => SEED,
      store: () => store,
      ttlMs: 1000,
      now: time.now,
      warn: () => {},
    });
    await loader.load();
    files.set(PATHS.latestMeta, new TextEncoder().encode("{broken"));
    time.advance(2000);
    expect((await loader.load()).date).toBe("2026-11-28");
  });

  it("shares one read between concurrent callers", async () => {
    const { store, reads } = storeWith(dataset("2026-11-28", sites(4)));
    const loader = createDatasetLoader({ seed: async () => SEED, store: () => store });
    const [a, b] = await Promise.all([loader.load(), loader.load()]);
    expect(a).toBe(b);
    expect(reads).toEqual([PATHS.latestMeta, PATHS.latest]);
  });

  it("serves a primed dataset without reading storage", async () => {
    const { store, reads } = storeWith(null);
    const loader = createDatasetLoader({ seed: async () => SEED, store: () => store });
    const fresh = dataset("2026-11-30", sites(2));
    loader.prime(fresh);
    expect(await loader.load()).toBe(fresh);
    expect(reads).toEqual([]);
  });
});
