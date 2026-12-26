import { readFileSync } from "node:fs";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import type { Dataset } from "@/lib/data/types";
import { federalFactsBySlug, federalFallback, type FederalFacts } from "@/lib/hubs/federal-detail";
import {
  HUB_CSV_COLUMNS,
  HUB_CSV_HEADER,
  HUB_QUERY_PARAMS,
  chargersText,
  fileSentence,
  filterHubs,
  hubCsvRow,
  hubFeature,
  hubsCsv,
  hubsGeoJson,
  hubsJson,
  parseHubQuery,
  pullThroughText,
  toApiHub,
  type HubQuery,
} from "@/lib/hubs/export";
import { HUB_FILTERS } from "@/lib/hubs/filter";
import type { HubList } from "@/lib/hubs/types";
import { apiParams } from "@/lib/hubs/view";
import { station } from "./fixtures";
import { hub, source } from "./hub-fixtures";

const meta = { checked: "2026-11-28", base: "https://example.org" };

const query = (search: string) => parseHubQuery(new URLSearchParams(search));

describe("parseHubQuery, unknown parameters", () => {
  it("refuses a parameter it does not take, naming it and the ones it does", () => {
    const bad = query("status=open&top_kw=350");
    expect(bad.ok).toBe(false);
    if (!bad.ok) {
      expect(bad.error).toContain('"top_kw"');
      for (const name of HUB_QUERY_PARAMS) expect(bad.error).toContain(name);
    }
    expect(query("megawatts=true").ok).toBe(false);
    expect(query("STATUS=open").ok).toBe(false);
  });

  it("takes every parameter it documents", () => {
    for (const name of HUB_QUERY_PARAMS) expect(query(`${name}=`).ok, name).toBe(true);
  });

  it("is never sent one by the site's own links", () => {
    for (const filter of HUB_FILTERS) {
      const params = apiParams(filter.id, { state: "CA", operator: "WattEV", near: "los-angeles-ca" });
      for (const name of params.keys())
        expect(HUB_QUERY_PARAMS as readonly string[], filter.id).toContain(name);
      expect(parseHubQuery(params).ok, filter.id).toBe(true);
    }
  });
});

describe("parseHubQuery, min_kw", () => {
  it("reads a number of kW and refuses anything else", () => {
    expect(query("min_kw=350")).toEqual({ ok: true, query: { status: "all", access: "all", minKw: 350 } });
    expect(query("min_kw=62.5")).toMatchObject({ ok: true, query: { minKw: 62.5 } });
    for (const bad of ["fast", "-1", "1e3", "350kW", "9999999"]) {
      const parsed = query(`min_kw=${bad}`);
      expect(parsed.ok, bad).toBe(false);
      if (!parsed.ok) expect(parsed.error).toContain("min_kw");
    }
  });

  it("keeps hubs whose top power is at least that, leaving out those that state none", () => {
    const list = [
      hub({ slug: "fast", chargers: [{ count: 4, connector: "CCS", kw: 400 }] }),
      hub({ slug: "slow", chargers: [{ count: 4, connector: "CCS", kw: 150 }] }),
      hub({ slug: "unstated", chargers: [{ count: 4, connector: null, kw: null }] }),
      hub({ slug: "none", chargers: [] }),
      // Its 750 kW plugs are Megachargers, for the Tesla Semi only: its top_kw is 150.
      hub({
        slug: "ontario",
        chargers: [
          { count: 4, connector: "CCS", kw: 150 },
          { count: 2, connector: "Megacharger", kw: 750 },
        ],
      }),
    ];
    const kept = (search: string) => {
      const parsed = query(search);
      return parsed.ok ? filterHubs(list, parsed.query).map((entry) => entry.slug) : [];
    };
    expect(kept("min_kw=350")).toEqual(["fast"]);
    expect(kept("min_kw=150")).toEqual(["fast", "slow", "ontario"]);
    expect(kept("min_kw=0")).toEqual(["fast", "slow", "ontario"]);
  });
});

