import Link from "next/link";
import { cx } from "@/lib/cx";
import type { FederalTone } from "@/lib/hubs/filter";
import type { BoardRow } from "./board-types";

/** The color of a federal label says what it means; see federalTone. */
export const FEDERAL_TONE_CLASS: Record<FederalTone, string> = {
  ok: "text-ok",
  differs: "text-ink",
  missing: "text-ink-3",
  unsure: "text-ink-2",
};

/** A column head. */
export const HEAD = "border-b border-line-strong px-3 py-3 font-normal";
/* On a phone each row stacks: the first cell across the top, then each cell under its own `data-label`. */
export const CELL =
  "px-3 py-3 align-top max-md:p-0 max-md:before:block max-md:before:text-[0.8125rem] max-md:before:leading-[1.35] max-md:before:text-ink-2 max-md:before:content-[attr(data-label)]";
export const STACK_TABLE = "w-full border-collapse text-[0.9375rem] max-md:block";
export const STACK_ROW =
  "border-b border-line last:border-b-0 max-md:grid max-md:grid-cols-2 max-md:gap-x-4 max-md:gap-y-2.5 max-md:px-5 max-md:py-4";

/** The hubs one filter keeps, largest first. The whole list is on the page. */
export function HubTable({ rows, label }: { rows: BoardRow[]; label: string }) {
  return (
    <section aria-label={label} className="min-w-0 border border-line-strong bg-panel">
      <table className={STACK_TABLE}>
        <thead className="max-md:sr-only">
          <tr className="note text-left">
            <th scope="col" className={cx(HEAD, "pl-5")}>
              Hub
            </th>
            <th scope="col" className={HEAD}>
              Who can use it
            </th>
            <th scope="col" aria-sort="descending" className={HEAD}>
              Chargers
            </th>
            <th scope="col" className={cx(HEAD, "pr-5")}>
              Federal record
            </th>
          </tr>
        </thead>
        <tbody className="max-md:block">
          {rows.map((row) => (
            <tr key={row.slug} className={STACK_ROW}>
              <th
                scope="row"
                className="py-3 pr-3 pl-5 text-left align-top font-medium max-md:col-span-2 max-md:p-0"
              >
                <Link
                  href={`/hubs/${row.slug}`}
                  className="underline decoration-transparent underline-offset-[0.2em] hover:decoration-ink"
                >
                  {row.title}
                </Link>
                {row.reported ? (
                  <span className="ml-2 inline-block border border-line-strong px-1.5 align-[0.1em] text-[0.75rem] leading-[1.4] font-normal text-ink-2">
                    Reported
                  </span>
                ) : null}
                <span className="note block font-normal">
                  {row.city}, {row.state}
                </span>
              </th>
              <td
                data-label="Who can use it"
                className={cx(CELL, row.access === "Access not stated" && "text-ink-3")}
              >
                {row.access}
              </td>
              <td data-label="Chargers" className={cx(CELL, row.chargers === "Not stated" && "text-ink-3")}>
                {row.chargers}
              </td>
              <td
                data-label="Federal record"
                className={cx(CELL, "md:pr-5 max-md:col-span-2", FEDERAL_TONE_CLASS[row.federal.tone])}
              >
                {row.federal.text}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length === 0 ? (
        <p className="px-5 py-4 text-ink-2">No hub on the list fits this filter.</p>
      ) : null}
    </section>
  );
}
