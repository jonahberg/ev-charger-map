import { describe, expect, it } from "vitest";
import { summaryText } from "../components/hubs/summary-text";
import { readExplorer } from "../lib/hubs/explorer";
const view = readExplorer(new URLSearchParams(), new Set());
const entry = {
  state: "CA",
  checked: "2026-12-01",
  reported: false,
  status: "open",
  accessCode: "account",
  total: 12,
  mcsCount: 2,
} as const;
describe("summary of the selected hubs", () => {
  it("preserves evidence levels, missing counts and the actual review window", () => {
    const report = summaryText(
      [entry, { ...entry, state: "TX", checked: "2026-12-25", reported: true, total: 0 }],
      view,
      null,
    );
    expect(report.head).toBe("ChargeFleet lists 2 open truck charging hubs across 2 states.");
    expect(report.evidence).toContain("confirm 1 opening.");
    expect(report.capacity).toContain("at least 12 chargers across 1 hub");
    expect(report.when).toMatch(/Dec.* 1, 2026 to Dec.* 25, 2026/);
    expect(report.access[0].count).toBe(2);
  });
  it("separates MCS plugs from the full charger count in a filtered summary", () => {
    const report = summaryText([entry], { ...view, megawatt: true }, null);
    expect(report.capacity).toContain("at least 2 MCS plugs and 12 chargers in total");
    expect(report.criteria).toContain("MCS, any make");
  });
  it("states filters and doesn't add planned plugs to open capacity", () => {
    const report = summaryText(
      [entry, { ...entry, status: "building" }],
      { ...view, megawatt: true, confirmed: true, power: 350 },
      "Oakland, CA",
    );
    expect(report.head).toContain("in California matching these filters");
    expect(report.criteria).toMatch(/Oakland, CA.*350 kW.*MCS.*Confirmed only/);
    expect(report.mix).toContain("1 open, 1 under construction");
    expect(report.capacity).toBe("");
  });
});
