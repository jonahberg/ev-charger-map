import { connection } from "next/server";
import { SOURCE, toApiSite } from "@/lib/data/export";
import { loadDataset } from "@/lib/data/load";
import { apiError, apiJson, preflight } from "../../_lib/respond";

/** GET /api/v1/sites/{id}.json: one site, public or private, any status. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  await connection();
  const raw = (await params).id;
  const match = /^(\d{1,12})\.json$/.exec(raw);
  if (!match)
    return apiError(404, `No such resource. Ask for /api/v1/sites/{id}.json with a numeric AFDC id.`);

  const id = Number(match[1]);
  const dataset = await loadDataset();
  const station = dataset.stations.find((candidate) => candidate.id === id);
  if (!station)
    return apiError(404, `No site with id ${id} in the ${dataset.date} snapshot.`, { asOf: dataset.date });
  return apiJson({ asOf: dataset.date, source: SOURCE, site: toApiSite(station) });
}

export function OPTIONS() {
  return preflight();
}
