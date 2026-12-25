import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Fragment, Suspense } from "react";
import { chargerTerms, HubChargers } from "@/components/hubs/hub-chargers";
import { hubCitation, hubDescription, hubLocation, hubWebPage } from "@/components/hubs/hub-reference";
import { NoTrailersFlag } from "@/components/hubs/no-trailers";
import { CELL, HEAD, STACK_ROW, STACK_TABLE } from "@/components/hubs/hub-table";
import { hubSentence, mapsUrl } from "@/components/hubs/hub-words";
import { Card, CardTitle, Page, PageHeader } from "@/components/page";
import { JsonLd } from "@/components/seo/json-ld";
import { Term, withTerms } from "@/components/shell/term";
import { buttonClass } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { Lamp } from "@/components/ui/lamps";
import { cx } from "@/lib/cx";
import { STATE_NAMES } from "@/lib/data/labels";
import { formatDate } from "@/lib/format";
import { federalFallback, recordWords, stationUrl } from "@/lib/hubs/federal-detail";
import { ACCESS_LABEL, STATUS_LABEL } from "@/lib/hubs/labels";
import { distanceText, nearbyHubs } from "@/lib/hubs/nearby";
import {
  federalAsOf,
  getCheckedDate,
  getFederalRecords,
  getHub,
  getHubs,
  getHubSlugs,
} from "@/lib/hubs/queries";
import { noTrailers } from "@/lib/hubs/stats";
import type { HubSourceKind } from "@/lib/hubs/types";
import { EMPTY_VIEW, viewHref } from "@/lib/hubs/view";
import { absoluteUrl, SITE } from "@/lib/site";

/*
 * Every hub is prerendered. `ensureStatic = "navigation"` makes a request for
 * an unknown slug wait for the finished page, so it gets a real 404.
 */
export const ensureStatic = "navigation";

export async function generateStaticParams() {
  return (await getHubSlugs()).map((slug) => ({ slug }));
}

type Props = { params: Promise<{ slug: string }> };

async function load(params: Props["params"]) {
  const hub = await getHub((await params).slug);
  if (!hub) notFound();
  return hub;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const hub = await load(params);
  const { place } = hubLocation(hub);
  const area = hub.name.toLowerCase().includes(hub.city.toLowerCase()) ? hub.state : place;
  const title = `${hub.name}, ${area}`;
  const description = hubDescription(hub);
  const canonical = `/hubs/${hub.slug}`;
  return {
    title,
    description,
    alternates: { canonical },
    openGraph: { title, description, url: canonical, siteName: SITE.name, type: "website" },
    twitter: { card: "summary_large_image", title, description },
  };
}

const LINK = "underline decoration-line-strong underline-offset-[0.2em] hover:decoration-ink";

const SOURCE_LABEL: Record<HubSourceKind, string> = {
  "operator-page": "Operator page",
  "operator-release": "Operator announcement",
  "host-release": "Host announcement",
  government: "Government",
  utility: "Utility",
  press: "Press",
};

const trail = (
  <Link href="/" className={cx(LINK, "hover:text-ink print:hidden")}>
    Hubs
  </Link>
);

/*
 * The slug is URL data, so the page reads it inside Suspense and the shell every hub link shares is the
 * trail. Each hub is still prerendered whole, since generateStaticParams names every slug.
 */
export default function HubPage({ params }: Props) {
  return (
    <Suspense
      fallback={
        <Page className="min-h-[80vh]">
          <div className="note">{trail}</div>
        </Page>
      }
    >
      <HubContent params={params} />
    </Suspense>
  );
}

/**
 * One hub: who can use it, its chargers, where it is, its sources and its
 * neighbors. For a hub not open yet whose sources give no chargers or date,
 * its reviewed federal record supplies them, marked, and joins its sources.
 */
