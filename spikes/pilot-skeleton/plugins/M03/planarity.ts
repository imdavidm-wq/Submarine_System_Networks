// Planarity test: the left-right (LR) planarity criterion of de Fraysseix and Rosenstiehl, in the form given
// by Brandes, "The Left-Right Planarity Test" (2009). Test only, no embedding. Rigterink (2014) used
// Boyer–Myrvold; both decide the same property. Hand-written (no JavaScript library found), verified in
// tests on graphs whose planarity is known (K5, K3,3, Petersen non-planar; grids, wheels, trees planar).
import type { SimpleGraph } from '../../core/graph';
import { components, induced, linkCount } from '../../core/graph';

type E = string; // oriented edge "v→w"
const key = (v: string, w: string): E => `${v}\u0000${w}`;
const head = (e: E) => e.split('\u0000')[1]!;

interface Interval { low: E | null; high: E | null }
interface Pair { L: Interval; R: Interval }
const emptyI = (i: Interval) => i.low === null && i.high === null;
const copyI = (i: Interval): Interval => ({ low: i.low, high: i.high });

export function isPlanar(g: SimpleGraph): boolean {
  // Each connected component separately; a graph is planar iff every component is.
  for (const comp of components(g)) {
    if (comp.length < 5) continue;
    const sub = induced(g, comp);
    const n = comp.length;
    const m = linkCount(sub);
    if (m > 3 * n - 6) return false;
    if (!lrTest(sub, comp[0]!)) return false;
  }
  return true;
}

