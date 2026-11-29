/**
 * One-time converter: turns the 27 eligible rows of the November 28, 2026
 * audit table (data/hubs/research/audit/q3_known_hubs_lookup.csv) into
 * researcher-shaped records, so the site has real hubs before the research
 * files land.
 *
 *   PATH=/opt/homebrew/bin:$PATH npx tsx scripts/seed-hubs-from-audit.ts
 *
 * Writes data/hubs/research/00-audit-seed.json and adds the audit's federal
 * review to data/hubs/research/review.json (other entries are kept). The
 * quotes are the audit's summaries of each source, not the source's words;
 * any researcher record for the same hub replaces its seed record.
 *
 * Status, access and chargers are read by hand from each row's
 * operator_status, operator_access and operator_detail (the table below), not
 * parsed, because the summaries mix ranges, plans and Level 2 counts.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import type { ReviewEntry } from "../lib/hubs/build";
import { hubSlug } from "../lib/hubs/normalize";
import type { HubAccess, HubChargers, HubSourceKind, HubStatus } from "../lib/hubs/types";
import { RESEARCH_DIR, REVIEW_FILE, readReview, sortedObject, writeJson } from "./hubs-files";

/** The day the audit read every source. */
const AUDIT_DATE = "2026-11-28";
const CSV = path.join(RESEARCH_DIR, "audit", "q3_known_hubs_lookup.csv");
const OUT = path.join(RESEARCH_DIR, "00-audit-seed.json");

/** One row's reading. Fields left out take the row's own value or null. */
interface Reading {
  operator?: string;
  host?: string;
  status: HubStatus;
  opened?: string;
  expected?: string;
  access: HubAccess;
  accessNote?: string;
  chargers: HubChargers[];
  pullThrough?: number | boolean;
  trailerNote?: string;
  kind: HubSourceKind;
  published?: string;
  notes?: string;
}

const c = (count: number | null, connector: HubChargers["connector"], kw: number | null): HubChargers => ({
  count,
  connector,
  kw,
});

const TESLA_AT_PILOT = { operator: "Tesla", host: "Pilot Company" } as const;
const ELECTREK = {
  kind: "press",
  published: "2026-11-18",
  notes: "Electrek reports it live on Tesla's map.",
} as const;

/**
 * By the row's `n`. Where a power is given as a range ("240-360 kW"), kw is the
 * top of it. Level 2 chargers are left out: the federal comparison counts fast
 * ports only.
 */
