/** The words the site shows for each hub value. One word per thing; see AGENTS.md. */
import type { Hub, HubAccess, HubConnector, HubCoordsFrom, HubStatus } from "./types";

export const STATUS_LABEL: Record<HubStatus, string> = {
  open: "Open",
  building: "Being built",
  announced: "Announced",
};

/** "maker-network" reads "Tesla Semi only" while Tesla's is the only truck maker's network on the list. */
export const ACCESS_LABEL: Record<HubAccess, string> = {
  "any-truck": "Any truck",
  reservation: "By reservation",
  account: "Account needed",
  "maker-network": "Tesla Semi only",
  unknown: "Access not stated",
};

export const CONNECTOR_LABEL: Record<HubConnector, string> = {
  CCS: "CCS",
  MCS: "MCS",
  Megacharger: "Megacharger",
  NACS: "NACS",
  CHAdeMO: "CHAdeMO",
  other: "Other plug",
};

export function connectorLabel(connector: HubConnector | null): string {
  return connector ? CONNECTOR_LABEL[connector] : "Plug not stated";
}

export const COORDS_LABEL: Record<HubCoordsFrom, string> = {
  operator: "From the operator's page",
  geocoder: "From the street address",
  federal: "From its federal record",
  city: "City center, approximate",
};

export const CONFIDENCE_LABEL: Record<Hub["confidence"], string> = {
  confirmed: "Confirmed",
  reported: "Reported",
};
