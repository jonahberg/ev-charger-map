import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { HubChargers } from "@/components/hubs/hub-chargers";
import { HubFederal } from "@/components/hubs/hub-federal";
import { CELL, HEAD, STACK_ROW, STACK_TABLE } from "@/components/hubs/hub-table";
import { hubSentence, mapsUrl } from "@/components/hubs/hub-words";
import { Card, CardTitle, Page, PageHeader } from "@/components/page";
import { cx } from "@/lib/cx";
import { formatDate } from "@/lib/format";
import { hubTitle } from "@/lib/hubs/filter";
import { ACCESS_LABEL, STATUS_LABEL } from "@/lib/hubs/labels";
import { distanceText, nearbyHubs } from "@/lib/hubs/nearby";
import { getHub, getHubFederal, getHubs, getHubSlugs } from "@/lib/hubs/queries";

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
    title: `${hubTitle(hub)}, ${hub.city}, ${hub.state}`,
    description: hubSentence(hub),
    alternates: { canonical: `/hubs/${hub.slug}` },
  };
}

const LINK = "underline decoration-line-strong underline-offset-[0.2em] hover:decoration-ink";

/** One hub: who can use it, its chargers, where it is, its sources, its federal record and its neighbors. */
export default async function HubPage({ params }: Props) {
  const hub = await load(params);
  const [hubs, federal] = await Promise.all([getHubs(), getHubFederal(hub.slug)]);
  const nearby = nearbyHubs(hub, hubs);

  return (
    <Page>
      <PageHeader
        trail={
          <Link href="/" className="hover:text-ink">
            Hubs
          </Link>
        }
        title={hubTitle(hub)}
        lede={hubSentence(hub)}
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <CardTitle title="Who can use it" />
          <p className="mt-3 text-lg font-medium">{ACCESS_LABEL[hub.access]}</p>
          {hub.accessNote ? <p className="mt-1.5 max-w-[60ch] text-ink-2">{hub.accessNote}</p> : null}
        </Card>

        <Card className="p-5">
          <CardTitle title="Chargers" />
          <div className="mt-3">
            <HubChargers hub={hub} />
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

        <Card className="p-5">
          <CardTitle title="Federal record" />
          <div className="mt-3">
            <HubFederal label={federal} />
          </div>
        </Card>
      </div>

      <Card>
        <CardTitle
          className="px-5 pt-5"
          title={hub.sources.length === 1 ? "Source" : "Sources"}
          description={hub.confidence === "reported" ? "Reported: no operator page confirms it." : undefined}
        />
        <table className={cx(STACK_TABLE, "mt-3")}>
          <thead className="max-md:sr-only">
            <tr className="note text-left">
              <th scope="col" className={cx(HEAD, "pl-5")}>
                Publisher
              </th>
              <th scope="col" className={HEAD}>
                Read
              </th>
              <th scope="col" className={cx(HEAD, "pr-5")}>
                Quoted words
              </th>
            </tr>
          </thead>
          <tbody className="max-md:block">
            {hub.sources.map((source) => (
              <tr key={`${source.url}-${source.supports}`} className={STACK_ROW}>
                <th scope="row" className="py-3 pr-3 pl-5 text-left align-top font-medium max-md:p-0">
                  <a href={source.url} className={LINK}>
                    {source.publisher}
                  </a>
                </th>
                <td data-label="Read" className={cx(CELL, "whitespace-nowrap text-ink-2")}>
                  <time dateTime={source.read} className="num">
                    {formatDate(source.read, "long")}
                  </time>
                </td>
                <td
                  data-label="Quoted words"
                  className={cx(CELL, "max-w-[62ch] text-ink-2 md:pr-5 max-md:col-span-2")}
                >
                  <q>{source.quote}</q>
                </td>
              </tr>
            ))}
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
                  <th scope="col" className={cx(HEAD, "pr-5 text-right")}>
                    Straight-line distance
                  </th>
                </tr>
              </thead>
              <tbody className="max-md:block">
                {nearby.map(({ hub: other, miles, approximate }) => (
                  <tr key={other.slug} className={STACK_ROW}>
                    <th scope="row" className="py-3 pr-3 pl-5 text-left align-top font-medium max-md:p-0">
                      <Link href={`/hubs/${other.slug}`} className={LINK}>
                        {hubTitle(other)}
                      </Link>
                      <span className="note block font-normal">
                        {other.city}, {other.state}. {STATUS_LABEL[other.status]}.
                      </span>
                    </th>
                    <td
                      data-label="Straight-line distance"
                      className={cx(CELL, "num text-ink-2 md:pr-5 md:text-right")}
                    >
                      {distanceText({ miles, approximate })}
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
