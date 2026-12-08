// M09 Templates and style library. Answers Q1 (faster, consistent capture). Reusable fragments with named
// connection points [Patterson2022 on S3D templates], inserted through core commands. THE LIBRARY IS
// INVENTED: three generic fragments to show the mechanism, not real practice.
import type { Command } from '../../core/commands';
import type { DesignInput, VariantPlugin } from '../../core/plugin';
import type { Category } from '../../model/types';

export interface Template {
  id: string;
  name: string;
  description: string;
  /** System codes used, e.g. EL; mapped to the project's system with that code, or created. */
  systems: Record<string, { name: string; commodity: string }>;
  nodeTypes: { id: string; name: string; category: Category }[];
  nodes: { id: string; type: string; label: string; systems: string[] }[];
  edges: { from: string; to: string; system: string; directed?: boolean }[];
  /** Named connection points: name → local node id, with the system the joining connection belongs to. */
  points: Record<string, { node: string; system: string }>;
}

export const LIBRARY: Template[] = [
  {
    id: 'EL-ZONE', name: 'Zonal electrical load centre', description: 'Load centre with port and stbd feeds and three consumers (INVENTED).',
    systems: { EL: { name: 'Electrical power', commodity: 'electrical power' } },
    nodeTypes: [{ id: 'load-centre', name: 'Load centre', category: 'switchboard' }, { id: 'el-consumer', name: 'Electrical consumer', category: 'user' }],
    nodes: [
      { id: 'LC', type: 'load-centre', label: 'Zone load centre', systems: ['EL'] },
      { id: 'C1', type: 'el-consumer', label: 'Consumer 1', systems: ['EL'] },
      { id: 'C2', type: 'el-consumer', label: 'Consumer 2', systems: ['EL'] },
      { id: 'C3', type: 'el-consumer', label: 'Consumer 3', systems: ['EL'] },
    ],
    edges: [{ from: 'LC', to: 'C1', system: 'EL' }, { from: 'LC', to: 'C2', system: 'EL' }, { from: 'LC', to: 'C3', system: 'EL' }],
    points: { 'FEED-P': { node: 'LC', system: 'EL' }, 'FEED-S': { node: 'LC', system: 'EL' } },
  },
  {
    id: 'HP-BOTTLES', name: 'HP air bottle group', description: 'Bottle group, isolating valve and charging connection (INVENTED).',
    systems: { HP: { name: 'HP air', commodity: 'air' } },
    nodeTypes: [{ id: 'bottle-group', name: 'Bottle group', category: 'store' }, { id: 'isolating-valve', name: 'Isolating valve', category: 'regulator' }, { id: 'charging-point', name: 'Charging connection', category: 'terminal' }],
    nodes: [
      { id: 'BG', type: 'bottle-group', label: 'Bottle group', systems: ['HP'] },
      { id: 'IV', type: 'isolating-valve', label: 'Group isolating valve', systems: ['HP'] },
      { id: 'CH', type: 'charging-point', label: 'Charging connection', systems: ['HP'] },
    ],
    edges: [{ from: 'BG', to: 'IV', system: 'HP' }, { from: 'CH', to: 'BG', system: 'HP' }],
    points: { OUT: { node: 'IV', system: 'HP' } },
  },
  {
    id: 'TRIM-MAN', name: 'Trim manifold', description: 'Manifold serving four trim tank valves (INVENTED).',
    systems: { TB: { name: 'Trim and ballast', commodity: 'sea water' } },
    nodeTypes: [{ id: 'trim-manifold', name: 'Trim manifold', category: 'junction' }, { id: 'tank-valve', name: 'Tank valve', category: 'user' }],
    nodes: [
      { id: 'M', type: 'trim-manifold', label: 'Trim manifold', systems: ['TB'] },
      ...[1, 2, 3, 4].map((i) => ({ id: `V${i}`, type: 'tank-valve', label: `Trim tank valve ${i}`, systems: ['TB'] })),
    ],
    edges: [1, 2, 3, 4].map((i) => ({ from: 'M', to: `V${i}`, system: 'TB' })),
    points: { PUMP: { node: 'M', system: 'TB' } },
  },
];

