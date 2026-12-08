// Expected values are hand counts from docs/paper-test/findings.md and hand calculations, not code output.
import { describe, expect, it } from 'vitest';
import { loadExample } from '../app/examples';
import { projectReads } from '../core/run';
import { coupling } from '../plugins/M05/manifest';
import { crossings } from '../plugins/M06/manifest';
import { runLengths } from '../plugins/M11/manifest';
import type { DesignInput } from '../core/plugin';

const hp = (variant: 'A' | 'B') => {
  const p = loadExample('hpAir');
  return projectReads(p, p.variants.find((v) => v.id === variant)!, ['vessel', 'systems', 'nodeTypes', 'nodes', 'edges', 'interfaces']);
};

describe('M06 crossings (paper test hand counts, findings.md)', () => {
  it('HP air A: 6 main watertight bulkhead crossings (E06 ×2, E07 ×2, E12, E16), 3 pressure hull (E10, E15, E17)', () => {
    const d = crossings(hp('A'));
    expect(d.byType['main-wt-bulkhead']).toBe(6);
    expect(d.byType['pressure-hull']).toBe(3);
    expect(d.crossings.filter((c) => c.type === 'main-wt-bulkhead').map((c) => c.edge).sort()).toEqual(['E06', 'E06', 'E07', 'E07', 'E12', 'E16']);
    expect(d.crossings.filter((c) => c.type === 'pressure-hull').map((c) => [c.edge, c.fitting]).sort()).toEqual([['E10', 'HV-BOA'], ['E15', 'HV-EBF'], ['E17', 'HV-EBA']]);
    expect(d.unknownRoutes).toEqual([]);
    expect(d.penetrations).toBe(9);
  });
  it('HP air B: 6 and 2', () => {
    const d = crossings(hp('B'));
    expect([d.byType['main-wt-bulkhead'], d.byType['pressure-hull']]).toEqual([6, 2]);
  });
  it('without the via route, E06 and E07 are reported as route unknown', () => {
    const p = loadExample('hpAir', { raw: true });
    const d = crossings(projectReads(p, p.variants[0]!, ['vessel', 'nodes', 'edges']));
    expect(d.unknownRoutes.map((u) => u.edge).sort()).toEqual(['E06', 'E07']);
    expect(d.byType['main-wt-bulkhead']).toBe(2);
  });
});

describe('M05 coupling (HP air A, hand counts)', () => {
  it('shared nodes: S-HP×S-EL = 2 (compressors), S-HP×S-HY = 1 (HYTU), S-EL×S-HY = 0; diagonal = system sizes', () => {
    const d = coupling(hp('A'));
    expect(d.systems).toEqual(['S-HP', 'S-EL', 'S-HY']);
    expect(d.shared).toEqual([[19, 2, 1], [2, 3, 0], [1, 0, 2]]);
    expect(d.sharedNodes.map((n) => n.id).sort()).toEqual(['CMP-P', 'CMP-S', 'HYTU']);
  });
  it('S-HP nodes by zone: MC 8, FC 5, CC 2, CAS 1, MBTF 1, AC 1, MBTA 1', () => {
    const d = coupling(hp('A'));
    const row = Object.fromEntries(d.zones.map((z, i) => [z, d.byZone[0]![i]]));
    expect(row).toEqual({ 'Z-MBTF': 1, 'Z-FC': 5, 'Z-CC': 2, 'Z-MC': 8, 'Z-CAS': 1, 'Z-AC': 1, 'Z-MBTA': 1 });
    expect(d.hotspots[0]).toMatchObject({ zone: 'Z-MC', systems: 3 });
  });
});

describe('M11 run lengths (hand calculation, L = 10 m, H = 2.5 m, offset 3 m)', () => {
  const input: DesignInput = {
    vessel: {
      decks: [{ id: 'D1', name: '1', order: 1 }],
      zones: [1, 2, 3].map((i) => ({ id: `Z${i}`, name: `Z${i}`, deck: 'D1', longitudinalOrder: i, side: 'C' as const })),
      boundaries: [],
    },
    nodes: [
      { id: 'N1', type: 't', label: '', systems: [], zone: 'Z1', side: 'P' },
      { id: 'N2', type: 't', label: '', systems: [], zone: 'Z2' },
      { id: 'N3', type: 't', label: '', systems: [], zone: 'Z3' },
      { id: 'N4', type: 't', label: '', systems: [], zone: 'Z3' },
      { id: 'N5', type: 't', label: '', systems: [] },
    ],
    edges: [
      { id: 'A', system: 'S', from: 'N2', to: 'N3', directed: false, via: [] },
      { id: 'B', system: 'S', from: 'N1', to: 'N2', directed: false },
      { id: 'C', system: 'S', from: 'N3', to: 'N4', directed: false },
      { id: 'D', system: 'S', from: 'N1', to: 'N3', directed: false, attrs: { length_m: 7 } },
      { id: 'E', system: 'S', from: 'N4', to: 'N5', directed: false },
    ],
  };
  it('Z2→Z3 = 10; Z1 port → Z2 centre = 10 + 3 = 13; same zone = allowance 3; given 7; unplaced unknown', () => {
    const d = runLengths(input, {}, null);
    expect(d.edges.map((e) => [e.id, e.length, e.source])).toEqual([
      ['A', 10, 'estimated'], ['B', 13, 'estimated'], ['C', 3, 'estimated'], ['D', 7, 'given'], ['E', null, 'unknown'],
    ]);
    expect(d.bySystem[0]).toEqual({ system: 'S', total: 33, given: 7, estimated: 26, unknown: 1 });
  });
  it('via adds the intermediate zone centre: N1(port, Z1) → Z2 → N3 = 10 + 3 + 10 = 23', () => {
    const d = runLengths({ ...input, edges: [{ id: 'V', system: 'S', from: 'N1', to: 'N3', directed: false, via: ['Z2'] }] }, {}, null);
    expect(d.edges[0]!.length).toBe(23);
  });
});
