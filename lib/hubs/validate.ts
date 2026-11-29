/**
 * The rules every record in the hub list keeps. `scripts/build-hubs.ts` refuses
 * to write a list that breaks them, and `tests/hubs-data.test.ts` checks the
 * committed list against the same rules.
 */
import { STATE_NAMES } from "../data/labels";
import { addressKey } from "./normalize";
import {
  HUB_ACCESS,
  HUB_CONNECTORS,
  HUB_COORDS_FROM,
  HUB_SOURCE_KINDS,
  HUB_STATUSES,
  type Hub,
} from "./types";

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const PARTIAL = /^\d{4}(-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01]))?)?$/;

function isDay(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const match = DAY.exec(value);
  if (!match) return false;
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

const isText = (value: unknown): value is string => typeof value === "string" && value.trim() !== "";
const isTextOrNull = (value: unknown) => value === null || isText(value);
const isPartialOrNull = (value: unknown) =>
  value === null || (typeof value === "string" && PARTIAL.test(value));
const oneOf = <T>(list: readonly T[], value: unknown): value is T => list.includes(value as T);

/** Every problem with one record, as short sentences. Empty when the record is sound. */
export function validateHub(input: unknown): string[] {
  const problems: string[] = [];
  const hub = (input ?? {}) as Partial<Record<keyof Hub, unknown>>;
  const fail = (message: string) => problems.push(message);

  if (!isText(hub.slug) || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(hub.slug)) fail("slug is missing or malformed");
  for (const key of ["name", "operator", "city"] as const) if (!isText(hub[key])) fail(`${key} is missing`);
  for (const key of ["host", "street", "accessNote", "trailerNote", "notes"] as const) {
    if (!isTextOrNull(hub[key])) fail(`${key} must be text or null`);
  }
  if (typeof hub.state !== "string" || !(hub.state in STATE_NAMES)) {
    fail(`state ${JSON.stringify(hub.state)} is not a two-letter state code`);
  }

  if (!oneOf(HUB_STATUSES, hub.status))
    fail(`status ${JSON.stringify(hub.status)} is not one of ${HUB_STATUSES.join(", ")}`);
  if (!oneOf(HUB_ACCESS, hub.access))
    fail(`access ${JSON.stringify(hub.access)} is not one of ${HUB_ACCESS.join(", ")}`);
  if (!isPartialOrNull(hub.opened))
    fail(`opened ${JSON.stringify(hub.opened)} is not YYYY, YYYY-MM or YYYY-MM-DD`);
  // Operators state openings loosely ("Q1 2027", "early 2027"), so `expected` keeps their words.
  if (hub.expected !== null && (hub.expected.trim() === "" || hub.expected.length > 40))
    fail(`expected ${JSON.stringify(hub.expected)} must be the operator’s words in 40 characters or fewer`);

  const hasPoint = hub.lat !== null || hub.lng !== null || hub.coordsFrom !== null;
  if (hasPoint) {
    if (typeof hub.lat !== "number" || hub.lat < 17 || hub.lat > 72)
      fail(`lat ${JSON.stringify(hub.lat)} is not a U.S. latitude`);
    if (typeof hub.lng !== "number" || hub.lng < -180 || hub.lng > -60)
      fail(`lng ${JSON.stringify(hub.lng)} is not a U.S. longitude`);
    if (!oneOf(HUB_COORDS_FROM, hub.coordsFrom))
      fail(`coordsFrom ${JSON.stringify(hub.coordsFrom)} is not one of ${HUB_COORDS_FROM.join(", ")}`);
  }

  if (!Array.isArray(hub.chargers)) fail("chargers must be a list");
  else {
    hub.chargers.forEach((entry, index) => {
      const item = (entry ?? {}) as Record<string, unknown>;
      const label = `chargers[${index}]`;
      if (item.count !== null && !(Number.isInteger(item.count) && (item.count as number) > 0)) {
        fail(`${label} count ${JSON.stringify(item.count)} is not a positive whole number`);
      }
      if (item.connector !== null && !oneOf(HUB_CONNECTORS, item.connector)) {
        fail(
          `${label} connector ${JSON.stringify(item.connector)} is not one of ${HUB_CONNECTORS.join(", ")} or null`,
        );
      }
      if (item.kw !== null && !(typeof item.kw === "number" && item.kw > 0))
        fail(`${label} kw ${JSON.stringify(item.kw)} is not a positive number`);
    });
  }
  const pull = hub.pullThrough;
  if (!(pull === null || typeof pull === "boolean" || (Number.isInteger(pull) && (pull as number) >= 0))) {
    fail(`pullThrough ${JSON.stringify(pull)} must be a count, true, false or null`);
  }

  if (!Array.isArray(hub.sources) || hub.sources.length === 0) fail("has no sources");
  else {
    hub.sources.forEach((entry, index) => {
      const item = (entry ?? {}) as Record<string, unknown>;
      const label = `sources[${index}]`;
      if (!isText(item.url) || !/^https?:\/\/\S+$/.test(item.url)) fail(`${label} has no URL`);
      if (!isText(item.publisher)) fail(`${label} has no publisher`);
      if (!oneOf(HUB_SOURCE_KINDS, item.kind))
        fail(`${label} kind ${JSON.stringify(item.kind)} is not one of ${HUB_SOURCE_KINDS.join(", ")}`);
      if (!(item.published === null || isDay(item.published)))
        fail(`${label} published ${JSON.stringify(item.published)} is not YYYY-MM-DD or null`);
      if (!isDay(item.read)) fail(`${label} read ${JSON.stringify(item.read)} is not a YYYY-MM-DD date`);
      if (typeof item.supports !== "string") fail(`${label} supports must be text`);
      if (!isText(item.quote)) fail(`${label} has no quote`);
    });
    const allPress = hub.sources.every((entry) => (entry as { kind?: unknown })?.kind === "press");
    if (allPress && hub.confidence !== "reported")
      fail('confidence must be "reported" when every source is press');
  }
  if (hub.confidence !== "confirmed" && hub.confidence !== "reported") {
    fail(`confidence ${JSON.stringify(hub.confidence)} is not confirmed or reported`);
  }

  if (!Array.isArray(hub.federalIds) || !hub.federalIds.every((id) => Number.isInteger(id) && id > 0)) {
    fail("federalIds must be a list of AFDC station ids");
  }
  if (typeof hub.federalReviewed !== "boolean") fail("federalReviewed must be true or false");
  if (!isDay(hub.checked)) fail(`checked ${JSON.stringify(hub.checked)} is not a YYYY-MM-DD date`);
  return problems;
}

/** Pairs of records that break "one record per hub": the same slug, or the same street address. */
export function findDuplicates(hubs: readonly Hub[]): string[] {
  const problems: string[] = [];
  const bySlug = new Map<string, Hub>();
  const byAddress = new Map<string, Hub>();
  for (const hub of hubs) {
    const twin = bySlug.get(hub.slug);
    if (twin) problems.push(`two records have the slug ${hub.slug}`);
    else bySlug.set(hub.slug, hub);
    const key = addressKey(hub.street, hub.city, hub.state);
    if (!key) continue;
    const same = byAddress.get(key);
    if (same) problems.push(`${same.slug} and ${hub.slug} share the address ${key}`);
    else byAddress.set(key, hub);
  }
  return problems;
}

/** The list's order: state, then city, then name. */
export function compareHubs(a: Hub, b: Hub): number {
  return (
    a.state.localeCompare(b.state) ||
    a.city.localeCompare(b.city) ||
    a.name.localeCompare(b.name) ||
    a.slug.localeCompare(b.slug)
  );
}
