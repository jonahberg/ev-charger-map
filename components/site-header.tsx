import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { NAV, SITE } from "@/lib/site";

export function SiteHeader() {
  return (
    <header className="mx-auto w-full max-w-[90rem] px-5 sm:px-10">
      <div className="flex h-[4.25rem] items-center gap-8 border-b border-line-strong">
        <Link href="/" className="flex items-center gap-2.5 text-[1.0625rem] font-medium tracking-tight">
          <span aria-hidden className="grid size-5 place-items-center border border-ink">
            <span className="block size-2 bg-hd" />
          </span>
          {SITE.name}
        </Link>
        <nav aria-label="Main" className="flex items-center gap-6 text-sm text-ink-2">
          {NAV.map((item) => (
            <Link key={item.href} href={item.href} className="py-1 transition-colors hover:text-ink">
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <Link href="/map" className={buttonClass("solid", "sm")}>
            Open the map
          </Link>
          <a
            href={SITE.repo}
            aria-label="Source code on GitHub"
            className="grid size-8 place-items-center border border-line-strong text-ink transition-colors hover:bg-panel"
          >
            <svg aria-hidden viewBox="0 0 16 16" className="size-4" fill="currentColor">
              <path d="M8 .2a8 8 0 0 0-2.53 15.59c.4.07.55-.17.55-.38v-1.33c-2.23.48-2.7-1.07-2.7-1.07-.36-.93-.89-1.17-.89-1.17-.73-.5.05-.49.05-.49.8.06 1.23.83 1.23.83.72 1.22 1.88.87 2.33.67.07-.52.28-.87.5-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.6 7.6 0 0 1 4 0c1.53-1.03 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.28.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48v2.2c0 .21.15.46.55.38A8 8 0 0 0 8 .2Z" />
            </svg>
          </a>
        </div>
      </div>
    </header>
  );
}
