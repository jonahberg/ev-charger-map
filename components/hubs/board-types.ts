import type { FederalTone, FilterId } from "@/lib/hubs/filter";
import type { MapPoint } from "@/lib/hubs/map";
import type { HubStatus } from "@/lib/hubs/types";

/** One hub as the front page's map and list show it. Built on the server. */
export interface BoardRow {
  slug: string;
  /** "WattEV San Bernardino", as the list names it. */
  name: string;
  city: string;
  state: string;
  status: HubStatus;
  /** Rests on press reports alone. */
  reported: boolean;
  /** Who can use it, in the site's words. */
  access: string;
  /** "54 CCS, 6 megawatt". */
  chargers: string;
  federal: { text: string; tone: FederalTone };
  /** The filters that keep it. */
  filters: FilterId[];
  /** The center of its lamp cell on the static map, or null with no point. */
  cell: MapPoint | null;
}
