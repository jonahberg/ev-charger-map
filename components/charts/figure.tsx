import type { CSSProperties, ReactNode } from "react";
import { cx } from "@/lib/cx";

/**
 * A numbered figure: a drawing sheet inside a hairline frame, captioned
 * "Fig. N / what it shows" at the top left and dated at the top right,
 * with its legend at the bottom. Modeled on the front page's Figure 1.
 */
export function Figure({
  n,
  title,
  asOf,
  legend,
  footer,
  children,
  className,
  bodyClassName,
}: {
  n: number;
  title: string;
  asOf: string;
  legend?: ReactNode;
  /** Sits under the sheet, inside the frame, e.g. a row of tabs. */
  footer?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <figure className={cx("flex min-w-0 flex-col border border-line-strong", className)}>
      <div className="sheet relative flex flex-1 flex-col">
        <figcaption className="note flex items-baseline justify-between gap-4 px-4 pt-3.5 text-ink-3">
          <span>
            Fig. {n} / {title}
          </span>
          <span className="num shrink-0">As of {asOf}</span>
        </figcaption>
        <div className={cx("flex-1 px-4 pt-8 pb-6 sm:px-6", bodyClassName)}>{children}</div>
        {legend ? <div className="px-4 pb-3.5">{legend}</div> : null}
      </div>
      {footer}
    </figure>
  );
}

export type MarkKind =
  "hd" | "md" | "hd-planned" | "md-planned" | "ink" | "ink-planned" | "gray" | "faint" | "dust";

const SWATCH: Record<MarkKind, string> = {
  hd: "bg-hd",
  md: "bg-md",
  "hd-planned": "border-[1.5px] border-hd",
  "md-planned": "border-[1.5px] border-md",
  ink: "bg-ink",
  "ink-planned": "border-[1.5px] border-ink",
  gray: "bg-ink-3",
  faint: "bg-line-strong",
  dust: "bg-dust",
};

/** A square key for a legend or a tooltip line. */
export function Swatch({ kind, className }: { kind: MarkKind; className?: string }) {
  return <span aria-hidden className={cx("inline-block size-2.5 shrink-0", SWATCH[kind], className)} />;
}

/** A figure's legend: square keys and short names, set in the annotation face. */
export function Legend({
  items,
  className,
}: {
  items: { kind: MarkKind; label: string }[];
  className?: string;
}) {
  return (
    <ul className={cx("note flex flex-wrap gap-x-5 gap-y-1.5 text-ink-2", className)}>
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-2">
          <Swatch kind={item.kind} /> {item.label}
        </li>
      ))}
    </ul>
  );
}

/** An 18px ink square with a numeral, tying a row in a list to a mark on a figure. */
export function Badge({ n, className }: { n: number; className?: string }) {
  return (
    <span
      aria-hidden
      className={cx(
        "note grid size-[1.125rem] shrink-0 place-items-center bg-ink font-medium text-paper",
        className,
      )}
    >
      {n}
    </span>
  );
}

/**
 * A dimension line: a hairline with end ticks and its measurement.
 * Place it with `style` (left and width in percent of the figure).
 */
export function Dimension({
  label,
  side = "below",
  className,
  style,
}: {
  label: ReactNode;
  side?: "above" | "below";
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <div aria-hidden className={cx("note text-ink-2", className)} style={style}>
      {side === "above" ? <div className="mb-1.5 text-center whitespace-nowrap">{label}</div> : null}
      <div className="flex items-center">
        <span className="h-2 w-px bg-ink-3" />
        <span className="h-px flex-1 bg-ink-3" />
        <span className="h-2 w-px bg-ink-3" />
      </div>
      {side === "below" ? <div className="mt-1.5 text-center whitespace-nowrap">{label}</div> : null}
    </div>
  );
}
