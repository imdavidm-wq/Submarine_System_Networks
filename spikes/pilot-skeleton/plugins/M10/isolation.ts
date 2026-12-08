// Isolation sections (generation rule G8). Each pipe is split at its valve points into pieces; a section is a
// set of pieces joined through valveless junctions (tees). A leak shuts in its whole section, up to the valves.
// The piece graph is also the network used by every failure scenario.
import type { Variant } from '../../model/types';

/** A stub is the zero-length piece between an item and its own valve: part of the item, not a section. */
export interface Piece { id: string; edge: string; a: string; b: string; stub: boolean }

export interface PieceGraph {
  pieces: Piece[];
  /** piece id → section number (1-based). */
  sectionOf: Map<string, number>;
  /** section number → piece ids. */
  sections: Map<number, string[]>;
  /** section number → valve points bounding it, described in words. */
  bounds: Map<number, string[]>;
  /** Sections that are real pipework (not only stubs): the ones a leak can shut in. */
  leakSections: number[];
}

interface Valves { fromEnd?: boolean; toEnd?: boolean; bulkheads?: number }

/** Valve point vertices are named "<edge>#f", "<edge>#t" and "<edge>#b<n>"; other vertices are node ids. */
export const isValvePoint = (v: string) => v.includes('#');

export function pieceGraph(v: Variant): PieceGraph {
  const pieces: Piece[] = [];
  const describe = new Map<string, string>();
  const label = (id: string) => v.nodes.find((n) => n.id === id)?.label ?? id;
  for (const e of v.edges) {
    const val = (e.attrs?.valves ?? {}) as Valves;
    const pts = [e.from];
    if (val.fromEnd) { pts.push(`${e.id}#f`); describe.set(`${e.id}#f`, `valve at ${label(e.from)} on ${e.id}`); }
    const zones = [v.nodes.find((n) => n.id === e.from)?.zone, ...(e.via ?? []), v.nodes.find((n) => n.id === e.to)?.zone];
    for (let i = 1; i <= (val.bulkheads ?? 0); i++) {
      pts.push(`${e.id}#b${i}`);
      describe.set(`${e.id}#b${i}`, `bulkhead stop valve on ${e.id} (${zones[i - 1] ?? '?'}|${zones[i] ?? '?'})`);
    }
    if (val.toEnd) { pts.push(`${e.id}#t`); describe.set(`${e.id}#t`, `valve at ${label(e.to)} on ${e.id}`); }
    pts.push(e.to);
    const tee = (x: string) => v.nodes.find((n) => n.id === x)?.type === 'tee';
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i]!, b = pts[i + 1]!;
      const stub = (isValvePoint(a) && !isValvePoint(b) && !tee(b)) || (isValvePoint(b) && !isValvePoint(a) && !tee(a));
      pieces.push({ id: `${e.id}.${i}`, edge: e.id, a, b, stub });
    }
  }
  // Union pieces that meet at a vertex that is not a valve point.
  const parent = new Map(pieces.map((p) => [p.id, p.id]));
  const find = (x: string): string => { let r = x; while (parent.get(r) !== r) r = parent.get(r)!; parent.set(x, r); return r; };
  const atVertex = new Map<string, string[]>();
  for (const p of pieces) for (const x of [p.a, p.b]) if (!isValvePoint(x)) atVertex.set(x, [...(atVertex.get(x) ?? []), p.id]);
  for (const list of atVertex.values()) for (let i = 1; i < list.length; i++) parent.set(find(list[i]!), find(list[0]!));
  const roots = new Map<string, number>();
  const sectionOf = new Map<string, number>();
  const sections = new Map<number, string[]>();
  for (const p of pieces) {
    const r = find(p.id);
    if (!roots.has(r)) roots.set(r, roots.size + 1);
    const s = roots.get(r)!;
    sectionOf.set(p.id, s);
    sections.set(s, [...(sections.get(s) ?? []), p.id]);
  }
  const bounds = new Map<number, string[]>();
  for (const p of pieces) {
    const s = sectionOf.get(p.id)!;
    for (const x of [p.a, p.b]) if (isValvePoint(x)) bounds.set(s, [...new Set([...(bounds.get(s) ?? []), describe.get(x) ?? x])]);
  }
  const leakSections = [...sections.entries()].filter(([, ids]) => ids.some((id) => !pieces.find((p) => p.id === id)!.stub)).map(([s]) => s);
  return { pieces, sectionOf, sections, bounds, leakSections };
}
