import { getPublicStation } from "@/lib/finder/server";

/** The full federal record for one public site, for the map's details sheet. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const raw = (await params).id;
  const id = /^\d{1,9}$/.test(raw) ? Number(raw) : 0;
  const station = id ? await getPublicStation(id) : null;
  if (!station) return Response.json({ error: "No public site has that id." }, { status: 404 });
  return Response.json(station, { headers: { "cache-control": "public, max-age=3600" } });
}
