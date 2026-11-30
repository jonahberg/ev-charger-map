<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# ChargeFleet

A checked list of truck charging hubs in the United States: the places where an electric truck can charge
away from its own depot. Each hub is read from its operator's own page or announcement, and the site shows
that source and the date it was checked.

Federal station records are not the source. A review on November 28, 2026 found that the federal data lists
fewer than half of the hubs operators say are open, and that most of the sites it marks for trucks are
ordinary car chargers. The first version of this site reported that federal field faithfully and was not
useful; the second compared every hub with it, which served no reader. Do not rebuild either.

Readers plan, fund, build, run or report on truck charging: fleet managers, charging developers, state and
utility planners, analysts, reporters. They know the field, so one wrong hub costs the site its credibility.
The site does three jobs for them:

1. **Find a hub** and see who may use it, what it offers, and where that information came from.
2. **Check a route** on an interstate: the hubs in order, and the gaps measured against a truck's range.
3. **Take the list away** as a file.

## What counts as a hub

- Built for medium- or heavy-duty trucks, and trucks from more than one fleet can charge there: any truck,
  by reservation, with an account, or on one truck maker's network.
- Three statuses: **open**, **being built**, **announced** (with a named location).
- Left out: depots that serve a single fleet, car-only fast chargers, anything without a named location.
- One record per street address. Two yards at two addresses are two hubs.

## Pages

| Path                      | Job                                                                                                     |
| ------------------------- | ------------------------------------------------------------------------------------------------------- |
| `/`                       | Hubs: the map, the list, and filters that carry the counts.                                             |
| `/hubs/[slug]`            | One hub: who can use it, chargers, pull-through, its operator's page, its sources and their dates.      |
| `/routes`, `/routes/[id]` | An interstate from the federal freight network file, with a start and end along it. No general routing. |
| `/download`               | The list as CSV, JSON and GeoJSON, and the API.                                                         |
| `/method`                 | How a hub gets on the list and how it is checked. The only place method is explained.                   |

The navigation (`NAV` in `lib/site.ts`) reads Hubs, Routes, Download; keep each label short enough not to
wrap in the sidebar.

Every page that was removed redirects (see `next.config.ts`). Do not bring back the report, the state
pages, the corridor phase pages, the 16,000-site finder or the federal records page.

## Rules for words and numbers

- Every number on a page is computed at render time from `data/hubs/hubs.json` or the federal snapshot.
  Never type a count into copy.
- Every fact about a hub comes from a source on its record. Say what the source says, in plain words, and
  no more.
- A hub that is open only on the word of others (the press, a utility, a public record), with no current
  page from its operator or host confirming it, is **reported**, not confirmed. Wherever hubs are counted, the
  count says how many are confirmed by their operators and how many are reported.
- No page compares a hub, or the list, with federal station records: no labels, no counts of what the
  records list or miss. A reviewed federal record is a source like any other. It fills a planned hub's
  chargers or expected date when the operator states none (a date that has passed is no expected date), marked "Federal record:" wherever that figure is
  shown, and only then is it a row in that hub's Sources. On every other hub page it does not appear. Why
  the list is not built from federal records is said once, on `/method`.
- One word per thing: **hub**, **charger** (one plug a truck uses), **megawatt** (an MCS or Megacharger
  plug), **pull-through**, **open / being built / announced**, **any truck / by reservation / account
  needed / Tesla Semi only**.
- Plain sentences in sentence case. No dots or arrows as separators, no em dashes, no marketing voice.
- Credit "Jonah Berg" only. Never name the author's employer, its conferences or its publications.
  Operators, agencies and other organizations may be named when they are a source.

### Word budget

The first version carried 5,083 words, 52% of them caveats, and repeated one number 15 times. These limits
are not style advice; a page that breaks them is not done.

- A page opens with a title and at most 30 words under it, in one or two sentences, and those words state
  a finding. A page with nothing to state opens with its title alone.
- A block's heading is a label of at most 8 words, not a finding written as a sentence. A block has no
  description unless it cannot be read without one.
