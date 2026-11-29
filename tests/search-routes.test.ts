import { describe, expect, it } from "vitest";
import { hubTitle } from "@/lib/hubs/filter";
import {
  buildSearchIndex,
  hubKeywords,
  matchScore,
  routeHref,
  routeKeywords,
  type SearchRoute,
} from "@/lib/search-index";
import { hub } from "./hub-fixtures";

const I10: SearchRoute = { id: "i-10", name: "I-10", qualifier: null, sign: "I10" };
const I105: SearchRoute = { id: "i-105", name: "I-105", qualifier: null, sign: "I105" };
const I84W: SearchRoute = { id: "i-84-west", name: "I-84", qualifier: "Oregon to Utah", sign: "I84" };

describe("route search", () => {
  const index = buildSearchIndex(
    [
      hub({ slug: "rialto", name: "Rialto I-10 hub", operator: "Terawatt Infrastructure", city: "Rialto" }),
      hub({ slug: "sb", name: "San Bernardino", operator: "WattEV", city: "San Bernardino" }),
      hub({
        slug: "urbandale",
        name: "Urbandale, IA Megacharger",
        operator: "Tesla",
        city: "Urbandale",
        state: "IA",
      }),
    ],
    "2026-11-28",
    [I10, I105, I84W],
  );

  const score = (query: string, label: string, keywords: string[]) => matchScore(query, label, keywords);
  const routeScore = (query: string, route: SearchRoute) => score(query, route.name, routeKeywords(route));
  const hubScore = (query: string, slug: string) => {
    const entry = index.hubs.find((item) => item.slug === slug)!;
    return score(query, hubTitle(entry), [entry.name, ...hubKeywords(entry)]);
  };

  it("keeps each interstate's id, name, qualifier and sign", () => {
    expect(index.routes).toEqual([I10, I105, I84W]);
    expect(routeHref("i-10")).toBe("/routes/i-10");
  });

  it("ranks the interstate above a hub named after it and above a longer number", () => {
    for (const query of ["I-10", "i10", "interstate 10"]) {
      expect(routeScore(query, I10)).toBeGreaterThan(0);
      expect(routeScore(query, I10)).toBeGreaterThan(hubScore(query, "rialto"));
      expect(routeScore(query, I10)).toBeGreaterThan(routeScore(query, I105));
    }
  });

  it("finds an interstate by its qualifier", () => {
    expect(routeScore("oregon", I84W)).toBeGreaterThan(0);
  });

  it("finds a hub by name, operator, city or state", () => {
    expect(hubScore("san bernardino", "sb")).toBeGreaterThan(0);
    expect(hubScore("wattev", "sb")).toBeGreaterThan(0);
    expect(hubScore("urbandale", "urbandale")).toBeGreaterThan(0);
    expect(hubScore("iowa", "urbandale")).toBeGreaterThan(0);
    expect(hubScore("ia", "urbandale")).toBeGreaterThan(0);
    expect(hubScore("tesla", "sb")).toBe(0);
  });
});
