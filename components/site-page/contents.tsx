import type { ReactNode } from "react";

/** A framed in-page contents list. Each item links to a section's id. */
export function Contents({
  items,
  label = "On this page",
}: {
  items: { id: string; title: string }[];
  label?: string;
}) {
  return (
    <nav aria-label={label} className="border border-line-strong">
      <h2 className="note border-b border-line-strong px-4 py-3 text-ink-3">{label}</h2>
      <ol className="py-1.5">
        {items.map((item) => (
          <li key={item.id}>
            <a
              href={`#${item.id}`}
              className="block px-4 py-1.5 text-[0.9375rem] text-ink-2 transition-colors hover:bg-panel hover:text-ink"
            >
              {item.title}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** A quotation from a federal definition, set apart in a hairline frame with its source. */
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
    <figure className="mt-6 max-w-[68ch] border border-line-strong bg-panel">
      <div className="note border-b border-line px-5 py-3 text-ink-3">{label}</div>
      <blockquote cite={source.href} className="px-5 py-4 text-xl leading-snug [&_p+p]:mt-3">
        {children}
      </blockquote>
      <figcaption className="border-t border-line px-5 py-3 text-sm text-ink-2">
        Source:{" "}
        <a href={source.href} className="underline decoration-ink-3 hover:decoration-ink">
          {source.title}
        </a>
      </figcaption>
    </figure>
  );
}
