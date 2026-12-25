import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Page, PageHeader, Prose, Section } from "@/components/page";
import { formatNumber } from "@/lib/format";
import { CITY_ROUTE_MILES, ON_ROUTE_MILES } from "@/lib/hubs/routes";
import { ACCESS_LABEL, STATUS_LABEL } from "@/lib/hubs/labels";
import { getFederalFigures, getHubs } from "@/lib/hubs/queries";
import { countHubs, isOpen, NO_TRAILERS_LABEL } from "@/lib/hubs/stats";
import type { HubAccess, HubStatus } from "@/lib/hubs/types";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Method",
  description:
    "How ChargeFleet verifies U.S. truck charging hubs, checks access rules and measures gaps between stops on interstate highways.",
  alternates: { canonical: "/method" },
};

const STATUS_MEANING: Record<HubStatus, string> = {
  open: "A source says trucks can charge here. Access rules still apply.",
  building: "Construction has started.",
  announced: "The project has a named location. Construction has yet to be confirmed.",
};

const ACCESS_MEANING: Record<HubAccess, string> = {
  "any-truck": "No account or booking needed.",
  reservation: "The driver or fleet must book a time slot.",
  account: "The fleet needs an account with the operator.",
  "maker-network": "Only Tesla Semis can use the hub.",
  unknown: "The sources don’t specify who can charge here.",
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
            <th scope="row" className="w-[39%] py-3 pr-3 font-medium sm:w-[11rem] sm:pr-5">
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

  return (
    <Page>
      <PageHeader
        title="How ChargeFleet checks hubs"
        lede="ChargeFleet tracks U.S. charging hubs built to serve medium- or heavy-duty trucks from more than one fleet."
      />

      <article className="flex max-w-[46rem] flex-col gap-8">
        <Block id="differs" title="Which sites qualify">
          <Prose>
            <p id="hub" className="scroll-mt-6">
              Each address counts once. ChargeFleet excludes single-fleet depots, car-only stations and
              projects without a named location.
            </p>
          </Prose>
        </Block>

        <Block id="checked" title="How to read a listing">
          <Prose>
            <p>
              Each hub page shows its sources, excerpts and review dates. The map shows the latest review
              across all hubs.
            </p>
            <p id="reported" className="scroll-mt-6">
              <strong>Confirmed</strong> means the operator or host verifies the status.{" "}
              <strong>Reported</strong> means other sources, such as utilities or news outlets, are the only
              current evidence.
            </p>
            <p>
              Of {formatNumber(open.total)} open hubs, {formatNumber(open.confirmed)}{" "}
              {open.confirmed === 1 ? "is" : "are"} confirmed and {formatNumber(open.reported)}{" "}
              {open.reported === 1 ? "is" : "are"} reported.
            </p>
          </Prose>
        </Block>

        <Block id="terms" title="Chargers and lanes">
          <Terms
            caption="Charging terms"
            items={[
              {
                id: "charger",
                term: "Charger",
                meaning:
                  "One plug a truck can use. A cabinet with several plugs can count as several chargers.",
              },
              {
                id: "ccs",
                term: "CCS",
                meaning: "Combined Charging System, a common fast-charging plug for electric trucks.",
              },
              {
                id: "mcs",
                term: "MCS",
                meaning: "Megawatt Charging System, a high-power plug designed for heavy trucks.",
              },
              {
                id: "megacharger",
                term: "Megacharger",
                meaning: "Tesla’s high-power charger for the Tesla Semi.",
              },
              {
                id: "megawatt",
                term: "Megawatt",
                meaning:
                  "One megawatt equals a thousand kilowatts. ChargeFleet classifies chargers by plug type (MCS or Megacharger), even when the rated power is lower.",
              },
              {
                id: "pull-through",
                term: "Pull-through",
                meaning: "A driver can pull in and leave with the trailer attached, without backing up.",
              },
            ]}
          />
        </Block>

        <Block id="words" title="Status and access">
          <Terms
            caption="Hub status and access requirements"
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
                meaning: "The operator does not allow trailers at this hub.",
              },
            ]}
          />
        </Block>

        <Block id="points" title="Map locations">
          <Prose>
            <p>
              Locations come from the operator, a street address matched by the U.S. Census Bureau or a
              reviewed federal station record. When those are unavailable, the map uses the city center.
            </p>
            <p>
              {formatNumber(atCity)} {atCity === 1 ? "hub uses" : "hubs use"} a city center. Distances to
              these hubs are approximate.
              {noPoint
                ? ` ${formatNumber(noPoint)} ${noPoint === 1 ? "hub has" : "hubs have"} no map location.`
                : ""}
            </p>
          </Prose>
        </Block>

        <Block id="routes" title="How route gaps work">
          <Prose>
            <p>
              ChargeFleet includes hubs within {ON_ROUTE_MILES} straight-line miles of the interstate. For
              approximate locations, the city center must be within {CITY_ROUTE_MILES} miles.
            </p>
            <p>
              The route check measures highway miles between stops that meet your access requirements,
              including the stretches at both ends. It excludes detours to chargers. A hub with unknown access
              never shortens a gap.
            </p>
            <p>
              Including planned hubs shows what would change if they opened. The range you enter should
              account for your load, terrain and weather. Check access and charger availability with the
              operator before dispatch.
            </p>
          </Prose>
        </Block>

        <Block id="federal-records" title="How federal records help">
          <Prose>
            <p>
              The federal station locator identifies vehicle sizes a site can accommodate. That alone doesn’t
              establish whether fleets can charge there. Of {formatNumber(figures.marked)} open public
              stations flagged for medium- or heavy-duty vehicles, {formatNumber(figures.withSign)} have a
              truck-related name, a truck charging operator, a truck stop location or a megawatt charger.
            </p>
            <p>
              For hubs still in development, a reviewed federal record can fill in a missing charger count or
              opening date. ChargeFleet labels those details “Federal record” and drops the date once it
              passes.
            </p>
          </Prose>
        </Block>

        <Block id="corrections" title="Corrections">
          <Prose>
            <p>
              To add a hub or correct a listing, <a href={SITE.issues}>open a GitHub issue</a> and link to the
              source.
            </p>
          </Prose>
        </Block>
      </article>
    </Page>
  );
}
