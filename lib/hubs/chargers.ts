/**
 * What a hub's chargers offer, and to whom. A hub's `access` says who may
 * charge there, but one kind of charger can be narrower than the hub: a
 * Megacharger is Tesla's own plug, so only a Tesla Semi charges at it,
 * whatever the hub's access says. At a hub whose access is Tesla Semi only
 * ("maker-network") every charger is. The list, the hub page, the route check
 * and the downloads all read a hub's chargers through these functions, so the
 * rule lives here once. Pure, with a test in tests/hubs-chargers.test.ts.
 */
import type { Hub, HubChargers, HubConnector } from "./types";

type Chargers = Pick<Hub, "access" | "chargers">;

/** An MCS or Megacharger plug. */
export function isMegawattConnector(connector: HubConnector | null): boolean {
  return connector === "MCS" || connector === "Megacharger";
}

export const isMegawatt = (entry: Pick<HubChargers, "connector">) => isMegawattConnector(entry.connector);

/** A charger only a Tesla Semi may use: a Megacharger anywhere, and every charger at a Tesla Semi only hub. */
export function isTeslaOnly(hub: Pick<Hub, "access">, entry: Pick<HubChargers, "connector">): boolean {
  return hub.access === "maker-network" || entry.connector === "Megacharger";
}

/**
 * The chargers the hub's stated access applies to: every one at a Tesla Semi
 * only hub, and all but the Megachargers anywhere else.
 */
export function offeredChargers(hub: Chargers): HubChargers[] {
  if (hub.access === "maker-network") return [...hub.chargers];
  return hub.chargers.filter((entry) => !isTeslaOnly(hub, entry));
}

/**
 * The chargers that are for the Tesla Semi only at a hub whose access says
 * more: its Megachargers. Empty at a Tesla Semi only hub, whose access already
 * says so.
 */
export function teslaOnlyChargers(hub: Chargers): HubChargers[] {
  if (hub.access === "maker-network") return [];
  return hub.chargers.filter((entry) => isTeslaOnly(hub, entry));
}

/** At least one megawatt plug of any kind: an MCS or Megacharger entry. */
export function hasMegawatt(hub: Pick<Hub, "chargers">): boolean {
  return hub.chargers.some(isMegawatt);
}

/**
 * A megawatt plug that is not for the Tesla Semi only: an MCS entry at a hub
 * whose access is not Tesla Semi only. The front page's "Megawatt, any make".
 */
export function hasMegawattAnyMake(hub: Chargers): boolean {
  return hub.chargers.some((entry) => isMegawatt(entry) && !isTeslaOnly(hub, entry));
}

/** Every megawatt plug at the hub is for the Tesla Semi only. False for a hub with none. */
export function megawattTeslaOnly(hub: Chargers): boolean {
  return hasMegawatt(hub) && !hasMegawattAnyMake(hub);
}

/** The highest power a source states among some chargers. */
export interface StatedPower {
  /** In kW. */
  kw: number;
  /** Every kind of charger states its power, so nothing there is known to be faster. */
  complete: boolean;
  /** The chargers stated at that power, or null when a count is missing. */
  count: number | null;
}

/** The highest power any source states among `chargers`, or null when none states one. */
export function statedPower(chargers: readonly HubChargers[]): StatedPower | null {
  const powers = chargers.map((entry) => entry.kw).filter((kw): kw is number => kw !== null && kw > 0);
  if (powers.length === 0) return null;
  const kw = Math.max(...powers);
  const at = chargers.filter((entry) => entry.kw === kw);
  const count = at.some((entry) => entry.count === null)
    ? null
    : at.reduce((sum, entry) => sum + (entry.count ?? 0), 0);
  return { kw, complete: chargers.every((entry) => entry.kw !== null && entry.kw > 0), count };
}

/**
 * The highest power any source states for the chargers the hub's access
 * applies to, in kW: the files' `top_kw`. Null when none states one.
 */
export function topKw(hub: Chargers): number | null {
  return statedPower(offeredChargers(hub))?.kw ?? null;
}
