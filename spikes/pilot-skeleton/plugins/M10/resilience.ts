// Failure scenarios (indicative). Each scenario removes pipe pieces and/or items and reports the consumers left
// with no path to any source or storage. Consumers destroyed by the scenario itself are reported separately and
// never counted as "lost". Scenarios: single break (one pipe or fitting, no isolation), leak (a whole isolation
// section, G8), compartment loss, side damage, equipment loss, other-system loss, all sources lost.
// Also path redundancy: independent routes from each consumer's attachment point to supply.
import type { ScenarioKind } from '../../model/concept';
import type { Variant } from '../../model/types';
import { bfs, simpleGraph } from '../../core/graph';
import { SHARED_TYPES } from './generate';
import { pieceGraph, type PieceGraph } from './isolation';

export interface Impact { element: string; label: string; lost: string[] }

/** One instance of a scenario: what failed, what it destroyed, which consumers lost supply. */
export interface Instance {
  kind: ScenarioKind | 'single';
  key: string;
  label: string;
  lost: string[];
  destroyed: string[];
  failedEdges: string[];
  failedNodes: string[];
  zone?: { compartment: string; side?: 'P' | 'S' };
  bounds?: string[];
}

export interface ScenarioSummary { kind: ScenarioKind; worst: Instance | null; mean: number; count: number }

export interface Resilience {
  consumers: number;
  /** Single break (one pipe or fitting, no isolation): kept from pilot 4. */
  worstLost: number;
  worstShare: number;
  worstElement: string | null;
  impacts: Impact[];
  sharedVictims: Record<string, string>;
  allSourcesLost: string[];
  /** Every scenario instance, by kind. */
  instances: Record<ScenarioKind, Instance[]>;
  summary: Record<ScenarioKind, ScenarioSummary>;
  /** For design rules: consumer → first instance (label) that cuts it off, per scenario kind. */
  victims: Record<ScenarioKind, Record<string, string>>;
  sections: number;
  /** Consumer → independent routes (capped at 2) from its attachment point. */
  routes: Record<string, number>;
  pieces: PieceGraph;
}

export interface ScenarioContext {
  /** Compartment ids in the profile (the zones that can be lost). */
  compartments: string[];
  /** item → other systems it needs. */
  interfaces: Record<string, string[]>;
}

const attrOf = (v: Variant, id: string, k: string) => v.nodes.find((n) => n.id === id)?.attrs?.[k];

/** Consumers that cannot reach supply when the given nodes and pieces are gone (on the piece graph). */
function lostOnPieces(v: Variant, pg: PieceGraph, removedPieces: ReadonlySet<string>, removedNodes: ReadonlySet<string>): { lost: string[]; destroyed: string[] } {
  const consumers = v.nodes.filter((n) => n.attrs?.category === 'consumer').map((n) => n.id);
  const supplies = v.nodes.filter((n) => (n.attrs?.category === 'source' || n.attrs?.category === 'storage') && !removedNodes.has(n.id)).map((n) => n.id);
  const links = pg.pieces.filter((p) => !removedPieces.has(p.id) && !removedNodes.has(p.a) && !removedNodes.has(p.b)).map((p) => ({ from: p.a, to: p.b }));
  const g = simpleGraph(v.nodes.map((n) => n.id).filter((id) => !removedNodes.has(id)), links);
  const reached = new Set<string>();
  for (const s of supplies) if (!reached.has(s)) for (const k of bfs(g, s).keys()) reached.add(k);
  return { lost: consumers.filter((c) => !removedNodes.has(c) && !reached.has(c)), destroyed: consumers.filter((c) => removedNodes.has(c)) };
}

