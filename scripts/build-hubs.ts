/**
 * Builds data/hubs/hubs.json, the hub list, from the research files.
 *
 *   PATH=/opt/homebrew/bin:$PATH npm run hubs
 *
 * Reads every data/hubs/research/*.json file of researcher records, the
 * reviewer's decisions in review.json and the geocoder results in
 * geocode.json, then normalizes, dedupes, fills coordinates and validates (see
 * lib/hubs/build.ts). Prints what needs a look and exits non-zero, writing
 * nothing, on any error. Federal points come from the committed snapshot
 * (data/seed/stations.json.gz) and city centers from public/places.json.
 * Run `npm run hubs:geocode` first when records add street addresses.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import type { Dataset } from "../lib/data/types";
import { decodePlaces, fold, type PlacesPayload } from "../lib/finder/places";
import { buildHubs, type Point } from "../lib/hubs/build";
import type { HubList } from "../lib/hubs/types";
import { HUBS_FILE, readGeocode, readResearchFiles, readReview, writeJson } from "./hubs-files";

function federalPoints(): (id: number) => Point | null {
  const file = path.join(process.cwd(), "data", "seed", "stations.json.gz");
  const dataset = JSON.parse(gunzipSync(readFileSync(file)).toString("utf8")) as Dataset;
  const byId = new Map(
    dataset.stations.map((station) => [station.id, { lat: station.lat, lng: station.lng }]),
  );
  return (id) => byId.get(id) ?? null;
}

/** A city's center: the largest census place with exactly this name in this state. */
function cityPoints(): (city: string, state: string) => Point | null {
  const payload = JSON.parse(
    readFileSync(path.join(process.cwd(), "public", "places.json"), "utf8"),
  ) as PlacesPayload;
  const places = decodePlaces(payload);
  const first = new Map<string, Point>();
  places.folded.forEach((name, index) => {
    const key = `${name}|${places.states[index]}`;
    if (!first.has(key)) first.set(key, { lat: places.lat[index], lng: places.lng[index] });
  });
  return (city, state) => first.get(`${fold(city)}|${state}`) ?? null;
}

function main() {
  const files = readResearchFiles();
  const result = buildHubs({
    files,
    review: readReview(),
    geocode: readGeocode(),
    federalPoint: federalPoints(),
    cityPoint: cityPoints(),
  });

  if (result.notices.length) {
    console.log(`${result.notices.length} notices:`);
    for (const notice of result.notices) console.log(`  ${notice}`);
  }
  if (result.errors.length) {
    console.error(`\n${result.errors.length} errors; data/hubs/hubs.json was not written:`);
    for (const error of result.errors) console.error(`  ${error}`);
    process.exit(1);
  }

  const list: HubList = { generated: new Date().toISOString(), hubs: result.hubs };
  writeJson(HUBS_FILE, list);
  const count = (key: string) => result.hubs.filter((hub) => hub.coordsFrom === key).length;
  console.log(
    `\nWrote ${result.hubs.length} hubs from ${files.length} files to data/hubs/hubs.json. ` +
      `Points: ${count("operator")} operator, ${count("geocoder")} geocoder, ${count("federal")} federal, ` +
      `${count("city")} city, ${result.hubs.filter((hub) => hub.coordsFrom === null).length} none.`,
  );
}

main();
