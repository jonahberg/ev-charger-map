import { describe, expect, it } from "vitest";
import {
  chargerLine,
  formatPartialDate,
  hubSentence,
  mapsUrl,
  pullThroughText,
} from "@/components/hubs/hub-words";
import { hub, source } from "./hub-fixtures";

describe("hubSentence", () => {
  it("names the operator, the place and the status in one sentence", () => {
    expect(hubSentence(hub({ operator: "WattEV", city: "San Bernardino", state: "CA" }))).toBe(
      "The WattEV hub in San Bernardino, California, is open.",
    );
  });

  it("adds when it opened or is expected", () => {
    expect(
      hubSentence(hub({ operator: "WattEV", city: "San Bernardino", state: "CA", opened: "2024-04-15" })),
    ).toBe("The WattEV hub in San Bernardino, California, opened on April 15, 2024.");
    expect(hubSentence(hub({ operator: "Zeem", opened: "2022-04" }))).toBe(
      "The Zeem hub in Town, California, opened in April 2022.",
    );
    expect(hubSentence(hub({ operator: "Greenlane", status: "building", expected: "early 2027" }))).toBe(
      "The Greenlane hub in Town, California, is under construction. Expected opening: early 2027.",
    );
    expect(hubSentence(hub({ operator: "WattEV", status: "announced", expected: null }))).toBe(
      "WattEV has announced a hub in Town, California.",
    );
  });

  it("says up front that a reported hub is reported and that nothing current from its operator confirms it", () => {
    const tesla = hub({ operator: "Tesla", city: "Conley", state: "GA", confidence: "reported" });
    expect(hubSentence({ ...tesla, opened: "2026-11" })).toBe(
      "The Tesla hub in Conley, Georgia, reportedly opened in November 2026. No current confirmation from the operator or host.",
    );
    expect(hubSentence({ ...tesla, opened: null })).toBe(
      "The Tesla hub in Conley, Georgia, is reported open. No current confirmation from the operator or host.",
    );
    expect(hubSentence({ ...tesla, status: "building", expected: "2027" })).toBe(
      "The Tesla hub in Conley, Georgia, is reportedly under construction. Expected opening: 2027. No current confirmation from the operator or host.",
    );
    expect(hubSentence(hub({ confidence: "confirmed", opened: "2024" }))).not.toMatch(/reported|confirmed/);
  });

  it("stays true for a reported hub whose first source is its operator's old opening release", () => {
    // Electric Island: the operator announced the opening in 2021; nothing current confirms it is open.
    const island = hub({
      operator: "Portland General Electric",
      city: "Portland",
      state: "OR",
      opened: "2021-04-21",
      confidence: "reported",
      sources: [source({ kind: "operator-release", published: "2021-04-21" }), source({ kind: "press" })],
    });
    const text = hubSentence(island);
    expect(text).toBe(
      "The Portland General Electric hub in Portland, Oregon, reportedly opened on April 21, 2021. No current confirmation from the operator or host.",
    );
    expect(text).not.toMatch(/has not confirmed/);
  });

  it("gives a planned hub's federal record date, marked, only when the operator gives none", () => {
    const announced = hub({ operator: "WattEV", city: "Gustine", status: "announced", expected: null });
    expect(hubSentence(announced, "December 1, 2026")).toBe(
      "WattEV has announced a hub in Gustine, California. Federal record: expected December 1, 2026.",
    );
    expect(hubSentence({ ...announced, expected: "2027" }, "December 1, 2026")).toBe(
      "WattEV has announced a hub in Gustine, California. Expected opening: 2027.",
    );
    expect(hubSentence(hub({ operator: "WattEV", opened: "2024-04-15" }), "December 1, 2026")).toBe(
      "The WattEV hub in Town, California, opened on April 15, 2024.",
    );
  });

  it("names the operator behind an announcement", () => {
    expect(hubSentence(hub({ operator: "Electrify Commercial", status: "announced" }))).toBe(
      "Electrify Commercial has announced a hub in Town, California.",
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
