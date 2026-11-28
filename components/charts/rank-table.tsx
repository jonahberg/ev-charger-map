import type { ReactNode } from "react";
import { LampBar } from "@/components/ui/lamps";
import { formatNumber } from "@/lib/format";
import { lampsFor } from "@/lib/lamp-scale";

export interface RankRow {
  key: string;
  /** The row's name, usually a link. */
  label: ReactNode;
  value: number;
  /** Drawn as hollow lamps after the lit ones: planned sites in the same color. */
  planned?: number;
  /** Extra columns after the value, already formatted. */
  cells?: ReactNode[];
  tip: string;
}

/**
 * A ranked list that is also a table: a name, the value, a run of lamps at
 * one unit right beside it, and optional extra columns. The lamps are decoration for sighted
 * readers; the numbers are in the cells, so screen readers get a plain table.
 * It sits edge to edge in its card and scrolls sideways inside it on a phone.
 */
export function RankTable({
  kind,
  caption,
  rows,
  unit,
  valueHead,
  plannedHead,
  heads = [],
  nameHead,
  footer,
}: {
  kind: "hd" | "md";
  caption: string;
  rows: RankRow[];
  /** How many of the value one lamp stands for. */
  unit: number;
  nameHead: string;
  valueHead: string;
  plannedHead?: string;
  heads?: string[];
  footer?: ReactNode;
}) {
  const color = kind === "hd" ? "var(--hd)" : "var(--md)";

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="note border-y border-line-strong">
            <th scope="col" className="py-2.5 pr-3 pl-5 font-normal">
              {nameHead}
            </th>
            <th scope="col" className="py-2.5 pr-3 text-right font-normal">
              {valueHead}
            </th>
            {plannedHead ? (
              <th scope="col" className="py-2.5 pr-3 text-right font-normal">
                {plannedHead}
              </th>
            ) : null}
            <th scope="col" className="py-2.5 pr-3 font-normal">
              <span className="sr-only">Lamps</span>
            </th>
            {heads.map((head) => (
              <th
                key={head}
                scope="col"
                className="py-2.5 pr-3 text-right font-normal whitespace-nowrap last:pr-5"
              >
                {head}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={row.key}
              className="border-b border-line transition-colors last:border-b-0 hover:bg-paper"
              data-tip={row.tip}
            >
              <th scope="row" className="py-2.5 pr-3 pl-5 font-normal">
                {row.label}
              </th>
              <td className="num py-2.5 pr-3 text-right font-medium">{formatNumber(row.value)}</td>
              {plannedHead ? (
                <td className="num py-2.5 pr-3 text-right text-ink-2">
                  {row.planned ? formatNumber(row.planned) : ""}
                </td>
              ) : null}
              <td className="w-full py-2.5 pr-3 pl-1" aria-hidden>
                <span className="flex items-center">
                  <LampBar count={lampsFor(row.value, unit)} color={color} glow={kind === "hd"} />
                  <LampBar count={lampsFor(row.planned ?? 0, unit)} color={color} hollow />
                </span>
              </td>
              {row.cells?.map((cell, index) => (
                <td key={index} className="num py-2.5 pr-3 text-right whitespace-nowrap text-ink-2 last:pr-5">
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
