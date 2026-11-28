import type { Connector, Station, Status, VehicleClass } from "@/lib/data/types";

/** DC fast connectors a reader can filter on, in the order the site lists them. */
export const FILTER_CONNECTORS = ["MCS", "CCS", "NACS", "CHAdeMO"] as const;
export type FilterConnector = (typeof FILTER_CONNECTORS)[number];

/**
 * One site as the finder holds it. Truck sites arrive whole from the server;
 * the other public fast-charging sites arrive as compact arrays, and their
 * names and cities load a moment later (null until then).
 */
export interface FinderSite {
  id: number;
  name: string | null;
  city: string | null;
  state: string;
  lat: number;
  lng: number;
  network: string | null;
  status: Status;
  vehicleClass: VehicleClass;
  /** Highest rated DC fast power in kW. 0 = not reported. */
  maxKw: number;
  ports: number;
  connectors: Connector[];
  /** True when the federal record marks the site for medium- or heavy-duty trucks. */
  truck: boolean;
}

export function toFinderSite(station: Station): FinderSite {
  return {
    id: station.id,
    name: station.name,
    city: station.city,
    state: station.state,
    lat: station.lat,
    lng: station.lng,
    network: station.network,
    status: station.status,
    vehicleClass: station.vehicleClass,
    maxKw: station.maxKw,
    ports: station.ports,
    connectors: station.connectors,
    truck: station.vehicleClass === "HD" || station.vehicleClass === "MD",
  };
}
