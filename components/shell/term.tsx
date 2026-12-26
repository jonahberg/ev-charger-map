import Link from "next/link";
import type { ReactNode } from "react";

/** The words /method explains, each with the anchor of its line there. */
const TERMS: { pattern: RegExp; id: string }[] = [
  { pattern: /\bCCS\b/, id: "ccs" },
  { pattern: /\bMCS\b/, id: "mcs" },
  { pattern: /\bMegachargers?\b/i, id: "megacharger" },
  { pattern: /\bmegawatt\b/i, id: "megawatt" },
  { pattern: /\bpull-through\b/i, id: "pull-through" },
  { pattern: /\breported\b/i, id: "reported" },
];

/** How a word linked to its line on /method looks, everywhere. */
export const TERM_LINK =
  "underline decoration-dotted decoration-ink-3 underline-offset-[3px] hover:decoration-ink";

/** A word a general reader may not know, linked to its line on /method. */
export function Term({ id, children }: { id: string; children: ReactNode }) {
  return (
    <Link href={`/method#${id}`} className={TERM_LINK}>
      {children}
    </Link>
  );
}

/** The terms /method explains that appear in a text, by their anchors. */
export function termsIn(text: string): Set<string> {
  return new Set(TERMS.filter((term) => term.pattern.test(text)).map((term) => term.id));
}

/**
 * The text with each term /method explains linked to its line there, the
 * first time it appears: `seen` carries the terms already linked on the page,
 * so pass one set through a page's texts in reading order.
 */
export function withTerms(text: string, seen: Set<string>): ReactNode {
  const parts: ReactNode[] = [];
  let rest = text;
  for (;;) {
    let first: { index: number; length: number; id: string } | null = null;
    for (const term of TERMS) {
      if (seen.has(term.id)) continue;
      const match = term.pattern.exec(rest);
      if (match && (!first || match.index < first.index)) {
        first = { index: match.index, length: match[0].length, id: term.id };
      }
    }
    if (!first) break;
    seen.add(first.id);
    parts.push(rest.slice(0, first.index));
    parts.push(
      <Term key={`${first.id}-${parts.length}`} id={first.id}>
        {rest.slice(first.index, first.index + first.length)}
      </Term>,
    );
    rest = rest.slice(first.index + first.length);
  }
  if (!parts.length) return text;
  parts.push(rest);
  return parts;
}
