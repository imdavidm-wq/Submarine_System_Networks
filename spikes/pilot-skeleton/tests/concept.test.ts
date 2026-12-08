// Pilot 4 concept engine. Every expected value is worked out by hand from the small layout below, the generation
// rules in plugins/M10/generate.ts, and the rules given in each test; the reasoning is written beside each check.
//
// Layout (x from bow, z from keel): pressure hull 5–25 m, diameter 6 m; compartments A 5–12, B 12–19, C 19–25;
// one deck at z = 3; fwd MBT x < 5. Supply 300 bar; standard levels 300/200/40/7; tolerance 20.
// Mains at z = 2, P/S offset 2 m, no branch allowance, 6 m spools.
import { describe, expect, it } from 'vitest';
import { checkRules } from '../app/concept/designRules';
import { enumerateOptions, evaluate } from '../app/concept/evaluate';
import { components, simpleGraph } from '../core/graph';
import type { ArchOption, Concept, EquipmentType, LayoutItem } from '../model/concept';
import { emptyProject, parseProject, serialiseProject } from '../model/file';
import { defaultConcept } from '../model/presets';
import { validateProject } from '../model/validate';
import type { PartRule } from '../plugins/M07/manifest';
import { HP_AIR_RULES } from '../plugins/M07/hpair-rules';
import { conceptVessel, conversionLevel, generate, nodeTypesOf, systemOf } from '../plugins/M10/generate';
import { lostConsumers } from '../plugins/M10/resilience';

const LIB: EquipmentType[] = [
  { type: 'comp', label: 'Compressor', category: 'source', level: 300, interfaces: ['EL power'], letter: 'C', colour: '#00f' },
  { type: 'bottle', label: 'Bottle group', category: 'storage', level: 300, interfaces: [], letter: 'B', colour: '#00f' },
  { type: 'hp', label: 'HP user', category: 'consumer', level: 300, criticality: 'important', demand: 1, interfaces: [], letter: 'H', colour: '#00f' },
  { type: 'vital-hp', label: 'Vital HP user', category: 'consumer', level: 300, criticality: 'vital', demand: 1, interfaces: [], letter: 'V', colour: '#00f' },
  { type: 'lp', label: 'LP user', category: 'consumer', level: 40, criticality: 'important', demand: 1, interfaces: [], letter: 'L', colour: '#00f' },
  { type: 'blow', label: 'Blow', category: 'consumer', level: 300, criticality: 'vital', demand: 5, storageOnly: true, interfaces: [], letter: 'M', colour: '#00f' },
];

const item = (id: string, type: string, x: number, z: number, count = 1): LayoutItem => ({ id, type, x_m: x, z_m: z, side: 'C', count });

const small = (items: LayoutItem[]): Concept => ({
  system: { name: 'HP air', carrier: 'air', supplyLevel: 300, unit: 'bar', levels: [300, 200, 40, 7], tolerance: 20, demandUnit: 'u', demandBands: [{ band: 'S', upTo: 2 }, { band: 'L', upTo: 1e9 }] },
  library: LIB,
  layout: {
    length_m: 30, diameter_m: 6, hullStart_m: 5, hullEnd_m: 25, casing: { x0_m: 6, x1_m: 24, height_m: 1.5 },
    compartments: [{ id: 'A', name: 'A', x0_m: 5, x1_m: 12 }, { id: 'B', name: 'B', x0_m: 12, x1_m: 19 }, { id: 'C', name: 'C', x0_m: 19, x1_m: 25 }],
    decks: [{ id: 'D', name: 'Deck', z_m: 3 }],
    items,
  },
  include: { topology: ['spine'], grouping: ['direct'], conversion: ['central'], vitalSupply: ['shared'], scale: [1] },
  params: { mainHeight_m: 2, sideOffset_m: 2, branchAllowance_m: 0, spoolLength_m: 6, chestInterfaces: ['Control'] },
  designRules: [],
  detailRules: [],
});
const opt = (o: Partial<ArchOption> = {}): ArchOption => ({ topology: 'spine', grouping: 'direct', conversion: 'central', vitalSupply: 'shared', scale: 1, ...o });
const valid = (c: Concept, v: ReturnType<typeof generate>['variant']) =>
  validateProject({ ...emptyProject(), vessel: conceptVessel(c.layout), systems: [systemOf(c.system)], nodeTypes: nodeTypesOf(c.library), variants: [v] });

