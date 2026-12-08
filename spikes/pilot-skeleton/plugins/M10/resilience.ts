// Single-failure resilience (indicative): for every pipe segment and every shared fitting (tee, valve chest,
// manifold, hull valve), remove it alone and count the consumers left with no path to any source.
// A consumer's own branch failing always loses that consumer, so the best possible worst case is 1.
import type { Variant } from '../../model/types';
import { bfs, simpleGraph } from '../../core/graph';
import { CONSUMER_TYPES, SHARED_TYPES, SOURCE_TYPES } from './generate';

export interface Resilience {
  consumers: number;
  worstLost: number;
  worstShare: number;
  worstElement: string | null;
  /** Number of single failures that cut off more than one consumer. */
  sharedFailures: number;
}

export function resilience(v: Variant): Resilience {
  const consumers = v.nodes.filter((n) => CONSUMER_TYPES.has(n.type)).map((n) => n.id);
  const sources = v.nodes.filter((n) => SOURCE_TYPES.has(n.type)).map((n) => n.id);
  const lostWithout = (skipEdge: string | null, skipNode: string | null) => {
    const ids = v.nodes.map((n) => n.id).filter((id) => id !== skipNode);
    const g = simpleGraph(ids, v.edges.filter((e) => e.id !== skipEdge && e.from !== skipNode && e.to !== skipNode));
    const reached = new Set<string>();
    for (const s of sources) if (s !== skipNode && !reached.has(s)) for (const k of bfs(g, s).keys()) reached.add(k);
    return consumers.filter((c) => !reached.has(c)).length;
  };
  const base = lostWithout(null, null);
  let worst = 0;
  let worstElement: string | null = null;
  let shared = 0;
  const consider = (lost: number, name: string) => {
    const extra = lost - base;
    if (extra > 1) shared++;
    if (extra > worst) { worst = extra; worstElement = name; }
  };
  for (const e of v.edges) consider(lostWithout(e.id, null), `pipe ${e.id} (${e.from}–${e.to})`);
  for (const n of v.nodes.filter((x) => SHARED_TYPES.has(x.type))) consider(lostWithout(null, n.id), `${n.type} ${n.id}`);
  return {
    consumers: consumers.length,
    worstLost: worst,
    worstShare: consumers.length ? Math.round((1000 * worst) / consumers.length) / 10 : 0,
    worstElement,
    sharedFailures: shared,
  };
}
