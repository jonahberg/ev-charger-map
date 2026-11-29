import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Page, PageHeader, Prose, Section } from "@/components/page";
import { Contents, CopyBlock } from "@/components/site-page/contents";
import { CopyButton } from "@/components/ui/copy-button";
import { formatDate, formatNumber } from "@/lib/format";
import { absoluteUrl, citationText } from "@/lib/seo";
import { SITE } from "@/lib/site";
import { getMethodFacts } from "../methodology/facts";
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

/** Values that are literal query text are set as code; descriptions stay in plain type. */
const PARAMETERS: { name: string; values: string[] | string; fallback: string; code: boolean; meaning: string }[] = [
  {
    name: "class",
    values: ["hd", "truck", "all"],
    fallback: "truck",
    code: true,
    meaning:
      "hd is sites marked heavy-duty; truck is sites marked medium- or heavy-duty; all includes light-duty and not reported.",
  },
  {
    name: "state",
    values: "Two letters, such as CA",
    fallback: "Every state",
    code: false,
    meaning: "Sites in one state or DC.",
  },
  {
    name: "status",
    values: ["open", "planned", "all"],
    fallback: "all",
    code: true,
    meaning: "all includes temporarily unavailable sites.",
  },
  {
    name: "access",
    values: ["public", "private", "all"],
    fallback: "public",
    code: true,
    meaning: "Private sites are reserved for fleets, workplaces or apartment buildings.",
  },
];

const CODE = "font-mono text-[0.875em]";

function Values({ values }: { values: string[] | string }) {
  if (typeof values === "string") return <span className="text-ink-2">{values}</span>;
  return (
    <span className="flex flex-wrap gap-x-2 gap-y-1">
      {values.map((value) => (
        <code key={value} className={CODE}>
          {value}
        </code>
      ))}
    </span>
  );
}

/** One endpoint: the request as code, what it returns, and an example to copy. */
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
    <div className="border-t border-line pt-5">
      <h3 className="flex flex-col gap-1 font-mono text-[0.9375rem] font-medium">
        {paths.map((path) => (
          <code key={path}>
            <span className="text-ink-2">{method}</span> {path}
          </code>
        ))}
      </h3>
      <p className="mt-2 max-w-[31rem] leading-relaxed text-ink-2">{children}</p>
      <div className="mt-3">
        <CopyBlock action={<CopyButton text={example} label={`Copy the example request for ${paths[0]}`} />}>
          <code className="block overflow-x-auto pb-1 font-mono text-sm leading-relaxed whitespace-nowrap">{example}</code>
        </CopyBlock>
      </div>
    </div>
  );
}

