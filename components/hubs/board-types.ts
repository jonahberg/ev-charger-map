import type { LatLng } from "@/lib/geo/distance";
import type { FilterId } from "@/lib/hubs/filter";
import type { MapPoint } from "@/lib/hubs/map";
import type { HubAccess, HubStatus } from "@/lib/hubs/types";

/** One hub as the front page's map and list show it. Built on the server. */
export interface BoardRow {
  slug: string;
  /** "WattEV San Bernardino", as the list names it. */
  name: string;
  operator: string;
  checked: string;
  street: string | null;
  total: number;
  accessCode: HubAccess;
  topKw: number | null;
  megawatt: boolean;
  /** Stated MCS plug count excluding Tesla Semi-only access. */
  mcsCount: number;
  through: boolean;
  city: string;
  state: string;
  status: HubStatus;
  /** No current confirmation by an operator or host. */
  reported: boolean;
  /** Who can use it, in the site's words. */
  access: string;
  /** Its operator says trailers are not permitted. */
  noTrailers: boolean;
  /** The source explicitly says the site is at full capacity. */
  full: boolean;
  /** "54 CCS, 6 MCS, up to 1.2 MW", from its sources: the chargers its access applies to. */
  chargers: string;
  /** "2 Megachargers for Tesla Semi only": chargers narrower than its access, or null. */
  teslaOnly: string | null;
  /**
   * For a hub not open yet whose sources state no chargers, what its reviewed federal record lists:
   * "48 CCS at 240 kW". Shown in place of `chargers`, marked as the record's. Null otherwise.
   */
  federalChargers: string | null;
  /** When the operator expects it to open, in its own words. */
  expected: string | null;
  /**
   * For a hub not open yet whose sources give no date, the date its reviewed planned federal record
   * gives: "December 1, 2026". Shown in place of `expected`, marked as the record's. Null otherwise.
   */
  federalExpected: string | null;
  /** The filters that keep it. */
  filters: FilterId[];
  /** Its map point, for distances. */
  point: LatLng | null;
  /** The point is its city's center, so a distance to it is approximate. */
  cityPoint: boolean;
  /** Position on the Albers map before grouping for touch targets, or null with no point. */
  cell: MapPoint | null;
}
