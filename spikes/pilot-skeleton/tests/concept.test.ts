// Concept generator and evaluation. Every expected value is worked out by hand from the small layout below,
// the routing conventions in plugins/M10/generate.ts and the starter rules in plugins/M07/hpair-rules.ts.
//
// Layout (x from bow, z from keel): pressure hull 5–25 m, diameter 6 m; compartments A 5–12, B 12–19, C 19–25;
// one deck at z = 3; forward MBT x < 5. Compressor at (22, 1), bottle group at (8, 1), BIBS at (15, 4),
// MBT blow at (2, 3). Mains at z = 2; no branch allowance; 6 m spools.
import { describe, expect, it } from 'vitest';
import { enumerateOptions, evaluate, nonDominated } from '../app/concept/evaluate';
import { defaultConcept } from '../app/concept/defaults';
import { simpleGraph, components, linkCount } from '../core/graph';
import { serialiseProject, parseProject, emptyProject } from '../model/file';
import type { ArchOption, Concept } from '../model/concept';
import { validateProject } from '../model/validate';
import { conceptVessel, CONCEPT_NODE_TYPES, HP_SYSTEM } from '../plugins/M10/generate';

const small = (): Concept => ({
  layout: {
    length_m: 30, diameter_m: 6, hullStart_m: 5, hullEnd_m: 25,
    casing: { x0_m: 6, x1_m: 24, height_m: 1.5 },
    compartments: [{ id: 'A', name: 'A', x0_m: 5, x1_m: 12 }, { id: 'B', name: 'B', x0_m: 12, x1_m: 19 }, { id: 'C', name: 'C', x0_m: 19, x1_m: 25 }],
    decks: [{ id: 'D', name: 'Deck', z_m: 3 }],
    items: [
      { id: 'c', kind: 'compressor', x_m: 22, z_m: 1, side: 'C', count: 1 },
      { id: 'b', kind: 'bottle-group', x_m: 8, z_m: 1, side: 'C', count: 1 },
      { id: 'u1', kind: 'bibs', x_m: 15, z_m: 4, side: 'C', count: 1 },
      { id: 'u2', kind: 'mbt-blow', x_m: 2, z_m: 3, side: 'C', count: 1 },
    ],
  },
  include: { topology: ['spine'], compressors: [1], bottleGroups: [1], bottlesOutside: [false], separation: [false], grouping: ['direct'], scale: [1] },
  dimensions: { mainHeight_m: 2, sideOffset_m: 2, branchAllowance_m: 0, spoolLength_m: 6 },
  detailRules: [],
});
const opt = (o: Partial<ArchOption>): ArchOption => ({ topology: 'spine', compressors: 1, bottleGroups: 1, bottlesOutside: false, separation: false, grouping: 'direct', scale: 1, ...o });
const cycles = (e: ReturnType<typeof evaluate>) => {
  const g = simpleGraph(e.variant.nodes.map((n) => n.id), e.variant.edges);
  return linkCount(g) - g.nodes.length + components(g).length;
};
const valid = (c: Concept, e: ReturnType<typeof evaluate>) =>
  validateProject({ ...emptyProject(), vessel: conceptVessel(c.layout), systems: [HP_SYSTEM], nodeTypes: CONCEPT_NODE_TYPES, variants: [e.variant] });

describe('spine, 1 compressor + 1 bottle group inside, direct branches (hand worked)', () => {
  const c = small();
  const e = evaluate(c, opt({}));
  it('is a valid design with 9 nodes and 8 pipe runs, and no cycles', () => {
    expect(valid(c, e)).toEqual([]);
    expect([e.outputs.nodes, e.outputs.connections, cycles(e)]).toEqual([9, 8, 0]);
  });
  it('pipe 25 m: mains 2.5 + 7 + 7, branches 1.5 + 3 (via hull valve) + 1 + 2 + 1', () => {
    expect(e.outputs.pipe_m).toBe(25);
  });
  it('penetrations: hull 1 (MBT blow), bulkheads 2 (A|B, B|C), decks 1 (BIBS branch rises through z = 3)', () => {
    expect([e.outputs.hullPen, e.outputs.bulkheadPen, e.outputs.deckPen]).toEqual([1, 2, 1]);
  });
  it('valves 11: hull 2, compressor 2, bottle group 3, consumers 2, bulkhead stop valves 2', () => {
    expect(e.outputs.valves).toBe(11);
  });
  it('joints 36: 8 runs × 2 ends, plus 10 spools × 2 welds', () => {
    expect(e.outputs.joints).toBe(36);
  });
  it('longest supply route 10 m (BIBS from either source); worst single failure loses 1 of 2', () => {
    expect(e.outputs.longest_m).toBe(10);
    expect([e.outputs.worstLost, e.outputs.worstShare]).toEqual([1, 50]);
  });
});

