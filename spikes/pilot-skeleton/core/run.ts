// Running plugins: frozen projection, provenance, input hash, staleness, enable/disable (ADR-0010).
import { canonicalJson, sha256Hex } from '../model/canonical';
import type { Project, Result, Variant } from '../model/types';
import type { DesignInput, Plugin, ReadPart } from './plugin';
import { trustOf, trustRank } from './status';

function deepFreeze<T>(v: T): T {
  if (v && typeof v === 'object' && !Object.isFrozen(v)) {
    Object.freeze(v);
    for (const k of Object.keys(v)) deepFreeze((v as Record<string, unknown>)[k]);
  }
  return v;
}

/** A deep-frozen copy of only the declared parts of one variant (CORE Q5). */
export function projectReads(project: Project, variant: Variant, reads: readonly ReadPart[]): DesignInput {
  const all: Record<ReadPart, unknown> = {
    vessel: project.vessel, systems: project.systems, nodeTypes: project.nodeTypes,
    nodes: variant.nodes, edges: variant.edges, interfaces: variant.interfaces,
  };
  const out: Record<string, unknown> = {};
  for (const r of reads) out[r] = structuredClone(all[r]);
  return deepFreeze(out) as DesignInput;
}

export function settingsFor(plugin: Plugin): Record<string, unknown> {
  return Object.fromEntries(plugin.settings.map((s) => [s.key, s.default]));
}

export async function inputHash(plugin: Plugin, input: DesignInput, settings: Record<string, unknown>, depHashes: string[]): Promise<string> {
  const text = canonicalJson({ reads: input, settings, version: plugin.version, deps: depHashes });
  return `sha256:${await sha256Hex(text)}`;
}

function variantOf(project: Project, id: string): Variant {
  const v = project.variants.find((x) => x.id === id);
  if (!v) throw new Error(`unknown variant "${id}"`);
  return v;
}

function depResults(plugin: Plugin, project: Project, variantId: string): Result[] {
  return plugin.dependsOn.map((d) => {
    const r = project.results.find((x) => x.plugin === d.plugin && x.variant === variantId);
    if (!r) throw new Error(`${plugin.id} needs a result from ${d.plugin} for variant ${variantId}; run ${d.plugin} first`);
    return r;
  });
}

export async function runPlugin(plugin: Plugin, project: Project, variantId: string, now = new Date()): Promise<Result> {
  const variant = variantOf(project, variantId);
  const input = projectReads(project, variant, plugin.reads);
  const settings = settingsFor(plugin);
  const deps = depResults(plugin, project, variantId);
  const hash = await inputHash(plugin, input, settings, deps.map((d) => d.inputHash));
  const data = plugin.compute(input, settings, Object.fromEntries(deps.map((d) => [d.plugin, d.data])));
  return {
    plugin: plugin.id, pluginVersion: plugin.version, trust: trustOf(plugin.id), variant: variantId,
    settings, inputHash: hash, createdAt: now.toISOString(), stale: false, data,
  };
}

/** Returns a new project with the result stored, replacing any earlier result for the same plugin and variant. */
export function storeResult(project: Project, result: Result): Project {
  const others = project.results.filter((r) => !(r.plugin === result.plugin && r.variant === result.variant));
  return { ...project, results: [...others, result] };
}

export async function isStale(result: Result, project: Project, registry: readonly Plugin[]): Promise<boolean> {
  const plugin = registry.find((p) => p.id === result.plugin);
  const variant = project.variants.find((v) => v.id === result.variant);
  if (!plugin || !variant || plugin.version !== result.pluginVersion) return true;
  let deps: Result[];
  try { deps = depResults(plugin, project, result.variant); } catch { return true; }
  const now = await inputHash(plugin, projectReads(project, variant, plugin.reads), result.settings, deps.map((d) => d.inputHash));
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

/** Runs every enabled plugin on every variant, dependencies first (registry order is dependency order). */
export async function runAll(project: Project, registry: readonly Plugin[], now = new Date()): Promise<Project> {
  let p = project;
  for (const plugin of enabledPlugins(project, registry).enabled) {
    for (const v of p.variants) p = storeResult(p, await runPlugin(plugin, p, v.id, now));
  }
  return p;
}
