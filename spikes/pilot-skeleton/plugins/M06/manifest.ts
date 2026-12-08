// M06 Placement and crossings. Answers Q5 (how many boundary crossings does each style create?).
// Each connection's zone path is [from zone, …via, to zone] (ADR-0006). Each step between two zones crosses the
// boundary that joins them. A boundary-mounted node (ADR-0005) on that boundary is recorded as the crossing's
// fitting, not as an extra crossing. Steps with no joining boundary are "route unknown".
// The penetration register columns are INVENTED: the DEF STAN 02-136 register format has not been seen.
import type { DesignInput, VariantPlugin } from '../../core/plugin';
import type { BoundaryType } from '../../model/types';

export interface Crossing {
  edge: string; system: string; boundary: string; type: BoundaryType; from: string; to: string;
  fitting: string | null; sizeBand: string | null; class: string | null;
}

export interface M06Data {
  crossings: Crossing[];
  byType: Record<string, number>;
  bySystem: { system: string; byType: Record<string, number>; total: number }[];
  byBoundary: { boundary: string; type: string; between: string; count: number }[];
  penetrations: number;
  unknownRoutes: { edge: string; system: string; from: string; to: string }[];
  unplaced: string[];
  fittingsWithoutRun: { node: string; boundary: string; type: string }[];
  register: { ref: string; boundary: string; type: string; between: string; system: string; item: string; fitting: string; sizeBand: string; class: string }[];
}

/** Boundary types that are not penetrations of a watertight or pressure boundary. */
const NOT_PENETRATION = new Set(['none']);

export function crossings(input: DesignInput): M06Data {
  const nodes = new Map((input.nodes ?? []).map((n) => [n.id, n]));
  const boundaries = input.vessel?.boundaries ?? [];
  const joining = (a: string, b: string) => boundaries.find((bd) => bd.between.includes(a) && bd.between.includes(b));

  const out: Crossing[] = [];
  const unknownRoutes: M06Data['unknownRoutes'] = [];
  const unplaced: string[] = [];
  for (const e of input.edges ?? []) {
    const from = nodes.get(e.from), to = nodes.get(e.to);
    if (!from?.zone || !to?.zone) { unplaced.push(e.id); continue; }
    const path = [from.zone, ...(e.via ?? []), to.zone];
    for (let i = 0; i + 1 < path.length; i++) {
      const a = path[i]!, b = path[i + 1]!;
      if (a === b) continue;
      const bd = joining(a, b);
      if (!bd) { unknownRoutes.push({ edge: e.id, system: e.system, from: a, to: b }); continue; }
      const fitting = [from, to].find((n) => n.boundary === bd.id)?.id ?? null;
      out.push({
        edge: e.id, system: e.system, boundary: bd.id, type: bd.type, from: a, to: b, fitting,
        sizeBand: typeof e.attrs?.sizeBand === 'string' ? e.attrs.sizeBand : null,
        class: typeof e.attrs?.class === 'string' ? e.attrs.class : null,
      });
    }
  }

  const byType: Record<string, number> = {};
  for (const c of out) byType[c.type] = (byType[c.type] ?? 0) + 1;
  const systems = [...new Set(out.map((c) => c.system))];
  const bySystem = systems.map((s) => {
    const t: Record<string, number> = {};
    for (const c of out.filter((x) => x.system === s)) t[c.type] = (t[c.type] ?? 0) + 1;
    return { system: s, byType: t, total: Object.entries(t).filter(([k]) => !NOT_PENETRATION.has(k)).reduce((x, [, v]) => x + v, 0) };
  });
  const byBoundary = boundaries.map((bd) => ({
    boundary: bd.id, type: bd.type, between: bd.between.join(' / '), count: out.filter((c) => c.boundary === bd.id).length,
  })).filter((b) => b.count > 0);

  const used = new Set(out.map((c) => c.fitting).filter(Boolean));
  const fittingsWithoutRun = [...nodes.values()].filter((n) => n.boundary && !used.has(n.id)).map((n) => ({
    node: n.id, boundary: n.boundary!, type: boundaries.find((b) => b.id === n.boundary)?.type ?? '?',
  }));

  const register = out.filter((c) => !NOT_PENETRATION.has(c.type)).map((c, i) => ({
    ref: `PEN-${String(i + 1).padStart(3, '0')}`, boundary: c.boundary, type: c.type,
    between: `${c.from} → ${c.to}`, system: c.system, item: c.edge, fitting: c.fitting ?? '(unvalved run)',
    sizeBand: c.sizeBand ?? '', class: c.class ?? '',
  }));

  return {
    crossings: out, byType, bySystem, byBoundary,
    penetrations: out.filter((c) => !NOT_PENETRATION.has(c.type)).length,
    unknownRoutes, unplaced, fittingsWithoutRun, register,
  };
}

export const M06: VariantPlugin<M06Data> = {
  contractVersion: 1,
  id: 'M06',
  name: 'Placement and crossings',
  version: '0.1.0',
  kind: 'analysis',
  answers: 'Q5',
  reads: ['vessel', 'nodes', 'edges'],
  dependsOn: [],
  settings: [],
  references: ['Rigterink2014', 'DEFSTAN02-136', 'Macalindin2007'],
  compute: (input) => crossings(input),
};
