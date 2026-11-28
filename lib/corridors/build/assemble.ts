/**
 * Builds one interstate's centreline from the freight network's segments.
 *
 * The National Highway Freight Network files each stretch of road under one
 * route number. Where two interstates share a road, the shared stretch is filed
 * under only one of them, so a route's own segments have holes. This module
 * orders a route's segments into one chain from end to end, finds the holes and
 * bridges each one explicitly: along other routes' segments when a path exists
 * nearby, otherwise with a straight line that the output marks as such.
 */
import { degreesAround, haversineMiles, lineMiles, nearestOnSegment, type LngLat } from "../geo";
import { Graph } from "./graph";

export interface Segment {
  id: number;
  /** Route sign as published, e.g. "I10", "US30". */
  sign: string;
  interstate: boolean;
  /** Two-letter state code. */
  state: string;
  coords: LngLat[];
}

/**
 * route:    the route's own segments.
 * via:      a hole bridged along another route's segments (`via` names it).
 * seam:     a hole short enough to join straight (endpoints that do not quite meet).
 * straight: a longer hole with no road found; joined straight and marked.
 */
export type PieceKind = "route" | "via" | "seam" | "straight";

export interface Piece {
  kind: PieceKind;
  via: string | null;
  coords: LngLat[];
  /** State of each vertex. */
  states: string[];
}

export interface HoleReport {
  at: LngLat;
  straightMiles: number;
  kind: Exclude<PieceKind, "route">;
  miles: number;
  via: string | null;
}

export interface AssembleOptions {
  direction: "west-east" | "south-north";
  /** Segment ends closer than this are one node. */
  snapMiles?: number;
  /** Holes up to this long are joined straight without a search. */
  seamMiles?: number;
  /** A hole longer than this is an error: the input is probably two different roads. */
  maxHoleMiles?: number;
  /** A bridge may be at most this many times the straight distance, plus 3 miles. */
  maxDetour?: number;
  /** A hole with no road across it longer than this is an error. */
  maxStraightMiles?: number;
  /** Signs to try first when bridging, e.g. ["I35E"] to follow the branch FHWA counts. */
  prefer?: string[];
  trace?: (message: string) => void;
}

export interface Assembled {
  pieces: Piece[];
  holes: HoleReport[];
  components: number;
  /** Own segments left off the chain (spurs, second carriageways), in miles. */
  offChainMiles: number;
}

const DEFAULTS = { snapMiles: 0.05, seamMiles: 0.5, maxHoleMiles: 320, maxDetour: 1.5, maxStraightMiles: 25 };

/** Finds an existing point within a tolerance, or adds a new one. */
class Snapper {
  readonly points: LngLat[] = [];
  private cells = new Map<string, number[]>();
  constructor(
    private readonly tolerance: number,
    private readonly cell = 0.01,
  ) {}

  private key(x: number, y: number): string {
    return `${x}:${y}`;
  }

  find(p: LngLat): number {
    const cx = Math.floor(p[0] / this.cell);
    const cy = Math.floor(p[1] / this.cell);
    let best = -1;
    let bestMiles = this.tolerance;
    for (let dx = -1; dx <= 1; dx += 1) {
      for (let dy = -1; dy <= 1; dy += 1) {
        for (const id of this.cells.get(this.key(cx + dx, cy + dy)) ?? []) {
          const miles = haversineMiles(p, this.points[id]);
          if (miles <= bestMiles) {
            best = id;
            bestMiles = miles;
          }
        }
      }
    }
    return best;
  }

  add(p: LngLat): number {
    const found = this.find(p);
    if (found >= 0) return found;
    this.points.push(p);
    const key = this.key(Math.floor(p[0] / this.cell), Math.floor(p[1] / this.cell));
    const list = this.cells.get(key);
    if (list) list.push(this.points.length - 1);
    else this.cells.set(key, [this.points.length - 1]);
    return this.points.length - 1;
  }
}

interface Chain {
  coords: LngLat[];
  states: string[];
}

