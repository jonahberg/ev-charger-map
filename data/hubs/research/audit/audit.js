// Truck-tag audit of the ChargeFleet AFDC snapshot. Read-only on the repo.
// Usage: /opt/homebrew/bin/node audit.js <stations.json> <outdir>
const fs = require("fs");
const path = require("path");
const [, , inFile, outDir] = process.argv;
const d = JSON.parse(fs.readFileSync(inFile, "utf8"));
const S = d.stations;

// ---------- signals ----------
const CAR_BRANDS = /\b(ford|chevrolet|chevy|gmc|dodge|ram|chrysler|jeep|buick|cadillac|toyota|nissan|hyundai|kia|honda|mitsubishi|subaru|mazda|lincoln)\b/i;
// Truck-specific operators verified as MD/HD charging companies (network code or name).
const TRUCK_OPERATOR_NET = new Set(["WATT_EV"]);
const TRUCK_OPERATOR_NAME = /greenlane|terawatt|forum mobility|voltera|zeem|tesla semi|megacharger|electric island|einride/i;
// Name words that point to trucks physically using the site.
const TRUCK_NAME = /truck ?stop|truckstop|truck plaza|truck station|\bfreight|drayage|\blogistics?\b|\bsemi\b|heavy[- ]duty|kenworth|peterbilt|freightliner|western star|mack trucks?|volvo trucks|navistar|\bhino\b|penske|ryder|rush truck|tec equipment|truck center|truck sales|truck parking|\btruck \d|\btruck$|panynj.*truck|reefer/i;
// Weak name hints (ambiguous): port districts, fleets, depots.
const WEAK_NAME = /travel plaza|\bport of\b|\bfleet\b|\bdepot\b|\bterminal\b|\bwarehouse\b|distribution/i;
const CAR_DEST = new Set([
  "HOTEL", "CAR_DEALER", "RESTAURANT", "SHOPPING_CENTER", "SHOPPING_MALL", "HOSPITAL", "LIBRARY",
  "PLACE_OF_WORSHIP", "OFFICE_BLDG", "GROCERY", "MULTI_UNIT_DWELLING", "BREWERY_DISTILLERY_WINERY",
  "REC_SPORTS_FACILITY", "OTHER_ENTERTAINMENT", "CARWASH", "RETAIL", "COLLEGE_CAMPUS", "PARKING_GARAGE",
  "PAY_GARAGE", "MUSEUM", "PARK", "BANK", "INN", "B_AND_B", "PHARMACY", "SCHOOL", "STADIUM", "ARENA",
  "CONVENTION_CENTER", "AIRPORT", "RESEARCH_FACILITY", "FIRE_STATION", "HARDWARE_STORE", "WORKPLACE",
  "STREET_PARKING", "RV_PARK", "CAMPGROUND", "NATL_PARK",
]);
const FORECOURT = new Set(["GAS_STATION", "CONVENIENCE_STORE"]);

function signals(x) {
  const mcs = x.connectors.includes("MCS") || x.portGroups.some((g) => g.connector === "MCS") || x.maxKw >= 1000;
  const truckStopFacility = x.facility === "TRUCK_STOP";
  const truckOperator = TRUCK_OPERATOR_NET.has(x.network) || TRUCK_OPERATOR_NAME.test(x.name);
  const carBrandName = CAR_BRANDS.test(x.name);
  let truckName = TRUCK_NAME.test(x.name) && !carBrandName;
  const weakName = WEAK_NAME.test(x.name);
  return { mcs, truckStopFacility, truckOperator, truckName, weakName, carBrandName };
}
const floorKw = (cls) => (cls === "HD" ? 150 : 50);

function tier(x, forecourtIsCar) {
  const s = signals(x);
  const score = [s.mcs, s.truckStopFacility, s.truckOperator, s.truckName].filter(Boolean).length;
  const floor = floorKw(x.vehicleClass);
  const dest = CAR_DEST.has(x.facility) || (forecourtIsCar && FORECOURT.has(x.facility));
  if (score >= 1 && x.maxKw >= floor) return { tier: "PASS", score, s };
  if (score >= 1) return { tier: "DOUBTFUL", score, s };
  if (x.maxKw >= 150 && x.ports >= 4 && !dest) return { tier: "DOUBTFUL", score, s };
  return { tier: "CAR-LIKE", score, s };
}