- At most one line of small print per block, 16 words or fewer. If a block needs a paragraph to explain how
  to read it, redraw the block.
- A number appears once in a page's sentences and figures. Do not repeat the opening sentence in stat
  cards. Put a count on the control that filters by it; a count on a filter does not count as a repeat.
- Method and caveats live on `/method`. Pages link to it once, in the footer. A term a general reader may
  not know (CCS, MCS, megawatt, pull-through, reported) links to its line on `/method` where it first
  appears on a page.
- Say "dot" to readers, not "lamp"; lamp is this project's word for its own parts.
- The first screen of any page holds 120 words or fewer outside table rows.

## Stack

Next.js 16 (App Router, Cache Components), React 19, TypeScript, Tailwind CSS 4, UI SDK. No street map
library: the maps are lamp boards drawn from `us-atlas` with `d3-geo`.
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

### The hub list

- `data/hubs/hubs.json` is the product. One record per hub; the shape is `Hub` in `lib/hubs/types.ts`.
  Every record carries at least one source with its URL, publisher, the date it was read and the exact
  words that support the record. `tests/hubs-data.test.ts` fails the build on a record without them, on an
  unknown status or access value, and on duplicates.
- `data/hubs/research/` holds the raw research files and the audit tables the list was built from. Keep
  them; they are the evidence trail. `npm run hubs:checks` folds the checkers' reviews and a person's
  decisions into `review.json`; `npm run hubs` then builds the list.
