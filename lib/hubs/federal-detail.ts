/**
 * What a hub's reviewed federal records say in full, for its page: each
 * record's status, the date a planned record expects, its vehicle class, and
 * its chargers by connector and power. Pure; the page reads the snapshot.
 * The label itself comes from ./federal.ts.
 *
 * The same records, summed (`federalFacts`), give the list, the downloads and
 * the route check what a hub's federal record says. A federal record is a
 * cross-check, not a source: its figures are never written into the hub's own
 * fields, and wherever they are shown they are marked as the record's.
 */
import { STATUS_NAME } from "../data/export";
import type { Connector, PortGroup, Station, Status, VehicleClass } from "../data/types";
import { formatNumber, formatPartialDate, formatPower, plural } from "../format";
import type { Hub } from "./types";

/** The federal locator's page for one station record. */
export function stationUrl(id: number): string {
  return `https://afdc.energy.gov/stations/#/station/${id}`;
}

export interface FederalDetail {
  id: number;
  /** The station's name in the record. */
  name: string;
  status: Status;
  /** YYYY-MM-DD, as the record gives it, for a planned record. */
  expected: string | null;
  vehicleClass: VehicleClass;
  /** Fast ports. A port with two plugs counts once here and once per plug in `groups`. */
  ports: number;
  /** The highest power the record gives, in kW; 0 when it gives none. */
  maxKw: number;
  /** Plugs by connector and power; a kW of 0 means the record gives none. */
  groups: PortGroup[];
}

/**
 * The reviewed records in the snapshot, in the order the reviewer listed them.
 * Pass the snapshot indexed by id when looking up many hubs.
 */
export function federalDetails(
  ids: readonly number[],
  stations: readonly Station[] | ReadonlyMap<number, Station>,
): FederalDetail[] {
  const wanted = new Set(ids);
  const byId: ReadonlyMap<number, Station> =
    stations instanceof Map
      ? stations
      : new Map(
          (stations as readonly Station[])
            .filter((station) => wanted.has(station.id))
            .map((station) => [station.id, station]),
        );
  return ids.flatMap((id) => {
    const station = byId.get(id);
    if (!station) return [];
    return [
      {
        id,
        name: station.name,
        status: station.status,
        expected: station.status === "P" ? station.expected : null,
        vehicleClass: station.vehicleClass,
        ports: station.ports,
        maxKw: station.maxKw,
        // Largest power first, as the hub's own chargers read.
        groups: [...station.portGroups].sort((a, b) => b.kw - a.kw || a.connector.localeCompare(b.connector)),
      },
    ];
  });
}

/** Records that say the same thing, so a hub with four identical records reads them once. */
export interface RecordGroup {
  ids: number[];
  detail: FederalDetail;
}

export function groupRecords(details: readonly FederalDetail[]): RecordGroup[] {
  const groups = new Map<string, RecordGroup>();
  for (const detail of details) {
    const key = JSON.stringify({ ...detail, id: 0, name: "" });
    const group = groups.get(key);
    if (group) group.ids.push(detail.id);
    else groups.set(key, { ids: [detail.id], detail });
  }
  return [...groups.values()];
}

/** One plug kind in a record: a count when the record's plugs add up to its ports, and a power when given. */
export interface PlugPart {
  count: number | null;
  connector: Connector;
  kw: number | null;
}

export interface RecordChargers {
  /** Set when some ports carry two plugs: the plugs are then listed without counts, after the ports. */
  ports: number | null;
  plugs: PlugPart[];
}

/**
 * A record's chargers, saying each number once: counts per plug when the
 * plugs add up to the ports, otherwise the ports and the plugs they carry.
 * `said` holds numbers the block has already stated (such as the 24 in
 * "Lists 24 ports"); a lone plug kind whose count is among them is not
 * counted again.
 */
export function recordChargers(
  detail: Pick<FederalDetail, "ports" | "groups">,
  said: ReadonlySet<number> = new Set(),
): RecordChargers {
  const plugs = detail.groups.length;
  const sum = detail.groups.reduce((total, group) => total + group.count, 0);
  const kw = (group: PortGroup) => (group.kw > 0 ? group.kw : null);
  if (plugs === 0)
    return { ports: detail.ports > 0 && !said.has(detail.ports) ? detail.ports : null, plugs: [] };
  if (sum === detail.ports || detail.ports === 0) {
    const lone = plugs === 1 && said.has(detail.groups[0].count);
    return {
      ports: null,
      plugs: detail.groups.map((group) => ({
        count: lone ? null : group.count,
        connector: group.connector,
        kw: kw(group),
      })),
    };
  }
  return {
    ports: said.has(detail.ports) ? null : detail.ports,
    plugs: detail.groups.map((group) => ({ count: null, connector: group.connector, kw: kw(group) })),
  };
}

