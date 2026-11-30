/**
 * Folds the independent checkers' reviews into review.json, the reviewer
 * decisions the hub build reads.
 *
 *   PATH=/opt/homebrew/bin:$PATH npm run hubs:checks
 *
 * A checker re-opens every source in a research file it did not write and
 * records, per record, whether it stays, its status, who can use it, the
 * federal ids it matched and any corrections. Those reviews live in
 * data/hubs/research/checks/check-*.json, keyed by research file and position.
 * This script turns them into review.json entries keyed by slug.
 *
 * Other files in checks/ refine the result:
 *   duplicates.json  same-site groups across research files; all but `keep` are dropped
 *   decisions.json   calls made by a person, keyed by slug; they win over the checkers
 *   base-review.json the entries that came before any check: the audit's federal ids and pin overrides
 *
 * It is safe to run again: it starts from checks/base-review.json each time,
 * so review.json is a pure function of that base and the files above.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import type { ReviewEntry } from "../lib/hubs/build";
import { normalizeRecord } from "../lib/hubs/normalize";
import {
  RESEARCH_DIR,
  REVIEW_FILE,
  readResearchFiles,
  readReview,
  sortedObject,
  writeJson,
} from "./hubs-files";

const CHECKS_DIR = path.join(RESEARCH_DIR, "checks");
const BASE_FILE = path.join(CHECKS_DIR, "base-review.json");

/** Source kinds the checkers used that the list folds into its own. */
const SOURCE_KIND: Record<string, string> = {
  "host-page": "host-release",
  "government-filing": "government",
  "operator-blog": "operator-release",
};

interface Source {
  url: string;
  quote: string;
  [key: string]: unknown;
}

interface Check {
  file: string;
  index: number;
  name: string;
  decision: "keep" | "drop";
  reason?: string;
  status?: string;
  access?: string;
  accessWords?: string | null;
  confidence?: string;
  addedSources?: Source[];
  corrections?: Record<string, unknown>;
  correctionWords?: string | null;
  coords?: "ok" | "placeholder" | "none";
  federalIds?: number[];
  federalNote?: string;
}

interface DuplicateGroup {
  records: { file: string; index: number; name?: string }[];
  sameSite: boolean | "unsure";
  keep?: { file: string; index: number };
  why?: string;
}

const readJson = (file: string): unknown => JSON.parse(readFileSync(file, "utf8"));

/** The operator's own words inside a checker's note: every quoted run, joined. */
function quotedWords(text: string | null | undefined, limit = 240): string | null {
  if (!text) return null;
  const runs = [...text.matchAll(/"([^"]{3,})"|“([^”]{3,})”/g)].map((match) => (match[1] ?? match[2]).trim());
  if (runs.length === 0) return null;
  let joined = "";
  for (const run of runs) {
    const next = joined ? `${joined} … ${run}` : run;
    if (next.length > limit) break;
    joined = next;
  }
  return joined || runs[0].slice(0, limit);
}

/** Where a corrected point came from, in the researcher's vocabulary, or null when it is not one the build knows. */
function coordsOrigin(value: unknown): "federal" | "operator page" | "geocoder" | null {
  const text = String(value ?? "").toLowerCase();
  if (text.includes("federal station record")) return "federal";
  if (text.includes("census geocoder")) return "geocoder";
  if (text.includes("host page") || text.includes("operator")) return "operator page";
  return null;
}

