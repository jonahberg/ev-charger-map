import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { cx } from "@/lib/cx";
import { FEDERAL_MARK } from "@/lib/hubs/federal-detail";
import { STATUS_LABEL } from "@/lib/hubs/labels";
import { distanceText } from "@/lib/hubs/nearby";
import type { Placed } from "@/lib/hubs/view";
import type { BoardRow } from "./board-types";
import { NoTrailersFlag } from "./no-trailers";

/** A column head. */
export const HEAD = "border-b border-line-strong px-3 py-3 font-normal";
/* For the hub page's tables. On a phone each row stacks: the first cell across the top, then each cell under its own `data-label`. */
export const CELL =
  "px-3 py-3 align-top max-md:p-0 max-md:before:block max-md:before:text-[0.8125rem] max-md:before:leading-[1.35] max-md:before:text-ink-2 max-md:before:content-[attr(data-label)]";
export const STACK_TABLE = "w-full border-collapse text-[0.9375rem] max-md:block";
export const STACK_ROW =
  "border-b border-line last:border-b-0 max-md:grid max-md:grid-cols-2 max-md:gap-x-4 max-md:gap-y-2.5 max-md:px-5 max-md:py-4";

/*
 * The front page's list sits beside the map, so it stacks by its own width, not the screen's: each row
 * stacks like the tables above do on a phone below 36rem with three columns (a phone, or the column beside
 * the map up to about 1300px), and below 42rem with a fourth, distance or expected (up to about 1550px), so
 * hub names never squeeze to a word a line. Short labels never break inside a phrase; hub names wrap.
 * Tailwind reads class names from the source, so each width is spelled out whole.
 */
const BOARD_HEAD = "border-b border-line-strong px-3 py-3 font-normal whitespace-nowrap";

interface Stack {
  table: string;
  head: string;
  body: string;
  row: string;
  cell: string;
  name: string;
  distance: string;
  /** The right padding of the last column. */
  last: string;
  /** The last cell of a stacked row takes the whole row. */
  whole: string;
}

const STACK: Record<"three" | "four", Stack> = {
  three: {
    table: "@max-xl:block",
    head: "@max-xl:sr-only",
    body: "@max-xl:block",
    row: "border-b border-line last:border-b-0 @max-xl:grid @max-xl:grid-cols-2 @max-xl:gap-x-4 @max-xl:gap-y-2.5 @max-xl:px-5 @max-xl:py-4",
    cell: "px-3 py-3 align-top @max-xl:p-0 @max-xl:before:block @max-xl:before:text-[0.8125rem] @max-xl:before:leading-[1.35] @max-xl:before:text-ink-2 @max-xl:before:content-[attr(data-label)]",
    name: "@max-xl:col-span-2 @max-xl:p-0",
    distance: "@xl:text-right @max-xl:col-span-2",
    last: "@xl:pr-5",
    whole: "@max-xl:col-span-2",
  },
  four: {
    table: "@max-2xl:block",
    head: "@max-2xl:sr-only",
    body: "@max-2xl:block",
    row: "border-b border-line last:border-b-0 @max-2xl:grid @max-2xl:grid-cols-2 @max-2xl:gap-x-4 @max-2xl:gap-y-2.5 @max-2xl:px-5 @max-2xl:py-4",
    cell: "px-3 py-3 align-top @max-2xl:p-0 @max-2xl:before:block @max-2xl:before:text-[0.8125rem] @max-2xl:before:leading-[1.35] @max-2xl:before:text-ink-2 @max-2xl:before:content-[attr(data-label)]",
    name: "@max-2xl:col-span-2 @max-2xl:p-0",
    distance: "@2xl:text-right @max-2xl:col-span-2",
    last: "@2xl:pr-5",
    whole: "@max-2xl:col-span-2",
  },
};

/** "54 CCS, 6 megawatt", breaking only after a comma. */
function Phrases({ text }: { text: string }) {
  return text.split(", ").map((part, index) => (
    <Fragment key={part}>
      {index > 0 ? ", " : null}
      <span className="whitespace-nowrap">{part}</span>
    </Fragment>
  ));
}

/** A figure from the hub's federal record, standing in for one its sources leave out, marked as the record's. */
function FromRecord({ children }: { children: ReactNode }) {
  return (
    <>
      <span className="whitespace-nowrap text-ink-2">{FEDERAL_MARK}:</span> {children}
    </>
  );
}

/** When a hub not open yet is expected: its operator's words, else its federal record's date, marked. */
function expectedWords(row: BoardRow): ReactNode {
  if (row.expected) return row.expected;
  if (row.federalExpected)
    return (
      <FromRecord>
        <span className="whitespace-nowrap">{row.federalExpected}</span>
      </FromRecord>
    );
  return null;
}

