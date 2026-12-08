// The one-page report as data (rendered by ui/Report.tsx). Every number carries its provenance (rule 9, AC-08).
import { isProjectScoped, type Plugin } from '../core/plugin';
import { ALL_VARIANTS, enabledPlugins } from '../core/run';
import { isExperimental, trustWording } from '../core/status';
import { placeholderCards, type Card } from '../core/cards';
import type { Project, Result } from '../model/types';

export interface Provenance {
  plugin: string; pluginVersion: string; trust: string; experimental: boolean;
  settings: string; inputHash: string; createdAt: string; stale: boolean;
}

export interface ReportSection { plugin: Plugin; variant: string; result: Result | null; provenance: Provenance | null }

export interface Report {
  name: string; classification: string;
  variants: { id: string; label: string; nodes: number; edges: number }[];
  sections: ReportSection[];
  disabled: { id: string; reason: string }[];
  placeholders: Card[];
}

export function provenanceOf(r: Result): Provenance {
  return {
    plugin: r.plugin, pluginVersion: r.pluginVersion, trust: trustWording(r.trust), experimental: isExperimental(r.trust),
    settings: Object.keys(r.settings).length ? JSON.stringify(r.settings) : 'none', inputHash: r.inputHash,
    createdAt: r.createdAt, stale: r.stale,
  };
}

export function buildReport(project: Project, registry: readonly Plugin[]): Report {
  const { enabled, disabled } = enabledPlugins(project, registry);
  const sections: ReportSection[] = [];
  for (const plugin of enabled) {
    const targets = isProjectScoped(plugin) ? [{ id: ALL_VARIANTS }] : project.variants;
    for (const v of targets) {
      const result = project.results.find((r) => r.plugin === plugin.id && r.variant === v.id) ?? null;
      sections.push({ plugin, variant: v.id, result, provenance: result ? provenanceOf(result) : null });
    }
  }
  return {
    name: project.name, classification: project.classification,
    variants: project.variants.map((v) => ({ id: v.id, label: v.label, nodes: v.nodes.length, edges: v.edges.length })),
    sections,
    disabled: disabled.map((d) => ({ id: d.plugin.id, reason: d.reason })),
    placeholders: placeholderCards(registry),
  };
}
