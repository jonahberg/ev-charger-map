import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { loadDataset } from "@/lib/data/load";
import { compareSites, siteRow, type SiteRow } from "@/lib/data/overview";
import { DATASET_TAG } from "@/lib/data/queries";
import { isTruckSite } from "@/lib/data/stats";
import { nearestToOutline, rankOf, stateRows, type Rank, type StateRow } from "@/lib/data/states";
import { dotPath, scaleBar, stateFrame, stateOutline } from "@/lib/geo/state-map";

/** Every state, DC and Puerto Rico with its counts, in name order. */
export async function getStateRows(): Promise<{ date: string; rows: StateRow[] }> {
  "use cache";
  cacheLife("hours");
  cacheTag(DATASET_TAG);
  const dataset = await loadDataset();
  return { date: dataset.date, rows: stateRows(dataset.stations) };
}

export interface MapMark {
  id: number;
  /** Position in percent of the map's width and height. */
  x: number;
  y: number;
  name: string;
  place: string;
  vehicleClass: "HD" | "MD";
  planned: boolean;
  megawatt: boolean;
  maxKw: number;
  ports: number;
  /** Numbered callout, for the largest open sites. */
  badge?: number;
}

export interface StateDetail {
  date: string;
  row: StateRow;
  ranks: Record<"open" | "md" | "hd" | "truckPorts", Rank | null>;
  map: {
    width: number;
    height: number;
    land: string;
    around: string;
    borders: string;
    dust: string;
    scale: { miles: number; units: number } | null;
  } | null;
  marks: MapMark[];
  /** Public sites marked for trucks, any status. */
  sites: SiteRow[];
  /** For a state with no open site marked for trucks: the nearest ones outside it. */
  nearest: { site: SiteRow; miles: number }[];
  /** For a state with no open heavy-duty site: the nearest one outside it. */
  nearestHeavy: { site: SiteRow; miles: number } | null;
}

const BADGES = 5;

export async function getStateDetail(code: string): Promise<StateDetail | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(DATASET_TAG);
  const { stations, date } = await loadDataset();
  const rows = stateRows(stations);
  const row = rows.find((candidate) => candidate.code === code);
  if (!row) return null;

  const inState = stations.filter((station) => station.state === code && station.access === "public");
  const trucks = inState.filter(isTruckSite);
  const sites = trucks.map(siteRow).sort(compareSites);

  const frame = stateFrame(code);
  let map: StateDetail["map"] = null;
  const marks: MapMark[] = [];
  if (frame) {
    const dust: [number, number][] = [];
    for (const station of inState) {
      if (station.status !== "E") continue;
      const point = frame.project(station.lng, station.lat);
      if (point) dust.push(point);
    }
    map = {
      width: frame.width,
      height: frame.height,
      land: frame.land,
      around: frame.around,
      borders: frame.borders,
      dust: dotPath(dust),
      scale: scaleBar(frame.unitsPerMile, frame.width),
    };
    const largest = sites
      .filter((site) => site.status === "E")
      .slice(0, BADGES)
      .map((site) => site.id);
    for (const station of trucks) {
      if (station.status === "T") continue;
      const point = frame.project(station.lng, station.lat);
      if (!point) continue;
      const site = siteRow(station);
      const badge = largest.indexOf(station.id);
      marks.push({
        id: station.id,
        x: (point[0] / frame.width) * 100,
        y: (point[1] / frame.height) * 100,
        name: station.name,
        place: `${station.city}, ${station.state}`,
        vehicleClass: station.vehicleClass as "HD" | "MD",
        planned: station.status === "P",
        megawatt: site.megawatt,
        maxKw: station.maxKw,
        ports: station.ports,
        badge: badge === -1 ? undefined : badge + 1,
      });
    }
    // Planned under open and medium under heavy, so the marks that matter most sit on top.
    marks.sort(
      (a, b) =>
        Number(b.planned) - Number(a.planned) ||
        Number(a.vehicleClass === "HD") - Number(b.vehicleClass === "HD"),
    );
  }

  const outline = stateOutline(code);
  const elsewhere = stations.filter(
    (station) => station.state !== code && station.access === "public" && station.status === "E",
  );
  const nearest =
    row.md + row.hd === 0
      ? nearestToOutline(outline, elsewhere.filter(isTruckSite), 5).map(({ site, miles }) => ({
          site: siteRow(site),
          miles,
        }))
      : [];
  const heavy =
    row.hd === 0
      ? nearestToOutline(
          outline,
          elsewhere.filter((s) => s.vehicleClass === "HD"),
          1,
        )[0]
      : undefined;

  return {
    date,
    row,
    ranks: {
      open: rankOf(rows, "open", code),
      md: rankOf(rows, "md", code),
      hd: rankOf(rows, "hd", code),
      truckPorts: rankOf(rows, "truckPorts", code),
    },
    map,
    marks,
    sites,
    nearest,
    nearestHeavy: heavy ? { site: siteRow(heavy.site), miles: heavy.miles } : null,
  };
}
