# Station data: the daily refresh and the public API

ChargeFleet counts DC fast-charging sites from the U.S. Department of Energy's Alternative Fuels Data Center
(AFDC). This folder pulls those records, keeps one snapshot a day, works out what changed, and serves the data
to pages and to anyone who wants it.

## Files

| File | What it does |
| --- | --- |
| `slim.ts` | Turns a raw AFDC record into the site's own `Station` shape (`types.ts`). |
| `afdc.ts` | Calls the AFDC API: one request for public sites, one for private, with retries. |
| `diff.ts` | Compares two snapshots, decides whether a pull looks complete, keeps the change index. |
| `store.ts` | Reads and writes snapshots on Vercel Blob, and runs the refresh. |
| `load.ts` | Picks the dataset pages use: the newest stored snapshot, or the committed seed. |
| `export.ts` | Filters and serializers (JSON, CSV, GeoJSON) for the public API. |
| `queries.ts` | Cached reads for pages, tagged `dataset`. |

## How the refresh works

1. Vercel Schedules sends `POST /api/refresh` every day at 10:15 UTC (`vercel.json`, schedule
   `refresh-stations`). The route refuses anything without `Authorization: Bearer $CRON_SECRET`.
2. It checks that Blob storage and `AFDC_API_KEY` are configured before it spends an AFDC request.
3. It pulls public sites, then private sites (two requests; the public answer is about 72 MB of JSON), slims each
   answer right away and drops the raw records. Each attempt times out after 120 seconds, body included, and is
   retried twice on 429, 5xx and network errors, waiting 2 then 4 seconds, or as long as `Retry-After` asks.
   Both pulls, retries and waits included, must end within 240 seconds of the start; attempts shrink to fit and a
   retry that would get less than 15 seconds is skipped, so the route reports a failure inside its 300-second
   limit instead of being cut off. The key never appears in a log line or an error message.
4. It finds the baseline: the newest stored snapshot dated before the new one, or the seed before anything is
   stored. Because of this a second run on the same day still compares with the day before.
5. It refuses to store a pull that looks broken and returns HTTP 422 with the reason: fewer than 10,000 sites, or
   fewer than 80% of the baseline's sites.
6. It compares the new pull with the baseline and writes, in this order:

   | Blob path | Contents |
   | --- | --- |
   | `snapshots/YYYY-MM-DD.json.gz` | the gzipped `Dataset` |
   | `changes/YYYY-MM-DD.json` | the `ChangeSet` against the baseline, even when empty |
   | `changes/index.json` | the last 180 days of non-empty change sets, newest first |
   | `latest.json.gz` | the same gzipped `Dataset` |
   | `latest.meta.json` | `{ date, fetchedAt, count }` |

   `latest.meta.json` goes last, so a reader never sees it ahead of `latest.json.gz`. A failed write leaves the
   previous latest snapshot in place.
7. It revalidates the `dataset` cache tag (`revalidateTag("dataset", "max")`) and purges CDN copies of API
   responses with the same tag (`invalidateByTag` from `@vercel/functions`), then returns a JSON summary:
   date, site count, baseline, number of changes of each kind, and the paths written.

Dates are US Pacific. A run at 10:15 UTC is 2:15 or 3:15 in the morning Pacific, so its snapshot is dated that day.

A change set lists, by site id: sites added and removed (with status, access, highest power and port count),
status changes (for example `planned` to `open`), vehicle class changes, and changes in highest power or port
count. Each entry carries the site's id, name, city, state and vehicle class, with `before` and `after`.

## How pages get the data

`loadDataset()` in `load.ts` returns the stored latest snapshot when Blob is configured and that snapshot is not
older than the seed (`data/seed/stations.json.gz`); otherwise the seed. Each function instance holds its choice
for 10 minutes, then reads the small `latest.meta.json` and downloads the snapshot only when it changed. A
storage error never reaches a page: the instance keeps the snapshot it holds, or the seed on a cold start, and
logs a warning. Without Blob credentials (local development, CI, a fresh fork) everything runs from the seed.

Pages read through `queries.ts`, whose functions are cached for an hour and tagged `dataset`. After a refresh, a
page or API response can lag the new snapshot by up to about 70 minutes: an instance may hold the old dataset
for 10 more minutes, and a page regenerated in that window keeps it until its next hourly revalidation.

## Public API

Read-only, no key, CORS open to any origin. Every payload carries `asOf` (the snapshot date) and `source`
(`"U.S. Department of Energy, Alternative Fuels Data Center"`). `/llms.txt` describes the same endpoints for AI
agents.

| Endpoint | Returns |
| --- | --- |
| `/api/v1/summary.json` | `summarize()` from `stats.ts`, with source and method links |
| `/api/v1/sites.json` | `{ asOf, source, query, count, sites: [...] }` |
| `/api/v1/sites.csv` | one row per site, with `as_of` and `source` columns |
| `/api/v1/sites.geojson` | a GeoJSON `FeatureCollection`; `asOf`, `source`, `query`, `count` at the top |
| `/api/v1/sites/{id}.json` | `{ asOf, source, site }`, any access or status; 404 for an unknown id |
| `/api/v1/changes.json` | `{ asOf, source, count, changes: [...] }`; empty until storage is set up |

