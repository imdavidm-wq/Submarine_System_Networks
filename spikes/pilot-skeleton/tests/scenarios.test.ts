// Pilot 4.1: isolation sections, failure scenarios, path redundancy, flow, weight index and ranking.
// Every expected value is worked by hand from the small layout below and the stated conventions.
//
// Layout (x from bow, z from keel): pressure hull 5–25 m, Ø 6 m; compartments A 5–12, B 12–19, C 19–25; deck z 3.
// Mains at z 2, P/S offset 2 m, no branch allowance. G8: a valve at every item end of a pipe, a root valve where a
// branch leaves the main, and a stop valve at each WT bulkhead a pipe crosses. Tees have no valves.
import { describe, expect, it } from 'vitest';
import { evaluate, scores, tradeOffSet, type Evaluation } from '../app/concept/evaluate';
import { checkRules } from '../app/concept/designRules';
import type { ArchOption, Concept, EquipmentType, LayoutItem } from '../model/concept';
import type { PartRule } from '../plugins/M07/manifest';
import type { Side } from '../model/types';

const LIB: EquipmentType[] = [
  { type: 'comp', label: 'Compressor', category: 'source', level: 300, interfaces: ['EL power'], letter: 'C', colour: '#00f' },
  { type: 'bottle', label: 'Bottle group', category: 'storage', level: 300, interfaces: [], letter: 'B', colour: '#00f' },
  { type: 'hp', label: 'HP user', category: 'consumer', level: 300, criticality: 'vital', demand: 1, interfaces: [], letter: 'H', colour: '#00f' },
];
const item = (id: string, type: string, x: number, z: number, side: Side = 'C', count = 1): LayoutItem => ({ id, type, x_m: x, z_m: z, side, count });
const small = (items: LayoutItem[], params: Partial<Concept['params']> = {}): Concept => ({
  system: {
    name: 'HP air', carrier: 'air', supplyLevel: 300, unit: 'bar', levels: [300], tolerance: 20, demandUnit: 'u',
    demandBands: [{ band: 'S', upTo: 2 }, { band: 'L', upTo: 1e9 }], weightFactors: { bands: { S: 1, L: 4 }, valve: 5, hullPen: 20 },
  },
  library: LIB,
  layout: {
    length_m: 30, diameter_m: 6, hullStart_m: 5, hullEnd_m: 25, casing: { x0_m: 6, x1_m: 24, height_m: 1.5 },
    compartments: [{ id: 'A', name: 'A', x0_m: 5, x1_m: 12 }, { id: 'B', name: 'B', x0_m: 12, x1_m: 19 }, { id: 'C', name: 'C', x0_m: 19, x1_m: 25 }],
    decks: [{ id: 'D', name: 'Deck', z_m: 3 }],
    items,
  },
  include: { topology: ['spine'], grouping: ['direct'], conversion: ['central'], vitalSupply: ['shared'], scale: [1] },
  params: { mainHeight_m: 2, sideOffset_m: 2, branchAllowance_m: 0, spoolLength_m: 6, chestInterfaces: [], rootValves: true, bulkheadStopValves: true, ...params },
  designRules: [],
  detailRules: [],
});
const opt = (o: Partial<ArchOption> = {}): ArchOption => ({ topology: 'spine', grouping: 'direct', conversion: 'central', vitalSupply: 'shared', scale: 1, ...o });
const lostIn = (e: Evaluation, kind: keyof Evaluation['resilience']['instances'], key: string) => e.resilience.instances[kind].find((i) => i.key === key)!.lost.sort();

// Spine A: bottle at x 8 (A), consumer U1 at x 10 (A), U2 at x 15 (B), compressor at x 22 (C).
// Tees in x order: T1 8 (bottle), T2 10 (U1), T3 15 (U2), T4 22 (compressor).
const bothEnds = [item('b', 'bottle', 8, 1), item('u1', 'hp', 10, 4), item('u2', 'hp', 15, 4), item('c', 'comp', 22, 1)];
const aftOnly = [item('u1', 'hp', 10, 4), item('u2', 'hp', 15, 4), item('c', 'comp', 22, 1)];

