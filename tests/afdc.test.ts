import { describe, expect, it, vi } from "vitest";
import { AfdcError, afdcUrl, fetchDataset, fetchStations, redact, snapshotDate } from "@/lib/data/afdc";
import type { RawStation } from "@/lib/data/slim";

const KEY = "SECRETKEY123";

function raw(id: number, overrides: Partial<RawStation> = {}): RawStation {
  return {
    id,
    station_name: `Site ${id}`,
    city: "Town",
    state: "CA",
    latitude: 34,
    longitude: -118,
    status_code: "E",
    access_code: "public",
    ev_dc_fast_num: 2,
    ...overrides,
  };
}

const ok = (stations: RawStation[]) => Response.json({ total_results: stations.length, fuel_stations: stations });
const noSleep = vi.fn(async () => {});

describe("afdcUrl", () => {
  it("asks for every DC fast site in the US with the given access", () => {
    const url = new URL(afdcUrl(KEY, "private"));
    expect(url.origin + url.pathname).toBe("https://developer.nlr.gov/api/alt-fuel-stations/v1.json");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      api_key: KEY,
      fuel_type: "ELEC",
      country: "US",
      limit: "all",
      status: "E,P,T",
      ev_charging_level: "dc_fast",
      access: "private",
    });
    expect(afdcUrl(KEY, "public")).toContain("status=E,P,T");
  });
});

describe("fetchStations", () => {
  it("slims the records", async () => {
    const fetch = vi.fn(async () => ok([raw(2), raw(1), raw(3, { status_code: "X" })]));
    const stations = await fetchStations("public", { apiKey: KEY, fetch, sleep: noSleep });
    expect(stations.map((station) => station.id)).toEqual([1, 2]);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("retries 429 and 5xx with backoff, honouring Retry-After", async () => {
    const sleep = vi.fn(async () => {});
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(new Response("slow down", { status: 429, headers: { "retry-after": "7" } }))
      .mockResolvedValueOnce(new Response("oops", { status: 503 }))
      .mockResolvedValueOnce(ok([raw(1)]));
    const stations = await fetchStations("public", { apiKey: KEY, fetch, sleep, retries: 2, backoffMs: 1000 });
    expect(stations).toHaveLength(1);
    expect(sleep.mock.calls).toEqual([[7000], [2000]]);
  });

  it("retries network errors and timeouts", async () => {
    const timeout = Object.assign(new Error("The operation was aborted due to timeout"), { name: "TimeoutError" });
    const fetch = vi.fn().mockRejectedValueOnce(timeout).mockResolvedValueOnce(ok([raw(1)]));
    await expect(fetchStations("public", { apiKey: KEY, fetch, sleep: noSleep })).resolves.toHaveLength(1);
  });

  it("gives up after the last retry with a clear message", async () => {
    const fetch = vi.fn(async () => new Response("down", { status: 502 }));
    const error = await fetchStations("public", { apiKey: KEY, fetch, sleep: noSleep, retries: 1 }).catch((e) => e);
    expect(error).toBeInstanceOf(AfdcError);
    expect(error.message).toBe("AFDC public pull returned HTTP 502: down");
    expect(error.status).toBe(502);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("does not retry other client errors", async () => {
    const fetch = vi.fn(async () => new Response('{"error":{"code":"API_KEY_INVALID"}}', { status: 403 }));
    await expect(fetchStations("public", { apiKey: KEY, fetch, sleep: noSleep })).rejects.toThrow(/HTTP 403/);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("never puts the key in an error, even when the server echoes it", async () => {
    const echo = vi.fn(async (url: string) => new Response(`bad request for ${url}`, { status: 400 }));
    const fromBody = await fetchStations("public", { apiKey: KEY, fetch: echo, sleep: noSleep }).catch(
      (e) => e,
    );
    expect(fromBody.message).not.toContain(KEY);
    expect(fromBody.message).toContain("api_key=[key]");

    const thrown = vi.fn(async (url: string) => {
      throw new TypeError(`fetch failed for ${url}`);
    });
    const fromNetwork = await fetchStations("public", {
      apiKey: KEY,
      fetch: thrown,
      sleep: noSleep,
      retries: 0,
    }).catch((e) => e);
    expect(fromNetwork.message).not.toContain(KEY);
  });

  it("rejects a body without a station list", async () => {
    const fetch = vi.fn(async () => Response.json({ errors: ["nope"] }));
    await expect(fetchStations("public", { apiKey: KEY, fetch, sleep: noSleep })).rejects.toThrow(/no fuel_stations/);
  });

  it("refuses to run without a key", async () => {
    await expect(fetchStations("public", { apiKey: "" })).rejects.toThrow(/AFDC_API_KEY/);
  });
});

describe("fetchDataset", () => {
  it("pulls public then private, merges, sorts by id and dates the snapshot in Pacific time", async () => {
    const fetch = vi.fn(async (url: string) =>
      url.includes("access=private")
        ? ok([raw(5, { access_code: "private" }), raw(1)])
        : ok([raw(3), raw(1)]),
    );
    const dataset = await fetchDataset({
      apiKey: KEY,
      fetch,
      sleep: noSleep,
      now: () => new Date("2026-11-28T05:30:00Z"),
    });
    expect(fetch.mock.calls.map(([url]) => new URL(url).searchParams.get("access"))).toEqual(["public", "private"]);
    expect(dataset.stations.map((station) => station.id)).toEqual([1, 3, 5]);
    expect(dataset.stations.find((station) => station.id === 5)?.access).toBe("private");
    expect(dataset.fetchedAt).toBe("2026-11-28T05:30:00.000Z");
    expect(dataset.date).toBe("2026-11-27");
    expect(dataset.source).toBe("U.S. Department of Energy, Alternative Fuels Data Center");
  });
});

describe("helpers", () => {
  it("redacts plain and URL-encoded keys", () => {
    expect(redact(`a ${KEY} b`, KEY)).toBe("a [key] b");
    expect(redact("k=a%2Bb", "a+b")).toBe("k=[key]");
    expect(redact("nothing", "")).toBe("nothing");
  });

  it("dates snapshots in US Pacific time", () => {
    expect(snapshotDate("2026-11-28T07:59:00Z")).toBe("2026-11-27");
    expect(snapshotDate("2026-11-28T08:01:00Z")).toBe("2026-11-28");
  });
});
