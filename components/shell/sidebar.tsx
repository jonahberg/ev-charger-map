import Link from "next/link";
import { Suspense } from "react";
import { CommandMenu } from "@/components/command-menu";
import { NavLink } from "@/components/shell/nav-link";
import { formatDate } from "@/lib/format";
import { getCheckedDate } from "@/lib/hubs/queries";
import { NAV, SITE } from "@/lib/site";

const ICONS: Record<string, string> = {
  "/": "M8 14s4.5-4.300 4.500-8A4.500 4.500 0 0 0 3.500 6c0 3.700 4.500 8 4.500 8zM8 7.500a1.500 1.500 0 1 0 0-3 1.500 1.500 0 0 0 0 3z",
  "/routes": "M5.5 14 7 2M10.500 14 9 2M8 3.500V5M8 7v2M8 11v2",
  "/federal-records": "M4 2.500h6l2.500 2.500v8.500H4zM6.200 9.200 7.600 10.600 10.200 7.800",
  "/download": "M8 2.500v8M4.800 7.500 8 10.500l3.200-3M2.500 13.500h11",
};

async function ListStatus() {
  const checked = await getCheckedDate();
  return (
    <div className="border border-line-strong p-3.5">
      <p className="flex items-center gap-2 text-sm font-medium">
        <span aria-hidden className="size-1.5 rounded-full bg-ok shadow-[0_0_8px_var(--ok)]" />
        Checked {formatDate(checked, "long")}
      </p>
    </div>
  );
}

/** The left-hand navigation. On narrow screens it becomes a bar across the top. */
export function Sidebar() {
  return (
    <aside className="z-20 border-b border-line-strong bg-panel lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:border-r lg:border-b-0">
      {/* One search trigger: beside the wordmark on narrow screens, under it in the sidebar. */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-5 px-5 pt-4 lg:px-4 lg:pt-6">
        <Link href="/" className="readout text-[1.375rem] tracking-[0.04em] text-hd lg:px-2">
          {SITE.name.toUpperCase()}
        </Link>
        <div className="lg:w-full">
          <CommandMenu />
        </div>
      </div>
      <nav
        aria-label="Main"
        className="flex gap-1 overflow-x-auto px-3 py-3 lg:mt-4 lg:flex-col lg:overflow-visible lg:px-4 lg:py-0"
      >
        {NAV.map((item) => (
          <NavLink key={item.href} href={item.href}>
            <svg
              aria-hidden
              viewBox="0 0 16 16"
              className="size-4 shrink-0 max-sm:hidden"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d={ICONS[item.href] ?? ICONS["/"]} />
            </svg>
            {item.label}
          </NavLink>
        ))}
      </nav>
      <div className="mt-auto hidden p-4 lg:block">
        <Suspense fallback={null}>
          <ListStatus />
        </Suspense>
      </div>
    </aside>
  );
}
