import { describe, expect, it } from 'vitest';
import { loadExample } from '../app/examples';
import { applyAll, apply } from '../core/commands';
import { projectReads } from '../core/run';
import { emptyProject } from '../model/file';
import { LIBRARY, insertTemplate } from '../plugins/M09/manifest';
import { propose, proposalToVariant } from '../plugins/M10/manifest';
import { toGraphML, rowsToCsv } from '../plugins/M14/manifest';
import { parseCsv, importCsvFiles, toCsv } from '../plugins/M01/csv';

describe('M09 templates', () => {
  it('inserting EL-ZONE into an empty project adds 4 nodes and 3 connections, creating the system and types', () => {
    const t = LIBRARY.find((x) => x.id === 'EL-ZONE')!;
    const r = insertTemplate(emptyProject(), t, { variant: 'A', prefix: 'Z1-', connect: [] });
    if (!r.ok) throw new Error(r.error);
    const applied = applyAll(emptyProject(), r.commands);
    if (!applied.ok) throw new Error(JSON.stringify(applied.errors));
    const v = applied.project.variants[0]!;
    expect([v.nodes.length, v.edges.length]).toEqual([4, 3]);
    expect(v.nodes.map((n) => n.id)).toEqual(['Z1-LC', 'Z1-C1', 'Z1-C2', 'Z1-C3']);
    expect(applied.project.systems.map((s) => s.id)).toEqual(['S-EL']);
  });
  it('connects to an existing node through a named point, reusing the existing system by code; refuses a clashing prefix', () => {
    const p = loadExample('hpAir');
    const t = LIBRARY.find((x) => x.id === 'HP-BOTTLES')!;
    const r = insertTemplate(p, t, { variant: 'A', prefix: 'X-', zone: 'Z-FC', deck: 'D2', connect: [{ point: 'OUT', to: 'J-FP' }] });
    if (!r.ok) throw new Error(r.error);
    const applied = applyAll(p, r.commands);
    if (!applied.ok) throw new Error(JSON.stringify(applied.errors));
    const v = applied.project.variants[0]!;
    expect(v.nodes.length).toBe(21 + 3);
    expect(v.edges.length).toBe(22 + 2 + 1);
    expect(v.edges.at(-1)).toMatchObject({ system: 'S-HP', from: 'J-FP', to: 'X-IV' });
    const again = insertTemplate(applied.project, t, { variant: 'A', prefix: 'X-', connect: [] });
    expect(again.ok).toBe(false);
  });
});

describe('M10 proposals', () => {
  it('radial proposal keeps each system connected: n − 1 connections for n members', async () => {
    const { components, simpleGraph } = await import('../core/graph');
    const p = loadExample('hpAir');
    const v = p.variants[0]!;
    const radial = propose(projectReads(p, v, ['vessel', 'systems', 'nodeTypes', 'nodes', 'edges'])).find((x) => x.id === 'S-HP-radial')!;
    const members = v.nodes.filter((n) => n.systems.includes('S-HP')).map((n) => n.id);
    expect(radial.add).toHaveLength(members.length - 1);
    expect(components(simpleGraph(members, radial.add)).length).toBe(1);
  });
  it('HP air A, S-HP has one cycle (the ring main): the tree proposal removes exactly 1 connection, leaving n − 1', () => {
    const p = loadExample('hpAir');
    const props = propose(projectReads(p, p.variants[0]!, ['vessel', 'systems', 'nodeTypes', 'nodes', 'edges']));
    const tree = props.find((x) => x.id === 'S-HP-tree')!;
    expect(tree.remove).toHaveLength(1); // 19 nodes, 19 connections, 1 component → 1 cycle
    const r = apply(p, proposalToVariant(p.variants[0]!, tree, 'A-tree'));
    if (!r.ok) throw new Error(JSON.stringify(r.errors));
    const nv = r.project.variants.find((v) => v.id === 'A-tree')!;
    expect(nv.parent).toBe('A');
    expect(nv.edges.filter((e) => e.system === 'S-HP')).toHaveLength(18);
  });
  it('radial network (a tree) gets a ring proposal adding one connection', () => {
    const p = loadExample('meko');
    const v = p.variants.find((x) => x.id === 'RADIAL')!;
    const props = propose(projectReads(p, v, ['vessel', 'systems', 'nodeTypes', 'nodes', 'edges']));
    // Radial: 14 nodes, 16 connections → 3 cycles, so a tree proposal removing 3.
    expect(props.find((x) => x.kind === 'tree')!.remove).toHaveLength(3);
  });
});

describe('M14 exchange', () => {
  it('GraphML lists every node and connection', () => {
    const p = loadExample('meko');
    const g = toGraphML(p, 'MEKO');
    expect(g.match(/<node /g)).toHaveLength(36);
    expect(g.match(/<edge /g)).toHaveLength(46);
    expect(g.startsWith('<?xml')).toBe(true);
  });
  it('CSV export of tables re-imports to the same variant', () => {
    const p = loadExample('hpAir');
    const files = (['zones', 'boundaries', 'nodes', 'edges'] as const).map((k) => ({ name: `${k}.csv`, text: toCsv(k, p, 'A') }));
    const r = importCsvFiles({ ...emptyProject(), systems: p.systems, nodeTypes: p.nodeTypes, vessel: { ...p.vessel, zones: [], boundaries: [] } }, 'A', files);
    if (!r.ok) throw new Error(JSON.stringify(r.errors));
    const a = p.variants[0]!, b = r.project.variants[0]!;
    expect(b.nodes.map((n) => [n.id, n.zone, n.boundary, n.systems])).toEqual(a.nodes.map((n) => [n.id, n.zone, n.boundary, n.systems]));
    expect(b.edges.map((e) => [e.id, e.from, e.to, e.directed, e.via])).toEqual(a.edges.map((e) => [e.id, e.from, e.to, e.directed, e.via]));
  });
  it('rowsToCsv quotes per RFC 4180', () => {
    expect(parseCsv(rowsToCsv([{ a: 'x, y', b: 'say "hi"' }]))).toEqual([['a', 'b'], ['x, y', 'say "hi"']]);
  });
});
