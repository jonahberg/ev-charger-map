import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardTitle, Page, PageHeader, Prose, Stat } from "@/components/page";
import { JsonLd } from "@/components/seo/json-ld";
import { LocatorFigure } from "@/components/site-page/locator-figure";
import { NearestList } from "@/components/site-page/nearest-list";
import { RecordSheet } from "@/components/site-page/record-sheet";
import { buttonClass } from "@/components/ui/button";
import { STATUS_LABEL, VEHICLE_CLASS_DETAIL, VEHICLE_CLASS_LABEL } from "@/lib/data/labels";
import { getTruckSites } from "@/lib/data/queries";
import { parseSiteId } from "@/lib/data/site-page";
import type { Station } from "@/lib/data/types";
import { formatDate, formatMonth, formatNumber, formatPower } from "@/lib/format";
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

/** "1.2 MW" -> ["1.2", "MW"]; "Not reported" stays whole. */
function powerParts(kw: number): { value: string; unit?: string } {
  if (!kw) return { value: formatPower(kw) };
  const [value, unit] = formatPower(kw).split(" ");
  return { value, unit };
}

function statusCaption(station: Station): string | undefined {
  if (station.status === "E")
    return station.opened ? `Since ${formatMonth(station.opened)}` : "Opening date not reported";
  if (station.expected)
    return `${station.status === "P" ? "Expected" : "Expected to reopen"} ${formatMonth(station.expected)}`;
  return station.status === "P" ? "Permitted or under construction" : undefined;
}

export default async function SitePage({ params }: Props) {
  const { station, date, truck, reading, nearest, map } = await load(params);
  const classKey = station.vehicleClass ?? "none";
  const address = [station.street, [sitePlace(station), station.zip].filter(Boolean).join(" ")]
    .filter(Boolean)
    .join(", ");
  const power = powerParts(station.maxKw);

  return (
    <Page>
      <JsonLd data={siteJsonLd(station, date)} />

      <PageHeader
        trail={
          <span className="num">
            AFDC station {station.id}, record as of {formatDate(date, "long")}
          </span>
        }
        title={station.name}
        lede={address}
        actions={
          <>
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
            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${station.lat},${station.lng}`}
              target="_blank"
              rel="noreferrer"
              className={buttonClass("solid")}
            >
              Get directions
            </a>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          label="Vehicle class on the record"
          value={VEHICLE_CLASS_LABEL[classKey]}
          caption={
            classKey === "none"
              ? CLASS_LINE.none
              : `${VEHICLE_CLASS_DETAIL[classKey]}. ${CLASS_LINE[classKey]}`
          }
          tone={classKey === "HD" ? "hd" : classKey === "MD" ? "md" : undefined}
        />
        <Stat
          label="Fast ports"
          value={formatNumber(station.ports)}
          caption={station.portGroups.length > 0 ? "As the record lists them" : "Power not reported"}
        />
        <Stat label="Top power" value={power.value} unit={power.unit} caption="The highest rated port" />
        <Stat label="Status" value={STATUS_LABEL[station.status]} caption={statusCaption(station)} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,28rem)]">
        <div className="flex min-w-0 flex-col gap-4">
          <Card id="record">
            <CardTitle
              className="p-5 pb-4"
              title="What the federal record says"
              description={`The federal record as of ${formatDate(date, "long")}, field by field.`}
            />
            <RecordSheet site={station} />
          </Card>

          <Card id="reading" className="flex flex-1 flex-col p-5">
            <CardTitle title="What to make of this record" />
            <Prose size="body" className="mt-4">
              {reading.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </Prose>
            <p className="mt-auto pt-6">
              <Link
                href="/methodology#classes"
                className="font-medium underline decoration-ink-3 underline-offset-4 hover:decoration-ink"
              >
                How ChargeFleet reads the vehicle class
              </Link>
            </p>
          </Card>
        </div>

        <aside className="flex min-w-0 flex-col gap-4" aria-label="Location">
          {map ? (
            <LocatorFigure map={map} siteClass={station.vehicleClass} siteName={station.name} />
          ) : (
            <Card className="p-5">
              <p className="text-ink-2">
                No locator map: the record&rsquo;s state, {station.state}, is not one the map draws.
              </p>
            </Card>
          )}
          <Card className="flex-1">
            <CardTitle
              className="p-5 pb-4"
              title="Nearest public truck sites"
              description="By straight-line distance, not by road."
            />
            <NearestList sites={nearest} />
          </Card>
        </aside>
      </div>

      <Card id="report" className="p-5">
        <CardTitle title="Report a problem with this record" />
        <div className="mt-4 grid gap-x-10 md:grid-cols-2">
          <Prose size="body" className="text-ink-2">
            <p>
              The record belongs to the Department of Energy, so corrections go to AFDC, not to ChargeFleet.
              Use the{" "}
              <a href={afdcReportUrl(station.id)} target="_blank" rel="noreferrer">
                &ldquo;Report a change&rdquo; form for station {station.id}
              </a>{" "}
              on the Station Locator. AFDC says it confirms the details before it changes a record, so a
              correction can take a while to appear. ChargeFleet shows it once it reads the updated record.
            </p>
          </Prose>
          <Prose size="body" className="text-ink-2 max-md:mt-4">
            <p>
              If something on this page is wrong but the federal record is right, please{" "}
              <a href={`${SITE.repo}/issues`}>open an issue on GitHub</a>. This page reflects the record as of{" "}
              {formatDate(date, "long")}.
            </p>
          </Prose>
        </div>
      </Card>
    </Page>
  );
}