describe("parseHubQuery", () => {
  it("defaults both filters to all", () => {
    expect(query("")).toEqual({ ok: true, query: { status: "all", access: "all" } });
    expect(query("status=&access=all")).toEqual({ ok: true, query: { status: "all", access: "all" } });
  });

  it("takes one value or a comma-separated list, in any case, in the list's own order", () => {
    expect(query("status=open")).toEqual({ ok: true, query: { status: ["open"], access: "all" } });
    expect(query("status=Announced,%20open&access=any-truck,reservation")).toEqual({
      ok: true,
      query: { status: ["open", "announced"], access: ["any-truck", "reservation"] },
    });
    expect(query("status=open,all")).toEqual({ ok: true, query: { status: "all", access: "all" } });
  });

  it("refuses an unknown value and says what is allowed", () => {
    const bad = query("status=planned");
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.error).toContain("open, building, announced, all");
    expect(query("access=trucks").ok).toBe(false);
  });
});

describe("parseHubQuery, the narrowing filters", () => {
  it("reads state and operator in any case, the two features and a place", () => {
    expect(query("state=tx&operator=wattev&megawatt=TRUE&pull_through=false&near=Los-Angeles-CA")).toEqual({
      ok: true,
      query: {
        status: "all",
        access: "all",
        state: "TX",
        operator: "wattev",
        megawatt: true,
        pullThrough: false,
        near: "los-angeles-ca",
      },
    });
  });

  it("refuses a state that is not a state, a feature that is not true or false, and a bad place", () => {
    const state = query("state=Texas");
    expect(state.ok).toBe(false);
    if (!state.ok) expect(state.error).toContain("two-letter");
    expect(query("megawatt=yes").ok).toBe(false);
    expect(query("near=los%20angeles").ok).toBe(false);
  });
});

describe("filterHubs", () => {
  const hubs = [
    hub({ slug: "a", status: "open", access: "any-truck" }),
    hub({ slug: "b", status: "building", access: "account" }),
    hub({ slug: "c", status: "open", access: "maker-network" }),
  ];
  const slugs = (q: HubQuery) => filterHubs(hubs, q).map((entry) => entry.slug);

  it("keeps hubs that match every filter", () => {
    expect(slugs({ status: "all", access: "all" })).toEqual(["a", "b", "c"]);
    expect(slugs({ status: ["open"], access: "all" })).toEqual(["a", "c"]);
    expect(slugs({ status: ["open"], access: ["maker-network", "account"] })).toEqual(["c"]);
  });

  it("narrows by state, operator, megawatt and pull-through", () => {
    const list = [
      hub({
        slug: "w",
        operator: "WattEV",
        chargers: [{ count: 2, connector: "MCS", kw: 1200 }],
        pullThrough: 4,
      }),
      hub({ slug: "t", operator: "Tesla", state: "TX" }),
      hub({ slug: "g", operator: "Greenlane", pullThrough: false }),
    ];
    const kept = (q: Partial<HubQuery>) =>
      filterHubs(list, { status: "all", access: "all", ...q }).map((entry) => entry.slug);
    expect(kept({ state: "TX" })).toEqual(["t"]);
    expect(kept({ operator: "WATTEV" })).toEqual(["w"]);
    expect(kept({ megawatt: true })).toEqual(["w"]);
    expect(kept({ megawatt: false })).toEqual(["t", "g"]);
    expect(kept({ megawatt: true, megawattTeslaOnly: false })).toEqual(["w"]);
    expect(kept({ pullThrough: true })).toEqual(["w"]);
  });

  it("keeps megawatt=true meaning any megawatt plug, and megawatt_tesla_only tells Tesla's apart", () => {
    const list = [
      hub({ slug: "mcs", chargers: [{ count: 2, connector: "MCS", kw: 1200 }] }),
      hub({
        slug: "ontario",
        chargers: [
          { count: 4, connector: "CCS", kw: 400 },
          { count: 2, connector: "Megacharger", kw: 750 },
        ],
      }),
      hub({ slug: "tesla", access: "maker-network", chargers: [{ count: 4, connector: "MCS", kw: 1200 }] }),
      hub({ slug: "ccs" }),
    ];
    const kept = (search: string) => {
      const parsed = query(search);
      return parsed.ok ? filterHubs(list, parsed.query).map((entry) => entry.slug) : parsed.error;
    };
    expect(kept("megawatt=true")).toEqual(["mcs", "ontario", "tesla"]);
    expect(kept("megawatt=true&megawatt_tesla_only=false")).toEqual(["mcs"]);
    expect(kept("megawatt_tesla_only=true")).toEqual(["ontario", "tesla"]);
    expect(kept("megawatt_tesla_only=maybe")).toContain("true or false");
  });

  it("keeps the hubs within 50 miles of a place, nearest first, a city-center point counting by that point", () => {
    const list = [
      hub({ slug: "far", lat: 36.74, lng: -119.79 }),
      hub({ slug: "city", lat: 34.1, lng: -118.2, coordsFrom: "city" }),
      hub({ slug: "near", lat: 34.03, lng: -118.4 }),
      hub({ slug: "pointless", lat: null, lng: null, coordsFrom: null }),
    ];
    const place = { slug: "los-angeles-ca", name: "Los Angeles", state: "CA", lat: 34.02, lng: -118.41 };
    expect(
      filterHubs(list, { status: "all", access: "all", near: place.slug }, place).map((entry) => entry.slug),
    ).toEqual(["near", "city"]);
  });
});

