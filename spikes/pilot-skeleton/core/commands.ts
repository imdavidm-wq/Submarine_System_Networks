// Design commands: the only way authoring plugins change the design. Each validates before it applies (ADR-0010).
import type { Issue, Project, Variant } from '../model/types';
import { validateProject } from '../model/validate';

export type VesselKind = 'decks' | 'zones' | 'boundaries';
export type ProjectKind = 'systems' | 'nodeTypes' | 'variants';
export type VariantKind = 'nodes' | 'edges' | 'interfaces';
export type EntityKind = VesselKind | ProjectKind | VariantKind;

export type Command =
  | { op: 'add'; kind: EntityKind; variant?: string; item: { id: string } & Record<string, unknown> }
  | { op: 'update'; kind: EntityKind; variant?: string; id: string; patch: Record<string, unknown> }
  | { op: 'remove'; kind: EntityKind; variant?: string; id: string }
  | { op: 'replace'; kind: EntityKind; variant?: string; items: ({ id: string } & Record<string, unknown>)[] }
  | { op: 'rename'; name: string }
  | { op: 'setSettings'; plugin: string; settings: Record<string, unknown> }
  | { op: 'enable'; plugins: string[] };

export type CommandResult = { ok: true; project: Project; note?: string } | { ok: false; errors: Issue[] };

const VESSEL: readonly string[] = ['decks', 'zones', 'boundaries'];
const VARIANT: readonly string[] = ['nodes', 'edges', 'interfaces'];

type Item = { id: string } & Record<string, unknown>;

function getList(p: Project, kind: EntityKind, variant?: string): Item[] {
  if (VESSEL.includes(kind)) return p.vessel[kind as VesselKind] as unknown as Item[];
  if (VARIANT.includes(kind)) return findVariant(p, variant)[kind as VariantKind] as unknown as Item[];
  return p[kind as ProjectKind] as unknown as Item[];
}

function findVariant(p: Project, id?: string): Variant {
  const v = p.variants.find((x) => x.id === id);
  if (!v) throw new Error(`unknown variant "${String(id)}"`);
  return v;
}

function setList(p: Project, kind: EntityKind, list: Item[], variant?: string): Project {
  if (VESSEL.includes(kind)) return { ...p, vessel: { ...p.vessel, [kind]: list } };
  if (VARIANT.includes(kind)) {
    return { ...p, variants: p.variants.map((v) => (v.id === variant ? { ...v, [kind]: list } : v)) };
  }
  return { ...p, [kind]: list };
}

/** Drops keys set to undefined or '' so optional fields are omitted, not stored empty. */
function clean(item: Record<string, unknown>): Item {
  return Object.fromEntries(Object.entries(item).filter(([, v]) => v !== undefined && v !== '')) as Item;
}

/** Applies one command without validating. Removing a node also removes its connections, and says so. */
function step(p: Project, c: Command): { project: Project; note?: string } {
  if (c.op === 'rename') return { project: { ...p, name: c.name } };
  if (c.op === 'setSettings') return { project: { ...p, pluginSettings: { ...p.pluginSettings, [c.plugin]: c.settings } } };
  if (c.op === 'enable') return { project: { ...p, enabledPlugins: c.plugins } };
  const list = getList(p, c.kind, c.variant);
  switch (c.op) {
    case 'add':
      return { project: setList(p, c.kind, [...list, clean(c.item)], c.variant) };
    case 'update':
      if (!list.some((x) => x.id === c.id)) throw new Error(`no ${c.kind} item "${c.id}"`);
      return { project: setList(p, c.kind, list.map((x) => (x.id === c.id ? clean({ ...x, ...c.patch }) : x)), c.variant) };
    case 'replace':
      return { project: setList(p, c.kind, c.items.map(clean), c.variant) };
    case 'remove': {
      let next = setList(p, c.kind, list.filter((x) => x.id !== c.id), c.variant);
      if (c.kind === 'variants') {
        // A removed variant takes its results with it, and children lose their parent link.
        next = {
          ...next,
          results: next.results.filter((r) => r.variant !== c.id),
          variants: next.variants.map((v) => (v.parent === c.id ? (({ parent: _, ...rest }) => rest)(v) : v)),
        };
        return { project: next };
      }
      if (c.kind !== 'nodes') return { project: next };
      const v = findVariant(next, c.variant);
      const gone = v.edges.filter((e) => e.from === c.id || e.to === c.id);
      if (!gone.length) return { project: next };
      next = setList(next, 'edges', v.edges.filter((e) => !gone.includes(e)) as unknown as Item[], c.variant);
      return { project: next, note: `also removed ${gone.length} connection(s): ${gone.map((e) => e.id).join(', ')}` };
    }
  }
}

/** Applies commands as one change: all or nothing, validated once at the end (so an import can add zones and
 * the nodes that use them together). */
export function applyAll(project: Project, cmds: Command[]): CommandResult {
  let p = project;
  const notes: string[] = [];
  try {
    for (const c of cmds) {
      const r = step(p, c);
      p = r.project;
      if (r.note) notes.push(r.note);
    }
  } catch (e) {
    return { ok: false, errors: [{ path: '', message: (e as Error).message }] };
  }
  const errors = validateProject(p);
  if (errors.length) return { ok: false, errors };
  return notes.length ? { ok: true, project: p, note: notes.join('; ') } : { ok: true, project: p };
}

export const apply = (project: Project, cmd: Command): CommandResult => applyAll(project, [cmd]);
