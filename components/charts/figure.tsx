import type { ReactNode } from "react";
import { CardTitle } from "@/components/page";
import { Lamp, type LampKind } from "@/components/ui/lamps";
import { cx } from "@/lib/cx";

/**
 * A figure in a card: a title that states what it shows, one sentence on how
 * to read it, the drawing, and a footer with its legend and unit.
 */
export function Figure({
  title,
  description,
  actions,
  legend,
  note,
  children,
  className,
  bodyClassName,
  id,
}: {
  title: ReactNode;
  description?: ReactNode;
  /** Controls beside the title, such as a switch between chart and table. */
  actions?: ReactNode;
  legend?: ReactNode;
  /** The unit and any rounding, under the drawing: "One lamp is one site." */
  note?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
  id?: string;
}) {
  return (
    <figure
      id={id}
      className={cx("flex min-w-0 scroll-mt-6 flex-col border border-line-strong bg-panel", className)}
    >
      <CardTitle title={title} description={description} actions={actions} className="p-5 pb-0" />
      <div className={cx("flex-1 p-5", bodyClassName)}>{children}</div>
      {legend || note ? (
        <figcaption className="mt-auto flex flex-wrap items-center justify-between gap-x-8 gap-y-2 border-t border-line-strong px-5 py-3.5">
          {legend}
          {note ? <p className="note">{note}</p> : null}
        </figcaption>
      ) : null}
    </figure>
  );
}

export type MarkKind = LampKind;

/** A lamp for a legend or a tooltip line. */
export function Swatch({ kind, className }: { kind: MarkKind; className?: string }) {
  return <Lamp kind={kind} className={className} />;
}

/** A figure's legend: lamps and short names, in the quiet label style. */
export function Legend({
  items,
  className,
}: {
  items: { kind: MarkKind; label: string }[];
  className?: string;
}) {
  return (
    <ul className={cx("note flex flex-wrap gap-x-5 gap-y-1.5", className)}>
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-2">
          <Swatch kind={item.kind} /> {item.label}
        </li>
      ))}
    </ul>
  );
}

/** A small ink square with a numeral, tying a row in a list to a mark on a map. */
export function Badge({ n, className }: { n: number; className?: string }) {
  return (
    <span
      aria-hidden
      className={cx(
        "grid size-[1.125rem] shrink-0 place-items-center bg-ink text-xs font-semibold text-paper",
        className,
      )}
    >
      {n}
    </span>
  );
}
