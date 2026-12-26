import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { DATASET_TAG } from "@/lib/data/queries";
import { projectUsa } from "@/lib/geo/usa";
import { federalFallback } from "@/lib/hubs/federal-detail";
import { chargerSummary, compareBySize, filtersOf, teslaOnlyLine } from "@/lib/hubs/filter";
import { topKw, hasMegawattAnyMake, isTeslaOnly } from "@/lib/hubs/chargers";
import { ACCESS_LABEL } from "@/lib/hubs/labels";
import { federalAsOf, getCheckedDate, getFederalRecords, getHubs, HUBS_TAG } from "@/lib/hubs/queries";
import { noTrailers, chargerTotal, hasPullThrough } from "@/lib/hubs/stats";
import type { Hub } from "@/lib/hubs/types";
import type { BoardRow } from "@/components/hubs/board-types";

export interface Board {
  /** Every hub, largest first. The browser filters them. */
  rows: BoardRow[];
  checked: string;
}

/** What the front page needs, small enough to hand to the browser: no sources, no quotes. */
export async function getBoard(): Promise<Board> {
  "use cache";
  cacheLife("hours");
  cacheTag(HUBS_TAG, DATASET_TAG);
  const [hubs, federal, checked] = await Promise.all([getHubs(), getFederalRecords(), getCheckedDate()]);
  const asOf = await federalAsOf(checked, federal.date);
  const fallback = (hub: Hub) => federalFallback(hub, federal.facts[hub.slug], asOf);
  // A hub shown with its federal record's chargers sorts by that count, after every hub whose sources give one.
  const federalCount = (hub: Hub) => (fallback(hub).chargers ? (federal.facts[hub.slug]?.chargers ?? 0) : 0);

  const rows = [...hubs]
    .sort((a, b) => compareBySize(a, b, federalCount))
    .map((hub): BoardRow => {
      const point = hub.lat !== null && hub.lng !== null ? projectUsa(hub.lng, hub.lat) : null;
      const record = fallback(hub);
      return {
        slug: hub.slug,
        name: hub.name,
        operator: hub.operator,
        checked: hub.checked,
        street: hub.street,
        total: chargerTotal(hub).total,
        accessCode: hub.access,
        topKw: topKw(hub),
        megawatt: hasMegawattAnyMake(hub),
        mcsCount: hub.chargers.reduce(
          (n, c) => (c.connector === "MCS" && !isTeslaOnly(hub, c) ? n + (c.count ?? 0) : n),
          0,
        ),
        through: hasPullThrough(hub),
        city: hub.city,
        state: hub.state,
        status: hub.status,
        reported: hub.confidence === "reported",
        access: ACCESS_LABEL[hub.access],
        noTrailers: noTrailers(hub),
        full: /\bis at full capacity\b/i.test(hub.accessNote ?? ""),
        chargers: chargerSummary(hub),
        teslaOnly: teslaOnlyLine(hub),
        federalChargers: record.chargers,
        expected: hub.expected,
        federalExpected: record.expected,
        filters: filtersOf(hub),
        point: hub.lat !== null && hub.lng !== null ? { lat: hub.lat, lng: hub.lng } : null,
        cityPoint: hub.coordsFrom === "city",
        cell: point ? { x: point[0], y: point[1] } : null,
      };
    });

  return { rows, checked };
}
