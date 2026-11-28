"use client";

import "./globals.css";
import { SITE } from "@/lib/site";

/**
 * Shown when the root layout itself fails, so it brings its own document and
 * styles. It has no header or theme script; the tokens follow the system
 * setting.
 */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body className="min-h-dvh bg-paper font-sans text-ink antialiased">
        <title>{`${SITE.name} could not load`}</title>
        <main className="mx-auto w-full max-w-[84rem] px-5 pt-14 sm:px-8">
          <h1 className="max-w-[24ch] text-4xl leading-[1.08] font-extrabold tracking-tight sm:text-5xl">
            {SITE.name} could not load
          </h1>
          <p className="mt-4 max-w-[64ch] text-lg text-ink-2">
            Something went wrong before the page could be built. Trying again usually works.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => retry()}
              className="inline-flex h-10 items-center bg-sign px-4 font-semibold text-on-sign hover:bg-sign-hover"
            >
              Try again
            </button>
            <a
              href={SITE.issues}
              className="inline-flex h-10 items-center border border-line-strong px-4 font-semibold text-ink hover:bg-panel"
            >
              Report a problem
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
