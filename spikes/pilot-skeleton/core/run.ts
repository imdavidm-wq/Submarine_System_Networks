// Running plugins: frozen projection, provenance, input hash, staleness, enable/disable (ADR-0010, ADR-0012).
import { canonicalJson, sha256Hex } from '../model/canonical';
import type { Project, Result, Variant } from '../model/types';
import { isProjectScoped, type DesignInput, type Plugin, type ProjectInput, type ReadPart } from './plugin';
import { trustOf, trustRank } from './status';

/** Variant id used for results of project-scoped plugins. */
export const ALL_VARIANTS = '*';

function deepFreeze<T>(v: T): T {
  if (v && typeof v === 'object' && !Object.isFrozen(v)) {
    Object.freeze(v);
    for (const k of Object.keys(v)) deepFreeze((v as Record<string, unknown>)[k]);
  }
  return v;
}

const SHARED: readonly ReadPart[] = ['vessel', 'systems', 'nodeTypes'];

function pick(project: Project, variant: Variant, reads: readonly ReadPart[]): Record<string, unknown> {
  const all: Record<ReadPart, unknown> = {
    vessel: project.vessel, systems: project.systems, nodeTypes: project.nodeTypes,
    nodes: variant.nodes, edges: variant.edges, interfaces: variant.interfaces,
  };
  const out: Record<string, unknown> = {};
  for (const r of reads) out[r] = structuredClone(all[r]);
  return out;
}

/** A deep-frozen copy of only the declared parts of one variant (CORE Q5). */
export function projectReads(project: Project, variant: Variant, reads: readonly ReadPart[]): DesignInput {
  return deepFreeze(pick(project, variant, reads)) as DesignInput;
}

/** The same for a project-scoped plugin: shared parts once, variant parts per variant. */
export function projectReadsAll(project: Project, reads: readonly ReadPart[]): ProjectInput {
  const shared = reads.filter((r) => SHARED.includes(r));
  const own = reads.filter((r) => !SHARED.includes(r));
  const first = project.variants[0];
  const base = first ? pick(project, first, shared) : {};
  return deepFreeze({
    ...base,
    variants: project.variants.map((v) => ({
      id: v.id, label: v.label, ...(v.parent ? { parent: v.parent } : {}), design: pick(project, v, own),
    })),
  }) as ProjectInput;
}

/** Manifest defaults, overridden by this project's chosen settings (ADR-0011). */
export function settingsFor(plugin: Plugin, project?: Project): Record<string, unknown> {
  const chosen = project?.pluginSettings[plugin.id] ?? {};
  return Object.fromEntries(plugin.settings.map((s) => [s.key, s.key in chosen ? chosen[s.key] : s.default]));
}

export async function inputHash(plugin: Plugin, input: unknown, settings: Record<string, unknown>, depHashes: string[]): Promise<string> {
  const text = canonicalJson({ reads: input, settings, version: plugin.version, deps: depHashes });
  return `sha256:${await sha256Hex(text)}`;
}

function variantOf(project: Project, id: string): Variant {
  const v = project.variants.find((x) => x.id === id);
  if (!v) throw new Error(`unknown variant "${id}"`);
  return v;
}

function findResult(project: Project, plugin: string, variant: string): Result | undefined {
  return project.results.find((x) => x.plugin === plugin && x.variant === variant);
}

interface Prepared { input: unknown; depHashes: string[]; deps: Record<string, unknown> }

function prepare(plugin: Plugin, project: Project, variantId: string): Prepared {
  const missing = (dep: string, v: string) =>
    new Error(`${plugin.id} needs a result from ${dep} for variant ${v}; compute ${dep} first`);
  if (isProjectScoped(plugin)) {
    const deps: Record<string, Record<string, unknown>> = {};
    const depHashes: string[] = [];
    for (const d of plugin.dependsOn) {
      deps[d.plugin] = {};
      for (const v of project.variants) {
        const r = findResult(project, d.plugin, v.id) ?? findResult(project, d.plugin, ALL_VARIANTS);
        if (!r) throw missing(d.plugin, v.id);
        deps[d.plugin]![v.id] = r.data;
        depHashes.push(r.inputHash);
      }
    }
    return { input: projectReadsAll(project, plugin.reads), depHashes, deps };
  }
  const variant = variantOf(project, variantId);
  const rs = plugin.dependsOn.map((d) => {
    const r = findResult(project, d.plugin, variantId);
    if (!r) throw missing(d.plugin, variantId);
    return r;
  });
  return {
    input: projectReads(project, variant, plugin.reads),
    depHashes: rs.map((r) => r.inputHash),
    deps: Object.fromEntries(rs.map((r) => [r.plugin, r.data])),
  };
}

