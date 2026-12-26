import Link from "next/link";
import type { ReactNode } from "react";
import { withTerms } from "@/components/shell/term";
import { cx } from "@/lib/cx";
import { formatNumber } from "@/lib/format";
import { FEDERAL_MARK } from "@/lib/hubs/federal-detail";
import { NoTrailersFlag } from "@/components/hubs/no-trailers";
import { ACCESS_LABEL, CONFIDENCE_LABEL, STATUS_LABEL } from "@/lib/hubs/labels";
import { NO_TRAILERS_LABEL } from "@/lib/hubs/stats";
import type { Driver, RoutePlace, StretchStop } from "@/lib/hubs/routes";
import type { RouteHub } from "@/app/routes/_lib/queries";
import { StopDot, stopMark } from "./stretch-strip";

const HEAD = "py-3 pr-4 align-bottom font-normal";
const CELL = "py-2.5 pr-4 align-top";
const LINK = "underline decoration-line-strong underline-offset-4 hover:decoration-ink";

function placeName(place: RoutePlace) {
  return `${place.name}, ${place.state}`;
}

/** What to say under a hub's name: anything that keeps it from counting, or makes its mile approximate. */
function hubNotes(stop: StretchStop<RouteHub>): string[] {
  const notes: string[] = [];
  if (stop.hub.status !== "open") notes.push(STATUS_LABEL[stop.hub.status]);
  if (stop.hub.confidence === "reported") notes.push(CONFIDENCE_LABEL.reported);
  if (stop.excluded) notes.push("Excluded by your filters");
  if (stop.approximate) notes.push("Approximate location at city center");
  return notes;
}

/** When a hub not open yet is expected: the operator's words, or its federal record's date, marked. */
function Expected({ expected }: { expected: RouteHub["expected"] }): ReactNode {
  if (!expected) return null;
  if (!expected.federal) return expected.text;
  return (
    <>
      <span className="text-ink-3">{FEDERAL_MARK}: </span>
      {expected.text}
    </>
  );
}

/**
 * The stretch's hubs in the order a truck meets them, between its two ends.
 * Top power is for the chargers the driver may use there.
 */
