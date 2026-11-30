import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { STATE_NAMES } from "@/lib/data/labels";
import type { PlacesPayload } from "@/lib/finder/places";
import {
  findPlace,
  isPlaceSlug,
  placeSlug,
  placesNear,
  searchNearPlaces,
  slugIndex,
} from "@/lib/hubs/places";

/** Largest first, as the gazetteer file is. */
const payload: PlacesPayload = {
  source: "test",
  names: "Springfield|Los Angeles|Springfield|East Los Angeles|Fresno|Springfield",
  states: "ILCACACACAIL",
  lat: [3980, 3402, 3500, 3402, 3674, 3990],
  lng: [-8964, -11841, -11900, -11817, -11979, -8960],
  zoom: "666666",
};

describe("place slugs", () => {
  it("are the folded name and the state", () => {
    expect(placeSlug("Los Angeles", "CA")).toBe("los-angeles-ca");
    expect(placeSlug("La Cañada Flintridge", "CA")).toBe("la-canada-flintridge-ca");
    expect(placeSlug("St. Louis", "MO")).toBe("st-louis-mo");
    expect(isPlaceSlug("los-angeles-ca")).toBe(true);
    expect(isPlaceSlug("los angeles")).toBe(false);
    expect(isPlaceSlug("../ca")).toBe(false);
  });

  it("go to the larger place when two share one", () => {
    const index = slugIndex(payload);
    expect(index.get("springfield-il")).toBe(0);
    expect(findPlace(payload, "springfield-il", index)).toMatchObject({ lat: 39.8, lng: -89.64 });
    expect(findPlace(payload, "nowhere-ca")).toBeNull();
  });
});

describe("places near hubs", () => {
  it("keeps the places within 50 miles of a point, one per slug, in the file's order", () => {
    const near = placesNear(payload, [{ lat: 34.05, lng: -118.25 }]);
    expect(near.names).toBe("Los Angeles|East Los Angeles");
    expect(near.states).toBe("CACA");
    expect(near.zoom).toBe("66");
  });

  it("never keeps a smaller place under a slug the larger one holds elsewhere", () => {
    // The second Springfield, IL lies near the point, but the larger one owns the slug and does not.
    const near = placesNear(payload, [{ lat: 39.95, lng: -89.6 }], 10);
    expect(near.lat).toEqual([]);
    expect(placesNear(payload, [{ lat: 39.85, lng: -89.6 }], 10).lat).toEqual([3980]);
  });

  it("finds a city by its name, with or without its state", () => {
    const near = placesNear(payload, [
      { lat: 34.05, lng: -118.25 },
      { lat: 36.74, lng: -119.78 },
    ]);
    expect(searchNearPlaces(near, "Los Angeles", STATE_NAMES).map((place) => place.slug)).toEqual([
      "los-angeles-ca",
      "east-los-angeles-ca",
    ]);
    expect(searchNearPlaces(near, "fresno, california", STATE_NAMES)[0]).toMatchObject({
      slug: "fresno-ca",
      name: "Fresno",
      state: "CA",
    });
    expect(searchNearPlaces(near, "TX", STATE_NAMES)).toEqual([]);
    expect(searchNearPlaces(near, "f", STATE_NAMES)).toEqual([]);
  });

  it("covers Los Angeles and Fresno in the real file, and stays small", () => {
    const all = JSON.parse(
      readFileSync(path.join(process.cwd(), "public", "places.json"), "utf8"),
    ) as PlacesPayload;
    const near = placesNear(all, [
      { lat: 33.99, lng: -118.25 },
      { lat: 36.7, lng: -119.75 },
    ]);
    expect(findPlace(near, "los-angeles-ca")).not.toBeNull();
    expect(findPlace(near, "fresno-ca")).not.toBeNull();
    expect(near.lat.length).toBeLessThan(all.lat.length / 10);
  });
});
