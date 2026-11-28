import { describe, expect, it } from "vitest";
import {
  CSV_COLUMNS,
  DEFAULT_QUERY,
  csvField,
  csvNumber,
  csvText,
  filterSites,
  jsonEnvelopeChunks,
  parseSiteQuery,
  siteCsvRow,
  siteFeature,
  sitesCsvChunks,
  sitesGeoJsonChunks,
  sitesJsonChunks,
  textStream,
  toApiSite,
} from "@/lib/data/export";
import { station } from "./fixtures";

const meta = { asOf: "2026-11-27", source: "U.S. Department of Energy, Alternative Fuels Data Center" };

const all = [
  station({ id: 1, vehicleClass: "HD", state: "CA", status: "E" }),
  station({ id: 2, vehicleClass: "MD", state: "TX", status: "P" }),
  station({ id: 3, vehicleClass: "LD", state: "CA" }),
  station({ id: 4, vehicleClass: null, state: "CA" }),
  station({ id: 5, vehicleClass: "HD", state: "CA", access: "private" }),
  station({ id: 6, vehicleClass: "HD", state: "NV", status: "T" }),
];

const query = (search: string) => {
  const parsed = parseSiteQuery(new URLSearchParams(search));
  if (!parsed.ok) throw new Error(parsed.error);
  return parsed.query;
};

const ids = (search: string) => filterSites(all, query(search)).map((site) => site.id);

describe("parseSiteQuery", () => {
  it("defaults to public medium- and heavy-duty sites of any status in every state", () => {
    expect(query("")).toEqual(DEFAULT_QUERY);
    expect(DEFAULT_QUERY).toEqual({ class: "truck", state: null, status: "all", access: "public" });
  });

  it("reads values case-insensitively and uppercases the state", () => {
    expect(query("class=HD&state=tx&status=Open&access=ALL")).toEqual({
      class: "hd",
      state: "TX",
      status: "open",
      access: "all",
    });
  });

  it("treats an empty value as the default and ignores unknown parameters", () => {
    expect(query("class=&state=&foo=bar")).toEqual(DEFAULT_QUERY);
  });

  it("rejects values it does not know, naming the allowed ones", () => {
    const bad = parseSiteQuery(new URLSearchParams("class=bus"));
    expect(bad).toEqual({ ok: false, error: 'class must be one of hd, truck, all; got "bus".' });
    expect(parseSiteQuery(new URLSearchParams("status=closed")).ok).toBe(false);
    expect(parseSiteQuery(new URLSearchParams("access=fleet")).ok).toBe(false);
    expect(parseSiteQuery(new URLSearchParams("state=California")).ok).toBe(false);
    expect(parseSiteQuery(new URLSearchParams("state=C1")).ok).toBe(false);
  });
});

describe("filterSites", () => {
  it("filters by class", () => {
    expect(ids("")).toEqual([1, 2, 6]);
    expect(ids("class=hd")).toEqual([1, 6]);
    expect(ids("class=all")).toEqual([1, 2, 3, 4, 6]);
  });

  it("filters by state, status and access", () => {
    expect(ids("state=CA&class=all")).toEqual([1, 3, 4]);
    expect(ids("status=open")).toEqual([1]);
    expect(ids("status=planned")).toEqual([2]);
    expect(ids("access=private")).toEqual([5]);
    expect(ids("access=all&class=hd")).toEqual([1, 5, 6]);
  });
});

describe("toApiSite", () => {
  it("names the status in words and keeps every other field", () => {
    const site = toApiSite(station({ id: 7, status: "T" }));
    expect(site.status).toBe("temporarily_unavailable");
    expect(toApiSite(station({ status: "P" })).status).toBe("planned");
    expect(Object.keys(site)).toHaveLength(27);
  });
});

describe("JSON", () => {
  it("is one valid document with the snapshot date, source, query and count", () => {
    const sites = filterSites(all, DEFAULT_QUERY);
    const body = JSON.parse([...sitesJsonChunks(sites, meta, DEFAULT_QUERY)].join(""));
    expect(body.asOf).toBe("2026-11-27");
    expect(body.source).toBe(meta.source);
    expect(body.query).toEqual(DEFAULT_QUERY);
    expect(body.count).toBe(3);
    expect(body.sites.map((site: { id: number }) => site.id)).toEqual([1, 2, 6]);
  });

  it("stays valid across batch edges and with no items", () => {
    for (const count of [0, 1, 2, 3, 7]) {
      const items = Array.from({ length: count }, (_, index) => ({ index }));
      const text = [...jsonEnvelopeChunks({ asOf: "d" }, "items", items, undefined, 3)].join("");
      expect(JSON.parse(text)).toEqual({ asOf: "d", items });
    }
    expect(JSON.parse([...jsonEnvelopeChunks({}, "items", [1, 2])].join(""))).toEqual({ items: [1, 2] });
  });
});

