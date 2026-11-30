import { connection } from "next/server";
import { QUERY_VALUES, STATUS_NAME } from "@/lib/data/export";
import { FEDERAL_LABEL } from "@/lib/hubs/federal";
import { KIND_ORDER } from "@/lib/hubs/federal-summary";
import { HUB_QUERY_VALUES } from "@/lib/hubs/export";
import { HUB_FILTERS } from "@/lib/hubs/filter";
import { ACCESS_LABEL, STATUS_LABEL } from "@/lib/hubs/labels";
import { getCheckedDate } from "@/lib/hubs/queries";
import { PLANNED_PARAM } from "@/lib/hubs/routes";
import { HUB_ACCESS, HUB_STATUSES } from "@/lib/hubs/types";
import { SITE } from "@/lib/site";

const list = (values: readonly string[]) => values.join(", ");

/** "building (shown as Being built)", or the value alone when the site shows the same word. */
const named = (value: string, label: string) =>
  label.toLowerCase() === value ? value : `${value} (shown as ${label})`;

/** GET /llms.txt: what the site is and how to take its data, for AI agents and other programs. */
function body(checked: string): string {
  const base = SITE.url.replace(/\/$/, "");
  const api = `${base}/api/v1`;
  return `# ${SITE.name}

> ${SITE.description}

${SITE.name} is a checked list of truck charging hubs in the United States: places built for medium- or heavy-duty trucks where trucks from more than one fleet can charge. Each hub is read from its operator's own page or announcement and carries its sources (address, publisher, date read and the supporting words) and the date it was checked. The list was last checked on ${checked}. ${SITE.name} is independent and not affiliated with the ${SITE.source.agency}.

## Reading a hub

- status: ${list(HUB_STATUSES.map((status) => named(status, STATUS_LABEL[status])))}.
- access: ${list(HUB_ACCESS.map((access) => named(access, ACCESS_LABEL[access])))}.
- confidence: confirmed when the operator's or host's own page or release supports the hub's status, or reported when its status rests on others' reports (the press, a utility, a public record). Count both when you count hubs. The site uses "reported" for that second group only.
- coordsFrom: operator (its own page), geocoder (U.S. Census Bureau geocoder on the street address), federal (a reviewed federal record) or city (the city's center, approximate).
- federal: what the ${SITE.source.agency}'s ${SITE.source.name} station records say about the hub, one of ${list(KIND_ORDER.map((kind) => FEDERAL_LABEL[kind]))}. Federal records are a cross-check, not the source. Their vehicle-class field is the largest vehicle that can physically reach a site, not a statement that the site serves trucks.
- federal.status, federal.expected, federal.chargers, federal.topKw: what the reviewed federal records say, summed (CSV: federal_status, federal_expected, federal_chargers, federal_top_kw). They are the records' figures, never the operator's; the hub's own expected and chargers come from its sources. For a hub not open yet whose sources leave them out, the site shows these, marked "Federal record".

## Pages

- ${base}/: the hub list and map.
- ${base}/hubs/{slug}: one hub, with its sources and its federal record.
- ${base}/?state=tx, ?operator=wattev, ?near=los-angeles-ca: the list narrowed; the filters combine.
- ${base}/?show=${HUB_FILTERS.map((filter) => filter.id).join("|")}: which hubs the list shows (${list(HUB_FILTERS.map((filter) => `${filter.id} is ${filter.label}`))}); open is the default.
- ${base}/routes: hubs along an interstate.
- ${base}/routes/{id}?from=los-angeles-ca&to=phoenix-az&driver=any|fleet|tesla&range=150|250|400&${PLANNED_PARAM}=1: one stretch of an interstate, its hubs in order and the gaps between them. Only open hubs count unless ${PLANNED_PARAM}=1, which counts hubs being built and announced as if they were open.
- ${base}/federal-records: what federal records miss, hub by hub.
- ${base}/download: the list as CSV, JSON and GeoJSON.
- ${base}/method: how a hub gets on the list and how it is checked.

## API

Read-only, no key, CORS open to any origin.

- ${api}/hubs.json: every hub, with checked and federalAsOf dates.
- ${api}/hubs.csv: the same hubs as CSV, one row per hub.
- ${api}/hubs.geojson: the same hubs as a GeoJSON FeatureCollection; a hub with no point yet has a null geometry.
- ${api}/hubs/{slug}.json: one hub.
- ${api}/summary.json: the list in counts.

Filters for the three list endpoints, as query parameters; each takes one value or a comma-separated list:

- status: ${list(HUB_QUERY_VALUES.status)} (the default).
- access: ${list(HUB_QUERY_VALUES.access)} (the default).
- state: a two-letter state code.
- operator: an operator's name as the list gives it, in any case.
- megawatt=true: hubs with a megawatt charger. pull_through=true: hubs that state pull-through.
- near: a census place slug such as los-angeles-ca; hubs within 50 miles of it.

Example: ${api}/hubs.csv?status=open&access=any-truck,reservation

## Federal station records

The site also serves the federal station records it cross-checks against: ${api}/sites.json, .csv and .geojson (filters class: ${list(QUERY_VALUES.class)}; state; status: ${list(QUERY_VALUES.status)}; access: ${list(QUERY_VALUES.access)}), ${api}/sites/{id}.json and ${api}/changes.json. A record's status is ${list(Object.values(STATUS_NAME))}.

## More

- Method: ${base}/method
- Corrections: ${SITE.issues}
- Source code: ${SITE.repo}
- Built by ${SITE.author.name} (${SITE.author.url})
`;
}

export async function GET() {
  await connection();
  return new Response(body(await getCheckedDate()), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
