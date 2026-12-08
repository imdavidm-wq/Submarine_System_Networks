// Project files: parse, migrate, validate, serialise (CORE conclusions 2–4).
import type { Issue, Project } from './types';
import { validateProject } from './validate';
import { DEFAULT_PARAMS, HP_AIR_LIBRARY, HP_AIR_SYSTEM, STARTER_DESIGN_RULES } from './presets';

export const CURRENT_VERSION = 4;

type Raw = Record<string, unknown>;

/**
 * v0 (paper-test shape, before ADR-0005, 0007 and 0008) → v1:
 * attrs.onBoundary → boundary; attrs.side → side; system-level interfaces dropped, because system coupling is
 * now derived from shared nodes (ADR-0007). Each drop is reported in notes.
 */
function v0to1(p: Raw, notes: string[]): Raw {
  const out = structuredClone(p);
  const systemIds = new Set(((out.systems as Raw[] | undefined) ?? []).map((s) => s.id));
  for (const v of (out.variants as Raw[] | undefined) ?? []) {
    const ifaces = (v.interfaces as Raw[] | undefined) ?? [];
    v.interfaces = ifaces.filter((f) => {
      const systemLevel = systemIds.has(f.from) || systemIds.has(f.to);
      if (systemLevel) notes.push(`variant ${String(v.id)}: dropped system-level interface ${String(f.id)} (${String(f.from)} → ${String(f.to)}); coupling is derived from shared nodes (ADR-0007)`);
      return !systemLevel;
    });
    for (const n of (v.nodes as Raw[] | undefined) ?? []) {
      const attrs = n.attrs as Raw | undefined;
      if (!attrs) continue;
      if ('onBoundary' in attrs) { n.boundary = attrs.onBoundary; delete attrs.onBoundary; }
      if ('side' in attrs) { n.side = attrs.side; delete attrs.side; }
    }
  }
  out.schemaVersion = 1;
  return out;
}

/** migrations[n] takes a version-n project to version n+1. Pure functions, applied in order. */
/** v1 → v2: adds per-plugin settings (ADR-0011). */
function v1to2(p: Raw): Raw {
  return { ...structuredClone(p), schemaVersion: 2, pluginSettings: {} };
}

/** v2 → v3: concept layout becomes possible (ADR-0014); nothing to add for network-only projects. */
function v2to3(p: Raw): Raw {
  return { ...structuredClone(p), schemaVersion: 3 };
}

/**
 * v3 → v4 (ADR-0015): one system per model. Pilot 3 item kinds become equipment types from the HP air preset;
 * the option set becomes topology × grouping × conversion × scale; dimensions become generation parameters.
 */
function v3to4(p: Raw, notes: string[]): Raw {
  const out = { ...structuredClone(p), schemaVersion: 4 } as Raw;
  const c = out.concept as Raw | undefined;
  if (!c) return out;
  const layout = c.layout as Raw;
  const items = (layout.items as Raw[]) ?? [];
  const kindMap: Record<string, string> = { 'reducing-station': 'lp-services' };
  layout.items = items.map((i) => {
    const { kind, ...rest } = i as Raw & { kind: string };
    return { ...rest, type: kindMap[kind] ?? kind };
  });
  const inc = c.include as Raw;
  out.concept = {
    system: structuredClone(HP_AIR_SYSTEM),
    library: structuredClone(HP_AIR_LIBRARY),
    layout,
    include: { topology: inc.topology, grouping: inc.grouping, conversion: ['central', 'local'], vitalSupply: ['shared', 'dedicated'], scale: inc.scale },
    params: { ...DEFAULT_PARAMS, ...(c.dimensions as Raw) },
    designRules: structuredClone(STARTER_DESIGN_RULES),
    detailRules: c.detailRules ?? [],
  };
  notes.push('concept: source and storage counts now come from the layout; option set is topology × grouping × conversion (ADR-0015)');
  return out;
}

export const migrations: Record<number, (p: Raw, notes: string[]) => Raw> = { 0: v0to1, 1: v1to2, 2: v2to3, 3: v3to4 };

export type ParseResult =
  | { ok: true; project: Project; migratedFrom: number | null; notes: string[] }
  | { ok: false; errors: Issue[] };

export function parseProject(text: string): ParseResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (e) {
    return { ok: false, errors: [{ path: '', message: `not a JSON file: ${(e as Error).message}` }] };
  }
  return loadProject(raw);
}

export function loadProject(raw: unknown): ParseResult {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return { ok: false, errors: [{ path: '', message: 'project must be a JSON object' }] };
  }
  let p = raw as Raw;
  const version = p.schemaVersion;
  if (version === undefined) return { ok: false, errors: [{ path: 'schemaVersion', message: 'missing schemaVersion' }] };
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 0) {
    return { ok: false, errors: [{ path: 'schemaVersion', message: `not a valid version: ${JSON.stringify(version)}` }] };
  }
  if (version > CURRENT_VERSION) {
    return {
      ok: false,
      errors: [{ path: 'schemaVersion', message: `file is version ${version}, newer than this app (version ${CURRENT_VERSION}); update the app` }],
    };
  }
  const notes: string[] = [];
  for (let v = version; v < CURRENT_VERSION; v++) {
    const step = migrations[v];
    if (!step) return { ok: false, errors: [{ path: 'schemaVersion', message: `no migration from version ${v}` }] };
    p = step(p, notes);
  }
  if (p.results === undefined) p = { ...p, results: [] };
  const errors = validateProject(p);
  if (errors.length) return { ok: false, errors };
  return { ok: true, project: p as unknown as Project, migratedFrom: version < CURRENT_VERSION ? version : null, notes };
}

export function serialiseProject(p: Project): string {
  return `${JSON.stringify(p, null, 2)}\n`;
}

export function emptyProject(name = 'Untitled project'): Project {
  return {
    schemaVersion: 4,
    name,
    classification: 'Unclassified (enter your own label; never put classified content in this file)',
    enabledPlugins: ['M01', 'M02'],
    vessel: { decks: [], zones: [], boundaries: [] },
    systems: [],
    nodeTypes: [],
    variants: [{ id: 'A', label: 'Variant A', nodes: [], edges: [], interfaces: [] }],
    results: [],
    pluginSettings: {},
  };
}
