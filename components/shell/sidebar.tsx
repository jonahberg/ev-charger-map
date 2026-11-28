import Link from "next/link";
import { Suspense } from "react";
import { CommandMenu } from "@/components/command-menu";
import { NavLink } from "@/components/shell/nav-link";
import { getSummary } from "@/lib/data/queries";
import { formatDate, formatNumber } from "@/lib/format";
import { NAV, SITE } from "@/lib/site";

const ICONS: Record<string, string> = {
  "/": "M2.5 7 8 2.5 13.5 7v6.5h-11z",
  "/map": "M1.5 4 6 2.5l4 1.5 4.5-1.5V12L10 13.5 6 12l-4.5 1.5zM6 2.5V12M10 4v9.5",
  "/report": "M3 13.500V8M6.500 13.500V4.500M10 13.500v-7M13.500 13.500V2.500",
  "/states": "M2.5 2.5H7V7H2.5zM9 2.5h4.500V7H9zM2.5 9H7v4.500H2.500zM9 9h4.500v4.500H9z",
  "/corridors": "M5.5 14 7 2M10.500 14 9 2M8 3.500V5M8 7v2M8 11v2",
  "/methodology": "M4 2.500h6l2.500 2.500v8.500H4zM6.500 8H10M6.500 10.500H10",
  "/data": "M8 2.500v8M4.800 7.500 8 10.500l3.200-3M2.500 13.500h11",
};

async function DataStatus() {
  const summary = await getSummary();
  const total = summary.open.total + summary.planned.total + summary.unavailable.total;
  return (
    <div className="border border-line-strong p-3.5">
      <p className="flex items-center gap-2 text-sm font-medium">
        <span aria-hidden className="size-1.5 rounded-full bg-ok shadow-[0_0_8px_var(--ok)]" />
        Up to date
      </p>
      <p className="note mt-1.5">
        Federal records read {formatDate(summary.date, "long")}. {formatNumber(total)} public sites on file.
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
              className="size-4 shrink-0"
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
          <DataStatus />
        </Suspense>
      </div>
    </aside>
  );
}
