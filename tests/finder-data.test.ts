import { describe, expect, it } from "vitest";
import {
  contextStations,
  decodeContext,
  encodeContext,
  encodeContextNames,
  withNames,
} from "@/lib/finder/context";
import { csvField, exportFileName, toCsv, toGeoJson } from "@/lib/finder/export";
import {
  cleanPlaceName,
  decodePlaces,
  decodeZips,
  parsePlaceQuery,
  searchPlaces,
  searchZips,
  zoomForArea,
} from "@/lib/finder/places";
import { site, station } from "./finder-fixtures";

describe("CSV export", () => {
  it("neutralises text that a spreadsheet would run as a formula", () => {
    for (const start of ["=", "+", "-", "@", "\t", "\r"]) {
      const value = `${start}HYPERLINK("http://example.com")`;
      const field = csvField(value, false);
      const unquoted = field.startsWith('"') ? field.slice(1, -1).replace(/""/g, '"') : field;
      expect(unquoted).toBe(`'${value}`);
    }
    const csv = toCsv([site({ id: 1, name: "=SUM(A1:A9)", city: "-Reno" })]);
    expect(csv.split("\r\n")[1]).toContain(",'=SUM(A1:A9),'-Reno,");
  });

  it("leaves numbers, including negative longitudes, as numbers", () => {
    expect(csvField(-119.07412, true)).toBe("-119.07412");
    const line = toCsv([site({ id: 42, lat: 35.46767, lng: -119.07412, maxKw: 0 })]).split("\r\n")[1];
    expect(line.startsWith("42,")).toBe(true);
    expect(line).toContain(",35.46767,-119.07412,");
    expect(line).toContain(",Medium-duty,Open,,4,CCS,WattEV,");
  });

  it("quotes commas, quotes and line breaks", () => {
    expect(csvField('Pilot, "Flying J"', false)).toBe('"Pilot, ""Flying J"""');
    expect(csvField("Line one\nline two", false)).toBe('"Line one\nline two"');
    expect(csvField(null, false)).toBe("");
  });

  it("writes a header and one line per site", () => {
    const csv = toCsv([site({ id: 1 }), site({ id: 2, connectors: ["CCS", "NACS"] })]);
    const lines = csv.trimEnd().split("\r\n");
    expect(lines[0]).toBe(
      "afdc_id,name,city,state,latitude,longitude,vehicle_class,status,max_power_kw,dc_fast_ports,connectors,network,afdc_url",
    );
    expect(lines).toHaveLength(3);
    expect(lines[2]).toContain("CCS; NACS");
  });

  it("writes GeoJSON points in longitude, latitude order", () => {
    const geojson = toGeoJson([site({ id: 9, lat: 40, lng: -100 })]);
    expect(geojson.features[0].geometry.coordinates).toEqual([-100, 40]);
    expect(geojson.features[0].properties.afdc_url).toBe("https://afdc.energy.gov/stations#/station/9");
    expect(exportFileName("2026-11-27", "geojson")).toBe("chargefleet-sites-2026-11-27.geojson");
  });
});

describe("context arrays", () => {
  const stations = [
    station({
      id: 30,
      vehicleClass: "LD",
      status: "P",
      maxKw: 350,
      ports: 8,
      connectors: ["CCS", "NACS"],
      network: "TESLA",
    }),
    station({ id: 12, vehicleClass: null, status: "T", lat: 45.12345, lng: -122.98765, state: "OR" }),
    station({ id: 20, vehicleClass: "HD" }),
    station({ id: 21, vehicleClass: "LD", access: "private" }),
  ];

  it("keeps public sites not marked for trucks, sorted by id", () => {
    expect(contextStations(stations).map((s) => s.id)).toEqual([12, 30]);
  });

  it("round-trips through the compact arrays", () => {
    const kept = contextStations(stations);
    const payload = encodeContext("2026-11-27", kept);
    expect(payload.id).toEqual([12, 18]);
    const decoded = decodeContext(JSON.parse(JSON.stringify(payload)));
    expect(decoded[0]).toMatchObject({
      id: 12,
      status: "T",
      vehicleClass: null,
      lat: 45.1235,
      lng: -122.9876,
      state: "OR",
      network: null,
      name: null,
      truck: false,
    });
    expect(decoded[1]).toMatchObject({
      id: 30,
      status: "P",
      vehicleClass: "LD",
      maxKw: 350,
      ports: 8,
      connectors: ["CCS", "NACS"],
      network: "TESLA",
    });
    const named = withNames(decoded, encodeContextNames("2026-11-27", kept), "2026-11-27");
    expect(named.map((s) => s.name)).toEqual(["Station 12", "Station 30"]);
    expect(withNames(decoded, encodeContextNames("2026-11-26", kept), "2026-11-27")[0].name).toBeNull();
  });
});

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
