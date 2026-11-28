import { timingSafeEqual } from "node:crypto";
import { invalidateByTag } from "@vercel/functions";
import { revalidateTag } from "next/cache";
import { AfdcError, fetchDataset } from "@/lib/data/afdc";
import { changeCounts } from "@/lib/data/diff";
import { loadSeed, primeDataset } from "@/lib/data/load";
import { DATASET_TAG } from "@/lib/data/queries";
import { isStoreConfigured, runRefresh, vercelBlobStore } from "@/lib/data/store";

/** Two AFDC pulls (the public one is about 72 MB) plus the Blob writes. */
export const maxDuration = 300;

/** Both pulls, retries and waits included, end by this point, leaving a minute to diff and store. */
const PULL_BUDGET_MS = 240_000;

function reply(status: number, body: Record<string, unknown>): Response {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

/**
 * Vercel Schedules calls this path with `Authorization: Bearer $CRON_SECRET`.
 * Without the secret set, nothing can run it.
 */
function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) {
    console.error("refresh: CRON_SECRET is not set, so every request is refused.");
    return false;
  }
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** POST /api/refresh: the daily AFDC pull. See lib/data/README.md. */
export async function POST(request: Request) {
  if (!authorized(request)) return reply(401, { ok: false, reason: "Unauthorized." });
  if (!isStoreConfigured()) {
    return reply(503, {
      ok: false,
      reason:
        "Blob storage is not configured (BLOB_STORE_ID or BLOB_READ_WRITE_TOKEN), so there is nowhere to keep a snapshot.",
    });
  }
  const apiKey = process.env.AFDC_API_KEY?.trim();
  if (!apiKey) return reply(503, { ok: false, reason: "AFDC_API_KEY is not set." });

  const started = performance.now();
  const deadline = Date.now() + PULL_BUDGET_MS;
  try {
    const result = await runRefresh({
      store: vercelBlobStore(),
      pull: () => fetchDataset({ apiKey, deadline }),
      seed: loadSeed,
    });
    if (!result.ok) {
      console.error(`refresh refused: ${result.reason}`);
      return reply(422, {
        ok: false,
        stored: false,
        reason: result.reason,
        pulled: result.pulled,
        previous: result.previous,
      });
    }

    primeDataset(result.dataset);
    revalidateTag(DATASET_TAG, "max");
    await invalidateByTag(DATASET_TAG);

    const summary = {
      ok: true,
      stored: true,
      date: result.dataset.date,
      fetchedAt: result.dataset.fetchedAt,
      count: result.dataset.stations.length,
      previous: result.previous,
      changes: changeCounts(result.changes),
      written: result.written,
      seconds: Math.round((performance.now() - started) / 100) / 10,
    };
    console.log(`refresh stored ${summary.date}: ${summary.count} sites, ${summary.changes.total} changes`);
    return reply(200, summary);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`refresh failed: ${message}`);
    return reply(error instanceof AfdcError ? 502 : 500, { ok: false, stored: false, reason: message });
  }
}
