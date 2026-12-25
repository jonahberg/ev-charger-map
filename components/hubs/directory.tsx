import Link from "next/link";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { Toggle } from "@/components/ui/toggle";
import { Lamp } from "@/components/ui/lamps";
import { withTerms } from "@/components/shell/term";
import { formatDate } from "@/lib/format";
import { cx } from "@/lib/cx";
import { COMPARE_LIMIT } from "@/lib/hubs/explorer";
import { STATUS_LABEL } from "@/lib/hubs/labels";
import { distanceText } from "@/lib/hubs/nearby";
import type { Placed } from "@/lib/hubs/view";
import type { BoardRow } from "./board-types";

function expected(hub: BoardRow) {
  return hub.expected || (hub.federalExpected ? "Federal record: " + hub.federalExpected : null);
}

function equipment(hub: BoardRow, seen: Set<string>) {
  const chargers = hub.federalChargers ? "Federal record: " + hub.federalChargers : hub.chargers;
  return (
    <>
      {withTerms(chargers, seen)}
      {hub.teslaOnly && <span className="block text-ink-2">{hub.teslaOnly}</span>}
    </>
  );
}

export function HubDirectory({
  rows,
  near,
  selected,
  toggle,
  locate,
  showStatus,
}: {
  rows: Placed<BoardRow>[];
  near: string | null;
  selected: string[];
  toggle: (slug: string) => void;
  locate: (slug: string | null) => void;
  showStatus: boolean;
}) {
  const seen = new Set<string>();
  return (
    <ul className="divide-y divide-line">
      {rows.map(({ item: hub, miles }) => {
        const picked = selected.includes(hub.slug);
        const full = !picked && selected.length >= COMPARE_LIMIT;
        const date = expected(hub);
        return (
          <li
            key={hub.slug}
            className={cx(
              "group relative px-4 py-4 transition-colors hover:bg-land/50 focus-within:bg-land/50 sm:px-5",
              picked && "bg-land/50",
            )}
            onFocus={() => locate(hub.slug)}
            onBlur={() => locate(null)}
            onMouseEnter={() => locate(hub.slug)}
            onMouseLeave={() => locate(null)}
          >
            <div className="flex items-start gap-3">
              <Lamp kind={hub.status === "open" ? "hd" : "hd-planned"} className="mt-2" />
              <div className="min-w-0 flex-1">
                <Link
                  href={`/hubs/${hub.slug}`}
                  prefetch={false}
                  className="block text-base leading-snug font-semibold tracking-tight group-hover:text-hd"
                >
                  {hub.name}
                </Link>
                <div className="note mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span>
                    {hub.city}, {hub.state}
                  </span>
                  {miles !== null && (
                    <span>
                      {distanceText({
                        miles,
                        approximate: hub.cityPoint,
                        sameTown: near === hub.city + ", " + hub.state,
                      })}
                    </span>
                  )}
                  {showStatus && <span>{STATUS_LABEL[hub.status]}</span>}
                  {hub.reported && <span className="text-md">Reported</span>}
                </div>
              </div>
              <Toggle
                variant="chips"
                aria-label={`Compare ${hub.name}`}
                pressed={picked}
                onPressedChange={() => toggle(hub.slug)}
                disabled={full}
                title={full ? "Remove a hub to compare another" : "Compare hubs"}
                className="h-9! shrink-0 gap-1! rounded-md border-transparent! bg-transparent! px-1.5! text-[13px]! font-medium! text-ink-2! hover:text-ink! data-pressed:text-hd! print:hidden"
              >
                <svg
                  aria-hidden
                  className="size-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  viewBox="0 0 16 16"
                >
                  <rect x="1.5" y="1.5" width="13" height="13" rx="3" />
                  <path d={picked ? "M4.5 8 7 10.5l4.5-5" : "M4.5 8h7M8 4.5v7"} />
                </svg>
                <span className="max-[370px]:sr-only">Compare</span>
              </Toggle>
            </div>
            <div className="mt-2.5 flex flex-wrap items-baseline gap-x-3 gap-y-1 pl-[22px] text-sm">
              <span className={cx("font-medium", hub.accessCode === "any-truck" && "text-hd")}>
                {hub.access}
              </span>
              {hub.full && <strong className="text-hd">Operator reports full capacity</strong>}
              {hub.noTrailers && <strong className="text-hd">No trailers</strong>}
              <span className="text-ink-2">{equipment(hub, seen)}</span>
            </div>
            {hub.status !== "open" && (
              <p className="note mt-1.5 pl-[22px]">
                {date ? `Expected opening: ${date}` : "No opening date yet"}
              </p>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Each selected hub keeps its own status, evidence and check date, even outside the current filters. */
export function Comparison({
  rows,
  remove,
  clear,
  share,
}: {
  rows: BoardRow[];
  remove: (slug: string) => void;
  clear: () => void;
  share: string;
}) {
  const fields: [string, (row: BoardRow) => ReactNode][] = [
    [
      "Status",
      (row) => (
        <>
          {STATUS_LABEL[row.status]}
          {row.status !== "open" && expected(row) ? (
            <span className="note block">{expected(row)}</span>
          ) : null}
        </>
      ),
    ],
    [
      "Access",
      (row) => (
        <>
          {row.access}
          {row.full && <strong className="block text-hd">Operator reports full capacity</strong>}
          {row.noTrailers && <strong className="block text-hd">No trailers</strong>}
        </>
      ),
    ],
    ["Chargers", (row) => equipment(row, new Set())],
    [
      "Address",
      (row) => (
        <>
          {row.street ? row.street + ", " : null}
          {row.city}, {row.state}
          {!row.street && <span className="note block">Street not stated</span>}
        </>
      ),
    ],
    ["Evidence", (row) => (row.reported ? "Reported by others" : "Operator or host")],
    ["Reviewed", (row) => formatDate(row.checked)],
  ];
  return (
    <section
      aria-label="Hub comparison"
      className="mb-4 overflow-hidden rounded-xl border border-line-strong bg-panel"
    >
      <div className="flex flex-wrap items-center gap-2 px-4 py-3">
        <h2 className="mr-auto font-semibold">Compare hubs</h2>
        <CopyButton
          caption="Copy link"
          label="Copy comparison link"
          manualFallback
          text={share}
          className="print:hidden"
        />
        <Button variant="quiet" size="sm" onClick={clear} className="print:hidden">
          Clear
        </Button>
      </div>
      {rows.length === 3 && <p className="note px-4 pb-3 sm:hidden">Swipe to see all three hubs.</p>}
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Comparison details">
        <table
          className={cx(
            "w-full table-fixed text-left text-sm [&_th]:font-medium [&_th]:align-top [&_td]:align-top",
            rows.length === 3 ? "min-w-[33rem]" : "min-w-[21rem]",
          )}
        >
          <thead>
            <tr className="border-t border-line">
              <th className="sticky left-0 w-21 bg-panel px-2 py-3 text-ink-2 sm:w-36" scope="col">
                Hub
              </th>
              {rows.map((row) => (
                <th key={row.slug} scope="col" className="px-3 py-3 wrap-anywhere">
                  <Link className="text-hd hover:underline" href={"/hubs/" + row.slug}>
                    {row.name}
                  </Link>
                  <Button
                    variant="quiet"
                    size="sm"
                    className="block! px-0! text-xs print:hidden"
                    aria-label={"Remove " + row.name}
                    onClick={() => remove(row.slug)}
                  >
                    Remove
                  </Button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {fields.map(([label, cell]) => (
              <tr key={label} className="border-t border-line">
                <th scope="row" className="sticky left-0 bg-panel px-2 py-2.5 text-ink-2">
                  {label}
                </th>
                {rows.map((row) => (
                  <td key={row.slug} className="px-3 py-2.5 wrap-anywhere">
                    {cell(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
