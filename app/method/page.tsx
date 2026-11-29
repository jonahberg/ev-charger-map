import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Page, PageHeader, Prose, Section } from "@/components/page";
import { getSummary } from "@/lib/data/queries";
import { formatNumber } from "@/lib/format";
import { FEDERAL_LABEL, POSSIBLE_MATCH_METERS, type FederalLabelKind } from "@/lib/hubs/federal";
import { BLANKET_RULE, KIND_ORDER } from "@/lib/hubs/federal-summary";
import { ACCESS_LABEL, STATUS_LABEL } from "@/lib/hubs/labels";
import { getBlanketNetworks, getHubs } from "@/lib/hubs/queries";
import { countHubs } from "@/lib/hubs/stats";
import type { HubAccess, HubStatus } from "@/lib/hubs/types";
import { AFDC_LINKS } from "@/lib/seo";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Method",
  description:
    "What counts as a truck charging hub, how a hub gets on the list and is checked, what its words mean, and how federal station records are used as a cross-check.",
  alternates: { canonical: "/method" },
};

const STATUS_MEANING: Record<HubStatus, string> = {
  open: "A source says trucks charge there now.",
  building: "A source says construction has started.",
  announced: "A named place, not yet being built.",
};

const ACCESS_MEANING: Record<HubAccess, string> = {
  "any-truck": "No account or booking needed.",
  reservation: "A truck books a time first.",
  account: "The fleet sets up an account first.",
  "maker-network": "Trucks from one maker only.",
  unknown: "No source says.",
};

const LABEL_MEANING: Record<FederalLabelKind, string> = {
  matches:
    "A reviewed record is open, marked for trucks and, where the hub gives a count, lists as many ports.",
  differs: "A reviewed record gives another status or port count.",
  "says-planned": "The hub is open, but every record still says planned.",
  "no-truck-mark": "No record marks a medium- or heavy-duty vehicle class.",
  missing: "A reviewer looked and found no record.",
  "possible-match": `Not reviewed; a record lies within ${POSSIBLE_MATCH_METERS} m.`,
  "not-checked": "Not reviewed, and no record lies nearby.",
};

/** A short table of words and what each means. */
function Terms({ caption, items }: { caption: string; items: { term: string; meaning: string }[] }) {
  return (
    <table className="w-full max-w-[44rem] border-collapse border-t border-line text-left">
      <caption className="sr-only">{caption}</caption>
      <tbody>
        {items.map((item) => (
          <tr key={item.term} className="border-b border-line align-top">
            <th scope="row" className="w-[9.5rem] py-3 pr-5 font-medium sm:w-[11rem]">
              {item.term}
            </th>
            <td className="py-3 text-ink-2">{item.meaning}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Block({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <Section id={id} title={title} className="pt-6">
      {children}
    </Section>
  );
}

/** The only page that explains how the list is made. Every number is computed. */
export default async function MethodPage() {
  const [hubs, summary, networks] = await Promise.all([getHubs(), getSummary(), getBlanketNetworks()]);
  const all = countHubs(hubs);
  const atCity = hubs.filter((hub) => hub.coordsFrom === "city").length;
  const noPoint = hubs.filter((hub) => hub.lat === null || hub.lng === null).length;
  const blank = summary.open.total ? Math.round((summary.open.none / summary.open.total) * 100) : 0;

  return (
    <Page>
      <PageHeader title="How the list is made" />

      <article className="flex max-w-[46rem] flex-col gap-8">
        <Block id="hub" title="What counts as a hub">
          <Prose>
            <p>
              A hub is built for medium- or heavy-duty trucks, and trucks from more than one fleet can charge
              there. Depots that serve one fleet, car-only fast chargers and places without a named location
              are left out. Each street address is one hub.
            </p>
          </Prose>
        </Block>

        <Block id="words" title="Status and access">
          <Terms
            caption="The words for a hub's status and for who may charge there"
            items={[
              ...(Object.keys(STATUS_MEANING) as HubStatus[]).map((status) => ({
                term: STATUS_LABEL[status],
                meaning: STATUS_MEANING[status],
              })),
              ...(Object.keys(ACCESS_MEANING) as HubAccess[]).map((access) => ({
                term: ACCESS_LABEL[access],
                meaning: ACCESS_MEANING[access],
              })),
            ]}
          />
        </Block>

        <Block id="checked" title="Listing and checking">
          <Prose>
            <p>
              Each hub is read from its operator&rsquo;s own page or announcement, or its host, a government
              agency or a utility. Each source keeps its address, publisher, date read and supporting words.
              Every week each source is read again, and every change is reviewed before it is published.
            </p>
          </Prose>
        </Block>

        <Block id="reported" title="Confirmed and reported">
          <Prose>
            <p>
              A hub is reported when it rests on press reports alone. {formatNumber(all.reported)} of{" "}
              {formatNumber(all.total)} hubs are reported; the other {formatNumber(all.confirmed)} are
              confirmed by a first-hand source.
            </p>
          </Prose>
        </Block>

        <Block id="points" title="Map points">
          <Prose>
            <p>
              A hub&rsquo;s point comes from its operator&rsquo;s page, the U.S. Census Bureau geocoder run on
              its street address, a reviewed federal record, or its city&rsquo;s center.{" "}
              {formatNumber(atCity)} {atCity === 1 ? "hub sits" : "hubs sit"} at the city&rsquo;s center for
              now
              {noPoint > 0
                ? `, and ${formatNumber(noPoint)} ${noPoint === 1 ? "has" : "have"} no point yet`
                : ""}
              .
            </p>
          </Prose>
        </Block>

        <Block id="federal" title="Federal labels">
          <Prose>
            <p>
              Federal station records are a cross-check here, not the source: their vehicle-class field is
              &ldquo;the maximum vehicle size that can physically access the fueling infrastructure&rdquo; and
              &ldquo;does not take into account station capacity or other considerations&rdquo; (
              <a href={AFDC_LINKS.fieldDocs}>field reference</a>). It is blank on {blank}% of open public
              records, so a mark does not show that a site was built for trucks.
            </p>
            {networks.length ? (
              <p>
                A network marks nearly all its sites when it has {formatNumber(BLANKET_RULE.minSites)} or more
                open public sites and at least {Math.round(BLANKET_RULE.minShare * 100)}% of them carry the
                medium-duty mark. In the current records{" "}
                {networks.length === 1 ? "that network is" : "those networks are"}{" "}
                {new Intl.ListFormat("en-US").format(networks)}.
              </p>
            ) : null}
          </Prose>
          <div className="mt-5">
            <Terms
              caption="What each federal label means"
              items={KIND_ORDER.map((kind) => ({ term: FEDERAL_LABEL[kind], meaning: LABEL_MEANING[kind] }))}
            />
          </div>
          <Prose className="mt-5">
            <p>
              The {SITE.source.agency} defines planned as &ldquo;permitted or under construction&rdquo; and
              says some open dates are approximate. Networked sites refresh daily, others are checked every
              year or two, and private fleet depots are often missing.
            </p>
          </Prose>
        </Block>

        <Block id="corrections" title="Corrections">
          <Prose>
            <p>
              To correct or add a hub, <a href={SITE.issues}>open an issue</a> on GitHub with a link to the
              source.
            </p>
          </Prose>
        </Block>
      </article>
    </Page>
  );
}
