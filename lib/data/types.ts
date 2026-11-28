/**
 * The site's own, slimmed view of a federal Alternative Fuels Data Center
 * (AFDC) station record. Everything on the site is computed from these.
 */

/** Largest vehicle the federal record says can use the site. null = not reported. */
export type VehicleClass = "HD" | "MD" | "LD" | null;

/** E = open, P = planned, T = temporarily unavailable. */
export type Status = "E" | "P" | "T";

export type Connector = "CCS" | "NACS" | "CHAdeMO" | "MCS" | "J1772";

/** A group of identical DC fast ports at a site, e.g. 12 × 360 kW CCS. */
export interface PortGroup {
  connector: Connector;
  /** Rated power in kW. 0 = not reported. */
  kw: number;
  count: number;
}

export interface Station {
  id: number;
  name: string;
  street: string | null;
  city: string;
  state: string;
  zip: string | null;
  lat: number;
  lng: number;
  /** AFDC network code, e.g. "WATT_EV". See lib/data/labels.ts for display names. */
  network: string | null;
  status: Status;
  access: "public" | "private";
  vehicleClass: VehicleClass;
  /** Highest rated DC fast power at the site in kW. 0 = not reported. */
  maxKw: number;
  /** Number of DC fast ports. */
  ports: number;
  connectors: Connector[];
  portGroups: PortGroup[];
  facility: string | null;
  owner: string | null;
  hours: string | null;
  pricing: string | null;
  phone: string | null;
  /** ISO dates (YYYY-MM-DD) as published by AFDC. */
  opened: string | null;
  expected: string | null;
  confirmed: string | null;
  updated: string | null;
  funding: string[];
  restricted: boolean | null;
}

export interface Dataset {
  /** When this snapshot was pulled from AFDC (ISO timestamp). */
  fetchedAt: string;
  /** Snapshot date in YYYY-MM-DD (US Pacific). */
  date: string;
  source: string;
  stations: Station[];
}