function lrTest(g: SimpleGraph, root: string): boolean {
  const height = new Map<string, number>();
  const parentEdge = new Map<string, E | null>();
  const lowpt = new Map<E, number>();
  const lowpt2 = new Map<E, number>();
  const nesting = new Map<E, number>();
  const oriented = new Set<string>(); // unordered pair markers
  const out = new Map<string, string[]>(); // oriented adjacency
  for (const v of g.nodes) out.set(v, []);

  // Phase 1: DFS orientation, lowpoints and nesting depths.
  const orient = (v: string) => {
    const e = parentEdge.get(v) ?? null;
    for (const w of g.adj.get(v)!) {
      const pair = v < w ? `${v}|${w}` : `${w}|${v}`;
      if (oriented.has(pair)) continue;
      oriented.add(pair);
      out.get(v)!.push(w);
      const vw = key(v, w);
      lowpt.set(vw, height.get(v)!);
      lowpt2.set(vw, height.get(v)!);
      if (!height.has(w)) { // tree edge
        parentEdge.set(w, vw);
        height.set(w, height.get(v)! + 1);
        orient(w);
      } else { // back edge
        lowpt.set(vw, height.get(w)!);
      }
      let nd = 2 * lowpt.get(vw)!;
      if (lowpt2.get(vw)! < height.get(v)!) nd += 1; // chordal
      nesting.set(vw, nd);
      if (e !== null) {
        if (lowpt.get(vw)! < lowpt.get(e)!) {
          lowpt2.set(e, Math.min(lowpt.get(e)!, lowpt2.get(vw)!));
          lowpt.set(e, lowpt.get(vw)!);
        } else if (lowpt.get(vw)! > lowpt.get(e)!) {
          lowpt2.set(e, Math.min(lowpt2.get(e)!, lowpt.get(vw)!));
        } else {
          lowpt2.set(e, Math.min(lowpt2.get(e)!, lowpt2.get(vw)!));
        }
      }
    }
  };
  height.set(root, 0);
  parentEdge.set(root, null);
  orient(root);

  const ordered = new Map<string, string[]>();
  for (const [v, ws] of out) ordered.set(v, [...ws].sort((a, b) => nesting.get(key(v, a))! - nesting.get(key(v, b))!));

  // Phase 2: testing with a stack of conflict pairs.
  const S: Pair[] = [];
  const stackBottom = new Map<E, Pair | null>();
  const lowptEdge = new Map<E, E>();
  const ref = new Map<E, E | null>();
  const top = (): Pair | null => S[S.length - 1] ?? null;
  const conflicting = (i: Interval, b: E) => !emptyI(i) && lowpt.get(i.high!)! > lowpt.get(b)!;
  const lowest = (p: Pair) => {
    if (emptyI(p.L)) return lowpt.get(p.R.low!)!;
    if (emptyI(p.R)) return lowpt.get(p.L.low!)!;
    return Math.min(lowpt.get(p.L.low!)!, lowpt.get(p.R.low!)!);
  };
  const swap = (p: Pair) => { const t = p.L; p.L = p.R; p.R = t; };

  const addConstraints = (ei: E, e: E): boolean => {
    const P: Pair = { L: { low: null, high: null }, R: { low: null, high: null } };
    // Merge return edges of ei into P.R.
    do {
      const Q = S.pop()!;
      if (!emptyI(Q.L)) swap(Q);
      if (!emptyI(Q.L)) return false;
      if (lowpt.get(Q.R.low!)! > lowpt.get(e)!) {
        if (emptyI(P.R)) P.R = copyI(Q.R);
        else ref.set(P.R.low!, Q.R.high);
        P.R.low = Q.R.low;
      } else {
        ref.set(Q.R.low!, lowptEdge.get(e)!);
      }
    } while (top() !== stackBottom.get(ei));
    // Merge conflicting return edges of earlier siblings into P.L.
    while (S.length && (conflicting(top()!.L, ei) || conflicting(top()!.R, ei))) {
      const Q = S.pop()!;
      if (conflicting(Q.R, ei)) swap(Q);
      if (conflicting(Q.R, ei)) return false;
      if (P.R.low !== null) ref.set(P.R.low, Q.R.high);
      if (Q.R.low !== null) P.R.low = Q.R.low;
      if (emptyI(P.L)) P.L = copyI(Q.L);
      else ref.set(P.L.low!, Q.L.high);
      P.L.low = Q.L.low;
    }
    if (!(emptyI(P.L) && emptyI(P.R))) S.push(P);
    return true;
  };

  const removeBackEdges = (e: E) => {
    const u = e.split('\u0000')[0]!;
    while (S.length && lowest(top()!) === height.get(u)!) S.pop();
    if (S.length) {
      const P = S.pop()!;
      while (P.L.high !== null && head(P.L.high) === u) P.L.high = ref.get(P.L.high) ?? null;
      if (P.L.high === null && P.L.low !== null) { ref.set(P.L.low, P.R.low); P.L.low = null; }
      while (P.R.high !== null && head(P.R.high) === u) P.R.high = ref.get(P.R.high) ?? null;
      if (P.R.high === null && P.R.low !== null) { ref.set(P.R.low, P.L.low); P.R.low = null; }
      S.push(P);
    }
    if (lowpt.get(e)! < height.get(u)! && S.length) {
      const hl = top()!.L.high;
      const hr = top()!.R.high;
      ref.set(e, hl !== null && (hr === null || lowpt.get(hl)! > lowpt.get(hr)!) ? hl : hr);
    }
  };

  const test = (v: string): boolean => {
    const e = parentEdge.get(v) ?? null;
    const adj = ordered.get(v)!;
    for (const w of adj) {
      const ei = key(v, w);
      stackBottom.set(ei, top());
      if (ei === parentEdge.get(w)) { // tree edge
        if (!test(w)) return false;
      } else { // back edge
        lowptEdge.set(ei, ei);
        S.push({ L: { low: null, high: null }, R: { low: ei, high: ei } });
      }
      if (lowpt.get(ei)! < height.get(v)!) { // ei has a return edge
        if (w === adj[0]) lowptEdge.set(e!, lowptEdge.get(ei)!);
        else if (!addConstraints(ei, e!)) return false;
      }
    }
    if (e !== null) removeBackEdges(e);
    return true;
  };
  return test(root);
}
