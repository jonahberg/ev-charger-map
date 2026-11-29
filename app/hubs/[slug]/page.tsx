import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Page, PageHeader } from "@/components/page";
import { getHub, getHubSlugs } from "@/lib/hubs/queries";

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
    title: `${hub.name}, ${hub.city}, ${hub.state}`,
    alternates: { canonical: `/hubs/${hub.slug}` },
  };
}

/** Placeholder: one hub's page. */
export default async function HubPage({ params }: Props) {
  const hub = await load(params);
  return (
    <Page>
      <PageHeader
        trail={
          <Link href="/" className="hover:text-ink">
            Hubs
          </Link>
        }
        title={hub.name}
        lede={`${hub.operator} in ${hub.city}, ${hub.state}.`}
      />
    </Page>
  );
}
