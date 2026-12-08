// M02 Network structure (docs/modules/M02.md conclusions 1–5): counts, density, diameter, betweenness,
// seeded best-of-N Louvain communities with spread, degree histogram. Conventions: connections, links,
// betweenness over unordered pairs; Rigterink's doubled numbers reported separately.
import Graph from 'graphology';
import louvain from 'graphology-communities-louvain';
import betweennessCentrality from 'graphology-metrics/centrality/betweenness.js';
import type { DesignInput } from '../../core/plugin';
import { byNumericId, components, diameter, mulberry32, simpleGraph } from '../../core/graph';

export interface Structure {
  nodes: number;
  connections: number;
  avgDegree: number;
  density: number;
  components: number;
  diameter: number;
  betweenness: { max: number; mean: number; top: { id: string; value: number }[] };
  degreeHistogram: Record<string, number>;
}

export interface Communities {
  count: number;
  q: number;
  bestSeed: number;
  runs: number;
  countRange: [number, number];
  qRange: [number, number];
  /** node id → community number (1-based, numbered by first node in id order). */
  membership: Record<string, number>;
  /** How many seeds gave each (count, Q to 3 dp) outcome. */
  outcomes: { count: number; q: number; seeds: number }[];
}

export interface M02Data {
  whole: Structure & { communities: Communities | null };
  bySystem: ({ system: string } & Structure)[];
  total: { nodes: number; connections: number };
  /** Rigterink (2014) Table 5.1 convention: each undirected connection counted twice. Verification only. */
  rigterink: { edges: number; diameter: number; maxBetweenness: number; meanBetweenness: number };
}

const round = (x: number, dp = 4) => Math.round(x * 10 ** dp) / 10 ** dp;

function structure(nodeIds: readonly string[], links: readonly { from: string; to: string }[]): { s: Structure; g: Graph } {
  const sg = simpleGraph(nodeIds, links);
  const g = new Graph({ type: 'undirected' });
  for (const v of sg.nodes) g.addNode(v);
  for (const [v, ws] of sg.adj) for (const w of ws) if (v < w) g.addEdge(v, w);
  const n = g.order;
  const m = g.size;
  const b = n > 2 && m > 0 ? (betweennessCentrality(g, { normalized: false }) as Record<string, number>) : {};
  const values = sg.nodes.map((v) => ({ id: v, value: b[v] ?? 0 }));
  const hist: Record<string, number> = {};
  for (const v of sg.nodes) { const d = String(sg.adj.get(v)!.size); hist[d] = (hist[d] ?? 0) + 1; }
  return {
    g,
    s: {
      nodes: n,
      connections: m,
      avgDegree: n ? round((2 * m) / n) : 0,
      density: n > 1 ? round((2 * m) / (n * (n - 1))) : 0,
      components: components(sg).length,
      diameter: diameter(sg),
      betweenness: {
        max: round(Math.max(0, ...values.map((x) => x.value))),
        mean: n ? round(values.reduce((s, x) => s + x.value, 0) / n) : 0,
        top: [...values].sort((a, c) => c.value - a.value || byNumericId(a.id, c.id)).slice(0, 5).map((x) => ({ id: x.id, value: round(x.value, 2) })),
      },
      degreeHistogram: hist,
    },
  };
}

export function communities(g: Graph, gamma: number, seed: number, runs: number): Communities | null {
  if (g.order === 0) return null;
  const ids = (g.nodes() as string[]).sort(byNumericId);
  if (g.size === 0) {
    return {
      count: ids.length, q: 0, bestSeed: seed, runs: 0, countRange: [ids.length, ids.length], qRange: [0, 0],
      membership: Object.fromEntries(ids.map((id, i) => [id, i + 1])), outcomes: [],
    };
  }
  let best: { seed: number; q: number; count: number; part: Record<string, number> } | null = null;
  const tally = new Map<string, { count: number; q: number; seeds: number }>();
  let qMin = Infinity, qMax = -Infinity, cMin = Infinity, cMax = -Infinity;
  for (let i = 0; i < Math.max(1, runs); i++) {
    const s = seed + i;
    const r = louvain.detailed(g, { rng: mulberry32(s), resolution: gamma });
    qMin = Math.min(qMin, r.modularity); qMax = Math.max(qMax, r.modularity);
    cMin = Math.min(cMin, r.count); cMax = Math.max(cMax, r.count);
    const key = `${r.count}|${r.modularity.toFixed(3)}`;
    const t = tally.get(key) ?? { count: r.count, q: round(r.modularity, 3), seeds: 0 };
    t.seeds++; tally.set(key, t);
    if (!best || r.modularity > best.q + 1e-12) best = { seed: s, q: r.modularity, count: r.count, part: r.communities as Record<string, number> };
  }
  // Renumber communities 1..k in order of their first node by id, so results read the same every time.
  const renum = new Map<number, number>();
  const membership: Record<string, number> = {};
  for (const id of ids) {
    const c = best!.part[id]!;
    if (!renum.has(c)) renum.set(c, renum.size + 1);
    membership[id] = renum.get(c)!;
  }
  return {
    count: best!.count, q: round(best!.q, 4), bestSeed: best!.seed, runs: Math.max(1, runs),
    countRange: [cMin, cMax], qRange: [round(qMin, 4), round(qMax, 4)], membership,
    outcomes: [...tally.values()].sort((a, b) => b.seeds - a.seeds),
  };
}

export function analyse(input: DesignInput, settings: Record<string, unknown>): M02Data {
  const nodes = input.nodes ?? [];
  const edges = input.edges ?? [];
  const gamma = Number(settings.gamma ?? 1);
  const seed = Number(settings.seed ?? 1);
  const runs = Number(settings.runs ?? 50);

  const whole = structure(nodes.map((n) => n.id), edges);
  const bySystem = (input.systems ?? []).map((s) => {
    const members = new Set(nodes.filter((n) => n.systems.includes(s.id)).map((n) => n.id));
    const sysEdges = edges.filter((e) => e.system === s.id);
    for (const e of sysEdges) { members.add(e.from); members.add(e.to); }
    const st = structure([...members], sysEdges).s;
    // Connections are stored edges of the system (edge convention), even if two share endpoints.
    return { system: s.id, ...st, connections: sysEdges.length };
  }).filter((x) => x.nodes > 0);

  return {
    whole: { ...whole.s, connections: edges.length, communities: communities(whole.g, gamma, seed, runs) },
    bySystem,
    total: { nodes: nodes.length, connections: edges.length },
    rigterink: {
      edges: 2 * edges.length,
      diameter: 2 * whole.s.diameter,
      maxBetweenness: round(2 * whole.s.betweenness.max, 2),
      meanBetweenness: round(2 * whole.s.betweenness.mean, 2),
    },
  };
}

/** Kept for the M02-lite contract: counts per system. */
export function countBySystem(input: DesignInput): { bySystem: { system: string; nodes: number; connections: number }[]; total: { nodes: number; connections: number } } {
  const d = analyse(input, { runs: 1 });
  return { bySystem: d.bySystem.map((s) => ({ system: s.system, nodes: s.nodes, connections: s.connections })), total: d.total };
}