export function lostConsumers(v: Variant, failedEdges: ReadonlySet<string>, failedNodes: ReadonlySet<string>): string[] {
  const consumers = v.nodes.filter((n) => n.attrs?.category === 'consumer').map((n) => n.id);
  const supplies = v.nodes.filter((n) => (n.attrs?.category === 'source' || n.attrs?.category === 'storage') && !failedNodes.has(n.id)).map((n) => n.id);
  const g = simpleGraph(v.nodes.map((n) => n.id).filter((id) => !failedNodes.has(id)),
    v.edges.filter((e) => !failedEdges.has(e.id) && !failedNodes.has(e.from) && !failedNodes.has(e.to)));
  const reached = new Set<string>();
  for (const s of supplies) if (!reached.has(s)) for (const k of bfs(g, s).keys()) reached.add(k);
  return consumers.filter((c) => !reached.has(c) && !failedNodes.has(c));
}

/**
 * Independent routes from a consumer to supply, capped at 2: vertex-disjoint paths (unit-capacity max flow with
 * node splitting) from its attachment point, the first junction after its own branch, to any source or storage.
 */
/** Walk a consumer's own branch (through pass-through items such as a hull valve) to its attachment point. */
export function attachment(v: Variant, consumer: string): { att: string | null; prev: string; path: string[] } {
  const adj = new Map<string, string[]>();
  for (const n of v.nodes) adj.set(n.id, []);
  for (const e of v.edges) { adj.get(e.from)!.push(e.to); adj.get(e.to)!.push(e.from); }
  const isSupply = (id: string) => attrOf(v, id, 'category') === 'source' || attrOf(v, id, 'category') === 'storage';
  let prev: string = consumer;
  const first = adj.get(consumer)?.[0];
  if (first === undefined) return { att: null, prev, path: [consumer] };
  let cur: string = first;
  const path = [consumer, cur];
  // Only pass-through items (hull valves, a dedicated reducing station) belong to the branch; the first tee or
  // shared fitting is the attachment.
  const passThrough = (id: string) => ['hull-valve', 'conversion'].includes(v.nodes.find((n) => n.id === id)?.type ?? '');
  while (!isSupply(cur) && adj.get(cur)!.length === 2 && passThrough(cur)) {
    const nxt: string = adj.get(cur)!.find((x) => x !== prev)!;
    prev = cur; cur = nxt;
    path.push(cur);
  }
  return { att: cur, prev, path };
}

export function independentRoutes(v: Variant, consumer: string): number {
  const isSupply = (id: string) => attrOf(v, id, 'category') === 'source' || attrOf(v, id, 'category') === 'storage';
  const a = attachment(v, consumer);
  if (a.att === null) return 0;
  if (isSupply(a.att)) return 1;
  const att = a.att;
  const prev = a.prev;
  // Residual graph: node v → v_in, v_out (capacity 1, except the attachment); edges both ways; supply → T.
  const cap = new Map<string, number>();
  const nbrs = new Map<string, Set<string>>();
  const link = (a: string, b: string, c: number) => {
    cap.set(`${a}>${b}`, (cap.get(`${a}>${b}`) ?? 0) + c);
    if (!cap.has(`${b}>${a}`)) cap.set(`${b}>${a}`, 0);
    (nbrs.get(a) ?? nbrs.set(a, new Set()).get(a)!).add(b);
    (nbrs.get(b) ?? nbrs.set(b, new Set()).get(b)!).add(a);
  };
  for (const n of v.nodes) {
    if (n.id === consumer || n.id === prev) continue;
    link(`${n.id}:in`, `${n.id}:out`, n.id === att ? 2 : 1);
    if (isSupply(n.id)) link(`${n.id}:out`, 'T', 1);
  }
  for (const e of v.edges) {
    if ([e.from, e.to].some((x) => x === consumer || x === prev)) continue;
    link(`${e.from}:out`, `${e.to}:in`, 1);
    link(`${e.to}:out`, `${e.from}:in`, 1);
  }
  let flow = 0;
  const S = `${att}:in`;
  while (flow < 2) {
    const parent = new Map<string, string>([[S, '']]);
    const queue = [S];
    while (queue.length && !parent.has('T')) {
      const x = queue.shift()!;
      for (const y of nbrs.get(x) ?? []) if (!parent.has(y) && (cap.get(`${x}>${y}`) ?? 0) > 0) { parent.set(y, x); queue.push(y); }
    }
    if (!parent.has('T')) break;
    for (let y = 'T'; y !== S; y = parent.get(y)!) {
      const x = parent.get(y)!;
      cap.set(`${x}>${y}`, cap.get(`${x}>${y}`)! - 1);
      cap.set(`${y}>${x}`, (cap.get(`${y}>${x}`) ?? 0) + 1);
    }
    flow++;
  }
  return flow;
}

