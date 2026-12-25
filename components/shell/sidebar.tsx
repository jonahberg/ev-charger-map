import Link from "next/link";
import { CommandMenu } from "@/components/command-menu";
import { NavLink } from "@/components/shell/nav-link";
import { NAV, SITE } from "@/lib/site";

/** The two lane markings meet in a charging bolt. */
export function Masthead() {
  return (
    <header className="border-b border-line-strong bg-panel print:hidden">
      <div className="mx-auto grid max-w-[98rem] grid-cols-[1fr_auto] items-center gap-x-5 px-4 sm:px-8 md:grid-cols-[auto_1fr_auto] md:gap-x-10 lg:gap-x-16">
        <Link
          href="/"
          className="flex h-14 w-fit items-center gap-2 text-[1.32rem] font-semibold tracking-[-0.05em] sm:h-17 sm:text-2xl"
        >
          <svg aria-hidden viewBox="0 0 32 32" className="size-8 text-hd" fill="currentColor">
            <path d="M9 3h20l-3 6H13l-7 14H0zM12 13h9l-2 4h12l-3 6H16l-3 6H5z" />
          </svg>
          {SITE.name}
        </Link>
        <nav
          aria-label="Main"
          className="flex gap-x-6 max-md:col-span-2 max-md:row-start-2 max-md:justify-between sm:gap-x-8"
        >
          {NAV.map((item) => (
            <NavLink key={item.href} href={item.href}>
              {item.label}
            </NavLink>
          ))}
          <NavLink href="/method">Method</NavLink>
        </nav>
        <div className="justify-self-end lg:w-72">
          <CommandMenu />
        </div>
      </div>
    </header>
  );
}
