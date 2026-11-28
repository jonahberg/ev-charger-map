/** A weighted graph with Dijkstra, for ordering and bridging route segments. */

export interface Edge {
  to: number;
  weight: number;
  /** Caller's payload, e.g. which segment this edge walks and in which direction. */
  data: number;
}

export class Graph {
  readonly adjacency: Edge[][] = [];

  addNode(): number {
    this.adjacency.push([]);
    return this.adjacency.length - 1;
  }

  get size(): number {
    return this.adjacency.length;
  }

  /** Adds an edge each way. `data` and `reverseData` say what walking it means in each direction. */
  link(a: number, b: number, weight: number, data: number, reverseData = data): void {
    this.adjacency[a].push({ to: b, weight, data });
    this.adjacency[b].push({ to: a, weight, data: reverseData });
  }

  /** Shortest distances from `source`, with the edge used to reach each node. */
  dijkstra(source: number, target?: number): { distance: Float64Array; via: (Edge & { from: number })[] } {
    const n = this.adjacency.length;
    const distance = new Float64Array(n).fill(Infinity);
    const via: (Edge & { from: number })[] = new Array(n);
    distance[source] = 0;
    const heap = new MinHeap();
    heap.push(source, 0);
    while (heap.length) {
      const [node, d] = heap.pop();
      if (d > distance[node]) continue;
      if (node === target) break;
      for (const edge of this.adjacency[node]) {
        const next = d + edge.weight;
        if (next < distance[edge.to]) {
          distance[edge.to] = next;
          via[edge.to] = { ...edge, from: node };
          heap.push(edge.to, next);
        }
      }
    }
    return { distance, via };
  }

  /** The edges from `source` to `target` along a Dijkstra result, in walking order. */
  static path(via: (Edge & { from: number })[], source: number, target: number): (Edge & { from: number })[] {
    const edges: (Edge & { from: number })[] = [];
    let node = target;
    while (node !== source) {
      const edge = via[node];
      if (!edge) return [];
      edges.push(edge);
      node = edge.from;
    }
    return edges.reverse();
  }
}

class MinHeap {
  private nodes: number[] = [];
  private keys: number[] = [];

  get length(): number {
    return this.nodes.length;
  }

  push(node: number, key: number): void {
    this.nodes.push(node);
    this.keys.push(key);
    let i = this.nodes.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (this.keys[parent] <= this.keys[i]) break;
      this.swap(i, parent);
      i = parent;
    }
  }

  pop(): [number, number] {
    const top: [number, number] = [this.nodes[0], this.keys[0]];
    const lastNode = this.nodes.pop()!;
    const lastKey = this.keys.pop()!;
    if (this.nodes.length) {
      this.nodes[0] = lastNode;
      this.keys[0] = lastKey;
      let i = 0;
      for (;;) {
        const left = 2 * i + 1;
        const right = left + 1;
        let smallest = i;
        if (left < this.nodes.length && this.keys[left] < this.keys[smallest]) smallest = left;
        if (right < this.nodes.length && this.keys[right] < this.keys[smallest]) smallest = right;
        if (smallest === i) break;
        this.swap(i, smallest);
        i = smallest;
      }
    }
    return top;
  }

  private swap(a: number, b: number): void {
    [this.nodes[a], this.nodes[b]] = [this.nodes[b], this.nodes[a]];
    [this.keys[a], this.keys[b]] = [this.keys[b], this.keys[a]];
  }
}
