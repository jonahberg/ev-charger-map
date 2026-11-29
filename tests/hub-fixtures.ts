import type { Hub, HubSource } from "@/lib/hubs/types";

export function source(overrides: Partial<HubSource> = {}): HubSource {
  return {
    url: "https://example.com/locations",
    publisher: "Example Charging",
    kind: "operator-page",
    published: null,
    read: "2026-11-28",
    supports: "status",
    quote: "Open now with 12 chargers.",
    ...overrides,
  };
}

export function hub(overrides: Partial<Hub> = {}): Hub {
  return {
    slug: "example-yard-town",
    name: "Yard",
    operator: "Example",
    host: null,
    street: "1 Main St",
    city: "Town",
    state: "CA",
    lat: 34,
    lng: -118,
    coordsFrom: "operator",
    status: "open",
    opened: null,
    expected: null,
    access: "any-truck",
    accessNote: null,
    chargers: [{ count: 12, connector: "CCS", kw: 360 }],
    pullThrough: null,
    trailerNote: null,
    sources: [source()],
    confidence: "confirmed",
    federalIds: [],
    federalReviewed: false,
    checked: "2026-11-28",
    notes: null,
    ...overrides,
  };
}

/** A researcher record, as the research files hold them. */
export function researched(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    name: "Yard",
    operator: "Example",
    host: null,
    street: "1 Main St",
    city: "Town",
    state: "CA",
    lat: null,
    lng: null,
    coordsFrom: null,
    status: "open",
    opened: null,
    expected: null,
    access: "any-truck",
    accessNote: null,
    chargers: [{ count: 12, connector: "CCS", kw: 360 }],
    pullThrough: null,
    trailerNote: null,
    sources: [source()],
    confidence: "confirmed",
    notes: null,
    ...overrides,
  };
}
