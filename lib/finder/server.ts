import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { loadDataset } from "@/lib/data/load";
import { DATASET_TAG, getStation } from "@/lib/data/queries";
import type { Station } from "@/lib/data/types";
import {
  contextStations,
  encodeContext,
  encodeContextNames,
  type ContextNamesPayload,
  type ContextPayload,
} from "./context";

export interface FinderMeta {
  /** Snapshot date, YYYY-MM-DD. */
  date: string;
  /** Public fast-charging sites not marked for medium- or heavy-duty trucks. */
  contextCount: number;
}

export async function getFinderMeta(): Promise<FinderMeta> {
  "use cache";
  cacheLife("hours");
  cacheTag(DATASET_TAG);
  const dataset = await loadDataset();
  return { date: dataset.date, contextCount: contextStations(dataset.stations).length };
}

/** The gray context dots, as compact arrays. */
export async function getContextPayload(): Promise<ContextPayload> {
  "use cache";
  cacheLife("hours");
  cacheTag(DATASET_TAG);
  const dataset = await loadDataset();
  return encodeContext(dataset.date, contextStations(dataset.stations));
}

/** Names and cities of the context sites, in the same order. */
export async function getContextNames(): Promise<ContextNamesPayload> {
  "use cache";
  cacheLife("hours");
  cacheTag(DATASET_TAG);
  const dataset = await loadDataset();
  return encodeContextNames(dataset.date, contextStations(dataset.stations));
}

/** One public site's full record, or null. Private fleet sites are never served. */
export async function getPublicStation(id: number): Promise<Station | null> {
  const station = await getStation(id);
  return station && station.access === "public" ? station : null;
}
