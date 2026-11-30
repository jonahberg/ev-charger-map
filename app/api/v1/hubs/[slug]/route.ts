import { connection } from "next/server";
import { toApiHub } from "@/lib/hubs/export";
import { apiError, apiJson, preflight } from "../../_lib/respond";
import { hubData } from "../_lib/list";

/** GET /api/v1/hubs/{slug}.json: one hub, with its sources and what its reviewed federal records say. */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  await connection();
  const match = /^([a-z0-9-]{1,200})\.json$/.exec((await params).slug);
  if (!match) return apiError(404, "No such resource. Ask for /api/v1/hubs/{slug}.json with a hub's slug.");

  const { hubs, facts, meta } = await hubData();
  const hub = hubs.find((candidate) => candidate.slug === match[1]);
  if (!hub) return apiError(404, `No hub with slug ${match[1]}.`, { checked: meta.checked });
  return apiJson({
    checked: meta.checked,
    federalAsOf: meta.federalAsOf,
    hub: toApiHub(hub, meta.base, facts[hub.slug] ?? null),
  });
}

export function OPTIONS() {
  return preflight();
}
