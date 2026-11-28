import "server-only";
import { textStream } from "@/lib/data/export";
import { DATASET_TAG } from "@/lib/data/queries";

/** Any site may read the API from the browser. */
const CORS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
  "Access-Control-Expose-Headers": "Content-Disposition",
};

/**
 * Browsers keep a copy for 5 minutes. Vercel's CDN keeps one for an hour and
 * then serves it while it fetches a new one, for up to a day. The refresh
 * purges the CDN copies by the dataset tag, so a new snapshot shows up within
 * the hour even when a purge is missed.
 */
const CACHED: Record<string, string> = {
  "Cache-Control": "public, max-age=300",
  "Vercel-CDN-Cache-Control": "max-age=3600, stale-while-revalidate=86400",
  "Vercel-Cache-Tag": DATASET_TAG,
};

const UNCACHED: Record<string, string> = { "Cache-Control": "no-store" };

function headers(contentType: string, cache: boolean, extra?: Record<string, string>): Headers {
  return new Headers({
    ...CORS,
    ...(cache ? CACHED : UNCACHED),
    "Content-Type": contentType,
    "X-Content-Type-Options": "nosniff",
    ...extra,
  });
}

export const JSON_TYPE = "application/json; charset=utf-8";
export const CSV_TYPE = "text/csv; charset=utf-8; header=present";
export const GEOJSON_TYPE = "application/geo+json; charset=utf-8";

/** A small JSON body, cached at the CDN. */
export function apiJson(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: headers(JSON_TYPE, true) });
}

/**
 * A large body sent as a stream of chunks. Vercel's 4.5 MB response cap applies
 * to buffered responses, not streamed ones, so every site format can be served
 * whole.
 */
export function apiStream(
  chunks: Iterable<string>,
  contentType: string,
  extra?: Record<string, string>,
): Response {
  return new Response(textStream(chunks), { status: 200, headers: headers(contentType, true, extra) });
}

/**
 * An error as JSON. 404s depend on the snapshot, so they cache like data; other
 * errors are not cached.
 */
export function apiError(status: number, message: string, extra?: Record<string, unknown>): Response {
  return new Response(JSON.stringify({ error: message, ...extra }), {
    status,
    headers: headers(JSON_TYPE, status === 404),
  });
}

/** CORS preflight. Plain GETs do not need one, but some clients send it anyway. */
export function preflight(): Response {
  return new Response(null, {
    status: 204,
    headers: { ...CORS, "Access-Control-Allow-Headers": "*", "Access-Control-Max-Age": "86400" },
  });
}
