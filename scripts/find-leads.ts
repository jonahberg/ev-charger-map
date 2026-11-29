/**
 * The mechanical half of the weekly re-check. Reads every hub's sources again,
 * compares the federal records, asks another organization's list for sites
 * the hub list lacks, and lists stale records. Writes
 * data/hubs/research/leads/latest.json and prints a summary.
 *
 *   PATH=/opt/homebrew/bin:$PATH npm run hubs:leads
 *
 * It changes nothing on the list and makes no judgment: data/hubs/RECHECK.md
 * says what a person (or agent) does with each lead. Safe to run anywhere: a
 * page that is down or blocks readers is recorded as "could not read" and
 * the run still exits zero.
 *
 * The file sits in leads/ rather than beside the research files because the
 * hub build reads every top-level .json in data/hubs/research/ as records.
 * The previous run's file, when present, is what this run compares with.
 */
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import { isStoreConfigured, readLatest, vercelBlobStore } from "../lib/data/store";
import type { Dataset } from "../lib/data/types";
import {
  comparePage,
  federalChanges,
  federalLeads,
  leadCounts,
  matchQuote,
  otherListLeads,
  haystacks,
  pageOutcome,
  stableText,
  staleHubs,
  textHash,
  trackFederal,
  visibleText,
  type DroppedRecord,
  type FetchResult,
  type LeadsFile,
  type OtherLead,
  type OtherSite,
  type PageCheck,
  type QuoteCheck,
  type TriageLedger,
} from "../lib/hubs/leads";
import { normalizeRecord } from "../lib/hubs/normalize";
import type { HubList } from "../lib/hubs/types";
import { HUBS_FILE, RESEARCH_DIR, readResearchFiles, readReview, writeJson } from "./hubs-files";

const LEADS_DIR = path.join(RESEARCH_DIR, "leads");
const LEADS_FILE = path.join(LEADS_DIR, "latest.json");
/** Leads a person already settled, kept by hand (see data/hubs/RECHECK.md). */
const TRIAGED_FILE = path.join(LEADS_DIR, "triaged.json");
/** Another organization's sites in full, for the person or agent doing this run. Git ignores it: its list is not ours to publish. */
const OTHER_LOCAL_FILE = path.join(LEADS_DIR, "other-lists.local.json");

/** A lead from another organization's list, as the committed file may show it: an id and this project's own notes. */
interface PublishedOtherLead {
  id: string;
  nearestHub: OtherLead["nearestHub"];
  alreadyDropped: OtherLead["alreadyDropped"];
  new: boolean;
  triaged: OtherLead["triaged"];
}

/** A stable id that does not carry the other list's words: the same site next week has the same id. */
const leadId = (key: string) => createHash("sha256").update(key).digest("hex").slice(0, 16);

/** A common desktop browser. No name of a person or of this site goes in any request. */
const HEADERS = {
  "user-agent":
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "accept-language": "en-US,en;q=0.9",
};
const TIMEOUT_MS = 20_000;
const PAUSE_MS = 1_500;
const RETRY_PAUSE_MS = 4_000;
/** Bodies beyond this are cut; no source page comes near it. */
const MAX_BODY_CHARS = 8_000_000;

/**
 * Sources not fetched, with why. The federal station API needs a key that only
 * the daily refresh may use, and the federal section checks those records.
 */
const SKIP: { test: (url: URL) => boolean; reason: string }[] = [
  {
    test: (url) => url.hostname === "developer.nlr.gov",
    reason: "the federal station API; the federal records section checks these records",
  },
];

/** CALSTART's public map layer of medium- and heavy-duty charging sites. It states no license: leads only. */
const CALSTART_LAYER =
  "https://services5.arcgis.com/DUEds7wHxhV5Wos2/arcgis/rest/services/NMHD_ZEIM_View_Layer/FeatureServer/4";
