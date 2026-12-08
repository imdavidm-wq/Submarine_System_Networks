// M04 Compare and evolve. Answers Q3 (how do two styles or iterations differ?). Project scope: side-by-side
// structure metrics from M02 for every variant, and a change list for each variant against its parent (or the
// first variant when no parents are set). Nodes are matched by id; connections by system and endpoints, not
// by edge id (CORE conclusion 5; paper test F7). Rigterink's multislice ω view is deferred (pilot log).
import type { DesignInput, ProjectPlugin } from '../../core/plugin';

export interface VariantMetrics {
  variant: string; label: string; nodes: number; connections: number; density: number; diameter: number;
  maxBetweenness: number; communities: number | null; q: number | null;
}

export interface Diff {
  from: string; to: string; matchedNodes: number;
  nodesAdded: string[]; nodesRemoved: string[];
  rezoned: { id: string; from: string; to: string }[];
  resystemed: { id: string; from: string[]; to: string[] }[];
  connectionsAdded: string[]; connectionsRemoved: string[];
  verdict: string;
}

export interface M04Data { metrics: VariantMetrics[]; diffs: Diff[] }

const connKey = (e: { system: string; from: string; to: string; directed: boolean }) =>
  `${e.system}: ${e.directed ? `${e.from} → ${e.to}` : [e.from, e.to].sort().join(' – ')}`;

export function diff(fromId: string, a: DesignInput, toId: string, b: DesignInput): Diff {
  const an = new Map((a.nodes ?? []).map((n) => [n.id, n]));
  const bn = new Map((b.nodes ?? []).map((n) => [n.id, n]));
  const matched = [...an.keys()].filter((id) => bn.has(id));
  const placement = (n: { zone?: string; deck?: string }) => `${n.zone ?? '(unplaced)'}${n.deck ? `/${n.deck}` : ''}`;
  const ak = new Set((a.edges ?? []).map(connKey));
  const bk = new Set((b.edges ?? []).map(connKey));
  const d: Diff = {
    from: fromId, to: toId, matchedNodes: matched.length,
    nodesAdded: [...bn.keys()].filter((id) => !an.has(id)),
    nodesRemoved: [...an.keys()].filter((id) => !bn.has(id)),
    rezoned: matched.filter((id) => placement(an.get(id)!) !== placement(bn.get(id)!))
      .map((id) => ({ id, from: placement(an.get(id)!), to: placement(bn.get(id)!) })),
    resystemed: matched.filter((id) => [...an.get(id)!.systems].sort().join() !== [...bn.get(id)!.systems].sort().join())
      .map((id) => ({ id, from: [...an.get(id)!.systems], to: [...bn.get(id)!.systems] })),
    connectionsAdded: [...bk].filter((k) => !ak.has(k)).sort(),
    connectionsRemoved: [...ak].filter((k) => !bk.has(k)).sort(),
    verdict: '',
  };
  d.verdict = matched.length === 0
    ? 'No nodes in common: these are different designs, so only the side-by-side metrics compare them.'
    : `${d.nodesAdded.length} node(s) added, ${d.nodesRemoved.length} removed, ${d.rezoned.length} moved; ${d.connectionsAdded.length} connection(s) added, ${d.connectionsRemoved.length} removed.`;
  return d;
}

interface M02In {
  whole?: { nodes: number; connections: number; density: number; diameter: number; betweenness: { max: number }; communities: { count: number; q: number } | null };
}

export const M04: ProjectPlugin<M04Data> = {
  contractVersion: 1,
  id: 'M04',
  name: 'Compare and evolve',
  version: '0.1.0',
  kind: 'analysis',
  scope: 'project',
  answers: 'Q3',
  reads: ['systems', 'nodes', 'edges'],
  dependsOn: [{ plugin: 'M02', minTrust: null }],
  settings: [],
  references: ['Rigterink2014', 'Singer2009'],
  computeProject: (input, _settings, deps) => {
    const metrics = input.variants.map((v) => {
      const w = (deps.M02?.[v.id] as M02In | undefined)?.whole;
      return {
        variant: v.id, label: v.label, nodes: w?.nodes ?? 0, connections: w?.connections ?? 0, density: w?.density ?? 0,
        diameter: w?.diameter ?? 0, maxBetweenness: w?.betweenness.max ?? 0,
        communities: w?.communities?.count ?? null, q: w?.communities?.q ?? null,
      };
    });
    const byId = new Map(input.variants.map((v) => [v.id, v]));
    const pairs: [string, string][] = input.variants.filter((v) => v.parent && byId.has(v.parent)).map((v) => [v.parent!, v.id]);
    if (!pairs.length) for (const v of input.variants.slice(1)) pairs.push([input.variants[0]!.id, v.id]);
    return { metrics, diffs: pairs.map(([a, b]) => diff(a, byId.get(a)!.design, b, byId.get(b)!.design)) };
  },
};
