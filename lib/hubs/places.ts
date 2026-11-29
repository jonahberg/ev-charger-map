/**
 * Places a reader can ask for hubs near: U.S. Census places (cities, towns and
 * census-designated places) from the bundled gazetteer, each with a slug such
 * as "los-angeles-ca". Pure, so the browser and the API share every rule; the
 * server reads the file in ./place-index.ts.
 *
 * A hub is near a place when its point lies within NEAR_MILES of the place's
 * point in a straight line. A hub placed at its city's center counts by that
 * point.
 */
import { decodePlaces, fold, parsePlaceQuery, searchPlaces, type PlacesPayload } from "../finder/places";
import { distanceMiles, type LatLng } from "../geo/distance";

export const NEAR_MILES = 50;

export interface NearPlace {
  slug: string;
  /** "Los Angeles". */
  name: string;
  /** Two-letter state code. */
  state: string;
  lat: number;
  lng: number;
}

/** "Los Angeles", "CA" -> "los-angeles-ca". */
export function placeSlug(name: string, state: string): string {
  return `${fold(name).replace(/ /g, "-")}-${state.toLowerCase()}`;
}

/** A place slug is lower-case letters, digits and single hyphens, ending in a state code. */
export function isPlaceSlug(value: string): boolean {
  return /^[a-z0-9]+(-[a-z0-9]+)*-[a-z]{2}$/.test(value);
}

const stateAt = (payload: PlacesPayload, index: number) => payload.states.slice(index * 2, index * 2 + 2);

function placeAt(payload: PlacesPayload, names: readonly string[], index: number): NearPlace {
  const state = stateAt(payload, index);
  return {
    slug: placeSlug(names[index], state),
    name: names[index],
    state,
    lat: payload.lat[index] / 100,
    lng: payload.lng[index] / 100,
  };
}

/**
 * The index of each slug's place. The file lists places largest first, so
 * when two places share a slug (a city and a census-designated place of one
 * name in one state), the larger keeps it.
 */
export function slugIndex(payload: PlacesPayload): Map<string, number> {
  const names = payload.names.split("|");
  const bySlug = new Map<string, number>();
  names.forEach((name, index) => {
    const slug = placeSlug(name, stateAt(payload, index));
    if (!bySlug.has(slug)) bySlug.set(slug, index);
  });
  return bySlug;
}

/** The place a slug names, or null. */
export function findPlace(
  payload: PlacesPayload,
  slug: string,
  bySlug: Map<string, number> = slugIndex(payload),
): NearPlace | null {
  const index = bySlug.get(slug);
  return index === undefined ? null : placeAt(payload, payload.names.split("|"), index);
}

/** Degrees of latitude in NEAR_MILES, with room: a cheap test before the exact distance. */
const LAT_SPAN = NEAR_MILES / 69 + 0.05;

function withinReach(place: LatLng, points: readonly LatLng[], miles: number): boolean {
  for (const point of points) {
    if (Math.abs(point.lat - place.lat) > LAT_SPAN) continue;
    if (distanceMiles(place, point) <= miles) return true;
  }
  return false;
}

/**
 * The places within `miles` of any of the points, one per slug, in the file's
 * order: the small index the browser searches instead of the whole file.
 */
export function placesNear(
  payload: PlacesPayload,
  points: readonly LatLng[],
  miles = NEAR_MILES,
): PlacesPayload {
  const names = payload.names.split("|");
  const keep: number[] = [];
  for (const index of slugIndex(payload).values()) {
    if (withinReach({ lat: payload.lat[index] / 100, lng: payload.lng[index] / 100 }, points, miles)) {
      keep.push(index);
    }
  }
  keep.sort((a, b) => a - b);
  return {
    source: payload.source,
    names: keep.map((index) => names[index]).join("|"),
    states: keep.map((index) => stateAt(payload, index)).join(""),
    lat: keep.map((index) => payload.lat[index]),
    lng: keep.map((index) => payload.lng[index]),
    zoom: keep.map((index) => payload.zoom[index]).join(""),
  };
}

/**
 * Places whose name starts with what was typed, then places with a word that
 * starts with it, larger first: "Los Angeles" finds Los Angeles and East Los
 * Angeles, "fresno ca" finds Fresno. Each comes with its slug.
 */
export function searchNearPlaces(
  payload: PlacesPayload,
  query: string,
  stateNames: Record<string, string>,
  limit = 5,
): NearPlace[] {
  const codes = new Set(Object.keys(stateNames));
  const names = new Map(Object.entries(stateNames).map(([code, name]) => [fold(name), code]));
  const parsed = parsePlaceQuery(query, codes, names);
  if (parsed.name.length < 2) return [];
  const index = decodePlaces(payload);
  return searchPlaces(index, parsed, limit).map((place) => {
    const at = Number(place.key.slice("place:".length));
    return {
      slug: placeSlug(index.names[at], index.states[at]),
      name: index.names[at],
      state: index.states[at],
      lat: index.lat[at],
      lng: index.lng[at],
    };
  });
}
