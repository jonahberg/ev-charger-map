import { describe, expect, it } from "vitest";
import {
  AFDC_NEW_STATION_URL,
  afdcChangeUrl,
  afdcStationUrl,
  article,
  chargerLine,
  federalRecordLine,
  formatPartialDate,
  hubSentence,
  mapsUrl,
  pullThroughText,
} from "@/components/hubs/hub-words";
import { hub } from "./hub-fixtures";

describe("hubSentence", () => {
  it("names the operator, the place and the status", () => {
    expect(hubSentence(hub({ operator: "WattEV", city: "San Bernardino", state: "CA" }))).toBe(
      "A WattEV hub in San Bernardino, California. Open.",
    );
  });

  it("adds when it opened or is expected", () => {
    expect(hubSentence(hub({ operator: "WattEV", opened: "2024-04-15" }))).toBe(
      "A WattEV hub in Town, California. Open since April 15, 2024.",
    );
    expect(hubSentence(hub({ operator: "Greenlane", status: "building", expected: "early 2027" }))).toBe(
      "A Greenlane hub in Town, California. Being built, expected early 2027.",
    );
  });

  it("chooses a or an from the operator", () => {
    expect(article("Electric Island")).toBe("An");
    expect(article("Tesla")).toBe("A");
    expect(hubSentence(hub({ operator: "Electrify Commercial", status: "announced" }))).toBe(
      "An Electrify Commercial hub in Town, California. Announced.",
    );
  });
});

describe("formatPartialDate", () => {
  it("keeps the precision the source gives", () => {
    expect(formatPartialDate("2024-04-15")).toBe("April 15, 2024");
    expect(formatPartialDate("2024-05")).toBe("May 2024");
    expect(formatPartialDate("2026")).toBe("2026");
  });
});

describe("chargerLine", () => {
  it("gives count, plug and power", () => {
    expect(chargerLine({ count: 54, connector: "CCS", kw: 360 })).toBe("54 CCS at 360 kW");
    expect(chargerLine({ count: 6, connector: "MCS", kw: 1200 })).toBe("6 MCS at 1.2 MW");
    expect(chargerLine({ count: 1, connector: "Megacharger", kw: 1200 })).toBe("1 Megacharger at 1.2 MW");
    expect(chargerLine({ count: 18, connector: null, kw: 350 })).toBe("18 chargers at 350 kW");
    expect(chargerLine({ count: 2, connector: "MCS", kw: null })).toBe("2 MCS");
  });

  it("says when the count is missing", () => {
    expect(chargerLine({ count: null, connector: "Megacharger", kw: 750 })).toBe(
      "Megachargers at 750 kW, count not stated",
    );
    expect(chargerLine({ count: null, connector: null, kw: null })).toBe("Chargers, count not stated");
  });
});

describe("pullThroughText", () => {
  it("says what a source states, or nothing", () => {
    expect(pullThroughText(null)).toBeNull();
    expect(pullThroughText(12)).toBe("12 pull-through lanes");
    expect(pullThroughText(1)).toBe("1 pull-through lane");
    expect(pullThroughText(true)).toBe("Pull-through lanes, count not stated");
    expect(pullThroughText(false)).toBe("No pull-through lanes");
  });
});

describe("mapsUrl", () => {
  const query = (url: string) => new URL(url).searchParams.get("query");

  it("uses the street address first", () => {
    expect(query(mapsUrl(hub({ street: "1388 S. E Street", city: "San Bernardino" })))).toBe(
      "1388 S. E Street, San Bernardino, CA",
    );
  });

  it("falls back to the hub's own point, then to its city", () => {
    expect(query(mapsUrl(hub({ street: null, lat: 34.1, lng: -117.3, coordsFrom: "geocoder" })))).toBe(
      "34.1,-117.3",
    );
    expect(
      query(
        mapsUrl(
          hub({ street: null, lat: 41.6, lng: -93.8, coordsFrom: "city", city: "Urbandale", state: "IA" }),
        ),
      ),
    ).toBe("Urbandale, IA");
    expect(query(mapsUrl(hub({ street: null, lat: null, lng: null, coordsFrom: null })))).toBe("Town, CA");
  });
});

describe("federal links and words", () => {
  it("links the locator", () => {
    expect(afdcStationUrl(347227)).toBe("https://afdc.energy.gov/stations/#/station/347227");
    expect(afdcChangeUrl(347227)).toBe("https://afdc.energy.gov/stations/#/station/347227/edit");
    expect(AFDC_NEW_STATION_URL).toBe("https://afdc.energy.gov/stations/#/station/new");
  });

  it("says what a record says, in the site's words", () => {
    expect(federalRecordLine({ status: "E", ports: 24, vehicleClass: "HD" })).toBe(
      "Open, 24 ports, marked for heavy-duty trucks.",
    );
    expect(federalRecordLine({ status: "P", ports: 1, vehicleClass: null })).toBe(
      "Planned, 1 port, no vehicle class given.",
    );
  });
});
