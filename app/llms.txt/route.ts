import { SITE } from "@/lib/site";

/** GET /llms.txt: what the site is and how to take its data, for AI agents and other programs. */
function body(): string {
  const api = `${SITE.url}/api/v1`;
  return `# ${SITE.name}

> ${SITE.description}

${SITE.name} lists truck charging hubs: places where medium- and heavy-duty trucks from more than one fleet can charge. Each hub is read from its operator's own page or announcement and carries its sources and the date it was checked. The ${SITE.source.agency}'s ${SITE.source.name} (AFDC) station records (${SITE.source.url}) are a cross-check, not the source. ${SITE.name} is independent and not affiliated with the Department of Energy.

## Pages

- ${SITE.url}/: the hub list.
- ${SITE.url}/hubs/{slug}: one hub, with its sources and its federal record.
- ${SITE.url}/routes: hubs along an interstate.
- ${SITE.url}/federal-records: how each hub appears in federal station records.
- ${SITE.url}/download: the list as a file.
- ${SITE.url}/method: how a hub gets on the list.

## The federal station records API

The API below serves the AFDC station records the site cross-checks against, not the hub list.

## Reading the station records

- A site is one location. A port is one plug a vehicle can use. Fast charging means DC fast charging.
- vehicleClass is AFDC's maximum_vehicle_class: the largest vehicle that can physically reach the site. HD is heavy-duty (Class 7-8), MD is medium-duty (Class 3-6), LD is light-duty (Class 1-2). AFDC says the field does not take station capacity or other considerations into account, so HD means federal records say a heavy-duty truck can reach the site, not that the site was built for trucks.
- Most records leave vehicleClass blank (null). Blank means not reported, not cars only.
- status is open, planned (permitted or under construction) or temporarily_unavailable. Open dates are sometimes approximate.
- Networked sites are updated daily; others are checked every year or two. Private fleet depots are often missing from AFDC entirely.
- maxKw is the highest rated DC fast power at the site; 0 means not reported. ports counts DC fast ports.

## API

Read-only, no key, CORS open to any origin. Every payload carries asOf (the snapshot date) and source ("U.S. Department of Energy, Alternative Fuels Data Center").

- ${api}/summary.json: counts by status, vehicle class and state, plus source and method links.
- ${api}/sites.json: sites as JSON.
- ${api}/sites.csv: the same sites as CSV, one row per site, with as_of and source columns.
- ${api}/sites.geojson: the same sites as a GeoJSON FeatureCollection.
- ${api}/sites/{id}.json: one site by its AFDC id.
- ${api}/changes.json: what changed between daily snapshots over the last 180 days, newest first.

Filters for the three sites endpoints, as query parameters:

- class: hd (heavy-duty only), truck (medium- or heavy-duty, the default) or all.
- state: two-letter code, for example TX.
- status: open, planned or all (the default).
- access: public (the default), private or all.

Example: ${api}/sites.csv?class=hd&state=CA&status=open

## More

- Method: ${SITE.repo}/blob/main/lib/data/README.md
- AFDC field definitions: https://developer.nlr.gov/docs/transportation/alt-fuel-stations-v1/all/
- Source code: ${SITE.repo}
- Built by ${SITE.author.name} (${SITE.author.url})
`;
}

export function GET() {
  return new Response(body(), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
