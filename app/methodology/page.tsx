import type { Metadata } from "next";
import Link from "next/link";
import { Page, PageHeader, Prose, Section } from "@/components/page";
import { Contents, CopyBlock, Definition } from "@/components/site-page/contents";
import { CopyButton } from "@/components/ui/copy-button";
import { STATE_NAMES } from "@/lib/data/labels";
import { formatDate, formatNumber, formatPower, plural } from "@/lib/format";
import { AFDC_LINKS, absoluteUrl, citationText } from "@/lib/seo";
import { SITE } from "@/lib/site";
import { getMethodFacts } from "./facts";

export const metadata: Metadata = {
  title: "Methodology",
  description:
    "Where ChargeFleet's figures come from, how a site is classed for trucks, what the federal records leave out, and what the site will not guess at.",
  alternates: { canonical: "/methodology" },
};

const SECTIONS = [
  { id: "source", title: "Where the data comes from" },
  { id: "counted", title: "What is counted" },
  { id: "classes", title: "How a site is classed" },
  { id: "gaps", title: "What the records leave out" },
  { id: "no-guessing", title: "What this site does not do" },
  { id: "megawatt", title: "Megawatt sites" },
  { id: "sources", title: "Sources and terms" },
  { id: "cite", title: "Citing and correcting" },
] as const;

const title = (id: (typeof SECTIONS)[number]["id"]) => SECTIONS.find((section) => section.id === id)!.title;

const percent = (share: number) => `${Math.round(share * 100)}%`;

function Num({ children }: { children: number }) {
  return <span className="num">{formatNumber(children)}</span>;
}

