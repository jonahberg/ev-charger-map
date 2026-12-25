import { connection } from "next/server";
import { HUB_QUERY_PARAMS, HUB_QUERY_VALUES } from "@/lib/hubs/export";
import { HUB_FILTERS } from "@/lib/hubs/filter";
import { ACCESS_LABEL, STATUS_LABEL } from "@/lib/hubs/labels";
import { getCheckedDate } from "@/lib/hubs/queries";
import { MAX_RANGE, MIN_RANGE, PLANNED_PARAM } from "@/lib/hubs/routes";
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

${SITE.name} is a checked list of truck charging hubs in the United States: places built for medium- or heavy-duty trucks where trucks from more than one fleet can charge. Each hub carries its sources (address, publisher, date read and the supporting words) and the date it was checked. The most recent individual hub review was on ${checked}. ${SITE.name} is independent and not affiliated with the ${SITE.source.agency}.

## Reading a hub

- status: ${list(HUB_STATUSES.map((status) => named(status, STATUS_LABEL[status])))}.
- access: ${list(HUB_ACCESS.map((access) => named(access, ACCESS_LABEL[access])))}.
- confidence: confirmed when a current page or release from the operator or host supports the hub's status, or reported when its status rests on others' reports (the press, a utility, a public record) and nothing current from its operator or host confirms it. Count both when you count hubs. The site uses "reported" for that second group only.
- chargers: each kind of charger with its plug, power and count, as the sources give them. A Megacharger is Tesla's own plug, for the Tesla Semi only, whatever the hub's access says; every charger at a maker-network hub is too. The CSV's top_kw leaves such a Megacharger out at a hub open to other trucks, and megawatt_tesla_only is true when every megawatt plug is for the Tesla Semi only.
- trailerNote: a source's words on room for a trailer. Where the operator says trailers are not permitted, the site flags the hub "No trailers" wherever it shows who can use it, and the CSV's trailers_permitted is false; it is empty, never true, otherwise.
- coordsFrom: operator (its own page), geocoder (U.S. Census Bureau geocoder on the street address), federal (a reviewed federal record) or city (the city's center, approximate).
- federalIds: the ${SITE.source.agency}'s ${SITE.source.name} station records a person reviewed and matched to the hub (CSV: federal_ids). For a hub not open yet whose sources state no chargers or no expected date, the site shows the records' figure in their place, marked "Federal record", but never a date that has passed. federal.expected and federal.chargers (CSV: federal_expected, federal_chargers) hold that figure only where a page shows it, and federal.records the records it comes from; they are empty for every other hub. The hub's own expected and chargers come from its sources.

## Pages

- ${base}/: the hub list and map.
- ${base}/hubs/{slug}: one hub, with its sources.
- ${base}/?state=tx, ?operator=wattev, ?near=los-angeles-ca: the list narrowed; the filters combine. Add access=any-truck, through=1, mcs=1, kw=350 or confirmed=1 to narrow further.
- ${base}/?show=${HUB_FILTERS.map((filter) => filter.id).join("|")}: which hubs the list shows (${list(HUB_FILTERS.map((filter) => `${filter.id} is ${filter.label}`))}); open is the default.
- ${base}/routes: hubs along an interstate.
- ${base}/routes/{id}?from=los-angeles-ca&to=phoenix-az&driver=any|fleet|tesla&range=250&${PLANNED_PARAM}=1: one stretch of an interstate, its hubs in order and the gaps between them. range is the truck's range, any whole number of miles from ${MIN_RANGE} to ${MAX_RANGE}; the page offers 150, 250 and 400 as presets. Only open hubs count unless ${PLANNED_PARAM}=1, which counts hubs being built and announced as if they were open. Add confirmed=1 to exclude reported hubs and excludeBans=1 to skip explicit trailer bans. An unstated trailer policy is not permission.
- ${base}/download: the list as CSV, JSON and GeoJSON.
- ${base}/method: how a hub gets on the list, how it is checked, and why the list is not built from federal station records.

## API

Read-only, no key, CORS open to any origin.

- ${api}/hubs.json: every hub, with the date the list was checked.
- ${api}/hubs.csv: the same hubs as CSV, one row per hub.
- ${api}/hubs.geojson: the same hubs as a GeoJSON FeatureCollection; a hub with no point yet has a null geometry.
- ${api}/hubs/{slug}.json: one hub.
- ${api}/summary.json: the list in counts.

Filters for the three list endpoints, as query parameters (${list(HUB_QUERY_PARAMS)}); any other parameter is refused with a 400 that names it. status and access take one value or a comma-separated list:

- status: ${list(HUB_QUERY_VALUES.status)} (the default).
- access: ${list(HUB_QUERY_VALUES.access)} (the default).
- confirmed=true: operator or host confirmation only. confirmed=false: reported hubs only.
- state: a two-letter state code.
- operator: an operator's name as the list gives it, in any case.
- megawatt=true: hubs with a megawatt charger of any kind. megawatt_tesla_only=false with megawatt=true: megawatt charging a truck of any make may use (the site's "Megawatt, any make"). pull_through=true: hubs that state pull-through.
- min_kw: a number of kW; hubs whose top_kw is at least that. A hub whose sources state no power is left out.
- near: a census place slug such as los-angeles-ca; hubs within 50 miles of it.

Example: ${api}/hubs.csv?status=open&access=any-truck,reservation&min_kw=350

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
