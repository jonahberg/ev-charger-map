import { describe, expect, it } from "vitest";
import { addressKey, hubSlug, normalizeRecord, normalizeState, slugify } from "@/lib/hubs/normalize";
import { researched, source } from "./hub-fixtures";

describe("slugs", () => {
  it("lower-cases, drops accents and punctuation, and joins words with hyphens", () => {
    expect(slugify("  Pilot #1390, Ellabell  ")).toBe("pilot-1390-ellabell");
    expect(slugify("Peña & Sons")).toBe("pena-and-sons");
    expect(slugify("Tesla’s Semi")).toBe("teslas-semi");
  });

  it("joins operator, name and city without repeating them", () => {
    expect(hubSlug("WattEV", "San Bernardino", "San Bernardino")).toBe("wattev-san-bernardino");
    expect(hubSlug("WattEV", "Port of Long Beach", "Long Beach")).toBe("wattev-port-of-long-beach");
    expect(hubSlug("Greenlane", "Greenlane Center Colton", "Colton")).toBe("greenlane-center-colton");
    expect(hubSlug("Tesla", "Pilot #1390", "Ellabell")).toBe("tesla-pilot-1390-ellabell");
    expect(hubSlug("Zeem Solutions", "LAX yard", "Inglewood")).toBe("zeem-solutions-lax-yard-inglewood");
  });

  it("keeps a city that only shares a prefix with a word in the name", () => {
    expect(hubSlug("Example", "Bakersfield North", "Bakers")).toBe("example-bakersfield-north-bakers");
  });
});

describe("addressKey", () => {
  it("meets the same address written two ways", () => {
    expect(addressKey("1388 S. E Street", "San Bernardino", "CA")).toBe(
      addressKey("1388 South E St", "san bernardino", "ca"),
    );
    expect(addressKey("3812 E. Craig Road", "North Las Vegas", "NV")).toBe(
      "3812 e craig rd, north las vegas, nv",
    );
    expect(addressKey("5051 Coliseum Wy", "Oakland", "CA")).toBe(
      addressKey("5051 Coliseum Way", "Oakland", "CA"),
    );
  });

  it("tells apart two addresses in one city, and is null without a street", () => {
    expect(addressKey("626 Isis Ave", "Inglewood", "CA")).not.toBe(
      addressKey("8831 Aviation Blvd", "Inglewood", "CA"),
    );
    expect(addressKey(null, "Town", "CA")).toBeNull();
    expect(addressKey("  ", "Town", "CA")).toBeNull();
  });
});

describe("normalizeState", () => {
  it("takes codes in any case and full names", () => {
    expect(normalizeState("ca")).toBe("CA");
    expect(normalizeState(" Texas ")).toBe("TX");
    expect(normalizeState("district of columbia")).toBe("DC");
  });

  it("leaves anything else for the validator", () => {
    expect(normalizeState("Calif")).toBe("Calif");
  });
});

describe("normalizeRecord", () => {
  it("trims text, turns empty strings to null and fills the slug and checked date", () => {
    const { hub } = normalizeRecord(
      researched({
        name: "  Yard ",
        host: "",
        street: " 1  Main St ",
        state: "California",
        notes: "   ",
        sources: [source({ read: "2026-11-20" }), source({ read: "2026-11-28" })],
      }),
    );
    expect(hub).toMatchObject({ name: "Yard", host: null, street: "1 Main St", state: "CA", notes: null });
    expect(hub.slug).toBe("example-yard-town");
    expect(hub.checked).toBe("2026-11-28");
    expect(hub.federalIds).toEqual([]);
    expect(hub.federalReviewed).toBe(false);
  });

  it("maps the researcher spellings of where a point came from", () => {
    const at = (coordsFrom: unknown, lat: unknown = 34.1, lng: unknown = -117.2) =>
      normalizeRecord(researched({ coordsFrom, lat, lng }));
    expect(at("operator page").hub).toMatchObject({ coordsFrom: "operator", lat: 34.1, lng: -117.2 });
    expect(at("map link on operator page").hub.coordsFrom).toBe("operator");
    expect(at("city").hub.coordsFrom).toBe("city");
    expect(at("address not geocoded", null, null).hub).toMatchObject({
      coordsFrom: null,
      lat: null,
      lng: null,
    });
  });

  it("ignores a point with no known origin, and says so", () => {
    const { hub, warnings } = normalizeRecord(researched({ coordsFrom: null, lat: 34.1, lng: -117.2 }));
    expect(hub).toMatchObject({ coordsFrom: null, lat: null, lng: null });
    expect(warnings).toHaveLength(1);
  });

  it("spells status, access, connectors and source kinds the site's way", () => {
    const { hub } = normalizeRecord(
      researched({
        status: "Being built",
        access: "Account needed",
        chargers: [
          { count: "6", connector: "megacharger", kw: 1200 },
          { count: null, connector: null, kw: null },
          { count: 4, connector: "unknown", kw: "" },
        ],
        sources: [source({ kind: "Operator release" as never })],
        confidence: "Reported",
      }),
    );
    expect(hub.status).toBe("building");
    expect(hub.access).toBe("account");
    expect(hub.chargers).toEqual([
      { count: 6, connector: "Megacharger", kw: 1200 },
      { count: null, connector: null, kw: null },
      { count: 4, connector: null, kw: null },
    ]);
    expect(hub.sources[0].kind).toBe("operator-release");
    expect(hub.confidence).toBe("reported");
  });

  it("reads pull-through as a count, a yes or no, or nothing", () => {
    expect(normalizeRecord(researched({ pullThrough: 12 })).hub.pullThrough).toBe(12);
    expect(normalizeRecord(researched({ pullThrough: "yes" })).hub.pullThrough).toBe(true);
    expect(normalizeRecord(researched({ pullThrough: "" })).hub.pullThrough).toBeNull();
  });

  it("passes values it cannot map through, for the validator", () => {
    const { hub } = normalizeRecord(
      researched({ status: "soon", access: "members", chargers: [{ count: 0 }] }),
    );
    expect(hub.status).toBe("soon");
    expect(hub.access).toBe("members");
    expect(hub.chargers[0].count).toBe(0);
  });
});
