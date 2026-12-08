// Concept evaluation: option set → generated network (M10) → crossings (M06) → parts by detail rules (M07)
// → resilience and route lengths. Lives in app/ because it composes several plugins (rule 5).
import type { ArchOption, ChoiceSet, Concept, ConceptLayout } from '../../model/concept';
import type { Project, Variant, Vessel } from '../../model/types';
import { shortestFrom } from '../../core/graph';
import { crossings, type Crossing } from '../../plugins/M06/manifest';
import { expandParts, type M07Data, type PartRule } from '../../plugins/M07/manifest';
import { HP_AIR_RULES } from '../../plugins/M07/hpair-rules';
import {
  CONCEPT_NODE_TYPES, CONSUMER_TYPES, HP_SYSTEM, SOURCE_TYPES, conceptVessel, describe, generate, isInside, type Pos,
} from '../../plugins/M10/generate';
import { resilience, type Resilience } from '../../plugins/M10/resilience';

export interface Outputs {
  hullPen: number;
  bulkheadPen: number;
  deckPen: number;
  valves: number;
  joints: number;
  items: number;
  pipe_m: number;
  longest_m: number | null;
  consumers: number;
  worstLost: number;
  worstShare: number;
  nodes: number;
  connections: number;
}

export const OUTPUT_LABELS: Record<keyof Outputs, { label: string; unit?: string; better: 'low' | 'high' }> = {
  hullPen: { label: 'Hull penetrations', better: 'low' },
  bulkheadPen: { label: 'Bulkhead penetrations', better: 'low' },
  deckPen: { label: 'Deck penetrations', better: 'low' },
  valves: { label: 'Valves', better: 'low' },
  joints: { label: 'Joints', better: 'low' },
  items: { label: 'Other part items', better: 'low' },
  pipe_m: { label: 'Pipe length', unit: 'm', better: 'low' },
  longest_m: { label: 'Longest supply route', unit: 'm', better: 'low' },
  worstLost: { label: 'Worst single failure: consumers lost', better: 'low' },
  worstShare: { label: 'Worst single failure: % lost', unit: '%', better: 'low' },
  consumers: { label: 'Consumers', better: 'high' },
  nodes: { label: 'Network nodes', better: 'low' },
  connections: { label: 'Pipe runs', better: 'low' },
};

export interface Evaluation {
  key: string;
  option: ArchOption;
  description: string;
  variant: Variant;
  positions: Record<string, Pos>;
  notes: string[];
  outputs: Outputs;
  parts: M07Data;
  crossings: Crossing[];
  deckCrossings: { edge: string; deck: string }[];
  resilience: Resilience;
}

export function optionKey(o: ArchOption): string {
  return [o.topology, `${o.compressors}C`, `${o.bottleGroups}B${o.bottlesOutside ? 'out' : 'in'}`, o.separation ? 'sep' : 'nosep', o.grouping, `x${o.scale}`].join('·');
}

export function enumerateOptions(c: ChoiceSet): ArchOption[] {
  const out: ArchOption[] = [];
  for (const topology of c.topology) for (const compressors of c.compressors) for (const bottleGroups of c.bottleGroups)
    for (const bottlesOutside of c.bottlesOutside) for (const separation of c.separation) for (const grouping of c.grouping)
      for (const scale of c.scale) out.push({ topology, compressors, bottleGroups, bottlesOutside, separation, grouping, scale });
  return out;
}

export const rulesOf = (concept: Concept): PartRule[] => (concept.detailRules.length ? concept.detailRules as PartRule[] : HP_AIR_RULES);

/** Deck penetrations: inside the hull, each run rises or drops to main height; count deck lines passed. */
function deckCrossings(layout: ConceptLayout, v: Variant, pos: Record<string, Pos>, zm: number): { edge: string; deck: string }[] {
  const out: { edge: string; deck: string }[] = [];
  const zoneOf = new Map(v.nodes.map((n) => [n.id, n.zone ?? '']));
  for (const e of v.edges) {
    const a = pos[e.from]!, b = pos[e.to]!;
    const inside = isInside(zoneOf.get(e.from)!) && isInside(zoneOf.get(e.to)!);
    const legs: [number, number][] = inside ? [[a.z, zm], [zm, b.z]] : [];
    for (const [z1, z2] of legs) {
      const lo = Math.min(z1, z2), hi = Math.max(z1, z2);
      for (const d of layout.decks) if (d.z_m > lo + 1e-9 && d.z_m < hi - 1e-9) out.push({ edge: e.id, deck: d.id });
    }
  }
  return out;
}

