// M10 Generate variants. Answers Q3. Proposes alternative topologies for each system of the current variant,
// using three simple HEURISTICS (not optimisation): remove redundancy (spanning tree), close a ring (join the
// two ends of the longest path), and radial (every other node fed directly from its nearest hub). compute()
// only proposes; a proposal becomes a new variant, with `parent` set, through core commands.
import type { Command } from '../../core/commands';
import type { DesignInput, VariantPlugin } from '../../core/plugin';
import { bfs, byNumericId, components, linkCount, simpleGraph } from '../../core/graph';

export interface Proposal {
  id: string;
  system: string;
  kind: 'tree' | 'ring' | 'radial';
  label: string;
  description: string;
  add: { from: string; to: string }[];
  remove: string[];
}

const HUB_CATEGORIES = new Set(['source', 'switchboard', 'store']);

export function propose(input: DesignInput): Proposal[] {
  const nodes = input.nodes ?? [];
  const edges = input.edges ?? [];
  const category = new Map((input.nodeTypes ?? []).map((t) => [t.id, t.category as string]));
  const order = new Map((input.vessel?.zones ?? []).map((z) => [z.id, z.longitudinalOrder]));
  const out: Proposal[] = [];
  for (const s of input.systems ?? []) {
    const es = edges.filter((e) => e.system === s.id);
    const members = [...new Set([...nodes.filter((n) => n.systems.includes(s.id)).map((n) => n.id), ...es.flatMap((e) => [e.from, e.to])])].sort(byNumericId);
    if (members.length < 3 || !es.length) continue;
    const g = simpleGraph(members, es);
    const comps = components(g);
    const cycles = linkCount(g) - g.nodes.length + comps.length;
    const degree = (v: string) => g.adj.get(v)!.size;

    if (cycles > 0) {
      // Spanning forest by breadth-first search from each component's best-connected node.
      const keep = new Set<string>();
      for (const comp of comps) {
        const root = [...comp].sort((a, b) => degree(b) - degree(a) || byNumericId(a, b))[0]!;
        const seen = new Set([root]);
        let frontier = [root];
        while (frontier.length) {
          const next: string[] = [];
          for (const v of frontier) for (const w of [...g.adj.get(v)!].sort(byNumericId)) {
            if (seen.has(w)) continue;
            seen.add(w); next.push(w);
            keep.add([v, w].sort().join('|'));
          }
          frontier = next;
        }
      }
      const used = new Set<string>();
      const remove = es.filter((e) => {
        const k = [e.from, e.to].sort().join('|');
        if (keep.has(k) && !used.has(k)) { used.add(k); return false; }
        return true;
      }).map((e) => e.id);
      out.push({
        id: `${s.id}-tree`, system: s.id, kind: 'tree', label: `${s.id}: remove redundancy`,
        description: `Keep a spanning tree; removes ${remove.length} connection(s). Shows what redundancy costs in parts and crossings.`,
        add: [], remove,
      });
    } else if (comps.length === 1) {
      // A tree: join the ends of its longest path to make a ring.
      const far = (src: string) => [...bfs(g, src).entries()].sort((a, b) => b[1] - a[1] || byNumericId(a[0], b[0]))[0]!;
      const [a] = far(members[0]!);
      const [b, len] = far(a);
      if (len >= 2) {
        out.push({
          id: `${s.id}-ring`, system: s.id, kind: 'ring', label: `${s.id}: close a ring`,
          description: `Join ${a} and ${b}, the ends of the longest path (${len} links), so every node has two routes.`,
          add: [{ from: a, to: b }], remove: [],
        });
      }
    }

    const hubs = members.filter((v) => HUB_CATEGORIES.has(category.get(nodes.find((n) => n.id === v)?.type ?? '') ?? ''));
    if (hubs.length && members.length > hubs.length + 1) {
      const pos = (v: string) => order.get(nodes.find((n) => n.id === v)?.zone ?? '') ?? 0;
      // Hubs are joined in a chain in compartment order, so the system stays one connected network.
      const chain = [...hubs].sort((h1, h2) => pos(h1) - pos(h2) || byNumericId(h1, h2));
      const backbone = chain.slice(1).map((h, i) => ({ from: chain[i]!, to: h }));
      const feeds = members.filter((v) => !hubs.includes(v)).map((v) => ({
        from: [...hubs].sort((h1, h2) => Math.abs(pos(h1) - pos(v)) - Math.abs(pos(h2) - pos(v)) || byNumericId(h1, h2))[0]!,
        to: v,
      }));
      const add = [...backbone, ...feeds];
      out.push({
        id: `${s.id}-radial`, system: s.id, kind: 'radial', label: `${s.id}: radial from ${hubs.length} hub(s)`,
        description: `Replace all ${es.length} connections with ${feeds.length} direct feeds from the nearest of ${hubs.join(', ')} (by compartment order)${backbone.length ? `, plus ${backbone.length} hub-to-hub link(s)` : ''}.`,
        add, remove: es.map((e) => e.id),
      });
    }
  }
  return out;
}

/** Commands that create a new variant from the current one with the proposal applied. */
export function proposalToVariant(
  variant: { id: string; nodes: readonly unknown[]; edges: readonly { id: string; system: string }[]; interfaces: readonly unknown[] },
  p: Proposal, newId: string,
): Command {
  const kept = variant.edges.filter((e) => !p.remove.includes(e.id));
  const used = new Set(kept.map((e) => e.id));
  let k = 1;
  const added = p.add.map((a) => {
    while (used.has(`G${k}`)) k++;
    used.add(`G${k}`);
    return { id: `G${k}`, system: p.system, from: a.from, to: a.to, directed: false };
  });
  return {
    op: 'add', kind: 'variants',
    item: { id: newId, label: `${p.label} (generated from ${variant.id})`, parent: variant.id, nodes: structuredClone(variant.nodes), edges: [...structuredClone(kept), ...added], interfaces: structuredClone(variant.interfaces) },
  };
}

export const M10: VariantPlugin<{ proposals: Proposal[] }> = {
  contractVersion: 1,
  id: 'M10',
  name: 'Generate variants',
  version: '0.1.0',
  kind: 'authoring',
  answers: 'Q3',
  reads: ['vessel', 'systems', 'nodeTypes', 'nodes', 'edges'],
  dependsOn: [],
  settings: [],
  references: ['deVos2018', 'Paparistodimou2020'],
  compute: (input) => ({ proposals: propose(input) }),
};
