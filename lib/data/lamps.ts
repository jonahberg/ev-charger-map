import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { binLamps, LAMP_CELL, lampLevel } from "@/lib/geo/lamps";
import { USA_HEIGHT, USA_WIDTH } from "@/lib/geo/size";
import { insideUsa, projectUsa } from "@/lib/geo/usa";
import { loadDataset } from "./load";
import { DATASET_TAG } from "./queries";
import type { Station } from "./types";

export const LAMP_LAYERS = ["lamps-off", "lamps-on", "lamps-md", "lamps-hd"] as const;
export type LampLayer = (typeof LAMP_LAYERS)[number];

function points(stations: Station[]): [number, number][] {
  return stations.flatMap((station) => {
    const point = projectUsa(station.lng, station.lat);
    return point ? [point] : [];
  });
}

/** Lit lamps for truck sites: a filled lamp where any site is open, a ring where all are planned. */
function truckLamps(stations: Station[], radius: number): string {
  const open = new Set(binLamps(points(stations.filter((s) => s.status === "E"))).map((lamp) => `${lamp.x},${lamp.y}`));
  const all = binLamps(points(stations));
  return all
    .map((lamp) =>
      open.has(`${lamp.x},${lamp.y}`)
        ? `<circle cx="${lamp.x}" cy="${lamp.y}" r="${radius}"/>`
        : `<circle cx="${lamp.x}" cy="${lamp.y}" r="${radius - 0.7}" fill="none" stroke="#000" stroke-width="1.3"/>`,
    )
    .join("");
}

/**
 * The lamp board's layers as SVG bodies, drawn in black with alpha so pages can
 * paint them in theme colors through CSS masks.
 */
export async function getLampLayer(layer: LampLayer): Promise<string> {
  "use cache";
  cacheLife("hours");
  cacheTag(DATASET_TAG);
  const { stations } = await loadDataset();
  const publicSites = stations.filter((station) => station.access === "public" && station.status !== "T");
  const open = publicSites.filter((station) => station.status === "E");

  if (layer === "lamps-md") return truckLamps(publicSites.filter((s) => s.vehicleClass === "MD"), 2.9);
  if (layer === "lamps-hd") return truckLamps(publicSites.filter((s) => s.vehicleClass === "HD"), 4.1);

  const lit = binLamps(points(open));
  if (layer === "lamps-on") {
    const max = Math.max(...lit.map((lamp) => lamp.count));
    return lit
      .map((lamp) => {
        const level = lampLevel(lamp.count, max);
        return `<circle cx="${lamp.x}" cy="${lamp.y}" r="${(1.5 + 2.3 * level).toFixed(2)}" fill-opacity="${(0.4 + 0.6 * level).toFixed(2)}"/>`;
      })
      .join("");
  }

  // Unlit lamps: every land cell with no open site.
  const taken = new Set(lit.map((lamp) => `${lamp.x},${lamp.y}`));
  let off = "";
  for (let row = 0; row * LAMP_CELL < USA_HEIGHT; row++) {
    for (let column = 0; column * LAMP_CELL < USA_WIDTH; column++) {
      const x = Math.round((column * LAMP_CELL + LAMP_CELL / 2) * 10) / 10;
      const y = Math.round((row * LAMP_CELL + LAMP_CELL / 2) * 10) / 10;
      if (!taken.has(`${x},${y}`) && insideUsa(x, y)) off += `<circle cx="${x}" cy="${y}" r="1.05"/>`;
    }
  }
  return off;
}
