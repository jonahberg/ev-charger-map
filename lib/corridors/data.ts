import "server-only";
/**
 * The committed corridor files, bundled with the server code (imported, not
 * read from disk, so they ship with every function that needs them).
 */
import corridorsJson from "@/data/corridors/zef-corridors.json";
import hubsJson from "@/data/corridors/zef-hubs.json";
import interstatesJson from "@/data/corridors/interstates.json";
import portsJson from "@/data/corridors/zef-ports.json";
import type { CorridorsFile, HubsFile, InterstatesFile, PortsFile, RouteData } from "./types";

export const INTERSTATES = interstatesJson as unknown as InterstatesFile;
export const CORRIDORS = corridorsJson as unknown as CorridorsFile;
export const HUBS = hubsJson as unknown as HubsFile;
export const PORTS = portsJson as unknown as PortsFile;

export const ROUTE_IDS = INTERSTATES.routes.map((route) => route.id);

export function findRoute(id: string): RouteData | null {
  return INTERSTATES.routes.find((route) => route.id === id) ?? null;
}
