// M03. Expected values from algebra, not the code: energy of K_n = 2(n−1); star with n nodes = 2√(n−1);
// 4-cycle = 4 (eigenvalues 2, 0, 0, −2). P = 0 for a planar network by definition [Rigterink2014 §4.2].
import { describe, expect, it } from 'vitest';
import { simpleGraph } from '../core/graph';
import { complexity, graphEnergy } from '../plugins/M03/compute';

const g = (pairs: [number, number][]) => simpleGraph([], pairs.map(([a, b]) => ({ from: String(a), to: String(b) })));
const complete = (n: number) => { const o: [number, number][] = []; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) o.push([i, j]); return o; };

describe('graph energy', () => {
  it('K_n = 2(n − 1)', () => { for (const n of [3, 5, 8]) expect(graphEnergy(g(complete(n)))).toBeCloseTo(2 * (n - 1), 6); });
  it('star with n nodes = 2√(n − 1)', () => {
    const star: [number, number][] = Array.from({ length: 9 }, (_, i) => [0, i + 1]);
    expect(graphEnergy(g(star))).toBeCloseTo(2 * Math.sqrt(9), 6);
  });
  it('4-cycle = 4', () => expect(graphEnergy(g([[0, 1], [1, 2], [2, 3], [3, 0]]))).toBeCloseTo(4, 6));
});

const asInput = (pairs: [number, number][]) => ({
  nodes: [...new Set(pairs.flat())].map((i) => ({ id: String(i), type: 't', label: '', systems: [] })),
  edges: pairs.map(([a, b], i) => ({ id: `E${i}`, system: 'S', from: String(a), to: String(b), directed: false })),
});

describe('planarity complexity P', () => {
  it('planar network: P = 0 and Sinha C from hand values (C1 = n, C2 = 2m, C3 = E/n)', () => {
    const d = complexity(asInput([[0, 1], [1, 2], [2, 3], [3, 0]]), { randomSamples: 0 }, { 0: 1, 1: 1, 2: 1, 3: 1 });
    expect(d.planar).toBe(true);
    expect(d.P).toBe(0);
    expect(d.sinha).toMatchObject({ C1: 4, C2: 8, C3: 1, C: 12 });
  });
  it('two communities, one K5 and one 5-cycle, joined by one link: P = 1/2', () => {
    const k5 = complete(5);
    const ring: [number, number][] = [[10, 11], [11, 12], [12, 13], [13, 14], [14, 10]];
    const membership = Object.fromEntries([0, 1, 2, 3, 4].map((i) => [String(i), 1]).concat([10, 11, 12, 13, 14].map((i) => [String(i), 2])));
    const d = complexity(asInput([...k5, ...ring, [0, 10]]), { randomSamples: 0 }, membership);
    expect(d.planar).toBe(false);
    expect([d.K, d.C, d.P]).toEqual([1, 2, 0.5]);
    expect(d.nonPlanarNodes.sort()).toEqual(['0', '1', '2', '3', '4']);
  });
});
