import "server-only";
/**
 * The bundled census places (public/places.json), for the server only: it is
 * imported rather than read from disk so it ships with every function that
 * needs it, as lib/hubs/load.ts does with the hub list. The browser gets the
 * small index of places near a hub through /search-index.json instead.
 */
import placesJson from "@/public/places.json";
import type { PlacesPayload } from "../finder/places";
import type { LatLng } from "../geo/distance";
import { findPlace, placesNear, slugIndex, type NearPlace } from "./places";
import type { Hub } from "./types";

const PLACES = placesJson as unknown as PlacesPayload;

let bySlug: Map<string, number> | undefined;

/** The place a slug names anywhere in the country, or null. */
export function placeBySlug(slug: string): NearPlace | null {
  bySlug ??= slugIndex(PLACES);
  return findPlace(PLACES, slug, bySlug);
}

/** The places within 50 miles of a hub with a point. */
export function placesNearHubs(hubs: readonly Hub[]): PlacesPayload {
  const points = hubs.flatMap((hub): LatLng[] =>
    hub.lat !== null && hub.lng !== null ? [{ lat: hub.lat, lng: hub.lng }] : [],
  );
  return placesNear(PLACES, points);
}
