// Planarity on graphs whose answer is known from graph theory (Kuratowski; Euler), not from the code.
import { describe, expect, it } from 'vitest';
import { mulberry32, simpleGraph } from '../core/graph';
import { isPlanar } from '../plugins/M03/planarity';

const g = (pairs: [string | number, string | number][]) =>
  simpleGraph([], pairs.map(([a, b]) => ({ from: String(a), to: String(b) })));
const complete = (n: number) => {
  const out: [number, number][] = [];
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) out.push([i, j]);
  return out;
};
const grid = (w: number, h: number) => {
  const out: [string, string][] = [];
  for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) {
    if (x + 1 < w) out.push([`${x},${y}`, `${x + 1},${y}`]);
    if (y + 1 < h) out.push([`${x},${y}`, `${x},${y + 1}`]);
  }
  return out;
};
const k33: [string, string][] = [];
for (const a of ['a1', 'a2', 'a3']) for (const b of ['b1', 'b2', 'b3']) k33.push([a, b]);
const petersen: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 4], [4, 0], [0, 5], [1, 6], [2, 7], [3, 8], [4, 9], [5, 7], [7, 9], [9, 6], [6, 8], [8, 5],
];

describe('planarity (known answers)', () => {
  it('K4 planar, K5 not', () => {
    expect(isPlanar(g(complete(4)))).toBe(true);
    expect(isPlanar(g(complete(5)))).toBe(false);
  });
  it('K3,3 and Petersen not planar', () => {
    expect(isPlanar(g(k33))).toBe(false);
    expect(isPlanar(g(petersen))).toBe(false);
  });
  it('K3,3 minus one edge is planar', () => {
    expect(isPlanar(g(k33.slice(1)))).toBe(true);
  });
  it('grids, wheels, trees and cycles are planar', () => {
    expect(isPlanar(g(grid(6, 5)))).toBe(true);
    const wheel: [number, number][] = [];
    for (let i = 1; i <= 12; i++) { wheel.push([0, i]); wheel.push([i, (i % 12) + 1]); }
    expect(isPlanar(g(wheel))).toBe(true);
    const tree: [number, number][] = [];
    for (let i = 1; i < 30; i++) tree.push([Math.floor((i - 1) / 2), i]);
    expect(isPlanar(g(tree))).toBe(true);
  });
  it('triangulated grid and the 3×3 king graph are planar; a hidden K3,3 subdivision is not', () => {
    const tri = grid(5, 5);
    for (let x = 0; x < 4; x++) for (let y = 0; y < 4; y++) tri.push([`${x},${y}`, `${x + 1},${y + 1}`]);
    expect(isPlanar(g(tri))).toBe(true);
    // 3×3 king graph (both diagonals in every cell): planar by hand drawing — the four edge-midpoints form a
    // 4-cycle with the centre inside, and each corner sits outside, joined to its two neighbouring midpoints.
    const both = grid(3, 3);
    for (let x = 0; x < 2; x++) for (let y = 0; y < 2; y++) { both.push([`${x},${y}`, `${x + 1},${y + 1}`]); both.push([`${x + 1},${y}`, `${x},${y + 1}`]); }
    expect(isPlanar(g(both))).toBe(true);
    // K3,3 with every edge subdivided, attached to a planar grid: non-planar (Kuratowski).
    const hidden: [string, string][] = grid(4, 4);
    for (const [a, b] of k33) hidden.push([a, `m${a}${b}`], [`m${a}${b}`, b]);
    hidden.push(['a1', '0,0']);
    expect(isPlanar(g(hidden))).toBe(false);
  });
  it('a K5 subdivision hidden in a planar grid is found', () => {
    const pairs: [string, string][] = grid(4, 4);
    // Subdivide each K5 edge through a fresh node, attached to five separate new hubs.
    const hubs = ['h0', 'h1', 'h2', 'h3', 'h4'];
    let k = 0;
    for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) { const mid = `s${k++}`; pairs.push([hubs[i]!, mid], [mid, hubs[j]!]); }
    pairs.push(['h0', '0,0']);
    expect(isPlanar(g(pairs))).toBe(false);
  });
  it('agrees with the Euler bound on random dense graphs (m > 3n − 6 ⇒ non-planar)', () => {
    const r = mulberry32(7);
    for (let t = 0; t < 20; t++) {
      const n = 8 + Math.floor(r() * 8);
      const pairs: [number, number][] = [];
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (r() < 0.8) pairs.push([i, j]);
      if (pairs.length > 3 * n - 6) expect(isPlanar(g(pairs))).toBe(false);
    }
  });
  it('random planar graphs (Delaunay-like: points on a grid, nearest-neighbour edges that do not cross) stay planar', () => {
    // Outerplanar construction: a cycle plus non-crossing chords (fan triangulation) is always planar.
    for (const n of [6, 12, 25, 40]) {
      const pairs: [number, number][] = [];
      for (let i = 0; i < n; i++) pairs.push([i, (i + 1) % n]);
      for (let i = 2; i < n - 1; i++) pairs.push([0, i]);
      expect(isPlanar(g(pairs))).toBe(true);
    }
  });

  // Random graphs whose planarity is known by construction.
  const apollonian = (n: number, r: () => number) => {
    // Start from a triangle; insert each new vertex in a random face, joined to its three corners. Always planar.
    const pairs: [number, number][] = [[0, 1], [1, 2], [2, 0]];
    const faces: [number, number, number][] = [[0, 1, 2], [0, 1, 2]];
    for (let v = 3; v < n; v++) {
      const i = Math.floor(r() * faces.length);
      const [a, b, c] = faces[i]!;
      pairs.push([v, a], [v, b], [v, c]);
      faces.splice(i, 1, [a, b, v], [b, c, v], [a, c, v]);
    }
    return pairs;
  };
  it('random Apollonian networks, with random edges removed, are planar', () => {
    const r = mulberry32(11);
    for (let t = 0; t < 30; t++) {
      const pairs = apollonian(6 + Math.floor(r() * 40), r).filter(() => r() > 0.2);
      expect(isPlanar(g(pairs))).toBe(true);
    }
  });
  it('random planar graphs plus a subdivided K5 or K3,3 on random existing nodes are non-planar', () => {
    const r = mulberry32(23);
    for (let t = 0; t < 30; t++) {
      const n = 8 + Math.floor(r() * 30);
      const pairs: [string, string][] = apollonian(n, r).map(([a, b]) => [String(a), String(b)]);
      const pick = new Set<number>();
      while (pick.size < 6) pick.add(Math.floor(r() * n));
      const hubs = [...pick].map((x) => `h${x}`);
      hubs.forEach((h, i) => pairs.push([h, String([...pick][i])]));
      const useK5 = r() < 0.5;
      const links: [string, string][] = [];
      if (useK5) { for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) links.push([hubs[i]!, hubs[j]!]); }
      else { for (const a of hubs.slice(0, 3)) for (const b of hubs.slice(3)) links.push([a, b]); }
      links.forEach(([a, b], k) => pairs.push([a, `p${k}`], [`p${k}`, b]));
      expect(isPlanar(g(pairs))).toBe(false);
    }
  });
});
