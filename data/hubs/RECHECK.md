# Weekly re-check of the hub list

`data/hubs/hubs.json` lists U.S. truck charging hubs, each read from its operator's own page. Each week,
confirm every hub still matches its sources and find hubs that opened, changed, closed or are missing.

**The rule above all others:** nothing on the list changes without a source you opened that day and the exact
words on it that support the change. If you cannot open a source, change nothing and say so.

## Setup

Node 20.9 or newer. In order:

1. `npm ci`
2. `npm run hubs:leads` writes `data/hubs/research/leads/latest.json` (a subfolder: the build reads
   `research/*.json` as records).
3. Research the leads, then record the changes (below).
4. `npm run hubs:checks`, then `npm run hubs:geocode`.
5. `npm run hubs`, which must end "Wrote N hubs". Fix every error it prints.
6. `npm run typecheck && npm run lint && npm test`

## The minimum for every run

A run that ends in a few minutes has skipped the work.

1. Every page flagged `text changed` or `quote lost`: open it and read what it says today about each hub
   listed under it. Compare status, chargers, who can use it and the expected date with the record, even when
   every old quote is still found: a page changes when a hub opens or grows. Give each flagged page one line
   in the pull request, including "no change".
2. Every hub being built or announced whose expected date has passed or falls within 60 days: open its
   operator's page and check whether it has opened.
3. Settle at least 15 leads whose `triaged` is null, each with the URL you opened. A lead you could not
   settle stays null.
4. For an operator's site, use the source URLs already in `hubs.json`; do not guess a domain.
5. Commit `research/leads/latest.json` as the run wrote it: next week's run compares against it.

## The leads file

Work every entry with `flags`, then as many leads with `triaged` null as time allows, `"new": true` first.
Record each lead you settle in `research/leads/triaged.json` (federal by id, CALSTART by its `id`):
`{ "date": "2026-12-06", "note": "Single-fleet depot, per <url>." }`.

- **`sources.pages`**: for `text changed` or `quote lost`, open the page and recheck every fact on each hub in
  `quotes[].hub`; `missing` holds the words no longer found.
- **`federal.changes`**: a reviewed federal record changed status, ports or class, or left. Check the
  operator's page; a federal record is never the source. If `federal.snapshot.from` is `seed`, the run used the
  committed snapshot; say so in the pull request.
- **`federal.leads`**: unclaimed records with a truck sign or within 300 m of a hub, mostly car chargers at
  truck stops. Find who runs one and whether several fleets' trucks may charge.
- **`otherLists`**: CALSTART's map of truck charging sites, which states no license. `latest.json` holds only an
  `id` per lead; the run writes the names and places to `research/leads/other-lists.local.json`, which git
  ignores. Never commit that file or copy from it. Follow a lead to the operator's own page and take nothing
  from CALSTART. Skip `alreadyDropped` leads unless a new source answers the reason.
- **`stale`**: past its expected date, or no source read in 60 days. Re-open its sources.

When a page will not load, use the operator's release, the host's page (a truck stop, a port), or a utility
or port release. Press alone makes a hub "reported". Never fill a gap from memory or another list.

## Operators

- **Tesla**: tesla.com blocks every automated reader. Use press reports and host pages; Pilot and Flying J
  store pages carry coordinates, charger counts and live boards (so `text changed` most weeks).
- **WattEV** (`wattev.wattsystems.com/locations`) hides half its sites behind "Show more", and the browser
  draws planned sites' "Address to be announced", so those quotes never match whole (a drop in the words
  found is flagged). Confirm changes in a real browser.
- **ev-edison.com, panynj.gov**: drawn by scripts; read them in a browser.
- **ttruck.com, polb.com, prologis.com** and several trade sites block plain fetches; use a utility or port
  release.
- Where an operator's page and release disagree, follow the newer dated one and say which in the note.
- Most depot operators give charger counts without connector types. Leave `connector` null.
- Record the operator's exact words about trailers in `trailerNote`. The words "not permitted" or "no
  trailers" put a "No trailers" flag on the hub wherever the site shows who can use it.
- A `Megacharger` entry is shown as Tesla Semi only, even at a hub open to other trucks. Use it where the
  source says the bays are for the Tesla Semi; at such a hub never record Semi-only bays as `MCS`.

## What counts as a hub

See "What counts as a hub" and "Rules for words and numbers" in `AGENTS.md`.

## Recording changes

Dates are YYYY-MM-DD. A `quote` holds the source's exact words, excerpts joined with ` [...] `. Decisions live
in `research/checks/decisions.json`, keyed by slug, and win over everything else.

- **New hub**: a record in a new dated file such as `research/2026-12-06-recheck.json` (a JSON list), shaped
  like those in `b-shared-depots.json`. Give `lat`/`lng` only from the operator's page
  (`"coordsFrom": "operator page"`); otherwise the street. Run `npm run hubs:checks && npm run hubs`, find its
  slug in `hubs.json`, and give it a decision with its name (`"set": { "name": "WattEV Fresno" }`: short
  operator name, then place) and its federal review. Never a second record for a listed hub.
- **Changed fact**: in the hub's decision, `set` the field in the researcher's shape, and `set.sources` to the
  hub's full list from `hubs.json` plus the new source. Add a `note` starting "Recheck 2026-12-06:". In an
  existing decision, `set` merges by field, but `note`, `federalIds` and `set.sources` replace: carry the old
  values over.
- **Opened**: `set` `"status": "open"`, `opened` as precise as the source, `"expected": null`, and the source.
- **Closed or cancelled**: `"drop": true` with a `reason` giving the date, source URL and quoted words.
- **Federal match found or lost**: `"federalReviewed": true` and the complete `federalIds`. Nearness is never
  a match.
- **Stale but unchanged**: `set.sources` with today's `read` on each source confirmed.

## Limits

- Never edit `hubs.json` or `review.json` by hand.
- Never copy another organization's list into this one.
- Never name the site author's employer, its conferences or its publications. Credit "Jonah Berg" only.
- No request to an outside service carries a person's name or the site's name.
- Never merge. Touch nothing outside `data/hubs/` unless the build needs it, and say so in the pull request.

## The pull request

One a week, on branch `recheck/<YYYY-MM-DD>`, titled "Hub list re-check, <date>", with every changed file.
The body lists:

1. **Changes**, one line each: what changed; the source; the quoted words.
2. **Could not read**: pages and leads left unsettled, and why.
3. **Leads settled**, and **leads left for next week.**

Every run opens one, even when no hub changed: it carries `latest.json`, the triage entries and the line
for each flagged page.
