import { describe, expect, it } from "vitest";
import { indexStations, POSSIBLE_MATCH_METERS, recordsNear } from "@/lib/hubs/federal";
import { station } from "./fixtures";
import { hub } from "./hub-fixtures";

describe("federal records near a hub, for the weekly re-check's leads", () => {
  const near = station({ id: 200, lat: 34.001, lng: -118 }); // about 111 m north
  const far = station({ id: 201, lat: 34.004, lng: -118 }); // about 445 m north
  const point = { lat: 34, lng: -118 };

  it("finds the fast-charging records within the distance, nearest first", () => {
    const closer = station({ id: 202, lat: 34.0005, lng: -118 });
    const found = recordsNear(indexStations([far, near, closer]), point, POSSIBLE_MATCH_METERS);
    expect(found.map((entry) => entry.id)).toEqual([202, 200]);
    expect(POSSIBLE_MATCH_METERS).toBe(300);
  });

  it("leaves out records with no fast ports", () => {
    const slow = station({ id: 203, lat: 34.0002, lng: -118, ports: 0 });
    expect(recordsNear(indexStations([slow, near]), point, 300).map((entry) => entry.id)).toEqual([200]);
  });

  it("never offers a record a reviewer matched to a hub", () => {
    const claimed = hub({ slug: "other", federalReviewed: true, federalIds: [200] });
    const index = indexStations([near], [claimed]);
    expect(index.claimed.has(200)).toBe(true);
    expect(recordsNear(index, point, 300)).toEqual([]);
  });

  it("indexes records by id", () => {
    expect(indexStations([near, far]).byId.get(201)).toBe(far);
  });

  it("finds records across grid cell edges", () => {
    const edge = station({ id: 300, lat: 33.9999, lng: -118.0001 });
    const index = indexStations([edge]);
    expect(recordsNear(index, { lat: 34.0001, lng: -117.9999 }, 300).map((entry) => entry.id)).toEqual([300]);
  });
});
