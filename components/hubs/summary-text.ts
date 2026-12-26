import { STATE_NAMES } from "@/lib/data/labels";
import { formatDate, formatPower, plural } from "@/lib/format";
import type { Explorer } from "@/lib/hubs/explorer";
import { HUB_ACCESS } from "@/lib/hubs/types";
import { ACCESS_LABEL } from "@/lib/hubs/labels";
import { NEAR_MILES } from "@/lib/hubs/places";

import type { BoardRow } from "./board-types";
type Entry = Pick<
  BoardRow,
  "state" | "checked" | "reported" | "status" | "accessCode" | "total" | "mcsCount"
>;

/** State the scope and distinguish the dates of the underlying reviews. */
export function summaryText(rows: Entry[], view: Explorer, place: string | null) {
  const count = rows.length;
  const states = [...new Set(rows.map((row) => row.state))];
  const reviews = rows.map((row) => row.checked).sort();
  const confirmed = rows.filter((row) => !row.reported).length;
  const reported = count - confirmed;
  const status = rows.every((row) => row.status === "open")
    ? "open "
    : rows.every((row) => row.status === "announced")
      ? "announced "
      : "";
  const geography =
    states.length === 1
      ? "in " + (STATE_NAMES[states[0]] ?? states[0])
      : "across " + plural(states.length, "state");
  const qualifier = [
    place ? "Within " + NEAR_MILES + " miles of " + place : null,
    view.operator,
    view.access ? ACCESS_LABEL[view.access] : null,
    view.power ? formatPower(view.power) + " or more" : null,
    view.megawatt ? "MCS, any make" : null,
    view.through ? "Pull-through" : null,
    view.confirmed ? "Confirmed only" : null,
  ].filter(Boolean);
  const criteria = qualifier.length ? "Filtered by " + qualifier.join(" · ") : "";
  const building = rows.every((row) => row.status === "building");
  const head =
    "ChargeFleet lists " +
    plural(count, status + "truck charging hub") +
    (building ? " under construction" : "") +
    " " +
    geography +
    (qualifier.length ? " matching these filters" : "") +
    ".";
  const evidence =
    count === 1
      ? reported
        ? "ChargeFleet could not verify this status with the operator or host."
        : "The operator or host confirms the status."
      : confirmed === count
        ? status === "open "
          ? "Operators or hosts confirm all openings."
          : "Operators or hosts confirm the status of each hub."
        : confirmed === 0
          ? "Reports come from other sources. ChargeFleet could not confirm them with the operators or hosts."
          : status === "open "
            ? `Operators or hosts confirm ${confirmed} ${confirmed === 1 ? "opening" : "openings"}. Other sources report the remaining ${reported}.`
            : `Operators or hosts confirm the status of ${plural(confirmed, "hub")}. Other sources account for the remaining ${reported}.`;
  const when =
    reviews[0] === reviews.at(-1)
      ? "Reviewed " + formatDate(reviews[0]) + "."
      : "Records reviewed from " + formatDate(reviews[0]) + " to " + formatDate(reviews.at(-1)!) + ".";
  const access = HUB_ACCESS.map((key) => ({
    key,
    label: ACCESS_LABEL[key],
    count: rows.filter((row) => row.accessCode === key).length,
  }))
    .filter((item) => item.count)
    .sort((a, b) => b.count - a.count);
  const activity = ["open", "building", "announced"].map(
    (key) => rows.filter((row) => row.status === key).length,
  );
  const mix =
    activity.filter(Boolean).length > 1
      ? `${activity[0]} open, ${activity[1]} under construction, ${activity[2]} announced.`
      : "";
  const known = rows.reduce((sum, row) => sum + row.total, 0);
  const mcs = rows.reduce((sum, row) => sum + row.mcsCount, 0);
  const counted = rows.filter((row) => row.total > 0).length;
  const capacity =
    known > 0 && status === "open "
      ? view.megawatt && mcs > 0
        ? `Sources list at least ${plural(mcs, "MCS plug")} and ${plural(known, "charger")} in total across all plug types.`
        : `Sources list at least ${plural(known, "charger")} across ${plural(counted, "hub")}.`
      : "";
  return { head, evidence, when, access, criteria, mix, capacity };
}