describe("one hub", () => {
  const reviewed = hub({ federalReviewed: true, federalIds: [10] });
  const stations = [station({ id: 10, lat: 34, lng: -118, vehicleClass: "HD", ports: 12 })];
  const facts = federalFactsBySlug([reviewed], stations)[reviewed.slug];
  const planned = hub({
    slug: "planned",
    status: "announced",
    chargers: [],
    expected: null,
    federalReviewed: true,
    federalIds: [20],
  });
  const plannedFacts = federalFactsBySlug(
    [planned],
    [
      station({
        id: 20,
        status: "P",
        expected: "2026-12-01",
        vehicleClass: "HD",
        ports: 48,
        maxKw: 240,
        portGroups: [{ connector: "CCS", kw: 240, count: 48 }],
      }),
    ],
  )[planned.slug];

  it("carries the whole record and its page, and keeps its reviewed federal ids", () => {
    const api = toApiHub(reviewed, meta, facts);
    expect(api).toMatchObject({
      slug: "example-yard-town",
      url: "https://example.org/hubs/example-yard-town",
      sources: reviewed.sources,
      federalIds: [10],
    });
  });

  it("carries the facts the CSV derives: top power, megawatt, Tesla-only megawatt and trailers", () => {
    const tesla = hub({
      access: "any-truck",
      trailerNote: "Trailers: Not permitted",
      chargers: [
        { count: 4, connector: "CCS", kw: 400 },
        { count: 2, connector: "Megacharger", kw: 750 },
      ],
    });
    expect(toApiHub(tesla, meta)).toMatchObject({
      topKw: 400,
      megawatt: true,
      megawattTeslaOnly: true,
      trailersPermitted: false,
    });
    expect(toApiHub(hub({ trailerNote: null }), meta).trailersPermitted).toBeNull();
  });

  it("carries no federal figure for an open hub, whose page shows none", () => {
    expect(toApiHub(reviewed, meta, facts).federal).toEqual({ expected: null, chargers: null, records: [] });
    expect(toApiHub(hub(), meta).federal).toEqual({ expected: null, chargers: null, records: [] });
  });

  it("carries a planned hub's record figures, and the record, only as its page shows them", () => {
    const api = toApiHub(planned, meta, plannedFacts);
    expect(Object.keys(api.federal).sort()).toEqual(["chargers", "expected", "records"]);
    expect(api.federal).toMatchObject({
      expected: "2026-12-01",
      chargers: 48,
      records: [{ id: 20, status: "planned", url: "https://afdc.energy.gov/stations/#/station/20" }],
    });
    // Calendar time can move ahead of both the manual review and the federal snapshot.
    expect(toApiHub(planned, { ...meta, asOf: "2026-12-25" }, plannedFacts).federal).toMatchObject({
      expected: null,
      chargers: api.federal.chargers,
    });
    // A date that has passed is no expected date; the chargers still stand in.
    expect(toApiHub(planned, { ...meta, checked: "2026-12-02" }, plannedFacts).federal).toMatchObject({
      expected: null,
      chargers: 48,
    });
    // The operator's own word stands, and the record has nothing to add.
    const stated = {
      ...planned,
      expected: "2027",
      chargers: [{ count: 10, connector: "CCS" as const, kw: 360 }],
    };
    expect(toApiHub(stated, meta, plannedFacts).federal).toEqual({
      expected: null,
      chargers: null,
      records: [],
    });
  });

  it("is a GeoJSON point, longitude first, or an unlocated feature with no point", () => {
    const feature = hubFeature(reviewed, meta, facts);
    expect(feature.geometry).toEqual({ type: "Point", coordinates: [-118, 34] });
    expect(feature.id).toBe("example-yard-town");
    expect(feature.properties).not.toHaveProperty("lat");
    expect(feature.properties.coordsFrom).toBe("operator");
    const pointless = hub({ lat: null, lng: null, coordsFrom: null });
    expect(hubFeature(pointless, meta).geometry).toBeNull();
  });
});

