"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { cx } from "@/lib/cx";

/** One entry in the main navigation. Marks itself as the current page. */
export function NavLink({ href, children }: { href: string; children: ReactNode }) {
  const pathname = usePathname();
  const current = href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
  return (
    <Link
      href={href}
      aria-current={current ? "page" : undefined}
      className={cx(
        "flex min-h-10 shrink-0 items-center gap-2.5 border px-3 text-[0.9375rem] transition-colors",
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