export function resilience(v: Variant, ctx: ScenarioContext = { compartments: [], interfaces: {} }): Resilience {
  const consumers = v.nodes.filter((n) => n.attrs?.category === 'consumer').map((n) => n.id);
  const pg = pieceGraph(v);

  // Single break (pilot 4): one pipe or one generated fitting, no isolation.
  const base = new Set(lostConsumers(v, new Set(), new Set()));
  const impacts: Impact[] = [];
  for (const e of v.edges) impacts.push({ element: e.id, label: `pipe ${e.id} (${e.from}–${e.to})`, lost: lostConsumers(v, new Set([e.id]), new Set()).filter((c) => !base.has(c)) });
  for (const n of v.nodes.filter((x) => SHARED_TYPES.has(x.type))) impacts.push({ element: n.id, label: `${n.label} (${n.id})`, lost: lostConsumers(v, new Set(), new Set([n.id])).filter((c) => !base.has(c)) });
  impacts.sort((a, b) => b.lost.length - a.lost.length || a.element.localeCompare(b.element, 'en', { numeric: true }));
  const sharedVictims: Record<string, string> = {};
  for (const im of impacts) if (im.lost.length > 1) for (const c of im.lost) sharedVictims[c] ??= im.label;

  const run = (kind: Instance['kind'], key: string, text: string, pieces: Set<string>, nodes: Set<string>, extra: Partial<Instance> = {}): Instance => {
    const r = lostOnPieces(v, pg, pieces, nodes);
    const edgesHit = [...new Set(pg.pieces.filter((p) => pieces.has(p.id)).map((p) => p.edge))];
    return { kind, key, label: text, lost: r.lost.filter((c) => !base.has(c)), destroyed: r.destroyed, failedEdges: edgesHit, failedNodes: [...nodes], ...extra };
  };

  const instances: Record<ScenarioKind, Instance[]> = { leak: [], compartment: [], side: [], equipment: [], 'other-system': [], 'all-sources': [] };
  // Leak: each isolation section shut in.
  const attachOf = new Map(consumers.map((c) => [c, attachment(v, c)]));
  // The pipes of a consumer's own branch (from the consumer to its attachment point).
  const ownEdges = new Map(consumers.map((c) => {
    const path = attachOf.get(c)!.path;
    const ids = v.edges.filter((e) => path.some((x, i) => i > 0 && ((e.from === x && e.to === path[i - 1]) || (e.to === x && e.from === path[i - 1])))).map((e) => e.id);
    return [c, new Set(ids)];
  }));
  for (const s of pg.leakSections) {
    const ids = pg.sections.get(s)!;
    const inSection = new Set(ids.flatMap((id) => { const p = pg.pieces.find((x) => x.id === id)!; return p.stub ? [] : [p.a, p.b]; }));
    const edges = [...new Set(ids.map((id) => pg.pieces.find((p) => p.id === id)!.edge))];
    const inst = run('leak', `S${s}`, `leak in section ${s} (${edges.join(', ')})`, new Set(ids), new Set(), { bounds: pg.bounds.get(s) ?? [] });
    // A consumer whose own branch leaves the shut-in section is isolated with it whatever the topology;
    // only consumers beyond the section count as lost.
    const withIt = inst.lost.filter((c) => inSection.has(attachOf.get(c)!.att ?? '') || edges.some((id) => ownEdges.get(c)!.has(id)));
    instances.leak.push({ ...inst, lost: inst.lost.filter((c) => !withIt.includes(c)), destroyed: withIt });
  }
  // Compartment loss: everything in it, and every pipe ending in or passing through it.
  for (const c of ctx.compartments) {
    const nodes = new Set(v.nodes.filter((n) => n.zone === c).map((n) => n.id));
    const edges = new Set(v.edges.filter((e) => nodes.has(e.from) || nodes.has(e.to) || (e.via ?? []).includes(c)).map((e) => e.id));
    const pieces = new Set(pg.pieces.filter((p) => edges.has(p.edge)).map((p) => p.id));
    instances.compartment.push(run('compartment', `C-${c}`, `compartment ${c} lost (flood or fire)`, pieces, nodes, { zone: { compartment: c } }));
  }
  // Side damage: in one compartment, everything from one side to just past the centreline.
  const yOf = (id: string) => Number(attrOf(v, id, 'y_m') ?? 0);
  for (const c of ctx.compartments) {
    for (const side of ['P', 'S'] as const) {
      // Damage extent: from that side's shell to just past the centreline (INVENTED), so only runs placed on the
      // other side escape; a centreline main is inside either side's damage.
      const on = (id: string) => (side === 'P' ? yOf(id) < 0.5 : yOf(id) > -0.5);
      const nodes = new Set(v.nodes.filter((n) => n.zone === c && on(n.id)).map((n) => n.id));
      const edges = new Set(v.edges.filter((e) => nodes.has(e.from) || nodes.has(e.to) || ((e.via ?? []).includes(c) && on(e.from) && on(e.to))).map((e) => e.id));
      if (!nodes.size && !edges.size) continue;
      const pieces = new Set(pg.pieces.filter((p) => edges.has(p.edge)).map((p) => p.id));
      instances.side.push(run('side', `D-${c}-${side}`, `${side === 'P' ? 'port' : 'stbd'} side of ${c} damaged`, pieces, nodes, { zone: { compartment: c, side } }));
    }
  }
  // Equipment loss: each source or storage item alone.
  for (const n of v.nodes.filter((x) => x.attrs?.category === 'source' || x.attrs?.category === 'storage')) {
    instances.equipment.push(run('equipment', `Q-${n.id}`, `${n.label} out of action`, new Set(), new Set([n.id])));
  }
  // Other-system loss: every item that needs that system.
  const systems = [...new Set(Object.values(ctx.interfaces).flat())].sort();
  for (const s of systems) {
    const nodes = new Set(Object.entries(ctx.interfaces).filter(([, list]) => list.includes(s)).map(([id]) => id));
    instances['other-system'].push(run('other-system', `X-${s}`, `${s} lost`, new Set(), nodes));
  }
  // All sources lost.
  const sources = new Set(v.nodes.filter((n) => n.attrs?.category === 'source').map((n) => n.id));
  instances['all-sources'].push(run('all-sources', 'ALL', 'all sources lost (storage only)', new Set(), sources));

  const summary = Object.fromEntries((Object.keys(instances) as ScenarioKind[]).map((k) => {
    const list = instances[k];
    const worst = [...list].sort((a, b) => b.lost.length - a.lost.length)[0] ?? null;
    const mean = list.length ? Math.round((10 * list.reduce((s, i) => s + i.lost.length, 0)) / list.length) / 10 : 0;
    return [k, { kind: k, worst: worst && worst.lost.length ? worst : null, mean, count: list.length }];
  })) as Record<ScenarioKind, ScenarioSummary>;
  const victims = Object.fromEntries((Object.keys(instances) as ScenarioKind[]).map((k) => {
    const m: Record<string, string> = {};
    for (const i of instances[k]) for (const c of i.lost) m[c] ??= i.label;
    return [k, m];
  })) as Record<ScenarioKind, Record<string, string>>;

  const routes = Object.fromEntries(consumers.map((c) => [c, independentRoutes(v, c)]));
  const worst = impacts[0];
  return {
    consumers: consumers.length,
    worstLost: worst?.lost.length ?? 0,
    worstShare: consumers.length && worst ? Math.round((1000 * worst.lost.length) / consumers.length) / 10 : 0,
    worstElement: worst && worst.lost.length ? worst.label : null,
    impacts, sharedVictims,
    allSourcesLost: instances['all-sources'][0]!.lost,
    instances, summary, victims, sections: pg.leakSections.length, routes, pieces: pg,
  };
}

