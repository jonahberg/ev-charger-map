/**
 * Place search over the U.S. Census Bureau gazetteer, bundled with the site
 * (public/places.json and public/places-zip.json, written by
 * scripts/build-places.ts), so search works without any outside geocoder.
 */

/** Cities, towns and census-designated places, largest land area first. */
export interface PlacesPayload {
  source: string;
  /** Names joined with "|". */
  names: string;
  /** Two-letter state codes, two characters per place. */
  states: string;
  /** Hundredths of a degree. */
  lat: number[];
  lng: number[];
  /** One digit per place: a zoom level to show it at, minus 4. */
  zoom: string;
}

/** ZIP Code Tabulation Areas, by code. Codes and coordinates are stored as differences from the one before. */
export interface ZipPayload {
  source: string;
  zip: number[];
  lat: number[];
  lng: number[];
  zoom: string;
}

export interface Place {
  /** "place:12" or "zip:93308". */
  key: string;
  label: string;
  lat: number;
  lng: number;
  zoom: number;
}

const SUFFIXES = [
  " city and borough",
  " consolidated government",
  " metropolitan government",
  " unified government",
  " metro government",
  " urban county",
  " zona urbana",
  " municipality",
  " corporation",
  " comunidad",
  " borough",
  " village",
  " town",
  " city",
  " CDP",
];

/**
 * Gazetteer names carry the kind of place: "Abbeville city", "Abanda CDP",
 * "Indianapolis city (balance)". Strips that, and only that: "Carson City"
 * and "Princeton" have none, so they stay as they are.
 */
export function cleanPlaceName(name: string): string {
  let clean = name.trim().replace(/ \(balance\)$/, "");
  for (const suffix of SUFFIXES) {
    if (clean.endsWith(suffix) && clean.length > suffix.length) {
      clean = clean.slice(0, -suffix.length);
      break;
    }
  }
  return clean;
}

/**
 * A zoom level that shows a place of this land area with room around it,
 * assuming a map about 800 pixels wide, between 6 and 12.
 */
export function zoomForArea(areaSqMi: number, lat: number): number {
  const diameterM = Math.sqrt(Math.max(areaSqMi, 0) * 2.59e6);
  const spanM = Math.max(diameterM * 3, 30_000);
  const zoom = Math.log2((40_075_016 * Math.cos((lat * Math.PI) / 180) * 800) / (512 * spanM));
  return Math.min(12, Math.max(6, Math.round(zoom)));
}

/** Lowercase, without accents or punctuation, single spaces. */
export function fold(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export interface PlaceIndex {
  names: string[];
  folded: string[];
  states: string[];
  lat: number[];
  lng: number[];
  zoom: number[];
}

export function decodePlaces(payload: PlacesPayload): PlaceIndex {
  const names = payload.names.split("|");
  return {
    names,
    folded: names.map(fold),
    states: names.map((_, index) => payload.states.slice(index * 2, index * 2 + 2)),
    lat: payload.lat.map((value) => value / 100),
    lng: payload.lng.map((value) => value / 100),
    zoom: [...payload.zoom].map((digit) => Number(digit) + 4),
  };
}

export interface ZipIndex {
  zips: string[];
  lat: number[];
  lng: number[];
  zoom: number[];
}

export function decodeZips(payload: ZipPayload): ZipIndex {
  const zips: string[] = [];
  const lat: number[] = [];
  const lng: number[] = [];
  let zip = 0;
  let y = 0;
  let x = 0;
  for (let index = 0; index < payload.zip.length; index += 1) {
    zip += payload.zip[index];
    y += payload.lat[index];
    x += payload.lng[index];
    zips.push(String(zip).padStart(5, "0"));
    lat.push(y / 100);
    lng.push(x / 100);
  }
  return { zips, lat, lng, zoom: [...payload.zoom].map((digit) => Number(digit) + 4) };
}

/** Splits "Springfield, IL" or "springfield il" into a name and a state code. */
export function parsePlaceQuery(
  query: string,
  stateCodes: ReadonlySet<string>,
  stateNames: ReadonlyMap<string, string>,
): { name: string; state: string | null } {
  const comma = query.lastIndexOf(",");
  if (comma > 0) {
    const tail = fold(query.slice(comma + 1));
    const state = stateCodes.has(tail.toUpperCase()) ? tail.toUpperCase() : (stateNames.get(tail) ?? null);
    if (state) return { name: fold(query.slice(0, comma)), state };
  }
  const folded = fold(query);
  const words = folded.split(" ");
  const last = words[words.length - 1];
  if (words.length > 1 && last.length === 2 && stateCodes.has(last.toUpperCase())) {
    return { name: words.slice(0, -1).join(" "), state: last.toUpperCase() };
  }
  return { name: folded, state: null };
}

/**
 * Places whose name starts with the query come first, then places with a word
 * that starts with it; within each, larger places first (the index's order).
 */
export function searchPlaces(
  index: PlaceIndex,
  query: { name: string; state: string | null },
  limit: number,
): Place[] {
  const needle = query.name;
  if (!needle) return [];
  const prefix: number[] = [];
  const word: number[] = [];
  const wordNeedle = ` ${needle}`;
  // A city and a census-designated place can share a name and state; show the larger once.
  const seen = new Set<string>();
  for (let i = 0; i < index.folded.length && prefix.length < limit; i += 1) {
    if (query.state && index.states[i] !== query.state) continue;
    const name = index.folded[i];
    const isPrefix = name.startsWith(needle);
    if (!isPrefix && (word.length >= limit || !` ${name}`.includes(wordNeedle))) continue;
    const label = `${name}|${index.states[i]}`;
    if (seen.has(label)) continue;
    seen.add(label);
    (isPrefix ? prefix : word).push(i);
  }
  return [...prefix, ...word].slice(0, limit).map((i) => ({
    key: `place:${i}`,
    label: `${index.names[i]}, ${index.states[i]}`,
    lat: index.lat[i],
    lng: index.lng[i],
    zoom: index.zoom[i],
  }));
}

/** ZIP codes that start with the digits typed, in numeric order. */
export function searchZips(index: ZipIndex, digits: string, limit: number): Place[] {
  if (!/^\d{1,5}$/.test(digits)) return [];
  let low = 0;
  let high = index.zips.length;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (index.zips[mid] < digits) low = mid + 1;
    else high = mid;
  }
  const results: Place[] = [];
  for (let i = low; i < index.zips.length && results.length < limit; i += 1) {
    if (!index.zips[i].startsWith(digits)) break;
    results.push({
      key: `zip:${index.zips[i]}`,
      label: `ZIP code ${index.zips[i]}`,
      lat: index.lat[i],
      lng: index.lng[i],
      zoom: index.zoom[i],
    });
  }
  return results;
}
