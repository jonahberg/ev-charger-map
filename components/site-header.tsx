import Link from "next/link";
import { NAV, SITE } from "@/lib/site";

export function SiteHeader() {
  return (
    <header className="border-b border-line">
      <div className="mx-auto flex h-14 w-full max-w-[84rem] items-center gap-8 px-5 sm:px-8">
        <Link href="/" className="flex items-center gap-2 text-[1.0625rem] font-extrabold tracking-tight">
          <span aria-hidden className="grid size-6 place-items-center rounded-[5px] bg-sign">
            <span className="block size-2 rounded-full bg-[#ffc233]" />
          </span>
          {SITE.name}
        </Link>
        <nav aria-label="Main" className="flex items-center gap-6 text-sm font-medium text-ink-2">
          {NAV.map((item) => (
            <Link key={item.href} href={item.href} className="py-1 hover:text-ink">
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
