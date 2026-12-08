import { describe, expect, it } from 'vitest';
import type { DesignInput } from '../core/plugin';
import { emptyProject } from '../model/file';
import { loadExample } from '../app/examples';
import { runChecks } from '../plugins/M01/checks';
import { csvToCommands, importCsvFiles, parseCsv } from '../plugins/M01/csv';
import { layout } from '../plugins/M01/layout';
import zonesCsv from '../examples/meko-1-zones.csv?raw';
import boundariesCsv from '../examples/meko-2-boundaries.csv?raw';
import nodesCsv from '../examples/meko-3-nodes.csv?raw';
import edgesCsv from '../examples/meko-4-edges.csv?raw';

type Full = Required<Pick<DesignInput, 'vessel' | 'systems' | 'nodeTypes'>> & {
  nodes: NonNullable<DesignInput['nodes']>[number][];
  edges: NonNullable<DesignInput['edges']>[number][];
};

// A small clean network, hand-built: three zones in a row on one deck, one hull valve on bulkhead B12.
const clean = (): Full => ({
  vessel: {
    decks: [{ id: 'D1', name: '1 deck', order: 1 }, { id: 'D2', name: '2 deck', order: 2 }],
    zones: [
      { id: 'Z1', name: 'Z1', deck: 'D1', longitudinalOrder: 1, side: 'C' },
      { id: 'Z2', name: 'Z2', deck: 'D1', longitudinalOrder: 2, side: 'C' },
      { id: 'Z3', name: 'Z3', deck: 'D1', longitudinalOrder: 3, side: 'C' },
    ],
    boundaries: [
      { id: 'B12', between: ['Z1', 'Z2'], type: 'main-wt-bulkhead' },
      { id: 'B23', between: ['Z2', 'Z3'], type: 'main-wt-bulkhead' },
    ],
  },
  systems: [{ id: 'S-A', code: 'A', name: 'A', commodity: 'air' }],
  nodeTypes: [{ id: 't', name: 'Junction', category: 'junction' }, { id: 'hv', name: 'Hull valve', category: 'hull-valve' }],
  nodes: [
    { id: 'N1', type: 't', label: 'N1', systems: ['S-A'], zone: 'Z1', deck: 'D1' },
    { id: 'N2', type: 't', label: 'N2', systems: ['S-A'], zone: 'Z2', deck: 'D1' },
    { id: 'N3', type: 't', label: 'N3', systems: ['S-A'], zone: 'Z3', deck: 'D1' },
    { id: 'HV', type: 'hv', label: 'HV', systems: ['S-A'], zone: 'Z1', deck: 'D1', boundary: 'B12' },
  ],
  edges: [
    { id: 'E1', system: 'S-A', from: 'N1', to: 'N2', directed: false },
    { id: 'E2', system: 'S-A', from: 'N2', to: 'N3', directed: false },
    { id: 'E3', system: 'S-A', from: 'N1', to: 'HV', directed: false },
  ],
});

describe('AC-09 M01-lite checks on seeded errors', () => {
  it('clean network: no findings', () => {
    expect(runChecks(clean())).toEqual([]);
  });

  it('one seeded fault per rule: each flagged exactly once, nothing else', () => {
    const d = clean();
    d.edges.push({ id: 'E9', system: 'S-A', from: 'N3', to: 'NX', directed: false });               // C01
    d.nodes.push({ id: 'N4', type: 't', label: 'N4', systems: [], zone: 'Z3', deck: 'D1' });        // C02
    d.edges.push({ id: 'E4', system: 'S-A', from: 'N3', to: 'N4', directed: false });
    d.nodes.push({ id: 'N5', type: 't', label: 'N5', systems: ['S-A'], zone: 'Z2', deck: 'D2' });   // C03
    d.edges.push({ id: 'E5', system: 'S-A', from: 'N2', to: 'N5', directed: false });
    d.nodes.push({ id: 'N6', type: 't', label: 'N6', systems: ['S-A'], zone: 'Z3', deck: 'D1' });   // C04
    d.edges.push({ id: 'E6', system: 'S-A', from: 'N1', to: 'N3', directed: false });               // C05
    d.nodes.push({ id: 'HV2', type: 'hv', label: 'HV2', systems: ['S-A'], zone: 'Z1', deck: 'D1', boundary: 'B23' }); // C06
    d.edges.push({ id: 'E7', system: 'S-A', from: 'HV2', to: 'N1', directed: false });

    const got = runChecks(d).map((f) => [f.rule, f.ref]);
    expect(got.sort()).toEqual([
      ['C01', 'E9'], ['C02', 'N4'], ['C03', 'N5'], ['C04', 'N6'], ['C05', 'E6'], ['C06', 'HV2'],
    ]);
  });

  it('a "via" route silences C05', () => {
    const d = clean();
    d.edges.push({ id: 'E6', system: 'S-A', from: 'N1', to: 'N3', directed: false, via: ['Z2'] });
    expect(runChecks(d)).toEqual([]);
  });
});

