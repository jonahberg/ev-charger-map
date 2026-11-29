import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Page, PageHeader } from "@/components/page";
import { findRoute, ROUTE_IDS } from "@/lib/corridors/data";

/* Every interstate in the freight network file is prerendered; any other id is a real 404. */
export const ensureStatic = "navigation";

export function generateStaticParams() {
  return ROUTE_IDS.map((id) => ({ id }));
}

type Props = { params: Promise<{ id: string }> };

async function load(params: Props["params"]) {
  const route = findRoute((await params).id);
  if (!route) notFound();
  return route;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const route = await load(params);
  return { title: `${route.name}${route.qualifier ? ` (${route.qualifier})` : ""}` };
}

/** Placeholder: one interstate, its hubs in order and the gaps between them. */
export default async function RoutePage({ params }: Props) {
  const route = await load(params);
  return (
    <Page>
      <PageHeader
        trail={
          <Link href="/routes" className="hover:text-ink">
            Routes
          </Link>
        }
        title={`${route.name}${route.qualifier ? ` (${route.qualifier})` : ""}`}
        lede={`From ${route.from.name}, ${route.from.state} to ${route.to.name}, ${route.to.state}.`}
      />
    </Page>
  );
}
