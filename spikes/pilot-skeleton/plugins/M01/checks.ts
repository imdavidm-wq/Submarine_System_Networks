// M01-lite consistency checks C01–C06 (docs/modules/M01.md conclusion 2). Report only: never auto-correct.
// Rule metadata after [SchulzeBalhorn2025]: ID, description, explanation, level, source.
import type { DesignInput } from '../../core/plugin';
import { SEA } from '../../model/types';

export interface Rule {
  id: string;
  description: string;
  explanation: string;
  level: 'error' | 'warning';
  source: string;
}

export interface Finding { rule: string; level: 'error' | 'warning'; ref: string; message: string }

export const RULES: Rule[] = [
  {
    id: 'C01', level: 'error', source: 'Paper test findings; CORE validator',
    description: 'Unresolved reference',
    explanation: 'A node, edge or route names something that does not exist, so the network cannot be built from it.',
  },
  {
    id: 'C02', level: 'error', source: 'Paper test findings',
    description: 'Node not in its connection\'s system',
    explanation: 'A connection of system S ends at a node that is not listed in S, so per-system counts and coupling would be wrong.',
  },
  {
    id: 'C03', level: 'warning', source: 'Paper test findings; ADR-0008',
    description: 'Node deck differs from its zone\'s deck',
    explanation: 'The node and its compartment disagree about the deck, so deck crossings cannot be trusted.',
  },
  {
    id: 'C04', level: 'warning', source: 'Paper test findings',
    description: 'Isolated node',
    explanation: 'A node with no connections is usually a missing connection or a leftover item.',
  },
  {
    id: 'C05', level: 'warning', source: 'Paper test findings; ADR-0006',
    description: 'Connection between non-adjacent zones with no route',
    explanation: 'The end zones share no boundary and no "via" zones are given, so the boundaries it crosses are unknown.',
  },
  {
    id: 'C06', level: 'error', source: 'ADR-0005',
    description: 'Boundary node not on its zone\'s boundary',
    explanation: 'A hull valve or door is mounted on a boundary that does not touch the zone it is placed in.',
  },
];

export const ruleById = (id: string): Rule | undefined => RULES.find((r) => r.id === id);

export function runChecks(input: DesignInput): Finding[] {
  const out: Finding[] = [];
  const add = (rule: string, ref: string, message: string) => out.push({ rule, level: ruleById(rule)!.level, ref, message });

  const zones = new Map((input.vessel?.zones ?? []).map((z) => [z.id, z]));
  const decks = new Set((input.vessel?.decks ?? []).map((d) => d.id));
  const boundaries = new Map((input.vessel?.boundaries ?? []).map((b) => [b.id, b]));
  const systems = new Set((input.systems ?? []).map((s) => s.id));
  const types = new Set((input.nodeTypes ?? []).map((t) => t.id));
  const nodes = new Map((input.nodes ?? []).map((n) => [n.id, n]));
  const edges = input.edges ?? [];

  // C01 Unresolved references.
  for (const n of nodes.values()) {
    if (!types.has(n.type)) add('C01', n.id, `node ${n.id}: unknown node type "${n.type}"`);
    for (const s of n.systems) if (!systems.has(s)) add('C01', n.id, `node ${n.id}: unknown system "${s}"`);
    if (n.zone !== undefined && !zones.has(n.zone)) add('C01', n.id, `node ${n.id}: unknown zone "${n.zone}"`);
    if (n.deck !== undefined && !decks.has(n.deck)) add('C01', n.id, `node ${n.id}: unknown deck "${n.deck}"`);
    if (n.boundary !== undefined && !boundaries.has(n.boundary)) add('C01', n.id, `node ${n.id}: unknown boundary "${n.boundary}"`);
  }
  for (const e of edges) {
    if (!systems.has(e.system)) add('C01', e.id, `connection ${e.id}: unknown system "${e.system}"`);
    for (const end of [e.from, e.to]) if (!nodes.has(end)) add('C01', e.id, `connection ${e.id}: unknown node "${end}"`);
    for (const z of e.via ?? []) if (!zones.has(z)) add('C01', e.id, `connection ${e.id}: unknown route zone "${z}"`);
  }

  // C02 Node not in its connection's system: one finding per node and system.
  const missing = new Map<string, string[]>();
  for (const e of edges) {
    for (const end of [e.from, e.to]) {
      const n = nodes.get(end);
      if (n && systems.has(e.system) && !n.systems.includes(e.system)) {
        const key = `${n.id}|${e.system}`;
        missing.set(key, [...(missing.get(key) ?? []), e.id]);
      }
    }
  }
  for (const [key, es] of missing) {
    const [id, sys] = key.split('|') as [string, string];
    add('C02', id, `node ${id} is not in system ${sys}, but connection(s) ${es.join(', ')} of ${sys} end at it`);
  }

  // C03 Deck mismatch (only when the zone has a deck: ADR-0008).
  for (const n of nodes.values()) {
    const z = n.zone !== undefined ? zones.get(n.zone) : undefined;
    if (z?.deck !== undefined && n.deck !== undefined && n.deck !== z.deck) {
      add('C03', n.id, `node ${n.id} is on deck ${n.deck}, but its zone ${z.id} is on deck ${z.deck}`);
    }
  }

  // C04 Isolated nodes.
  const connected = new Set(edges.flatMap((e) => [e.from, e.to]));
  for (const n of nodes.values()) if (!connected.has(n.id)) add('C04', n.id, `node ${n.id} has no connections`);

  // C05 Non-adjacent end zones and no route.
  const adjacent = (a: string, b: string) =>
    [...boundaries.values()].some((bd) => bd.between.includes(a) && bd.between.includes(b));
  for (const e of edges) {
    if (e.via?.length) continue;
    const za = nodes.get(e.from)?.zone;
    const zb = nodes.get(e.to)?.zone;
    if (za === undefined || zb === undefined || za === zb || !zones.has(za) || !zones.has(zb)) continue;
    if (!adjacent(za, zb)) add('C05', e.id, `connection ${e.id} runs from ${za} to ${zb}, which share no boundary, and has no "via" route`);
  }

  // C06 Boundary node whose zone is not on the boundary (ADR-0005).
  for (const n of nodes.values()) {
    const b = n.boundary !== undefined ? boundaries.get(n.boundary) : undefined;
    if (b && n.zone !== undefined && !b.between.includes(n.zone)) {
      const sides = b.between.map((z) => (z === SEA ? 'the sea' : z)).join(' and ');
      add('C06', n.id, `node ${n.id} is on boundary ${b.id} (between ${sides}), but is placed in zone ${n.zone}`);
    }
  }

  return out;
}
