import type { ReactNode } from "react";
import { cx } from "@/lib/cx";

/**
 * The page-width column every content page sits in: the front page's width,
 * padding and spacing, so the cards on every page line up the same way.
 */
export function Page({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cx("flex w-full max-w-[86rem] flex-col gap-5 px-5 pt-7 pb-4 sm:px-8 sm:pt-9", className)}>
      {children}
    </div>
  );
}

/**
 * A page's title and the one or two sentences that state what it found.
 * `trail` sits above the title (a way back up, such as "States"); `actions`
 * sit to the right on wide screens and under the text on narrow ones.
 */
export function PageHeader({
  title,
  lede,
  trail,
  actions,
  children,
}: {
  title: ReactNode;
  lede?: ReactNode;
  trail?: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
      <div className="min-w-0">
        {trail ? <div className="note mb-3">{trail}</div> : null}
        <h1 className="max-w-[24ch] text-display text-balance">{title}</h1>
        {lede ? <p className="mt-3 max-w-[58ch] text-[1.0625rem] text-ink-2">{lede}</p> : null}
        {children}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2.5">{actions}</div> : null}
    </header>
  );
}

/** A card: square corners, a hairline and the panel color. Padding is the caller's. */
export function Card({
  children,
  className,
  id,
  label,
}: {
  children: ReactNode;
  className?: string;
  id?: string;
  /** Names the card for assistive technology when it has no title of its own. */
  label?: string;
}) {
  return (
    <section
      id={id}
      aria-label={label}
      className={cx("min-w-0 scroll-mt-6 border border-line-strong bg-panel", className)}
    >
      {children}
    </section>
  );
}

/** A card's title and its one-sentence description, with optional controls to the right. */
export function CardTitle({
  title,
  description,
  actions,
  as: Heading = "h2",
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  as?: "h2" | "h3";
  className?: string;
}) {
  return (
    <div className={cx("flex flex-wrap items-start justify-between gap-x-6 gap-y-3", className)}>
      <div className="min-w-0 max-w-[60ch]">
        <Heading className="text-lg font-semibold tracking-[-0.01em] text-balance">{title}</Heading>
        {description ? <p className="mt-1 text-ink-2">{description}</p> : null}
      </div>
      {actions}
    </div>
  );
}

/**
 * A headline number in the dot-matrix face, with what it counts above and a
 * short caption under it. A value with no digits, such as "None", is set in
 * plain type, since the dot-matrix face is for figures only.
 */
export function Stat({
  label,
  value,
  unit,
  caption,
  tone,
  compact = false,
  className,
}: {
  label: string;
  value: string;
  /** A smaller figure on wide screens, for a row of five. */
  compact?: boolean;
  /** A unit set beside the figure in plain type, such as "mi". */
  unit?: string;
  caption?: ReactNode;
  tone?: "hd" | "md";
  className?: string;
}) {
  return (
    <Card className={cx("p-5", className)}>
      <h2 className="text-sm font-medium text-ink-2">{label}</h2>
      <p className="mt-3 flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <span
          className={cx(
            /\d/.test(value)
              ? compact
                ? "readout text-[3rem] xl:text-[2.75rem]"
                : "readout text-[3rem] sm:text-[3.5rem]"
              : "text-[2rem] leading-[1.15] font-semibold tracking-[-0.02em]",
            tone === "hd" && "text-hd [text-shadow:0_0_22px_color-mix(in_oklab,var(--hd)_45%,transparent)]",
            tone === "md" && "text-md",
          )}
        >
          {value}
        </span>
        {unit ? <span className="text-lg font-medium text-ink-2">{unit}</span> : null}
      </p>
      {caption ? <p className="mt-2 text-ink-2">{caption}</p> : null}
    </Card>
  );
}

/**
 * A titled part of a reading page, with an anchor link beside its heading so
 * a reader can link straight to it.
 */
export function Section({
  title,
  lede,
  id,
  children,
  className,
}: {
  title: string;
  lede?: ReactNode;
  id: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section id={id} className={cx("scroll-mt-6 border-t border-line-strong pt-8", className)}>
      <h2 className="group flex items-baseline gap-2.5 text-[1.375rem] leading-tight font-semibold tracking-[-0.015em]">
        {title}
        <a
          href={`#${id}`}
          aria-label={`Link to ${title}`}
          className="text-base font-normal text-ink-3 opacity-0 transition-opacity group-hover:opacity-100 hover:text-ink focus-visible:opacity-100"
        >
          #
        </a>
      </h2>
      {lede ? <p className="mt-2 max-w-[31rem] text-ink-2">{lede}</p> : null}
      <div className="mt-5">{children}</div>
    </section>
  );
}

/**
 * Long-form text: a measure of about 70 characters, open leading, styled links
 * and lists. `body` sets it at the 15px body size, for text inside a card.
 */
export function Prose({
  children,
  className,
  size = "reading",
}: {
  children: ReactNode;
  className?: string;
  size?: "reading" | "body";
}) {
  return (
    <div
      className={cx(
        size === "reading" ? "max-w-[35rem] text-[1.0625rem]" : "max-w-[31rem]",
        "leading-[1.7] [&_a]:underline [&_a]:decoration-ink-3 [&_a:hover]:decoration-ink [&_h3]:mt-8 [&_h3]:scroll-mt-6 [&_h3]:text-[1.0625rem] [&_h3]:font-semibold [&_li]:mt-2 [&_ol]:mt-4 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:mt-4 [&_ul]:mt-4 [&_ul]:list-disc [&_ul]:pl-5 [&>:first-child]:mt-0",
        className,
      )}
    >
      {children}
    </div>
  );
}
