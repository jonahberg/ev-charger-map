import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Page, PageHeader, Prose, Section } from "@/components/page";
import { getSummary } from "@/lib/data/queries";
import { formatNumber } from "@/lib/format";
import { FEDERAL_LABEL, POSSIBLE_MATCH_METERS, type FederalLabelKind } from "@/lib/hubs/federal";
import { BLANKET_RULE, KIND_ORDER, SIGN_WORDS } from "@/lib/hubs/federal-summary";
import { ACCESS_LABEL, STATUS_LABEL } from "@/lib/hubs/labels";
import { getBlanketNetworks, getHubs } from "@/lib/hubs/queries";
import { countHubs, isOpen } from "@/lib/hubs/stats";
import type { HubAccess, HubStatus } from "@/lib/hubs/types";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Method",
  description:
    "What counts as a truck charging hub, what its words mean, how a hub gets on the list and is checked, and how federal station records are used as a cross-check.",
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
    "A reviewed record marked for trucks agrees with the hub's status and, where the hub gives one, its charger count.",
  differs: "A reviewed record gives another status or port count.",
  "says-planned": "The hub is open, but every record still says planned.",
  "no-truck-mark": "No record marks a medium- or heavy-duty vehicle class.",
  missing: "A reviewer looked and found no record.",
  "possible-match": `Not reviewed; a record lies within ${POSSIBLE_MATCH_METERS} m.`,
  "not-checked": "Not reviewed, and no record lies nearby.",
};

/** A short table of words and what each means. A row with an id is a line other pages link to. */
function Terms({
  caption,
  items,
}: {
  caption: string;
  items: { term: string; meaning: ReactNode; id?: string }[];
}) {
  return (
    <table className="w-full max-w-[44rem] border-collapse border-t border-line text-left">
      <caption className="sr-only">{caption}</caption>
      <tbody>
        {items.map((item) => (
          <tr
            key={item.term}
            id={item.id}
            className="scroll-mt-6 border-b border-line align-top target:bg-panel"
          >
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

/** "a, b and c" */
const list = (items: readonly string[]) => new Intl.ListFormat("en-US").format(items);

/** The only page that explains how the list is made. Every number is computed. */
export default async function MethodPage() {
  const [hubs, summary, networks] = await Promise.all([getHubs(), getSummary(), getBlanketNetworks()]);
  const open = countHubs(hubs, isOpen);
  const atCity = hubs.filter((hub) => hub.coordsFrom === "city").length;
  const noPoint = hubs.filter((hub) => hub.lat === null || hub.lng === null).length;
  const blank = summary.open.total ? Math.round((summary.open.none / summary.open.total) * 100) : 0;
  const signs = Object.values(SIGN_WORDS);

  return (
    <Page>
      <PageHeader title="How the list is made" />

      <article className="flex max-w-[46rem] flex-col gap-8">
        <Block id="terms" title="Terms">
          <Terms
            caption="Words the site uses that a general reader may not know"
            items={[
              {
                id: "hub",
                term: "Hub",
                meaning:
                  "A place built for medium- or heavy-duty trucks where trucks from more than one fleet can charge.",
              },
              {
                id: "reported",
                term: "Reported",
                meaning: `Open on the word of others (the press, a utility or a public record), not the operator’s or host’s own. ${formatNumber(open.reported)} of the ${formatNumber(open.total)} open hubs are reported.`,
              },
              {
                id: "ccs",
                term: "CCS",
                meaning:
                  "The Combined Charging System, the fast-charging plug most electric trucks use today.",
              },
              {
                id: "mcs",
                term: "MCS",
                meaning: "The Megawatt Charging System, a larger plug for heavy trucks.",
              },
              {
                id: "megacharger",
                term: "Megacharger",
                meaning: "Tesla's own megawatt plug and network, for the Tesla Semi.",
              },
              {
                id: "megawatt",
                term: "Megawatt",
                meaning: "A thousand kilowatts; on this list, an MCS or Megacharger plug.",
              },
              {
                id: "pull-through",
                term: "Pull-through",
                meaning: "A charging spot a truck drives straight through with its trailer on.",
              },
            ]}
          />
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

        <Block id="differs" title="How this list differs">
          <Prose>
            <p>
              It lists only places where trucks from more than one fleet can charge, each read from its
              operator or, for a reported hub, the press. Single-fleet depots, hydrogen stations and sites
              with no source this project could open are left out, so its count is smaller than broader maps
              of truck charging.
            </p>
          </Prose>
        </Block>

        <Block id="checked" title="Listing and checking">
          <Prose>
            <p>
              Each source keeps its address, publisher, date read and supporting words. Every week each source
              is read again, and each change is reviewed before it is published.
            </p>
          </Prose>
        </Block>

        <Block id="points" title="Map points">
          <Prose>
            <p>
              A hub&rsquo;s point comes from its operator&rsquo;s page, the U.S. Census Bureau geocoder run on
              its street address, a reviewed federal record, or its city&rsquo;s center.{" "}
              {formatNumber(atCity)} {atCity === 1 ? "hub sits" : "hubs sit"} at a city center for now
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
              Federal station records are a cross-check, not the source. Their vehicle-class field is
              &ldquo;the maximum vehicle size that can physically access the fueling infrastructure&rdquo; (
              <a href={SITE.source.fieldDocs}>field reference</a>) and is blank on {blank}% of open public
              records, so a mark for trucks does not show a site was built for them.
            </p>
            <p id="federal-figures">
              Where a hub not open yet has no chargers or expected date from its own sources, the list shows
              its reviewed federal record&rsquo;s, and the route check its date, each marked &ldquo;Federal
              record&rdquo;. The downloads keep them in their own federal columns.
            </p>
            <p id="signs">
              A site shows a sign of serving trucks when it has {signs[0]}, sits at {signs[1]}, belongs to{" "}
              {signs[2]} or has {signs[3]}.
            </p>
            {networks.length ? (
              <p>
                A network marks nearly all its sites medium-duty when it has{" "}
                {formatNumber(BLANKET_RULE.minSites)} or more open public sites and at least{" "}
                {Math.round(BLANKET_RULE.minShare * 100)}% carry the mark: {list(networks)}.
              </p>
            ) : null}
          </Prose>
          <div className="mt-5">
            <Terms
              caption="What each federal label means"
              items={KIND_ORDER.map((kind) => ({ term: FEDERAL_LABEL[kind], meaning: LABEL_MEANING[kind] }))}
            />
          </div>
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
