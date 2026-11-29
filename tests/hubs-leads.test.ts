import { describe, expect, it } from "vitest";
import type { Station } from "@/lib/data/types";
import {
  comparePage,
  decodeEntities,
  expectedBy,
  federalChanges,
  federalLeads,
  fold,
  haystacks,
  matchQuote,
  operatorWord,
  otherListLeads,
  pageOutcome,
  quotePieces,
  sourceText,
  squash,
  stableText,
  staleHubs,
  textHash,
  trackFederal,
  visibleText,
  type FetchResult,
  type OtherSite,
  type PageCheck,
  type QuoteCheck,
} from "@/lib/hubs/leads";
import { hub } from "./hub-fixtures";

function station(overrides: Partial<Station> = {}): Station {
  return {
    id: 1,
    name: "Example Charging Station",
    street: "1 Main St",
    city: "Town",
    state: "CA",
    zip: null,
    lat: 35,
    lng: -119,
    network: null,
    status: "E",
    access: "public",
    vehicleClass: null,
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

const ok = (body: string, contentType = "text/html; charset=utf-8"): FetchResult => ({
  status: 200,
  contentType,
  body,
  error: null,
});

const filler = "Charging for fleets. ".repeat(20);

describe("visibleText", () => {
  it("drops the head, scripts, styles and comments and decodes entities", () => {
    const html = `<html><head><title>T</title><style>p{}</style></head><body><!-- hidden -->
      <p>Open&nbsp;24/7 &amp; staffed</p><script>var x = "secret";</script><p>Gate&rsquo;s open</p></body></html>`;
    expect(visibleText(html)).toBe("Open 24/7 & staffed Gate’s open");
  });

  it("keeps text a page hides until a click", () => {
    expect(visibleText(`<div hidden><p>Fresno</p></div><button>Show more</button>`)).toBe("Fresno Show more");
  });

  it("decodes numeric references", () => {
    expect(decodeEntities("&#8220;Hub&#x201D; &unknown;")).toBe("“Hub” &unknown;");
  });
});

describe("quotePieces", () => {
  it("splits on [...], ... and … and drops quote marks around a piece", () => {
    expect(quotePieces(`“Open now” [...] 12 chargers ... "Pull-through lanes" … Reservations taken`)).toEqual(
      ["Open now", "12 chargers", "Pull-through lanes", "Reservations taken"],
    );
  });

  it("drops pieces too short to say anything", () => {
    expect(quotePieces("Open [...] CA [...] 24 MCS chargers")).toEqual(["24 MCS chargers"]);
  });
});

describe("matchQuote", () => {
  const page = squash(
    visibleText(`<p>Greenlane Center<sup>™</sup> Colton, CA</p><p>Open 24/7 — 12 × 400kW
    CCS <b>Pull-through</b> chargers</p><p>It’s “OEM-agnostic”.</p>`),
  );

  it("finds a quote across curly quotes, dashes, spacing, case and tags", () => {
    const match = matchQuote(
      `greenlane center™ colton, ca [...] OPEN 24/7 - 12 x 400kW CCS Pull-through chargers [...] It's "OEM-agnostic"`,
      page,
    );
    expect(match).toEqual({
      status: "found",
      pieces: 3,
      found: 3,
      inSourceOnly: 0,
      assembled: 0,
      words: 14,
      wordsFound: 14,
      missing: [],
    });
  });

  it("says which pieces are gone", () => {
    const match = matchQuote("Open 24/7 [...] 29 x 240kW CCS Bobtail chargers", page);
    expect(match.status).toBe("partial");
    expect(match.found).toBe(1);
    expect(match.missing).toEqual(["29 x 240kW CCS Bobtail chargers"]);
  });

  it("is missing when no piece is on the page", () => {
    expect(matchQuote("Coming soon to Barstow", page).status).toBe("missing");
  });

  it("falls back to data inside a script and counts it", () => {
    const html = `<div id="app"></div><script>self.data={"card":"Fresno County, CA \\u2013 15 cords"}</script>`;
    const match = matchQuote(
      "Fresno County, CA – 15 cords",
      squash(visibleText(html)),
      squash(sourceText(html)),
    );
    expect(match).toMatchObject({ status: "found", found: 1, inSourceOnly: 1 });
  });

  // WattEV's locations page keeps each site as data; a quote joins its card to its details panel.
  const site = (fields: string) => `{${fields.replace(/"/g, '\\"')}}`;
  const data = haystacks(
    `<div>Our locations</div><script>self.__next_f.push([1,"[${site(
      `"name":"Fresno","region":"Fresno County, CA","address":"4131 S Chestnut Ave, Fresno, CA 93725","status":"Operating","useCase":"Corridor","detail":"Central Valley stop.","access":"24/7 access","specs":[{"label":"CCS charging","value":"15 cords · 240 kW"}]`,
    )},${site(`"name":"Baker","region":"San Bernardino County, CA","status":"Planned"`)}]"])</script>`,
  );

  it("finds a quote whose runs the page holds in another order, and counts it", () => {
    const card =
      "Fresno County, CA Operating Corridor 24/7 access ADDRESS 4131 S Chestnut Ave, Fresno, CA 93725";
    const match = matchQuote(`${card} ... CCS charging 15 cords · 240 kW`, data.visible, data.source);
    expect(match).toEqual({
      status: "found",
      pieces: 2,
      found: 2,
      inSourceOnly: 1,
      assembled: 1,
      words: 21,
      wordsFound: 21,
      missing: [],
    });
  });

  it("finds values the page keeps side by side once their keys are set aside", () => {
    const match = matchQuote("Baker San Bernardino County, CA Planned", data.visible, data.source);
    expect(match).toMatchObject({ status: "found", inSourceOnly: 1, assembled: 0 });
  });

  it("does not assemble a changed number from loose digits", () => {
    const match = matchQuote("CCS charging 18 cords · 240 kW", data.visible, data.source);
    expect(match).toMatchObject({ status: "missing", words: 6, wordsFound: 5 });
  });

  it("counts the words it can still find in a quote that only a browser shows whole", () => {
    // "Address to be announced" is drawn by the page's script, not sent with it.
    const match = matchQuote(
      "Baker San Bernardino County, CA Planned Address to be announced",
      data.visible,
      data.source,
    );
    expect(match).toMatchObject({ status: "missing", words: 10, wordsFound: 7 });
  });
});

describe("pageOutcome", () => {
  it("reads an ordinary page", () => {
    expect(pageOutcome(ok("x"), filler)).toEqual({ outcome: "read", reason: null });
  });

  it("calls a blocked, missing, failed or rate-limited page could-not-read", () => {
    for (const [status, reason] of [
      [403, "blocked (HTTP 403)"],
      [404, "not found (HTTP 404)"],
      [429, "rate limited (HTTP 429)"],
      [500, "HTTP 500"],
    ] as const) {
      expect(pageOutcome({ ...ok(""), status }, filler)).toEqual({ outcome: "could-not-read", reason });
    }
    expect(
      pageOutcome({ status: null, contentType: null, body: "", error: "timed out after 20 s" }, ""),
    ).toEqual({
      outcome: "could-not-read",
      reason: "timed out after 20 s",
    });
  });

  it("calls a challenge page, a script-drawn page or a PDF could-not-read", () => {
    expect(
      pageOutcome(ok("x"), `Just a moment... Enable JavaScript and cookies to continue ${filler}`).outcome,
    ).toBe("could-not-read");
    expect(pageOutcome(ok("x"), "Loading").reason).toMatch(/drawn by scripts/);
    expect(pageOutcome(ok("x", "application/pdf"), filler).reason).toBe("not a web page (application/pdf)");
  });

  it("does not call a real page a wall because its newsletter form says captcha", () => {
    expect(pageOutcome(ok("x"), `${filler} Sign up: Full Name * Email * CAPTCHA Submit`).outcome).toBe(
      "read",
    );
    expect(pageOutcome(ok("x"), `${filler.repeat(10)} Access denied to the staff area.`).outcome).toBe(
      "read",
    );
  });
});

describe("comparePage", () => {
  const quote = (overrides: Partial<QuoteCheck> = {}): QuoteCheck => ({
    hub: "example-yard-town",
    source: 0,
    quoteHash: "q1",
    status: "found",
    pieces: 2,
    found: 2,
    inSourceOnly: 0,
    assembled: 0,
    words: 10,
    wordsFound: 10,
    missing: [],
    last: null,
    flags: [],
    ...overrides,
  });
  const page = (overrides: Partial<PageCheck> = {}): PageCheck => ({
    url: "https://example.com/locations",
    outcome: "read",
    reason: null,
    httpStatus: 200,
    finalUrl: null,
    textHash: "aaaa",
    textChars: 900,
    hashDate: null,
    flags: [],
    quotes: [quote()],
    ...overrides,
  });

  it("flags nothing on the first run and dates what it read", () => {
    const out = comparePage(undefined, page(), "2026-11-29");
    expect(out.flags).toEqual([]);
    expect(out.hashDate).toBe("2026-11-29");
    expect(out.quotes[0].last).toEqual({ status: "found", found: 2, wordsFound: 10, date: "2026-11-29" });
  });

  it("flags a quote that was never whole when the page loses more of its words", () => {
    const never = (wordsFound: number) => [quote({ status: "missing", found: 0, wordsFound })];
    const before = comparePage(undefined, page({ quotes: never(8) }), "2026-11-29");
    expect(comparePage(before, page({ quotes: never(8) }), "2026-12-06").flags).toEqual([]);
    expect(comparePage(before, page({ quotes: never(6) }), "2026-12-06").flags).toEqual(["quote lost"]);
  });

  it("flags changed text and a lost quote", () => {
    const before = comparePage(undefined, page(), "2026-11-29");
    const after = comparePage(
      before,
      page({ textHash: "bbbb", quotes: [quote({ status: "partial", found: 1, missing: ["12 chargers"] })] }),
      "2026-12-06",
    );
    expect(after.flags).toEqual(["text changed", "quote lost"]);
    expect(after.quotes[0].flags).toEqual(["quote lost"]);
  });

  it("calls a blocked page could-not-read, not changed, and keeps its last read", () => {
    const before = comparePage(undefined, page(), "2026-11-29");
    const blocked = comparePage(
      before,
      page({
        outcome: "could-not-read",
        reason: "blocked (HTTP 403)",
        httpStatus: 403,
        textHash: null,
        textChars: null,
        quotes: [quote({ status: "not checked", pieces: 0, found: 0 })],
      }),
      "2026-12-06",
    );
    expect(blocked.flags).toEqual(["stopped loading"]);
    expect(blocked.textHash).toBe("aaaa");
    expect(blocked.hashDate).toBe("2026-11-29");
    expect(blocked.quotes[0].last).toEqual({ status: "found", found: 2, wordsFound: 10, date: "2026-11-29" });

    // A week later it loads again, unchanged: compared with the last read, not with the blocked week.
    const back = comparePage(blocked, page(), "2026-12-13");
    expect(back.flags).toEqual(["loads again"]);
  });

  it("starts a reworded quote fresh", () => {
    const before = comparePage(undefined, page(), "2026-11-29");
    const after = comparePage(
      before,
      page({ quotes: [quote({ quoteHash: "q2", found: 0, status: "missing" })] }),
      "2026-12-06",
    );
    expect(after.flags).toEqual([]);
  });
});

describe("federal records", () => {
  const hubs = [
    hub({ slug: "wattev-fresno", federalIds: [10], federalReviewed: true, lat: 36.7, lng: -119.8 }),
  ];

  it("reports status, port and class changes and a record that left", () => {
    const before = trackFederal(
      hubs,
      new Map([[10, station({ id: 10, status: "P", ports: 4, vehicleClass: null })]]),
    );
    const after = trackFederal(
      hubs,
      new Map([[10, station({ id: 10, status: "E", ports: 8, vehicleClass: "HD" })]]),
    );
    expect(federalChanges(null, before)).toEqual([]);
    expect(federalChanges(before, after)).toEqual([
      {
        id: 10,
        hubs: ["wattev-fresno"],
        name: "Example Charging Station",
        changes: ["status planned to open", "ports 4 to 8", "vehicle class none to HD"],
      },
    ]);
    expect(federalChanges(after, trackFederal(hubs, new Map()))[0].changes).toEqual(["no longer listed"]);
  });

  it("lists unclaimed records with a truck sign or within 300 m of a hub, and marks the new ones", () => {
    const stations = [
      station({ id: 10, lat: 36.7, lng: -119.8 }), // the hub's own record: claimed
      station({ id: 11, name: "Iowa 80 Truckstop DC 1", lat: 41.6, lng: -90.8 }),
      station({ id: 12, name: "Car wash chargers", lat: 36.701, lng: -119.8 }), // about 111 m away
      station({ id: 13, name: "Mall chargers", lat: 36.71, lng: -119.8 }), // about 1.1 km away
      station({ id: 14, name: "Ford Truck Center", lat: 40, lng: -100 }),
    ];
    const leads = federalLeads(stations, hubs, new Set([11]));
    expect(leads.map((lead) => [lead.id, lead.why, lead.new])).toEqual([
      [11, ["truck words in the name"], false],
      [12, ["111 m from wattev-fresno"], true],
    ]);
  });

  it("leaves a hub placed at its city's center out of the distance test", () => {
    const cityHub = [hub({ slug: "x", coordsFrom: "city", lat: 36.7, lng: -119.8 })];
    expect(federalLeads([station({ id: 12, lat: 36.701, lng: -119.8 })], cityHub, null)).toEqual([]);
  });

  it("marks a lead already settled in the ledger", () => {
    const settled = { "11": { date: "2026-11-28", note: "Car charger at a truck stop." } };
    const leads = federalLeads([station({ id: 11, name: "Iowa 80 Truckstop DC 1" })], hubs, null, settled);
    expect(leads[0].triaged).toEqual(settled["11"]);
  });
});

describe("other lists", () => {
  const site = (overrides: Partial<OtherSite> = {}): OtherSite => ({
    name: "New Truck Hub",
    operator: "Acme Charging",
    city: "Fontana",
    state: "CA",
    status: "Open",
    access: "Public",
    lat: 34.1,
    lng: -117.4,
    ...overrides,
  });
  const hubs = [
    hub({
      slug: "greenlane-colton",
      name: "Colton, CA",
      operator: "Greenlane",
      city: "Colton",
      lat: 34.05,
      lng: -117.3,
    }),
    hub({
      slug: "tesla-ta-ontario",
      name: "TA Ontario",
      operator: "bp pulse",
      host: "TravelCenters of America",
      city: "Ontario",
      lat: 34.06,
      lng: -117.6,
    }),
    hub({
      slug: "wattev-stockton",
      name: "Stockton",
      operator: "WattEV",
      city: "Stockton",
      coordsFrom: "city",
      lat: 37.95,
      lng: -121.29,
    }),
  ];

  it("folds names and finds the operator word", () => {
    expect(fold("Greenlane Center™ – Colton")).toBe("greenlane center colton");
    expect(operatorWord("The Terawatt Infrastructure, Inc.")).toBe("terawatt");
  });

  it("drops sites near a hub, with a hub's name, or with its operator or host in its city", () => {
    const leads = otherListLeads(
      [
        site(), // a lead
        site({ name: "Greenlane Colton", operator: null, lat: 34.0505, lng: -117.3 }), // within 1 km
        site({ name: "TA Ontario", lat: 40, lng: -100 }), // same name
        site({
          name: "Truck stop chargers",
          operator: "TravelCenters of America",
          city: "Ontario",
          lat: null,
          lng: null,
        }), // host and city
        site({ name: "WattEV Stockton", operator: null, city: "Stockton", lat: 37.9, lng: -121.2 }), // operator word in the name, same city
      ],
      hubs,
      [],
      null,
    );
    expect(leads.map((lead) => lead.name)).toEqual(["New Truck Hub"]);
    expect(leads[0].nearestHub?.slug).toBe("greenlane-colton");
    expect(leads[0].new).toBe(false);
  });

  it("drops an operator's site that names a hub's town though the list files it under another", () => {
    const terawatt = hub({
      slug: "terawatt-rialto",
      name: "Rialto (Inland Empire Hub)",
      operator: "Terawatt Infrastructure",
      city: "Rialto",
      coordsFrom: "city",
    });
    const leads = otherListLeads(
      [
        site({ name: "Terawatt - Rialto", operator: "Terawatt Infrastructure", city: "Bloomington" }),
        site({ name: "Terawatt - Fontana", operator: "Terawatt Infrastructure", city: "Fontana" }),
        site({ name: "Rialto Truck Wash", operator: "Acme", city: "Bloomington" }),
        site({ name: "Terawatt - Rialto", operator: "Terawatt", city: "Rialto", state: "Nevada" }),
      ],
      [terawatt],
      [],
      null,
    );
    expect(leads.map((lead) => `${lead.name} ${lead.state}`)).toEqual([
      "Rialto Truck Wash CA",
      "Terawatt - Fontana CA",
      "Terawatt - Rialto Nevada",
    ]);
  });

  it("reads a state written out in full", () => {
    const leads = otherListLeads(
      [site({ name: "WattEV Stockton", operator: null, city: "Stockton", state: "California" })],
      hubs,
      [],
      null,
    );
    expect(leads).toEqual([]);
  });

  it("marks a lead already settled in the ledger", () => {
    const settled = { "new truck hub|fontana|ca": { date: "2026-12-06", note: "Single-fleet depot." } };
    expect(otherListLeads([site()], hubs, [], null, settled)[0].triaged).toEqual(
      settled["new truck hub|fontana|ca"],
    );
  });

  it("does not use a city-center point for the 1 km test", () => {
    const leads = otherListLeads(
      [site({ name: "Other Yard", operator: "Other", city: "Stockton", lat: 37.95, lng: -121.29 })],
      hubs,
      [],
      null,
    );
    expect(leads).toHaveLength(1);
  });

  it("marks leads that match a dropped record, and new ones", () => {
    const dropped = [
      {
        slug: "voltera-wilmington",
        name: "Wilmington",
        operator: "Voltera",
        host: null,
        city: "Wilmington",
        state: "CA",
        reason: "Stale announcement",
      },
    ];
    const leads = otherListLeads(
      [
        site({
          name: "Voltera Wilmington",
          operator: "Voltera Power",
          city: "Wilmington",
          lat: 33.78,
          lng: -118.26,
        }),
        site(),
      ],
      hubs,
      dropped,
      new Set(["new truck hub|fontana|ca"]),
    );
    expect(leads.map((lead) => [lead.name, lead.alreadyDropped?.slug ?? null, lead.new])).toEqual([
      ["New Truck Hub", null, false],
      ["Voltera Wilmington", "voltera-wilmington", true],
    ]);
  });
});

describe("expectedBy", () => {
  it.each([
    ["Q1 2027", "2027-03-31"],
    ["2027 Q4", "2027-12-31"],
    ["early 2027", "2027-04-30"],
    ["mid-2027", "2027-08-31"],
    ["late 2026", "2026-12-31"],
    ["2026", "2026-12-31"],
    ["December 2026", "2026-12-31"],
    ["Dec. 15, 2026", "2026-12-15"],
    ["2027-02", "2027-02-28"],
    ["2026-12-15", "2026-12-15"],
    ["H1 2027", "2027-06-30"],
    ["summer 2027", "2027-09-22"],
    ["operations by 2029 (construction 2027)", "2029-12-31"],
    ["soon", null],
    [null, null],
  ])("%s ends %s", (text, end) => {
    expect(expectedBy(text)).toBe(end);
  });
});

describe("staleHubs", () => {
  it("lists passed or unreadable expected dates and old reads, and leaves open hubs' dates alone", () => {
    const hubs = [
      hub({ slug: "a", status: "building", expected: "Q3 2026", checked: "2026-11-28" }),
      hub({ slug: "b", status: "announced", expected: "when permits allow", checked: "2026-11-28" }),
      hub({ slug: "c", status: "announced", expected: "2026", checked: "2026-11-28" }),
      hub({ slug: "d", status: "open", expected: "2025", checked: "2026-09-01" }),
      hub({ slug: "e", status: "open", expected: null, checked: "2026-10-30" }),
    ];
    // c's "2026" runs to December 31; e's newest source is exactly 60 days old.
    expect(staleHubs(hubs, "2026-12-29").map((stale) => [stale.slug, stale.why])).toEqual([
      ["a", ["expected date passed (Q3 2026 ended 2026-09-30)"]],
      ["b", ["expected date not understood"]],
      ["d", ["newest source read 119 days ago"]],
    ]);
  });
});

describe("textHash", () => {
  it("is short and stable", () => {
    expect(textHash("Open now")).toBe(textHash("Open now"));
    expect(textHash("Open now")).toHaveLength(16);
    expect(textHash("Open now")).not.toBe(textHash("Closed"));
  });

  it("sets aside fuel prices and times, not charger counts", () => {
    const page = (diesel: string, ago: string, clock: string, chargers: number) =>
      stableText(
        `Fuel Prices Diesel #2 ${diesel} E15 $2.89 Updated ${ago} ago Showers Updated at ${clock} ${chargers} MCS Chargers 1.2 Megawatts`,
      );
    expect(page("$5.69", "3 hours", "5:44 PM", 4)).toBe(page("$5.79", "1 day", "11:02 am", 4));
    expect(page("$5.69", "3 hours", "5:44 PM", 4)).not.toBe(page("$5.69", "3 hours", "5:44 PM", 6));
  });
});
