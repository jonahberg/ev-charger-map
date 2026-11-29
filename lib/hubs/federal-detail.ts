/**
 * What a hub's reviewed federal records say in full, for its page: each
 * record's status, the date a planned record expects, its vehicle class, and
 * its chargers by connector and power. Pure; the page reads the snapshot.
 * The label itself comes from ./federal.ts.
 */
import type { Connector, PortGroup, Station, Status, VehicleClass } from "../data/types";

export interface FederalDetail {
  id: number;
  status: Status;
  /** YYYY-MM-DD, as the record gives it, for a planned record. */
  expected: string | null;
  vehicleClass: VehicleClass;
  /** Fast ports. A port with two plugs counts once here and once per plug in `groups`. */
  ports: number;
  /** Plugs by connector and power; a kW of 0 means the record gives none. */
  groups: PortGroup[];
}

/** The reviewed records in the snapshot, in the order the reviewer listed them. */
export function federalDetails(ids: readonly number[], stations: readonly Station[]): FederalDetail[] {
  const wanted = new Set(ids);
  const byId = new Map(
    stations.filter((station) => wanted.has(station.id)).map((station) => [station.id, station]),
  );
  return ids.flatMap((id) => {
    const station = byId.get(id);
    if (!station) return [];
    return [
      {
        id,
        status: station.status,
        expected: station.status === "P" ? station.expected : null,
        vehicleClass: station.vehicleClass,
        ports: station.ports,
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
    const key = JSON.stringify({ ...detail, id: 0 });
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
export function recordChargers(detail: FederalDetail, said: ReadonlySet<number> = new Set()): RecordChargers {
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