function main() {
  const files = new Map(readResearchFiles().map((file) => [file.file, file.records]));
  const record = (file: string, index: number) => {
    const records = files.get(file);
    const found = records?.[index];
    if (!found) throw new Error(`no record ${file} #${index}`);
    return found as Record<string, unknown>;
  };
  const slugOf = (file: string, index: number) => normalizeRecord(record(file, index)).hub.slug;

  // The base holds the audit seed's ids and the placeholder-pin overrides; starting from it each
  // time makes review.json a pure function of the base, the checks, the duplicates and the decisions.
  const review = existsSync(BASE_FILE) ? (readJson(BASE_FILE) as Record<string, ReviewEntry>) : readReview();
  const touch = (slug: string): ReviewEntry => (review[slug] ??= {});
  let kept = 0;
  let dropped = 0;

  const checkFiles = existsSync(CHECKS_DIR)
    ? readdirSync(CHECKS_DIR)
        .filter((name) => /^check-.*\.json$/.test(name))
        .sort()
    : [];
  for (const name of checkFiles) {
    for (const check of readJson(path.join(CHECKS_DIR, name)) as Check[]) {
      const raw = record(check.file, check.index);
      const entry = touch(slugOf(check.file, check.index));
      if (check.decision === "drop") {
        entry.drop = true;
        entry.reason = check.reason?.trim() || "dropped by the checker";
        entry.file = check.file;
        dropped += 1;
        continue;
      }
      kept += 1;
      delete entry.drop;
      delete entry.reason;
      delete entry.file;

      const set: Record<string, unknown> = { ...(entry.set ?? {}) };
      if (check.status) set.status = check.status;
      if (check.confidence) set.confidence = check.confidence;
      if (check.access) {
        set.access = check.access;
        const words = check.access === "unknown" ? null : quotedWords(check.accessWords);
        if (words) set.accessNote = words;
      }

      const corrections = { ...(check.corrections ?? {}) };
      const origin = coordsOrigin(corrections.coordsFrom);
      const unstated = /not stated by the operator/i.test(String(corrections.coordsFrom ?? ""));
      if (origin === "federal") {
        // Drop the placeholder pin; the build then takes the reviewed federal record's point.
        set.lat = null;
        set.lng = null;
        set.coordsFrom = null;
      } else if (origin === "geocoder") {
        // The build geocodes the corrected street itself, so the point's origin stays honest.
        set.lat = null;
        set.lng = null;
        set.coordsFrom = null;
      } else if (origin && typeof corrections.lat === "number" && typeof corrections.lng === "number") {
        set.lat = corrections.lat;
        set.lng = corrections.lng;
        set.coordsFrom = origin;
      } else if (check.coords === "placeholder") {
        set.coordsFrom = "city";
      }
      // A street the operator does not publish stays off the record; the federal record shows it.
      if (typeof corrections.street === "string" && !unstated) set.street = corrections.street;
      for (const field of [
        "chargers",
        "opened",
        "expected",
        "state",
        "name",
        "host",
        "pullThrough",
        "trailerNote",
      ]) {
        if (field in corrections) set[field] = corrections[field];
      }
      if (typeof corrections.city === "string" && !unstated) set.city = corrections.city;

      // A checker may cite the local federal snapshot, which has no web address; the federal ids carry that.
      const added = (check.addedSources ?? [])
        .filter((source) => /^https?:\/\//.test(String(source?.url ?? "")) && source?.quote)
        .map((source) => ({ ...source, kind: SOURCE_KIND[String(source.kind)] ?? source.kind }));
      if (added.length) {
        const own = Array.isArray(raw.sources) ? (raw.sources as Source[]) : [];
        const seen = new Set(own.map((source) => `${source.url}|${source.quote}`));
        set.sources = [...own, ...added.filter((source) => !seen.has(`${source.url}|${source.quote}`))];
      }

      if (Object.keys(set).length) entry.set = set;
      entry.federalIds = [...new Set(check.federalIds ?? [])].sort((a, b) => a - b);
      entry.federalReviewed = true;
      const notes = [
        check.federalNote,
        check.correctionWords,
        check.access === "unknown" ? check.accessWords : null,
      ]
        .map((note) => note?.trim())
        .filter(Boolean);
      if (notes.length) entry.note = notes.join(" | ");
    }
  }

  const duplicatesFile = path.join(CHECKS_DIR, "duplicates.json");
  let merged = 0;
  if (existsSync(duplicatesFile)) {
    for (const group of readJson(duplicatesFile) as DuplicateGroup[]) {
      if (group.sameSite !== true || !group.keep) continue;
      for (const member of group.records) {
        if (member.file === group.keep.file && member.index === group.keep.index) continue;
        const entry = touch(slugOf(member.file, member.index));
        if (entry.drop) continue;
        entry.drop = true;
        entry.reason = `same site as ${slugOf(group.keep.file, group.keep.index)}${group.why ? `: ${group.why}` : ""}`;
        entry.file = member.file;
        merged += 1;
      }
    }
  }

  const decisionsFile = path.join(CHECKS_DIR, "decisions.json");
  let decided = 0;
  if (existsSync(decisionsFile)) {
    for (const [slug, decision] of Object.entries(readJson(decisionsFile) as Record<string, ReviewEntry>)) {
      const entry = touch(slug);
      const { set, note, ...rest } = decision;
      Object.assign(entry, rest);
      // The checker's note stays; a person's reason is added after it.
      if (note) entry.note = entry.note ? `${entry.note} | ${note}` : note;
      if (set) entry.set = { ...(entry.set ?? {}), ...set };
      if (rest.drop === false) {
        delete entry.drop;
        delete entry.reason;
        delete entry.file;
      }
      decided += 1;
    }
  }

  writeJson(REVIEW_FILE, sortedObject(review));
  console.log(
    `${checkFiles.length} check files: ${kept} kept, ${dropped} dropped; ${merged} dropped as duplicates; ${decided} decisions applied. Now run npm run hubs.`,
  );
}

main();