describe('isolation sections (G8)', () => {
  it('spine with root and bulkhead valves: 3 main sections (one per compartment) + 4 branches = 7', () => {
    expect(evaluate(small(bothEnds), opt()).outputs.sections).toBe(7);
  });
  it('without root valves each branch joins its main section: 3 sections', () => {
    expect(evaluate(small(bothEnds, { rootValves: false }), opt()).outputs.sections).toBe(3);
  });
  it('supply at both ends: a leak in the B main section isolates U2 (its branch leaves that section) and loses nothing beyond', () => {
    const e = evaluate(small(bothEnds), opt());
    // The main-section leak in B (bounded by bulkhead stop valves), not U2's own branch leak.
    const b = e.resilience.instances.leak.find((i) => i.destroyed.includes('U-hp-2') && i.bounds!.some((x) => x.startsWith('bulkhead stop valve')))!;
    expect([b.lost, b.destroyed]).toEqual([[], ['U-hp-2']]);
    expect(e.outputs.leakWorst).toBe(0);
  });
  it('supply aft only: the B leak isolates U2 and also cuts off U1 beyond it, in A', () => {
    const e = evaluate(small(aftOnly), opt());
    // The main-section leak in B (bounded by bulkhead stop valves), not U2's own branch leak.
    const b = e.resilience.instances.leak.find((i) => i.destroyed.includes('U-hp-2') && i.bounds!.some((x) => x.startsWith('bulkhead stop valve')))!;
    expect(b.lost).toEqual(['U-hp-1']);
    expect(b.bounds!.some((x) => x.startsWith('bulkhead stop valve'))).toBe(true);
  });
  it('supply aft only: the worst leak is the C main section, where the only compressor tees in: both consumers lost (2)', () => {
    const e = evaluate(small(aftOnly), opt());
    expect(e.outputs.leakWorst).toBe(2);
    expect(e.resilience.summary.leak.worst!.lost.sort()).toEqual(['U-hp-1', 'U-hp-2']);
  });
});

describe('compartment loss', () => {
  it('supply in A and C, B lost: nothing outside B loses supply (U2 is destroyed, not counted)', () => {
    const e = evaluate(small(bothEnds), opt());
    const i = e.resilience.instances.compartment.find((x) => x.key === 'C-B')!;
    expect([i.lost, i.destroyed]).toEqual([[], ['U-hp-2']]);
  });
  it('supply in C only, B lost: U1 in A loses supply', () => {
    expect(lostIn(evaluate(small(aftOnly), opt()), 'compartment', 'C-B')).toEqual(['U-hp-1']);
  });
});

describe('side damage', () => {
  // Split mains: compressors P (x 22) and S (x 22.5); consumers P and S at x 10 (A).
  // P leg tees: 10, 15 (cross-connection), 22; S leg tees: 10, 15, 22.5.
  const split = [item('cp', 'comp', 22, 2, 'P'), item('cs', 'comp', 22.5, 2, 'S'), item('up', 'hp', 10, 2, 'P'), item('us', 'hp', 10, 2, 'S')];
  it('split mains, port side of B damaged: the port consumer in A loses its only route; stbd unaffected', () => {
    const e = evaluate(small(split), opt({ topology: 'split' }));
    expect(lostIn(e, 'side', 'D-B-P')).toEqual(['U-hp-1']);
  });
  it('split mains, port side of C damaged: the port compressor is destroyed, but the cross-connection feeds port from stbd', () => {
    const e = evaluate(small(split), opt({ topology: 'split' }));
    expect(lostIn(e, 'side', 'D-C-P')).toEqual([]);
  });
  it('a centreline main is inside either side\'s damage: aft-only spine, port side of B damaged, cuts off U1 in A', () => {
    expect(lostIn(evaluate(small(aftOnly), opt()), 'side', 'D-B-P')).toEqual(['U-hp-1']);
  });
});

