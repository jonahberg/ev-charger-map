import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { PlacesPayload } from "@/lib/finder/places";
import { filterHubs, parseHubQuery } from "@/lib/hubs/export";
import { HUB_FILTERS, filtersOf } from "@/lib/hubs/filter";
import { findPlace } from "@/lib/hubs/places";
import type { Hub, HubList } from "@/lib/hubs/types";
import {
  activeShow,
  apiParams,
  EMPTY_VIEW,
  narrow,
  operatorName,
  operatorOptions,
  parseView,
  showCounts,
  stateOptions,
  viewHref,
  type ViewItem,
} from "@/lib/hubs/view";
import { hub } from "./hub-fixtures";

const item = (hub: Hub): ViewItem & { slug: string } => ({
  slug: hub.slug,
  filters: filtersOf(hub),
  state: hub.state,
  operator: hub.operator,
  point: hub.lat !== null && hub.lng !== null ? { lat: hub.lat, lng: hub.lng } : null,
});

const params = (search: string) => new URLSearchParams(search);

describe("parseView and viewHref", () => {
  it("reads every filter, in any case, and drops what it does not know", () => {
    expect(parseView(params("show=announced&state=tx&operator=wattev&near=Los-Angeles-CA"))).toEqual({
      show: "announced",
      state: "TX",
      operator: "wattev",
      near: "los-angeles-ca",
    });
    expect(parseView(params("show=nonsense&state=zz&operator=%20&near=los angeles"))).toEqual(EMPTY_VIEW);
  });

  it("writes a linkable address that leaves the default filter out and survives odd names", () => {
    expect(viewHref(EMPTY_VIEW)).toBe("/");
    expect(viewHref({ ...EMPTY_VIEW, show: "open", state: "TX" })).toBe("/?state=TX");
    const odd = viewHref({ ...EMPTY_VIEW, show: "building", operator: "Tom's Truck Center" });
    expect(odd).toBe("/?show=building&operator=Tom%27s+Truck+Center");
    expect(parseView(new URL(odd, "https://example.org").searchParams).operator).toBe("Tom's Truck Center");
  });
});

describe("narrowing", () => {
  const items = [
    item(hub({ slug: "a", state: "CA", operator: "WattEV", lat: 34.05, lng: -118.25 })),
    item(hub({ slug: "b", state: "CA", operator: "Tesla", status: "announced", lat: 34.1, lng: -118.2 })),
    item(hub({ slug: "c", state: "TX", operator: "Tesla", lat: 32.78, lng: -96.6 })),
    item(hub({ slug: "d", state: "CA", operator: "WattEV", lat: 36.74, lng: -119.79 })),
  ];
  const la = { slug: "los-angeles-ca", name: "Los Angeles", state: "CA", lat: 34.02, lng: -118.41 };

  it("keeps the state, the operator in any case and the hubs within 50 miles, nearest first", () => {
    const scope = { state: "CA", operator: "wattev", place: null };
    expect(narrow(items, scope, "open").map((entry) => entry.item.slug)).toEqual(["a", "d"]);
    const near = narrow(items, { state: null, operator: null, place: la });
    expect(near.map((entry) => entry.item.slug)).toEqual(["a", "b"]);
    expect(near[0].miles).toBeGreaterThan(0);
    expect(near[0].miles).toBeLessThan(near[1].miles ?? 0);
  });

  it("counts each status filter within the scope", () => {
    expect(showCounts(items, { state: "CA", operator: null, place: null })).toMatchObject({
      open: 2,
      announced: 1,
    });
  });

  it("falls to the first filter with hubs when the URL names none and the default is empty", () => {
    const counts = showCounts(items, { state: null, operator: "tesla", place: la });
    expect(activeShow(EMPTY_VIEW, counts)).toBe("announced");
    expect(activeShow({ ...EMPTY_VIEW, show: "open" }, counts)).toBe("open");
  });

  it("lists only the states and operators with hubs in the rest of the view, of any status, most first", () => {
    expect(stateOptions(items, { state: null, operator: "Tesla", place: null })).toEqual([
      { value: "CA", label: "California", count: 1 },
      { value: "TX", label: "Texas", count: 1 },
    ]);
    expect(operatorOptions(items, { state: "CA", operator: null, place: null })).toEqual([
      { value: "WattEV", label: "WattEV", count: 2 },
      { value: "Tesla", label: "Tesla", count: 1 },
    ]);
    expect(stateOptions(items, { state: null, operator: "WattEV", place: null })).toEqual([
      { value: "CA", label: "California", count: 2 },
    ]);
    expect(operatorName(items, "wattev")).toBe("WattEV");
  });

  it("keeps the chosen value in its list even with no hub, so the control can show it", () => {
    expect(stateOptions(items, { state: "NV", operator: null, place: null }).at(-1)).toEqual({
      value: "NV",
      label: "Nevada",
      count: 0,
    });
    expect(operatorOptions(items, { state: "TX", operator: "wattev", place: null })).toEqual([
      { value: "Tesla", label: "Tesla", count: 1 },
      { value: "WattEV", label: "WattEV", count: 0 },
    ]);
  });

  it("gives a picked value the count its status filters add up to", () => {
    const options = stateOptions(items, { state: null, operator: null, place: null });
    const ca = options.find((option) => option.value === "CA")?.count;
    const counts = showCounts(items, { state: "CA", operator: null, place: null });
    expect(ca).toBe(counts.open + counts.building + counts.announced);
  });
});

describe("the download holds exactly the rows the page shows", () => {
  const list = JSON.parse(
    readFileSync(path.join(process.cwd(), "data", "hubs", "hubs.json"), "utf8"),
  ) as HubList;
  const places = JSON.parse(
    readFileSync(path.join(process.cwd(), "public", "places.json"), "utf8"),
  ) as PlacesPayload;
  const hubs = list.hubs;
  const items = hubs.map(item);
  const states = [null, ...new Set(hubs.map((entry) => entry.state))];
  const operators = [null, ...new Set(hubs.map((entry) => entry.operator))];
  const la = findPlace(places, "los-angeles-ca");
  const fresno = findPlace(places, "fresno-ca");

  it("asks for every status for every hub, so a state's whole list downloads at once", () => {
    expect(apiParams("all", { state: "TX", operator: null, near: null }).toString()).toBe(
      "status=open%2Cbuilding%2Cannounced&state=TX",
    );
    const parsed = parseHubQuery(apiParams("all", { state: null, operator: null, near: null }));
    expect(parsed.ok && filterHubs(hubs, parsed.query)).toHaveLength(hubs.length);
  });

  it("finds the places it checks", () => {
    expect(la).toMatchObject({ name: "Los Angeles", state: "CA" });
    expect(fresno).toMatchObject({ name: "Fresno", state: "CA" });
  });

  it("for every filter, state, operator and place", () => {
    let views = 0;
    for (const filter of HUB_FILTERS) {
      for (const state of states) {
        for (const operator of operators) {
          for (const place of [null, la, fresno]) {
            const view = { state, operator: operator?.toUpperCase() ?? null, near: place?.slug ?? null };
            const page = narrow(items, { state, operator: view.operator, place }, filter.id).map(
              (entry) => entry.item.slug,
            );
            const parsed = parseHubQuery(apiParams(filter.id, view));
            expect(parsed.ok).toBe(true);
            if (!parsed.ok) continue;
            const api = filterHubs(hubs, parsed.query, place).map((entry) => entry.slug);
            if (place) expect(api).toEqual(page);
            else expect([...api].sort()).toEqual([...page].sort());
            views += 1;
          }
        }
      }
    }
    expect(views).toBeGreaterThan(100);
  });
});
