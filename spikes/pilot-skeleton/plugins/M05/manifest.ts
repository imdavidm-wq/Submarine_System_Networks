// M05 System coupling. Answers Q4 (where are systems entangled with each other and with spaces?).
// DSMs [Eppinger2012]: systems × systems from shared nodes (ADR-0007: coupling is derived, never stored) plus
// stored interfaces; systems × zones and systems × decks from node placement; zones ranked by system count.
import type { DesignInput, VariantPlugin } from '../../core/plugin';

export interface M05Data {
  systems: string[];
  /** shared[i][j]: nodes in both system i and j; diagonal: nodes in system i. */
  shared: number[][];
  /** interfaces[i][j]: stored interfaces from a node of system i to a node of system j (i ≠ j). */
  interfaces: number[][];
  zones: string[];
  byZone: number[][];
  decks: string[];
  byDeck: number[][];
  sharedNodes: { id: string; label: string; systems: string[] }[];
  hotspots: { zone: string; name: string; systems: number; nodes: number }[];
}

export function coupling(input: DesignInput): M05Data {
  const systems = (input.systems ?? []).map((s) => s.id);
  const nodes = input.nodes ?? [];
  const zones = input.vessel?.zones ?? [];
  const zoneById = new Map(zones.map((z) => [z.id, z]));
  const si = new Map(systems.map((s, i) => [s, i]));
  const grid = (cols: number) => systems.map(() => Array.from({ length: cols }, () => 0));

  const shared = grid(systems.length);
  for (const n of nodes) {
    for (const a of n.systems) for (const b of n.systems) {
      const i = si.get(a), j = si.get(b);
      if (i !== undefined && j !== undefined) shared[i]![j]!++;
    }
  }
  const interfaces = grid(systems.length);
  const nodeById = new Map(nodes.map((n) => [n.id, n]));
  for (const f of input.interfaces ?? []) {
    for (const a of nodeById.get(f.from)?.systems ?? []) for (const b of nodeById.get(f.to)?.systems ?? []) {
      const i = si.get(a), j = si.get(b);
      if (i !== undefined && j !== undefined && i !== j) interfaces[i]![j]!++;
    }
  }

  const zoneCols = [...[...zones].sort((a, b) => a.longitudinalOrder - b.longitudinalOrder).map((z) => z.id), '(unplaced)'];
  const byZone = grid(zoneCols.length);
  const deckOf = (n: (typeof nodes)[number]) => n.deck ?? (n.zone ? zoneById.get(n.zone)?.deck : undefined) ?? '(none)';
  const deckCols = [...[...(input.vessel?.decks ?? [])].sort((a, b) => a.order - b.order).map((d) => d.id), '(none)'];
  const byDeck = grid(deckCols.length);
  for (const n of nodes) {
    const zc = zoneCols.indexOf(n.zone && zoneById.has(n.zone) ? n.zone : '(unplaced)');
    const dc = deckCols.indexOf(deckOf(n));
    for (const s of n.systems) {
      const i = si.get(s);
      if (i === undefined) continue;
      byZone[i]![zc]!++;
      if (dc >= 0) byDeck[i]![dc]!++;
    }
  }
  const keepCols = (cols: string[], m: number[][]) => {
    const keep = cols.map((_, c) => m.some((r) => r[c]! > 0));
    return { cols: cols.filter((_, c) => keep[c]), m: m.map((r) => r.filter((_, c) => keep[c])) };
  };
  const z = keepCols(zoneCols, byZone);
  const d = keepCols(deckCols, byDeck);

  const hotspots = zones.map((zn) => {
    const here = nodes.filter((n) => n.zone === zn.id);
    return { zone: zn.id, name: zn.name, systems: new Set(here.flatMap((n) => n.systems)).size, nodes: here.length };
  }).filter((h) => h.nodes > 0).sort((a, b) => b.systems - a.systems || b.nodes - a.nodes);

  return {
    systems, shared, interfaces, zones: z.cols, byZone: z.m, decks: d.cols, byDeck: d.m,
    sharedNodes: nodes.filter((n) => n.systems.length > 1).map((n) => ({ id: n.id, label: n.label, systems: [...n.systems] })),
    hotspots,
  };
}

export const M05: VariantPlugin<M05Data> = {
  contractVersion: 1,
  id: 'M05',
  name: 'System coupling',
  version: '0.1.0',
  kind: 'analysis',
  answers: 'Q4',
  reads: ['vessel', 'systems', 'nodes', 'interfaces'],
  dependsOn: [],
  settings: [],
  references: ['Rigterink2014', 'Eppinger2012', 'Brefort2018'],
  compute: (input) => coupling(input),
};