export default async function DataPage() {
  const facts = await getMethodFacts();
  const base = absoluteUrl("/").replace(/\/$/, "");
  const citation = citationText(facts.date, "/data");

  return (
    <Page>
      <PageHeader
        title="Take the data"
        lede={`${SITE.name}'s copy of the ${formatNumber(facts.records)} federal fast-charging records, as downloads and a small read-only API. The current snapshot is from ${formatDate(facts.date, "long")}.`}
      />

      <div className="grid gap-x-14 gap-y-8 pt-3 lg:grid-cols-[13rem_minmax(0,1fr)]">
        <aside className="lg:sticky lg:top-6 lg:self-start">
          <Contents
            items={SECTIONS}
            footer={
              <>
                Snapshot of <span className="num">{formatDate(facts.date, "long")}</span>
              </>
            }
          />
        </aside>

        <article className="flex min-w-0 max-w-[46rem] flex-col gap-12">
          <Section id="endpoints" title="Endpoints">
            <Prose>
              <p>
                Every endpoint answers a plain <code className={CODE}>GET</code> request; each one below has an
                example to copy.
              </p>
            </Prose>
            <div className="mt-6 flex flex-col gap-6">
              <Endpoint paths={["/api/v1/summary.json"]} example={`curl ${base}/api/v1/summary.json`}>
                National counts from the current snapshot.
              </Endpoint>
              <Endpoint
                paths={["/api/v1/sites.json", "/api/v1/sites.csv", "/api/v1/sites.geojson"]}
                example={`curl "${base}/api/v1/sites.csv?class=hd&status=open"`}
              >
                The sites themselves, as JSON, CSV or GeoJSON. By default, every public site marked for medium-
                or heavy-duty trucks, in any status. Narrow or widen the list with the{" "}
                <a href="#parameters" className="text-ink underline decoration-ink-3 hover:decoration-ink">
                  query parameters
                </a>
                .
              </Endpoint>
              <Endpoint paths={["/api/v1/sites/{id}.json"]} example={`curl ${base}/api/v1/sites/347218.json`}>
                One site, by its AFDC station ID. The same record has a page at{" "}
                <Link href="/sites/347218" className="text-ink underline decoration-ink-3 hover:decoration-ink">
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
            lede={
              <>
                For <code className={CODE}>/api/v1/sites.json</code>, <code className={CODE}>.csv</code> and{" "}
                <code className={CODE}>.geojson</code>. Leave one out to get its default.
              </>
            }
          >
            <div className="max-w-[44rem] overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="note border-y border-line-strong">
                    <th scope="col" className="py-2.5 pr-4 font-normal">
                      Parameter
                    </th>
                    <th scope="col" className="hidden py-2.5 pr-4 font-normal sm:table-cell">
                      Values
                    </th>
                    <th scope="col" className="hidden py-2.5 pr-4 font-normal sm:table-cell">
                      Default
                    </th>
                    <th scope="col" className="py-2.5 font-normal">
                      Meaning
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {PARAMETERS.map((parameter) => (
                    <tr key={parameter.name} className="border-b border-line align-top">
                      <th scope="row" className="py-3 pr-4 font-normal">
                        <code className={CODE}>{parameter.name}</code>
                        <span className="mt-1.5 block text-sm sm:hidden">
                          <Values values={parameter.values} />
                        </span>
                        <span className="mt-1 block text-sm text-ink-2 sm:hidden">
                          Default:{" "}
                          {parameter.code ? <code className={CODE}>{parameter.fallback}</code> : parameter.fallback}
                        </span>
                      </th>
                      <td className="hidden py-3 pr-4 sm:table-cell">
                        <Values values={parameter.values} />
                      </td>
                      <td className="hidden py-3 pr-4 whitespace-nowrap sm:table-cell">
                        {parameter.code ? (
                          <code className={CODE}>{parameter.fallback}</code>
                        ) : (
                          <span className="text-ink-2">{parameter.fallback}</span>
                        )}
                      </td>
                      <td className="py-3 leading-relaxed text-ink-2">{parameter.meaning}</td>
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
            <div className="max-w-[44rem] overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="note border-y border-line-strong">
                    <th scope="col" className="py-2.5 pr-4 font-normal">
                      Field
                    </th>
                    <th scope="col" className="hidden py-2.5 pr-4 font-normal md:table-cell">
                      Type
                    </th>
                    <th scope="col" className="py-2.5 font-normal">
                      Meaning
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(FIELDS).map(([name, field]) => (
                    <tr key={name} id={`field-${name}`} className="scroll-mt-6 border-b border-line align-top">
                      <th scope="row" className="py-3 pr-4 font-normal">
                        <code className={CODE}>{name}</code>
                      </th>
                      <td className="hidden py-3 pr-4 whitespace-nowrap text-ink-2 md:table-cell">
                        <code className={CODE}>{field.type}</code>
                      </td>
                      <td className="py-3 leading-relaxed">
                        {field.meaning}
                        <code className={`mt-1 block text-ink-2 md:hidden ${CODE}`}>{field.type}</code>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>

          <Section id="terms" title="Terms">
            <Prose>
              <p className="text-xl leading-[1.45]">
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
            <CopyBlock action={<CopyButton text={citation} label="Copy the citation" />}>
              <p className="leading-relaxed break-words">{citation}</p>
            </CopyBlock>
          </Section>
        </article>
      </div>
    </Page>
  );
}