export interface InsertOptions {
  variant: string;
  prefix: string;
  zone?: string;
  deck?: string;
  side?: 'P' | 'C' | 'S';
  connect: { point: string; to: string }[];
}

/** The commands that insert a template; the core validates them as one change. */
export function insertTemplate(
  project: { systems: readonly { id: string; code: string }[]; nodeTypes: readonly { id: string }[]; variants: readonly { id: string; nodes: readonly { id: string }[]; edges: readonly { id: string }[] }[] },
  t: Template, o: InsertOptions,
): { ok: true; commands: Command[]; created: string[] } | { ok: false; error: string } {
  const v = project.variants.find((x) => x.id === o.variant);
  if (!v) return { ok: false, error: `unknown variant ${o.variant}` };
  const id = (local: string) => `${o.prefix}${local}`;
  const clash = t.nodes.map((n) => id(n.id)).filter((x) => v.nodes.some((n) => n.id === x));
  if (clash.length) return { ok: false, error: `ids already used: ${clash.join(', ')}; choose another prefix` };
  const commands: Command[] = [];
  const created: string[] = [];
  const sysId: Record<string, string> = {};
  for (const [code, s] of Object.entries(t.systems)) {
    const existing = project.systems.find((x) => x.code === code);
    if (existing) { sysId[code] = existing.id; continue; }
    sysId[code] = `S-${code}`;
    commands.push({ op: 'add', kind: 'systems', item: { id: `S-${code}`, code, name: s.name, commodity: s.commodity } });
    created.push(`system S-${code}`);
  }
  for (const nt of t.nodeTypes) {
    if (project.nodeTypes.some((x) => x.id === nt.id)) continue;
    commands.push({ op: 'add', kind: 'nodeTypes', item: { ...nt } });
    created.push(`node type ${nt.id}`);
  }
  for (const n of t.nodes) {
    commands.push({
      op: 'add', kind: 'nodes', variant: o.variant,
      item: { id: id(n.id), type: n.type, label: n.label, systems: n.systems.map((s) => sysId[s]!), zone: o.zone, deck: o.deck, side: o.side },
    });
  }
  const edgeIds = new Set(v.edges.map((e) => e.id));
  let k = 1;
  const nextEdge = () => { while (edgeIds.has(`${o.prefix}E${k}`)) k++; const e = `${o.prefix}E${k}`; edgeIds.add(e); return e; };
  for (const e of t.edges) {
    commands.push({ op: 'add', kind: 'edges', variant: o.variant, item: { id: nextEdge(), system: sysId[e.system]!, from: id(e.from), to: id(e.to), directed: e.directed ?? false } });
  }
  for (const c of o.connect) {
    const p = t.points[c.point];
    if (!p) return { ok: false, error: `template ${t.id} has no connection point ${c.point}` };
    commands.push({ op: 'add', kind: 'edges', variant: o.variant, item: { id: nextEdge(), system: sysId[p.system]!, from: c.to, to: id(p.node), directed: false } });
  }
  return { ok: true, commands, created };
}

export const M09: VariantPlugin<{ templates: { id: string; name: string; nodes: number; connections: number; points: string[] }[] }> = {
  contractVersion: 1,
  id: 'M09',
  name: 'Templates and style library',
  version: '0.1.0',
  kind: 'authoring',
  answers: 'Q1',
  reads: ['nodeTypes'],
  dependsOn: [],
  settings: [],
  references: ['Patterson2022', 'Gunawan2018'],
  compute: () => ({
    templates: LIBRARY.map((t) => ({ id: t.id, name: t.name, nodes: t.nodes.length, connections: t.edges.length, points: Object.keys(t.points) })),
  }),
};

export type { DesignInput };
