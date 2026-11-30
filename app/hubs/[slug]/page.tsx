import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Fragment, Suspense } from "react";
import { chargerTerms, HubChargers } from "@/components/hubs/hub-chargers";
import { NoTrailersFlag } from "@/components/hubs/no-trailers";
import { CELL, HEAD, STACK_ROW, STACK_TABLE } from "@/components/hubs/hub-table";
import { hubSentence, mapsUrl } from "@/components/hubs/hub-words";
import { Card, CardTitle, Page, PageHeader } from "@/components/page";
import { withTerms } from "@/components/shell/term";
import { cx } from "@/lib/cx";
import { formatDate } from "@/lib/format";
import { federalFallback, recordWords, stationUrl } from "@/lib/hubs/federal-detail";
import { ACCESS_LABEL, STATUS_LABEL } from "@/lib/hubs/labels";
import { distanceText, nearbyHubs } from "@/lib/hubs/nearby";
import { getCheckedDate, getFederalRecords, getHub, getHubs, getHubSlugs } from "@/lib/hubs/queries";
import { noTrailers } from "@/lib/hubs/stats";
import { SITE } from "@/lib/site";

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
  return {
    title: `${hub.name}, ${hub.city}, ${hub.state}`,
    description: hubSentence(hub),
    alternates: { canonical: `/hubs/${hub.slug}` },
  };
}

const LINK = "underline decoration-line-strong underline-offset-[0.2em] hover:decoration-ink";

const trail = (
  <Link href="/" className="hover:text-ink">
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
  const fallback = federalFallback(hub, facts, checked);
  // The record is a source on this page only where a figure on it comes from the record.
  const record = facts && (fallback.chargers || fallback.expected) ? facts : null;
  const sourceCount = hub.sources.length + (record ? 1 : 0);
  // Method-page words link where they first appear: the opening, then the chargers card, then the sources.
  const linkedAbove = chargerTerms(hub, fallback.chargers);
  const lede = withTerms(hubSentence(hub, fallback.expected), linkedAbove);
  // The reader's way to prices, hours, booking and contact, which the list does not hold.
  const operatorPage = hub.sources.find((source) => source.kind === "operator-page") ?? null;

  return (
    <Page>
      <PageHeader
        trail={trail}
        title={
          <>
            {hub.name}
            {hub.confidence === "reported" ? (
              <span className="ml-3 inline-block border border-line-strong px-2 align-middle text-sm leading-[1.6] font-normal tracking-normal text-ink-2">
                Reported
              </span>
            ) : null}
          </>
        }
        lede={lede}
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <CardTitle title="Who can use it" />
          <p className="mt-3 text-lg font-medium">{ACCESS_LABEL[hub.access]}</p>
          {noTrailers(hub) ? <NoTrailersFlag className="text-sm" /> : null}
          {hub.accessNote ? (
            <p className="mt-1.5 max-w-[60ch] text-ink-2">
              <q>{hub.accessNote}</q>
            </p>
          ) : null}
          {operatorPage ? (
            <p className="mt-3">
              <a href={operatorPage.url} className={LINK}>
                Operator&rsquo;s page
              </a>
            </p>
          ) : null}
        </Card>

        {/* The chargers card runs down beside the other two, so the grid has no gap. */}
        <Card className="p-5 lg:row-span-2">
          <CardTitle title="Chargers" />
          <div className="mt-3">
            <HubChargers
              hub={hub}
              record={facts && fallback.chargers ? { words: fallback.chargers, count: facts.chargers } : null}
            />
          </div>
        </Card>

        <Card className="p-5">
          <CardTitle title="Where" />
          <p className="mt-3">
            {hub.street ?? "No street address stated"}
            <span className="block text-ink-2">
              {hub.city}, {hub.state}
              {hub.host ? `. Host: ${hub.host}` : ""}
            </span>
          </p>
          <p className="mt-3">
            <a href={mapsUrl(hub)} className={LINK}>
              Open in a maps app
            </a>
          </p>
          {hub.coordsFrom === "city" ? (
            <p className="note mt-3">Its map point is the center of {hub.city}, not its address.</p>
          ) : hub.lat === null ? (
            <p className="note mt-3">It has no map point yet, so it is not on the map.</p>
          ) : null}
        </Card>
      </div>

      <Card>
        <CardTitle className="px-5 pt-5" title={sourceCount === 1 ? "Source" : "Sources"} />
        <table className={cx(STACK_TABLE, "mt-3")}>
          <thead className="max-md:sr-only">
            <tr className="note text-left">
              <th scope="col" className={cx(HEAD, "pl-5")}>
                Publisher
              </th>
              <th scope="col" className={HEAD}>
                Published
              </th>
              <th scope="col" className={HEAD}>
                Read
              </th>
              <th scope="col" className={cx(HEAD, "pr-5")}>
                What it says
              </th>
            </tr>
          </thead>
          <tbody className="max-md:block">
            {hub.sources.map((source) => (
              <tr key={`${source.url}-${source.supports}`} className={STACK_ROW}>
                <th
                  scope="row"
                  className="py-3 pr-3 pl-5 text-left align-top font-medium max-md:col-span-2 max-md:p-0"
                >
                  <a href={source.url} className={LINK}>
                    {source.publisher}
                  </a>
                </th>
                <td
                  data-label={source.published ? "Published" : undefined}
                  className={cx(CELL, "whitespace-nowrap text-ink-2", !source.published && "max-md:hidden")}
                >
                  {source.published ? (
                    <time dateTime={source.published} className="num">
                      {formatDate(source.published, "long")}
                    </time>
                  ) : null}
                </td>
                <td data-label="Read" className={cx(CELL, "whitespace-nowrap text-ink-2")}>
                  <time dateTime={source.read} className="num">
                    {formatDate(source.read, "long")}
                  </time>
                </td>
                <td
                  data-label="What it says"
                  className={cx(CELL, "max-w-[62ch] text-ink-2 md:pr-5 max-md:col-span-2")}
                >
                  <q>{source.quote}</q>
                </td>
              </tr>
            ))}
            {record ? (
              // A record, not a quote: what it says in plain words, read from the snapshot of that date.
              <tr className={STACK_ROW}>
                <th
                  scope="row"
                  className="py-3 pr-3 pl-5 text-left align-top font-medium max-md:col-span-2 max-md:p-0"
                >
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
                </th>
                <td className={cx(CELL, "max-md:hidden")} />
                <td data-label="Read" className={cx(CELL, "whitespace-nowrap text-ink-2")}>
                  <time dateTime={federal.date} className="num">
                    {formatDate(federal.date, "long")}
                  </time>
                </td>
                <td
                  data-label="What it says"
                  className={cx(CELL, "max-w-[62ch] text-ink-2 md:pr-5 max-md:col-span-2")}
                >
                  {withTerms(recordWords(record.records, checked), linkedAbove)}
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </Card>

      <Card>
        <CardTitle className="px-5 pt-5" title="Nearby hubs" />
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
                      <Link href={`/hubs/${other.slug}`} className={LINK}>
                        {other.name}
                      </Link>
                      <span className="note block font-normal">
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
