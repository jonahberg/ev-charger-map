import type { Metadata } from "next";
import type { ReactNode } from "react";
import { CODE, Endpoint } from "@/components/download/endpoint";
import { withTerms } from "@/components/shell/term";
import { Card, CardTitle, Page, PageHeader } from "@/components/page";
import { DatasetJsonLd } from "@/components/seo/dataset-json-ld";
import { buttonClass } from "@/components/ui/button";
import { QUERY_VALUES, STATUS_NAME } from "@/lib/data/export";
import { HUB_CSV_COLUMNS, HUB_QUERY_VALUES } from "@/lib/hubs/export";
import { getCheckedDate, getHubs } from "@/lib/hubs/queries";
import { placeId } from "@/lib/hubs/routes";
import type { Hub } from "@/lib/hubs/types";
import { absoluteUrl, SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Download the list",
  description:
    "Every truck charging hub on the list as CSV, JSON or GeoJSON, with its address, chargers, access, sources and federal record label, and a small read-only API.",
  alternates: { canonical: "/download" },
};

const FILES = [
  { format: "CSV", path: "/api/v1/hubs.csv", extension: "csv" },
  { format: "JSON", path: "/api/v1/hubs.json", extension: "json" },
  { format: "GeoJSON", path: "/api/v1/hubs.geojson", extension: "geojson" },
] as const;

/** How far `near` reaches, in miles, as the list endpoints apply it. */
const NEAR_MILES = 50;

/** The value most hubs share, for an example that returns something. */
function mostCommon(hubs: readonly Hub[], key: (hub: Hub) => string): string | null {
  const counts = new Map<string, number>();
  for (const hub of hubs) counts.set(key(hub), (counts.get(key(hub)) ?? 0) + 1);
  let best: string | null = null;
  for (const [value, count] of counts) if (best === null || count > (counts.get(best) ?? 0)) best = value;
  return best;
}

/** `a`, `b` or `c` */
function Values({ values }: { values: readonly string[] }) {
  return (
    <>
      {values.map((value, index) => (
        <span key={value}>
          {index > 0 ? (index === values.length - 1 ? " or " : ", ") : null}
          <code className={CODE}>{value}</code>
        </span>
      ))}
    </>
  );
}