export function StopsTable({
  from,
  to,
  length,
  stops,
  driver,
}: {
  from: RoutePlace;
  to: RoutePlace;
  length: number;
  stops: StretchStop<RouteHub>[];
  driver: Driver;
}) {
  // Terms /method explains link there the first time they appear in the table.
  const seen = new Set<string>();
  const end = (place: RoutePlace, at: number) => (
    <tr className="border-b border-line align-top last:border-b-0">
      <td className={`${CELL} num pl-5 text-right`}>{formatNumber(Math.round(at))}</td>
      <th scope="row" className={`${CELL} text-left font-medium`}>
        {placeName(place)}
      </th>
      <td className={`${CELL} hidden text-ink-3 @4xl:table-cell`} colSpan={4} />
    </tr>
  );
  return (
    <section
      aria-labelledby="route-hubs"
      className="@container min-w-0 rounded-lg border border-line-strong bg-panel"
    >
      <h2 id="route-hubs" className="px-5 pt-5 text-lg font-semibold">
        Hubs along the route
      </h2>
      <p className="note px-5 pt-1 pb-2">Distances off the interstate are measured in a straight line.</p>
      <div className="overflow-x-auto print:overflow-visible">
        <table className="w-full border-collapse text-left print:break-inside-auto!">
          <thead>
            <tr className="note border-b border-line-strong">
              <th scope="col" className={`${HEAD} w-24 pl-5 text-right @4xl:w-32`}>
                Miles from {from.name}
              </th>
              <th scope="col" className={HEAD}>
                Hub
              </th>
              <th scope="col" className={`${HEAD} hidden @4xl:table-cell`}>
                Access
              </th>
              <th scope="col" className={`${HEAD} hidden @4xl:table-cell`}>
                Chargers
              </th>
              <th scope="col" className={`${HEAD} hidden text-right @4xl:table-cell`}>
                Top power
              </th>
              <th scope="col" className={`${HEAD} hidden pr-5 @4xl:table-cell`}>
                Expected opening
              </th>
            </tr>
          </thead>
          <tbody>
            {end(from, 0)}
            {stops.map((stop) => {
              const notes = withTerms(hubNotes(stop).join(". "), seen);
              // The folded line on a phone and the column on a wider screen are never both shown: link both.
              // A hub not open yet whose sources state no chargers shows its federal record's, marked.
              const words = stop.hub.federalChargers ?? stop.hub.chargers;
              const mark = stop.hub.federalChargers ? `${FEDERAL_MARK}: ` : "";
              const folded = withTerms(words, new Set(seen));
              const chargers = withTerms(words, seen);
              const notOpen = stop.hub.status !== "open";
              const power = stop.hub.power[driver];
              return (
                <tr key={stop.hub.slug} className="border-b border-line align-top last:border-b-0">
                  <td className={`${CELL} pl-5 text-right`}>
                    <span className="num">{formatNumber(Math.round(stop.at))}</span>
                    <span className="note num block whitespace-nowrap text-ink-3">
                      {stop.offMiles < 0.95 ? "Under 1" : formatNumber(Math.round(stop.offMiles))} mi off
                    </span>
                  </td>
                  <th scope="row" className={`${CELL} text-left font-normal`}>
                    <span className="flex items-baseline gap-2.5">
                      <StopDot mark={stopMark(stop)} className="translate-y-[-1px]" />
                      <span className="min-w-0">
                        <Link href={`/hubs/${stop.hub.slug}`} className={cx(LINK, "font-medium")}>
                          {stop.hub.name}
                        </Link>
                        {/* On a phone the last columns fold in under the name. */}
                        <span className="block text-sm text-ink-2 @4xl:hidden">
                          {ACCESS_LABEL[stop.hub.access]}
                          {stop.hub.noTrailers ? `, ${NO_TRAILERS_LABEL.toLowerCase()}` : null}. {mark}
                          {folded}
                          {stop.hub.teslaOnly ? `. ${stop.hub.teslaOnly}` : null}
                          {power
                            ? power.complete
                              ? `. Top power ${power.words}`
                              : `. ${power.words}`
                            : null}
                          {notOpen && stop.hub.expected
                            ? stop.hub.expected.federal
                              ? `. ${FEDERAL_MARK}: expected ${stop.hub.expected.text}`
                              : `. Expected ${stop.hub.expected.text}`
                            : null}
                        </span>
                        {notes ? <span className="note block text-ink-3">{notes}</span> : null}
                      </span>
                    </span>
                  </th>
                  <td className={cx(CELL, "hidden @4xl:table-cell", stop.usable ? "text-ink" : "text-ink-2")}>
                    {ACCESS_LABEL[stop.hub.access]}
                    {stop.hub.noTrailers ? <NoTrailersFlag /> : null}
                  </td>
                  <td className={`${CELL} hidden text-ink-2 @4xl:table-cell`}>
                    {mark ? <span className="text-ink-3">{mark}</span> : null}
                    {chargers}
                    {stop.hub.teslaOnly ? <span className="block">{stop.hub.teslaOnly}</span> : null}
                  </td>
                  <td
                    className={`${CELL} num hidden text-right whitespace-nowrap text-ink-2 @4xl:table-cell`}
                  >
                    {power?.words ?? (stop.hub.federalChargers ? null : "Not stated")}
                  </td>
                  <td
                    className={cx(
                      CELL,
                      "hidden pr-5 @4xl:table-cell",
                      notOpen && stop.hub.expected ? "text-ink-2" : "text-ink-3",
                    )}
                  >
                    {notOpen ? (
                      stop.hub.expected ? (
                        <Expected expected={stop.hub.expected} />
                      ) : (
                        "Not stated"
                      )
                    ) : null}
                  </td>
                </tr>
              );
            })}
            {end(to, length)}
          </tbody>
        </table>
      </div>
    </section>
  );
}
