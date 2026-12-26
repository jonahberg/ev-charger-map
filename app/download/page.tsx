import type { Metadata } from "next";
import type { ReactNode } from "react";
import { CODE, Endpoint } from "@/components/download/endpoint";
import { withTerms } from "@/components/shell/term";
import { Card, CardTitle, Page, PageHeader } from "@/components/page";
import { DatasetJsonLd } from "@/components/seo/dataset-json-ld";
import { buttonClass } from "@/components/ui/button";
import {
  fileSentence,
  HUB_CSV_COLUMNS,
  HUB_QUERY_PARAMS,
  HUB_QUERY_VALUES,
  type HubQueryParam,
} from "@/lib/hubs/export";
import { getCheckedDate, getHubs } from "@/lib/hubs/queries";
import { NEAR_MILES } from "@/lib/hubs/places";
import { placeId } from "@/lib/hubs/routes";
import { hubCounts } from "@/lib/hubs/stats";
import type { Hub } from "@/lib/hubs/types";
import { absoluteUrl, SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Download the list",
  description:
    "Download U.S. truck charging hubs as CSV, JSON or GeoJSON, or filter by access, charger power and location with the read-only API.",
  alternates: { canonical: "/download" },
};

const FILES = [
  { format: "CSV", path: "/api/v1/hubs.csv", extension: "csv" },
  { format: "JSON", path: "/api/v1/hubs.json", extension: "json" },
  { format: "GeoJSON", path: "/api/v1/hubs.geojson", extension: "geojson" },
] as const;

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
  const state = mostCommon(hubs, (hub) => hub.state);
  const operator = mostCommon(hubs, (hub) => hub.operator);
  const near = mostCommon(hubs, (hub) => placeId(hub.city, hub.state));
  const such = (value: string | null) =>
    value ? (
      <>
        , such as <code className={CODE}>{value}</code>
      </>
    ) : null;
  // Terms /method explains link there the first time they appear.
  const seen = new Set<string>();
  const lede = withTerms(fileSentence(hubCounts(hubs)), seen);
  // One line per parameter the list takes, in its order; a parameter added to the API without a line here
  // fails the typecheck.
  const takes: Record<HubQueryParam, ReactNode> = {
    confirmed: (
      <>
        Use <code className={CODE}>true</code> for operator or host confirmation and{" "}
        <code className={CODE}>false</code> for reported hubs.
      </>
    ),
    status: <Values values={statuses} />,
    access: <Values values={access} />,
    state: <>A two-letter code{such(state)}</>,
    operator: <>The operator&rsquo;s name{such(operator)}</>,
    megawatt: (
      <>
        Use <code className={CODE}>true</code> for{" "}
        {withTerms("hubs with an MCS plug or a Tesla Megacharger.", seen)}
      </>
    ),
    megawatt_tesla_only: (
      <>
        Combine <code className={CODE}>false</code> with <code className={CODE}>megawatt=true</code> to find
        MCS chargers available to other makes.
      </>
    ),
    pull_through: (
      <>
        Use <code className={CODE}>true</code> for {withTerms("hubs with pull-through lanes.", seen)}
      </>
    ),
    min_kw: (
      <>
        Minimum charger power in kW, such as <code className={CODE}>350</code>. Excludes hubs with no stated
        power.
      </>
    ),
    near: (
      <>
        Enter a city or town with its state{such(near)}. Returns hubs within {NEAR_MILES} straight-line miles,
        nearest first.
      </>
    ),
  };
  const filters = HUB_QUERY_PARAMS.map((name) => ({ name, takes: takes[name] }));

  return (
    <Page>
      <DatasetJsonLd />
      <PageHeader title="Download the list" lede={lede} />

      <div className="grid grid-cols-3 gap-2 sm:flex sm:flex-wrap sm:gap-2.5">
        {FILES.map((file, index) => (
          <a
            key={file.format}
            href={file.path}
            download={`chargefleet-hubs-${checked}.${file.extension}`}
            className={`${buttonClass(index === 0 ? "solid" : "outline")} min-w-0 max-sm:px-1!`}
          >
            <span className="max-sm:sr-only">Download </span>
            {file.format}
          </a>
        ))}
      </div>

      <nav
        aria-label="Download guide"
        className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-ink-2 [&_a]:underline [&_a]:decoration-line-strong [&_a:hover]:text-ink"
      >
        <a href="#fields">CSV fields</a>
        <a href="#api">API examples</a>
        <a href="#filters">Filters</a>
        <a href="#terms">Credit</a>
      </nav>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card className="p-5" id="fields">
          <CardTitle title="CSV fields" />
          <div className="mt-3 overflow-x-auto">
            <table className="w-full border-collapse text-left text-[0.9375rem] max-sm:block max-sm:[&_tbody]:block max-sm:[&_thead]:sr-only max-sm:[&_tr]:grid max-sm:[&_tr]:gap-1 max-sm:[&_tr]:py-3 max-sm:[&_td]:py-0 max-sm:[&_th]:py-0">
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
                    <td className="py-2 text-ink-2 wrap-anywhere">{column.meaning}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="note mt-3">
            JSON and GeoJSON include source excerpts and use camel case, such as{" "}
            <code className={CODE}>topKw</code>.
          </p>
        </Card>

        <div className="flex min-w-0 flex-col gap-4">
          <Card className="p-5" id="api">
            <CardTitle title="API examples" />
            <div className="mt-4 flex flex-col gap-4">
              <Endpoint
                path="/api/v1/hubs.json"
                example={`curl "${base}/api/v1/hubs.json?status=open&megawatt=true"`}
              >
                Hub records with source links and excerpts.
              </Endpoint>
              <Endpoint
                path="/api/v1/hubs.csv"
                example={`curl -o hubs.csv "${base}/api/v1/hubs.csv?${state ? `state=${state}&` : ""}status=open&min_kw=350"`}
              >
                One row per hub, ready for a spreadsheet.
              </Endpoint>
              <Endpoint path="/api/v1/hubs.geojson" example={`curl "${base}/api/v1/hubs.geojson"`}>
                One feature per hub. Geometry is null when the location is unknown.
              </Endpoint>
              <Endpoint path="/api/v1/hubs/{slug}.json" example={`curl ${base}/api/v1/hubs/${example}.json`}>
                One hub by its unique ID.
              </Endpoint>
              <Endpoint path="/api/v1/summary.json" example={`curl ${base}/api/v1/summary.json`}>
                Hub counts by status, access and confirmation.
              </Endpoint>
            </div>
            <div className="mt-5 scroll-mt-6 border-t border-line pt-4" id="filters">
              <h3 className="font-medium">API filters</h3>
              <div className="mt-2 overflow-x-auto">
                <table className="w-full border-collapse text-left text-[0.9375rem] max-sm:block max-sm:[&_tbody]:block max-sm:[&_thead]:sr-only max-sm:[&_tr]:grid max-sm:[&_tr]:gap-1 max-sm:[&_tr]:py-3 max-sm:[&_td]:py-0 max-sm:[&_th]:py-0">
                  <caption className="sr-only">
                    The filters the list endpoints take, and the values each accepts.
                  </caption>
                  <thead>
                    <tr className="note border-b border-line-strong">
                      <th scope="col" className="py-2 pr-4 font-normal">
                        Filter
                      </th>
                      <th scope="col" className="py-2 font-normal">
                        Accepted values
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filters.map((filter) => (
                      <tr key={filter.name} className="border-b border-line align-top last:border-b-0">
                        <th scope="row" className="py-2 pr-4 font-normal whitespace-nowrap">
                          <code className={CODE}>{filter.name}</code>
                        </th>
                        <td className="py-2 text-ink-2 wrap-anywhere">{filter.takes}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="note mt-2">Separate multiple status or access values with commas.</p>
            </div>
          </Card>

          <Card className="p-5" id="terms">
            <CardTitle title="How to credit the data" />
            <p className="mt-2 text-ink-2">
              You can use the hub data for free with credit to {SITE.name}. Federal station records come from
              the {SITE.source.agency}&rsquo;s{" "}
              <a
                href={SITE.source.url}
                className="underline decoration-line-strong underline-offset-[0.2em] hover:decoration-ink"
              >
                {SITE.source.name}
              </a>
              .
            </p>
          </Card>
        </div>
      </div>
    </Page>
  );
}
