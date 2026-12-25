import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { HubChargers } from "@/components/hubs/hub-chargers";
import { describe, expect, it } from "vitest";
import { hubCitation, hubDescription, hubLocation, hubWebPage } from "@/components/hubs/hub-reference";
import { stationUrl } from "@/lib/hubs/federal-detail";
import { absoluteUrl } from "@/lib/site";
import { hub, source } from "./hub-fixtures";

describe("Hub references", () => {
  it("keeps a reported opening and its own review date in the citation", () => {
    const item = hub({ confidence: "reported", checked: "2026-11-27" });
    expect(hubCitation(item)).toContain("Reported open. Checked November 27, 2026.");
    expect(hubCitation(item)).toContain(absoluteUrl(`/hubs/${item.slug}`));
    expect(hubCitation(hub({ status: "building" }))).toContain("Being built.");
  });

  it("keeps access restrictions in search and share text", () => {
    expect(hubDescription(hub({ trailerNote: "Trailers: Not permitted" }))).toContain("No trailers.");
    expect(hubDescription(hub({ access: "maker-network" }))).toContain("Tesla Semi only.");
  });

  it("never offers city-center coordinates as the hub's location, even with a street address", () => {
    const approximate = hub({ coordsFrom: "city" });
    expect(hubLocation(approximate).coordinates).toBeNull();
    expect(hubLocation(approximate).address).toBe("1 Main St, Town, CA");
    expect(hubWebPage(approximate, []).about).not.toHaveProperty("geo");
    expect(hubLocation(hub({ street: null, coordsFrom: "city" })).address).toBeNull();
    expect(hubLocation(hub({ street: null })).coordinates).toBe("34, -118");
    expect(hubLocation(hub({ lat: null, lng: null })).coordinates).toBeNull();
  });

  it("cites visible sources once and leaves out private notes and unused federal IDs", () => {
    const item = hub({ sources: [source(), source()], federalIds: [123], notes: "Internal only" });
    const page = hubWebPage(item, []);
    expect(page.lastReviewed).toBe(item.checked);
    expect(page.citation).toEqual([{ "@type": "CreativeWork", url: item.sources[0].url }]);
    expect(JSON.stringify(page)).not.toContain("Internal only");
    expect(hubWebPage(item, [{ id: 123 }]).citation.at(-1)?.url).toBe(stationUrl(123));
  });
});

describe("Hub charger display", () => {
  it("renders a dot for each charger and identifies restricted plugs at a mixed hub", () => {
    const item = hub({
      chargers: [
        { connector: "CCS", count: 4, kw: 400 },
        { connector: "Megacharger", count: 2, kw: 750 },
      ],
    });
    const html = renderToStaticMarkup(createElement(HubChargers, { hub: item }));
    expect(html.match(/--lamp:/g)).toHaveLength(6);
    expect(html).toContain("/method#megacharger");
    expect(html).toContain("Tesla Semi only");
    expect(html).not.toContain("lamps-hollow");
  });

  it("shows the full count and names the shared MCS unit without exposing notes", () => {
    const item = hub({
      chargers: [
        { count: 15, connector: null, kw: null },
        { count: 2, connector: "MCS", kw: 1200 },
      ],
      sources: [
        source({
          quote: "a 1,200 kW Kempower Power Unit connected to two Kempower Mega Satellite MCS dispensers",
        }),
      ],
      notes: "Internal only",
    });
    const html = renderToStaticMarkup(createElement(HubChargers, { hub: item }));
    expect(html).toContain("17 chargers total");
    expect(html).toContain("sharing one 1.2 MW power unit");
    expect(html).not.toContain("Internal only");
    expect(html.match(/--lamp:/g)).toHaveLength(17);
  });

  it("leaves unknown counts blank and marks planned chargers as hollow", () => {
    const item = hub({
      status: "announced",
      chargers: [
        { connector: "MCS", count: null, kw: 1200 },
        { connector: "CCS", count: 3, kw: 360 },
      ],
    });
    const html = renderToStaticMarkup(createElement(HubChargers, { hub: item }));
    expect(html).toContain("count not stated");
    expect(html.match(/lamps-hollow/g)).toHaveLength(3);
  });
});