/** Only these fields are asked for; the layer also holds contact names and emails, which this project never keeps. */
const CALSTART_FIELDS = [
  "OBJECTID",
  "name",
  "city",
  "state",
  "devstatus",
  "access_type",
  "operating_org",
  "lat",
  "long",
];

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchOnce(url: string): Promise<FetchResult & { finalUrl: string | null }> {
  try {
    const response = await fetch(url, {
      headers: HEADERS,
      redirect: "follow",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const body = (await response.text()).slice(0, MAX_BODY_CHARS);
    return {
      status: response.status,
      contentType: response.headers.get("content-type"),
      body,
      error: null,
      finalUrl: response.url && response.url !== url ? response.url : null,
    };
  } catch (error) {
    const name = error instanceof Error ? error.name : "";
    const message =
      name === "TimeoutError" || name === "AbortError"
        ? `timed out after ${TIMEOUT_MS / 1000} s`
        : `network error: ${error instanceof Error ? (error.cause instanceof Error ? error.cause.message : error.message) : String(error)}`;
    return { status: null, contentType: null, body: "", error: message, finalUrl: null };
  }
}

/** One request, and one retry after a pause when the answer was a timeout, a network error, a 429 or a 5xx. */
async function fetchPage(url: string) {
  const first = await fetchOnce(url);
  const retry = first.status === null || first.status === 429 || first.status >= 500;
  if (!retry) return first;
  await wait(RETRY_PAUSE_MS);
  return fetchOnce(url);
}

function readPrevious(): LeadsFile | null {
  if (!existsSync(LEADS_FILE)) return null;
  try {
    return JSON.parse(readFileSync(LEADS_FILE, "utf8")) as LeadsFile;
  } catch (error) {
    console.warn(
      `Could not read the previous run (${error instanceof Error ? error.message : error}); starting fresh.`,
    );
    return null;
  }
}

/** The settled leads. A broken file stops the run: it is kept by hand, and losing it would reopen every lead. */
function readTriaged(): TriageLedger {
  if (!existsSync(TRIAGED_FILE)) return { federal: {}, calstart: {} };
  const ledger = JSON.parse(readFileSync(TRIAGED_FILE, "utf8")) as Partial<TriageLedger>;
  return { federal: ledger.federal ?? {}, calstart: ledger.calstart ?? {} };
}

/** The newest stored federal snapshot when storage is configured and it is not older than the seed, else the seed. */
async function federalSnapshot(): Promise<{ dataset: Dataset; from: "storage" | "seed" }> {
  const file = path.join(process.cwd(), "data", "seed", "stations.json.gz");
  const seed = JSON.parse(gunzipSync(readFileSync(file)).toString("utf8")) as Dataset;
  if (!isStoreConfigured()) return { dataset: seed, from: "seed" };
  try {
    const latest = await readLatest(vercelBlobStore());
    if (latest && latest.date >= seed.date) return { dataset: latest, from: "storage" };
  } catch (error) {
    console.warn(
      `Stored snapshot unavailable, using the seed: ${error instanceof Error ? error.message : error}`,
    );
  }
  return { dataset: seed, from: "seed" };
}

interface ArcgisPage {
  features?: { attributes: Record<string, unknown> }[];
  exceededTransferLimit?: boolean;
  error?: { message?: string };
}

const textOrNull = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : null);
const numberOrNull = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : null);

async function calstartSites(): Promise<{ sites: OtherSite[] } | { error: string }> {
  const sites: OtherSite[] = [];
  for (let offset = 0, page = 0; page < 20; page += 1) {
    const query = new URLSearchParams({
      where: "fuel_type='Electricity'",
      outFields: CALSTART_FIELDS.join(","),
      returnGeometry: "false",
      orderByFields: "OBJECTID",
      resultOffset: String(offset),
      resultRecordCount: "1000",
      f: "json",
    });
    const result = await fetchPage(`${CALSTART_LAYER}/query?${query}`);
    if (result.status !== 200) return { error: result.error ?? `HTTP ${result.status}` };
    let body: ArcgisPage;
    try {
      body = JSON.parse(result.body) as ArcgisPage;
    } catch {
      return { error: "the answer was not JSON" };
    }
    if (body.error) return { error: body.error.message ?? "the layer answered with an error" };
    const features = body.features ?? [];
    for (const { attributes: a } of features) {
      const name = textOrNull(a.name);
      if (!name) continue;
      sites.push({
        name,
        operator: textOrNull(a.operating_org),
        city: textOrNull(a.city),
        state: textOrNull(a.state),
        status: textOrNull(a.devstatus),
        access: textOrNull(a.access_type),
        lat: numberOrNull(a.lat),
        lng: numberOrNull(a.long),
      });
    }
    if (!body.exceededTransferLimit || features.length === 0) break;
    offset += features.length;
    await wait(PAUSE_MS);
  }
  return { sites };
}