async function HubContent({ params }: Props) {
  const hub = await load(params);
  const [hubs, federal, checked] = await Promise.all([getHubs(), getFederalRecords(), getCheckedDate()]);
  const nearby = nearbyHubs(hub, hubs);
  const facts = federal.facts[hub.slug] ?? null;
  const asOf = await federalAsOf(checked, federal.date);
  const fallback = federalFallback(hub, facts, asOf);
  // The record is a source on this page only where a figure on it comes from the record.
  const record = facts && (fallback.chargers || fallback.expected) ? facts : null;
  const sourceCount = hub.sources.length + (record ? 1 : 0);
  // Method-page words link where they first appear: the opening, then the chargers card, then the sources.
  const linkedAbove = chargerTerms(hub, fallback.chargers);
  const reported = hub.confidence === "reported";
  if (reported) linkedAbove.add("reported");
  const lede = withTerms(hubSentence(hub, fallback.expected), linkedAbove);
  const { address, coordinates, place } = hubLocation(hub);
  const mapLabel = address || coordinates ? "Open in Maps" : "View city in Maps";
  const locationText = address ?? coordinates;
  const locationNote = [
    address ? "" : "No street address stated.",
    hub.coordsFrom === "city"
      ? `Distances use the center of ${hub.city}.`
      : hub.lat === null || hub.lng === null
        ? "No map point is available."
        : "",
  ]
    .filter(Boolean)
    .join(" ");
  const copyLabel = address ? "Copy address" : "Copy coordinates";
  const sourcesLabel = sourceCount === 1 ? "Source" : "Sources";
  // The reader's way to prices, hours, booking and contact, which the list does not hold.
  const operatorPage = hub.sources.find((source) => source.kind === "operator-page") ?? null;

  return (
    <Page>
      <JsonLd data={hubWebPage(hub, record?.records ?? [])} />
      <PageHeader
        trail={
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            {trail}
            {operatorPage ? (
              <a className={cx(LINK, "print:hidden")} href="#sources">
                {sourcesLabel}
              </a>
            ) : null}
            <span>
              Hub checked <time dateTime={hub.checked}>{formatDate(hub.checked, "long")}</time>
            </span>
          </div>
        }
        title={
          <>
            {hub.name}
            {reported ? (
              <span className="ml-3 inline-block border border-line-strong px-2 align-middle text-sm leading-[1.6] font-normal tracking-normal text-ink-2">
                <Term id="reported">Reported</Term>
              </span>
            ) : null}
          </>
        }
        lede={lede}
        actions={
          <>
            <a href={operatorPage?.url ?? "#sources"} className={cx(buttonClass("solid"), "print:hidden")}>
              {operatorPage ? "Operator’s page" : `View ${sourcesLabel.toLowerCase()}`}
            </a>
            <CopyButton
              text={absoluteUrl(`/hubs/${hub.slug}`)}
              label="Copy link to this hub"
              caption="Copy link"
              className="min-h-10 print:hidden"
              manualFallback
            />
          </>
        }
      />

      <div className="grid gap-4 md:grid-cols-2 print:break-inside-avoid">
        <Card className="p-5">
          <CardTitle title="Who can use it" />
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
            <p className={cx("text-xl font-medium", hub.access === "any-truck" && "text-hd")}>
              {ACCESS_LABEL[hub.access]}
            </p>
            {noTrailers(hub) ? <NoTrailersFlag className="text-sm" /> : null}
          </div>
          {hub.accessNote ? (
            <p className="mt-2 max-w-[60ch] text-ink-2">
              <q>{hub.accessNote}</q>
            </p>
          ) : null}
        </Card>

        <Card className="p-5">
          <CardTitle title={hub.status === "open" ? "Chargers" : "Planned chargers"} />
          <div className="mt-3">
            <HubChargers
              hub={hub}
              record={facts && fallback.chargers ? { words: fallback.chargers, count: facts.chargers } : null}
            />
          </div>
        </Card>

        <Card className="flex flex-wrap items-center justify-between gap-4 p-5 md:col-span-2">
          <div className="min-w-0 flex-1 basis-64">
            <CardTitle title="Location" />
            <p className="mt-1">{address ?? place}</p>
            {hub.host ? <p className="text-ink-2">Hosted by {hub.host}</p> : null}
            {!address && coordinates ? <p className="num text-ink-2">{coordinates}</p> : null}
            {locationNote ? <p className="note mt-1">{locationNote}</p> : null}
          </div>
          <div className="flex min-w-0 flex-wrap items-center gap-2.5 print:hidden">
            {locationText ? (
              <CopyButton text={locationText} label={copyLabel} caption={copyLabel} className="min-h-10" />
            ) : null}
            <a href={mapsUrl(hub)} className={buttonClass("outline")}>
              {mapLabel}
            </a>
          </div>
        </Card>
      </div>

      <Card id="sources">
        <CardTitle
          className="items-center px-5 py-4"
          title={sourcesLabel}
          actions={
            <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 print:hidden">
              <a
                href={`/api/v1/hubs/${hub.slug}.json`}
                download={`${hub.slug}.json`}
                className={cx(LINK, "note")}
              >
                Download JSON
              </a>
              <CopyButton
                text={hubCitation(hub)}
                caption="Copy citation"
                label="Copy citation for this hub"
                className="min-h-10"
                manualFallback
              />
            </div>
          }
        />
        <p className="note hidden px-5 pb-3 wrap-anywhere print:block">{hubCitation(hub)}</p>
        <table className="w-full table-fixed border-collapse border-t border-line-strong text-left max-md:block">
          <thead className="sr-only">
            <tr>
              <th scope="col">Publisher and dates</th>
              <th scope="col">What it says</th>
            </tr>
          </thead>
          <tbody className="max-md:block">
            {hub.sources.map((source) => (
              <tr key={`${source.url}-${source.supports}`} className={STACK_ROW}>
                <th scope="row" className={SOURCE_HEAD}>
                  <a href={source.url} className={LINK}>
                    {source.publisher}
                  </a>
                  <span className="note mt-1 block font-normal">{SOURCE_LABEL[source.kind]}</span>
                  <SourceDates published={source.published} read={source.read} />
                </th>
                <td className={SOURCE_WORDS}>
                  <q cite={source.url}>{source.quote}</q>
                </td>
              </tr>
            ))}
            {record ? (
              <tr className={STACK_ROW}>
                <th scope="row" className={SOURCE_HEAD}>
                  {record.records.length === 1 ? (
                    <a href={stationUrl(record.records[0].id)} className={LINK}>
                      {SITE.source.agency} station record
                    </a>
                  ) : (
                    <>
                      {SITE.source.agency} station records
                      <span className="note block font-normal">
                        {record.records.map((entry, index) => (
                          <Fragment key={entry.id}>
                            {index > 0 ? ", " : null}
                            <a href={stationUrl(entry.id)} className={LINK}>
                              {entry.id}
                            </a>
                          </Fragment>
                        ))}
                      </span>
                    </>
                  )}
                  <SourceDates published={null} read={federal.date} />
                </th>
                <td className={SOURCE_WORDS}>{withTerms(recordWords(record.records, asOf), linkedAbove)}</td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </Card>

      <Card>
        <CardTitle
          className="px-5 pt-5"
          title="Nearby hubs"
          actions={
            <Link
              className={cx(LINK, "note print:hidden")}
              href={viewHref({ ...EMPTY_VIEW, show: "all", state: hub.state })}
            >
              All hubs in {STATE_NAMES[hub.state] ?? hub.state}
            </Link>
          }
        />
        {nearby.length ? (
          <>
            <table className={cx(STACK_TABLE, "mt-3")}>
              <thead className="max-md:sr-only">
                <tr className="note text-left">
                  <th scope="col" className={cx(HEAD, "pl-5")}>
                    Hub
                  </th>
                  <th scope="col" className={HEAD}>
                    Who can use it
                  </th>
                  <th scope="col" className={cx(HEAD, "pr-5 text-right")}>
                    Straight-line distance
                  </th>
                </tr>
              </thead>
              <tbody className="max-md:block">
                {nearby.map(({ hub: other, miles, approximate, sameTown }) => (
                  <tr key={other.slug} className={STACK_ROW}>
                    <th
                      scope="row"
                      className="py-3 pr-3 pl-5 text-left align-top font-medium max-md:col-span-2 max-md:p-0"
                    >
                      <div className="flex items-baseline gap-2">
                        <Lamp kind={other.status === "open" ? "hd" : "hd-planned"} />
                        <Link href={`/hubs/${other.slug}`} className={LINK}>
                          {other.name}
                        </Link>
                      </div>
                      <span className="note block pl-[1.125rem] font-normal">
                        {other.city}, {other.state}.{" "}
                        {withTerms(
                          `${STATUS_LABEL[other.status]}${other.confidence === "reported" ? ", reported" : ""}.`,
                          linkedAbove,
                        )}
                      </span>
                    </th>
                    <td data-label="Who can use it" className={cx(CELL, "text-ink-2")}>
                      {ACCESS_LABEL[other.access]}
                      {noTrailers(other) ? <NoTrailersFlag /> : null}
                    </td>
                    <td
                      data-label="Straight-line distance"
                      className={cx(CELL, "num text-ink-2 md:pr-5 md:text-right")}
                    >
                      {distanceText({ miles, approximate, sameTown })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        ) : (
          <p className="px-5 pt-3 pb-5 text-ink-2">
            {hub.lat === null ? "With no map point, it has no distances." : "No other hub has a map point."}
          </p>
        )}
      </Card>
    </Page>
  );
}

const SOURCE_HEAD =
  "px-5 py-4 align-top text-left font-medium [overflow-wrap:anywhere] md:w-[32%] max-md:col-span-2 max-md:p-0";
const SOURCE_WORDS = "py-4 pr-5 align-top text-ink-2 [overflow-wrap:anywhere] max-md:col-span-2 max-md:p-0";

function SourceDates({ published, read }: { published: string | null; read: string }) {
  return (
    <span className="note num mt-1 flex flex-wrap gap-x-4 gap-y-1 font-normal md:flex-col">
      {published ? (
        <span>
          Published <time dateTime={published}>{formatDate(published, "long")}</time>
        </span>
      ) : null}
      <span>
        Read <time dateTime={read}>{formatDate(read, "long")}</time>
      </span>
    </span>
  );
}
