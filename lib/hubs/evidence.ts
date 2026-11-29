/**
 * Whether a federal station record shows any sign of serving trucks, beyond
 * its vehicle-class field: a megawatt port, a truck-stop facility, a known
 * truck-charging operator, or truck words in its name. Ported unchanged from
 * the November 28, 2026 audit (data/hubs/research/audit/audit.js, `signals`),
 * which found 7 of the 274 open public sites marked for trucks show any.
 */
import type { Station } from "../data/types";

/** Companies that build charging for medium- and heavy-duty trucks, as the audit verified them. */
export const TRUCK_OPERATORS = {
  /** AFDC network codes. */
  networks: ["WATT_EV"],
  /** Words in a station's name. */
  names: [
    "greenlane",
    "terawatt",
    "forum mobility",
    "voltera",
    "zeem",
    "tesla semi",
    "megacharger",
    "electric island",
    "einride",
  ],
} as const;

const OPERATOR_NAME = new RegExp(TRUCK_OPERATORS.names.join("|"), "i");

/** Name words that point to trucks using the site. */
const TRUCK_NAME =
  /truck ?stop|truckstop|truck plaza|truck station|\bfreight|drayage|\blogistics?\b|\bsemi\b|heavy[- ]duty|kenworth|peterbilt|freightliner|western star|mack trucks?|volvo trucks|navistar|\bhino\b|penske|ryder|rush truck|tec equipment|truck center|truck sales|truck parking|\btruck \d|\btruck$|panynj.*truck|reefer/i;

/** A car maker in the name ("Ford Truck Center") cancels the truck words. */
const CAR_BRANDS =
  /\b(ford|chevrolet|chevy|gmc|dodge|ram|chrysler|jeep|buick|cadillac|toyota|nissan|hyundai|kia|honda|mitsubishi|subaru|mazda|lincoln)\b/i;

export type EvidenceStation = Pick<
  Station,
  "name" | "network" | "facility" | "maxKw" | "connectors" | "portGroups"
>;

export interface TruckEvidence {
  /** An MCS port, or a port rated at 1 MW or more. */
  megawatt: boolean;
  /** AFDC facility type TRUCK_STOP. */
  truckStop: boolean;
  /** A network or name from TRUCK_OPERATORS. */
  truckOperator: boolean;
  /** Truck words in the name, without a car maker's name. */
  truckName: boolean;
  /** Any of the four. */
  any: boolean;
}

export function truckEvidence(station: EvidenceStation): TruckEvidence {
  const megawatt =
    station.connectors.includes("MCS") ||
    station.portGroups.some((group) => group.connector === "MCS") ||
    station.maxKw >= 1000;
  const truckStop = station.facility === "TRUCK_STOP";
  const truckOperator =
    (station.network !== null && (TRUCK_OPERATORS.networks as readonly string[]).includes(station.network)) ||
    OPERATOR_NAME.test(station.name);
  const truckName = TRUCK_NAME.test(station.name) && !CAR_BRANDS.test(station.name);
  return {
    megawatt,
    truckStop,
    truckOperator,
    truckName,
    any: megawatt || truckStop || truckOperator || truckName,
  };
}

/** Open public sites whose federal record marks a medium- or heavy-duty vehicle class: the audit's set. */
export function isMarkedForTrucks(station: Station): boolean {
  return (
    station.access === "public" &&
    station.status === "E" &&
    (station.vehicleClass === "HD" || station.vehicleClass === "MD")
  );
}

/** "N of M sites marked for trucks show any sign of serving them." */
export function markedEvidence(stations: readonly Station[]): { marked: number; withSign: number } {
  let marked = 0;
  let withSign = 0;
  for (const station of stations) {
    if (!isMarkedForTrucks(station)) continue;
    marked += 1;
    if (truckEvidence(station).any) withSign += 1;
  }
  return { marked, withSign };
}
