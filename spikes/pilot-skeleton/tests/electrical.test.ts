// Electrical distribution preset (INVENTED example). Hand-worked values use the small layout below and the
// starter rules in plugins/M07/electrical-rules.ts.
import { describe, expect, it } from 'vitest';
import { enumerateOptions, evaluate, outLabel } from '../app/concept/evaluate';
import { components, simpleGraph } from '../core/graph';
import type { ArchOption, Concept, EquipmentType } from '../model/concept';
import { termsOf } from '../model/concept';
import { emptyProject } from '../model/file';
import { defaultConcept } from '../model/presets';
import { validateProject } from '../model/validate';
import { conceptVessel, nodeTypesOf, systemOf } from '../plugins/M10/generate';

const valid = (c: Concept, v: ReturnType<typeof evaluate>['variant']) =>
  validateProject({ ...emptyProject(), vessel: conceptVessel(c.layout), systems: [systemOf(c.system)], nodeTypes: nodeTypesOf(c.library, termsOf(c.system)), variants: [v] });
const opt = (o: Partial<ArchOption> = {}): ArchOption => ({ topology: 'spine', grouping: 'direct', conversion: 'central', vitalSupply: 'shared', scale: 1, ...o });

describe('electrical preset on the generic boat', () => {
  const c = defaultConcept('electrical');
  it('all 32 options are valid, connected designs', () => {
    const opts = enumerateOptions(c.include);
    expect(opts).toHaveLength(32);
    for (const o of opts) {
      const e = evaluate(c, o);
      expect(valid(c, e.variant), e.key).toEqual([]);
      expect(components(simpleGraph(e.variant.nodes.map((n) => n.id), e.variant.edges)).length, e.key).toBe(1);
    }
  });
  it('uses the electrical words: transformers/converters, boards, breakers, cable', () => {
    const e = evaluate(c, opt({ grouping: 'chest' }));
    expect(e.variant.nodes.some((n) => n.label === 'Transformer/converter 440→24 V')).toBe(true);
    expect(e.variant.nodes.some((n) => n.label.startsWith('Distribution board'))).toBe(true);
    expect(outLabel('valves', termsOf(c.system))).toBe('Breakers');
    expect(outLabel('pipe_m', termsOf(c.system))).toBe('Cable length');
  });
  it('emergency lighting (storage only) is fed from the battery and survives all sources lost', () => {
    const e = evaluate(c, opt());
    const em = e.variant.nodes.filter((n) => n.type === 'emergency-lighting').map((n) => n.id);
    expect(em).toHaveLength(5);
    expect(e.resilience.allSourcesLost.filter((x) => em.includes(x))).toEqual([]);
  });
  it('the cable-per-metre rule equals the total cable length', () => {
    const e = evaluate(c, opt());
    expect(e.parts.byPart.find((p) => p.part === 'Cable')!.qty).toBeCloseTo(e.outputs.pipe_m, 0);
  });
});

describe('small hand case', () => {
  // One generator at x 22 (C); a 115 V consumer at x 10 (A) and a 24 V consumer at x 15 (B). Spine, central conversion.
  const LIB: EquipmentType[] = [
    { type: 'gen', label: 'Generator', category: 'source', level: 440, interfaces: [], letter: 'G', colour: '#00f' },
    { type: 'l115', label: '115 V load', category: 'consumer', level: 115, criticality: 'important', demand: 10, interfaces: [], letter: 'L', colour: '#00f' },
    { type: 'l24', label: '24 V load', category: 'consumer', level: 24, criticality: 'important', demand: 1, interfaces: [], letter: 'N', colour: '#00f' },
  ];
  const base = defaultConcept('electrical');
  const c: Concept = {
    ...base, library: LIB,
    layout: {
      length_m: 30, diameter_m: 6, hullStart_m: 5, hullEnd_m: 25, casing: { x0_m: 6, x1_m: 24, height_m: 1.5 },
      compartments: [{ id: 'A', name: 'A', x0_m: 5, x1_m: 12 }, { id: 'B', name: 'B', x0_m: 12, x1_m: 19 }, { id: 'C', name: 'C', x0_m: 19, x1_m: 25 }],
      decks: [{ id: 'D', name: 'Deck', z_m: 3 }],
      items: [
        { id: 'g', type: 'gen', x_m: 22, z_m: 1, side: 'C', count: 1 },
        { id: 'a', type: 'l115', x_m: 10, z_m: 4, side: 'C', count: 1 },
        { id: 'b', type: 'l24', x_m: 15, z_m: 4, side: 'C', count: 1 },
      ],
    },
  };
  it('two converters, one per level (115 V and 24 V)', () => {
    const e = evaluate(c, opt());
    expect(e.generated.conversions.map((x) => x.level).sort((a, b) => b - a)).toEqual([115, 24]);
  });
  it('breakers = 1 generator + 2 × 2 converter (in and out) + 2 consumer isolators + 3 branch taps (gen, 2 converters) = 10', () => {
    expect(evaluate(c, opt()).outputs.valves).toBe(10);
  });
});
