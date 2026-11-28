<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# ChargeFleet

A public reference on where medium- and heavy-duty trucks can fast-charge in the United States, built from
the U.S. Department of Energy's Alternative Fuels Data Center (AFDC) station records. Readers are people who
work in clean transportation: utility program staff, fleet consultants, charging companies, reporters. They
know the field, so a wrong or inflated number costs the site its credibility.

## Rules for words and numbers

- Every number on a page is computed from the dataset at render time. Never type a count into copy.
- Say what the federal record says, no more. AFDC's `maximum_vehicle_class` is "the maximum vehicle size
  that can physically access the fueling infrastructure" (LD = Class 1-2, MD = Class 3-6, HD = Class 7-8), and
  AFDC adds that it "does not take into account station capacity or other considerations". So write "federal
  records say a heavy-duty truck can reach it" or "marked for heavy-duty trucks". Never "built for trucks",
  "truck-ready" or "can charge a truck". Three quarters of records leave the field blank; blank means "not
  reported", never "cars only". The tag is also uneven: real truck hubs carry it, and so do a few small
  gas-station chargers. Show each site's power and port count beside its tag so readers can judge.
- Other AFDC facts worth knowing: planned means "permitted or under construction"; open dates are sometimes
  approximate; networked sites refresh daily, others are checked every year or two; private fleet depots are
  often missing from the data entirely.
- One word per thing: **site** (a location), **port** (one plug a vehicle can use), **fast charging** (DC
  fast), **medium-duty** (Class 3-6), **heavy-duty** (Class 7-8), **open / planned / temporarily unavailable**.
- Plain sentences in sentence case. No dots or arrows as separators, no em dashes, no marketing voice.
  Capitals only in `note` annotations (see Look).
- Credit "Jonah Berg" only. Do not name any employer, client, conference or trade publication.

## Stack

Next.js 16 (App Router, Cache Components), React 19, TypeScript, Tailwind CSS 4, UI SDK, MapLibre GL JS 6.
Hosted on Vercel. npm is the package manager.

- On the author's Mac `node` resolves to a Bun shim. Prefix commands with `PATH=/opt/homebrew/bin:$PATH`.
- Dev server: `portless` in the repo root, then open `http://chargefleet.localhost`.
- Before committing: `npm run typecheck && npm run lint && npm test && npm run build`.

## UI SDK

Every interactive control comes from `@ui-sdk/react` (headless parts from Vercel Labs). It is a beta pinned
to an exact version; APIs differ from Radix and shadcn, so read before writing:

1. `node_modules/@ui-sdk/react/docs/llms.txt`, then the component's page in
   `node_modules/@ui-sdk/react/docs/components/`.
2. The skill at `node_modules/@ui-sdk/core/skills/ui-sdk/SKILL.md` when building a new primitive.

Styled wrappers live in `components/ui/`, one file per component; pages import the wrapper, not the package.
Parts are unstyled and expose state as `data-*` attributes (`data-checked`, `data-open`, `data-side`), which
Tailwind reads as variants. A part's `className` may be a function of state, so merge classes with
`withClass` from `lib/cx.ts`. If a part misbehaves, say so and stop; do not swap in another component library.

Shared pieces: `components/ui/button.tsx` (`Button`, and `buttonClass` for links), `components/page.tsx`
(`Page`, `PageHeader`, `Section`, `Prose`), `lib/format.ts` (numbers, dates, power), `lib/data/labels.ts`
(display names).

## Data

- `lib/data/types.ts` is the site's own station shape; `lib/data/slim.ts` converts raw AFDC records to it.
- `data/seed/stations.json.gz` is a committed snapshot, so builds never wait on a federal server.
- `lib/data/load.ts` returns the whole dataset (about 17,000 sites). It stays on the server.
- `lib/data/queries.ts` holds the cached reads pages use. Each starts with `"use cache"`,
  `cacheLife("hours")` and `cacheTag(DATASET_TAG)`, and returns a small derived value.
- Pure logic goes in `lib/` with a test in `tests/`.

## Look

The site is a lamp board: a black panel of small lamps, lit where the data is, with a plain dashboard
around it. The owner chose this from five mockups and then asked for readability first, so the lamps are
for figures and maps and the words stay plain.

- **Tokens only.** Colors live in `app/globals.css` and are used through Tailwind (`bg-paper`, `bg-panel`,
  `text-ink`, `text-ink-2`, `text-ink-3`, `border-line`, `border-line-strong`, `bg-sign text-on-sign`,
  `text-ok`). Never hard-code a color. The site is dark only for now; print uses a light sheet.
- **Words are plain.** Geist, sentence case, 15px body. Page titles use `text-display`. Card titles are
  `text-lg font-semibold`, with a one-sentence description in `text-ink-2` under them. Small labels, table
  column heads and captions use the `note` utility (13px, quiet). No uppercase labels, no monospace labels.
- **The dot-matrix face is for big figures only.** The `readout` utility (Doto) sets a headline number or
  the wordmark. Never a sentence, a label or a table cell.
- **Lamps carry the data.** Use `LampBar`, `LampTrack` and `LampStack` from `components/home/lamps.tsx`.
  Every lamp chart states its unit beside it ("One lamp is one site"), keeps the real number as text next to
  the lamps, and uses exact counts wherever the unit allows. Planned things are hollow lamps.
- **Two data colors, one job each.** Amber `--hd` for heavy-duty, blue `--md` for medium-duty, on maps and
  in charts alike. Everything else is ink or gray. Green `--ok` only says "open" or "up to date".
- **Cards.** Square corners, a `border-line-strong` hairline, `bg-panel`, 20px padding, 16px gaps. No
  shadows, no gradients. Fill a card with something useful rather than leaving a gap; anchor a closing note
  to the bottom with `mt-auto`.
- **Actions.** `Button` / `buttonClass` from `components/ui/button.tsx`. One solid amber action per screen;
  the rest are outlines.
- **The map.** The static US map is a board of lamps, one per 26-mile cell, generated from the snapshot
  (`lib/geo/lamps.ts`, `lib/data/lamps.ts`) and served as `/layers/lamps-*.svg`, painted through CSS masks.
  The interactive map is MapLibre with the site's own dark style in `public/map-style/`.
- **Shell.** A left sidebar from `lg` up (`components/shell/sidebar.tsx`); below that, a bar across the top.
  Full-height tools such as the finder fill the viewport beside it.
- **Motion** answers a press and nothing else, and `prefers-reduced-motion` turns it off.

The dev server does not always pick up edits to `app/globals.css`: restart it after changing tokens.

UI SDK footgun: a `shortcut="mod+…"` prop and the `*Shortcut` label parts must not render on the server,
which cannot know whether "mod" is Command or Control. Add them once the page is hydrated (see
`components/command-menu.tsx`), or every Mac visitor gets a hydration error in production.

## Outside services

- Basemap: OpenFreeMap vector tiles (no key; attribution "OpenFreeMap © OpenMapTiles Data from
  OpenStreetMap"), with a style JSON this site hosts. Configured in `lib/map/basemap.ts` only.
- Place search uses bundled U.S. Census gazetteer data, not a geocoding service. Do not call Nominatim,
  the OSRM demo server or any other free public API from the browser; their terms forbid it.
- Station data: AFDC API on `developer.nlr.gov` (1,000 requests an hour per key). Only the daily refresh
  calls it, with the key in `AFDC_API_KEY`. Pages never do.
