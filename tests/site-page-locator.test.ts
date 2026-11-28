import { describe, expect, it } from "vitest";
import { LOCATOR_WIDTH, locatorMap, thinPath } from "@/lib/geo/locator-map";

describe("thinPath", () => {
  it("drops points closer than the minimum to the last kept one", () => {
    expect(thinPath("M0,0L0.2,0L1,0L1,1Z", 0.5)).toBe("M0,0L1,0L1,1Z");
  });

  it("removes rings that collapse below three points and keeps open lines of two", () => {
    expect(thinPath("M0,0L0.1,0L0.2,0ZM5,5L9,9", 0.5)).toBe("M5,5L9,9");
  });

  it("returns an empty string for empty input", () => {
    expect(thinPath("", 1)).toBe("");
  });
});

const bakersfield = { lat: 35.46767, lng: -119.07412 };

describe("locatorMap", () => {
  it("frames the site's state and places the site inside it", () => {
    const map = locatorMap("CA", bakersfield, []);
    expect(map).not.toBeNull();
    expect(map!.stateName).toBe("California");
    expect(map!.width).toBe(LOCATOR_WIDTH);
    expect(map!.height).toBeGreaterThan(LOCATOR_WIDTH * 0.5);
    expect(map!.height).toBeLessThanOrEqual(Math.round(LOCATOR_WIDTH * 0.92));
    expect(map!.site.inside).toBe(true);
    expect(map!.state.startsWith("M")).toBe(true);
    // Neighbouring states (Nevada, Oregon, Arizona) show at the edges.
    expect(map!.others.length).toBeGreaterThan(0);
  });

  it("keeps the drawing small", () => {
    const map = locatorMap("CA", bakersfield, [])!;
    expect(map.state.length + map.others.length).toBeLessThan(40_000);
  });

  it("keeps only the other sites that fall inside the frame", () => {
    const map = locatorMap("CA", bakersfield, [
      { id: 2, lat: 34.05, lng: -118.25, vehicleClass: "HD", planned: false, megawatt: false },
      { id: 3, lat: 40.71, lng: -74.0, vehicleClass: "MD", planned: true, megawatt: false },
    ])!;
    expect(map.marks.map((mark) => mark.id)).toEqual([2]);
    expect(map.marks[0].x).toBeGreaterThan(0);
  });

  it("picks a round scale bar about a fifth of the width", () => {
    const { scale } = locatorMap("CA", bakersfield, [])!;
    expect([50, 100, 200]).toContain(scale.miles);
    expect(scale.length).toBeGreaterThan(LOCATOR_WIDTH / 10);
    expect(scale.length).toBeLessThan(LOCATOR_WIDTH / 2.5);
  });

  it("draws Alaska across the antimeridian without losing the site", () => {
    const map = locatorMap("AK", { lat: 61.2181, lng: -149.9003 }, [])!;
    expect(map.site.inside).toBe(true);
    expect(map.state.length).toBeGreaterThan(100);
  });

  it("draws Hawaii, the District of Columbia and Puerto Rico", () => {
    expect(locatorMap("HI", { lat: 21.3069, lng: -157.8583 }, [])!.site.inside).toBe(true);
    expect(locatorMap("DC", { lat: 38.9072, lng: -77.0369 }, [])!.site.inside).toBe(true);
    expect(locatorMap("PR", { lat: 18.4655, lng: -66.1057 }, [])!.site.inside).toBe(true);
  });

  it("returns null for a state code it cannot draw", () => {
    expect(locatorMap("ZZ", bakersfield, [])).toBeNull();
  });
});
