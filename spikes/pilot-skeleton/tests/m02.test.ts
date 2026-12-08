// AC-01 and M02 full. Expected values are independent of the code: [Rigterink2014] Fig. 5.8 node labels and
// Table 5.1 (Edges, diameter and betweenness are 2 × ours; docs/modules/M02.md F5), and hand counts of the
// HP air paper test (docs/modules/M02.md Q5).
import { describe, expect, it } from 'vitest';
import { loadExample } from '../app/examples';
import { runPlugin } from '../core/run';
import { M02, type M02Data } from '../plugins/M02/manifest';

const run = async (key: 'meko' | 'hpAir', variant: string) =>
  (await runPlugin(M02, loadExample(key), variant)).data as M02Data;

describe('AC-01 counts', () => {
  it('MEKO: 36 nodes, 46 connections', async () => {
    const d = await run('meko', 'MEKO');
    expect(d.bySystem.map((s) => [s.system, s.nodes, s.connections])).toEqual([['S-EL', 36, 46]]);
    expect(d.total).toEqual({ nodes: 36, connections: 46 });
  });
  it('Radial: 14 nodes, 16 connections', async () => {
    expect((await run('meko', 'RADIAL')).total).toEqual({ nodes: 14, connections: 16 });
  });
  it('HP air A: S-HP 19/19, S-EL 3/2, S-HY 2/1, total 21/22', async () => {
    const d = await run('hpAir', 'A');
    expect(d.bySystem.map((s) => [s.system, s.nodes, s.connections])).toEqual([['S-HP', 19, 19], ['S-EL', 3, 2], ['S-HY', 2, 1]]);
    expect(d.total).toEqual({ nodes: 21, connections: 22 });
  });
});

describe('Rigterink (2014) Table 5.1', () => {
  it('MEKO: density, average degree, diameter, betweenness; communities within ±1, Q within ±0.05', async () => {
    const d = await run('meko', 'MEKO');
    expect(d.whole.avgDegree.toFixed(3)).toBe('2.556');
    expect(d.whole.density.toFixed(3)).toBe('0.073');
    expect(d.rigterink).toEqual({ edges: 92, diameter: 26, maxBetweenness: 317.98, meanBetweenness: 147.33 });
    const c = d.whole.communities!;
    expect(Math.abs(c.count - 5)).toBeLessThanOrEqual(1);
    expect(Math.abs(c.q - 0.598)).toBeLessThanOrEqual(0.05);
    expect(c.runs).toBe(50);
  });
  it('Radial: exact, including 4 communities and Q 0.367', async () => {
    const d = await run('meko', 'RADIAL');
    expect(d.whole.avgDegree.toFixed(3)).toBe('2.286');
    expect(d.whole.density.toFixed(3)).toBe('0.176');
    expect(d.rigterink).toEqual({ edges: 32, diameter: 8, maxBetweenness: 76, meanBetweenness: 17 });
    expect(d.whole.communities!.count).toBe(4);
    expect(d.whole.communities!.q.toFixed(3)).toBe('0.367');
  });
  it('same settings give the same answer', async () => {
    expect((await run('meko', 'MEKO')).whole.communities).toEqual((await run('meko', 'MEKO')).whole.communities);
  });
});
