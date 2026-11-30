/** The bundled census places file's decoder and search (public/places.json, read by the hub build). */
import { describe, expect, it } from "vitest";
import {
  cleanPlaceName,
  decodePlaces,
  decodeZips,
  parsePlaceQuery,
  searchPlaces,
  searchZips,
  zoomForArea,
} from "@/lib/finder/places";

describe("places", () => {
  it("strips the kind of place from gazetteer names, and only that", () => {
    expect(cleanPlaceName("Abbeville city")).toBe("Abbeville");
    expect(cleanPlaceName("Abanda CDP")).toBe("Abanda");
    expect(cleanPlaceName("Carson City")).toBe("Carson City");
    expect(cleanPlaceName("Boise City city")).toBe("Boise City");
    expect(cleanPlaceName("Indianapolis city (balance)")).toBe("Indianapolis");
    expect(cleanPlaceName("Princeton")).toBe("Princeton");
    expect(cleanPlaceName("Louisville/Jefferson County metro government (balance)")).toBe(
      "Louisville/Jefferson County",
    );
    expect(cleanPlaceName("Juneau city and borough")).toBe("Juneau");
    expect(cleanPlaceName("Adjuntas zona urbana")).toBe("Adjuntas");
  });

  it("zooms out for large places and in for small ones", () => {
    expect(zoomForArea(747, 30.3)).toBeLessThan(zoomForArea(3, 30.3));
    expect(zoomForArea(0, 40)).toBeLessThanOrEqual(12);
  });

  const places = decodePlaces({
    source: "test",
    names: "Springfield|Bakersfield|Springfield|Fort Springs|St. Louis",
    states: "ILCAMOWVMO",
    lat: [3980, 3535, 3720, 3770, 3864],
    lng: [-8964, -11904, -9330, -8040, -9024],
    zoom: "66777",
  });
  const codes = new Set(["IL", "CA", "MO", "WV"]);
  const names = new Map([["illinois", "IL"]]);

  it("finds name prefixes first, then word prefixes, larger places first", () => {
    const results = searchPlaces(places, parsePlaceQuery("spring", codes, names), 5);
    expect(results.map((p) => p.label)).toEqual(["Springfield, IL", "Springfield, MO", "Fort Springs, WV"]);
    expect(results[0]).toMatchObject({ lat: 39.8, lng: -89.64, zoom: 10 });
  });

  it("reads a state after a comma or as a trailing code", () => {
    expect(parsePlaceQuery("Springfield, Illinois", codes, names)).toEqual({
      name: "springfield",
      state: "IL",
    });
    expect(
      searchPlaces(places, parsePlaceQuery("springfield mo", codes, names), 5).map((p) => p.label),
    ).toEqual(["Springfield, MO"]);
    expect(searchPlaces(places, parsePlaceQuery("st louis", codes, names), 5)[0].label).toBe("St. Louis, MO");
  });

  it("finds ZIP codes by their leading digits, keeping leading zeros", () => {
    const zips = decodeZips({
      source: "test",
      zip: [601, 1, 92700],
      lat: [1818, 18, 1700],
      lng: [-6675, -42, -5300],
      zoom: "777",
    });
    expect(searchZips(zips, "006", 5).map((p) => p.label)).toEqual(["ZIP code 00601", "ZIP code 00602"]);
    expect(searchZips(zips, "93302", 5)[0]).toMatchObject({ key: "zip:93302", lat: 35.36, lng: -120.17 });
    expect(searchZips(zips, "9", 5)).toHaveLength(1);
    expect(searchZips(zips, "abc", 5)).toEqual([]);
  });
});
