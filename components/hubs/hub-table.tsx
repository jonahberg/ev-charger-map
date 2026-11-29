import Link from "next/link";
import { Fragment } from "react";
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
/* For the hub page's tables. On a phone each row stacks: the first cell across the top, then each cell under its own `data-label`. */
export const CELL =
  "px-3 py-3 align-top max-md:p-0 max-md:before:block max-md:before:text-[0.8125rem] max-md:before:leading-[1.35] max-md:before:text-ink-2 max-md:before:content-[attr(data-label)]";
export const STACK_TABLE = "w-full border-collapse text-[0.9375rem] max-md:block";
export const STACK_ROW =
  "border-b border-line last:border-b-0 max-md:grid max-md:grid-cols-2 max-md:gap-x-4 max-md:gap-y-2.5 max-md:px-5 max-md:py-4";

/*
 * The front page's list sits beside the map, so it stacks by its own width, not the screen's: below 42rem
 * (a phone, or the column beside the map up to about 1400px) each row stacks like the tables above do on a
 * phone. Short labels never break inside a phrase.
 */
const BOARD_HEAD = "border-b border-line-strong px-3 py-3 font-normal whitespace-nowrap";
const BOARD_CELL =
  "px-3 py-3 align-top @max-2xl:p-0 @max-2xl:before:block @max-2xl:before:text-[0.8125rem] @max-2xl:before:leading-[1.35] @max-2xl:before:text-ink-2 @max-2xl:before:content-[attr(data-label)]";
const BOARD_ROW =
  "border-b border-line last:border-b-0 @max-2xl:grid @max-2xl:grid-cols-2 @max-2xl:gap-x-4 @max-2xl:gap-y-2.5 @max-2xl:px-5 @max-2xl:py-4";

/** "54 CCS, 6 megawatt", breaking only after a comma. */
function Phrases({ text }: { text: string }) {
  return text.split(", ").map((part, index) => (
    <Fragment key={part}>
      {index > 0 ? ", " : null}
      <span className="whitespace-nowrap">{part}</span>
    </Fragment>
  ));
}

/** The hubs one filter keeps, largest first. The whole list is on the page. */
export function HubTable({ rows, label }: { rows: BoardRow[]; label: string }) {
  return (
    <section aria-label={label} className="@container min-w-0 border border-line-strong bg-panel">
      <table className="w-full border-collapse text-[0.9375rem] @max-2xl:block">
        <thead className="@max-2xl:sr-only">
          <tr className="note text-left">
            <th scope="col" className={cx(BOARD_HEAD, "pl-5")}>
              Hub
            </th>
            <th scope="col" className={BOARD_HEAD}>
              Who can use it
            </th>
            <th scope="col" aria-sort="descending" className={BOARD_HEAD}>
              Chargers
            </th>
            <th scope="col" className={cx(BOARD_HEAD, "pr-5")}>
              Federal record
            </th>
          </tr>
        </thead>
        <tbody className="@max-2xl:block">
          {rows.map((row) => (
            <tr key={row.slug} className={BOARD_ROW}>
              <th
                scope="row"
                className="py-3 pr-3 pl-5 text-left align-top font-medium @max-2xl:col-span-2 @max-2xl:p-0"
              >
                <Link
                  href={`/hubs/${row.slug}`}
                  className="underline decoration-transparent underline-offset-[0.2em] hover:decoration-ink"
                >
                  {row.name}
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
                className={cx(
                  BOARD_CELL,
                  "whitespace-nowrap",
                  row.access === "Access not stated" && "text-ink-3",
                )}
              >
                {row.access}
              </td>
              <td
                data-label="Chargers"
                className={cx(BOARD_CELL, row.chargers === "Not stated" && "text-ink-3")}
              >
                <Phrases text={row.chargers} />
              </td>
              <td
                data-label="Federal record"
                className={cx(
                  BOARD_CELL,
                  "whitespace-nowrap @2xl:pr-5 @max-2xl:col-span-2",
                  FEDERAL_TONE_CLASS[row.federal.tone],
                )}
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
