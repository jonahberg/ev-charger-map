import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Page, PageHeader, Prose, Section } from "@/components/page";
import { formatNumber } from "@/lib/format";
import { whyNotFederal } from "@/lib/hubs/federal-summary";
import { ACCESS_LABEL, STATUS_LABEL } from "@/lib/hubs/labels";
import { getFederalFigures, getHubs } from "@/lib/hubs/queries";
import { countHubs, isOpen, NO_TRAILERS_LABEL } from "@/lib/hubs/stats";
import type { HubAccess, HubStatus } from "@/lib/hubs/types";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Method",
  description:
    "What counts as a truck charging hub, what its words mean, how a hub gets on the list and is checked, and why the list is not built from federal station records.",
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

/** The only page that explains how the list is made. Every number is computed. */
export default async function MethodPage() {
  const [hubs, figures] = await Promise.all([getHubs(), getFederalFigures()]);
  const open = countHubs(hubs, isOpen);
  const atCity = hubs.filter((hub) => hub.coordsFrom === "city").length;
  const noPoint = hubs.filter((hub) => hub.lat === null || hub.lng === null).length;
  const reasons = whyNotFederal(figures);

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
                meaning: `Open on the word of others (the press, a utility or a public record); no current page from its operator or host confirms it. ${formatNumber(open.reported)} open ${open.reported === 1 ? "hub is" : "hubs are"} reported.`,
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
                meaning: "Tesla's own megawatt plug and network, for the Tesla Semi only.",
              },
              {
                id: "megawatt",
                term: "Megawatt",
                meaning:
                  "A thousand kilowatts; on this list, an MCS or Megacharger plug. “Megawatt, any make” leaves out the plugs only a Tesla Semi can use.",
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
              {
                id: "no-trailers",
                term: NO_TRAILERS_LABEL,
                meaning:
                  "The operator says trailers are not permitted: a tractor charges without its trailer.",
              },
            ]}
          />
        </Block>

        <Block id="differs" title="How this list differs">
          <Prose>
            <p>
              It lists only places where trucks from more than one fleet can charge, each read from its
              operator or, for a reported hub, from others. Single-fleet depots, hydrogen stations and sites
              with no source this project could open are left out, so its count is smaller than broader maps
              of truck charging.
            </p>
          </Prose>
        </Block>

        <Block id="federal-records" title="Why not federal records">
          <Prose>
            <p>{reasons.join(" ")}</p>
            <p>
              Where an operator gives no chargers or expected date for a hub not yet open, the site shows the
              figure from the hub&rsquo;s reviewed federal record, marked &ldquo;Federal record&rdquo;.
            </p>
          </Prose>
        </Block>

        <Block id="checked" title="Listing and checking">
          <Prose>
            <p>
              Each hub lists its sources, supporting text and review dates. The latest review date on the map
              refers to the most recent hub checked. A hub listed as open may still require a reservation.
              Check with the operator before dispatching a truck.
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