export async function runPlugin(plugin: Plugin, project: Project, variantId: string, now = new Date()): Promise<Result> {
  const target = isProjectScoped(plugin) ? ALL_VARIANTS : variantId;
  const { input, depHashes, deps } = prepare(plugin, project, target);
  const settings = settingsFor(plugin, project);
  const hash = await inputHash(plugin, input, settings, depHashes);
  const data = isProjectScoped(plugin)
    ? plugin.computeProject(input as ProjectInput, settings, deps as Record<string, Record<string, unknown>>)
    : plugin.compute(input as DesignInput, settings, deps);
  return {
    plugin: plugin.id, pluginVersion: plugin.version, trust: trustOf(plugin.id), variant: target,
    settings, inputHash: hash, createdAt: now.toISOString(), stale: false, data,
  };
}

/** Returns a new project with the result stored, replacing any earlier result for the same plugin and variant. */
export function storeResult(project: Project, result: Result): Project {
  const others = project.results.filter((r) => !(r.plugin === result.plugin && r.variant === result.variant));
  return { ...project, results: [...others, result] };
}

/** Stale when the design it read, its settings, its version or its dependencies have changed. */
export async function isStale(result: Result, project: Project, registry: readonly Plugin[]): Promise<boolean> {
  const plugin = registry.find((p) => p.id === result.plugin);
  if (!plugin || plugin.version !== result.pluginVersion) return true;
  if (result.variant !== ALL_VARIANTS && !project.variants.some((v) => v.id === result.variant)) return true;
  let prepared: Prepared;
  try { prepared = prepare(plugin, project, result.variant); } catch { return true; }
  const now = await inputHash(plugin, prepared.input, settingsFor(plugin, project), prepared.depHashes);
  return now !== result.inputHash;
}

/** Returns a new project whose results' `stale` flags match the current design. */
export async function refreshStale(project: Project, registry: readonly Plugin[]): Promise<Project> {
  const flags = await Promise.all(project.results.map((r) => isStale(r, project, registry)));
  if (flags.every((f, i) => f === project.results[i]!.stale)) return project;
  return { ...project, results: project.results.map((r, i) => ({ ...r, stale: flags[i]! })) };
}

export interface EnabledState {
  enabled: Plugin[];
  disabled: { plugin: Plugin; reason: string }[];
}

/** Which registered plugins are on for this project, cascading through dependencies (CORE conclusion 7). */
export function enabledPlugins(project: Project, registry: readonly Plugin[]): EnabledState {
  const disabled = new Map<string, string>();
  for (const p of registry) if (!project.enabledPlugins.includes(p.id)) disabled.set(p.id, 'switched off for this project');
  let changed = true;
  while (changed) {
    changed = false;
    for (const p of registry) {
      if (disabled.has(p.id)) continue;
      for (const d of p.dependsOn) {
        const dep = registry.find((x) => x.id === d.plugin);
        const reason = !dep ? `needs ${d.plugin}, which is not built`
          : disabled.has(d.plugin) ? `needs ${d.plugin}, which is off`
          : trustRank(trustOf(d.plugin)) < trustRank(d.minTrust) ? `needs ${d.plugin} at ${String(d.minTrust)} or better`
          : null;
        if (reason) { disabled.set(p.id, reason); changed = true; break; }
      }
    }
  }
  return {
    enabled: registry.filter((p) => !disabled.has(p.id)),
    disabled: registry.filter((p) => disabled.has(p.id)).map((p) => ({ plugin: p, reason: disabled.get(p.id)! })),
  };
}

/** Runs every enabled plugin, dependencies first (registry order is dependency order). */
export async function runAll(project: Project, registry: readonly Plugin[], now = new Date()): Promise<Project> {
  let p = project;
  for (const plugin of enabledPlugins(project, registry).enabled) {
    if (isProjectScoped(plugin)) { p = storeResult(p, await runPlugin(plugin, p, ALL_VARIANTS, now)); continue; }
    for (const v of p.variants) p = storeResult(p, await runPlugin(plugin, p, v.id, now));
  }
  return p;
}

/** The plugin plus everything it depends on, in registry order (for the "each alone" test and enabling). */
export function withDependencies(id: string, registry: readonly Plugin[]): Plugin[] {
  const need = new Set<string>();
  const visit = (x: string) => {
    if (need.has(x)) return;
    need.add(x);
    registry.find((p) => p.id === x)?.dependsOn.forEach((d) => visit(d.plugin));
  };
  visit(id);
  return registry.filter((p) => need.has(p.id));
}
