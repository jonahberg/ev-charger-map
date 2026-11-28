import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Page, PageHeader, Prose, Section } from "@/components/page";
import { Contents } from "@/components/site-page/contents";
import { CopyButton } from "@/components/ui/copy-button";
import { getSummary } from "@/lib/data/queries";
import { formatDate } from "@/lib/format";
import { absoluteUrl, citationText } from "@/lib/seo";
import { SITE } from "@/lib/site";
import { FIELDS } from "./fields";

export const metadata: Metadata = {
  title: "Data and API",
  description: `Download ${SITE.name}'s copy of the federal fast-charging records as JSON, CSV or GeoJSON, or query it by vehicle class, state, status and access.`,
  alternates: { canonical: "/data" },
};

const SECTIONS = [
  { id: "endpoints", title: "Endpoints" },
  { id: "parameters", title: "Query parameters" },
  { id: "fields", title: "Fields of a site record" },
  { id: "terms", title: "Terms" },
  { id: "cite", title: "Citation" },
];

const PARAMETERS: { name: string; values: string; fallback: string; meaning: string }[] = [
  {
    name: "class",
    values: "hd, truck, all",
    fallback: "truck",
    meaning:
      "hd is sites marked heavy-duty; truck is sites marked medium- or heavy-duty; all includes light-duty and not reported.",
  },
  { name: "state", values: "Two letters, such as CA", fallback: "Every state", meaning: "Sites in one state or DC." },
  {
    name: "status",
    values: "open, planned, all",
    fallback: "all",
    meaning: "all includes temporarily unavailable sites.",
  },
  {
    name: "access",
    values: "public, private, all",
    fallback: "public",
    meaning: "Private sites are reserved for fleets, workplaces or apartment buildings.",
  },
];

/** One endpoint, drawn as a framed block with its request and a copyable example. */
function Endpoint({
  method = "GET",
  paths,
  children,
  example,
}: {
  method?: string;
  paths: string[];
  children: ReactNode;
  example: string;
}) {
  return (
    <div className="border border-line-strong">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line-strong bg-panel px-5 py-4">
        <span className="note bg-ink px-1.5 py-1 text-paper">{method}</span>
        <span className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-[0.9375rem]">
          {paths.map((path) => (
            <code key={path}>{path}</code>
          ))}
        </span>
      </div>
      <div className="px-5 py-4 text-[1.0625rem] leading-relaxed">{children}</div>
      <div className="flex items-center gap-3 border-t border-line px-5 py-3">
        <span className="note shrink-0 text-ink-3">Example</span>
        <code className="min-w-0 flex-1 overflow-x-auto font-mono text-sm whitespace-nowrap text-ink-2">
          {example}
        </code>
        <CopyButton text={example} label={`Copy the example request for ${paths[0]}`} />
      </div>
    </div>
  );
}