describe('equipment and other-system loss', () => {
  it('one compressor and no storage: losing it loses every consumer', () => {
    expect(evaluate(small(aftOnly), opt()).outputs.equipmentWorst).toBe(2);
  });
  it('EL power lost (compressor needs it), bottle present: nothing lost; no bottle: everything lost', () => {
    expect(lostIn(evaluate(small(bothEnds), opt()), 'other-system', 'X-EL power')).toEqual([]);
    expect(lostIn(evaluate(small(aftOnly), opt()), 'other-system', 'X-EL power')).toEqual(['U-hp-1', 'U-hp-2']);
  });
});

describe('path redundancy (independent routes beyond the consumer\'s own branch)', () => {
  it('spine fed at one end: 0 % have two routes', () => {
    expect(evaluate(small(aftOnly), opt()).outputs.redundancyAll).toBe(0);
  });
  it('spine fed at both ends: every consumer has two routes (one each way) — correct for this layout', () => {
    expect(evaluate(small(bothEnds), opt()).outputs.redundancyAll).toBe(100);
  });
  it('ring with two compressors aft: 100 % (each way round the ring reaches a different compressor)', () => {
    const ring = [item('u1', 'hp', 10, 4), item('u2', 'hp', 15, 4), item('c', 'comp', 22, 1, 'C', 2)];
    expect(evaluate(small(ring), opt({ topology: 'ring' })).outputs.redundancyAll).toBe(100);
  });
});

describe('flow and weight', () => {
  // Everything at main height (z 2) on the centreline, so branches have zero length.
  // Tees T1 10 (U1), T2 15 (U2), T3 22 (compressor). Main T1–T2 5 m carries U1 (1); T2–T3 7 m carries both (2).
  const flat = [item('u1', 'hp', 10, 2), item('u2', 'hp', 15, 2), item('c', 'comp', 22, 2)];
  it('flow × length = 1 × 5 + 2 × 7 = 19; peak flow 2', () => {
    const e = evaluate(small(flat), opt());
    expect([e.outputs.flowLength, e.outputs.peakFlow]).toEqual([19, 2]);
  });
  it('weight index = 12 m × 1 (size band S) + 2 valves × 5 = 22, with one valve per consumer as the only rule', () => {
    const c = small(flat);
    c.detailRules = [{ id: 'V', on: 'node', category: 'user', part: 'Valve', per: 'item', qty: 1, kind: 'valve' } as PartRule];
    expect(evaluate(c, opt()).outputs.weightIndex).toBe(22);
  });
});

describe('scenario design rule', () => {
  it('"vital keep supply after an isolated leak" fails aft-only (U1 beyond the B section) and passes with both ends', () => {
    const rule = { id: 'R', enabled: true, kind: 'scenario' as const, scenario: 'leak' as const, who: 'vital' as const };
    const a = evaluate(small(aftOnly), opt());
    const b = evaluate(small(bothEnds), opt());
    const ra = checkRules([rule], a.variant, a.resilience, {})[0]!;
    expect(ra.pass).toBe(false);
    expect(ra.reason).toMatch(/HP user 1 loses supply: leak in section/);
    expect(checkRules([rule], b.variant, b.resilience, {})[0]!.pass).toBe(true);
  });
});

describe('ranking', () => {
  const fake = (key: string, valves: number, leakWorst: number) => ({ key, outputs: { valves, leakWorst } }) as unknown as Evaluation;
  const evals = [fake('A', 10, 5), fake('B', 20, 1), fake('C', 25, 6)];
  it('trade-off set: A (fewest valves) and B (best leak) kept; C worse than A on both, excluded', () => {
    expect([...tradeOffSet(evals, ['valves', 'leakWorst'])].sort()).toEqual(['A', 'B']);
  });
  it('equal weights: A = 100 × (1 − (0 + 0.8)/2) = 60; B = 100 × (1 − (0.667 + 0)/2) = 67; C = 0', () => {
    const s = scores(evals, ['valves', 'leakWorst'], { valves: 1, leakWorst: 1 });
    expect([s.get('A'), s.get('B'), s.get('C')]).toEqual([60, 67, 0]);
  });
});
