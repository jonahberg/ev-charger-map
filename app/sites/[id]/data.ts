import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { loadDataset } from "@/lib/data/load";
import { DATASET_TAG } from "@/lib/data/queries";
import { readRecord, type Peer } from "@/lib/data/site-page";
import { hasMegawatt, isTruckSite } from "@/lib/data/stats";
import type { Station, Status, VehicleClass } from "@/lib/data/types";
import { nearest } from "@/lib/geo/distance";
import { locatorMap, type LocatorMap } from "@/lib/geo/locator-map";

export interface NearbySite {
  id: number;
  name: string;
  city: string;
  state: string;
  vehicleClass: VehicleClass;
  status: Status;
  maxKw: number;
  ports: number;
  miles: number;
}

export interface SitePageData {
  station: Station;
  /** Snapshot date, YYYY-MM-DD. */
  date: string;
  /** True when the federal record marks the site for medium- or heavy-duty trucks and it is public. */
  truck: boolean;
  reading: string[];
  nearest: NearbySite[];
  map: LocatorMap | null;
}

const NEAREST_COUNT = 8;

/** Everything one site's page shows, derived from the snapshot. Null when no record has this id. */
export async function getSitePage(id: number): Promise<SitePageData | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(DATASET_TAG);

  const dataset = await loadDataset();
  const station = dataset.stations.find((item) => item.id === id);
  if (!station) return null;

  const publicSites = dataset.stations.filter((item) => item.access === "public");
  const truckSites = publicSites.filter(isTruckSite);
  const openSites = publicSites.filter((item) => item.status === "E");
  const blank = openSites.filter((item) => item.vehicleClass === null).length;

  // Compare with open sites only: a planned site's ports are not yet there.
  const peers: Peer[] =
    station.vehicleClass === "HD" || station.vehicleClass === "MD"
      ? openSites
          .filter((item) => item.vehicleClass === station.vehicleClass)
          .map(({ id: peerId, ports, maxKw }) => ({ id: peerId, ports, maxKw }))
      : [];

  const others = truckSites.filter((item) => item.id !== station.id);

  return {
    station,
    date: dataset.date,
    truck: station.access === "public" && isTruckSite(station),
    reading: readRecord(station, {
      snapshotDate: dataset.date,
      blankShare: openSites.length ? blank / openSites.length : 0,
      peers,
    }),
    nearest: nearest(station, others, NEAREST_COUNT).map((item) => ({
      id: item.id,
      name: item.name,
      city: item.city,
      state: item.state,
      vehicleClass: item.vehicleClass,
      status: item.status,
      maxKw: item.maxKw,
      ports: item.ports,
      miles: item.miles,
    })),
    map: locatorMap(
      station.state,
      station,
      others
        .filter((item) => item.status !== "T")
        .map((item) => ({
          id: item.id,
          lat: item.lat,
          lng: item.lng,
          vehicleClass: item.vehicleClass as "HD" | "MD",
          planned: item.status === "P",
          megawatt: hasMegawatt(item),
        })),
    ),
  };
}
