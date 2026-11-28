import type { ReactNode } from "react";

/** An in-page contents list for a reading page. Each item links to a section's id. */
export function Contents({
  items,
  label = "On this page",
  footer,
}: {
  items: { id: string; title: string }[];
  label?: string;
  footer?: ReactNode;
}) {
  return (
    <nav aria-label={label}>
      <h2 className="note">{label}</h2>
      <ol className="mt-3 border-l border-line-strong">
        {items.map((item) => (
          <li key={item.id}>
            <a
              href={`#${item.id}`}
              className="-ml-px block border-l border-transparent py-1.5 pl-4 text-ink-2 transition-colors hover:border-ink hover:text-ink"
            >
              {item.title}
            </a>
          </li>
        ))}
      </ol>
      {footer ? <p className="note mt-4">{footer}</p> : null}
    </nav>
  );
}

/** A quotation from a federal definition, set apart quietly with its source. */
export function Definition({
  label,
  source,
  children,
}: {
  label: string;
  source: { href: string; title: string };
  children: ReactNode;
}) {
  return (
    <figure className="my-6 max-w-[35rem] border-l-2 border-line-strong pl-5">
      <p className="note">{label}</p>
      <blockquote cite={source.href} className="mt-2 text-lg leading-snug [&_p+p]:mt-2">
        {children}
      </blockquote>
      <figcaption className="note mt-3">
        Source:{" "}
        <a href={source.href} className="underline decoration-ink-3 underline-offset-2 hover:decoration-ink">
          {source.title}
        </a>
      </figcaption>
    </figure>
  );
}

/** A block of text to copy, such as a request or a citation, with its copy button beside it. */
export function CopyBlock({ children, action }: { children: ReactNode; action: ReactNode }) {
  return (
    <div className="flex max-w-[44rem] items-start gap-3 border border-line-strong bg-panel py-3 pr-3 pl-4">
      <div className="min-w-0 flex-1 pt-1">{children}</div>
      {action}
    </div>
  );
}
