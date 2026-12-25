import type { Hub } from "./types";

/**
 * Only a bare year or a named calendar quarter has a firm end here.
 * Preserve the source record and the operator's wording for less precise estimates.
 */
export function withCurrentEstimate(hub: Hub, asOf: Date): Hub {
  if (hub.status === "open" || !hub.expected) return hub;
  const period = /^(?:Q([1-4])\s+)?(\d{4})$/i.exec(hub.expected.trim());
  if (!period) return hub;

  const year = Number(period[2]);
  const quarter = Number(period[1] ?? 4);
  const currentYear = asOf.getUTCFullYear();
  const expired = currentYear > year || (currentYear === year && asOf.getUTCMonth() >= quarter * 3);
  return expired ? { ...hub, expected: null } : hub;
}
