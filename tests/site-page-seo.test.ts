import { describe, expect, it } from "vitest";
import type { Station } from "@/lib/data/types";
import { afdcReportUrl, datasetJsonLd, jsonLdHtml, siteDescription, siteJsonLd } from "@/lib/seo";

function station(overrides: Partial<Station>): Station {
  return {
    id: 347218,
    name: "Site",
    street: "1 Main St",
    city: "Bakersfield",
    state: "CA",
    zip: "93308",
    lat: 35.46767,
    lng: -119.07412,
    network: "WATT_EV",
    status: "E",
    access: "public",
    vehicleClass: "HD",
    maxKw: 1200,
    ports: 50,
    connectors: ["MCS", "CCS"],
    portGroups: [],
    facility: "TRUCK_STOP",
    owner: "P",
    hours: "24 hours daily",
    pricing: null,
    phone: null,
    opened: "2024-04-01",
    expected: null,
    confirmed: "2024-06-13",
    updated: "2026-05-12",
    funding: [],
    restricted: false,
    ...overrides,
  };
}

describe("jsonLdHtml", () => {
  it("escapes < so a record cannot close the script tag", () => {
    const html = jsonLdHtml(siteJsonLd(station({ name: "Evil </script><script>alert(1)</script>" }), "2026-11-27"));
    expect(html).not.toContain("<");
    expect(html).toContain("\\u003c/script>");
    expect(JSON.parse(html).about.name).toBe("Evil </script><script>alert(1)</script>");
  });
});

describe("siteJsonLd", () => {
  const data = siteJsonLd(station({}), "2026-11-27") as Record<string, unknown> & {
    about: Record<string, unknown>;
  };

  it("describes a web page about a place, based on the federal record", () => {
    expect(data["@type"]).toBe("WebPage");
    expect(data.isBasedOn).toBe("https://afdc.energy.gov/stations#/station/347218");
    expect(data.about["@type"]).toBe("Place");
    expect(data.about.geo).toEqual({ "@type": "GeoCoordinates", latitude: 35.46767, longitude: -119.07412 });
  });

  it("makes no claims the record does not support", () => {
    const text = JSON.stringify(data);
    expect(text).not.toMatch(/openingHours|aggregateRating|review/i);
  });
});

describe("siteDescription", () => {
  it("says blank means the record does not say", () => {
    expect(siteDescription(station({ vehicleClass: null, maxKw: 0, ports: 2, network: null }))).toBe(
      "Open fast-charging site in Bakersfield, CA. The federal record does not say what size of vehicle can reach this site. 2 fast ports.",
    );
  });

  it("gives class, ports and power for a heavy-duty site", () => {
    expect(siteDescription(station({}))).toBe(
      "Open fast-charging site in Bakersfield, CA. Federal records say a heavy-duty truck (Class 7–8) can reach this site. 50 fast ports at up to 1.2 MW, WattEV.",
    );
  });
});

describe("datasetJsonLd", () => {
  it("states the blank share and points at the downloads", () => {
    const data = datasetJsonLd("2026-11-27", 0.756) as { description: string; distribution: unknown[] };
    expect(data.description).toContain("blank on 76% of records");
    expect(data.distribution).toHaveLength(3);
  });
});

describe("afdcReportUrl", () => {
  it("opens AFDC's Report a change form for the record", () => {
    expect(afdcReportUrl(347218)).toBe("https://afdc.energy.gov/stations#/station/347218/edit");
  });
});
