import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { loadDataset } from "@/lib/data/load";
import { DATASET_TAG } from "@/lib/data/queries";
import { markedEvidence } from "@/lib/hubs/evidence";
import { FEDERAL_LABEL, type FederalLabelKind } from "@/lib/hubs/federal";
import {
  KIND_ORDER,
  blanketRule,
  federalOpening,
  federalRows,
  mediumDutyMarks,
  openHubCheck,
  signedSites,
  stationUrl,
  type FederalRow,
  type SignedSite,
} from "@/lib/hubs/federal-summary";
import { getFederalCheck, getHubs, HUBS_TAG } from "@/lib/hubs/queries";

export interface FederalFilter {
  kind: FederalLabelKind;
  label: string;
  count: number;
}

export interface FederalPage {
  /** The opening: how many open hubs the locator lists, and how many of those it shows as planned. */
  opening: string;
  open: number;
  /** Sites listed for trucks, and those of them that show a sign of serving trucks, with where to see each. */
  marked: { marked: number; withSign: number; sites: (SignedSite & { url: string })[] };
  /** Medium-duty listings, and those on networks that list nearly all their sites so; the rule as small print. */
  mediumDuty: { marked: number; fromBlanket: number; rule: string };
  /** One filter per label that has hubs, in KIND_ORDER. */
  filters: FederalFilter[];
  rows: FederalRow[];
}

/** Everything /federal-records shows, from the hub list and the federal snapshot. */
export async function getFederalPage(): Promise<FederalPage> {
  "use cache";
  cacheLife("hours");
  cacheTag(HUBS_TAG, DATASET_TAG);
  const [hubs, check, dataset] = await Promise.all([getHubs(), getFederalCheck(), loadDataset()]);
  const open = openHubCheck(hubs, check.labels);
  const marks = mediumDutyMarks(dataset.stations);
  return {
    opening: federalOpening(open),
    open: open.open,
    marked: {
      ...markedEvidence(dataset.stations),
      sites: signedSites(dataset.stations).map((site) => ({ ...site, url: stationUrl(site.id) })),
    },
    mediumDuty: { marked: marks.marked, fromBlanket: marks.fromBlanket, rule: blanketRule() },
    filters: KIND_ORDER.filter((kind) => open.byKind[kind] > 0).map((kind) => ({
      kind,
      label: FEDERAL_LABEL[kind],
      count: open.byKind[kind],
    })),
    rows: federalRows(hubs, check.labels),
  };
}
