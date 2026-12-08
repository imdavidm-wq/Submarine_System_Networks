import type { DesignInput } from '../../core/plugin';

export interface M02Data {
  bySystem: { system: string; nodes: number; connections: number }[];
  total: { nodes: number; connections: number };
}

/**
 * Nodes per system: members of the system, plus endpoints of the system's edges (so a node missing from its
 * edge's system, M01 check C02, is still counted). Connections: stored edges (one edge = one connection).
 */
export function countBySystem(input: DesignInput): M02Data {
  const nodes = input.nodes ?? [];
  const edges = input.edges ?? [];
  const bySystem = (input.systems ?? []).map((s) => {
    const members = new Set(nodes.filter((n) => n.systems.includes(s.id)).map((n) => n.id));
    const sysEdges = edges.filter((e) => e.system === s.id);
    for (const e of sysEdges) { members.add(e.from); members.add(e.to); }
    return { system: s.id, nodes: members.size, connections: sysEdges.length };
  });
  return { bySystem, total: { nodes: nodes.length, connections: edges.length } };
}
