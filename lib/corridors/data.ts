import "server-only";
/**
 * The committed interstates file, bundled with the server code (imported, not
 * read from disk, so it ships with every function that needs it).
 */
import interstatesJson from "@/data/corridors/interstates.json";
import type { InterstatesFile, RouteData } from "./types";

export const INTERSTATES = interstatesJson as unknown as InterstatesFile;

export const ROUTE_IDS = INTERSTATES.routes.map((route) => route.id);

export function findRoute(id: string): RouteData | null {
  return INTERSTATES.routes.find((route) => route.id === id) ?? null;
}