export default async function MethodologyPage() {
  const facts = await getMethodFacts();
  const { publicSites, publicClasses: classes, heavy } = facts;
  const outside = facts.outside.map(
    (item) => `${formatNumber(item.count)} in ${STATE_NAMES[item.state] ?? item.state}`,
  );
  const citation = citationText(facts.date, "/methodology");

  return (
    <Page>
      <PageHeader
        title="How ChargeFleet counts truck charging"
        lede={
          <>
            Every figure comes from the <Num>{facts.records}</Num> federal station records in the snapshot of{" "}
            {formatDate(facts.date, "long")}. A site counts as truck charging only when its record says so,
            and {percent(facts.blankShare)} of public records leave that field blank, so every truck count is
            a floor.
          </>
        }
      />

      <div className="grid gap-x-14 gap-y-8 pt-3 lg:grid-cols-[13rem_minmax(0,1fr)]">
        <aside className="lg:sticky lg:top-6 lg:self-start">
          <Contents
            items={[...SECTIONS]}
            footer={
              <>
                Snapshot of <span className="num">{formatDate(facts.date, "long")}</span>
              </>
            }
          />
        </aside>

        <article className="flex min-w-0 max-w-[46rem] flex-col gap-12">
          <Section id="source" title={title("source")}>
            <Prose>
              <p className="text-xl leading-[1.45]">
                Every figure on {SITE.name} comes from the station records of the {SITE.source.agency}&rsquo;s{" "}
                {SITE.source.name} (AFDC). The National Laboratory of the Rockies gathers and checks the
                records for AFDC and publishes them through the AFDC station API.
              </p>
              <p>
                {SITE.name} reads those records once a day, keeps a snapshot and computes every count from it.
                The snapshot behind this page was taken on {facts.fetchedLabel} Pacific time, and the site
                gives its figures as of {formatDate(facts.date, "long")}.
              </p>
              <h3 id="freshness">How fresh the records are</h3>
              <p>AFDC describes how records reach it and how they are kept up to date:</p>
              <ul>
                <li>
                  Charging networks with a direct data connection send their sites every day. Networks without
                  one send spreadsheets on their own schedule.
                </li>
                <li>
                  In AFDC&rsquo;s words, &ldquo;most existing stations in the database are contacted at least
                  once a year&rdquo; to check that they are still open and offering the fuel listed.
                </li>
                <li>
                  Non-networked charging sites are added by hand as AFDC learns of them and verified every
                  other year, half of them each year.
                </li>
              </ul>
              <p>
                Each record carries the date AFDC last confirmed it, and every site page shows that date and
                how long before the snapshot it was. Sources:{" "}
                <a href={AFDC_LINKS.networks}>Electric Vehicle Charging Networks</a> and the Station
                Locator&rsquo;s <a href={AFDC_LINKS.aboutTheData}>About the Data</a> notes.
              </p>
            </Prose>
          </Section>

          <Section id="counted" title={title("counted")}>
            <Prose>
              <p>
                {SITE.name} counts sites, not ports. A site is one AFDC station record, drawn as one point on
                the map however many ports it has, which is also how AFDC counts. Only sites with DC fast
                charging are included.
              </p>
              <p>
                The snapshot holds <Num>{facts.records}</Num> records: <Num>{publicSites.total}</Num> public
                and <Num>{facts.privateSites.total}</Num> private. Counts on this site are of public sites
                unless a page says otherwise. Of the public sites, <Num>{publicSites.open}</Num> are open,{" "}
                <Num>{publicSites.planned}</Num> are planned, which AFDC defines as &ldquo;permitted or under
                construction&rdquo;, and <Num>{publicSites.unavailable}</Num> are temporarily unavailable.
                Headline counts are of open sites; planned sites are given separately.
              </p>
              <p>
                The records cover the 50 states and the District of Columbia
                {outside.length > 0
                  ? `, and ${outside.join(", ")}. Those count toward national totals, but the national map does not draw them.`
                  : "."}
              </p>
            </Prose>
          </Section>

          <Section id="classes" title={title("classes")}>
            <Prose>
              <p>
                A site&rsquo;s class is AFDC&rsquo;s{" "}
                <code className="font-mono text-[0.9em]">maximum_vehicle_class</code> field, and nothing else.
                AFDC defines it this way:
              </p>
            </Prose>
            <Definition
              label="AFDC’s definition of maximum_vehicle_class"
              source={{ href: AFDC_LINKS.fieldDocs, title: "AFDC station API, field reference" }}
            >
              <p>
                &ldquo;The maximum vehicle size that can physically access the fueling infrastructure.&rdquo;
              </p>
              <p>
                &ldquo;This field does not take into account station capacity or other considerations.&rdquo;
              </p>
            </Definition>

            <div className="max-w-[44rem] overflow-x-auto">
              <table className="w-full min-w-[30rem] border-collapse text-left">
                <caption className="pb-2 text-left font-semibold">
                  Public fast-charging sites by class, any status
                </caption>
                <thead>
                  <tr className="note border-y border-line-strong">
                    <th scope="col" className="py-2 pr-4 font-normal">
                      Code
                    </th>
                    <th scope="col" className="py-2 pr-4 font-normal">
                      AFDC&rsquo;s description
                    </th>
                    <th scope="col" className="py-2 pr-4 font-normal">
                      On {SITE.name}
                    </th>
                    <th scope="col" className="py-2 text-right font-normal">
                      Sites
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    { code: "HD", afdc: "Heavy-duty (class 7-8)", here: "Heavy-duty", count: classes.HD },
                    { code: "MD", afdc: "Medium-duty (class 3-6)", here: "Medium-duty", count: classes.MD },
                    {
                      code: "LD",
                      afdc: "Passenger vehicles (class 1-2)",
                      here: "Light-duty only",
                      count: classes.LD,
                    },
                    { code: "Blank", afdc: "No value", here: "Not reported", count: classes.none },
                  ].map((row) => (
                    <tr key={row.code} className="border-b border-line">
                      <th scope="row" className="py-2.5 pr-4 font-normal">
                        {row.code === "Blank" ? (
                          <span className="text-ink-2">Blank</span>
                        ) : (
                          <code className="font-mono text-sm">{row.code}</code>
                        )}
                      </th>
                      <td className="py-2.5 pr-4 text-ink-2">{row.afdc}</td>
                      <td className="py-2.5 pr-4">{row.here}</td>
                      <td className="num py-2.5 text-right">{formatNumber(row.count)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-b border-line-strong">
                    <th scope="row" colSpan={3} className="py-2.5 pr-4 text-left font-medium">
                      All public fast-charging sites
                    </th>
                    <td className="num py-2.5 text-right font-medium">{formatNumber(classes.total)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>

            <Prose className="mt-6">
              <p>
                A truck site on {SITE.name} is a public site whose record says HD or MD. &ldquo;Medium-duty or
                larger&rdquo; adds the two together. The site writes &ldquo;federal records say a heavy-duty
                truck can reach it&rdquo; because that is all the tag says. It does not say a site was built
                for trucks or how many trucks can charge there at once.
              </p>
              <h3 id="class-6">The Class 6 change</h3>
              <p>
                AFDC&rsquo;s release notes say that in October 2024 the Station Locator&rsquo;s vehicle class
                options were changed so that medium-duty covers Class 3&ndash;6 and heavy-duty Class
                7&ndash;8, in line with Federal Highway Administration definitions. Before then, Class 6
                vehicles appeared under heavy-duty. The note does not say whether records tagged before the
                change were reviewed. <Num>{heavy.confirmedBeforeClassChange}</Num> of the{" "}
                <Num>{heavy.total}</Num> public heavy-duty records were last confirmed before October 2024.
                Source: <a href={AFDC_LINKS.releaseNotes}>Station Locator release notes</a>.
              </p>
            </Prose>
          </Section>

          <Section id="gaps" title={title("gaps")}>
            <Prose>
              <h3 id="blank">The class is usually blank</h3>
              <p>
                <Num>{classes.none}</Num> of the <Num>{classes.total}</Num> public fast-charging records (
                {percent(facts.blankShare)}) leave the class blank. Among open sites alone the share is{" "}
                {percent(facts.blankShareOpen)}, the figure the front page and site pages use. Blank means not
                reported. It does not mean cars only. Every truck count on this site is therefore a floor:
                sites a truck can reach may sit among the blanks, and nothing in the records says which.
              </p>
              <h3 id="uneven">The tag is uneven</h3>
              <p>
                The <Num>{heavy.total}</Num> public sites marked heavy-duty run from{" "}
                <Num>{heavy.minPorts}</Num> to {plural(heavy.maxPorts, "fast port")}, and from{" "}
                {formatPower(heavy.minKw)} to {formatPower(heavy.maxKw)} of rated power.{" "}
                <Num>{heavy.small}</Num> have four fast ports or fewer, and <Num>{heavy.atFuelStops}</Num> are
                listed as a gas station or convenience store. Large truck hubs and small roadside sites carry
                the same tag, so every list on this site shows power and port count beside it.
              </p>
              <h3 id="depots">Private depots are mostly missing</h3>
              <p>
                Much truck charging happens at private fleet depots. AFDC learns of sites from charging
                networks, trade media, local Clean Cities and Communities coalitions and a public form, so a
                private depot appears only if it reaches AFDC by one of those routes. The snapshot holds{" "}
                {plural(facts.privateSites.total, "private site")} with fast charging,{" "}
                <Num>{facts.privateSites.truck}</Num> of them marked for medium- or heavy-duty trucks. They
                are not in the public counts.
              </p>
              <h3 id="dates">Dates are approximate</h3>
              <p>
                In AFDC&rsquo;s words, &ldquo;some open dates are approximate&rdquo;. For sites that arrive
                through a network&rsquo;s data feed, the open date is the network&rsquo;s date, or the day the
                site first appeared in the Station Locator if the network gives none. Expected opening dates
                for planned sites are estimates. Source:{" "}
                <a href={AFDC_LINKS.dataFormat}>AFDC data download field reference</a>.
              </p>
              <h3 id="hubs">Some hubs are hard to find</h3>
              <p>
                Some well-known truck charging hubs are not in the federal data under an obvious name, or are
                there without a truck tag. {SITE.name} does not add or retag them by hand. If you know of one,
                report it to AFDC (see <a href="#cite">Citing and correcting</a>).
              </p>
            </Prose>
          </Section>

          <Section id="no-guessing" title={title("no-guessing")}>
            <Prose>
              <p className="text-xl leading-[1.45]">
                {SITE.name} does not guess. A site counts as truck charging only when its federal record says
                a medium- or heavy-duty truck can reach it.
              </p>
              <p>
                A site with a 350 kW port in a shopping-center parking lot is not counted as truck charging
                because of its power. Power says how fast a vehicle can charge, not whether a truck can get to
                the plug. <Num>{facts.untaggedHighPower}</Num> public sites have a port rated 350 kW or more
                and no truck tag; none of them is in the truck counts.
              </p>
              <p>
                Nor does a site count because of what its record calls the place:{" "}
                <Num>{facts.untaggedTruckStops}</Num> public sites listed as truck stops or travel centers
                carry no truck tag, and none of them is counted either. The site does not rank sites or say
                whether one suits a particular truck.
              </p>
            </Prose>
          </Section>

          <Section id="megawatt" title={title("megawatt")}>
            <Prose>
              <p>
                A site counts as megawatt charging when its record lists an MCS (Megawatt Charging System)
                connector, which AFDC codes as J3271, or a port rated at 1 MW or more. In this snapshot that
                is {plural(facts.megawatt.open, "open public site")} and{" "}
                {plural(facts.megawatt.planned, "planned one")}. Megawatt is a statement about connectors and
                rated power only; it says nothing about how many trucks the site can serve.
              </p>
            </Prose>
          </Section>

          <Section id="sources" title={title("sources")}>
            <Prose>
              <ul>
                <li>
                  Station records: the {SITE.source.agency}&rsquo;s{" "}
                  <a href={SITE.source.url}>{SITE.source.name}</a>, published openly through its station API.{" "}
                  {SITE.name} is independent and not affiliated with the Department of Energy.
                </li>
                <li>
                  Interactive map: vector tiles from OpenFreeMap, &copy; OpenMapTiles, data from OpenStreetMap
                  contributors.
                </li>
                <li>
                  Place search: U.S. Census Bureau gazetteer files, bundled with the site rather than sent to
                  a geocoding service.
                </li>
                <li>
                  State outlines on site pages: us-atlas, drawn from the U.S. Census Bureau&rsquo;s
                  cartographic boundary files, 2017 edition.
                </li>
              </ul>
              <p>
                AFDC pages quoted here: the <a href={AFDC_LINKS.fieldDocs}>station API field reference</a>,
                the <a href={AFDC_LINKS.dataFormat}>data download field reference</a>,{" "}
                <a href={AFDC_LINKS.networks}>Electric Vehicle Charging Networks</a>, the{" "}
                <a href={AFDC_LINKS.releaseNotes}>Station Locator release notes</a> and the Station
                Locator&rsquo;s <a href={AFDC_LINKS.aboutTheData}>About the Data</a> notes.
              </p>
              <p>
                {SITE.name}&rsquo;s figures and downloads are free to use. Please credit the Department of
                Energy&rsquo;s Alternative Fuels Data Center as the source and say the figures come via{" "}
                {SITE.name}. The <Link href="/data">data page</Link> has the downloads and the field
                dictionary.
              </p>
            </Prose>
          </Section>

          <Section id="cite" title={title("cite")}>
            <Prose>
              <p>To cite the figures as of this snapshot:</p>
            </Prose>
            <div className="mt-4">
              <CopyBlock action={<CopyButton text={citation} label="Copy the citation" />}>
                <p className="leading-relaxed break-words">{citation}</p>
              </CopyBlock>
            </div>
            <Prose className="mt-6">
              <p>
                An error in a station record belongs to AFDC. Every site page links to AFDC&rsquo;s
                &ldquo;Report a change&rdquo; form for that record, and AFDC confirms the details before it
                changes anything. To add a site AFDC does not have, use the &ldquo;Submit New Station&rdquo;
                form on the <a href={AFDC_LINKS.locator}>Station Locator</a>.
              </p>
              <p>
                An error in {SITE.name} itself, such as a wrong count or a broken page, goes to the{" "}
                <a href={`${SITE.repo}/issues`}>GitHub repository&rsquo;s issues</a>. Please include the page
                address; this page is {absoluteUrl("/methodology")}.
              </p>
            </Prose>
          </Section>
        </article>
      </div>
    </Page>
  );
}
