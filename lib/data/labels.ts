import type { Connector, Status, VehicleClass } from "./types";

/** Display names for AFDC network codes. Codes not listed are shown as published. */
const NETWORKS: Record<string, string> = {
  "Non-Networked": "Independent",
  "ChargePoint Network": "ChargePoint",
  "Blink Network": "Blink",
  "eVgo Network": "EVgo",
  "Electrify America": "Electrify America",
  "EV Connect": "EV Connect",
  Tesla: "Tesla",
  "Tesla Destination": "Tesla Destination",
  WATT_EV: "WattEV",
  POWERPUMP: "PowerPump",
  TURNONGREEN: "TurnOnGreen",
  IN_CHARGE: "InCharge",
  BP_PULSE: "bp pulse",
  SHELL_RECHARGE: "Shell Recharge",
  IONNA: "IONNA",
  MERCEDES_BENZ: "Mercedes-Benz",
  FORD_CHARGE: "Ford",
  RIVIAN_ADVENTURE: "Rivian Adventure",
  RIVIAN_WAYPOINTS: "Rivian Waypoints",
  GRAVITI_ENERGY: "Graviti Energy",
  RED_E: "Red E",
  EVCS: "EVCS",
  EVRANGE: "EV Range",
  WALMART: "Walmart",
  CIRCLE_K: "Circle K",
  PILOT: "Pilot",
  LOVES: "Love's",
  FRANCIS: "Francis Energy",
  FCN: "Francis Energy",
  EVGATEWAY: "EVgateway",
  CHARGELAB: "ChargeLab",
  FLO: "FLO",
  FPLEV: "FPL EVolution",
  NOODOE: "Noodoe",
  OpConnect: "OpConnect",
  UNIVERSAL: "Universal EV",
  ZEFNET: "ZEF Energy",
  SEVEN_ELEVEN: "7-Eleven",
  "7CHARGE": "7Charge",
  CHAEVI: "Chaevi",
  ENVIROSPARK: "EnviroSpark",
  ELECTRIC_ERA: "Electric Era",
  REVEL: "Revel",
  GM_ENERGY: "GM Energy",
  KWIK_CHARGE: "Kwik Charge",
  BUC_EES: "Buc-ee's",
};

/** A readable name for an AFDC network code. Unknown codes become Title Case words. */
export function networkName(code: string | null): string {
  if (!code) return "Not reported";
  const known = NETWORKS[code];
  if (known) return known;
  if (!/^[A-Z0-9_]+$/.test(code)) return code;
  return code
    .split("_")
    .map((word) => (word.length <= 3 ? word : word[0] + word.slice(1).toLowerCase()))
    .join(" ");
}

export const VEHICLE_CLASS_LABEL: Record<"HD" | "MD" | "LD" | "none", string> = {
  HD: "Heavy-duty",
  MD: "Medium-duty",
  LD: "Light-duty only",
  none: "Not reported",
};

export const VEHICLE_CLASS_DETAIL: Record<"HD" | "MD" | "LD" | "none", string> = {
  HD: "Class 7–8 trucks",
  MD: "Class 3–6 trucks",
  LD: "Class 1–2 cars and pickups",
  none: "The record does not say",
};

export function vehicleClassKey(value: VehicleClass): "HD" | "MD" | "LD" | "none" {
  return value ?? "none";
}

export const STATUS_LABEL: Record<Status, string> = {
  E: "Open",
  P: "Planned",
  T: "Temporarily unavailable",
};

export const CONNECTOR_LABEL: Record<Connector, string> = {
  MCS: "MCS (megawatt)",
  CCS: "CCS",
  NACS: "NACS (J3400)",
  CHAdeMO: "CHAdeMO",
  J1772: "J1772",
};

const FACILITY_OVERRIDES: Record<string, string> = {
  MUNI_GOV: "Municipal government",
  FED_GOV: "Federal government",
  STATE_GOV: "State government",
  B_AND_B: "Bed and breakfast",
  RV_PARK: "RV park",
  STANDALONE_STATION: "Standalone charging site",
  FUEL_RESELLER: "Fuel reseller",
  MULTI_UNIT_DWELLING: "Apartment building",
  OFFICE_BLDG: "Office building",
  BREWERY_DISTILLERY_WINERY: "Brewery, distillery or winery",
  PUBLIC: "Public site",
};

/** A readable name for an AFDC facility type code. */
export function facilityName(code: string | null): string | null {
  if (!code) return null;
  const known = FACILITY_OVERRIDES[code];
  if (known) return known;
  const words = code.toLowerCase().split("_").join(" ");
  return words[0].toUpperCase() + words.slice(1);
}

export const STATE_NAMES: Record<string, string> = {
  AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California", CO: "Colorado",
  CT: "Connecticut", DE: "Delaware", DC: "District of Columbia", FL: "Florida", GA: "Georgia",
  HI: "Hawaii", ID: "Idaho", IL: "Illinois", IN: "Indiana", IA: "Iowa", KS: "Kansas", KY: "Kentucky",
  LA: "Louisiana", ME: "Maine", MD: "Maryland", MA: "Massachusetts", MI: "Michigan", MN: "Minnesota",
  MS: "Mississippi", MO: "Missouri", MT: "Montana", NE: "Nebraska", NV: "Nevada", NH: "New Hampshire",
  NJ: "New Jersey", NM: "New Mexico", NY: "New York", NC: "North Carolina", ND: "North Dakota",
  OH: "Ohio", OK: "Oklahoma", OR: "Oregon", PA: "Pennsylvania", PR: "Puerto Rico", RI: "Rhode Island",
  SC: "South Carolina", SD: "South Dakota", TN: "Tennessee", TX: "Texas", UT: "Utah", VT: "Vermont",
  VA: "Virginia", WA: "Washington", WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming",
};