- **Names are curated.** Every hub's `name` and `operator` are set by hand in
  `data/hubs/research/checks/decisions.json` (a `set` entry keyed by slug, with the reason in `note`; the slug
  never changes). A name reads well on its own, usually starts with a short operator name ("WattEV San
  Bernardino", "Tesla Megacharger, Bloomington"; a few lead with the place, as in "Kearny Point (EV Edison)"),
  stays within 40 characters and names no state. Every page, the search index, the API and the downloads show `hub.name` exactly as it is: never
  prepend the operator or strip a state in code. `tests/hubs-data.test.ts` checks the rules.
- **Tesla-only chargers.** A `Megacharger` entry is Tesla's own plug, for the Tesla Semi only, whatever the
  hub's `access` says; at a `maker-network` hub every charger is. Read chargers through `lib/hubs/chargers.ts`
  (what the hub's access applies to, its top power, megawatt "any make"), never straight from `hub.chargers`.
- `accessNote` holds the source's own words on access, and the hub page sets them in quotation marks. Do not
  put a researcher's words there.
- `notes` are the researchers' working notes, for maintainers. They stay in `data/hubs/hubs.json` and never
  reach a page or a payload (`toApiHub` leaves them out).
- **Coordinates.** `coordsFrom` says where a hub's point came from: `operator` (its own page), `geocoder`
  (the U.S. Census Bureau geocoder, run by `scripts/geocode-hubs.ts` from the street address), `federal`
  (a reviewed federal record) or `city` (the city's center, approximate). Route distances use a `city`
  point only when nothing better exists, and the page says so.
- **Federal records.** A hub's `federalIds` are AFDC station ids a person has reviewed and matched to it;
  `federalReviewed` says a person looked. What those records say is read from the daily snapshot
  (`lib/hubs/federal-detail.ts`) for the planned-hub fallback above. The downloads carry `federal_ids`, and
  `federal_expected` and `federal_chargers` (JSON: `federal.expected`, `federal.chargers`, `federal.records`)
  only where a page shows that figure, by the same `federalFallback`; no other federal field is published. The
  weekly re-check watches them, and lists unreviewed records within 300 m of a hub as leads
  (`lib/hubs/federal.ts`); nearness is never a match.
- `lib/hubs/` holds the reads and the pure logic (counts, filters, the federal fallback, placing hubs on a
  route, gaps against a range). Pure logic has a test in `tests/`.

### Federal station records

- `lib/data/` is the federal pipeline, unchanged: `types.ts` (the station shape), `slim.ts` (raw AFDC to
  that shape), `load.ts` (the whole snapshot, about 17,000 sites, server only), `queries.ts` (cached reads).
  `data/seed/stations.json.gz` is a committed snapshot so builds never wait on a federal server. A daily
  schedule refreshes it into Vercel Blob.
- What the federal fields mean: `maximum_vehicle_class` is "the maximum vehicle size that can physically
  access the fueling infrastructure" and "does not take into account station capacity or other
  considerations" (LD = Class 1-2, MD = Class 3-6, HD = Class 7-8). It is blank on about three quarters of
  records, and several networks mark nearly all of their sites medium-duty. Planned means "permitted or
  under construction".
- Cached reads start with `"use cache"`, `cacheLife("hours")` and `cacheTag(DATASET_TAG)`, and return a
  small derived value.

## Look

The site is a lamp board: a black panel of small lamps, lit where the data is, with a plain dashboard
around it. The owner chose this look from five mockups and it stays. What he rejected afterwards was the
amount of explanation on each page, so the word budget above outranks everything in this section.

- **Tokens only.** Colors live in `app/globals.css` and are used through Tailwind (`bg-paper`, `bg-panel`,
  `text-ink`, `text-ink-2`, `text-ink-3`, `border-line`, `border-line-strong`, `bg-sign text-on-sign`,
  `text-ok`). Never hard-code a color. The site is dark only for now; print uses a light sheet.
- **Words are plain.** Geist, sentence case, 15px body. Page titles use `text-display`. Card titles are
  `text-lg font-semibold`, with a one-sentence description in `text-ink-2` under them. Small labels, table
  column heads and captions use the `note` utility (13px, quiet). No uppercase labels, no monospace labels.
- **The dot-matrix face is for big figures only.** The `readout` utility (Doto) sets a headline number or
  the wordmark. Never a sentence, a label or a table cell.
- **Lamps carry the data.** Use the parts in `components/ui/lamps.tsx`. Keep the real number as text beside
  the lamps. A lamp chart gets a one-line legend at most; if it needs a rounding note, show the number
  instead. Hubs being built or announced are hollow lamps.
- **Color has one job each.** Amber `--hd` marks a hub and anything open to any truck. Green `--ok` says the
  list is up to date. Blue `--md` is free for a second series when a chart needs one. Everything else is ink
  or gray.
- **Cards.** Square corners, a `border-line-strong` hairline, `bg-panel`, 20px padding, 16px gaps. No
  shadows, no gradients. Fill a card with something useful rather than leaving a gap; anchor a closing note
  to the bottom with `mt-auto`.
- **Actions.** `Button` / `buttonClass` from `components/ui/button.tsx`. One solid amber action per screen;
  the rest are outlines.
- **The map.** The US map is a board of lamps, one per 26-mile cell (`lib/geo/lamps.ts`), lit where hubs
  are; the unlit board is an SVG layer (`app/layers/[layer]/route.ts`) painted through a CSS mask. A hub's
  street-level view is a link to a maps app.
- **Shell.** A left sidebar from `lg` up (`components/shell/sidebar.tsx`); below that, a bar across the top.
- **Motion** answers a press and nothing else, and `prefers-reduced-motion` turns it off.

The dev server does not always pick up edits to `app/globals.css`: restart it after changing tokens.

UI SDK footgun: a `shortcut="mod+…"` prop and the `*Shortcut` label parts must not render on the server,
which cannot know whether "mod" is Command or Control. Add them once the page is hydrated (see
`components/command-menu.tsx`), or every Mac visitor gets a hydration error in production.

## Outside services

- City centers come from bundled U.S. Census gazetteer data (`public/places.json`, built by
  `scripts/build-places.ts` and read by the hub build). Do not call Nominatim, the OSRM demo server or any
  other free public API from the browser; their terms forbid it.
- Hub street addresses are geocoded once, at build time on a developer machine, with the U.S. Census
  Bureau geocoder (`scripts/geocode-hubs.ts`). The result is committed; nothing geocodes at runtime.
- Station data: AFDC API on `developer.nlr.gov` (1,000 requests an hour per key). Only the daily refresh
  calls it, with the key in `AFDC_API_KEY`. Pages never do.
