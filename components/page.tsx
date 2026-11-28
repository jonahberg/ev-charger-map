import type { ReactNode } from "react";
import { cx } from "@/lib/cx";

/** The page-width container every content page sits in. */
export function Page({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx("mx-auto w-full max-w-[84rem] px-5 sm:px-8", className)}>{children}</div>;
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
      <h1 className="max-w-[24ch] text-4xl leading-[1.08] font-extrabold tracking-tight text-balance sm:text-5xl">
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
      <h2 className="text-2xl font-bold tracking-tight">{title}</h2>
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
        "max-w-[68ch] text-[1.0625rem] leading-relaxed [&_a]:text-sign [&_a]:underline [&_a:hover]:text-sign-hover [&_h3]:mt-8 [&_h3]:text-lg [&_h3]:font-bold [&_li]:mt-1.5 [&_ol]:mt-4 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:mt-4 [&_ul]:mt-4 [&_ul]:list-disc [&_ul]:pl-5",
        className,
      )}
    >
      {children}
    </div>
  );
}
