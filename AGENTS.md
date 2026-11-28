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

The site is drawn like an engineering sheet, in the manner of ui-sdk.dev: a near-black canvas by default
(light is the same drawing on white), hairline frames, square corners, very large type, and figures that
carry their own annotations. The owner's bar is "the best-looking thing in the field"; plain is a failure.

- **Tokens only.** Colors live in `app/globals.css` and are used through Tailwind (`bg-paper`, `bg-panel`,
  `text-ink`, `text-ink-2`, `text-ink-3`, `border-line`, `border-line-strong`, `bg-sign text-on-sign`). Never
  hard-code a color. Dark is the default; light applies under `:root[data-color-scheme="light"]`. Check both
  (`document.documentElement.dataset.colorScheme = "light"` in the console).
- **Square and hairline.** No border radius anywhere. Frames are `border border-line-strong`. No drop
  shadows, no gradients, no cards floating on a background. Panels are `bg-panel` inside a frame.
- **Type.** Geist. The page headline uses `text-display` (weight 500, tight tracking). Section headings:
  `text-4xl sm:text-5xl font-medium tracking-[-0.04em]`. Lead paragraphs `text-xl leading-snug`. Nothing heavier
  than `font-medium`. Figures in tables take the `num` utility.
- **Annotations.** The `note` utility (Geist Mono, 11px, uppercase, tracked) is for lettering on figures,
  table column heads and short captions such as "Fig. 2 / Sites by state". It is the one place capitals are
  allowed. Never set a sentence in it.
- **Figures.** A figure sits on a `sheet` (the grid utility) inside a frame, with a `note` caption at the top
  left ("Fig. N / what it shows") and "As of {date}" at the top right, a legend in `note` at the bottom, and
  where it helps a scale bar or dimension line with its measurement. See `components/hero/plate.tsx`.
- **Marks.** Squares. Heavy-duty: amber `bg-hd`, 10px, with the soft amber glow; megawatt sites 14px.
  Medium-duty: blue `bg-md`, 5px. Planned: the same color, hollow. Every other fast charger: a small gray
  `bg-dust` dot. The two data colors do those jobs and nothing else, in charts as on maps; everything else in
  a chart is ink or gray.
- **Numbered badges** (an 18px ink square with a `note` numeral) tie rows in a list to marks on a figure and
  number the choices in a set of tabs.
- **Actions.** `Button` / `buttonClass` from `components/ui/button.tsx`; the primary action is the solid ink
  block. The two or three main ways into the site are big block links (`h-20 text-2xl`), as on the front page.
- **Motion** answers a press: an indicator slides, a layer fades, a mark grows, a sheet opens. Nothing
  animates on its own, and `prefers-reduced-motion` turns it off.

The static US map is three SVG layers (`/layers/land.svg`, `borders.svg`, `dust.svg`) painted through CSS
masks, with site marks positioned on top in percent. The interactive map is MapLibre, loaded only on pages
that need it; its worker is copied to `public/vendor` by `scripts/copy-map-worker.mjs`.

The dev server does not always pick up edits to `app/globals.css`: restart it after changing tokens.

## Outside services

- Basemap: OpenFreeMap vector tiles (no key; attribution "OpenFreeMap © OpenMapTiles Data from
  OpenStreetMap"), with a style JSON this site hosts. Configured in `lib/map/basemap.ts` only.
- Place search uses bundled U.S. Census gazetteer data, not a geocoding service. Do not call Nominatim,
  the OSRM demo server or any other free public API from the browser; their terms forbid it.
- Station data: AFDC API on `developer.nlr.gov` (1,000 requests an hour per key). Only the daily refresh
  calls it, with the key in `AFDC_API_KEY`. Pages never do.
