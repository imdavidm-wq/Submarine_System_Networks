// M07 Part expansion. Answers Q6. Editable "pattern → parts" rules applied to nodes, connection ends, runs
// (lengths from M11) and boundary crossings (from M06). Every part line names the rule and item that made it
// [SchulzeBalhorn2025 rule metadata]. THE STARTER RULES ARE INVENTED: replace them with real practice.
import type { DesignInput, VariantPlugin } from '../../core/plugin';

export interface PartRule {
  id: string;
  on: 'node' | 'end' | 'run' | 'crossing';
  /** Match: node category, commodity of the run's system, size band, or crossing boundary type. '*' = any. */
  category?: string;
  commodity?: string;
  sizeBand?: string;
  type?: string;
  /** Match a specific node type (e.g. valve-chest), in addition to category. */
  nodeType?: string;
  /** Match only items or runs at this level (e.g. 7 for 7 bar), when given. */
  level?: number;
  /** Runs only: match only pipes carrying this flag (e.g. rootValve, set by generation rule G8). */
  edgeFlag?: string;
  part: string;
  per: 'item' | 'metre' | 'spool' | 'run';
  qty: number;
  kind: 'item' | 'joint' | 'length' | 'valve';
  note?: string;
}

export const STARTER_RULES: PartRule[] = [
  { id: 'N01', on: 'node', category: 'hull-valve', part: 'Hull valve', per: 'item', qty: 1, kind: 'item' },
  { id: 'N02', on: 'node', category: 'hull-valve', part: 'Hull insert piece', per: 'item', qty: 1, kind: 'item' },
  { id: 'N03', on: 'node', category: 'source', part: 'Resilient mount set', per: 'item', qty: 1, kind: 'item' },
  { id: 'N04', on: 'node', category: 'store', part: 'Cradle and strap set', per: 'item', qty: 1, kind: 'item' },
  { id: 'N05', on: 'node', category: 'regulator', part: 'Reducing valve assembly', per: 'item', qty: 1, kind: 'item' },
  { id: 'N06', on: 'node', category: 'junction', part: 'Fitting body (tee or cross)', per: 'item', qty: 1, kind: 'item' },
  { id: 'N07', on: 'node', category: 'switchboard', part: 'Switchboard section', per: 'item', qty: 1, kind: 'item' },
  { id: 'N08', on: 'node', category: 'user', part: 'Isolating valve at user', per: 'item', qty: 1, kind: 'item' },
  { id: 'N09', on: 'node', category: 'conditioner', part: 'Skid mounting set', per: 'item', qty: 1, kind: 'item' },
  { id: 'E01', on: 'end', category: '*', commodity: 'air', part: 'Pipe end connection (flange or weld)', per: 'item', qty: 1, kind: 'joint' },
  { id: 'E02', on: 'end', category: '*', commodity: 'hydraulic oil', part: 'Hydraulic end fitting', per: 'item', qty: 1, kind: 'joint' },
  { id: 'E03', on: 'end', category: '*', commodity: 'electrical power', part: 'Cable termination', per: 'item', qty: 1, kind: 'joint' },
  { id: 'R01', on: 'run', commodity: 'air', sizeBand: '*', part: 'Pipe spool', per: 'spool', qty: 1, kind: 'item' },
  { id: 'R02', on: 'run', commodity: 'air', sizeBand: '*', part: 'Butt weld', per: 'spool', qty: 2, kind: 'joint' },
  { id: 'R03', on: 'run', commodity: 'air', sizeBand: '*', part: 'Pipe support', per: 'metre', qty: 0.5, kind: 'item' },
  { id: 'R04', on: 'run', commodity: 'hydraulic oil', sizeBand: '*', part: 'Hydraulic pipe spool', per: 'spool', qty: 1, kind: 'item' },
  { id: 'R05', on: 'run', commodity: 'hydraulic oil', sizeBand: '*', part: 'Compression fitting', per: 'spool', qty: 2, kind: 'joint' },
  { id: 'R06', on: 'run', commodity: 'electrical power', sizeBand: '*', part: 'Cable', per: 'metre', qty: 1, kind: 'length' },
  { id: 'R07', on: 'run', commodity: 'electrical power', sizeBand: '*', part: 'Cable gland', per: 'run', qty: 2, kind: 'joint' },
  { id: 'R08', on: 'run', commodity: 'electrical power', sizeBand: '*', part: 'Cable tray support', per: 'metre', qty: 0.5, kind: 'item' },
  { id: 'X01', on: 'crossing', type: 'pressure-hull', part: 'Pressure-rated hull penetration fitting', per: 'item', qty: 1, kind: 'item' },
  { id: 'X02', on: 'crossing', type: 'main-wt-bulkhead', part: 'WT bulkhead gland or penetration piece', per: 'item', qty: 1, kind: 'item' },
  { id: 'X03', on: 'crossing', type: 'minor-bulkhead', part: 'Non-WT transit sleeve', per: 'item', qty: 1, kind: 'item' },
  { id: 'X04', on: 'crossing', type: 'deck', part: 'Deck penetration spigot', per: 'item', qty: 1, kind: 'item' },
  { id: 'X05', on: 'crossing', type: 'weather', part: 'Weathertight transit', per: 'item', qty: 1, kind: 'item' },
];

export interface PartLine { rule: string; part: string; kind: PartRule['kind']; qty: number; item: string }

export interface M07Data {
  lines: PartLine[];
  byPart: { part: string; kind: string; qty: number; rules: string[] }[];
  totals: { items: number; joints: number; length_m: number; valves: number };
  unmatchedNodes: string[];
  unknownLengthRuns: string[];
  ruleCount: number;
}

