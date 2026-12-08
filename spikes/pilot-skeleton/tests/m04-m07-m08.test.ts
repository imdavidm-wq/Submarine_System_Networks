// Expected values are hand counts: paper test findings (A → B) and hand-applied rules.
import { describe, expect, it } from 'vitest';
import { loadExample } from '../app/examples';
import { projectReads } from '../core/run';
import type { DesignInput } from '../core/plugin';
import { diff } from '../plugins/M04/manifest';
import { M08 } from '../plugins/M08/manifest';
import { expandParts, type PartRule } from '../plugins/M07/manifest';

describe('M04 change list, HP air A → B (findings.md: BO-A moved, HV-BOA removed, E09/E10 changed)', () => {
  it('matches by id and by (system, endpoints)', () => {
    const p = loadExample('hpAir');
    const r = (id: string) => projectReads(p, p.variants.find((v) => v.id === id)!, ['nodes', 'edges']);
    const d = diff('A', r('A'), 'B', r('B'));
    expect(d.nodesAdded).toEqual([]);
    expect(d.nodesRemoved).toEqual(['HV-BOA']);
    expect(d.rezoned).toEqual([{ id: 'BO-A', from: 'Z-CAS/D1', to: 'Z-MC/D2' }]);
    expect(d.connectionsAdded).toEqual(['S-HP: BO-A – J-AP']); // undirected in the source file
    expect(d.connectionsRemoved).toEqual(['S-HP: BO-A – HV-BOA', 'S-HP: HV-BOA – J-AP']);
    expect(d.matchedNodes).toBe(20);
  });
  it('MEKO vs radial share no nodes', () => {
    const p = loadExample('meko');
    const r = (id: string) => projectReads(p, p.variants.find((v) => v.id === id)!, ['nodes', 'edges']);
    expect(diff('MEKO', r('MEKO'), 'RADIAL', r('RADIAL')).matchedNodes).toBe(0);
  });
});

describe('M07 rules applied by hand', () => {
  // Two nodes (hull valve, user) joined by one 13 m air run that crosses a pressure hull.
  const input: DesignInput = {
    systems: [{ id: 'S-HP', code: 'HP', name: 'HP air', commodity: 'air' }],
    nodeTypes: [{ id: 'hv', name: 'HV', category: 'hull-valve' }, { id: 'u', name: 'U', category: 'user' }, { id: 'x', name: 'X', category: 'terminal' }],
    nodes: [
      { id: 'HV', type: 'hv', label: '', systems: ['S-HP'] },
      { id: 'U', type: 'u', label: '', systems: ['S-HP'] },
      { id: 'T', type: 'x', label: '', systems: ['S-HP'] },
    ],
    edges: [{ id: 'E1', system: 'S-HP', from: 'HV', to: 'U', directed: false }],
  };
  const rules: PartRule[] = [
    { id: 'A', on: 'node', category: 'hull-valve', part: 'Hull valve', per: 'item', qty: 1, kind: 'item' },
    { id: 'B', on: 'end', category: '*', commodity: '*', part: 'End joint', per: 'item', qty: 1, kind: 'joint' },
    { id: 'C', on: 'run', commodity: 'air', sizeBand: '*', part: 'Spool', per: 'spool', qty: 1, kind: 'item' },
    { id: 'D', on: 'run', commodity: 'air', sizeBand: '*', part: 'Support', per: 'metre', qty: 0.5, kind: 'item' },
    { id: 'E', on: 'crossing', type: 'pressure-hull', part: 'Hull fitting', per: 'item', qty: 1, kind: 'item' },
  ];
  it('13 m with 6 m spools → 3 spools; 6.5 supports; 2 end joints; 1 hull valve; 1 hull fitting; T unmatched', () => {
    const d = expandParts(input, { rules, spoolLength_m: 6 }, [{ edge: 'E1', boundary: 'B1', type: 'pressure-hull' }], [{ id: 'E1', length: 13 }]);
    const q = Object.fromEntries(d.byPart.map((b) => [b.part, b.qty]));
    expect(q).toEqual({ 'Hull valve': 1, 'End joint': 2, Spool: 3, Support: 6.5, 'Hull fitting': 1 });
    expect(d.totals).toEqual({ items: 11.5, joints: 2, length_m: 0, valves: 0 });
    expect(d.unmatchedNodes).toEqual(['U', 'T']);
    expect(d.lines.find((l) => l.part === 'Hull fitting')).toMatchObject({ rule: 'E', item: 'E1@B1' });
  });
  it('unknown length → one spool, flagged', () => {
    const d = expandParts(input, { rules, spoolLength_m: 6 }, [], [{ id: 'E1', length: null }]);
    expect(d.byPart.find((b) => b.part === 'Spool')!.qty).toBe(1);
    expect(d.unknownLengthRuns).toEqual(['E1']);
  });
});

describe('M08 relative indicators (hand calculation)', () => {
  it('B vs A: items 120 %, joints 50 %, penetrations 100 %, length 150 %; composite (equal weights) 105 %', () => {
    const input = { variants: [{ id: 'A', label: 'A', design: {} }, { id: 'B', label: 'B', design: {} }] };
    const deps = {
      M07: { A: { totals: { items: 10, joints: 4 } }, B: { totals: { items: 12, joints: 2 } } },
      M06: { A: { penetrations: 3 }, B: { penetrations: 3 } },
      M11: { A: { total: 100 }, B: { total: 150 } },
    };
    const d = M08.computeProject(input, { baseline: '', weights: { items: 1, joints: 1, penetrations: 1, length_m: 1 } }, deps);
    expect(d.rows[1]!.relative).toEqual({ items: 120, joints: 50, penetrations: 100, length_m: 150 });
    expect(d.rows[1]!.composite).toBe(105);
    expect(d.rows[0]!.composite).toBe(100);
  });
});