Query parameters for the three `sites` endpoints:

| Parameter | Values | Default |
| --- | --- | --- |
| `class` | `hd` (heavy-duty), `truck` (medium- or heavy-duty), `all` | `truck` |
| `state` | two-letter code, such as `TX` | every state |
| `status` | `open`, `planned`, `all` | `all` |
| `access` | `public`, `private`, `all` | `public` |

Unknown values return HTTP 400 with the allowed ones. `status` in a site is `open`, `planned` or
`temporarily_unavailable`; `vehicleClass` is AFDC's `maximum_vehicle_class` (`HD` Class 7-8, `MD` Class 3-6,
`LD` Class 1-2, `null` not reported). AFDC describes it as the largest vehicle that can physically reach the site
and says it does not take station capacity into account. `maxKw` 0 means power was not reported. Field
definitions: https://developer.nlr.gov/docs/transportation/alt-fuel-stations-v1/all/

CSV columns, in this order (new columns are only ever added at the end): `id, name, street, city, state, zip,
lat, lng, network, status, access, vehicle_class, max_kw, ports, connectors, port_groups, facility, owner, hours,
pricing, phone, opened, expected, confirmed, updated, funding, restricted, as_of, source`. Lists are joined with
`; `. Text cells that start with `=`, `+`, `-`, `@`, a tab or a carriage return get a leading `'` so a
spreadsheet does not run them as formulas; numeric columns are plain numbers.

Caching: browsers keep a response for 5 minutes; Vercel's CDN keeps it for an hour, then serves it while it
fetches a new one (`Vercel-CDN-Cache-Control`), and the refresh purges those copies by tag.

Size: every sites response is streamed. Vercel caps buffered function responses at 4.5 MB but not streamed ones
(https://vercel.com/docs/functions/limitations), so `class=all` works in every format. Measured on the
2026-11-27 seed with `class=all&access=all`: JSON 9.9 MB, GeoJSON 11.1 MB, CSV 5.3 MB (all gzip in transit).
Vercel's CDN does not cache responses over 10 MB, so the full GeoJSON, and the full JSON once the data grows a
little, run the function on every request. Use the CSV for bulk downloads.

## Environment variables

| Variable | Needed for | Notes |
| --- | --- | --- |
| `AFDC_API_KEY` | the refresh, `npm run seed` | from https://developer.nlr.gov/signup/ (1,000 requests an hour; a refresh uses 2) |
| `CRON_SECRET` | the refresh | random, at least 16 characters, no trailing newline; Vercel sends it to the schedule's path |
| `BLOB_STORE_ID` | reading and writing snapshots | set when the Blob store is connected; the SDK pairs it with the deployment's OIDC token |
| `BLOB_READ_WRITE_TOKEN` | the same, instead of `BLOB_STORE_ID` | only if the store is connected with a static token |

## One-time setup on Vercel

Run these from the repo root with the Vercel CLI, logged in to the team that owns the project.

1. Link the project: `vercel link`.
2. Create a private Blob store and connect it to the project in every environment:
   `vercel blob create-store chargefleet-snapshots --access private --yes`. Keep the default connection (no
   environment variable prefix), so the variable is named `BLOB_STORE_ID`. Check with `vercel env ls`.
3. Add the AFDC key for production: `vercel env add AFDC_API_KEY --environment production --sensitive` and
   paste the key at the prompt.
4. Add the scheduler secret for production, without a trailing newline:
   `openssl rand -hex 32 | tr -d '\n' | vercel env add CRON_SECRET --environment production --sensitive --yes`.
5. Deploy to production. The `refresh-stations` schedule in `vercel.json` takes effect when that deployment
   becomes current, and starts active in production only.
6. Run it once now instead of waiting for 10:15 UTC: `vercel schedules invoke refresh-stations`, then
   `vercel schedules executions list refresh-stations`. The function log has a line starting `refresh stored`.
7. Check: `curl https://<domain>/api/v1/changes.json` and `curl https://<domain>/api/v1/summary.json` show
   today's `asOf` (changes are empty when the first pull matches the seed).

Notes:

- On Hobby the schedule runs within a 15-minute window after 10:15 UTC. The route allows 300 seconds; a refresh
  measured locally took about 12 seconds for the two pulls.
- Preview deployments read the same store if it is connected to Preview. Leave the schedule disabled in Preview
  (the default) so only production writes to it.
- Snapshots are kept indefinitely, about 1 MB a day.
- To run a refresh by hand: `curl -X POST -H "Authorization: Bearer $CRON_SECRET" https://<domain>/api/refresh`.
  It spends two AFDC requests and writes to the real store.

## Updating the seed

The seed is the snapshot the site falls back to, committed so builds never wait on a federal server.

- Live: `AFDC_API_KEY=... npm run seed` (two requests). `--out <file>` writes elsewhere; `--retries <n>` sets
  retries per request.
- From saved responses: `npm run seed -- raw-public.json raw-private.json [fetchedAt ISO]`.
