/**
 * What a hub's chargers offer, and to whom. A hub's `access` says who may
 * charge there, but one kind of charger can be narrower than the hub: a
 * Megacharger is Tesla's own plug, so only a Tesla Semi charges at it,
 * whatever the hub's access says. At a hub whose access is Tesla Semi only
 * ("maker-network") every charger is. The list, the hub page, the route check
 * and the downloads all read a hub's chargers through these functions, so the
 * rule lives here once. Pure, with a test in tests/hubs-chargers.test.ts.
 */
import { formatNumber, formatPower } from "../format";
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

/**
 * Entries with the same plug and power, merged into one for display, so a hub
 * page never shows one line twice ("10 chargers at 350 kW" twice becomes "20
 * chargers at 350 kW"). Counts add up when every merged entry gives one, and
 * stay not stated when none does; entries that mix the two stay apart. Keeps
 * the order in which each kind first appears.
 */
export function mergeChargers(chargers: readonly HubChargers[]): HubChargers[] {
  const kinds = new Map<string, HubChargers[]>();
  for (const entry of chargers) {
    const key = `${entry.connector ?? ""}|${entry.kw ?? ""}`;
    kinds.set(key, [...(kinds.get(key) ?? []), entry]);
  }
  return [...kinds.values()].flatMap((entries) => {
    if (entries.length === 1) return entries;
    const counted = entries.filter((entry) => entry.count !== null);
    if (counted.length === entries.length) {
      return [{ ...entries[0], count: counted.reduce((sum, entry) => sum + (entry.count ?? 0), 0) }];
    }
    return counted.length === 0 ? [{ ...entries[0] }] : entries;
  });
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
 * The top power in words, by one rule for the list and the route table, so
 * neither can overstate it (the hub page states each kind's own power and no
 * top power): "400 kW" when every kind of charger
 * states its power, so nothing there is known to be faster; otherwise only
 * what is stated, "72 at 400 kW", which a page never sets after "up to".
 * Null when no source states a power.
 */
export function topPowerWords(chargers: readonly HubChargers[]): { words: string; complete: boolean } | null {
  const power = statedPower(chargers);
  if (!power) return null;
  const kw = formatPower(power.kw);
  if (power.complete) return { words: kw, complete: true };
  return {
    words: power.count === null ? `some at ${kw}` : `${formatNumber(power.count)} at ${kw}`,
    complete: false,
  };
}

/**
 * The highest power any source states for the chargers the hub's access
 * applies to, in kW: the files' `top_kw`. Null when none states one.
 */
export function topKw(hub: Chargers): number | null {
  return statedPower(offeredChargers(hub))?.kw ?? null;
}
