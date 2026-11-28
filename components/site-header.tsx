"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { CommandMenu } from "@/components/command-menu";
import { ThemeSwitch } from "@/components/theme/theme-switch";
import { buttonClass } from "@/components/ui/button";
import {
  NavMenu,
  NavMenuClose,
  NavMenuContent,
  NavMenuLink,
  NavMenuTitle,
  NavMenuTrigger,
} from "@/components/ui/nav-menu";
import { cx } from "@/lib/cx";
import { NAV, navCurrent, SITE } from "@/lib/site";

/**
 * One row: the mark, the main pages, then search, the theme, the map and
 * the source code. Below the lg breakpoint the pages, the map link, the theme
 * and GitHub move into a menu sheet; search stays in the row.
 */
export function SiteHeader() {
  return (
    <header className="mx-auto w-full max-w-[90rem] px-5 sm:px-10 print:hidden">
      <div className="flex h-[4.25rem] items-center gap-6 border-b border-line-strong xl:gap-8">
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2.5 text-[1.0625rem] font-medium tracking-tight"
        >
          <span aria-hidden className="grid size-5 place-items-center border border-ink">
            <span className="block size-2 bg-hd" />
          </span>
          {SITE.name}
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-6 self-stretch text-sm text-ink-2 lg:flex">
          <Suspense fallback={<NavLinks pathname={null} />}>
            <CurrentNavLinks />
          </Suspense>
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <CommandMenu />
          <ThemeSwitch compact className="max-lg:hidden" />
          <Link href="/map" className={cx(buttonClass("solid", "sm"), "max-lg:hidden")}>
            Open the map
          </Link>
          <a
            href={SITE.repo}
            aria-label="Source code on GitHub"
            className="grid size-8 place-items-center border border-line-strong text-ink transition-colors hover:bg-panel max-lg:hidden"
          >
            <GitHubIcon />
          </a>
          <MobileNav />
        </div>
      </div>
    </header>
  );
}

function CurrentNavLinks() {
  return <NavLinks pathname={usePathname()} />;
}

function NavLinks({ pathname }: { pathname: string | null }) {
  return NAV.map((item) => (
    <Link
      key={item.href}
      href={item.href}
      aria-current={navCurrent(item.href, pathname)}
      className="-mb-px flex h-full items-center border-b border-transparent transition-colors hover:text-ink aria-[current]:text-ink aria-[current]:border-ink"
    >
      {item.label}
    </Link>
  ));
}

function MobileNav() {
  return (
    <NavMenu>
      <NavMenuTrigger className="lg:hidden" aria-label="Menu">
        <svg
          aria-hidden
          viewBox="0 0 16 16"
          className="size-4"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        >
          <path d="M2 4.5h12M2 8h12M2 11.5h12" />
        </svg>
      </NavMenuTrigger>
      <NavMenuContent>
        <div className="flex h-[4.25rem] items-center justify-between border-b border-line-strong pr-3 pl-5">
          <NavMenuTitle>Menu</NavMenuTitle>
          <NavMenuClose aria-label="Close the menu">
            <svg
              aria-hidden
              viewBox="0 0 16 16"
              className="size-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            >
              <path d="M3.5 3.5l9 9M12.5 3.5l-9 9" />
            </svg>
          </NavMenuClose>
        </div>
        <nav aria-label="Main" className="border-b border-line-strong">
          <Suspense fallback={<MenuLinks pathname={null} />}>
            <CurrentMenuLinks />
          </Suspense>
        </nav>
        <div className="flex flex-col gap-6 p-5">
          <NavMenuLink
            render={<Link href="/map" />}
            className="h-14 justify-between border-l-0 bg-sign px-5 text-xl text-on-sign hover:bg-sign-hover hover:text-on-sign"
          >
            Open the map
          </NavMenuLink>
          <div>
            <p className="note text-ink-3">Theme</p>
            <ThemeSwitch className="mt-2 w-full [&>[data-slot=segmented-control-item]]:flex-1" />
          </div>
          <a href={SITE.repo} className="flex items-center gap-3 text-[0.9375rem] text-ink-2 hover:text-ink">
            <GitHubIcon />
            Source code on GitHub
          </a>
        </div>
      </NavMenuContent>
    </NavMenu>
  );
}

function CurrentMenuLinks() {
  return <MenuLinks pathname={usePathname()} />;
}

function MenuLinks({ pathname }: { pathname: string | null }) {
  return (
    <ul>
      {NAV.map((item, index) => (
        <li key={item.href} className={cx(index > 0 && "border-t border-line")}>
          <NavMenuLink render={<Link href={item.href} />} aria-current={navCurrent(item.href, pathname)}>
            {item.label}
          </NavMenuLink>
        </li>
      ))}
    </ul>
  );
}

function GitHubIcon() {
  return (
    <svg aria-hidden viewBox="0 0 16 16" className="size-4" fill="currentColor">
      <path d="M8 .2a8 8 0 0 0-2.53 15.59c.4.07.55-.17.55-.38v-1.33c-2.23.48-2.7-1.07-2.7-1.07-.36-.93-.89-1.17-.89-1.17-.73-.5.05-.49.05-.49.8.06 1.23.83 1.23.83.72 1.22 1.88.87 2.33.67.07-.52.28-.87.5-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.6 7.6 0 0 1 4 0c1.53-1.03 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.28.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48v2.2c0 .21.15.46.55.38A8 8 0 0 0 8 .2Z" />
    </svg>
  );
}
