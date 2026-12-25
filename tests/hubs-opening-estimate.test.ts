import { afterEach, describe, expect, it, vi } from "vitest";
import { getRouteCheckData } from "@/app/routes/_lib/queries";
import { toApiHub } from "@/lib/hubs/export";
import { loadHubList } from "@/lib/hubs/load";
import { withCurrentEstimate } from "@/lib/hubs/opening-estimate";
import { getHub, getHubs } from "@/lib/hubs/queries";
import { hub, source } from "./hub-fixtures";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }));
vi.mock("@/lib/hubs/load", () => ({ loadHubList: vi.fn() }));
vi.mock("@/lib/data/load", () => ({
  loadDataset: async () => ({ date: "2026-12-25", stations: [] }),
}));

afterEach(() => {
  vi.useRealTimers();
  vi.resetAllMocks();
});

describe("operator opening estimates", () => {
  it.each([
    ["2026", "2027-01-01"],
    ["Q1 2027", "2027-04-01"],
    ["Q2 2027", "2027-07-01"],
    ["Q3 2027", "2027-10-01"],
    ["Q4 2027", "2028-01-01"],
  ])("keeps %s through the last millisecond of the period in UTC", (expected, expires) => {
    const original = hub({ status: "announced", expected, sources: [source({ quote: expected })] });
    const boundary = new Date(expires + "T00:00:00Z");
    expect(withCurrentEstimate(original, new Date(boundary.getTime() - 1))).toBe(original);
    expect(withCurrentEstimate(original, boundary)).toEqual({ ...original, expected: null });
    expect(original.expected).toBe(expected);
    expect(original.sources[0].quote).toBe(expected);
  });

  it.each([null, "early 2027", "mid-2027", "Q5 2027", "operations by 2029 (construction 2027)"])(
    "leaves %s alone without inferring a deadline",
    (expected) => {
      const original = hub({ status: "building", expected });
      expect(withCurrentEstimate(original, new Date("2030-01-01"))).toBe(original);
    },
  );

  it("leaves open hubs untouched", () => {
    const original = hub({ status: "open", expected: "2026" });
    expect(withCurrentEstimate(original, new Date("2027-01-01"))).toBe(original);
  });

  it("shows the same expiry in list, detail, route and API reads without modifying the source", async () => {
    vi.useFakeTimers({ now: new Date("2027-04-01T00:00:00Z") });
    const original = hub({ status: "building", expected: "Q1 2027", lat: 34.03, lng: -118.24 });
    vi.mocked(loadHubList).mockReturnValue({ generated: "2026-12-25T12:00:00Z", hubs: [original] });
    const [listed] = await getHubs();
    expect(listed).toEqual({ ...original, expected: null });
    expect(await getHub(original.slug)).toEqual(listed);
    expect(await getHub("missing")).toBeNull();
    const route = await getRouteCheckData("i-10");
    expect(route?.hubs[0]?.hub).toMatchObject({ slug: original.slug, status: "building", expected: null });
    expect(toApiHub(listed, { base: "https://example.com", checked: original.checked })).toMatchObject({
      expected: null,
      status: "building",
      sources: original.sources,
    });
    expect(original.expected).toBe("Q1 2027");
  });
});