/** Formats a published sign for display: "I94" -> "I-94", "US30" -> "US 30". */
export function signLabel(sign: string): string {
  const match = sign.match(/^([A-Z]+)(\d+[A-Z]?)$/);
  if (!match) return sign;
  const [, type, number] = match;
  if (type === "I") return `I-${number}`;
  if (type === "U" || type === "US") return `US ${number}`;
  return sign;
}

function appendWalk(chain: Chain, coords: LngLat[], state: string | string[]) {
  coords.forEach((point, index) => {
    if (index === 0 && chain.coords.length) {
      const last = chain.coords[chain.coords.length - 1];
      if (last[0] === point[0] && last[1] === point[1]) return;
    }
    chain.coords.push(point);
    chain.states.push(Array.isArray(state) ? state[index] : state);
  });
}

/** Orders each connected group of a route's segments into its longest path. */
function components(own: Segment[], snapMiles: number): { chains: Chain[]; offChainMiles: number } {
  const snap = new Snapper(snapMiles);
  const ends = own.map((segment) => [
    snap.add(segment.coords[0]),
    snap.add(segment.coords[segment.coords.length - 1]),
  ]);
  const graph = new Graph();
  for (let i = 0; i < snap.points.length; i += 1) graph.addNode();
  const lengths = own.map((segment) => lineMiles(segment.coords));
  own.forEach((_, i) => {
    const [u, v] = ends[i];
    if (u !== v) graph.link(u, v, lengths[i], i * 2, i * 2 + 1);
  });

  // Group nodes into connected components.
  const parent = [...Array(graph.size).keys()];
  const find = (x: number): number => (parent[x] === x ? x : (parent[x] = find(parent[x])));
  for (const [u, v] of ends) parent[find(u)] = find(v);
  const groups = new Map<number, number[]>();
  for (let node = 0; node < graph.size; node += 1) {
    const root = find(node);
    const list = groups.get(root);
    if (list) list.push(node);
    else groups.set(root, [node]);
  }

  const used = new Set<number>();
  const chains: Chain[] = [];
  for (const nodes of groups.values()) {
    if (!nodes.some((node) => graph.adjacency[node].length)) continue;
    // Double sweep: the farthest node from anywhere, then the farthest from that.
    const farthest = (from: number) => {
      const result = graph.dijkstra(from);
      let best = from;
      for (const node of nodes) {
        if (Number.isFinite(result.distance[node]) && result.distance[node] > result.distance[best])
          best = node;
      }
      return { node: best, result };
    };
    const u = farthest(nodes[0]).node;
    const { node: v, result } = farthest(u);
    const path = Graph.path(result.via, u, v);
    const chain: Chain = { coords: [], states: [] };
    for (const edge of path) {
      const index = edge.data >> 1;
      used.add(index);
      const segment = own[index];
      appendWalk(chain, edge.data % 2 === 0 ? segment.coords : [...segment.coords].reverse(), segment.state);
    }
    if (chain.coords.length >= 2) chains.push(chain);
  }
  const offChainMiles = lengths.reduce((sum, miles, i) => (used.has(i) ? sum : sum + miles), 0);
  return { chains, offChainMiles };
}

interface Walk {
  coords: LngLat[];
  sign: string;
  interstate: boolean;
  state: string;
  /** A straight hop from the hole's end onto the network, not a mapped road. */
  hop: boolean;
}

export interface RoadPath {
  /** Consecutive stretches: mapped road, or a straight hop onto or off it. */
  parts: { hop: boolean; coords: LngLat[]; states: string[] }[];
  miles: number;
  milesBySign: Map<string, number>;
}

/**
 * The shortest road path between two points over the given segments, or null.
 * Segments are noded at shared vertices and at T-junctions (an end that meets
 * the middle of another segment). The two points may hop up to `attachMiles`
 * in a straight line onto the network; hops cost `hopPenalty` times their
 * length, so a path that starts on the road is preferred.
 */
