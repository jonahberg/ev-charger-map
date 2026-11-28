import type { ReactNode } from "react";
import { cx } from "@/lib/cx";

/** The page-width container every content page sits in. */
export function Page({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx("mx-auto w-full max-w-[90rem] px-5 sm:px-10", className)}>{children}</div>;
}

/** A page's title and one-paragraph introduction. */
export function PageHeader({
  title,
  lede,
  children,
}: {
  title: string;
  lede?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="pt-10 pb-8 sm:pt-14">
      <h1 className="max-w-[22ch] text-5xl leading-[1.02] font-medium tracking-[-0.04em] text-balance sm:text-7xl">
        {title}
      </h1>
      {lede ? <p className="mt-4 max-w-[64ch] text-lg text-ink-2">{lede}</p> : null}
      {children}
    </header>
  );
}

/** A titled block within a page. Give it an id so it can be linked to. */
export function Section({
  title,
  lede,
  id,
  children,
  className,
}: {
  title: string;
  lede?: ReactNode;
  id?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section id={id} className={cx("mt-16 scroll-mt-20", className)}>
      <h2 className="text-3xl font-medium tracking-[-0.03em] sm:text-4xl">{title}</h2>
      {lede ? <p className="mt-2 max-w-[70ch] text-ink-2">{lede}</p> : null}
      <div className="mt-6">{children}</div>
    </section>
  );
}

/** Long-form text: readable measure, spaced paragraphs, styled links and lists. */
export function Prose({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cx(
        "max-w-[68ch] text-[1.0625rem] leading-relaxed [&_a]:underline [&_a]:decoration-ink-3 [&_a:hover]:decoration-ink [&_h3]:mt-8 [&_h3]:text-lg [&_h3]:font-medium [&_li]:mt-1.5 [&_ol]:mt-4 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:mt-4 [&_ul]:mt-4 [&_ul]:list-disc [&_ul]:pl-5",
        className,
      )}
    >
      {children}
    </div>
  );
}