/** "Open", "Being built, expected Q1 2027", "Announced. Federal record: expected December 1, 2026". */
function statusWords(row: BoardRow): ReactNode {
  const status = STATUS_LABEL[row.status];
  if (row.status === "open") return status;
  if (row.expected) return `${status}, expected ${row.expected}`;
  if (row.federalExpected)
    return (
      <>
        {status}. <FromRecord>expected {row.federalExpected}</FromRecord>
      </>
    );
  return status;
}

/**
 * The hubs a view keeps, largest first, or nearest first with a distance when
 * the view names a place. The whole list is on the page. With `expected`, for
 * a view of hubs not open yet, a last column says when each is expected. With
 * `withStatus`, for a view of every status, each hub says its status under
 * its name.
 */
export function HubTable({
  rows,
  label,
  expected = false,
  near,
  empty,
  withStatus = false,
}: {
  rows: Placed<BoardRow>[];
  label: string;
  /** Add a column for when each hub is expected to open. */
  expected?: boolean;
  /** The place the distances are from, when the view names one. */
  near: string | null;
  /** What to say when no hub fits. */
  empty: ReactNode;
  /** Say each hub's status, and when one not open yet is expected, under its name. */
  withStatus?: boolean;
}) {
  // The column is short; a stacked row names the place, since it has no column head above it.
  const distanceHead = "Distance";
  const distanceLabel = near ? `From ${near}` : "";
  const stack = STACK[near || expected ? "four" : "three"];
  return (
    <section aria-label={label} className="@container min-w-0 border border-line-strong bg-panel">
      <table className={cx("w-full border-collapse text-[0.9375rem]", stack.table)}>
        <thead className={stack.head}>
          <tr className="note text-left">
            {/* The name is what a reader scans for, so it gets the room. */}
            <th scope="col" className={cx(BOARD_HEAD, "pl-5")}>
              Hub
            </th>
            {near ? (
              <th scope="col" className={cx(BOARD_HEAD, "text-right")}>
                {distanceHead}
              </th>
            ) : null}
            <th scope="col" className={BOARD_HEAD}>
              Who can use it
            </th>
            <th
              scope="col"
              aria-sort={near ? undefined : "descending"}
              className={cx(BOARD_HEAD, !expected && "pr-5")}
            >
              Chargers
            </th>
            {expected ? (
              <th scope="col" className={cx(BOARD_HEAD, "pr-5")}>
                Expected
              </th>
            ) : null}
          </tr>
        </thead>
        <tbody className={stack.body}>
          {rows.map(({ item: row, miles }) => (
            <tr key={row.slug} className={stack.row}>
              <th scope="row" className={cx("py-3 pr-3 pl-5 text-left align-top font-medium", stack.name)}>
                {/* The name wraps only when the table would otherwise run past its box; a badge may wrap under it. */}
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
                  {withStatus ? <>. {statusWords(row)}.</> : null}
                </span>
              </th>
              {near ? (
                <td
                  data-label={distanceLabel}
                  className={cx(stack.cell, "num whitespace-nowrap", stack.distance)}
                >
                  {miles === null
                    ? null
                    : distanceText({
                        miles,
                        approximate: row.cityPoint,
                        sameTown: near === `${row.city}, ${row.state}`,
                      })}
                </td>
              ) : null}
              <td
                data-label="Who can use it"
                className={cx(
                  stack.cell,
                  "whitespace-nowrap",
                  row.access === "Access not stated" && "text-ink-3",
                )}
              >
                {row.access}
                {row.noTrailers ? <NoTrailersFlag /> : null}
              </td>
              <td
                data-label="Chargers"
                className={cx(
                  stack.cell,
                  !expected && stack.last,
                  !row.federalChargers && row.chargers === "Not stated" && "text-ink-3",
                )}
              >
                {row.federalChargers ? (
                  <FromRecord>
                    <Phrases text={row.federalChargers} />
                  </FromRecord>
                ) : (
                  <Phrases text={row.chargers} />
                )}
                {row.teslaOnly ? (
                  <span className={cx("text-ink-2", row.chargers && "block")}>{row.teslaOnly}</span>
                ) : null}
              </td>
              {expected ? (
                <td
                  data-label="Expected"
                  className={cx(stack.cell, stack.last, stack.whole, !expectedWords(row) && "text-ink-3")}
                >
                  {expectedWords(row) ?? "Not stated"}
                </td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length === 0 ? <p className="px-5 py-4 text-ink-2">{empty}</p> : null}
    </section>
  );
}
