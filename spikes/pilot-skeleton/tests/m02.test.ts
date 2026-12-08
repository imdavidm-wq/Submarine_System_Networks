// AC-01. Expected values are independent of the code: [Rigterink2014] Fig. 5.8 node labels and Table 5.1
// (Edges 92 and 32 = 2 × connections), and hand counts of the HP air paper test (docs/modules/M02.md Q5).
import { describe, expect, it } from 'vitest';
import { loadExample } from '../app/examples';
import { runPlugin } from '../core/run';
import { M02, type M02Data } from '../plugins/M02/manifest';

const counts = async (key: 'meko' | 'hpAir', variant: string) =>
  (await runPlugin(M02, loadExample(key), variant)).data as M02Data;

describe('AC-01 M02-lite counts', () => {
  it('MEKO: 36 nodes, 46 connections', async () => {
    const d = await counts('meko', 'MEKO');
    expect(d.bySystem).toEqual([{ system: 'S-EL', nodes: 36, connections: 46 }]);
    expect(d.total).toEqual({ nodes: 36, connections: 46 });
  });
  it('Radial: 14 nodes, 16 connections', async () => {
    const d = await counts('meko', 'RADIAL');
    expect(d.total).toEqual({ nodes: 14, connections: 16 });
  });
  it('HP air A: S-HP 19/19, S-EL 3/2, S-HY 2/1, total 21/22', async () => {
    const d = await counts('hpAir', 'A');
    expect(d.bySystem).toEqual([
      { system: 'S-HP', nodes: 19, connections: 19 },
      { system: 'S-EL', nodes: 3, connections: 2 },
      { system: 'S-HY', nodes: 2, connections: 1 },
    ]);
    expect(d.total).toEqual({ nodes: 21, connections: 22 });
  });
});