// ---------- clustering (records within 150 m) ----------
function hav(a, b) {
  const R = 6371000, toR = Math.PI / 180;
  const dLat = (b.lat - a.lat) * toR, dLng = (b.lng - a.lng) * toR;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * toR) * Math.cos(b.lat * toR) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
function cluster(list, meters = 150) {
  const parent = list.map((_, i) => i);
  const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  // grid bucketing
  const cell = (v) => Math.floor(v / 0.002);
  const grid = new Map();
  list.forEach((x, i) => {
    const k = cell(x.lat) + ":" + cell(x.lng);
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push(i);
  });
  list.forEach((x, i) => {
    const cy = cell(x.lat), cx = cell(x.lng);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      for (const j of grid.get(cy + dy + ":" + (cx + dx)) ?? []) {
        if (j <= i) continue;
        if (hav(x, list[j]) <= meters) parent[find(i)] = find(j);
      }
    }
  });
  const groups = new Map();
  list.forEach((x, i) => {
    const r = find(i);
    if (!groups.has(r)) groups.set(r, []);
    groups.get(r).push(x);
  });
  return [...groups.values()];
}

const csvCell = (v) => {
  const t = v === null || v === undefined ? "" : String(v);
  return /[",\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
};
const writeCsv = (file, rows) => fs.writeFileSync(path.join(outDir, file), rows.map((r) => r.map(csvCell).join(",")).join("\n") + "\n");
const out = {};

// ---------- Q1 ----------
const tagged = S.filter((x) => x.access === "public" && x.status === "E" && (x.vehicleClass === "HD" || x.vehicleClass === "MD"));
out.taggedRecords = tagged.length;
out.taggedLocations = cluster(tagged).length;
out.taggedLocationsByClass = {
  HD: cluster(tagged.filter((x) => x.vehicleClass === "HD")).length,
  MD: cluster(tagged.filter((x) => x.vehicleClass === "MD")).length,
};
const q1 = { A: {}, B: {} };
const rows = [];
for (const x of tagged) {
  const a = tier(x, false), b = tier(x, true);
  for (const [k, t] of [["A", a], ["B", b]]) {
    q1[k][x.vehicleClass] ??= { PASS: 0, DOUBTFUL: 0, "CAR-LIKE": 0 };
    q1[k][x.vehicleClass][t.tier]++;
  }
  rows.push([
    x.vehicleClass, a.tier, b.tier, a.score, x.id, x.name, x.city, x.state, x.network, x.facility, x.maxKw, x.ports,
    x.connectors.join("+"), a.s.mcs ? 1 : 0, a.s.truckStopFacility ? 1 : 0, a.s.truckOperator ? 1 : 0, a.s.truckName ? 1 : 0,
    a.s.weakName ? 1 : 0, x.maxKw >= floorKw(x.vehicleClass) ? 1 : 0, x.ports >= 4 ? 1 : 0,
    CAR_DEST.has(x.facility) ? 1 : 0, FORECOURT.has(x.facility) ? 1 : 0, x.restricted, x.opened, x.hours,
  ]);
}
const tierOrder = { PASS: 0, DOUBTFUL: 1, "CAR-LIKE": 2 };
rows.sort((p, q) => p[0].localeCompare(q[0]) || tierOrder[p[1]] - tierOrder[q[1]] || q[3] - p[3] || q[10] - p[10] || q[11] - p[11]);
writeCsv("q1_tagged_sites_evidence.csv", [[
  "class", "tier_forecourt_neutral", "tier_forecourt_as_car", "truck_signal_score", "afdc_id", "name", "city", "state", "network",
  "facility", "max_kw", "dc_ports", "connectors", "sig_mcs", "sig_truck_stop_facility", "sig_truck_operator", "sig_truck_name",
  "weak_name_port_fleet_depot", "power_at_or_above_class_floor", "ports_4plus", "car_destination_facility", "forecourt_facility",
  "restricted", "opened", "hours",
], ...rows]);
out.q1 = q1;

// network concentration among MD
const md = tagged.filter((x) => x.vehicleClass === "MD");
const byNet = {};
for (const x of md) byNet[x.network] = (byNet[x.network] ?? 0) + 1;
out.mdByNetwork = Object.entries(byNet).sort((a, b) => b[1] - a[1]);
const top5 = ["UNIVERSAL", "QUICKCHARGE", "7CHARGE", "NAYAX_ENERGY", "CIRCLE_K"];
out.mdTop5Share = { count: md.filter((x) => top5.includes(x.network)).length, of: md.length };
out.networkTagRate = {};
for (const n of [...top5, "POWERPUMP", "WATT_EV", "EVPOWER", "APPLEGREEN", "Non-Networked", "ChargePoint Network", "Tesla", "Electrify America", "eVgo Network", "EV Connect", "BP_PULSE"]) {
  const all = S.filter((x) => x.network === n);
  const c = { n: all.length, MD: 0, HD: 0, LD: 0, null: 0 };
  for (const x of all) c[x.vehicleClass ?? "null"]++;
  out.networkTagRate[n] = c;
}
// network-level tag uniformity: networks with >=10 records where one non-null class covers >=90%
out.uniformNetworks = [];
const nets = {};
for (const x of S) (nets[x.network] ??= []).push(x);
for (const [n, arr] of Object.entries(nets)) {
  if (arr.length < 10) continue;
  const c = {};
  for (const x of arr) c[x.vehicleClass ?? "null"] = (c[x.vehicleClass ?? "null"] ?? 0) + 1;
  for (const [k, v] of Object.entries(c)) if (k !== "null" && v / arr.length >= 0.9) out.uniformNetworks.push([n, k, v, arr.length]);
}
// facility mix of MD
const mdFac = {};
for (const x of md) mdFac[x.facility] = (mdFac[x.facility] ?? 0) + 1;
out.mdByFacility = Object.entries(mdFac).sort((a, b) => b[1] - a[1]);
out.mdCarDestFacility = md.filter((x) => CAR_DEST.has(x.facility)).length;
out.mdUnder150 = md.filter((x) => x.maxKw < 150).length;
out.mdUnder4ports = md.filter((x) => x.ports < 4).length;

// ---------- Q2 ----------
const openPub = S.filter((x) => x.access === "public" && x.status === "E");
const untagged = openPub.filter((x) => x.vehicleClass === null || x.vehicleClass === "LD");
out.untaggedRecords = { total: untagged.length, null: untagged.filter((x) => x.vehicleClass === null).length, LD: untagged.filter((x) => x.vehicleClass === "LD").length };
out.facilityBlank = { all: S.filter((x) => !x.facility).length, of: S.length, untaggedBlank: untagged.filter((x) => !x.facility).length };
const locs = cluster(untagged);
out.untaggedLocations = locs.length;
const sigRows = [];
const sigCount = {};
const bump = (k, cls) => { sigCount[k] ??= { locations: 0, null: 0, LD: 0, records: 0 }; sigCount[k].locations++; sigCount[k][cls]++; };
const strongLocs = [];
for (const g of locs) {
  const maxKw = Math.max(...g.map((x) => x.maxKw));
  const ports = g.reduce((s, x) => s + x.ports, 0);
  const sg = g.map(signals);
  const any = (k) => sg.some((s) => s[k]);
  const cls = g.some((x) => x.vehicleClass === "LD") ? "LD" : "null";
  const names = [...new Set(g.map((x) => x.name))];
  const nets = [...new Set(g.map((x) => x.network))];
  const facs = [...new Set(g.map((x) => x.facility))];
  const flags = {
    mcs: any("mcs"),
    truck_stop_facility: any("truckStopFacility"),
    truck_operator: any("truckOperator"),
    truck_name: any("truckName"),
    travel_center_facility: facs.includes("TRAVEL_CENTER"),
    weak_name_port_fleet_depot: any("weakName"),
    pilot_flyingj_brand: names.some((n) => /pilot|flying j/i.test(n)),
    ta_petro_bp_brand: nets.includes("BP_PULSE") && names.some((n) => /^TA |petro/i.test(n)),
    loves_brand: names.some((n) => /love'?s/i.test(n)),
    kw350_ports8: maxKw >= 350 && ports >= 8,
    kw350_ports20: maxKw >= 350 && ports >= 20,
  };
  for (const [k, v] of Object.entries(flags)) if (v) { bump(k, cls); sigCount[k].records += g.length; }
  const strong = flags.mcs || flags.truck_stop_facility || flags.truck_operator || flags.truck_name;
  if (strong) { bump("ANY_STRONG", cls); sigCount.ANY_STRONG.records += g.length; strongLocs.push(g); }
  if (strong || flags.travel_center_facility || flags.weak_name_port_fleet_depot || flags.kw350_ports20)
    sigRows.push([strong ? "strong" : "weak", cls, g.length, names.join(" / "), g[0].city, g[0].state, nets.join("/"), facs.join("/"), maxKw, ports,
      [...new Set(g.flatMap((x) => x.connectors))].join("+"), ...Object.values(flags).map((v) => (v ? 1 : 0)), g.map((x) => x.id).join(" ")]);
}
sigRows.sort((a, b) => (a[0] === b[0] ? b[8] - a[8] : a[0] === "strong" ? -1 : 1));
writeCsv("q2_untagged_truck_signals.csv", [["evidence", "class_in_record", "records", "names", "city", "state", "networks", "facilities", "max_kw", "dc_ports_summed",
  "connectors", "sig_mcs", "sig_truck_stop_facility", "sig_truck_operator", "sig_truck_name", "travel_center_facility", "weak_name_port_fleet_depot",
  "pilot_flyingj_brand", "ta_petro_bp_brand", "loves_brand", "kw350_ports8", "kw350_ports20", "afdc_ids"], ...sigRows]);
out.q2SignalCounts = sigCount;
out.q2Strong = strongLocs.map((g) => `${g.map((x) => x.name)[0]} | ${g[0].city} ${g[0].state} | ${g[0].network} | ${g[0].facility} | ${Math.max(...g.map((x) => x.maxKw))} kW | ${g.reduce((s, x) => s + x.ports, 0)} ports | ${g.length} rec | ${g[0].vehicleClass}`);

// private and non-open records with strong signals, for completeness
const otherStrong = S.filter((x) => !(x.access === "public" && x.status === "E") && (x.vehicleClass === null || x.vehicleClass === "LD")).filter((x) => {
  const s = signals(x); return s.mcs || s.truckStopFacility || s.truckOperator || s.truckName;
});
out.q2OtherStrong = otherStrong.map((x) => `${x.name} | ${x.city} ${x.state} | ${x.network} | ${x.facility} | ${x.status}/${x.access} | ${x.maxKw} kW ${x.ports} p | ${x.vehicleClass}`);

// stale planned
out.stalePlanned = S.filter((x) => x.status === "P" && x.expected && x.expected < d.date).map((x) => `${x.id} ${x.name} | ${x.vehicleClass} | expected ${x.expected}`);
out.stalePlannedCount = { all: S.filter((x) => x.status === "P").length, pastDue: S.filter((x) => x.status === "P" && x.expected && x.expected < d.date).length,
  truckPlanned: S.filter((x) => x.status === "P" && (x.vehicleClass === "HD" || x.vehicleClass === "MD")).length,
  truckPastDue: S.filter((x) => x.status === "P" && (x.vehicleClass === "HD" || x.vehicleClass === "MD") && x.expected && x.expected < d.date).length };
out.snapshotDate = d.date;
fs.writeFileSync(path.join(outDir, "audit_out.json"), JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1));