export interface CrossingIn { edge: string; boundary: string; type: string }
export interface LengthIn { id: string; length: number | null }

const round = (x: number, dp = 2) => Math.round(x * 10 ** dp) / 10 ** dp;
const matches = (want: string | undefined, have: string | undefined) => want === undefined || want === '*' || want === have;

export function expandParts(
  input: DesignInput, settings: Record<string, unknown>, crossings: CrossingIn[], lengths: LengthIn[],
): M07Data {
  const rules = (Array.isArray(settings.rules) ? settings.rules : STARTER_RULES) as PartRule[];
  const spool = Number(settings.spoolLength_m ?? 6);
  const category = new Map((input.nodeTypes ?? []).map((t) => [t.id, t.category as string]));
  const commodity = new Map((input.systems ?? []).map((s) => [s.id, s.commodity]));
  const lengthOf = new Map(lengths.map((l) => [l.id, l.length]));
  const lines: PartLine[] = [];
  const add = (r: PartRule, qty: number, item: string) => { if (qty > 0) lines.push({ rule: r.id, part: r.part, kind: r.kind, qty: round(qty), item }); };

  const unmatchedNodes: string[] = [];
  const ends = new Map<string, number>();
  for (const e of input.edges ?? []) { ends.set(e.from, (ends.get(e.from) ?? 0) + 1); ends.set(e.to, (ends.get(e.to) ?? 0) + 1); }
  for (const n of input.nodes ?? []) {
    const cat = category.get(n.type);
    const atLevel = (r: PartRule, lv: unknown) => r.level === undefined || r.level === null || Number(lv) === r.level;
    const nodeRules = rules.filter((r) => r.on === 'node' && matches(r.category, cat) && matches(r.nodeType, n.type) && atLevel(r, n.attrs?.level));
    if (!nodeRules.length) unmatchedNodes.push(n.id);
    nodeRules.forEach((r) => add(r, r.qty, n.id));
  }
  const unknownLengthRuns: string[] = [];
  for (const e of input.edges ?? []) {
    const com = commodity.get(e.system);
    const band = typeof e.attrs?.sizeBand === 'string' ? e.attrs.sizeBand : undefined;
    for (const r of rules.filter((x) => x.on === 'end' && matches(x.commodity, com))) {
      for (const end of [e.from, e.to]) {
        const type = (input.nodes ?? []).find((n) => n.id === end)?.type ?? '';
        if (matches(r.category, category.get(type)) && matches(r.nodeType, type)) add(r, r.qty, `${e.id}@${end}`);
      }
    }
    const runRules = rules.filter((r) => r.on === 'run' && matches(r.commodity, com) && matches(r.sizeBand, band)
      && (r.level === undefined || r.level === null || Number(e.attrs?.level) === r.level)
      && (!r.edgeFlag || Boolean(e.attrs?.[r.edgeFlag])));
    if (!runRules.length) continue;
    const len = lengthOf.get(e.id) ?? null;
    if (len === null) unknownLengthRuns.push(e.id);
    const spools = len === null ? 1 : Math.max(1, Math.ceil(len / spool));
    for (const r of runRules) {
      const qty = r.per === 'metre' ? (len ?? 0) * r.qty : r.per === 'spool' ? spools * r.qty : r.qty;
      add(r, qty, e.id);
    }
  }
  for (const c of crossings) {
    for (const r of rules.filter((x) => x.on === 'crossing' && matches(x.type, c.type))) add(r, r.qty, `${c.edge}@${c.boundary}`);
  }

  const byPartMap = new Map<string, { part: string; kind: string; qty: number; rules: Set<string> }>();
  for (const l of lines) {
    const b = byPartMap.get(l.part) ?? { part: l.part, kind: l.kind, qty: 0, rules: new Set<string>() };
    b.qty = round(b.qty + l.qty); b.rules.add(l.rule);
    byPartMap.set(l.part, b);
  }
  const sum = (k: string) => round(lines.filter((l) => l.kind === k).reduce((x, l) => x + l.qty, 0));
  return {
    lines,
    byPart: [...byPartMap.values()].map((b) => ({ ...b, rules: [...b.rules] })).sort((a, b) => b.qty - a.qty),
    totals: { items: sum('item'), joints: sum('joint'), length_m: sum('length'), valves: sum('valve') },
    unmatchedNodes, unknownLengthRuns, ruleCount: rules.length,
  };
}

export const M07: VariantPlugin<M07Data> = {
  contractVersion: 1,
  id: 'M07',
  name: 'Part expansion',
  version: '0.1.0',
  kind: 'analysis',
  answers: 'Q6',
  reads: ['systems', 'nodeTypes', 'nodes', 'edges'],
  dependsOn: [{ plugin: 'M06', minTrust: null }, { plugin: 'M11', minTrust: null }],
  settings: [
    { key: 'rules', label: 'Part rules', type: 'json', default: STARTER_RULES, note: 'INVENTED starter set: replace with your own rules' },
    { key: 'spoolLength_m', label: 'Maximum spool length (m)', type: 'number', default: 6, note: 'INVENTED' },
  ],
  references: ['SchulzeBalhorn2025', 'Ingalls1987', 'Zhu2017'],
  compute: (input, settings, deps) => {
    const m06 = deps.M06 as { crossings?: CrossingIn[] } | undefined;
    const m11 = deps.M11 as { edges?: LengthIn[] } | undefined;
    return expandParts(input, settings, m06?.crossings ?? [], m11?.edges ?? []);
  },
};