describe('G1 pressure conversion from the consumer spec', () => {
  it('conversion level: 300 bar needs none; 40 bar → 40; 250 bar (between standard levels) → its own level', () => {
    const s = small([]).system;
    expect([conversionLevel(s, 300), conversionLevel(s, 285), conversionLevel(s, 40), conversionLevel(s, 30), conversionLevel(s, 250)]).toEqual([null, null, 40, 40, 250]);
  });
  it('one 40-bar consumer: exactly one reducing station at 40 bar, feeding it', () => {
    const c = small([item('c', 'comp', 22, 1), item('u', 'lp', 15, 4)]);
    const g = generate(c, opt());
    expect(valid(c, g.variant)).toEqual([]);
    expect(g.conversions.map((x) => [x.level, x.feeds])).toEqual([[40, 1]]);
    // CV sits on the main at x 15, z 2; the branch to the consumer only rises 2 m (z 2 → 4).
    const branch = g.variant.edges.find((e) => e.to === 'U-lp-1')!;
    expect(branch.attrs).toMatchObject({ length_m: 2, level: 40, parts: { fa: 0, ath: 0, vert: 2, allowance: 0 } });
  });
  it('two 40-bar consumers in A and B: central → 1 station, local → 2 (one per compartment)', () => {
    const c = small([item('c', 'comp', 22, 1), item('u1', 'lp', 8, 4), item('u2', 'lp', 15, 4)]);
    expect(generate(c, opt({ conversion: 'central' })).conversions).toHaveLength(1);
    expect(generate(c, opt({ conversion: 'local' })).conversions.map((x) => x.zone).sort()).toEqual(['A', 'B']);
  });
  it('a 300-bar consumer gets no conversion', () => {
    expect(generate(small([item('c', 'comp', 22, 1), item('u', 'hp', 15, 4)]), opt()).conversions).toEqual([]);
  });
});

describe('vital supply: shared or dedicated', () => {
  // Two vital 40-bar users in compartment B, two compressors aft (one compressor would itself be a single point).
  const c = small([item('c', 'comp', 22, 1, 2), item('v', 'vital-lp', 15, 4, 2)]);
  c.library = [...LIB, { type: 'vital-lp', label: 'Vital LP user', category: 'consumer', level: 40, criticality: 'vital', demand: 1, interfaces: [], letter: 'V', colour: '#00f' }];
  it('shared: one reducing station feeds both, so its failure cuts off both', () => {
    const e = evaluate(c, opt({ vitalSupply: 'shared' }));
    expect(e.generated.conversions).toHaveLength(1);
    expect(e.resilience.worstLost).toBe(2);
  });
  it('dedicated: each gets its own station off the ring main, so no single failure cuts off both', () => {
    const e = evaluate(c, opt({ vitalSupply: 'dedicated', topology: 'ring' }));
    expect(e.generated.conversions).toHaveLength(2);
    expect(e.resilience.worstLost).toBe(1);
  });
});

describe('G2 storage-only supply', () => {
  const c = small([item('c', 'comp', 22, 1), item('b', 'bottle', 8, 1), item('m', 'blow', 2, 3)]);
  const g = generate(c, opt());
  it('the blow (in the fwd MBT) is fed bottle → hull valve → blow, not from the main', () => {
    expect(valid(c, g.variant)).toEqual([]);
    const toBlow = g.variant.edges.find((e) => e.to === 'U-blow-1')!;
    const hv = toBlow.from;
    expect(hv).toMatch(/^HV/);
    expect(g.variant.edges.find((e) => e.to === hv)!.from).toBe('ST-bottle-1');
  });
  it('with all sources lost the blow is still supplied (from the bottle)', () => {
    expect(lostConsumers(g.variant, new Set(), new Set(['S-comp-1']))).toEqual([]);
  });
});

