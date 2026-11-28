import { describe, expect, it } from "vitest";
import { activeFilters, DEFAULT_STATE, parseState, serializeState, stateQuery } from "@/lib/finder/state";

describe("finder URL state", () => {
  it("reads an empty query as the defaults", () => {
    expect(parseState(new URLSearchParams())).toEqual(DEFAULT_STATE);
    expect(stateQuery(DEFAULT_STATE)).toBe("");
  });

  it("round-trips every setting", () => {
    const state = {
      ...DEFAULT_STATE,
      reach: "every" as const,
      minKw: 350 as const,
      connectors: ["MCS" as const, "NACS" as const],
      status: "planned" as const,
      network: "WATT_EV",
      state: "CA",
      saved: true,
      sort: "nearest" as const,
      site: 347218,
      view: { zoom: 7.25, lat: 36.1234, lng: -119.5678 },
    };
    const query = stateQuery(state);
    expect(query).toBe(
      "?class=every&kw=350&conn=mcs,nacs&status=planned&network=WATT_EV&state=CA&saved=1&sort=nearest&site=347218&map=7.25/36.1234/-119.5678",
    );
    expect(parseState(new URLSearchParams(query))).toEqual(state);
  });

  it("keeps connectors in the panel's order and drops unknown ones", () => {
    const state = parseState(new URLSearchParams("conn=nacs,j1772,MCS,ccs"));
    expect(state.connectors).toEqual(["MCS", "CCS", "NACS"]);
  });

  it("falls back to defaults for values it does not understand", () => {
    const state = parseState(
      new URLSearchParams("reach=cars&kw=200&status=closed&state=California&site=-4&sort=random&map=99/0/0"),
    );
    expect(state).toEqual(DEFAULT_STATE);
  });

  it("reads the links other pages make, and the older reach parameter", () => {
    expect(parseState(new URLSearchParams("class=hd")).reach).toBe("hd");
    expect(parseState(new URLSearchParams("class=md")).reach).toBe("trucks");
    expect(parseState(new URLSearchParams("reach=every")).reach).toBe("every");
    expect(parseState(new URLSearchParams("site=347218")).site).toBe(347218);
  });

  it("leaves defaults out of the query", () => {
    expect(serializeState({ ...DEFAULT_STATE, status: "open" }).toString()).toBe("status=open");
  });

  it("lists the filters that are set", () => {
    expect(activeFilters(DEFAULT_STATE)).toEqual([]);
    expect(activeFilters({ ...DEFAULT_STATE, connectors: ["CCS"], reach: "hd" })).toEqual([
      "reach",
      "connectors",
    ]);
  });
});
