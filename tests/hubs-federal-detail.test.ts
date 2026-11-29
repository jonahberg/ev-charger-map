import { describe, expect, it } from "vitest";
import { federalDetails, groupRecords, numbersIn, recordChargers } from "@/lib/hubs/federal-detail";
import { station } from "./fixtures";

describe("federal record details", () => {
  const stations = [
    station({
      id: 1,
      status: "P",
      expected: "2024-12-01",
      vehicleClass: "HD",
      ports: 36,
      portGroups: [{ connector: "CCS", kw: 240, count: 36 }],
    }),
    station({
      id: 2,
      status: "E",
      expected: "2023-01-01",
      ports: 31,
      portGroups: [
        { connector: "CCS", kw: 240, count: 25 },
        { connector: "MCS", kw: 1200, count: 6 },
      ],
    }),
    station({
      id: 3,
      ports: 1,
      portGroups: [
        { connector: "CHAdeMO", kw: 40, count: 1 },
        { connector: "CCS", kw: 40, count: 1 },
      ],
    }),
    station({
      id: 4,
      ports: 1,
      portGroups: [
        { connector: "CHAdeMO", kw: 40, count: 1 },
        { connector: "CCS", kw: 40, count: 1 },
      ],
    }),
  ];

  it("reads the reviewed records in order, with an expected date only for a planned one, top power first", () => {
    const details = federalDetails([2, 1, 99], stations);
    expect(details.map((detail) => detail.id)).toEqual([2, 1]);
    expect(details[0].expected).toBeNull();
    expect(details[1].expected).toBe("2024-12-01");
    expect(details[0].groups.map((group) => group.connector)).toEqual(["MCS", "CCS"]);
  });

  it("counts each plug when the plugs add up to the ports", () => {
    expect(recordChargers(federalDetails([2], stations)[0])).toEqual({
      ports: null,
      plugs: [
        { count: 6, connector: "MCS", kw: 1200 },
        { count: 25, connector: "CCS", kw: 240 },
      ],
    });
  });

  it("does not say a count the label already said", () => {
    const [detail] = federalDetails([1], stations);
    expect(recordChargers(detail, numbersIn("Lists 36 ports")).plugs).toEqual([
      { count: null, connector: "CCS", kw: 240 },
    ]);
    expect(recordChargers(detail).plugs[0].count).toBe(36);
  });

  it("lists the plugs a port carries when a port has two", () => {
    expect(recordChargers(federalDetails([3], stations)[0])).toEqual({
      ports: 1,
      plugs: [
        { count: null, connector: "CCS", kw: 40 },
        { count: null, connector: "CHAdeMO", kw: 40 },
      ],
    });
  });

  it("reads identical records once", () => {
    const groups = groupRecords(federalDetails([3, 4, 2], stations));
    expect(groups.map((group) => group.ids)).toEqual([[3, 4], [2]]);
  });

  it("finds the numbers in a label's detail", () => {
    expect([...numbersIn("Lists 1,024 ports")]).toEqual([1024]);
    expect(numbersIn(null).size).toBe(0);
  });
});
