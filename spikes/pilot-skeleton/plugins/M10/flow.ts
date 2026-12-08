// Flow routing (indicative): each consumer's demand is carried along its shortest route (by pipe length) from the
// nearest source or storage. Gives flow per pipe, Σ flow × length (a pressure-drop and pipe-size proxy) and the
// peak flow. Not a hydraulic calculation: no pressures, no simultaneity, no parallel sharing.
import type { Variant } from '../../model/types';

export interface FlowResult { edgeFlow: Map<string, number>; flowLength: number; peakFlow: number; unreached: string[] }

export function routeFlow(v: Variant): FlowResult {
  const supplies = v.nodes.filter((n) => n.attrs?.category === 'source' || n.attrs?.category === 'storage').map((n) => n.id);
  const adj = new Map<string, { to: string; edge: string; w: number }[]>();
  const add = (a: string, b: string, edge: string, w: number) => adj.set(a, [...(adj.get(a) ?? []), { to: b, edge, w }]);
  for (const e of v.edges) { const w = Number(e.attrs?.length_m ?? 0); add(e.from, e.to, e.id, w); add(e.to, e.from, e.id, w); }
  const dist = new Map<string, number>(supplies.map((s) => [s, 0]));
  const prev = new Map<string, { node: string; edge: string }>();
  const done = new Set<string>();
  for (;;) {
    let u: string | null = null;
    for (const [k, d] of dist) if (!done.has(k) && (u === null || d < dist.get(u)! || (d === dist.get(u)! && k < u))) u = k;
    if (u === null) break;
    done.add(u);
    for (const { to, edge, w } of adj.get(u) ?? []) {
      const nd = dist.get(u)! + w;
      if (nd < (dist.get(to) ?? Infinity) - 1e-9) { dist.set(to, nd); prev.set(to, { node: u, edge }); }
    }
  }
  const edgeFlow = new Map<string, number>(v.edges.map((e) => [e.id, 0]));
  const unreached: string[] = [];
  for (const n of v.nodes.filter((x) => x.attrs?.category === 'consumer')) {
    const demand = Number(n.attrs?.demand ?? 0);
    if (!dist.has(n.id)) { unreached.push(n.id); continue; }
    let cur = n.id;
    while (prev.has(cur)) {
      const p = prev.get(cur)!;
      edgeFlow.set(p.edge, (edgeFlow.get(p.edge) ?? 0) + demand);
      cur = p.node;
    }
  }
  const len = new Map(v.edges.map((e) => [e.id, Number(e.attrs?.length_m ?? 0)]));
  let flowLength = 0;
  for (const [id, f] of edgeFlow) flowLength += f * (len.get(id) ?? 0);
  return { edgeFlow, flowLength: Math.round(flowLength * 10) / 10, peakFlow: Math.round(Math.max(0, ...edgeFlow.values()) * 100) / 100, unreached };
}
