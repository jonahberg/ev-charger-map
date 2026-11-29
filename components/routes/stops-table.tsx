import Link from "next/link";
import { withTerms } from "@/components/shell/term";
import { Lamp } from "@/components/ui/lamps";
import { cx } from "@/lib/cx";
import { formatNumber } from "@/lib/format";
import { ACCESS_LABEL, CONFIDENCE_LABEL, STATUS_LABEL } from "@/lib/hubs/labels";
import type { RoutePlace, StretchStop } from "@/lib/hubs/routes";
import type { RouteHub } from "@/app/routes/_lib/queries";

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
  if (stop.approximate) notes.push("Placed at the city center");
  return notes;
}

/** The stretch's hubs in the order a truck meets them, between its two ends. */
export function StopsTable({
  from,
  to,
  length,
  stops,
}: {
  from: RoutePlace;
  to: RoutePlace;
  length: number;
  stops: StretchStop<RouteHub>[];
}) {
  // Terms /method explains link there the first time they appear in the table.
  const seen = new Set<string>();
  const end = (place: RoutePlace, at: number) => (
    <tr className="border-b border-line align-top last:border-b-0">
      <td className={`${CELL} num pl-5 text-right`}>{formatNumber(Math.round(at))}</td>
      <th scope="row" className={`${CELL} text-left font-medium`}>
        {placeName(place)}
      </th>
      <td className={`${CELL} hidden text-ink-3 sm:table-cell`} colSpan={3} />
    </tr>
  );
  return (
    <section aria-label="Stops in order" className="min-w-0 border border-line-strong bg-panel">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left sm:min-w-[44rem]">
          <thead>
            <tr className="note border-b border-line-strong">
              <th scope="col" className={`${HEAD} w-24 pl-5 text-right sm:w-32`}>
                Miles from {from.name}
              </th>
              <th scope="col" className={HEAD}>
                Hub
              </th>
              <th scope="col" className={`${HEAD} hidden sm:table-cell`}>
                Who can use it
              </th>
              <th scope="col" className={`${HEAD} hidden sm:table-cell`}>
                Chargers
              </th>
              <th scope="col" className={`${HEAD} hidden pr-5 text-right sm:table-cell`}>
                Top power
              </th>
            </tr>
          </thead>
          <tbody>
            {end(from, 0)}
            {stops.map((stop) => {
              const notes = withTerms(hubNotes(stop).join(". "), seen);
              // The folded line on a phone and the column on a wider screen are never both shown: link both.
              const folded = withTerms(stop.hub.chargers, new Set(seen));
              const chargers = withTerms(stop.hub.chargers, seen);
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
                      <Lamp kind={stop.usable ? "hd" : "hd-planned"} className="translate-y-[-1px]" />
                      <span className="min-w-0">
                        <Link href={`/hubs/${stop.hub.slug}`} className={cx(LINK, "font-medium")}>
                          {stop.hub.name}
                        </Link>
                        {/* On a phone the last two columns fold in under the name. */}
                        <span className="block text-sm text-ink-2 sm:hidden">
                          {ACCESS_LABEL[stop.hub.access]}. {folded}
                          {stop.hub.power ? `, up to ${stop.hub.power}` : null}
                        </span>
                        {notes ? <span className="note block text-ink-3">{notes}</span> : null}
                      </span>
                    </span>
                  </th>
                  <td className={cx(CELL, "hidden sm:table-cell", stop.usable ? "text-ink" : "text-ink-2")}>
                    {ACCESS_LABEL[stop.hub.access]}
                  </td>
                  <td className={`${CELL} hidden text-ink-2 sm:table-cell`}>{chargers}</td>
                  <td
                    className={`${CELL} num hidden pr-5 text-right whitespace-nowrap text-ink-2 sm:table-cell`}
                  >
                    {stop.hub.power ?? "Not stated"}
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
