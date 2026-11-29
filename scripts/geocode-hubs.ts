/**
 * Geocodes hub street addresses once, with the U.S. Census Bureau geocoder
 * (public, no key), and keeps the answers in data/hubs/research/geocode.json.
 *
 *   PATH=/opt/homebrew/bin:$PATH npm run hubs:geocode
 *
 * Asks only about records with a street address, no point of their own and no
 * entry in the cache, one request at a time. Misses are cached too, so nothing
 * is asked twice; delete an entry to ask again. Then run `npm run hubs`.
 * Nothing geocodes at run time or during `npm run build`.
 */
import { collectRecords, dedupe, type GeocodeCache } from "../lib/hubs/build";
import { addressKey } from "../lib/hubs/normalize";
import {
  GEOCODE_FILE,
  readGeocode,
  readResearchFiles,
  readReview,
  sortedObject,
  writeJson,
} from "./hubs-files";

const ENDPOINT = "https://geocoding.geo.census.gov/geocoder/locations/onelineaddress";
const PAUSE_MS = 600;

interface CensusResponse {
  result?: {
    addressMatches?: { matchedAddress: string; coordinates: { x: number; y: number } }[];
  };
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function ask(query: string): Promise<{ lat: number; lng: number; matched: string } | null> {
  const url = `${ENDPOINT}?${new URLSearchParams({ address: query, benchmark: "Public_AR_Current", format: "json" })}`;
  for (let attempt = 1; ; attempt += 1) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const body = (await response.json()) as CensusResponse;
      const match = body.result?.addressMatches?.[0];
      // x is longitude, y is latitude.
      return match
        ? { lat: match.coordinates.y, lng: match.coordinates.x, matched: match.matchedAddress }
        : null;
    } catch (error) {
      if (attempt >= 3) throw error;
      await wait(PAUSE_MS * attempt * 2);
    }
  }
}

async function main() {
  const cache: GeocodeCache = readGeocode();
  const review = readReview();
  // Only the records that will be on the list: a seed record a researcher replaced is not asked about.
  const { kept } = dedupe(collectRecords(readResearchFiles(), review).entries, review);
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });

  const wanted = new Map<string, string>();
  for (const { hub } of kept) {
    if (hub.lat !== null || !hub.street) continue;
    const key = addressKey(hub.street, hub.city, hub.state);
    if (key && !(key in cache) && !wanted.has(key))
      wanted.set(key, `${hub.street}, ${hub.city}, ${hub.state}`);
  }
  if (wanted.size === 0) {
    console.log("Every street address is already in data/hubs/research/geocode.json.");
    return;
  }

  let hits = 0;
  for (const [key, query] of wanted) {
    let answer: Awaited<ReturnType<typeof ask>>;
    try {
      answer = await ask(query);
    } catch (error) {
      // Stop here and keep what was learned; a failed request is not a miss.
      writeJson(GEOCODE_FILE, sortedObject(cache));
      throw new Error(`Geocoder failed on "${query}": ${error instanceof Error ? error.message : error}`);
    }
    cache[key] = {
      query,
      lat: answer?.lat ?? null,
      lng: answer?.lng ?? null,
      matched: answer?.matched ?? null,
      asked: today,
    };
    if (answer) hits += 1;
    console.log(`${answer ? "match" : "miss "}  ${query}${answer ? `  ->  ${answer.matched}` : ""}`);
    await wait(PAUSE_MS);
  }
  writeJson(GEOCODE_FILE, sortedObject(cache));
  console.log(`\nAsked ${wanted.size}: ${hits} matched, ${wanted.size - hits} missed. Now run npm run hubs.`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
