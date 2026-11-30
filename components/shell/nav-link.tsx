"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { cx } from "@/lib/cx";
import { navCurrent } from "@/lib/site";
import { usePageMissing } from "./page-missing";

/**
 * One entry in the main navigation. Marks itself as the current page. On a
 * phone the three entries fit one row; on a screen too narrow even for that,
 * the row scrolls, and the current entry scrolls itself into view.
 */
export function NavLink({ href, children }: { href: string; children: ReactNode }) {
  const pathname = usePathname();
  // A page that is not there belongs to no section, even under /hubs or /routes.
  const state = usePageMissing() ? undefined : navCurrent(href, pathname);
  const current = state !== undefined;
  const ref = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    const link = ref.current;
    const row = link?.parentElement;
    if (!current || !link || !row || row.scrollWidth <= row.clientWidth) return;
    const left = link.getBoundingClientRect().left - row.getBoundingClientRect().left + row.scrollLeft;
    const right = left + link.offsetWidth;
    if (left < row.scrollLeft || right > row.scrollLeft + row.clientWidth) {
      row.scrollLeft = Math.max(0, right - row.clientWidth + 12);
    }
  }, [current]);

  return (
    <Link
      ref={ref}
      href={href}
      aria-current={state}
      className={cx(
        "flex min-h-10 shrink-0 items-center gap-2.5 border px-3 text-[0.9375rem] transition-colors max-sm:px-2.5 max-sm:text-sm",
        current
          ? "border-line-strong bg-paper font-medium text-ink"
          : "border-transparent text-ink-2 hover:bg-paper hover:text-ink",
      )}
    >
      {children}
      {current ? (
        <span
          aria-hidden
          className="ml-auto hidden size-1.5 rounded-full bg-hd shadow-[0_0_8px_var(--hd)] lg:block"
        />
      ) : null}
    </Link>
  );
}