describe('failure impact (hand worked, spine, one compressor aft)', () => {
  // Tees in x order: T1 at 8 (consumer A), T2 at 15 (consumer B), T3 at 22 (compressor).
  const c = small([item('c', 'comp', 22, 1), item('a', 'hp', 8, 4), item('b', 'hp', 15, 4)]);
  const v = generate(c, opt()).variant;
  it('failing the main between the consumers and the compressor loses both', () => {
    const main = v.edges.find((e) => [e.from, e.to].sort().join() === ['T2', 'T3'].join())!;
    expect(lostConsumers(v, new Set([main.id]), new Set()).sort()).toEqual(['U-hp-1', 'U-hp-2']);
  });
  it('failing a consumer\'s own branch loses only that consumer', () => {
    const own = v.edges.find((e) => e.to === 'U-hp-1')!;
    expect(lostConsumers(v, new Set([own.id]), new Set())).toEqual(['U-hp-1']);
  });
  it('every pipe: fore–aft + athwartships + vertical + allowance = its length', () => {
    for (const e of v.edges) {
      const p = e.attrs!.parts as { fa: number; ath: number; vert: number; allowance: number };
      expect(Math.round((p.fa + p.ath + p.vert + p.allowance) * 100) / 100).toBe(e.attrs!.length_m);
    }
  });
});

describe('design rules', () => {
  // Two compressors aft (x 21.7, 22.3), vital HP user at x 8, important HP user at x 15.
  const c = small([item('c', 'comp', 22, 1, 2), item('v', 'vital-hp', 8, 4), item('i', 'hp', 15, 4)]);
  c.designRules = [{ id: 'R1', enabled: true, kind: 'survive-shared', criticality: 'vital' }];
  it('spine: the main break between users and compressors cuts off both, so the vital rule fails', () => {
    const e = evaluate(c, opt({ topology: 'spine' }));
    expect(e.feasible).toBe(false);
    expect(e.rules[0]!.reason).toMatch(/Vital HP user 1 is lost if pipe/);
  });
  it('ring: no failure cuts off more than one consumer, so the vital rule passes', () => {
    const e = evaluate(c, opt({ topology: 'ring' }));
    expect(e.feasible).toBe(true);
  });
  it('output limit fails with the value and the limit; a disabled rule is ignored', () => {
    const cc = small([item('c', 'comp', 22, 1), item('b', 'bottle', 8, 1), item('m', 'blow', 2, 3)]);
    cc.designRules = [
      { id: 'L1', enabled: true, kind: 'limit', output: 'hullPen', op: '<=', value: 0 },
      { id: 'L2', enabled: false, kind: 'max-lost', value: 0 },
    ];
    const e = evaluate(cc, opt());
    expect(e.rules.map((r) => [r.rule.id, r.pass])).toEqual([['L1', false]]);
    expect(e.rules[0]!.reason).toBe('Hull penetrations is 1 (limit ≤ 0)');
  });
  it('sources-lost rule: a storage-only consumer passes; a normal one fed only from a compressor fails', () => {
    const cc = small([item('c', 'comp', 22, 1), item('b', 'bottle', 8, 1), item('m', 'blow', 2, 3), item('h', 'vital-hp', 15, 4)]);
    const e = evaluate(cc, opt());
    expect(checkRules([{ id: 'S', enabled: true, kind: 'sources-lost', who: 'storageOnly' }], e.variant, e.resilience, {})[0]!.pass).toBe(true);
    // The vital HP user still reaches the bottle group along the main, so it passes too.
    expect(checkRules([{ id: 'S', enabled: true, kind: 'sources-lost', who: 'vital' }], e.variant, e.resilience, {})[0]!.pass).toBe(true);
    const noBottle = small([item('c', 'comp', 22, 1), item('h', 'vital-hp', 15, 4)]);
    const e2 = evaluate(noBottle, opt());
    expect(checkRules([{ id: 'S', enabled: true, kind: 'sources-lost', who: 'vital' }], e2.variant, e2.resilience, {})[0]!.pass).toBe(false);
  });
});

