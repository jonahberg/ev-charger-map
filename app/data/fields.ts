import type { Station } from "@/lib/data/types";

/**
 * One plain sentence per field of a site record, as served by the API and
 * downloads. Typed against Station so a new field cannot go undocumented.
 */
export const FIELDS: Record<keyof Station, { type: string; meaning: string }> = {
  id: {
    type: "integer",
    meaning: "The AFDC station ID, the same number used in the federal record's link and in this site's page address.",
  },
  name: { type: "string", meaning: "The site name as AFDC publishes it." },
  street: { type: "string or null", meaning: "The street address, or null when the record has none." },
  city: { type: "string", meaning: "The city, or an empty string when the record has none." },
  state: { type: "string", meaning: "The two-letter state code; PR is Puerto Rico." },
  zip: { type: "string or null", meaning: "The ZIP code, or null when the record has none." },
  lat: { type: "number", meaning: "Latitude in decimal degrees, rounded to five places (about a metre)." },
  lng: { type: "number", meaning: "Longitude in decimal degrees, rounded to five places (about a metre)." },
  network: {
    type: "string or null",
    meaning: "AFDC's code for the charging network, such as WATT_EV or Non-Networked, or null when not given.",
  },
  status: {
    type: '"E", "P" or "T"',
    meaning: "E is open, P is planned (permitted or under construction) and T is temporarily unavailable.",
  },
  access: {
    type: '"public" or "private"',
    meaning: "Private sites are reserved for fleets, workplaces or apartment buildings; every other site is public.",
  },
  vehicleClass: {
    type: '"HD", "MD", "LD" or null',
    meaning:
      "The largest vehicle the record says can physically reach the site: HD is Class 7–8, MD Class 3–6, LD Class 1–2, and null means not reported.",
  },
  maxKw: {
    type: "number",
    meaning: "The highest rated power of any DC fast port at the site, in kilowatts, or 0 when no port reports one.",
  },
  ports: { type: "integer", meaning: "The number of DC fast ports at the site." },
  connectors: {
    type: "array of strings",
    meaning: "The DC fast connector types at the site, from MCS, CCS, NACS and CHAdeMO.",
  },
  portGroups: {
    type: "array of objects",
    meaning:
      "The DC fast ports grouped by connector and rated power, each group with its connector, kw (0 when not reported) and count.",
  },
  facility: {
    type: "string or null",
    meaning: "AFDC's site type code, such as TRUCK_STOP or SHOPPING_CENTER, or null when not given.",
  },
  owner: {
    type: "string or null",
    meaning:
      "AFDC's owner type code: P private, T utility, LG local government, SG state, FG federal, J jointly owned, or null.",
  },
  hours: { type: "string or null", meaning: "The hours of operation as free text from the record, or null." },
  pricing: { type: "string or null", meaning: "Pricing as free text from the record, or null." },
  phone: { type: "string or null", meaning: "The site's phone number as published, or null." },
  opened: {
    type: "date or null",
    meaning: "The date the site began offering the fuel, YYYY-MM-DD; AFDC says some open dates are approximate.",
  },
  expected: {
    type: "date or null",
    meaning:
      "For planned sites the expected opening date, for temporarily unavailable ones the expected reopening date; AFDC calls these estimates.",
  },
  confirmed: { type: "date or null", meaning: "The date AFDC last confirmed the record's details." },
  updated: { type: "date or null", meaning: "The date the record was last changed." },
  funding: {
    type: "array of strings",
    meaning: "Federal funding programs AFDC records for the site's chargers: NEVI, CFI or EVC-RAA; empty when none.",
  },
  restricted: {
    type: "boolean or null",
    meaning:
      "For public sites, true when the site is reserved for patrons of a business, such as hotel guests; null when not given.",
  },
};