/** The whole numbers in a phrase: "Lists 24 ports" -> {24}. */
export function numbersIn(text: string | null): Set<number> {
  return new Set([...(text ?? "").matchAll(/\d[\d,]*/g)].map((match) => Number(match[0].replace(/,/g, ""))));
}

/**
 * A record's chargers as plain words, the way the hub page says them without
 * its links: "48 CCS at 240 kW", "1 port with CCS at 50 kW and CHAdeMO at
 * 50 kW", "4 ports, plugs not given". Empty when the record gives none.
 */
export function recordChargerText(detail: Pick<FederalDetail, "ports" | "groups">): string {
  const { ports, plugs } = recordChargers(detail);
  const plug = (part: PlugPart) =>
    `${part.count === null ? "" : `${formatNumber(part.count)} `}${part.connector}${part.kw ? ` at ${formatPower(part.kw)}` : ""}`;
  if (plugs.length === 0) return ports === null ? "" : `${plural(ports, "port")}, plugs not given`;
  if (ports === null) return plugs.map(plug).join(", ");
  return `${plural(ports, "port")} with ${plugs.map(plug).join(" and ")}`;
}

/** What a hub's reviewed federal records say, summed across them. */
export interface FederalFacts {
  /** Each record's status as the downloads name it, once each, in the reviewer's order: "planned". */
  status: string;
  /** The latest date a planned record expects, YYYY-MM-DD; null when none gives one. */
  expected: string | null;
  /** Fast ports across the records. */
  chargers: number;
  /** The highest power any record gives, in kW; null when none gives one. */
  topKw: number | null;
  /** The chargers in words, as `recordChargerText` says them for all the records together; "" when none. */
  words: string;
  /** The records themselves, in the reviewer's order. */
  records: FederalDetail[];
}

/**
 * The reviewed records summed: ports added up, the highest power, the latest
 * date a planned record gives, and the plugs merged by connector and power.
 * Null when no reviewed record is in the snapshot.
 */
export function federalFacts(details: readonly FederalDetail[]): FederalFacts | null {
  if (details.length === 0) return null;
  const merged = new Map<string, PortGroup>();
  for (const detail of details) {
    for (const group of detail.groups) {
      const key = `${group.connector}:${group.kw}`;
      const known = merged.get(key);
      merged.set(key, known ? { ...known, count: known.count + group.count } : { ...group });
    }
  }
  const groups = [...merged.values()].sort((a, b) => b.kw - a.kw || a.connector.localeCompare(b.connector));
  const ports = details.reduce((sum, detail) => sum + detail.ports, 0);
  const powers = details.flatMap((detail) => detail.groups.map((group) => group.kw)).filter((kw) => kw > 0);
  const dates = details
    .filter((detail) => detail.status === "P" && detail.expected)
    .map((detail) => detail.expected as string)
    .sort();
  return {
    status: [...new Set(details.map((detail) => STATUS_NAME[detail.status]))].join("; "),
    expected: dates.at(-1) ?? null,
    chargers: ports,
    topKw: powers.length ? Math.max(...powers) : null,
    words: recordChargerText({ ports, groups }),
    records: [...details],
  };
}

/** Every hub's federal facts, keyed by slug, for the hubs a reviewer matched to records in the snapshot. */
export function federalFactsBySlug(
  hubs: readonly Pick<Hub, "slug" | "federalIds" | "federalReviewed">[],
  stations: readonly Station[],
): Record<string, FederalFacts> {
  const byId = new Map(stations.map((station) => [station.id, station]));
  const facts: Record<string, FederalFacts> = {};
  for (const hub of hubs) {
    if (!hub.federalReviewed || hub.federalIds.length === 0) continue;
    const found = federalFacts(federalDetails(hub.federalIds, byId));
    if (found) facts[hub.slug] = found;
  }
  return facts;
}

/** How a figure from the federal record is marked wherever it stands in for the operator's word. */
export const FEDERAL_MARK = "Federal record";

/**
 * What a list shows for a hub's chargers and expected date when its own
 * sources leave them out: for a hub not open yet, its federal record's
 * chargers when no source states any, and its date when no source gives one,
 * in words. Each is null when the hub's own word stands, or the record has
 * nothing to add. An open hub never falls back.
 */
export function federalFallback(
  hub: Pick<Hub, "status" | "chargers" | "expected">,
  facts: FederalFacts | null | undefined,
): { chargers: string | null; expected: string | null } {
  if (!facts || hub.status === "open") return { chargers: null, expected: null };
  return {
    chargers: hub.chargers.length === 0 && facts.words ? facts.words : null,
    expected: !hub.expected && facts.expected ? formatPartialDate(facts.expected) : null,
  };
}
