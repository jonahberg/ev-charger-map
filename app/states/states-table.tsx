"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Lamp } from "@/components/ui/lamps";
import type { StateRow } from "@/lib/data/states";
import { cx } from "@/lib/cx";
import { formatNumber } from "@/lib/format";

type Key = "name" | "open" | "md" | "hd" | "planned" | "truckPorts";

const COLUMNS: { key: Key; label: string; numeric: boolean }[] = [
  { key: "name", label: "State", numeric: false },
  { key: "open", label: "Open fast charging", numeric: true },
  { key: "md", label: "Medium-duty", numeric: true },
  { key: "hd", label: "Heavy-duty", numeric: true },
  { key: "planned", label: "Planned for trucks", numeric: true },
  { key: "truckPorts", label: "Fast ports, truck sites", numeric: true },
];

function value(row: StateRow, key: Key): number | string {
  if (key === "name") return row.name;
  if (key === "planned") return row.plannedHd + row.plannedMd;
  return row[key];
}

/**
 * Every state, DC and Puerto Rico in one table. Each column head sorts;
 * a second press flips the order. Ties fall back to heavy-duty, then
 * medium-duty, then name, so the order is always the same for the same data.
 */
export function StatesTable({ rows }: { rows: StateRow[] }) {
  const [sort, setSort] = useState<{ key: Key; descending: boolean }>({ key: "hd", descending: true });

  const sorted = useMemo(() => {
    const direction = sort.descending ? -1 : 1;
    return [...rows].sort((a, b) => {
      const x = value(a, sort.key);
      const y = value(b, sort.key);
      const primary = typeof x === "string" ? x.localeCompare(y as string) : x - (y as number);
      return (
        primary * direction || b.hd - a.hd || b.md - a.md || b.open - a.open || a.name.localeCompare(b.name)
      );
    });
  }, [rows, sort]);

  const totals = rows.reduce(
    (sum, row) => ({
      open: sum.open + row.open,
      md: sum.md + row.md,
      hd: sum.hd + row.hd,
      planned: sum.planned + row.plannedHd + row.plannedMd,
      truckPorts: sum.truckPorts + row.truckPorts,
    }),
    { open: 0, md: 0, hd: 0, planned: 0, truckPorts: 0 },
  );

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[46rem] border-collapse text-left text-[0.9375rem]">
        <caption className="sr-only">
          Public fast-charging sites by state, with the sites federal records mark for trucks. Column heads
          sort the table.
        </caption>
        <thead>
          <tr className="border-y border-line-strong">
            {COLUMNS.map((column) => {
              const active = sort.key === column.key;
              return (
                <th
                  key={column.key}
                  scope="col"
                  aria-sort={active ? (sort.descending ? "descending" : "ascending") : "none"}
                  className={cx(
                    "py-1.5 pr-2 font-normal first:pl-5 last:pr-5",
                    column.numeric && "text-right",
                  )}
                >
                  <Button
                    variant="quiet"
                    size="sm"
                    className={cx(
                      "note -mx-2 h-8 gap-1.5 px-2",
                      active ? "text-ink" : "text-ink-3",
                      column.numeric && "flex-row-reverse",
                    )}
                    onClick={() =>
                      setSort((current) =>
                        current.key === column.key
                          ? { key: column.key, descending: !current.descending }
                          : { key: column.key, descending: column.numeric },
                      )
                    }
                  >
                    {column.label}
                    <span aria-hidden className={cx("w-2 text-center", !active && "invisible")}>
                      {sort.descending ? "↓" : "↑"}
                    </span>
                  </Button>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {sorted.map((row) => (
            <tr key={row.code} className="border-b border-line transition-colors hover:bg-paper">
              <th scope="row" className="py-2.5 pr-4 pl-5 font-normal whitespace-nowrap">
                <Link href={`/states/${row.slug}`} className="font-medium underline-offset-4 hover:underline">
                  {row.name}
                </Link>
              </th>
              <td className="num py-2.5 pr-4 text-right">{formatNumber(row.open)}</td>
              <td className="num py-2.5 pr-4 text-right">
                <Cell value={row.md} kind="md" />
              </td>
              <td className="num py-2.5 pr-4 text-right">
                <Cell value={row.hd} kind="hd" />
              </td>
              <td className="num py-2.5 pr-4 text-right text-ink-2">
                {row.plannedHd + row.plannedMd ? formatNumber(row.plannedHd + row.plannedMd) : "0"}
              </td>
              <td className="num py-2.5 pr-5 text-right text-ink-2">{formatNumber(row.truckPorts)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t border-line-strong font-medium">
            <th scope="row" className="py-3 pr-4 pl-5 text-left font-medium">
              All {rows.length}
            </th>
            <td className="num py-3 pr-4 text-right">{formatNumber(totals.open)}</td>
            <td className="num py-3 pr-4 text-right">{formatNumber(totals.md)}</td>
            <td className="num py-3 pr-4 text-right">{formatNumber(totals.hd)}</td>
            <td className="num py-3 pr-4 text-right">{formatNumber(totals.planned)}</td>
            <td className="num py-3 pr-5 text-right">{formatNumber(totals.truckPorts)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

/** A count with a lamp in its class's color when it is above zero. */
function Cell({ value: count, kind }: { value: number; kind: "hd" | "md" }) {
  if (count === 0) return <span className="text-ink-3">0</span>;
  return (
    <span className="inline-flex items-center gap-2">
      <Lamp kind={kind} className="size-2" />
      {formatNumber(count)}
    </span>
  );
}
