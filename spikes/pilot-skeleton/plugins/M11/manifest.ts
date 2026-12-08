// M11 Run-length estimate. Answers Q5 (layout consequences). No routing: zone centres are placed from
// longitudinal order, deck and side using INVENTED dimensions, and each connection is measured as a
// rectilinear (Manhattan) path through its zone sequence [from, …via, to]. A stated `length_m` overrides.
// A Rent-type fit (external connections against community size, [Rent]) is shown as indicative only:
// the catalogue notes it is untested for ships.
import type { DesignInput, VariantPlugin } from '../../core/plugin';

export interface M11Data {
  edges: { id: string; system: string; length: number | null; source: 'given' | 'estimated' | 'unknown' }[];
  bySystem: { system: string; total: number; given: number; estimated: number; unknown: number }[];
  bySizeBand: Record<string, number>;
  total: number;
  rent: { p: number; t: number; points: number } | null;
}

const round = (x: number, dp = 2) => Math.round(x * 10 ** dp) / 10 ** dp;

export function runLengths(input: DesignInput, s: Record<string, unknown>, membership: Record<string, number> | null): M11Data {
  const L = Number(s.compartmentLength_m ?? 10);
  const H = Number(s.deckHeight_m ?? 2.5);
  const Y = Number(s.sideOffset_m ?? 3);
  const same = Number(s.sameZoneAllowance_m ?? 3);
  const zones = new Map((input.vessel?.zones ?? []).map((z) => [z.id, z]));
  const deckOrder = new Map((input.vessel?.decks ?? []).map((d) => [d.id, d.order]));
  const nodes = new Map((input.nodes ?? []).map((n) => [n.id, n]));
  const sideY = (side?: string) => (side === 'P' ? -Y : side === 'S' ? Y : 0);
  const zoneXYZ = (zid: string, deck?: string, side?: string) => {
    const z = zones.get(zid)!;
    return [z.longitudinalOrder * L, sideY(side ?? z.side), (deckOrder.get(deck ?? z.deck ?? '') ?? 0) * H] as const;
  };

  const edges: M11Data['edges'] = (input.edges ?? []).map((e) => {
    const given = e.attrs?.length_m;
    if (typeof given === 'number' && Number.isFinite(given)) return { id: e.id, system: e.system, length: given, source: 'given' };
    const a = nodes.get(e.from), b = nodes.get(e.to);
    if (!a?.zone || !b?.zone || !zones.has(a.zone) || !zones.has(b.zone) || (e.via ?? []).some((z) => !zones.has(z))) {
      return { id: e.id, system: e.system, length: null, source: 'unknown' };
    }
    const pts = [zoneXYZ(a.zone, a.deck, a.side), ...(e.via ?? []).map((z) => zoneXYZ(z)), zoneXYZ(b.zone, b.deck, b.side)];
    let d = 0;
    for (let i = 0; i + 1 < pts.length; i++) {
      d += Math.abs(pts[i]![0] - pts[i + 1]![0]) + Math.abs(pts[i]![1] - pts[i + 1]![1]) + Math.abs(pts[i]![2] - pts[i + 1]![2]);
    }
    return { id: e.id, system: e.system, length: round(d === 0 ? same : d), source: 'estimated' };
  });

  const systems = [...new Set(edges.map((e) => e.system))];
  const bySystem = systems.map((sys) => {
    const es = edges.filter((e) => e.system === sys);
    const sum = (src: string) => round(es.filter((e) => e.source === src).reduce((x, e) => x + (e.length ?? 0), 0));
    return { system: sys, total: round(sum('given') + sum('estimated')), given: sum('given'), estimated: sum('estimated'), unknown: es.filter((e) => e.source === 'unknown').length };
  });
  const bySizeBand: Record<string, number> = {};
  for (const e of input.edges ?? []) {
    const len = edges.find((x) => x.id === e.id)?.length;
    if (len === null || len === undefined) continue;
    const band = typeof e.attrs?.sizeBand === 'string' ? e.attrs.sizeBand : '(none)';
    bySizeBand[band] = round((bySizeBand[band] ?? 0) + len);
  }

  // Rent-type fit: log T = log t + p log n over communities, T = connections leaving the community.
  let rent: M11Data['rent'] = null;
  if (membership) {
    const groups = new Map<number, Set<string>>();
    for (const [id, c] of Object.entries(membership)) groups.set(c, (groups.get(c) ?? new Set()).add(id));
    const pts: [number, number][] = [];
    for (const g of groups.values()) {
      const T = (input.edges ?? []).filter((e) => g.has(e.from) !== g.has(e.to)).length;
      if (T > 0 && g.size > 1) pts.push([Math.log10(g.size), Math.log10(T)]);
    }
    if (pts.length >= 3) {
      const mx = pts.reduce((x, p) => x + p[0], 0) / pts.length, my = pts.reduce((x, p) => x + p[1], 0) / pts.length;
      const sxx = pts.reduce((x, p) => x + (p[0] - mx) ** 2, 0);
      if (sxx > 0) {
        const p = pts.reduce((x, q) => x + (q[0] - mx) * (q[1] - my), 0) / sxx;
        rent = { p: round(p, 3), t: round(10 ** (my - p * mx), 3), points: pts.length };
      }
    }
  }

  return { edges, bySystem, bySizeBand, total: round(bySystem.reduce((x, b) => x + b.total, 0)), rent };
}

export const M11: VariantPlugin<M11Data> = {
  contractVersion: 1,
  id: 'M11',
  name: 'Run-length estimate',
  version: '0.1.0',
  kind: 'analysis',
  answers: 'Q5',
  reads: ['vessel', 'nodes', 'edges'],
  dependsOn: [{ plugin: 'M02', minTrust: null }],
  settings: [
    { key: 'compartmentLength_m', label: 'Compartment length (m)', type: 'number', default: 10, note: 'INVENTED: no hull geometry in the model' },
    { key: 'deckHeight_m', label: 'Deck height (m)', type: 'number', default: 2.5, note: 'INVENTED' },
    { key: 'sideOffset_m', label: 'Port/stbd offset from centreline (m)', type: 'number', default: 3, note: 'INVENTED' },
    { key: 'sameZoneAllowance_m', label: 'Run within one zone (m)', type: 'number', default: 3, note: 'INVENTED' },
  ],
  references: ['Mukti2022', 'Rent'],
  compute: (input, settings, deps) => {
    const m02 = deps.M02 as { whole?: { communities?: { membership?: Record<string, number> } | null } } | undefined;
    return runLengths(input, settings, m02?.whole?.communities?.membership ?? null);
  },
};
