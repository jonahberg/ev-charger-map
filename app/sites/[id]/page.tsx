import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Page, PageHeader, Prose, Section } from "@/components/page";
import { JsonLd } from "@/components/seo/json-ld";
import { ClassMark } from "@/components/site-page/class-mark";
import { LocatorFigure } from "@/components/site-page/locator-figure";
import { NearestList } from "@/components/site-page/nearest-list";
import { RecordSheet } from "@/components/site-page/record-sheet";
import { buttonClass } from "@/components/ui/button";
import { VEHICLE_CLASS_DETAIL, VEHICLE_CLASS_LABEL } from "@/lib/data/labels";
import { getTruckSites } from "@/lib/data/queries";
import { parseSiteId } from "@/lib/data/site-page";
import { hasMegawatt } from "@/lib/data/stats";
import { formatDate } from "@/lib/format";
import { afdcRecordUrl, afdcReportUrl, siteDescription, siteJsonLd, sitePlace } from "@/lib/seo";
import { SITE } from "@/lib/site";
import { getSitePage } from "./data";

/*
 * Every site has a page. The public truck sites are prerendered; any other id
 * is rendered on its first request and stored. `ensureStatic = "navigation"`
 * makes that first request wait for the finished page instead of streaming a
 * fallback, so an id with no record gets a real 404 status.
 */
export const ensureStatic = "navigation";

export async function generateStaticParams() {
  const sites = await getTruckSites();
  return sites.map((site) => ({ id: String(site.id) }));
}

type Props = { params: Promise<{ id: string }> };

async function load(params: Props["params"]) {
  const id = parseSiteId((await params).id);
  if (id === null) notFound();
  const data = await getSitePage(id);
  if (!data) notFound();
  return data;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { station } = await load(params);
  const title = `${station.name}, ${sitePlace(station)}`;
  const description = siteDescription(station);
  return {
    title,
    description,
    alternates: { canonical: `/sites/${station.id}` },
    openGraph: { type: "website", siteName: SITE.name, url: `/sites/${station.id}`, title, description },
    twitter: { card: "summary_large_image", title, description },
  };
}

const CLASS_LINE = {
  HD: "Federal records say a heavy-duty truck can physically reach this site.",
  MD: "Federal records say a medium-duty truck can physically reach this site.",
  LD: "Federal records say nothing larger can physically reach this site.",
  none: "The federal record does not say what size of vehicle can reach this site.",
} as const;

export default async function SitePage({ params }: Props) {
  const { station, date, truck, reading, nearest, map } = await load(params);
  const classKey = station.vehicleClass ?? "none";
  const address = [station.street, [sitePlace(station), station.zip].filter(Boolean).join(" ")]
    .filter(Boolean)
    .join(", ");

  return (
    <Page>
      <JsonLd data={siteJsonLd(station, date)} />

      <div className="mt-8 border border-line-strong bg-panel px-6 pb-8 sm:mt-10 sm:px-10">
        <div className="note flex flex-wrap justify-between gap-x-6 gap-y-1 border-b border-line pt-4 pb-3 text-ink-3">
          <span className="num">AFDC station {station.id}</span>
          <span className="num">As of {date}</span>
        </div>
        <PageHeader title={station.name} lede={address}>
          <p className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-1 text-lg">
            <span className="flex items-center gap-2.5 font-medium">
              <ClassMark vehicleClass={station.vehicleClass} megawatt={hasMegawatt(station)} />
              {VEHICLE_CLASS_LABEL[classKey]}
            </span>
            <span className="text-ink-2">
              {classKey === "none"
                ? CLASS_LINE.none
                : `${VEHICLE_CLASS_DETAIL[classKey]}. ${CLASS_LINE[classKey]}`}
            </span>
          </p>
          <div className="mt-8 flex flex-wrap gap-2">
            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${station.lat},${station.lng}`}
              target="_blank"
              rel="noreferrer"
              className={buttonClass("solid")}
            >
              Get directions
            </a>
            <a
              href={afdcRecordUrl(station.id)}
              target="_blank"
              rel="noreferrer"
              className={buttonClass("outline")}
            >
              View the federal record
            </a>
            {truck ? (
              <Link href={`/map?site=${station.id}`} className={buttonClass("outline")}>
                See it on the map
              </Link>
            ) : null}
          </div>
        </PageHeader>
      </div>

      <div className="grid gap-x-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,30rem)]">
        <div className="min-w-0">
          <Section id="record" title="What the federal record says" className="scroll-mt-6">
            <RecordSheet site={station} />
          </Section>

          <Section id="reading" title="What to make of this record">
            <Prose className="[&_p:first-child]:mt-0">
              {reading.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </Prose>
            <p className="mt-6 text-sm text-ink-2">
              <Link
                href="/methodology#classes"
                className="text-ink underline decoration-ink-3 hover:decoration-ink"
              >
                How ChargeFleet reads the vehicle class
              </Link>
            </p>
          </Section>
        </div>

        <aside className="min-w-0" aria-label="Location">
          <div className="mt-16">
            {map ? (
              <LocatorFigure
                map={map}
                number={1}
                asOf={date}
                siteClass={station.vehicleClass}
                siteName={station.name}
              />
            ) : (
              <p className="border border-line-strong p-4 text-sm text-ink-2">
                No locator map: the record&rsquo;s state, {station.state}, is not one the map draws.
              </p>
            )}
          </div>
          <h2 className="note mt-10 text-ink-3">Nearest public truck sites, straight-line distance</h2>
          <div className="mt-3">
            <NearestList sites={nearest} />
          </div>
        </aside>
      </div>

      <Section id="report" title="Report a problem with this record">
        <Prose className="[&_p:first-child]:mt-0">
          <p>
            The record belongs to the Department of Energy, so corrections go to AFDC, not to ChargeFleet. Use
            the{" "}
            <a href={afdcReportUrl(station.id)} target="_blank" rel="noreferrer">
              &ldquo;Report a change&rdquo; form for station {station.id}
            </a>{" "}
            on the Station Locator. AFDC says it confirms the details before it changes a record, so a
            correction can take a while to appear. ChargeFleet shows it once it reads the updated record.
          </p>
          <p>
            If something on this page is wrong but the federal record is right, please{" "}
            <a href={`${SITE.repo}/issues`}>open an issue on GitHub</a>. This page reflects the record as of{" "}
            {formatDate(date, "long")}.
          </p>
        </Prose>
      </Section>
    </Page>
  );
}
