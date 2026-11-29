import Link from "next/link";
import type { ReactNode } from "react";
import { termHref, type Term } from "./hub-words";

const LINK = "underline decoration-line-strong underline-offset-[0.2em] hover:decoration-ink";

/**
 * A word the method page defines, linked to its line there the first time a
 * page uses it. `linked` holds the terms already linked on the page; this
 * adds its own when it links. A function, not a component, so the set is
 * updated in the order the page is written, while the parent builds it.
 */
export function termWord(term: Term | null, linked: Set<Term>, children: ReactNode, key?: string): ReactNode {
  if (!term || linked.has(term)) return children;
  linked.add(term);
  return (
    <Link key={key} href={termHref(term)} className={LINK}>
      {children}
    </Link>
  );
}