const READINGS: Record<number, Reading> = {
  1: {
    status: "open",
    access: "any-truck",
    accessNote: "24/7",
    chargers: [c(26, "CCS", 360)],
    kind: "operator-page",
    notes: "The operator says MCS is coming soon.",
  },
  2: {
    status: "open",
    access: "any-truck",
    accessNote: "24/7",
    chargers: [c(54, "CCS", 360), c(6, "MCS", 1200)],
    kind: "operator-page",
  },
  3: { status: "open", access: "reservation", chargers: [c(12, "CCS", 360)], kind: "operator-page" },
  4: {
    status: "open",
    access: "any-truck",
    accessNote: "24/7",
    chargers: [c(47, "CCS", 360), c(3, "MCS", 1200)],
    kind: "operator-page",
  },
  5: {
    status: "open",
    access: "reservation",
    chargers: [c(4, "CCS", 240), c(1, "MCS", null)],
    kind: "operator-page",
  },
  6: {
    status: "open",
    access: "reservation",
    chargers: [c(10, "CCS", 240), c(2, "MCS", null)],
    kind: "operator-page",
  },
  7: {
    status: "open",
    access: "any-truck",
    accessNote: "24/7",
    chargers: [c(15, "CCS", 240), c(7, "MCS", null)],
    kind: "operator-page",
  },
  8: {
    status: "open",
    access: "any-truck",
    accessNote: "24/7",
    chargers: [c(25, "CCS", 240), c(7, "MCS", null)],
    kind: "operator-page",
  },
  9: {
    status: "building",
    access: "unknown",
    chargers: [],
    kind: "operator-page",
    notes: "The operator lists it as under development on the I-10 corridor.",
  },
  10: {
    status: "open",
    access: "any-truck",
    accessNote: "Open 24/7 on the public network",
    chargers: [c(12, "CCS", 400), c(29, "CCS", 240)],
    pullThrough: 12,
    trailerNote: "The 29 chargers at 240 kW are bobtail spaces.",
    kind: "operator-page",
  },
  11: {
    status: "open",
    access: "account",
    accessNote: "Open to select customers",
    chargers: [c(1, null, null)],
    pullThrough: 1,
    kind: "operator-page",
    notes: "The operator says more chargers are coming.",
  },
  13: {
    status: "open",
    opened: "2025-04-17",
    access: "account",
    accessNote: "Private, shared among multiple fleets",
    chargers: [c(20, null, null)],
    pullThrough: true,
    trailerNote: "Pull-through and bobtail stalls.",
    kind: "operator-release",
    notes: "A 7 MW site.",
  },
  14: {
    status: "open",
    opened: "2025-11-14",
    access: "unknown",
    accessNote: "Fleet-oriented and gated; public access not stated",
    chargers: [c(18, null, 350)],
    pullThrough: 18,
    kind: "operator-release",
  },
  15: {
    status: "open",
    access: "reservation",
    chargers: [c(44, "CCS", 360), c(2, "MCS", null)],
    kind: "operator-page",
    notes: "A 9 MW site.",
  },
  20: {
    ...TESLA_AT_PILOT,
    status: "open",
    opened: "2026-10-08",
    access: "maker-network",
    accessNote: "Tesla Semi network",
    chargers: [c(6, "Megacharger", 1200)],
    kind: "host-release",
  },
  21: {
    ...TESLA_AT_PILOT,
    status: "building",
    expected: "2026-10-09",
    access: "maker-network",
    accessNote: "Tesla Semi network",
    chargers: [c(null, "Megacharger", null)],
    kind: "host-release",
    notes: "Pilot's release gave October 9, 2026 as the opening day; no source read since says it opened.",
  },
  22: {
    ...TESLA_AT_PILOT,
    status: "building",
    access: "maker-network",
    accessNote: "Access not stated",
    chargers: [c(null, "Megacharger", null)],
    kind: "host-release",
    notes: "Pilot's release says it is near completion.",
  },
  23: {
    ...TESLA_AT_PILOT,
    status: "building",
    access: "maker-network",
    accessNote: "Access not stated",
    chargers: [c(null, "Megacharger", null)],
    kind: "host-release",
    notes: "Pilot's release says it is near completion.",
  },
  24: {
    status: "open",
    access: "account",
    accessNote: "Shared capacity",
    chargers: [c(26, null, null)],
    kind: "operator-page",
    notes: "Also 35 Level 2 chargers. Serves Class 1 to 8.",
  },
  25: {
    status: "open",
    access: "account",
    accessNote: "Shared capacity",
    chargers: [c(52, null, null)],
    kind: "operator-page",
    notes: "Also 18 Level 2 chargers. Serves Class 1 to 8.",
  },
  28: {
    operator: "Daimler Truck North America and Portland General Electric",
    status: "open",
    access: "any-truck",
    accessNote: "Public",
    chargers: [],
    kind: "utility",
    published: "2020-12-01",
    notes:
      "The source announced up to 9 stations. FreightWaves reported it open on April 21, 2021; its current status is not verified.",
  },
  30: {
    operator: "TravelCenters of America",
    status: "building",
    access: "any-truck",
    accessNote: "Publicly accessible, per the release",
    chargers: [c(4, null, 400)],
    kind: "operator-release",
    published: "2024-07-24",
    notes:
      "The July 2024 release aimed to open in early 2025 and add a 1 MW charger in 2026; its current status is not verified.",
  },
  31: {
    status: "open",
    access: "maker-network",
    accessNote: "Tesla Semi",
    chargers: [c(6, "Megacharger", null)],
    ...ELECTREK,
  },
  32: {
    status: "open",
    access: "maker-network",
    accessNote: "Tesla Semi",
    chargers: [c(6, "Megacharger", null)],
    ...ELECTREK,
  },
  33: {
    status: "open",
    access: "maker-network",
    accessNote: "Tesla Semi",
    chargers: [c(8, "Megacharger", null)],
    ...ELECTREK,
  },
  34: {
    status: "open",
    access: "maker-network",
    accessNote: "Tesla Semi",
    chargers: [c(6, "Megacharger", null)],
    ...ELECTREK,
  },
  35: {
    status: "open",
    access: "maker-network",
    accessNote: "Tesla Semi",
    chargers: [c(8, "Megacharger", null)],
    ...ELECTREK,
  },
};

