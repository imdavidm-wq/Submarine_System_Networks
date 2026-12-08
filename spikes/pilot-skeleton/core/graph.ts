// Neutral graph helpers shared by plugins (pilot log P24): building a simple undirected graph, components,
// breadth-first distances and a seeded random generator. No engineering judgement lives here.

/** mulberry32: small seeded PRNG so randomised methods are reproducible (rule 10). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface SimpleGraph { nodes: string[]; adj: Map<string, Set<string>> }

/** Undirected simple graph: direction ignored, loops and parallel connections merged. Endpoints are added. */
export function simpleGraph(nodeIds: readonly string[], links: readonly { from: string; to: string }[]): SimpleGraph {
  const adj = new Map<string, Set<string>>();
  const add = (id: string) => { if (!adj.has(id)) adj.set(id, new Set()); };
  nodeIds.forEach(add);
  for (const l of links) {
    add(l.from); add(l.to);
    if (l.from === l.to) continue;
    adj.get(l.from)!.add(l.to);
    adj.get(l.to)!.add(l.from);
  }
  return { nodes: [...adj.keys()], adj };
}

export const linkCount = (g: SimpleGraph): number => [...g.adj.values()].reduce((s, a) => s + a.size, 0) / 2;

export function bfs(g: SimpleGraph, src: string): Map<string, number> {
  const dist = new Map([[src, 0]]);
  let frontier = [src];
  while (frontier.length) {
    const next: string[] = [];
    for (const v of frontier) {
      for (const w of g.adj.get(v) ?? []) {
        if (!dist.has(w)) { dist.set(w, dist.get(v)! + 1); next.push(w); }
      }
    }
    frontier = next;
  }
  return dist;
}

export function components(g: SimpleGraph): string[][] {
  const seen = new Set<string>();
  const out: string[][] = [];
  for (const v of g.nodes) {
    if (seen.has(v)) continue;
    const comp = [...bfs(g, v).keys()];
    comp.forEach((x) => seen.add(x));
    out.push(comp);
  }
  return out;
}

/** Longest shortest path, in links, within any component. */
export function diameter(g: SimpleGraph): number {
  let d = 0;
  for (const v of g.nodes) for (const x of bfs(g, v).values()) if (x > d) d = x;
  return d;
}

/** Subgraph induced by a set of nodes. */
export function induced(g: SimpleGraph, keep: readonly string[]): SimpleGraph {
  const set = new Set(keep);
  const adj = new Map<string, Set<string>>();
  for (const v of keep) adj.set(v, new Set([...(g.adj.get(v) ?? [])].filter((w) => set.has(w))));
  return { nodes: [...keep], adj };
}

export const byNumericId = (a: string, b: string) => a.localeCompare(b, 'en', { numeric: true });

/** Multi-source shortest path lengths over weighted undirected links (Dijkstra; fine for concept-sized networks). */
export function shortestFrom(sources: readonly string[], links: readonly { from: string; to: string; w: number }[]): Map<string, number> {
  const adj = new Map<string, { to: string; w: number }[]>();
  const add = (a: string, b: string, w: number) => adj.set(a, [...(adj.get(a) ?? []), { to: b, w }]);
  for (const l of links) { add(l.from, l.to, l.w); add(l.to, l.from, l.w); }
  const dist = new Map<string, number>(sources.map((s) => [s, 0]));
  const done = new Set<string>();
  for (;;) {
    let v: string | null = null;
    for (const [k, d] of dist) if (!done.has(k) && (v === null || d < dist.get(v)!)) v = k;
    if (v === null) break;
    done.add(v);
    for (const { to, w } of adj.get(v) ?? []) {
      const nd = dist.get(v)! + w;
      if (nd < (dist.get(to) ?? Infinity)) dist.set(to, nd);
    }
  }
  return dist;
}