describe('architecture changes the outputs as worked by hand (sources aft only)', () => {
  const c = small();
  // Two compressors (x = 22 and 22.8), no bottle groups: the sources are redundant but all at the aft end.
  // With ONE compressor its own branch would cut off everything whatever the topology.
  it('spine: the main break between the consumers (x 5.5, 15) and the compressors (x 22) loses both', () => {
    const e = evaluate(c, opt({ compressors: 2, bottleGroups: 0 }));
    expect([e.outputs.worstLost, e.outputs.worstShare]).toEqual([2, 100]);
  });
  it('ring: one cycle, and no main break loses more than the consumer on its own branch', () => {
    const e = evaluate(c, opt({ topology: 'ring', compressors: 2, bottleGroups: 0 }));
    expect(valid(c, e)).toEqual([]);
    expect(cycles(e)).toBe(1);
    expect(e.outputs.worstLost).toBe(1);
  });
  it('radial, one compressor: pipe 31 m (1 + 9 + 18 + 3), 3 bulkhead crossings (C→A via B: 2; C→B: 1)', () => {
    const e = evaluate(c, opt({ topology: 'radial', bottleGroups: 0 }));
    expect(valid(c, e)).toEqual([]);
    expect(e.outputs.pipe_m).toBe(31);
    expect(e.outputs.bulkheadPen).toBe(3);
  });
  it('radial, two compressors: the manifold is the single worst element and loses both consumers', () => {
    const e = evaluate(c, opt({ topology: 'radial', compressors: 2, bottleGroups: 0 }));
    expect(e.outputs.worstLost).toBe(2);
    expect(e.resilience.worstElement).toBe('manifold MAN');
  });
  it('split with separation: two mains joined by one cross-connection, a tree of 11 nodes and 10 runs', () => {
    const e = evaluate(c, opt({ topology: 'split', compressors: 2, bottleGroups: 0, separation: true }));
    expect(valid(c, e)).toEqual([]);
    expect([e.outputs.nodes, e.outputs.connections, cycles(e)]).toEqual([11, 10, 0]);
  });
  it('bottle group outside the hull adds one hull penetration with its two valves', () => {
    const inside = evaluate(c, opt({}));
    const outside = evaluate(c, opt({ bottlesOutside: true }));
    expect(outside.outputs.hullPen - inside.outputs.hullPen).toBe(1);
    expect(outside.variant.nodes.find((n) => n.id === 'BG1')!.zone).toBe('CAS');
  });
});

describe('valve chests', () => {
  // The MBT blow line enters through compartment A, so it joins the same chest: main + 2 weapons + MBT blow.
  it('two weapons consumers and the fwd MBT blow share one chest in compartment A with 4 outlet valves', () => {
    const c = small();
    c.layout.items.push({ id: 'w', kind: 'weapons', x_m: 9, z_m: 4, side: 'C', count: 2 });
    const e = evaluate(c, opt({ grouping: 'chest' }));
    expect(valid(c, e)).toEqual([]);
    expect(e.variant.nodes.filter((n) => n.type === 'valve-chest').map((n) => n.id)).toEqual(['CH-A-C']);
    expect(e.parts.byPart.find((p) => p.part === 'Valve chest outlet valve')!.qty).toBe(4);
  });
});

describe('option set', () => {
  it('count = product of included values', () => {
    expect(enumerateOptions({ topology: ['spine', 'ring', 'split', 'radial'], compressors: [1, 2], bottleGroups: [2, 4], bottlesOutside: [false, true], separation: [true], grouping: ['direct', 'chest'], scale: [0.5, 1, 1.5] })).toHaveLength(4 * 2 * 2 * 2 * 1 * 2 * 3);
  });
  it('every option on the generic submarine is a valid design', () => {
    const c = defaultConcept();
    const vessel = conceptVessel(c.layout);
    for (const o of enumerateOptions(c.include)) {
      const e = evaluate(c, o, vessel);
      expect(validateProject({ ...emptyProject(), vessel, systems: [HP_SYSTEM], nodeTypes: CONCEPT_NODE_TYPES, variants: [e.variant] }), e.key).toEqual([]);
      expect(e.outputs.longest_m, e.key).not.toBeNull();
    }
  });
  it('non-dominated set: an option worse on both outputs is excluded', () => {
    const c = small();
    const a = evaluate(c, opt({}));
    const b = evaluate(c, opt({ topology: 'radial' }));
    const keep = nonDominated([a, b], 'pipe_m', 'bulkheadPen');
    expect(keep.has(a.key)).toBe(true);
    expect(keep.has(b.key)).toBe(false); // radial: longer pipe and more bulkhead crossings here
  });
});

describe('schema v3', () => {
  it('a project with a concept saves and loads unchanged', () => {
    const p = { ...emptyProject(), concept: defaultConcept() };
    const r = parseProject(serialiseProject(p));
    expect(r.ok && r.project).toEqual(p);
  });
});