export default async function DataPage() {
  const summary = await getSummary();
  const base = absoluteUrl("/").replace(/\/$/, "");
  const citation = citationText(summary.date, "/data");

  return (
    <Page>
      <PageHeader
        title="Take the data"
        lede={`${SITE.name}'s copy of the federal fast-charging records, as files and as a small read-only API. No key, no sign-up. The current snapshot is from ${formatDate(summary.date, "long")}.`}
      />

      <div className="grid gap-x-16 gap-y-10 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <aside className="lg:sticky lg:top-6 lg:self-start">
          <Contents items={SECTIONS} />
          <p className="note mt-4 text-ink-3">
            Snapshot <span className="num">{summary.date}</span>
          </p>
        </aside>

        <article className="min-w-0">
          <Section id="endpoints" title="Endpoints" className="mt-0!">
            <Prose className="[&>p:first-child]:mt-0">
              <p>
                Every endpoint answers a plain <code className="font-mono text-[0.9em]">GET</code> and is built
                from the same snapshot as the pages, so a count from the API should match the count on the page
                for the same date.
              </p>
            </Prose>
            <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-6">
              <Endpoint paths={["/api/v1/summary.json"]} example={`curl ${base}/api/v1/summary.json`}>
                National counts: open, planned and temporarily unavailable public sites by vehicle class.
              </Endpoint>
              <Endpoint
                paths={["/api/v1/sites.json", "/api/v1/sites.csv", "/api/v1/sites.geojson"]}
                example={`curl "${base}/api/v1/sites.csv?class=hd&status=open"`}
              >
                The sites themselves, as JSON, CSV or GeoJSON. By default, every public site marked for medium-
                or heavy-duty trucks, in any status. Narrow or widen the list with the{" "}
                <a href="#parameters" className="underline decoration-ink-3 hover:decoration-ink">
                  query parameters
                </a>
                .
              </Endpoint>
              <Endpoint paths={["/api/v1/sites/{id}.json"]} example={`curl ${base}/api/v1/sites/347218.json`}>
                One site, by its AFDC station ID. The same record has a page at{" "}
                <Link href="/sites/347218" className="font-mono text-[0.9em] underline decoration-ink-3">
                  /sites/347218
                </Link>
                .
              </Endpoint>
              <Endpoint paths={["/api/v1/changes.json"]} example={`curl ${base}/api/v1/changes.json`}>
                What changed from one daily snapshot to the next.
              </Endpoint>
              <Endpoint paths={["/llms.txt"]} example={`curl ${base}/llms.txt`}>
                A plain-text guide to the site and its data for AI agents and language models.
              </Endpoint>
            </div>
          </Section>

          <Section
            id="parameters"
            title="Query parameters"
            lede="For /api/v1/sites.json, .csv and .geojson. Leave one out to get its default."
          >
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-[0.9375rem]">
                <thead>
                  <tr className="note border-y border-line-strong text-ink-3">
                    <th scope="col" className="py-2 pr-4 font-normal">
                      Parameter
                    </th>
                    <th scope="col" className="hidden py-2 pr-4 font-normal sm:table-cell">
                      Values
                    </th>
                    <th scope="col" className="hidden py-2 pr-4 font-normal sm:table-cell">
                      Default
                    </th>
                    <th scope="col" className="py-2 font-normal">
                      Meaning
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {PARAMETERS.map((parameter) => (
                    <tr key={parameter.name} className="border-b border-line align-top">
                      <th scope="row" className="py-2.5 pr-4 font-mono text-sm font-normal">
                        {parameter.name}
                        <span className="mt-1 block text-ink-2 sm:hidden">{parameter.values}</span>
                        <span className="mt-1 block text-ink-3 sm:hidden">Default: {parameter.fallback}</span>
                      </th>
                      <td className="hidden py-2.5 pr-4 font-mono text-sm sm:table-cell">{parameter.values}</td>
                      <td className="hidden py-2.5 pr-4 font-mono text-sm sm:table-cell">{parameter.fallback}</td>
                      <td className="py-2.5 text-ink-2">{parameter.meaning}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>

          <Section
            id="fields"
            title="Fields of a site record"
            lede="Each site is one AFDC station record, slimmed to these fields. A class of null means the record leaves it blank, not that the site is for cars only."
          >
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-[0.9375rem]">
                <thead>
                  <tr className="note border-y border-line-strong text-ink-3">
                    <th scope="col" className="py-2 pr-4 font-normal">
                      Field
                    </th>
                    <th scope="col" className="hidden py-2 pr-4 font-normal md:table-cell">
                      Type
                    </th>
                    <th scope="col" className="py-2 font-normal">
                      Meaning
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(FIELDS).map(([name, field]) => (
                    <tr key={name} id={`field-${name}`} className="border-b border-line align-top">
                      <th scope="row" className="py-2.5 pr-4 font-mono text-sm font-normal">
                        {name}
                      </th>
                      <td className="hidden py-2.5 pr-4 font-mono text-sm whitespace-nowrap text-ink-2 md:table-cell">
                        {field.type}
                      </td>
                      <td className="py-2.5">
                        {field.meaning}
                        <span className="mt-1 block font-mono text-sm text-ink-3 md:hidden">{field.type}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>

          <Section id="terms" title="Terms">
            <Prose className="[&>p:first-child]:mt-0">
              <p className="text-xl leading-snug">
                The data is free to use. Please credit the Department of Energy&rsquo;s Alternative Fuels Data
                Center as the source, and say the figures come via {SITE.name}.
              </p>
              <p>
                The station records are public data from the {SITE.source.agency}. {SITE.name} is an independent
                project, not affiliated with the Department of Energy. What the records leave out, and how the
                site reads them, is set out in the <Link href="/methodology">methodology</Link>; please read it
                before quoting a count.
              </p>
            </Prose>
          </Section>

          <Section id="cite" title="Citation">
            <div className="flex max-w-[68ch] items-start gap-3 border border-line-strong bg-panel p-4">
              <p className="min-w-0 flex-1 font-mono text-sm leading-relaxed break-words">{citation}</p>
              <CopyButton text={citation} label="Copy the citation" />
            </div>
          </Section>
        </article>
      </div>
    </Page>
  );
}
