import { describe, expect, it } from "vitest";
import { portGroups, slimStation, slimStations, type RawStation } from "@/lib/data/slim";

const raw: RawStation = {
  id: 347218,
  station_name: "  WattEV - Bakersfield (HWY65) ",
  street_address: "18836 CA-65",
  city: "Bakersfield",
  state: "CA",
  zip: "93308",
  latitude: 35.4676712,
  longitude: -119.0741234,
  ev_network: "WATT_EV",
  status_code: "E",
  access_code: "public",
  maximum_vehicle_class: "HD",
  ev_dc_fast_num: 50,
  ev_connector_types: ["J1772COMBO", "J3271"],
  ev_charging_units: [
    { charging_level: "dc_fast", connectors: { J3271: { power_kw: 1200, port_count: 3 } } },
    { charging_level: "dc_fast", connectors: { J1772COMBO: { power_kw: 360, port_count: 2 } } },
    {
      charging_level: "dc_fast",
      connectors: { J1772COMBO: { power_kw: 360, port_count: 30 }, TESLA: { power_kw: null, port_count: 0 } },
    },
    { charging_level: "dc_fast", connectors: { J1772COMBO: { power_kw: 240, port_count: 15 } } },
    { charging_level: "level_2", connectors: { J1772: { power_kw: 19, port_count: 4 } } },
  ],
  facility_type: "TRUCK_STOP",
  access_days_time: "24 hours daily",
  open_date: "2024-04-01",
  date_last_confirmed: "2024-06-13",
  updated_at: "2026-05-12T17:02:11Z",
  funding_sources: null,
};

describe("portGroups", () => {
  it("adds up identical ports and lists the most powerful first", () => {
    expect(portGroups(raw.ev_charging_units)).toEqual([
      { connector: "MCS", kw: 1200, count: 3 },
      { connector: "CCS", kw: 360, count: 32 },
      { connector: "CCS", kw: 240, count: 15 },
    ]);
  });

  it("ignores Level 2 units and connectors with no ports", () => {
    const groups = portGroups(raw.ev_charging_units);
    expect(groups.some((group) => group.connector === "J1772" || group.connector === "NACS")).toBe(false);
  });

  it("returns nothing for a record without units", () => {
    expect(portGroups(null)).toEqual([]);
  });
});

describe("slimStation", () => {
  it("keeps what the site shows and renames connectors", () => {
    const station = slimStation(raw);
    expect(station).toMatchObject({
      id: 347218,
      name: "WattEV - Bakersfield (HWY65)",
      state: "CA",
      lat: 35.46767,
      lng: -119.07412,
      status: "E",
      access: "public",
      vehicleClass: "HD",
      maxKw: 1200,
      ports: 50,
      connectors: ["MCS", "CCS"],
      opened: "2024-04-01",
      updated: "2026-05-12",
      funding: [],
    });
  });

  it("treats a missing or unknown vehicle class as not reported", () => {
    expect(slimStation({ ...raw, maximum_vehicle_class: null })?.vehicleClass).toBeNull();
    expect(slimStation({ ...raw, maximum_vehicle_class: "XL" })?.vehicleClass).toBeNull();
  });

  it("drops records it cannot place or whose status it does not know", () => {
    expect(slimStation({ ...raw, latitude: Number.NaN })).toBeNull();
    expect(slimStation({ ...raw, latitude: 123 })).toBeNull();
    expect(slimStation({ ...raw, status_code: "X" })).toBeNull();
    expect(slimStation({ ...raw, station_name: "   " })).toBeNull();
  });

  it("counts ports from the units when the record has no total", () => {
    expect(slimStation({ ...raw, ev_dc_fast_num: null })?.ports).toBe(50);
  });
});

describe("slimStations", () => {
  it("removes duplicate ids and sorts by id", () => {
    const stations = slimStations([
      { ...raw, id: 9 },
      { ...raw, id: 3 },
      { ...raw, id: 9, station_name: "Duplicate" },
    ]);
    expect(stations.map((station) => station.id)).toEqual([3, 9]);
    expect(stations[1].name).toBe("WattEV - Bakersfield (HWY65)");
  });
});
