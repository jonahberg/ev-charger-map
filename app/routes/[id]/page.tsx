import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Page, PageHeader } from "@/components/page";
import { RouteCheck, RouteCheckFallback } from "@/components/routes/route-check";
import { ROUTE_IDS } from "@/lib/corridors/data";
import { getRouteCheckData } from "../_lib/queries";

/*
 * Every interstate in the freight network file is prerendered; any other id is
 * a real 404. The controls live in the URL and are read in the browser, so the
 * prerendered page holds the default stretch and the client takes over.
 */
export const ensureStatic = "navigation";

export function generateStaticParams() {
  return ROUTE_IDS.map((id) => ({ id }));
}

type Props = { params: Promise<{ id: string }> };

async function load(params: Props["params"]) {
  const data = await getRouteCheckData((await params).id);
  if (!data) notFound();
  return data;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const data = await load(params);
  const from = data.places[0];
  const to = data.places[data.places.length - 1];
  return {
    title: `Can an electric truck run ${data.name}?`,
    description: `Truck charging hubs along ${data.name} from ${from.name}, ${from.state} to ${to.name}, ${to.state}, in order, and the longest stretch without one.`,
    alternates: { canonical: `/routes/${data.id}` },
  };
}

const trail = (
  <Link href="/routes" className="hover:text-ink">
    Routes
  </Link>
);

/* The id is URL data, so the page reads it inside Suspense; the shell a link loads first is the trail. */
export default function RoutePage({ params }: Props) {
  return (
    <Suspense
      fallback={
        <Page className="min-h-[80vh]">
          <div className="note">{trail}</div>
        </Page>
      }
    >
      <RouteContent params={params} />
    </Suspense>
  );
}

async function RouteContent({ params }: Props) {
  const data = await load(params);
  return (
    <Page>
      <PageHeader trail={trail} title={`Can an electric truck run ${data.name}?`} />
      <Suspense fallback={<RouteCheckFallback data={data} />}>
        <RouteCheck data={data} />
      </Suspense>
    </Page>
  );
}