describe("lists", () => {
  const hubs = [hub({ slug: "a" }), hub({ slug: "b", lat: null, lng: null, coordsFrom: null })];
  const q: HubQuery = { status: "all", access: "all" };

  it("has the same count in JSON and GeoJSON, with the checked date on top and no federal snapshot date", () => {
    const json = JSON.parse(hubsJson(hubs, meta, q));
    const geo = JSON.parse(hubsGeoJson(hubs, meta, q));
    expect(json).toMatchObject({ checked: "2026-11-28", query: q, count: 2 });
    expect(json).not.toHaveProperty("federalAsOf");
    expect(geo).not.toHaveProperty("federalAsOf");
    expect(json.hubs).toHaveLength(2);
    expect(geo).toMatchObject({ type: "FeatureCollection", count: 2 });
    expect(geo.features).toHaveLength(2);
    expect(geo.features[1].geometry).toBeNull();
  });

  it("leaves the researchers' working notes out of every payload", () => {
    const noted = [hub({ slug: "a", notes: "LEAST SURE. No page I opened says so." })];
    expect(toApiHub(noted[0], meta)).not.toHaveProperty("notes");
    expect(JSON.parse(hubsJson(noted, meta, q)).hubs[0]).not.toHaveProperty("notes");
    expect(JSON.parse(hubsGeoJson(noted, meta, q)).features[0].properties).not.toHaveProperty("notes");
    expect(hubsCsv(noted, meta)).not.toContain("LEAST SURE");
  });
});