describe('CSV (RFC 4180)', () => {
  it('quoted comma, doubled quote, embedded line break, CRLF and LF', () => {
    const text = 'id,label\r\nA,"x, y"\r\nB,"say ""hi"""\nC,"two\r\nlines"\r\n';
    expect(parseCsv(text)).toEqual([['id', 'label'], ['A', 'x, y'], ['B', 'say "hi"'], ['C', 'two\r\nlines']]);
  });
  it('errors name file, row and column', () => {
    const p = emptyProject();
    const noSystem = csvToCommands('edges.csv', 'id,from,to\r\nE1,N1,N2\r\n', p, 'A');
    expect(!noSystem.ok && noSystem.errors[0]).toEqual({ path: 'edges.csv, row 1, column system', message: 'missing required column "system"' });
    const badDirected = csvToCommands('edges.csv', 'id,system,from,to,directed\r\nE1,S-A,N1,N2,maybe\r\n', p, 'A');
    expect(!badDirected.ok && badDirected.errors[0]?.path).toBe('edges.csv, row 2, column directed');
  });
});

describe('MEKO entered by CSV into a new project (AC-01, AC-11)', () => {
  const files = [
    { name: 'meko-4-edges.csv', text: edgesCsv }, { name: 'meko-3-nodes.csv', text: nodesCsv },
    { name: 'meko-1-zones.csv', text: zonesCsv }, { name: 'meko-2-boundaries.csv', text: boundariesCsv },
  ];
  it('imports in table order and matches the JSON fixture', () => {
    const r = importCsvFiles(emptyProject(), 'A', files);
    if (!r.ok) throw new Error(JSON.stringify(r.errors));
    const v = r.project.variants[0]!;
    expect(v.nodes).toHaveLength(36);
    expect(v.edges).toHaveLength(46);
    const meko = loadExample('meko').variants.find((x) => x.id === 'MEKO')!;
    const pairs = (es: typeof v.edges) => es.map((e) => [e.from, e.to].sort().join('-')).sort();
    expect(pairs(v.edges)).toEqual(pairs(meko.edges));
    expect(v.nodes.map((n) => [n.id, n.zone, n.deck, n.side])).toEqual(meko.nodes.map((n) => [n.id, n.zone, n.deck, n.side]));
  });
  it('an edge to a missing node is refused by the core, naming it', () => {
    const r = importCsvFiles(emptyProject(), 'A', [
      ...files.slice(1),
      { name: 'meko-4-edges.csv', text: edgesCsv.replace('M24', 'M99') },
    ]);
    expect(!r.ok && r.errors.some((e) => /unknown node "M99"/.test(e.message))).toBe(true);
  });
});

describe('Layout', () => {
  it('MEKO: every node placed, port mains above load centres above starboard mains', () => {
    const p = loadExample('meko');
    const v = p.variants.find((x) => x.id === 'MEKO')!;
    const l = layout({ vessel: p.vessel, nodes: v.nodes, edges: v.edges });
    expect(l.pos.size).toBe(36);
    for (const xy of l.pos.values()) expect(Number.isFinite(xy.x) && Number.isFinite(xy.y)).toBe(true);
    expect(l.pos.get('M01')!.y).toBeLessThan(l.pos.get('M13')!.y);
    expect(l.pos.get('M13')!.y).toBeLessThan(l.pos.get('M25')!.y);
    expect(l.unplacedTop).toBeNull();
  });
  it('radial: all nodes in the unplaced band', () => {
    const p = loadExample('meko');
    const v = p.variants.find((x) => x.id === 'RADIAL')!;
    const l = layout({ vessel: p.vessel, nodes: v.nodes, edges: v.edges });
    expect(l.pos.size).toBe(14);
    expect(l.unplacedTop).not.toBeNull();
  });
});
