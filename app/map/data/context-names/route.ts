import { getContextNames } from "@/lib/finder/server";

/** Names and cities for the sites in /map/data/context, in the same order. Loaded after the dots are drawn. */
export async function GET() {
  return Response.json(await getContextNames());
}
