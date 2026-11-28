/**
 * Pulls DC fast-charging station records from the federal Alternative Fuels
 * Data Center (AFDC) API and slims them to the site's own shape.
 *
 * Only the daily refresh and `npm run seed` call this; pages never do. The key
 * is passed in, kept out of every log line and error message, and the raw
 * response (about 72 MB of JSON for the public pull) is dropped as soon as it
 * is slimmed.
 */
import { slimStations, type RawStation } from "./slim";
import type { Dataset, Station } from "./types";

export const AFDC_ENDPOINT = "https://developer.nlr.gov/api/alt-fuel-stations/v1.json";
export const AFDC_SOURCE = "U.S. Department of Energy, Alternative Fuels Data Center";

export type AfdcAccess = "public" | "private";

export interface FetchOptions {
  apiKey: string;
  /** Attempts after the first one, for 429, 5xx and network errors. Default 2. */
  retries?: number;
  /** Per attempt, in milliseconds. Default 120 seconds. */
  timeoutMs?: number;
  /** First backoff in milliseconds, doubled on each retry. Default 2 seconds. */
  backoffMs?: number;
  /**
   * Epoch milliseconds by which every attempt must be over, waits included.
   * Each attempt's timeout shrinks to fit, and a retry that would not get at
   * least 15 seconds is skipped. Used by the refresh to stay inside the
   * function's time limit; unset means no overall limit.
   */
  deadline?: number;
  fetch?: (url: string, init?: RequestInit) => Promise<Response>;
  sleep?: (ms: number) => Promise<void>;
  /** Epoch milliseconds, for the deadline. */
  clock?: () => number;
}

/** The shortest attempt worth starting before the deadline. */
const MIN_ATTEMPT_MS = 15_000;

/** A failed AFDC pull. The message never contains the API key. */
export class AfdcError extends Error {
  constructor(
    message: string,
    readonly status: number | null = null,
  ) {
    super(message);
    this.name = "AfdcError";
  }
}

/** The request URL for one access level. Contains the key, so never log it. */
export function afdcUrl(apiKey: string, access: AfdcAccess): string {
  const params = new URLSearchParams({
    api_key: apiKey,
    fuel_type: "ELEC",
    country: "US",
    limit: "all",
    status: "E,P,T",
    ev_charging_level: "dc_fast",
    access,
  });
  // The API expects literal commas in the status list.
  return `${AFDC_ENDPOINT}?${params.toString().replaceAll("%2C", ",")}`;
}

/** Replaces every occurrence of the key, so text from the server can be shown safely. */
export function redact(text: string, apiKey: string): string {
  return apiKey ? text.split(apiKey).join("[key]").split(encodeURIComponent(apiKey)).join("[key]") : text;
}

/** Snapshot date in YYYY-MM-DD, US Pacific, for an ISO timestamp. */
export function snapshotDate(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(new Date(iso));
}

function retryable(status: number): boolean {
  return status === 429 || status >= 500;
}

function retryAfterMs(response: Response): number | null {
  const header = response.headers.get("retry-after");
  if (!header) return null;
  const seconds = Number(header);
  if (Number.isFinite(seconds)) return Math.min(seconds, 120) * 1000;
  const date = Date.parse(header);
  return Number.isFinite(date) ? Math.min(Math.max(date - Date.now(), 0), 120_000) : null;
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function isTimeout(error: unknown): boolean {
  return error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
}

/** Fetches and slims every DC fast record for one access level. */
export async function fetchStations(access: AfdcAccess, options: FetchOptions): Promise<Station[]> {
  const { apiKey, retries = 2, timeoutMs = 120_000, backoffMs = 2_000, deadline } = options;
  if (!apiKey) throw new AfdcError("AFDC_API_KEY is not set.");
  const doFetch = options.fetch ?? fetch;
  const sleep = options.sleep ?? defaultSleep;
  const clock = options.clock ?? Date.now;
  const label = `AFDC ${access} pull`;
  const message = (error: unknown) => redact(error instanceof Error ? error.message : String(error), apiKey);

  let lastError: AfdcError | null = null;
  let waitHint: number | null = null;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    if (attempt > 0) {
      const wait = waitHint ?? backoffMs * 2 ** (attempt - 1);
      if (deadline !== undefined && clock() + wait + MIN_ATTEMPT_MS > deadline) {
        throw new AfdcError(`${lastError?.message ?? `${label} failed.`} No time was left to retry.`, lastError?.status);
      }
      await sleep(wait);
    }
    waitHint = null;
    const budget = deadline === undefined ? timeoutMs : Math.min(timeoutMs, deadline - clock());
    if (budget < MIN_ATTEMPT_MS && deadline !== undefined) {
      throw new AfdcError(`${label} did not start: the refresh ran out of time.`);
    }
    const seconds = `${Math.round(budget / 1000)} s`;

    let response: Response;
    try {
      response = await doFetch(afdcUrl(apiKey, access), {
        headers: { accept: "application/json" },
        signal: AbortSignal.timeout(budget),
        cache: "no-store",
      });
    } catch (error) {
      lastError = new AfdcError(`${label} failed: ${isTimeout(error) ? `timed out after ${seconds}` : message(error)}.`);
      continue;
    }

    if (!response.ok) {
      const body = redact((await response.text().catch(() => "")).slice(0, 300), apiKey).trim();
      lastError = new AfdcError(
        `${label} returned HTTP ${response.status}${body ? `: ${body}` : "."}`,
        response.status,
      );
      if (!retryable(response.status)) throw lastError;
      waitHint = retryAfterMs(response);
      continue;
    }

    // The timeout signal also covers reading the body, which is most of the time.
    let payload: unknown;
    try {
      payload = await response.json();
    } catch (error) {
      lastError = new AfdcError(
        error instanceof SyntaxError
          ? `${label} sent a body that is not JSON: ${message(error)}`
          : `${label} failed while reading the answer: ${isTimeout(error) ? `timed out after ${seconds}` : message(error)}.`,
      );
      continue;
    }
    const raw = (payload as { fuel_stations?: unknown } | null)?.fuel_stations;
    if (!Array.isArray(raw)) throw new AfdcError(`${label} has no fuel_stations list.`);
    payload = undefined;
    return slimStations(raw as RawStation[]);
  }
  throw lastError ?? new AfdcError(`${label} failed.`);
}

/**
 * Pulls public and private DC fast sites, one after the other so only one
 * raw response is in memory at a time, and returns a complete snapshot.
 */
export async function fetchDataset(options: FetchOptions & { now?: () => Date }): Promise<Dataset> {
  const fetchedAt = (options.now?.() ?? new Date()).toISOString();
  const publicSites = await fetchStations("public", options);
  const privateSites = await fetchStations("private", options);
  const byId = new Map<number, Station>();
  for (const station of [...publicSites, ...privateSites]) if (!byId.has(station.id)) byId.set(station.id, station);
  return {
    fetchedAt,
    date: snapshotDate(fetchedAt),
    source: AFDC_SOURCE,
    stations: [...byId.values()].sort((a, b) => a.id - b.id),
  };
}
