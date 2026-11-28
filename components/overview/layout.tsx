import Link from "next/link";
import type { ReactNode } from "react";
import { cx } from "@/lib/cx";

/** One section of the front page, on the page's shared width. */
export function Block({ id, children, className }: { id: string; children: ReactNode; className?: string }) {
  return (
    <section
      id={id}
      className={cx("mx-auto mt-24 w-full max-w-[90rem] scroll-mt-6 px-5 sm:mt-32 sm:px-10", className)}
    >
      {children}
    </section>
  );
}

/** Drops the base margin-top when the caller sets its own. */
function margin(base: string, className?: string): string {
  return /(^|\s)mt-/.test(className ?? "") ? base.replace(/(^|\s)mt-\S+/, "") : base;
}

/**
 * A section heading that states the section's finding. `panel` sets it a
 * step smaller, for headings inside a narrow text panel.
 */
export function Heading({
  children,
  className,
  size = "section",
}: {
  children: ReactNode;
  className?: string;
  size?: "section" | "panel";
}) {
  return (
    <h2
      className={cx(
        "max-w-[26ch] leading-[1.05] font-medium tracking-[-0.04em] text-balance",
        size === "section" ? "text-4xl sm:text-5xl" : "text-[2rem] sm:text-[2.5rem]",
        className,
      )}
    >
      {children}
    </h2>
  );
}

export function Lead({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={cx(margin("mt-6 max-w-[60ch] text-xl leading-snug", className), className)}>{children}</p>
  );
}

export function Body({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p
      className={cx(
        margin("mt-4 max-w-[62ch] text-[1.0625rem] leading-relaxed text-ink-2", className),
        className,
      )}
    >
      {children}
    </p>
  );
}

/** A text panel inside a frame, the counterpart of a figure. */
export function Panel({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cx("flex flex-col border border-line-strong bg-panel p-6 sm:p-10", className)}>
      {children}
    </div>
  );
}

/** A frame around a table. */
export function TableFrame({
  title,
  children,
  className,
}: {
  title?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cx("border border-line-strong", className)}>
      {title ? <p className="note px-4 pt-3.5 text-ink-3 sm:px-6">{title}</p> : null}
      <div className="px-4 pt-2 pb-4 sm:px-6">{children}</div>
    </div>
  );
}

/** A quiet text link in running copy. */
export function TextLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="text-ink underline decoration-ink-3 underline-offset-4 hover:decoration-ink">
      {children}
    </Link>
  );
}