export function findRoadPath(
  a: LngLat,
  b: LngLat,
  network: Segment[],
  {
    nonInterstatePenalty = 1.25,
    attachMiles = 3,
    hopPenalty = 3,
  }: { nonInterstatePenalty?: number; attachMiles?: number; hopPenalty?: number } = {},
): RoadPath | null {
  const straight = haversineMiles(a, b);
  const pad = degreesAround((a[1] + b[1]) / 2, Math.max(10, straight * 0.4));
  const box = {
    minX: Math.min(a[0], b[0]) - pad.lng,
    maxX: Math.max(a[0], b[0]) + pad.lng,
    minY: Math.min(a[1], b[1]) - pad.lat,
    maxY: Math.max(a[1], b[1]) + pad.lat,
  };
  const candidates = network.filter((segment) =>
    segment.coords.some((p) => p[0] >= box.minX && p[0] <= box.maxX && p[1] >= box.minY && p[1] <= box.maxY),
  );
  if (!candidates.length) return null;

  const snap = new Snapper(0.03);
  const graph = new Graph();
  const walks: Walk[] = [];
  const node = (p: LngLat) => {
    const id = snap.add(p);
    while (graph.size <= id) graph.addNode();
    return id;
  };
  const link = (u: number, v: number, coords: LngLat[], segment: Segment, hop = false) => {
    const miles = lineMiles(coords);
    const weight = miles * (hop ? hopPenalty : segment.interstate ? 1 : nonInterstatePenalty);
    const walk = { sign: segment.sign, interstate: segment.interstate, state: segment.state, hop };
    const forward = walks.push({ ...walk, coords });
    const back = walks.push({ ...walk, coords: [...coords].reverse() });
    graph.link(u, v, weight, forward - 1, back - 1);
  };

  // Every vertex is a node; every pair of consecutive vertices is an edge.
  interface Span {
    u: number;
    v: number;
    from: LngLat;
    to: LngLat;
    segment: Segment;
  }
  const spans: Span[] = [];
  const grid = new Map<string, number[]>();
  const cell = 0.02;
  for (const segment of candidates) {
    let previous = node(segment.coords[0]);
    for (let k = 1; k < segment.coords.length; k += 1) {
      const current = node(segment.coords[k]);
      if (current === previous) continue;
      const from = segment.coords[k - 1];
      const to = segment.coords[k];
      link(previous, current, [from, to], segment);
      const index = spans.push({ u: previous, v: current, from, to, segment }) - 1;
      for (
        let x = Math.floor(Math.min(from[0], to[0]) / cell);
        x <= Math.floor(Math.max(from[0], to[0]) / cell);
        x += 1
      ) {
        for (
          let y = Math.floor(Math.min(from[1], to[1]) / cell);
          y <= Math.floor(Math.max(from[1], to[1]) / cell);
          y += 1
        ) {
          const key = `${x}:${y}`;
          const list = grid.get(key);
          if (list) list.push(index);
          else grid.set(key, [index]);
        }
      }
      previous = current;
    }
  }

  const nearestSpans = (p: LngLat, maxMiles: number, skip?: Segment) => {
    const reach = Math.ceil(degreesAround(p[1], maxMiles).lng / cell);
    const cx = Math.floor(p[0] / cell);
    const cy = Math.floor(p[1] / cell);
    const seen = new Set<number>();
    const found: { span: Span; t: number; miles: number }[] = [];
    for (let x = cx - reach; x <= cx + reach; x += 1) {
      for (let y = cy - reach; y <= cy + reach; y += 1) {
        for (const index of grid.get(`${x}:${y}`) ?? []) {
          if (seen.has(index)) continue;
          seen.add(index);
          const span = spans[index];
          if (span.segment === skip) continue;
          const hit = nearestOnSegment(p, span.from, span.to);
          if (hit.miles <= maxMiles) found.push({ span, t: hit.t, miles: hit.miles });
        }
      }
    }
    return found;
  };

  // T-junctions: a segment end that touches the middle of another segment's span.
  for (const segment of candidates) {
    for (const p of [segment.coords[0], segment.coords[segment.coords.length - 1]]) {
      const id = node(p);
      for (const { span, t } of nearestSpans(p, 0.06, segment)) {
        const foot: LngLat = [
          span.from[0] + t * (span.to[0] - span.from[0]),
          span.from[1] + t * (span.to[1] - span.from[1]),
        ];
        if (span.u !== id) link(id, span.u, [p, foot, span.from], span.segment);
        if (span.v !== id) link(id, span.v, [p, foot, span.to], span.segment);
      }
    }
  }

  // The hole's two ends: a straight hop to the foot on each nearby span, then along the span.
  const attachEnd = (p: LngLat) => {
    const id = graph.addNode();
    for (const { span, t } of nearestSpans(p, attachMiles)) {
      const foot: LngLat = [
        span.from[0] + t * (span.to[0] - span.from[0]),
        span.from[1] + t * (span.to[1] - span.from[1]),
      ];
      const footNode = graph.addNode();
      link(id, footNode, [p, foot], span.segment, true);
      link(footNode, span.u, [foot, span.from], span.segment);
      link(footNode, span.v, [foot, span.to], span.segment);
    }
    return id;
  };
  const source = attachEnd(a);
  const target = attachEnd(b);

  const { via } = graph.dijkstra(source, target);
  const path = Graph.path(via, source, target);
  if (!path.length) return null;
  const parts: RoadPath["parts"] = [];
  const milesBySign = new Map<string, number>();
  let miles = 0;
  for (const edge of path) {
    const walk = walks[edge.data];
    const length = lineMiles(walk.coords);
    miles += length;
    if (!walk.hop) milesBySign.set(walk.sign, (milesBySign.get(walk.sign) ?? 0) + length);
    let part = parts[parts.length - 1];
    if (!part || part.hop !== walk.hop) {
      part = { hop: walk.hop, coords: [], states: [] };
      parts.push(part);
    }
    appendWalk(part, walk.coords, walk.state);
  }
  return { parts, miles, milesBySign };
}