describe("CSV", () => {
  const parse = (line: string) => {
    // Enough of RFC 4180 for these rows: quoted fields with doubled quotes.
    const cells: string[] = [];
    let current = "";
    let quoted = false;
    for (let index = 0; index < line.length; index += 1) {
      const char = line[index];
      if (quoted) {
        if (char === '"' && line[index + 1] === '"') {
          current += '"';
          index += 1;
        } else if (char === '"') quoted = false;
        else current += char;
      } else if (char === '"') quoted = true;
      else if (char === ",") {
        cells.push(current);
        current = "";
      } else current += char;
    }
    cells.push(current);
    return cells;
  };
  const row = (target = hub(), facts: FederalFacts | null = null) =>
    Object.fromEntries(
      HUB_CSV_HEADER.map((name, index) => [name, parse(hubCsvRow(target, meta, facts))[index]]),
    );

  it("has a meaning for every column, and unique names", () => {
    expect(new Set(HUB_CSV_HEADER).size).toBe(HUB_CSV_HEADER.length);
    for (const column of HUB_CSV_COLUMNS) expect(column.meaning.length).toBeGreaterThan(5);
  });

  it("has no column that compares the hub with federal records", () => {
    expect(HUB_CSV_HEADER).not.toContain("federal_label");
    expect(HUB_CSV_HEADER).not.toContain("federal_detail");
    expect(HUB_CSV_HEADER).toEqual(
      expect.arrayContaining(["federal_ids", "federal_expected", "federal_chargers"]),
    );
    for (const gone of ["federal_as_of", "federal_status", "federal_top_kw"])
      expect(HUB_CSV_HEADER).not.toContain(gone);
  });

  it("keeps the columns in this order, the new ones at the end", () => {
    expect(HUB_CSV_HEADER).toEqual([
      "slug",
      "name",
      "operator",
      "host",
      "status",
      "opened",
      "expected",
      "access",
      "access_note",
      "street",
      "city",
      "state",
      "lat",
      "lng",
      "coords_from",
      "chargers",
      "charger_count",
      "megawatt",
      "top_kw",
      "pull_through",
      "trailer_note",
      "confidence",
      "checked",
      "source_url",
      "source_publisher",
      "source_read",
      "source_count",
      "federal_ids",
      "page_url",
      "federal_expected",
      "federal_chargers",
      "megawatt_tesla_only",
      "trailers_permitted",
    ]);
  });

  it("carries the address, the point and where it came from, the first source and the federal record", () => {
    const target = hub({
      street: "1 Main St",
      sources: [source({ url: "https://example.com/a", publisher: "Example", read: "2026-11-20" }), source()],
      federalReviewed: true,
      federalIds: [10, 11],
    });
    const facts = federalFactsBySlug(
      [target],
      [
        station({ id: 10, lat: 34, lng: -118, vehicleClass: "HD", ports: 8 }),
        station({ id: 11, lat: 34, lng: -118, vehicleClass: "HD", ports: 4 }),
      ],
    );
    expect(row(target, facts[target.slug])).toMatchObject({
      street: "1 Main St",
      lat: "34",
      lng: "-118",
      coords_from: "operator",
      chargers: "CCS 360 kW x 12",
      charger_count: "12",
      megawatt: "false",
      top_kw: "360",
      source_url: "https://example.com/a",
      source_publisher: "Example",
      source_read: "2026-11-20",
      source_count: "2",
      federal_ids: "10; 11",
      page_url: "https://example.org/hubs/example-yard-town",
      // Open, so its page shows no federal figure, and neither does the file.
      federal_expected: "",
      federal_chargers: "",
    });
  });

  it("fills the federal columns only with the figure a planned hub's page shows", () => {
    const planned = hub({
      status: "announced",
      chargers: [],
      expected: null,
      federalReviewed: true,
      federalIds: [20],
    });
    const stations = [
      station({
        id: 20,
        status: "P",
        expected: "2026-12-01",
        vehicleClass: "HD",
        ports: 48,
        maxKw: 240,
        portGroups: [{ connector: "CCS", kw: 240, count: 48 }],
      }),
    ];
    const facts = federalFactsBySlug([planned], stations);
    expect(row(planned, facts[planned.slug])).toMatchObject({
      federal_expected: "2026-12-01",
      federal_chargers: "48",
    });
    // The hub's own fields stay as its sources give them.
    expect(row(planned, facts[planned.slug])).toMatchObject({
      expected: "",
      chargers: "",
      charger_count: "",
    });
    expect(row(planned)).toMatchObject({ federal_expected: "", federal_chargers: "" });
    // The page shows no date that has passed, so neither does the file.
    const later = parse(hubCsvRow(planned, { ...meta, checked: "2027-01-05" }, facts[planned.slug]));
    expect(later[HUB_CSV_HEADER.indexOf("federal_expected")]).toBe("");
    expect(later[HUB_CSV_HEADER.indexOf("federal_chargers")]).toBe("48");
    // Where the operator states chargers and a date, the record adds nothing.
    const stated = {
      ...planned,
      expected: "2027",
      chargers: [{ count: 10, connector: "CCS" as const, kw: 360 }],
    };
    expect(row(stated, facts[planned.slug])).toMatchObject({ federal_expected: "", federal_chargers: "" });

    const api = toApiHub(planned, meta, facts[planned.slug]);
    expect(api.federal).toMatchObject({ expected: "2026-12-01", chargers: 48 });
    expect(api.expected).toBeNull();
    expect(api.chargers).toEqual([]);
    const json = JSON.parse(hubsJson([planned], meta, { status: "all", access: "all" }, facts));
    expect(json.hubs[0].federal).toMatchObject({ expected: "2026-12-01", chargers: 48 });
    const geo = JSON.parse(hubsGeoJson([planned], meta, { status: "all", access: "all" }, facts));
    expect(geo.features[0].properties.federal).toEqual(json.hubs[0].federal);
    expect(hubsCsv([planned], meta, facts)).toContain(",2026-12-01,48,false,\r\n");
  });

  it("agrees with the pages for every hub on the list", () => {
    const list = JSON.parse(
      readFileSync(path.join(process.cwd(), "data", "hubs", "hubs.json"), "utf8"),
    ) as HubList;
    const snapshot = JSON.parse(
      gunzipSync(readFileSync(path.join(process.cwd(), "data", "seed", "stations.json.gz"))).toString("utf8"),
    ) as Dataset;
    const facts = federalFactsBySlug(list.hubs, snapshot.stations);
    for (const entry of list.hubs) {
      // What the list, the hub page and the route check show (see app/(home)/data.ts and the hub page).
      const page = federalFallback(entry, facts[entry.slug], meta.checked);
      const cells = row(entry, facts[entry.slug] ?? null);
      expect(cells.federal_expected !== "", entry.slug).toBe(page.expected !== null);
      expect(cells.federal_chargers !== "", entry.slug).toBe(page.chargers !== null);
      if (entry.status === "open") {
        expect([cells.federal_expected, cells.federal_chargers], entry.slug).toEqual(["", ""]);
      }
      const api = toApiHub(entry, meta, facts[entry.slug] ?? null).federal;
      expect(api.records.length > 0, entry.slug).toBe(page.chargers !== null || page.expected !== null);
    }
  });

  it("keeps megawatt for any megawatt plug, leaves Megachargers out of top_kw, and says when they are Tesla only", () => {
    const ontario = hub({
      access: "any-truck",
      chargers: [
        { count: 4, connector: "CCS", kw: 400 },
        { count: 2, connector: "Megacharger", kw: 750 },
      ],
    });
    expect(row(ontario)).toMatchObject({ megawatt: "true", top_kw: "400", megawatt_tesla_only: "true" });
    const tesla = hub({ access: "maker-network", chargers: [{ count: 4, connector: "MCS", kw: 1200 }] });
    expect(row(tesla)).toMatchObject({ megawatt: "true", top_kw: "1200", megawatt_tesla_only: "true" });
    const wattev = hub({ chargers: [{ count: 3, connector: "MCS", kw: 1200 }] });
    expect(row(wattev)).toMatchObject({ megawatt: "true", top_kw: "1200", megawatt_tesla_only: "false" });
    expect(row(hub())).toMatchObject({ megawatt: "false", megawatt_tesla_only: "false" });
    // New columns go at the end, so the old ones keep their places.
    expect(HUB_CSV_HEADER.slice(-2)).toEqual(["megawatt_tesla_only", "trailers_permitted"]);
    expect(HUB_CSV_HEADER.indexOf("top_kw")).toBe(18);
  });

  it("says trailers are not permitted only where the operator says so, and never says they are", () => {
    expect(row(hub({ trailerNote: "Trailers: Not permitted" }))).toMatchObject({
      trailers_permitted: "false",
    });
    expect(row(hub({ trailerNote: "Dedicated trailer parking" }))).toMatchObject({ trailers_permitted: "" });
    expect(row(hub({ trailerNote: null }))).toMatchObject({ trailers_permitted: "" });
  });

  it("leaves empty what no source says", () => {
    const bare = hub({ street: null, lat: null, lng: null, coordsFrom: null, chargers: [], host: null });
    expect(row(bare)).toMatchObject({
      street: "",
      lat: "",
      lng: "",
      coords_from: "",
      chargers: "",
      charger_count: "",
      top_kw: "",
      pull_through: "",
      federal_ids: "",
      federal_expected: "",
      federal_chargers: "",
      trailers_permitted: "",
    });
  });

  it("guards text cells that would open as a spreadsheet formula", () => {
    for (const lead of ["=", "+", "-", "@"]) {
      const cells = row(hub({ name: `${lead}HYPERLINK("x")`, operator: `${lead}1+1` }));
      expect(cells.name).toBe(`'${lead}HYPERLINK("x")`);
      expect(cells.operator).toBe(`'${lead}1+1`);
    }
    // A negative longitude is a number, not text, so it stays as it is.
    expect(row(hub({ lng: -118.25 })).lng).toBe("-118.25");
  });

  it("quotes commas, quotes and line breaks", () => {
    const line = hubCsvRow(hub({ name: 'Yard "A", north\nside' }), meta);
    expect(line).toContain('"Yard ""A"", north\nside"');
  });

  it("opens with a byte-order mark and the header, one CRLF line per hub", () => {
    const hubs = [hub({ slug: "a" }), hub({ slug: "b" })];
    const csv = hubsCsv(hubs, meta);
    expect(csv.startsWith(`﻿${HUB_CSV_HEADER.join(",")}\r\n`)).toBe(true);
    expect(csv.endsWith("\r\n")).toBe(true);
    expect(csv.split("\r\n")).toHaveLength(4);
  });
});

