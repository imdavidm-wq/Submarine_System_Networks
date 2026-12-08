// M03 Complexity scores. Answers Q2 ("how tangled?").
// - Planarity complexity P = K / C [Rigterink2014 Eq. 4.1]: 0 if the whole network is planar, otherwise the
//   share of communities (from M02) that are non-planar. P_ratio = P / P_rand [Eq. 4.2], P_rand from seeded
//   random networks with the same nodes and connections (same density).
// - Structural complexity C = C1 + C2·C3 [Sinha2013]: C1 = Σ α_i (component complexity), C2 = Σ_i Σ_j β_ij A_ij
//   (interface complexity, each undirected connection counted in both directions), C3 = E(A) / n, where E(A)
//   is graph energy, the sum of absolute adjacency eigenvalues. α and β default to 1 (INVENTED: no ship data).
import Graph from 'graphology';
import louvain from 'graphology-communities-louvain';
import type { DesignInput } from '../../core/plugin';
import { mulberry32, simpleGraph, induced, linkCount, type SimpleGraph } from '../../core/graph';
import { isPlanar } from './planarity';

export interface M03Data {
  planar: boolean;
  communities: { id: number; nodes: number; connections: number; planar: boolean }[];
  K: number;
  C: number;
  P: number;
  Prand: number | null;
  Pratio: number | null;
  randomSamples: number;
  sinha: { C1: number; C2: number; C3: number; energy: number; C: number; alpha: number; beta: number };
  nonPlanarNodes: string[];
}

const round = (x: number, dp = 4) => Math.round(x * 10 ** dp) / 10 ** dp;

/** Eigenvalues of a real symmetric matrix by cyclic Jacobi rotations. Fine for a few hundred nodes. */
export function symmetricEigenvalues(a: number[][]): number[] {
  const n = a.length;
  const m = a.map((r) => [...r]);
  for (let sweep = 0; sweep < 100; sweep++) {
    let off = 0;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) off += m[i]![j]! ** 2;
    if (off < 1e-20) break;
    for (let p = 0; p < n; p++) {
      for (let q = p + 1; q < n; q++) {
        const apq = m[p]![q]!;
        if (Math.abs(apq) < 1e-15) continue;
        const theta = (m[q]![q]! - m[p]![p]!) / (2 * apq);
        const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
        const c = 1 / Math.sqrt(t * t + 1);
        const s = t * c;
        for (let k = 0; k < n; k++) {
          const akp = m[k]![p]!, akq = m[k]![q]!;
          m[k]![p] = c * akp - s * akq;
          m[k]![q] = s * akp + c * akq;
        }
        for (let k = 0; k < n; k++) {
          const apk = m[p]![k]!, aqk = m[q]![k]!;
          m[p]![k] = c * apk - s * aqk;
          m[q]![k] = s * apk + c * aqk;
        }
      }
    }
  }
  return m.map((r, i) => r[i]!);
}

export function graphEnergy(g: SimpleGraph): number {
  const idx = new Map(g.nodes.map((v, i) => [v, i]));
  const a = g.nodes.map(() => g.nodes.map(() => 0));
  for (const [v, ws] of g.adj) for (const w of ws) a[idx.get(v)!]![idx.get(w)!] = 1;
  return symmetricEigenvalues(a).reduce((s, x) => s + Math.abs(x), 0);
}

function bestPartition(g: SimpleGraph, seed: number, runs: number, gamma: number): Map<string, number> {
  const gg = new Graph({ type: 'undirected' });
  g.nodes.forEach((v) => gg.addNode(v));
  for (const [v, ws] of g.adj) for (const w of ws) if (v < w) gg.addEdge(v, w);
  if (gg.size === 0) return new Map(g.nodes.map((v, i) => [v, i]));
  let best: { q: number; part: Record<string, number> } | null = null;
  for (let i = 0; i < runs; i++) {
    const r = louvain.detailed(gg, { rng: mulberry32(seed + i), resolution: gamma });
    if (!best || r.modularity > best.q + 1e-12) best = { q: r.modularity, part: r.communities as Record<string, number> };
  }
  return new Map(Object.entries(best!.part));
}

