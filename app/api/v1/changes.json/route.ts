import { connection } from "next/server";
import { SOURCE, jsonEnvelopeChunks } from "@/lib/data/export";
import { loadDataset } from "@/lib/data/load";
import { isStoreConfigured, readChangeIndex, vercelBlobStore } from "@/lib/data/store";
import { JSON_TYPE, apiError, apiStream, preflight } from "../_lib/respond";

/**
 * GET /api/v1/changes.json: what changed in each daily snapshot over the last
 * 180 days, newest first. Empty until storage is set up and the refresh runs.
 */
export async function GET() {
  await connection();
  const dataset = await loadDataset();
  let changes: Awaited<ReturnType<typeof readChangeIndex>> = [];
  if (isStoreConfigured()) {
    try {
      changes = await readChangeIndex(vercelBlobStore());
    } catch (error) {
      console.error(`changes.json: ${error instanceof Error ? error.message : String(error)}`);
      return apiError(503, "The change history could not be read. Try again in a few minutes.");
    }
  }
  return apiStream(
    jsonEnvelopeChunks(
      { asOf: dataset.date, source: SOURCE, count: changes.length },
      "changes",
      changes,
      undefined,
      1,
    ),
    JSON_TYPE,
  );
}

export function OPTIONS() {
  return preflight();
}