/** Records the build leaves out, with the reviewer's reason. */
function droppedRecords(): DroppedRecord[] {
  const review = readReview();
  const out: DroppedRecord[] = [];
  for (const { file, records } of readResearchFiles()) {
    for (const raw of records) {
      const { hub } = normalizeRecord(raw);
      const entry = review[hub.slug];
      if (!entry?.drop || (entry.file && entry.file !== file)) continue;
      out.push({
        slug: hub.slug,
        name: hub.name,
        operator: hub.operator,
        host: hub.host,
        city: hub.city,
        state: hub.state,
        reason: entry.reason ?? "",
      });
    }
  }
  return out;
}

const pacificDate = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });

async function main() {
  const started = Date.now();
  const today = pacificDate();
  const list = JSON.parse(readFileSync(HUBS_FILE, "utf8")) as HubList;
  const hubs = list.hubs;
  const triaged = readTriaged();
  const previous = readPrevious();
  const previousPages = new Map((previous?.sources.pages ?? []).map((page) => [page.url, page]));

  // Sources: each address once, every quote that cites it checked against it.
  const byUrl = new Map<string, { hub: string; source: number; quote: string }[]>();
  hubs.forEach((hub) =>
    hub.sources.forEach((source, index) => {
      const cites = byUrl.get(source.url) ?? [];
      cites.push({ hub: hub.slug, source: index, quote: source.quote });
      byUrl.set(source.url, cites);
    }),
  );

  const pages: PageCheck[] = [];
  let asked = 0;
  for (const [url, cites] of byUrl) {
    const skip = SKIP.find((rule) => rule.test(new URL(url)));
    const blank = (status: QuoteCheck["status"]): QuoteCheck[] =>
      cites.map((cite) => ({
        hub: cite.hub,
        source: cite.source,
        quoteHash: textHash(cite.quote),
        status,
        pieces: 0,
        found: 0,
        inSourceOnly: 0,
        assembled: 0,
        words: 0,
        wordsFound: 0,
        missing: [],
        last: null,
        flags: [],
      }));
    let page: PageCheck;
    if (skip) {
      page = {
        url,
        outcome: "skipped",
        reason: skip.reason,
        httpStatus: null,
        finalUrl: null,
        textHash: null,
        textChars: null,
        hashDate: null,
        flags: [],
        quotes: blank("not checked"),
      };
    } else {
      if (asked > 0) await wait(PAUSE_MS);
      asked += 1;
      const result = await fetchPage(url);
      const text = result.body ? visibleText(result.body) : "";
      const { outcome, reason } = pageOutcome(result, text);
      const read = outcome === "read";
      const { visible, source } = read ? haystacks(result.body) : { visible: "", source: "" };
      page = {
        url,
        outcome,
        reason,
        httpStatus: result.status,
        finalUrl: result.finalUrl,
        textHash: read ? textHash(stableText(text)) : null,
        textChars: read ? text.length : null,
        hashDate: null,
        flags: [],
        quotes: read
          ? cites.map((cite) => ({
              hub: cite.hub,
              source: cite.source,
              quoteHash: textHash(cite.quote),
              ...matchQuote(cite.quote, visible, source),
              last: null,
              flags: [],
            }))
          : blank("not checked"),
      };
      const mark = read ? "read " : "could not read";
      console.log(`${mark}  ${url}${reason ? `  (${reason})` : ""}`);
    }
    pages.push(comparePage(previousPages.get(url), page, today));
  }

  // Federal records.
  const { dataset, from } = await federalSnapshot();
  const byId = new Map(dataset.stations.map((station) => [station.id, station]));
  const tracked = trackFederal(hubs, byId);
  const previousFederal = previous ? new Set(previous.federal.leads.map((lead) => lead.id)) : null;

  // Another organization's list: leads only.
  const calstart = await calstartSites();
  const previousPublished = (previous?.otherLists[0]?.leads ?? []) as unknown as PublishedOtherLead[];
  const previousOther = previous ? new Set(previousPublished.map((lead) => lead.id)) : null;
  const otherSites = "sites" in calstart ? calstart.sites : [];

  const file: LeadsFile = {
    generated: new Date().toISOString(),
    date: today,
    comparedWith: previous?.date ?? null,
    note:
      "Written by npm run hubs:leads; read by people, never by the hub build. Every entry is a lead to follow " +
      "to the operator's own page (data/hubs/RECHECK.md). CALSTART's sites are leads only: none of their facts " +
      "goes on the list, and this file holds only an id for each (the details are in other-lists.local.json, " +
      "which git ignores).",
    sources: { pages },
    federal: {
      snapshot: { date: dataset.date, from },
      tracked,
      changes: federalChanges(previous?.federal.tracked ?? null, tracked),
      leads: federalLeads(dataset.stations, hubs, previousFederal, triaged.federal),
    },
    otherLists: [
      {
        name: "CALSTART medium- and heavy-duty charging map layer",
        url: CALSTART_LAYER,
        outcome: "sites" in calstart ? "read" : "could-not-read",
        reason: "error" in calstart ? calstart.error : null,
        sites: "sites" in calstart ? calstart.sites.length : null,
        leads: otherListLeads(otherSites, hubs, droppedRecords(), null, {}).map((lead) => {
          const id = leadId(lead.key);
          return {
            ...lead,
            new: previousOther !== null && !previousOther.has(id),
            triaged: triaged.calstart[id] ?? null,
          };
        }),
      },
    ],
    stale: staleHubs(hubs, today),
  };
  // The other list's own words (names, places, statuses) stay in a file git ignores. The committed file
  // carries an id per lead and this project's notes, enough to tell next week which leads are new.
  let publishedLeads: PublishedOtherLead[] = file.otherLists[0].leads.map((lead) => ({
    id: leadId(lead.key),
    nearestHub: lead.nearestHub,
    alreadyDropped: lead.alreadyDropped,
    new: lead.new,
    triaged: lead.triaged,
  }));
  // A run whose list could not be read keeps last week's leads, so they are not lost or marked new next time.
  if ("error" in calstart && previous) {
    publishedLeads = previousPublished.map((lead) => ({
      ...lead,
      new: false,
      triaged: triaged.calstart[lead.id] ?? null,
    }));
  }

  mkdirSync(LEADS_DIR, { recursive: true });
  if ("sites" in calstart) {
    writeJson(OTHER_LOCAL_FILE, {
      generated: file.generated,
      note: "Leads only, never committed and never copied onto the list. Match a lead to latest.json by its id.",
      lists: file.otherLists.map((other) => ({
        name: other.name,
        url: other.url,
        leads: other.leads.map((lead) => ({ id: leadId(lead.key), ...lead })),
      })),
    });
  }
  writeJson(LEADS_FILE, {
    ...file,
    otherLists: [{ ...file.otherLists[0], leads: publishedLeads }],
  });

  const n = leadCounts(file);
  const seconds = Math.round((Date.now() - started) / 1000);
  const other = file.otherLists[0];
  console.log(
    [
      "",
      `Leads for ${today}, ${previous ? `compared with the run of ${previous.date}` : "the first run (nothing to compare with)"}; took ${Math.floor(seconds / 60)} min ${seconds % 60} s.`,
      `Sources: ${n.pages} pages: ${n.read} read, ${n.couldNotRead} could not read, ${n.skipped} skipped.`,
      `  Quotes: ${n.quotes}: ${n.quotesFound} found whole (${n.quotesFoundLoosely} only in page data or in another order), ` +
        `${n.quotesPartial} in part, ${n.quotesMissing} not found, ${n.quotesNotChecked} not checked.`,
      `  Since the last run: ${n.textChanged} pages changed, ${n.quoteLost} lost quote words, ${n.stoppedLoading} stopped loading, ${n.loadsAgain} load again.`,
      `Federal records (snapshot ${dataset.date}, from the ${from === "seed" ? "committed seed" : "stored daily refresh"}): ` +
        `${n.federalChanges} changes on ${n.federalTracked} reviewed records; ${n.federalLeads} leads, ${n.federalLeadsNew} new, ${n.federalLeadsOpen} not yet settled.`,
      `Other lists: ${other.name}: ${other.outcome === "read" ? `${other.sites} electric sites, ${n.otherLeads} leads (${n.otherLeadsNew} new, ${n.otherLeadsDropped} match a dropped record, ${n.otherLeadsOpen} not yet settled)` : `could not read (${other.reason}); last run's leads kept`}.`,
      `Stale records: ${n.stale}.`,
      `Wrote ${path.relative(process.cwd(), LEADS_FILE)}. Next: data/hubs/RECHECK.md.`,
    ].join("\n"),
  );
}

main().catch((error) => {
  // Only a broken repository gets here (no hubs.json, an unreadable seed); a failed fetch never does.
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
