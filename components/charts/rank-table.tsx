import type { ReactNode } from "react";
import { cx } from "@/lib/cx";
import { formatNumber } from "@/lib/format";

export interface RankRow {
  key: string;
  /** The row's name, usually a link. */
  label: ReactNode;
  value: number;
  /** Drawn as a hollow extension of the bar: planned sites in the same color. */
  planned?: number;
  /** Extra columns after the value, already formatted. */
  cells?: ReactNode[];
  tip: string;
}

/**
 * A ranked list that is also a table: a name, a bar drawn to one scale, the
 * value, and optional extra columns. The bar is decoration for sighted
 * readers; the numbers are in the cells, so screen readers get a plain table.
 */
export function RankTable({
  kind,
  caption,
  rows,
  valueHead,
  plannedHead,
  heads = [],
  nameHead,
  footer,
}: {
  kind: "hd" | "md";
  caption: string;
  rows: RankRow[];
  nameHead: string;
  valueHead: string;
  plannedHead?: string;
  heads?: string[];
  footer?: ReactNode;
}) {
  const max = Math.max(1, ...rows.map((row) => row.value + (row.planned ?? 0)));
  const fill = kind === "hd" ? "bg-hd" : "bg-md";
  const hollow = kind === "hd" ? "border-[1.5px] border-hd" : "border-[1.5px] border-md";

  const numbers = 1 + (plannedHead ? 1 : 0) + heads.length;
  return (
    <div className="overflow-x-auto">
      <table
        className="w-full table-fixed border-collapse text-left text-[0.9375rem]"
        style={{ minWidth: `${9 + numbers * 4.25 + 4}rem` }}
      >
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="note border-b border-line-strong text-ink-3">
            <th scope="col" className="w-[9rem] py-2 pr-3 font-normal">
              {nameHead}
            </th>
            <th scope="col" className="py-2 pr-3 font-normal">
              <span className="sr-only">Bar</span>
            </th>
            <th scope="col" className="w-[4.25rem] py-2 pr-3 text-right font-normal">
              {valueHead}
            </th>
            {plannedHead ? (
              <th scope="col" className="w-[4.25rem] py-2 pr-3 text-right font-normal">
                {plannedHead}
              </th>
            ) : null}
            {heads.map((head) => (
              <th key={head} scope="col" className="w-[4.25rem] py-2 pr-3 text-right font-normal last:pr-0">
                {head}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={row.key}
              className="border-b border-line transition-colors hover:bg-panel"
              data-tip={row.tip}
            >
              <th scope="row" className="truncate py-2 pr-3 font-normal">
                {row.label}
              </th>
              <td className="py-2 pr-3" aria-hidden>
                <div className="flex h-2.5 items-stretch">
                  {row.value > 0 ? (
                    <span className={fill} style={{ width: `${(row.value / max) * 100}%` }} />
                  ) : null}
                  {row.planned ? (
                    <span
                      className={cx(hollow, row.value > 0 && "border-l-0")}
                      style={{ width: `${(row.planned / max) * 100}%` }}
                    />
                  ) : null}
                </div>
              </td>
              <td className="num py-2 pr-3 text-right font-medium">{formatNumber(row.value)}</td>
              {plannedHead ? (
                <td className="num py-2 pr-3 text-right text-ink-2">
                  {row.planned ? formatNumber(row.planned) : ""}
                </td>
              ) : null}
              {row.cells?.map((cell, index) => (
                <td key={index} className="num py-2 pr-3 text-right text-ink-2 last:pr-0">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        {footer ? <tfoot>{footer}</tfoot> : null}
      </table>
    </div>
  );
}
