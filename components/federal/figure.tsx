import type { ReactNode } from "react";
import { Card } from "@/components/page";
import { cx } from "@/lib/cx";
import { formatNumber } from "@/lib/format";

/**
 * One headline figure: "9 of 23" in the dot-matrix face, a label of at most
 * eight words under it that names what is counted, an optional action, and at
 * most one line of small print anchored to the bottom.
 */
export function Figure({
  value,
  of,
  children,
  note,
  action,
  tone,
}: {
  value: number;
  of: number;
  /** What the figure counts: a label of at most eight words. */
  children: ReactNode;
  note?: ReactNode;
  /** A control under the label, such as a button that lists what is counted. */
  action?: ReactNode;
  /** Amber for a count of hubs. */
  tone?: "hd";
}) {
  return (
    <Card className="flex flex-col p-5">
      <p className="flex flex-wrap items-baseline gap-x-2.5">
        <span
          className={cx(
            "readout text-[3rem] sm:text-[3.5rem]",
            tone === "hd" && "text-hd [text-shadow:0_0_22px_color-mix(in_oklab,var(--hd)_45%,transparent)]",
          )}
        >
          {formatNumber(value)}
        </span>
        <span className="num text-lg text-ink-2">of {formatNumber(of)}</span>
      </p>
      <h2 className="mt-2.5 text-pretty">{children}</h2>
      {action ? <div className="mt-3 flex">{action}</div> : null}
      {note ? <p className="note mt-auto pt-3">{note}</p> : null}
    </Card>
  );
}
