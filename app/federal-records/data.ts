import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { loadDataset } from "@/lib/data/load";
import { DATASET_TAG } from "@/lib/data/queries";
import { markedEvidence } from "@/lib/hubs/evidence";
import { FEDERAL_LABEL, type FederalLabelKind } from "@/lib/hubs/federal";
import {
  KIND_ORDER,
  blanketLine,
  blanketRule,
  federalRows,
  mediumDutyMarks,
  openHubCheck,
  type FederalRow,
} from "@/lib/hubs/federal-summary";
import { getFederalCheck, getHubs, HUBS_TAG } from "@/lib/hubs/queries";

export interface FederalFilter {
  kind: FederalLabelKind;
  label: string;
  count: number;
}

export interface FederalPage {
  /** The federal snapshot's date. */
  date: string;
  open: number;
  listed: number;
  marked: { marked: number; withSign: number };
  /** The third figure: its line, and the rule behind it as small print. The network names are on /method. */
  mediumDuty: { marked: number; fromBlanket: number; line: string; rule: string };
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
    date: check.date,
    open: open.open,
    listed: open.listed,
    marked: markedEvidence(dataset.stations),
    mediumDuty: {
      marked: marks.marked,
      fromBlanket: marks.fromBlanket,
      line: blanketLine(marks),
      rule: blanketRule(),
    },
    filters: KIND_ORDER.filter((kind) => open.byKind[kind] > 0).map((kind) => ({
      kind,
      label: FEDERAL_LABEL[kind],
      count: open.byKind[kind],
    })),
    rows: federalRows(hubs, check.labels),
  };
}
