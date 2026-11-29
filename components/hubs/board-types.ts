import type { LatLng } from "@/lib/geo/distance";
import type { FederalTone, FilterId } from "@/lib/hubs/filter";
import type { MapPoint } from "@/lib/hubs/map";
import type { HubStatus } from "@/lib/hubs/types";

/** One hub as the front page's map, list and tallies show it. Built on the server. */
export interface BoardRow {
  slug: string;
  /** "WattEV San Bernardino", as the list names it. */
  name: string;
  operator: string;
  city: string;
  state: string;
  status: HubStatus;
  /** Rests on press reports alone. */
  reported: boolean;
  /** Who can use it, in the site's words. */
  access: string;
  /** "54 CCS, 6 megawatt, up to 1.2 MW". */
  chargers: string;
  /** The federal label, and how a record differs when it does. */
  federal: { label: string; detail: string | null; tone: FederalTone };
  /** When the operator expects it to open, in its own words. */
  expected: string | null;
  /** The year it opened, when a source says. */
  openedYear: number | null;
  /** The filters that keep it. */
  filters: FilterId[];
  /** Its map point, for distances. */
  point: LatLng | null;
  /** The point is its city's center, so a distance to it is approximate. */
  cityPoint: boolean;
  /** The center of its lamp cell on the static map, or null with no point. */
  cell: MapPoint | null;
}