describe("charger and pull-through words", () => {
  it("says each kind of charger, and what a source leaves out", () => {
    expect(
      chargersText([
        { count: 47, connector: "CCS", kw: 360 },
        { count: 3, connector: "MCS", kw: 1200 },
      ]),
    ).toBe("CCS 360 kW x 47; MCS 1200 kW x 3");
    expect(chargersText([{ count: null, connector: "Megacharger", kw: 750 }])).toBe(
      "Megacharger 750 kW, count not stated",
    );
    expect(chargersText([{ count: 26, connector: null, kw: null }])).toBe("Plug not stated x 26");
    expect(chargersText([])).toBe("");
  });

  it("gives a pull-through count, yes or no", () => {
    expect(pullThroughText(4)).toBe("4");
    expect(pullThroughText(true)).toBe("yes");
    expect(pullThroughText(false)).toBe("no");
    expect(pullThroughText(null)).toBeNull();
  });
});

describe("fileSentence", () => {
  const count = (total: number, reported = 0) => ({ total, confirmed: total - reported, reported });

  it("says how many hubs each file holds, how many are reported, and each status", () => {
    const counts = { all: count(68, 8), open: count(32, 8), building: count(8), announced: count(28) };
    const text = fileSentence(counts);
    expect(text).toBe(
      "Each file includes 68 hubs (32 open, 8 being built and 28 announced). 60 are confirmed and 8 are reported.",
    );
    expect(text.split(/\s+/).length).toBeLessThanOrEqual(30);
  });

  it("reads right at the edges", () => {
    expect(fileSentence({ all: count(0), open: count(0), building: count(0), announced: count(0) })).toBe(
      "There are no hubs to download yet.",
    );
    expect(fileSentence({ all: count(1), open: count(1), building: count(0), announced: count(0) })).toBe(
      "Each file includes 1 open hub. Its status is confirmed.",
    );
    expect(fileSentence({ all: count(5), open: count(0), building: count(2), announced: count(3) })).toBe(
      "Each file includes 5 hubs (2 being built and 3 announced). All are confirmed.",
    );
  });
});
