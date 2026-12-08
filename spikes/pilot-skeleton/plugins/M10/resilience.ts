// Failure analysis (indicative): remove one pipe or one shared fitting (tee, valve chest, manifold, conversion,
// hull valve) and see which consumers can no longer reach any source or storage. Also the "all sources lost"
// scenario: every source removed, storage only.
import type { Variant } from '../../model/types';
import { bfs, simpleGraph } from '../../core/graph';
import { SHARED_TYPES } from './generate';

export interface Impact { element: string; label: string; lost: string[] }

export interface Resilience {
  consumers: number;
  worstLost: number;
  worstShare: number;
  worstElement: string | null;
  /** Every single failure, most damaging first. */
  impacts: Impact[];
  /** Consumers lost by a failure that also cuts off another consumer, with the first such failure. */
  sharedVictims: Record<string, string>;
  /** Consumers left without supply when all sources are lost. */
  allSourcesLost: string[];
}

const categoryOf = (v: Variant, id: string) => String(v.nodes.find((n) => n.id === id)?.attrs?.category ?? '');

export function lostConsumers(v: Variant, failedEdges: ReadonlySet<string>, failedNodes: ReadonlySet<string>): string[] {
  const consumers = v.nodes.filter((n) => n.attrs?.category === 'consumer').map((n) => n.id);
  const supplies = v.nodes.filter((n) => (n.attrs?.category === 'source' || n.attrs?.category === 'storage') && !failedNodes.has(n.id)).map((n) => n.id);
  const g = simpleGraph(v.nodes.map((n) => n.id).filter((id) => !failedNodes.has(id)),
    v.edges.filter((e) => !failedEdges.has(e.id) && !failedNodes.has(e.from) && !failedNodes.has(e.to)));
  const reached = new Set<string>();
  for (const s of supplies) if (!reached.has(s)) for (const k of bfs(g, s).keys()) reached.add(k);
  return consumers.filter((c) => !reached.has(c) && !failedNodes.has(c));
}

export function resilience(v: Variant): Resilience {
  const consumers = v.nodes.filter((n) => n.attrs?.category === 'consumer').map((n) => n.id);
  const base = new Set(lostConsumers(v, new Set(), new Set()));
  const impacts: Impact[] = [];
  for (const e of v.edges) {
    impacts.push({ element: e.id, label: `pipe ${e.id} (${e.from}–${e.to})`, lost: lostConsumers(v, new Set([e.id]), new Set()).filter((c) => !base.has(c)) });
  }
  for (const n of v.nodes.filter((x) => SHARED_TYPES.has(x.type))) {
    impacts.push({ element: n.id, label: `${n.label} (${n.id})`, lost: lostConsumers(v, new Set(), new Set([n.id])).filter((c) => !base.has(c)) });
  }
  impacts.sort((a, b) => b.lost.length - a.lost.length || a.element.localeCompare(b.element, 'en', { numeric: true }));
  const sharedVictims: Record<string, string> = {};
  for (const im of impacts) if (im.lost.length > 1) for (const c of im.lost) sharedVictims[c] ??= im.label;
  const sources = new Set(v.nodes.filter((n) => categoryOf(v, n.id) === 'source').map((n) => n.id));
  const worst = impacts[0];
  return {
    consumers: consumers.length,
    worstLost: worst?.lost.length ?? 0,
    worstShare: consumers.length && worst ? Math.round((1000 * worst.lost.length) / consumers.length) / 10 : 0,
    worstElement: worst && worst.lost.length ? worst.label : null,
    impacts,
    sharedVictims,
    allSourcesLost: lostConsumers(v, new Set(), sources),
  };
}