function planarityScore(g: SimpleGraph, membership: Map<string, number>) {
  const groups = new Map<number, string[]>();
  for (const [v, c] of membership) groups.set(c, [...(groups.get(c) ?? []), v]);
  const communities = [...groups.entries()].sort((a, b) => a[0] - b[0]).map(([id, nodes]) => {
    const sub = induced(g, nodes);
    return { id, nodes: nodes.length, connections: linkCount(sub), planar: isPlanar(sub), members: nodes };
  });
  const K = communities.filter((c) => !c.planar).length;
  return { communities, K, C: communities.length };
}

export function complexity(input: DesignInput, settings: Record<string, unknown>, membershipFromM02: Record<string, number> | null): M03Data {
  const nodes = input.nodes ?? [];
  const g = simpleGraph(nodes.map((n) => n.id), input.edges ?? []);
  const n = g.nodes.length;
  const m = linkCount(g);
  const alpha = Number(settings.alpha ?? 1);
  const beta = Number(settings.beta ?? 1);
  const samples = Number(settings.randomSamples ?? 20);
  const seed = Number(settings.seed ?? 1);
  const runs = Number(settings.runs ?? 20);
  const gamma = Number(settings.gamma ?? 1);

  const planar = isPlanar(g);
  const membership = new Map(Object.entries(membershipFromM02 ?? {}));
  const score = planar || !membership.size ? { communities: [], K: 0, C: membership.size ? new Set(membership.values()).size : 0 } : planarityScore(g, membership);
  const P = planar ? 0 : score.C ? score.K / score.C : 0;

  // P_rand: random graphs with the same n and m (Erdős–Rényi G(n, m)), same pipeline.
  let Prand: number | null = null;
  if (n >= 5 && samples > 0) {
    const r = mulberry32(seed);
    let total = 0;
    for (let s = 0; s < samples; s++) {
      const ids = Array.from({ length: n }, (_, i) => `r${i}`);
      const pairs = new Set<string>();
      const links: { from: string; to: string }[] = [];
      const maxM = (n * (n - 1)) / 2;
      while (links.length < Math.min(m, maxM)) {
        const a = Math.floor(r() * n), b = Math.floor(r() * n);
        if (a === b) continue;
        const k = a < b ? `${a}|${b}` : `${b}|${a}`;
        if (pairs.has(k)) continue;
        pairs.add(k);
        links.push({ from: ids[a]!, to: ids[b]! });
      }
      const rg = simpleGraph(ids, links);
      if (isPlanar(rg)) continue;
      const sc = planarityScore(rg, bestPartition(rg, seed + 1000 * (s + 1), runs, gamma));
      total += sc.C ? sc.K / sc.C : 0;
    }
    Prand = round(total / samples);
  }

  const energy = n ? graphEnergy(g) : 0;
  const C1 = alpha * n;
  const C2 = beta * 2 * m;
  const C3 = n ? energy / n : 0;
  const nonPlanar = 'members' in (score.communities[0] ?? {})
    ? (score.communities as { planar: boolean; members: string[] }[]).filter((c) => !c.planar).flatMap((c) => c.members)
    : [];
  return {
    planar,
    communities: score.communities.map((c) => ({ id: c.id, nodes: c.nodes, connections: c.connections, planar: c.planar })),
    K: score.K,
    C: score.C,
    P: round(P),
    Prand,
    Pratio: Prand ? round(P / Prand) : null,
    randomSamples: samples,
    sinha: { C1, C2, C3: round(C3), energy: round(energy), C: round(C1 + C2 * C3), alpha, beta },
    nonPlanarNodes: nonPlanar,
  };
}