export default async function DownloadPage() {
  const [checked, hubs] = await Promise.all([getCheckedDate(), getHubs()]);
  const base = absoluteUrl("/").replace(/\/$/, "");
  const example = hubs[0]?.slug ?? "{slug}";
  const statuses = HUB_QUERY_VALUES.status.filter((value) => value !== "all");
  const access = HUB_QUERY_VALUES.access.filter((value) => value !== "all");
  const state = mostCommon(hubs, (hub) => hub.state) ?? "CA";
  const operator = mostCommon(hubs, (hub) => hub.operator) ?? "WattEV";
  const near = mostCommon(hubs, (hub) => placeId(hub.city, hub.state)) ?? "los-angeles-ca";
  // Terms /method explains link there the first time they appear.
  const seen = new Set<string>();
  const filters: { name: string; takes: ReactNode }[] = [
    { name: "status", takes: <Values values={statuses} /> },
    { name: "access", takes: <Values values={access} /> },
    {
      name: "state",
      takes: (
        <>
          A two-letter code, such as <code className={CODE}>{state}</code>
        </>
      ),
    },
    {
      name: "operator",
      takes: (
        <>
          The operator&rsquo;s name, such as <code className={CODE}>{operator}</code>
        </>
      ),
    },
    {
      name: "megawatt",
      takes: (
        <>
          <code className={CODE}>true</code>: {withTerms("hubs with an MCS or Megacharger plug", seen)}
        </>
      ),
    },
    {
      name: "pull_through",
      takes: (
        <>
          <code className={CODE}>true</code>: {withTerms("hubs with pull-through chargers", seen)}
        </>
      ),
    },
    {
      name: "near",
      takes: (
        <>
          A census place, such as <code className={CODE}>{near}</code>: hubs within {NEAR_MILES} miles
        </>
      ),
    },
  ];

  return (
    <Page>
      <DatasetJsonLd />
      <PageHeader title="Download the list" />

      <div className="flex flex-wrap gap-2.5">
        {FILES.map((file, index) => (
          <a
            key={file.format}
            href={file.path}
            download={`chargefleet-hubs-${checked}.${file.extension}`}
            className={buttonClass(index === 0 ? "solid" : "outline")}
          >
            Download {file.format}
          </a>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5" id="fields">
          <CardTitle title="Fields" />
          <div className="mt-3 overflow-x-auto">
            <table className="w-full border-collapse text-left text-[0.9375rem]">
              <caption className="sr-only">The columns of the CSV and what each holds.</caption>
              <thead>
                <tr className="note border-b border-line-strong">
                  <th scope="col" className="py-2 pr-4 font-normal">
                    Field
                  </th>
                  <th scope="col" className="py-2 font-normal">
                    Meaning
                  </th>
                </tr>
              </thead>
              <tbody>
                {HUB_CSV_COLUMNS.map((column) => (
                  <tr key={column.name} className="border-b border-line align-top last:border-b-0">
                    <th scope="row" className="py-2 pr-4 font-normal whitespace-nowrap">
                      <code className={CODE}>{column.name}</code>
                    </th>
                    <td className="py-2 text-ink-2">{column.meaning}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="note mt-3">
            JSON and GeoJSON also carry every source with its quote, and each federal record.
          </p>
        </Card>

        <div className="flex min-w-0 flex-col gap-4">
          <Card className="p-5" id="api">
            <CardTitle title="API" />
            <div className="mt-4 flex flex-col gap-4">
              <Endpoint
                path="/api/v1/hubs.json"
                example={`curl "${base}/api/v1/hubs.json?status=open&megawatt=true"`}
              >
                The list, with the filters below.
              </Endpoint>
              <Endpoint
                path="/api/v1/hubs.csv"
                example={`curl -o hubs.csv "${base}/api/v1/hubs.csv?state=${state}&access=any-truck,reservation"`}
              >
                The same list as a spreadsheet, with the same filters.
              </Endpoint>
              <Endpoint path="/api/v1/hubs.geojson" example={`curl "${base}/api/v1/hubs.geojson"`}>
                The same list as map features. A hub with no point yet has no geometry.
              </Endpoint>
              <Endpoint path="/api/v1/hubs/{slug}.json" example={`curl ${base}/api/v1/hubs/${example}.json`}>
                One hub.
              </Endpoint>
              <Endpoint path="/api/v1/summary.json" example={`curl ${base}/api/v1/summary.json`}>
                The list in counts.
              </Endpoint>
            </div>
            <div className="mt-5 border-t border-line pt-4" id="filters">
              <h3 className="font-medium">Filters for the list</h3>
              <div className="mt-2 overflow-x-auto">
                <table className="w-full border-collapse text-left text-[0.9375rem]">
                  <caption className="sr-only">
                    The filters the list endpoints take, and the values each accepts.
                  </caption>
                  <thead>
                    <tr className="note border-b border-line-strong">
                      <th scope="col" className="py-2 pr-4 font-normal">
                        Filter
                      </th>
                      <th scope="col" className="py-2 font-normal">
                        Takes
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filters.map((filter) => (
                      <tr key={filter.name} className="border-b border-line align-top last:border-b-0">
                        <th scope="row" className="py-2 pr-4 font-normal whitespace-nowrap">
                          <code className={CODE}>{filter.name}</code>
                        </th>
                        <td className="py-2 text-ink-2">{filter.takes}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="note mt-2">Status and access take several values joined with commas.</p>
            </div>
            <div className="mt-5 border-t border-line pt-4 text-ink-2">
              <h3 className="font-medium text-ink">Federal station records</h3>
              <p className="mt-1">
                <code className={CODE}>/api/v1/sites.json</code>, <code className={CODE}>.csv</code> and{" "}
                <code className={CODE}>.geojson</code> serve the records the list is checked against, filtered
                by <code className={CODE}>class</code> (<Values values={QUERY_VALUES.class} />
                ), <code className={CODE}>state</code>, <code className={CODE}>status</code> and{" "}
                <code className={CODE}>access</code>.
              </p>
              <p className="mt-1">
                <code className={CODE}>/api/v1/sites/{"{id}"}.json</code> is one record and{" "}
                <code className={CODE}>/api/v1/changes.json</code> what changed each day.
              </p>
              <p className="mt-1">
                A record&rsquo;s <code className={CODE}>status</code> is{" "}
                <Values values={Object.values(STATUS_NAME)} />; the filter takes{" "}
                <Values values={QUERY_VALUES.status} />.
              </p>
            </div>
          </Card>

          <Card className="p-5" id="terms">
            <CardTitle title="Terms" />
            <p className="mt-2 text-ink-2">
              The hub facts come from the public sources linked on each hub&rsquo;s page, and are free to use
              with credit to {SITE.name}. Federal station records are public data from the{" "}
              {SITE.source.agency}.
            </p>
          </Card>
        </div>
      </div>
    </Page>
  );
}
