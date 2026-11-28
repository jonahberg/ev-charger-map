"use client";

import "./globals.css";
import { Geist } from "next/font/google";
import { SITE } from "@/lib/site";

const geistSans = Geist({ subsets: ["latin"], variable: "--font-geist-sans", display: "swap" });

/**
 * Shown when the root layout itself fails, so it brings its own document and
 * styles. It has no header and no theme script, so it shows the default,
 * dark, sheet.
 */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body className={`${geistSans.variable} min-h-dvh bg-paper font-sans text-ink antialiased`}>
        <title>{`${SITE.name} could not load`}</title>
        <main className="mx-auto w-full max-w-[90rem] px-5 pt-14 sm:px-10">
          <h1 className="max-w-[22ch] text-5xl leading-[1.02] font-medium tracking-[-0.04em] sm:text-7xl">
            {SITE.name} could not load
          </h1>
          <p className="mt-4 max-w-[64ch] text-lg text-ink-2">
            Something went wrong before the page could be built. Trying again usually works.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => retry()}
              className="inline-flex h-11 items-center bg-sign px-5 font-medium text-on-sign hover:bg-sign-hover"
            >
              Try again
            </button>
            <a
              href={SITE.issues}
              className="inline-flex h-11 items-center border border-line-strong px-5 font-medium text-ink hover:bg-panel"
            >
              Report a problem
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