export function evaluate(concept: Concept, option: ArchOption, vessel: Vessel = conceptVessel(concept.layout)): Evaluation {
  const key = optionKey(option);
  const g = generate(concept.layout, option, concept.dimensions, key, describe(option));
  const v = g.variant;
  const m06 = crossings({ vessel, nodes: v.nodes, edges: v.edges });
  const decks = deckCrossings(concept.layout, v, g.positions, concept.dimensions.mainHeight_m);
  const lengths = v.edges.map((e) => ({ id: e.id, length: typeof e.attrs?.length_m === 'number' ? e.attrs.length_m : null }));
  const parts = expandParts(
    { systems: [HP_SYSTEM], nodeTypes: CONCEPT_NODE_TYPES, nodes: v.nodes, edges: v.edges },
    { rules: rulesOf(concept), spoolLength_m: concept.dimensions.spoolLength_m },
    [...m06.crossings, ...decks.map((d) => ({ edge: d.edge, boundary: d.deck, type: 'deck' }))],
    lengths,
  );
  const res = resilience(v);
  const sources = v.nodes.filter((n) => SOURCE_TYPES.has(n.type)).map((n) => n.id);
  const dist = shortestFrom(sources, v.edges.map((e) => ({ from: e.from, to: e.to, w: Number(e.attrs?.length_m ?? 0) })));
  const consumerIds = v.nodes.filter((n) => CONSUMER_TYPES.has(n.type)).map((n) => n.id);
  const reach = consumerIds.map((c) => dist.get(c) ?? Infinity);
  const longest = reach.length && reach.every(Number.isFinite) ? Math.max(...reach) : null;
  const round = (x: number) => Math.round(x * 10) / 10;
  return {
    key, option, description: describe(option), variant: v, positions: g.positions, notes: g.notes,
    outputs: {
      hullPen: m06.byType['pressure-hull'] ?? 0,
      bulkheadPen: m06.byType['main-wt-bulkhead'] ?? 0,
      deckPen: decks.length,
      valves: Math.round(parts.totals.valves),
      joints: Math.round(parts.totals.joints),
      items: Math.round(parts.totals.items),
      pipe_m: round(lengths.reduce((s, l) => s + (l.length ?? 0), 0)),
      longest_m: longest === null ? null : round(longest),
      consumers: consumerIds.length,
      worstLost: res.worstLost,
      worstShare: res.worstShare,
      nodes: v.nodes.length,
      connections: v.edges.length,
    },
    parts, crossings: m06.crossings, deckCrossings: decks, resilience: res,
  };
}

export function evaluateAll(concept: Concept): Evaluation[] {
  const vessel = conceptVessel(concept.layout);
  return enumerateOptions(concept.include).map((o) => evaluate(concept, o, vessel));
}

/** Options not beaten on both chosen outputs by any other (lower is better on both unless stated). */
export function nonDominated(evals: Evaluation[], x: keyof Outputs, y: keyof Outputs): Set<string> {
  const val = (e: Evaluation, k: keyof Outputs) => {
    const v = e.outputs[k] ?? Infinity;
    return OUTPUT_LABELS[k].better === 'low' ? v : -v;
  };
  const keep = new Set<string>();
  for (const a of evals) {
    const beaten = evals.some((b) => b !== a && val(b, x) <= val(a, x) && val(b, y) <= val(a, y) && (val(b, x) < val(a, x) || val(b, y) < val(a, y)));
    if (!beaten) keep.add(a.key);
  }
  return keep;
}

/** Puts a generated option into the project as a variant, with the vessel, system and node types it needs. */
export function asProjectParts(concept: Concept, ev: Evaluation): Pick<Project, 'vessel' | 'systems' | 'nodeTypes'> & { variant: Variant } {
  return { vessel: conceptVessel(concept.layout), systems: [HP_SYSTEM], nodeTypes: CONCEPT_NODE_TYPES, variant: ev.variant };
}