describe("GeoJSON", () => {
  it("puts longitude first and keeps lat and lng out of the properties", () => {
    const feature = siteFeature(station({ id: 9, lat: 34.05, lng: -118.25 }));
    expect(feature.type).toBe("Feature");
    expect(feature.id).toBe(9);
    expect(feature.geometry).toEqual({ type: "Point", coordinates: [-118.25, 34.05] });
    expect(feature.properties).not.toHaveProperty("lat");
    expect(feature.properties).not.toHaveProperty("lng");
    expect(feature.properties.id).toBe(9);
  });

  it("is a FeatureCollection that carries the snapshot date and source", () => {
    const body = JSON.parse([...sitesGeoJsonChunks(all.slice(0, 2), meta, DEFAULT_QUERY)].join(""));
    expect(body.type).toBe("FeatureCollection");
    expect(body.asOf).toBe("2026-11-27");
    expect(body.source).toBe(meta.source);
    expect(body.count).toBe(2);
    expect(body.features).toHaveLength(2);
    expect(body.features[0].geometry.type).toBe("Point");
  });
});

describe("CSV", () => {
  it("has a stable column order", () => {
    expect(CSV_COLUMNS).toEqual([
      "id",
      "name",
      "street",
      "city",
      "state",
      "zip",
      "lat",
      "lng",
      "network",
      "status",
      "access",
      "vehicle_class",
      "max_kw",
      "ports",
      "connectors",
      "port_groups",
      "facility",
      "owner",
      "hours",
      "pricing",
      "phone",
      "opened",
      "expected",
      "confirmed",
      "updated",
      "funding",
      "restricted",
      "as_of",
      "source",
    ]);
  });

  it("quotes commas, quotes and line breaks, and leaves plain text alone", () => {
    expect(csvField("plain")).toBe("plain");
    expect(csvField("a, b")).toBe('"a, b"');
    expect(csvField('say "hi"')).toBe('"say ""hi"""');
    expect(csvField("line\nbreak")).toBe('"line\nbreak"');
    expect(csvField("carriage\rreturn")).toBe('"carriage\rreturn"');
    expect(csvField(null)).toBe("");
    expect(csvField(false)).toBe("false");
  });

  it("neutralises text that would open as a spreadsheet formula", () => {
    expect(csvText("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvText("+1 555")).toBe("'+1 555");
    expect(csvText("-2+3")).toBe("'-2+3");
    expect(csvText("@SUM(A1)")).toBe("'@SUM(A1)");
    expect(csvText("\tTabbed")).toBe("'\tTabbed");
    expect(csvText("\rReturn")).toBe('"\'\rReturn"');
    expect(csvText('=A1,"x"')).toBe(`"'=A1,""x"""`);
    expect(csvText("Truck stop = yes")).toBe("Truck stop = yes");
    expect(csvText(null)).toBe("");
  });

  it("neutralises each trigger character at the start of a site name", () => {
    for (const trigger of ["=", "+", "-", "@", "\t", "\r"]) {
      const cell = siteCsvRow(station({ name: `${trigger}cmd` }), meta).split(",")[1];
      expect(cell.replace(/^"|"$/g, "").startsWith(`'${trigger}`)).toBe(true);
    }
  });

  it("writes numbers as plain numbers, so a negative longitude stays a number", () => {
    expect(csvNumber(-118.25)).toBe("-118.25");
    expect(csvNumber(0)).toBe("0");
    const cells = siteCsvRow(
      station({ id: 12, lat: 34.05, lng: -118.25, maxKw: 360, ports: 12 }),
      meta,
    ).split(",");
    expect(cells[CSV_COLUMNS.indexOf("lng")]).toBe("-118.25");
    expect(cells[CSV_COLUMNS.indexOf("lat")]).toBe("34.05");
    expect(cells[CSV_COLUMNS.indexOf("max_kw")]).toBe("360");
    expect(cells[CSV_COLUMNS.indexOf("ports")]).toBe("12");
    expect(cells[CSV_COLUMNS.indexOf("id")]).toBe("12");
  });

  it("writes one row per site under a header, every row with the snapshot date and source", () => {
    const text = [
      ...sitesCsvChunks(
        [
          station({ id: 1, name: 'Joe\'s "Truck" Stop, Exit 5', connectors: ["MCS", "CCS"] }),
          station({
            id: 2,
            hours: "Mon-Fri\n6am-10pm",
            portGroups: [
              { connector: "MCS", kw: 1200, count: 2 },
              { connector: "CCS", kw: 0, count: 4 },
            ],
            funding: ["NEVI", "CFI"],
            restricted: true,
          }),
        ],
        meta,
        1,
      ),
    ].join("");
    const lines = text.split("\r\n");
    expect(lines[0]).toBe(CSV_COLUMNS.join(","));
    expect(lines).toHaveLength(4);
    expect(lines[3]).toBe("");
    expect(lines[1]).toContain('"Joe\'s ""Truck"" Stop, Exit 5"');
    expect(lines[1]).toContain("MCS; CCS");
    expect(lines[1].endsWith(`,2026-11-27,"${meta.source}"`)).toBe(true);
    expect(lines[2]).toContain('"Mon-Fri\n6am-10pm"');
    expect(lines[2]).toContain("MCS 1200 kW x 2; CCS power not reported x 4");
    expect(lines[2]).toContain("NEVI; CFI,true,");
  });
});

describe("textStream", () => {
  it("streams the chunks in order", async () => {
    const text = await new Response(textStream(["a", "b", "c"])).text();
    expect(text).toBe("abc");
  });
});
