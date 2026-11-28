import { describe, expect, it } from "vitest";
import { facilityName, networkName } from "@/lib/data/labels";
import { formatDate, formatMonth, formatPower, plural } from "@/lib/format";

describe("format", () => {
  it("formats dates from the date string, without time zones", () => {
    expect(formatDate("2026-11-27")).toBe("Nov 27, 2026");
    expect(formatDate("2026-01-01", "long")).toBe("January 1, 2026");
    expect(formatMonth("2024-04-01")).toBe("Apr 2024");
  });

  it("formats power in kW and MW", () => {
    expect(formatPower(360)).toBe("360 kW");
    expect(formatPower(1200)).toBe("1.2 MW");
    expect(formatPower(1000)).toBe("1 MW");
    expect(formatPower(0)).toBe("Not reported");
  });

  it("picks singular or plural", () => {
    expect(plural(1, "port")).toBe("1 port");
    expect(plural(1234, "port")).toBe("1,234 ports");
    expect(plural(1, "more is", "more are")).toBe("1 more is");
  });
});

describe("labels", () => {
  it("names networks readably", () => {
    expect(networkName("WATT_EV")).toBe("WattEV");
    expect(networkName("Non-Networked")).toBe("Independent");
    expect(networkName("SOME_NEW_NETWORK")).toBe("Some NEW Network");
    expect(networkName(null)).toBe("Not reported");
  });

  it("names facility types readably", () => {
    expect(facilityName("TRUCK_STOP")).toBe("Truck stop");
    expect(facilityName("MUNI_GOV")).toBe("Municipal government");
    expect(facilityName(null)).toBeNull();
  });
});
