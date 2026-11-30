import Link from "next/link";
import { cx } from "@/lib/cx";
import { STATUS_LABEL } from "@/lib/hubs/labels";
import { legMiles, type Leg, type RoutePlace, type StretchStop } from "@/lib/hubs/routes";
import type { RouteHub } from "@/app/routes/_lib/queries";

const HEAD = "py-3 pr-4 align-bottom font-normal";
const CELL = "py-2.5 pr-4 align-top";
const LINK = "underline decoration-line-strong underline-offset-4 hover:decoration-ink";

/** A place, or a hub; a hub that is not open yet, counted only with the switch on, says its status. */
function End({ stop, place }: { stop: StretchStop<RouteHub> | null; place: RoutePlace }) {
  if (!stop) return <>{`${place.name}, ${place.state}`}</>;
  return (
    <>
      <Link href={`/hubs/${stop.hub.slug}`} className={LINK}>
        {stop.hub.name}
      </Link>
      {stop.hub.status !== "open" ? (
        <span className="note block text-ink-3">{STATUS_LABEL[stop.hub.status]}</span>
      ) : null}
    </>
  );
}

/**
 * Every stretch the truck drives without a hub it may use, in order: from the
 * start to the first usable hub, between usable hubs, and from the last one to
 * the end. The longest is marked in words.
 */
export function StretchesTable({
  legs,
  longest,
  from,
  to,
}: {
  legs: Leg<RouteHub>[];
  longest: Leg<RouteHub>;
  from: RoutePlace;
  to: RoutePlace;
}) {
  return (
    <section aria-labelledby="stretches" className="min-w-0 border border-line-strong bg-panel">
      <h2 id="stretches" className="px-5 pt-5 pb-2 text-lg font-semibold">
        Stretches between hubs, in order
      </h2>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="note border-b border-line-strong">
              <th scope="col" className={`${HEAD} pl-5`}>
                From
              </th>
              <th scope="col" className={HEAD}>
                To
              </th>
              <th scope="col" className={`${HEAD} pr-5 text-right`}>
                Miles
              </th>
            </tr>
          </thead>
          <tbody>
            {legs.map((leg, index) => {
              const isLongest = leg === longest;
              return (
                <tr
                  key={`${leg.from}-${leg.to}`}
                  className={cx("border-b border-line align-top last:border-b-0", isLongest && "bg-paper")}
                >
                  <td className={`${CELL} pl-5`}>
                    <End stop={index > 0 ? (legs[index - 1].end ?? leg.start) : leg.start} place={from} />
                  </td>
                  <td className={CELL}>
                    <End stop={leg.end} place={to} />
                  </td>
                  <td className={`${CELL} pr-5 text-right whitespace-nowrap`}>
                    <span className={cx("num", isLongest && "font-semibold")}>{legMiles(leg.miles)}</span>
                    {isLongest ? <span className="note block text-ink-2">Longest stretch</span> : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
