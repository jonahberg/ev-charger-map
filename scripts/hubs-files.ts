/**
 * Reading and writing the hub research files, shared by scripts/build-hubs.ts,
 * scripts/geocode-hubs.ts and scripts/seed-hubs-from-audit.ts.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { NOT_RECORDS, type GeocodeCache, type ResearchFile, type Review } from "../lib/hubs/build";

export const RESEARCH_DIR = path.join(process.cwd(), "data", "hubs", "research");
export const REVIEW_FILE = path.join(RESEARCH_DIR, "review.json");
export const GEOCODE_FILE = path.join(RESEARCH_DIR, "geocode.json");
export const HUBS_FILE = path.join(process.cwd(), "data", "hubs", "hubs.json");

function readJson(file: string): unknown {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch (error) {
    throw new Error(
      `${path.relative(process.cwd(), file)}: ${error instanceof Error ? error.message : error}`,
    );
  }
}

/**
 * Every researcher file in data/hubs/research/, in name order. A file holds an
 * array of records, or an object with a `records` array (and a `note`).
 */
export function readResearchFiles(): ResearchFile[] {
  const names = readdirSync(RESEARCH_DIR)
    .filter((name) => name.endsWith(".json") && !NOT_RECORDS.has(name))
    .sort();
  return names.map((file) => {
    const value = readJson(path.join(RESEARCH_DIR, file));
    if (Array.isArray(value)) return { file, records: value };
    if (value && typeof value === "object" && Array.isArray((value as { records?: unknown }).records)) {
      return { file, records: (value as { records: unknown[] }).records };
    }
    throw new Error(
      `data/hubs/research/${file} is neither a list of records nor an object with a "records" list`,
    );
  });
}

export function readReview(): Review {
  return existsSync(REVIEW_FILE) ? (readJson(REVIEW_FILE) as Review) : {};
}

export function readGeocode(): GeocodeCache {
  return existsSync(GEOCODE_FILE) ? (readJson(GEOCODE_FILE) as GeocodeCache) : {};
}

/** Two-space JSON with a final newline. */
export function writeJson(file: string, value: unknown): void {
  writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
}

/** The same record with its keys in order, so diffs of keyed files stay small. */
export function sortedObject<T>(record: Record<string, T>): Record<string, T> {
  return Object.fromEntries(Object.entries(record).sort(([a], [b]) => a.localeCompare(b)));
}
