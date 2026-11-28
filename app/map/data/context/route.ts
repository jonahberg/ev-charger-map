import { getContextPayload } from "@/lib/finder/server";

/**
 * Every public fast-charging site whose federal record is marked light-duty
 * only or does not report a vehicle class, as compact arrays (see
 * lib/finder/context.ts). The map loads it only when a reader asks to see every
 * fast-charging site. Prerendered, and refreshed with the dataset.
 */
export async function GET() {
  return Response.json(await getContextPayload());
}