/** RFC 4180 rows: quoted cells may hold commas and doubled quotes. */
function parseCsv(textIn: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const input = textIn.replace(/\r\n/g, "\n");
  for (let i = 0; i < input.length; i += 1) {
    const char = input[i];
    if (quoted) {
      if (char === '"' && input[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (char === '"') quoted = false;
      else cell += char;
    } else if (char === '"') quoted = true;
    else if (char === ",") {
      row.push(cell);
      cell = "";
    } else if (char === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += char;
  }
  if (cell || row.length) rows.push([...row, cell]);
  const [header, ...body] = rows;
  return body.map((cells) =>
    Object.fromEntries(header.map((name, index) => [name, (cells[index] ?? "").trim()])),
  );
}

function main() {
  const rows = parseCsv(readFileSync(CSV, "utf8")).filter(
    (row) => row.eligible_open_or_under_construction === "yes",
  );
  const review = readReview();
  const records = rows.map((row) => {
    const n = Number(row.n);
    const reading = READINGS[n];
    if (!reading) throw new Error(`Row ${n} (${row.site}) is eligible but has no reading in READINGS.`);
    const operator = reading.operator ?? row.operator;
    const record = {
      name: row.site,
      operator,
      host: reading.host ?? null,
      street: row.street || null,
      city: row.city,
      state: row.state,
      lat: null,
      lng: null,
      coordsFrom: null,
      status: reading.status,
      opened: reading.opened ?? null,
      expected: reading.expected ?? null,
      access: reading.access,
      accessNote: reading.accessNote ?? null,
      chargers: reading.chargers,
      pullThrough: reading.pullThrough ?? null,
      trailerNote: reading.trailerNote ?? null,
      sources: [
        {
          url: row.source_url,
          publisher: row.source_publisher,
          kind: reading.kind,
          published: reading.published ?? null,
          read: AUDIT_DATE,
          supports:
            "status, access and chargers; the quote is the audit summary of this source, not its words",
          quote: row.operator_detail,
        },
      ],
      confidence: reading.kind === "press" ? "reported" : "confirmed",
      notes: reading.notes ?? null,
    };

    // The audit's federal lookup. Only "found" rows name the hub's own record:
    // a "not found (car chargers only)" id is a car site at the same address.
    const found = row.snapshot_outcome.startsWith("found") && row.afdc_id;
    const entry: ReviewEntry = {
      federalReviewed: true,
      federalIds: found ? [Number(row.afdc_id)] : [],
      note: [
        `Audit ${AUDIT_DATE}: ${row.snapshot_outcome}.`,
        row.comparison_note,
        row.afdc_id && !found ? `AFDC ${row.afdc_id} is not this hub.` : "",
      ]
        .filter(Boolean)
        .join(" "),
    };
    review[hubSlug(operator, row.site, row.city)] = {
      ...review[hubSlug(operator, row.site, row.city)],
      ...entry,
    };
    return record;
  });

  writeJson(OUT, {
    note: `Seeded from audit/q3_known_hubs_lookup.csv on ${AUDIT_DATE}. Each quote is the audit's summary of its source, not the source's own words; replace these records with researched ones.`,
    records,
  });
  writeJson(REVIEW_FILE, sortedObject(review));
  const withIds = Object.values(review).filter((entry) => entry.federalIds?.length).length;
  console.log(`Wrote ${records.length} seed records and ${withIds} reviewed federal matches.`);
}

main();
