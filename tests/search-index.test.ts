import { describe, expect, it } from "vitest";
import { buildSearchIndex, hubHref, hubKeywords, matchScore, words } from "@/lib/search-index";
import { navCurrent } from "@/lib/site";
import { hub } from "./hub-fixtures";

describe("buildSearchIndex", () => {
  const index = buildSearchIndex(
    [
      hub({ slug: "b", name: "Zeta yard", status: "announced", chargers: [] }),
      hub({
        slug: "a",
        name: "Beta yard",
        city: "Laredo",
        state: "TX",
        chargers: [{ count: 2, connector: "MCS", kw: null }],
      }),
      hub({ slug: "c", name: "Alpha yard", status: "building", access: "unknown" }),
      hub({ slug: "d", name: "Gamma yard" }),
    ],
    "2026-11-28",
  );

  it("lists every hub, open first, then being built, then announced", () => {
    expect(index.hubs.map((entry) => entry.slug)).toEqual(["a", "d", "c", "b"]);
    expect(index.checked).toBe("2026-11-28");
  });

  it("finds a hub by operator, place, status, access and megawatt charging", () => {
    expect(hubKeywords(index.hubs[0])).toEqual([
      "Example",
      "Laredo",
      "TX",
      "Texas",
      "open",
      "any truck",
      "megawatt",
    ]);
    expect(hubKeywords(index.hubs[2])).toEqual(["Example", "Town", "CA", "California", "being built"]);
  });
});

describe("links", () => {
  it("point at the hub's page", () => {
    expect(hubHref("wattev-san-bernardino")).toBe("/hubs/wattev-san-bernardino");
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
    const own = matchScore("cal", "California yard", ["CA"]);
    const other = matchScore("cal", "Big hub", ["Fresno", "CA", "California"]);
    expect(own).toBeGreaterThan(other);
    expect(matchScore("routes", "Routes")).toBeGreaterThan(matchScore("routes", "All routes index"));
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
    expect(navCurrent("/", "/hubs/wattev-san-bernardino")).toBe("true");
    expect(navCurrent("/", "/routes")).toBeUndefined();
    expect(navCurrent("/routes", "/routes")).toBe("page");
    expect(navCurrent("/routes", "/routes/i-10")).toBe("true");
    expect(navCurrent("/routes", "/routes-old")).toBeUndefined();
    expect(navCurrent("/download", null)).toBeUndefined();
  });
});
