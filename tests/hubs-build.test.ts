import { describe, expect, it } from "vitest";
import { buildHubs, SEED_FILE, type BuildInput, type ResearchFile, type Review } from "@/lib/hubs/build";
import { addressKey } from "@/lib/hubs/normalize";
import { researched, source } from "./hub-fixtures";

const TOWN = { lat: 34.05, lng: -117.5 };

function build(files: ResearchFile[], review: Review = {}, extra: Partial<BuildInput> = {}) {
  return buildHubs({
    files,
    review,
    geocode: {},
    federalPoint: () => null,
    cityPoint: (city) => (city === "Town" ? TOWN : null),
    ...extra,
  });
}

const seed = (...records: Record<string, unknown>[]): ResearchFile => ({ file: SEED_FILE, records });
const research = (...records: Record<string, unknown>[]): ResearchFile => ({
  file: "a-research.json",
  records,
});

describe("buildHubs", () => {
  it("writes one normalized, validated hub per record, sorted by state, city and name", () => {
    const result = build([
      research(
        researched({ name: "Second", state: "Texas", city: "Austin", street: "9 Elm St" }),
        researched({ name: "First", street: "2 Oak St" }),
      ),
    ]);
    expect(result.errors).toEqual([]);
    expect(result.hubs.map((hub) => hub.slug)).toEqual(["example-first-town", "example-second-austin"]);
    expect(result.hubs[1].state).toBe("TX");
  });

  it("refuses two researched records with the same slug or the same street address", () => {
    const sameSlug = build([
      research(researched({ street: "1 A St" })),
      { file: "b.json", records: [researched({ street: "2 B St" })] },
    ]);
    expect(sameSlug.errors.join()).toMatch(/same slug/);
    const sameAddress = build([research(researched({ name: "One" }), researched({ name: "Two" }))]);
    expect(sameAddress.errors.join()).toMatch(/same street address/);
  });

  it("lets a researched record replace the seed by slug, address, or operator and city", () => {
    const result = build([
      seed(
        researched({ name: "Yard" }),
        researched({ name: "Old name", street: "5 Pier Rd" }),
        researched({ name: "Megacharger Town", operator: "Tesla", street: null }),
        researched({ name: "Untouched", street: "7 Far St" }),
      ),
      research(
        researched({ name: "Yard", street: "1 Main Street", notes: "researched" }),
        researched({ name: "New name", street: "5 Pier Road" }),
        researched({ name: "Town Megacharger", operator: "Tesla", street: "8 Valley Blvd" }),
      ),
    ]);
    expect(result.errors).toEqual([]);
    expect(result.hubs.map((hub) => hub.name).sort()).toEqual([
      "New name",
      "Town Megacharger",
      "Untouched",
      "Yard",
    ]);
    expect(result.hubs.find((hub) => hub.name === "Yard")?.notes).toBe("researched");
  });

  it("hands the seed's review entry to the record that replaced it", () => {
    const result = build(
      [seed(researched({ name: "Old name" })), research(researched({ name: "New name" }))],
      { "example-old-name-town": { federalReviewed: true, federalIds: [42] } },
    );
    expect(result.errors).toEqual([]);
    expect(result.hubs[0]).toMatchObject({
      slug: "example-new-name-town",
      federalIds: [42],
      federalReviewed: true,
    });
    expect(result.notices.join()).toMatch(/now applies to example-new-name-town/);
  });

  it("applies review decisions: federal ids, field overrides and drops with a reason", () => {
    const result = build(
      [
        research(
          researched({ name: "Kept", coordsFrom: "operator page", lat: 34.1, lng: -117.2 }),
          researched({ name: "Gone", street: "3 C St" }),
        ),
      ],
      {
        "example-kept-town": { federalIds: [7, 3, 7], set: { coordsFrom: "city", access: "reservation" } },
        "example-gone-town": { drop: true, reason: "single-fleet depot" },
      },
    );
    expect(result.errors).toEqual([]);
    expect(result.hubs).toHaveLength(1);
    expect(result.hubs[0]).toMatchObject({
      federalIds: [3, 7],
      federalReviewed: true,
      coordsFrom: "city",
      lat: 34.1,
      access: "reservation",
    });
  });

  it("refuses a drop without a reason and a review entry no record has", () => {
    const result = build([research(researched())], {
      "example-yard-town": { drop: true },
      "nobody-here": { federalReviewed: true },
    });
    expect(result.errors.join("\n")).toMatch(/without a reason/);
    expect(result.errors.join("\n")).toMatch(/nobody-here/);
  });

  it("drops only the named file's record when two files share a slug", () => {
    const result = build(
      [
        research(researched({ street: "1 A St" })),
        { file: "b.json", records: [researched({ street: "2 B St" })] },
      ],
      { "example-yard-town": { drop: true, reason: "duplicate", file: "b.json" } },
    );
    expect(result.errors).toEqual([]);
    expect(result.hubs.map((hub) => hub.street)).toEqual(["1 A St"]);
  });

  it("fills points from the record, then the geocoder, then a reviewed federal record, then the city", () => {
    const geocoded = researched({ name: "Geocoded", street: "10 Geo St" });
    const key = addressKey("10 Geo St", "Town", "CA")!;
    const result = build(
      [
        research(
          researched({
            name: "Own",
            street: "1 Own St",
            coordsFrom: "operator page",
            lat: 34.2,
            lng: -117.6,
          }),
          geocoded,
          researched({ name: "Federal", street: null }),
          researched({ name: "City", street: null }),
          researched({ name: "Nowhere", city: "Elsewhere", street: null }),
        ),
      ],
      { "example-federal-town": { federalIds: [9] } },
      {
        geocode: {
          [key]: {
            query: "10 Geo St, Town, CA",
            lat: 34.06,
            lng: -117.51,
            matched: "10 GEO ST",
            asked: "2026-11-28",
          },
        },
        federalPoint: (id) => (id === 9 ? { lat: 34.07, lng: -117.52 } : null),
      },
    );
    const from = Object.fromEntries(result.hubs.map((hub) => [hub.name, [hub.coordsFrom, hub.lat]]));
    expect(from).toEqual({
      Own: ["operator", 34.2],
      Geocoded: ["geocoder", 34.06],
      Federal: ["federal", 34.07],
      City: ["city", 34.05],
      Nowhere: [null, null],
    });
    expect(result.notices.join("\n")).toMatch(/Nowhere.*no point/);
  });

  it("skips a geocoder match a person rejected, and names seed records still on the list", () => {
    const key = addressKey("1 Main St", "Town", "CA")!;
    const result = build(
      [seed(researched())],
      {},
      {
        geocode: {
          [key]: {
            query: "1 Main St, Town, CA",
            lat: 34.9,
            lng: -117.9,
            matched: "1 MAIN PL",
            asked: "2026-11-28",
            rejected: "matched Main Pl, not Main St",
          },
        },
      },
    );
    expect(result.hubs[0]).toMatchObject({ coordsFrom: "city", lat: TOWN.lat });
    expect(result.notices.join("\n")).toMatch(/not used: matched Main Pl/);
    expect(result.notices.join("\n")).toMatch(/still the audit seed/);
  });

  it("reports every invalid record instead of writing it", () => {
    const result = build([research(researched({ sources: [source({ quote: "" })], status: "soon" }))]);
    expect(result.errors.join("\n")).toMatch(/no quote/);
    expect(result.errors.join("\n")).toMatch(/status "soon"/);
  });
});