/** Assembles one route. `network` is every segment a hole may be bridged along. */
export function assembleRoute(own: Segment[], network: Segment[], options: AssembleOptions): Assembled {
  const { snapMiles, seamMiles, maxHoleMiles, maxDetour, maxStraightMiles } = { ...DEFAULTS, ...options };
  const found = components(own, snapMiles);
  if (!found.chains.length) throw new Error("No segments to assemble");
  // A short piece lying alongside a longer one (a ramp, a second carriageway,
  // the New Jersey Turnpike's twin spurs) is not part of the chain.
  const near = (p: LngLat, chain: Chain) => {
    for (let i = 1; i < chain.coords.length; i += 1) {
      if (nearestOnSegment(p, chain.coords[i - 1], chain.coords[i]).miles <= 2) return true;
    }
    return false;
  };
  const redundant = found.chains.filter(
    (chain) =>
      lineMiles(chain.coords) < 20 &&
      found.chains.some(
        (other) =>
          other !== chain &&
          lineMiles(other.coords) > lineMiles(chain.coords) &&
          chain.coords.filter((p) => near(p, other)).length >= 0.9 * chain.coords.length,
      ),
  );
  const chains = found.chains.filter((chain) => !redundant.includes(chain));
  const offChainMiles =
    found.offChainMiles + redundant.reduce((sum, chain) => sum + lineMiles(chain.coords), 0);

  const score = (p: LngLat) => (options.direction === "west-east" ? p[0] : p[1]);
  const first = (chain: Chain) => chain.coords[0];
  const last = (chain: Chain) => chain.coords[chain.coords.length - 1];
  const reverse = (chain: Chain): Chain => ({
    coords: [...chain.coords].reverse(),
    states: [...chain.states].reverse(),
  });

  // Start at the west or south end of the whole route.
  const remaining = [...chains];
  let startIndex = 0;
  let startReversed = false;
  let startScore = Infinity;
  remaining.forEach((chain, index) => {
    if (score(first(chain)) < startScore)
      [startIndex, startReversed, startScore] = [index, false, score(first(chain))];
    if (score(last(chain)) < startScore)
      [startIndex, startReversed, startScore] = [index, true, score(last(chain))];
  });
  const ordered: Chain[] = [];
  const [start] = remaining.splice(startIndex, 1);
  ordered.push(startReversed ? reverse(start) : start);

  // Then insert the other pieces, longest first, wherever they add the least
  // gap (cheapest insertion), so a short piece is never skipped and left over.
  remaining.sort((a, b) => lineMiles(b.coords) - lineMiles(a.coords));
  for (const piece of remaining) {
    let bestCost = Infinity;
    let bestAt = ordered.length;
    let bestPiece = piece;
    for (const candidate of [piece, reverse(piece)]) {
      for (let at = 1; at <= ordered.length; at += 1) {
        const tail = last(ordered[at - 1]);
        let cost = haversineMiles(tail, first(candidate));
        if (at < ordered.length) {
          const head = first(ordered[at]);
          cost += haversineMiles(last(candidate), head) - haversineMiles(tail, head);
        }
        if (cost < bestCost) [bestCost, bestAt, bestPiece] = [cost, at, candidate];
      }
    }
    ordered.splice(bestAt, 0, bestPiece);
  }
  if (options.trace) {
    for (const chain of ordered) {
      const f = first(chain);
      const l = last(chain);
      options.trace(
        `  chain ${f[0].toFixed(3)},${f[1].toFixed(3)} -> ${l[0].toFixed(3)},${l[1].toFixed(3)} (${lineMiles(chain.coords).toFixed(1)} mi, ${[...new Set(chain.states)].join(" ")})`,
      );
    }
  }

  const ownIds = new Set(own.map((segment) => segment.id));
  const others = network.filter((segment) => !ownIds.has(segment.id));
  const interstates = others.filter((segment) => segment.interstate);
  const pieces: Piece[] = [];
  const holes: HoleReport[] = [];
  ordered.forEach((chain, index) => {
    if (index > 0) {
      const previous = ordered[index - 1];
      const a = last(previous);
      const b = first(chain);
      const straight = haversineMiles(a, b);
      const ends = [previous.states[previous.states.length - 1], chain.states[0]];
      if (straight > maxHoleMiles) {
        throw new Error(
          `Hole of ${straight.toFixed(1)} mi at ${a.join(",")}: longer than ${maxHoleMiles} mi`,
        );
      }
      if (straight <= seamMiles) {
        pieces.push({ kind: "seam", via: null, coords: [a, b], states: ends });
        holes.push({ at: a, straightMiles: straight, kind: "seam", miles: straight, via: null });
      } else {
        const limit = maxDetour * straight + 3;
        const preferred = options.prefer ? interstates.filter((s) => options.prefer!.includes(s.sign)) : [];
        let road = preferred.length ? findRoadPath(a, b, preferred) : null;
        if (!road || road.miles > limit) road = findRoadPath(a, b, interstates);
        if (!road || road.miles > limit) road = findRoadPath(a, b, others);
        if (road && road.miles <= limit && road.milesBySign.size) {
          const [sign] = [...road.milesBySign.entries()].sort((x, y) => y[1] - x[1])[0];
          const via = signLabel(sign);
          for (const part of road.parts) {
            const partMiles = lineMiles(part.coords);
            if (!part.hop) {
              pieces.push({ kind: "via", via, coords: part.coords, states: part.states });
            } else if (partMiles > 0.01) {
              const kind = partMiles <= seamMiles ? "seam" : "straight";
              pieces.push({ kind, via: null, coords: part.coords, states: part.states });
              if (kind === "straight") {
                holes.push({
                  at: part.coords[0],
                  straightMiles: partMiles,
                  kind,
                  miles: partMiles,
                  via: null,
                });
              }
            }
          }
          holes.push({ at: a, straightMiles: straight, kind: "via", miles: road.miles, via });
        } else {
          if (straight > maxStraightMiles) {
            throw new Error(`No road found across a ${straight.toFixed(1)} mi hole at ${a.join(",")}`);
          }
          pieces.push({ kind: "straight", via: null, coords: [a, b], states: ends });
          holes.push({ at: a, straightMiles: straight, kind: "straight", miles: straight, via: null });
        }
      }
    }
    pieces.push({ kind: "route", via: null, coords: chain.coords, states: chain.states });
  });
  return { pieces, holes, components: chains.length, offChainMiles };
}
