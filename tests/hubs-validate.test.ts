import { describe, expect, it } from "vitest";
import { compareHubs, findDuplicates, validateHub } from "@/lib/hubs/validate";
import { hub, source } from "./hub-fixtures";

describe("validateHub", () => {
  it("accepts a sound record, including chargers and points left unstated", () => {
    expect(validateHub(hub())).toEqual([]);
    expect(validateHub(hub({ chargers: [] }))).toEqual([]);
    expect(validateHub(hub({ chargers: [{ count: null, connector: null, kw: null }] }))).toEqual([]);
    expect(validateHub(hub({ lat: null, lng: null, coordsFrom: null }))).toEqual([]);
    expect(validateHub(hub({ opened: "2026", expected: "2026-10" }))).toEqual([]);
    expect(validateHub(hub({ expected: "Q1 2027" }))).toEqual([]);
    expect(validateHub(hub({ expected: "x".repeat(41) }))).toHaveLength(1);
    expect(validateHub(hub({ access: "unknown", pullThrough: 0 }))).toEqual([]);
  });

  it("refuses a record without a usable source", () => {
    expect(validateHub(hub({ sources: [] }))).toContain("has no sources");
    expect(validateHub(hub({ sources: [source({ url: "" })] }))).toContain("sources[0] has no URL");
    expect(validateHub(hub({ sources: [source({ url: "example.com" })] }))).toContain(
      "sources[0] has no URL",
    );
    expect(validateHub(hub({ sources: [source({ publisher: "" })] }))).toContain(
      "sources[0] has no publisher",
    );
    expect(validateHub(hub({ sources: [source({ quote: " " })] }))).toContain("sources[0] has no quote");
    expect(validateHub(hub({ sources: [source({ read: "Nov 28" })] })).join()).toMatch(/read/);
    expect(validateHub(hub({ sources: [source({ read: "2026-02-30" })] })).join()).toMatch(/read/);
  });

  it("refuses unknown enum values", () => {
    expect(validateHub(hub({ status: "soon" as never })).join()).toMatch(/status "soon"/);
    expect(validateHub(hub({ access: "members" as never })).join()).toMatch(/access "members"/);
    expect(validateHub(hub({ coordsFrom: "guess" as never })).join()).toMatch(/coordsFrom "guess"/);
    expect(validateHub(hub({ sources: [source({ kind: "blog" as never })] })).join()).toMatch(/kind "blog"/);
    expect(
      validateHub(hub({ chargers: [{ count: 2, connector: "J1772" as never, kw: null }] })).join(),
    ).toMatch(/connector/);
    expect(validateHub(hub({ state: "XX" })).join()).toMatch(/state/);
  });

  it("refuses charger counts that are not positive whole numbers", () => {
    for (const count of [0, -2, 1.5]) {
      expect(validateHub(hub({ chargers: [{ count, connector: "CCS", kw: null }] })).join()).toMatch(/count/);
    }
  });

  it("calls a hub resting on press alone reported", () => {
    const press = [source({ kind: "press" }), source({ kind: "press" })];
    expect(validateHub(hub({ sources: press, confidence: "confirmed" })).join()).toMatch(/reported/);
    expect(validateHub(hub({ sources: press, confidence: "reported" }))).toEqual([]);
    expect(validateHub(hub({ sources: [...press, source()], confidence: "confirmed" }))).toEqual([]);
  });

  it("wants a point to be whole and from a known origin", () => {
    expect(validateHub(hub({ lat: 34, lng: null })).join()).toMatch(/lng/);
    expect(validateHub(hub({ lat: 51.5, lng: 0.1 })).join()).toMatch(/lng/);
  });
});

describe("findDuplicates", () => {
  it("finds a repeated slug and a repeated street address", () => {
    const a = hub({ slug: "a", street: "1388 S. E Street" });
    expect(findDuplicates([a, hub({ slug: "b", street: "1388 South E St" })])).toHaveLength(1);
    expect(findDuplicates([a, hub({ slug: "a", street: "2 Other St" })])).toHaveLength(1);
    expect(
      findDuplicates([a, hub({ slug: "b", street: "2 Other St" }), hub({ slug: "c", street: null })]),
    ).toEqual([]);
  });
});

describe("compareHubs", () => {
  it("orders by state, then city, then name", () => {
    const list = [
      hub({ slug: "c", state: "TX", city: "Austin", name: "A" }),
      hub({ slug: "b", state: "CA", city: "Vernon", name: "A" }),
      hub({ slug: "a", state: "CA", city: "Colton", name: "B" }),
      hub({ slug: "d", state: "CA", city: "Colton", name: "A" }),
    ];
    expect([...list].sort(compareHubs).map((entry) => entry.slug)).toEqual(["d", "a", "b", "c"]);
  });
});
