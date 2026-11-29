import { describe, expect, it } from "vitest";
import { byOperator, byYear, tallyText } from "@/lib/hubs/tally";

describe("tallies", () => {
  it("counts open hubs by operator, most first, keeping reported hubs apart", () => {
    const rows = byOperator([
      { operator: "Tesla", reported: true },
      { operator: "WattEV", reported: false },
      { operator: "Tesla", reported: false },
      { operator: "WattEV", reported: false },
      { operator: "Zeem", reported: false },
    ]);
    expect(rows.map((row) => [row.label, row.confirmed, row.reported])).toEqual([
      ["Tesla", 1, 1],
      ["WattEV", 2, 0],
      ["Zeem", 1, 0],
    ]);
    expect(tallyText(rows[0])).toBe("2, 1 reported");
    expect(tallyText(rows[1])).toBe("2");
    expect(tallyText({ confirmed: 0, reported: 1 })).toBe("1 reported");
  });

  it("counts open hubs by year, with empty years between and undated hubs apart", () => {
    const tally = byYear([
      { openedYear: 2021, reported: false },
      { openedYear: 2024, reported: true },
      { openedYear: 2024, reported: false },
      { openedYear: null, reported: false },
    ]);
    expect(tally.years.map((row) => [row.label, row.confirmed + row.reported])).toEqual([
      ["2021", 1],
      ["2022", 0],
      ["2023", 0],
      ["2024", 2],
    ]);
    expect(tally.undated).toBe(1);
    expect(byYear([{ openedYear: null, reported: false }])).toEqual({ years: [], undated: 1 });
  });
});
