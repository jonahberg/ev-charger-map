import { describe, expect, it } from "vitest";
import type { Station } from "@/lib/data/types";
import { buildSearchIndex, matchScore, siteHref, siteKeywords, stateHref, words } from "@/lib/search-index";
import { navCurrent } from "@/lib/site";

function station(overrides: Partial<Station>): Station {
  return {
    id: 1,
    name: "Site",
    street: null,
    city: "Town",
    state: "CA",
    zip: null,
    lat: 34,
    lng: -118,
    network: null,
    status: "E",
    access: "public",
    vehicleClass: "HD",
    maxKw: 150,
    ports: 4,
    connectors: ["CCS"],
    portGroups: [],
    facility: null,
    owner: null,
    hours: null,
    pricing: null,
    phone: null,
    opened: null,
    expected: null,
    confirmed: null,
    updated: null,
    funding: [],
    restricted: null,
    ...overrides,
  };
}

describe("buildSearchIndex", () => {
  const index = buildSearchIndex(
    [
      station({ id: 1, name: "Small MD", vehicleClass: "MD", ports: 2 }),
      station({ id: 2, name: "Planned hub", status: "P", ports: 40, connectors: ["MCS"] }),
      station({ id: 3, name: "Big hub", ports: 24, network: "WATT_EV", state: "TX", city: "Laredo" }),
      station({ id: 4, name: "Car site", vehicleClass: null }),
    ],
    "2026-11-27",
  );

  it("keeps only sites marked for trucks, heavy-duty and open first", () => {
    expect(index.sites.map((site) => site.id)).toEqual([3, 2, 1]);
  });

  it("uses display names for networks", () => {
    expect(index.sites[0].network).toBe("WattEV");
  });

  it("lists every state with its count of open truck sites", () => {
    const california = index.states.find((state) => state.code === "CA");
    const texas = index.states.find((state) => state.code === "TX");
    expect(california?.openTruckSites).toBe(1);
    expect(texas?.openTruckSites).toBe(1);
    expect(index.states.find((state) => state.code === "WY")?.openTruckSites).toBe(0);
    expect(index.states[0].name).toBe("Alabama");
    expect(index.date).toBe("2026-11-27");
  });

  it("finds a site by its city, state, network, class, status and megawatt charging", () => {
    expect(siteKeywords(index.sites[0])).toEqual(["Laredo", "TX", "Texas", "WattEV", "heavy-duty"]);
    expect(siteKeywords(index.sites[1])).toEqual([
      "Town",
      "CA",
      "California",
      "heavy-duty",
      "planned",
      "megawatt",
      "MCS",
    ]);
    expect(siteKeywords(index.sites[2])).toContain("medium-duty");
  });
});

describe("links", () => {
  it("uses lower-case state codes and site ids", () => {
    expect(stateHref("CA")).toBe("/states/ca");
    expect(siteHref(123)).toBe("/sites/123");
  });
});

describe("matchScore", () => {
  it("splits text into plain lower-case words", () => {
    expect(words("Love's Travel Stop #612, San José")).toEqual([
      "loves",
      "travel",
      "stop",
      "612",
      "san",
      "jose",
    ]);
  });

  it("needs every typed word to start a word", () => {
    expect(matchScore("san ber", "San Bernardino hub")).toBeGreaterThan(0);
    expect(matchScore("ber san", "San Bernardino hub")).toBeGreaterThan(0);
    expect(matchScore("sbh", "San Bernardino hub")).toBe(0);
    expect(matchScore("nardino", "San Bernardino hub")).toBe(0);
  });

  it("matches keywords as well as labels", () => {
    expect(matchScore("tx", "Big hub", ["Laredo", "TX", "Texas"])).toBeGreaterThan(0);
    expect(matchScore("wattev", "Big hub", ["WattEV"])).toBeGreaterThan(0);
  });

  it("ranks labels over keywords and a leading match first", () => {
    const state = matchScore("cal", "California", ["CA"]);
    const site = matchScore("cal", "Big hub", ["Fresno", "CA", "California"]);
    expect(state).toBeGreaterThan(site);
    expect(matchScore("map", "Map")).toBeGreaterThan(matchScore("map", "Site map index"));
  });

  it("ignores case and accents", () => {
    expect(matchScore("JOSE", "San José")).toBe(matchScore("jose", "San Jose"));
  });

  it("matches everything when nothing is typed", () => {
    expect(matchScore("  ", "Anything")).toBe(1);
  });
});

describe("navCurrent", () => {
  it("marks the page itself and the section a page sits in", () => {
    expect(navCurrent("/", "/")).toBe("page");
    expect(navCurrent("/", "/map")).toBeUndefined();
    expect(navCurrent("/states", "/states")).toBe("page");
    expect(navCurrent("/states", "/states/ca")).toBe("true");
    expect(navCurrent("/map", "/sites/123")).toBe("true");
    expect(navCurrent("/map", "/mapping")).toBeUndefined();
    expect(navCurrent("/data", null)).toBeUndefined();
  });
});