describe('detail rules', () => {
  it('an added rule (2 pressure gauges per reducing station) adds exactly 2 items for one station', () => {
    const c = small([item('c', 'comp', 22, 1), item('u', 'lp', 15, 4)]);
    const before = evaluate(c, opt()).parts.totals.items;
    c.detailRules = [...HP_AIR_RULES, { id: 'X9', on: 'node', nodeType: 'conversion', part: 'Pressure gauge', per: 'item', qty: 2, kind: 'item' } as PartRule];
    expect(evaluate(c, opt()).parts.totals.items - before).toBe(2);
  });
  it('a rule limited to the 40-bar level applies to the 40-bar branch only', () => {
    const c = small([item('c', 'comp', 22, 1), item('u', 'lp', 15, 4), item('h', 'hp', 8, 4)]);
    c.detailRules = [{ id: 'Y', on: 'run', commodity: '*', sizeBand: '*', level: 40, part: 'LP pipe', per: 'run', qty: 1, kind: 'item' } as PartRule];
    // Only the CV → LP user branch is at 40 bar.
    expect(evaluate(c, opt()).parts.byPart).toEqual([{ part: 'LP pipe', kind: 'item', qty: 1, rules: ['Y'] }]);
  });
});

describe('option space and the generic boat', () => {
  it('4 topologies × 2 groupings × 2 conversion placements × 2 vital supplies = 32 options', () => {
    expect(enumerateOptions(defaultConcept().include)).toHaveLength(32);
  });
  it('every option on the generic boat is a valid, connected design', () => {
    const c = defaultConcept();
    for (const o of enumerateOptions(c.include)) {
      const e = evaluate(c, o);
      expect(valid(c, e.variant), e.key).toEqual([]);
      expect(components(simpleGraph(e.variant.nodes.map((n) => n.id), e.variant.edges)).length, e.key).toBe(1);
      expect(e.outputs.longest_m, e.key).not.toBeNull();
    }
  });
});

describe('schema v4', () => {
  it('a project with a concept saves and loads unchanged', () => {
    const p = { ...emptyProject(), concept: defaultConcept() };
    const r = parseProject(serialiseProject(p));
    expect(r.ok && r.project).toEqual(p);
  });
  it('a v3 concept migrates: kinds become types, option set becomes topology × grouping × conversion', () => {
    const v3 = {
      ...emptyProject(), schemaVersion: 3,
      concept: {
        layout: { ...defaultConcept().layout, items: [{ id: 'a', kind: 'reducing-station', x_m: 30, z_m: 4, side: 'C', count: 1 }] },
        include: { topology: ['ring'], compressors: [2], bottleGroups: [2], bottlesOutside: [false], separation: [true], grouping: ['direct'], scale: [1] },
        dimensions: { mainHeight_m: 2.6, sideOffset_m: 2, branchAllowance_m: 1, spoolLength_m: 6 },
        detailRules: [],
      },
    };
    const r = parseProject(JSON.stringify(v3));
    if (!r.ok) throw new Error(JSON.stringify(r.errors));
    expect(r.project.concept!.layout.items[0]).toEqual({ id: 'a', type: 'lp-services', x_m: 30, z_m: 4, side: 'C', count: 1 });
    expect(r.project.concept!.include).toEqual({ topology: ['ring'], grouping: ['direct'], conversion: ['central', 'local'], vitalSupply: ['shared', 'dedicated'], scale: [1] });
  });
});
