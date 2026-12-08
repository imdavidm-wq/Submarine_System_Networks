// Plugin contract v1.1 (ADR-0010, ADR-0012 adds `scope`).
import type { DesignNode, Edge, Interface, NodeType, System, Trust, Vessel } from '../model/types';
import { modules } from './status';

export const CONTRACT_VERSION = 1;

export const READ_PARTS = ['vessel', 'systems', 'nodeTypes', 'nodes', 'edges', 'interfaces'] as const;
export type ReadPart = (typeof READ_PARTS)[number];

/** The deep-frozen projection a plugin receives: only the parts it declared in `reads`. */
export interface DesignInput {
  readonly vessel?: Readonly<Vessel>;
  readonly systems?: readonly System[];
  readonly nodeTypes?: readonly NodeType[];
  readonly nodes?: readonly DesignNode[];
  readonly edges?: readonly Edge[];
  readonly interfaces?: readonly Interface[];
}

/** What a project-scoped plugin receives: shared parts once, and each variant's own parts. */
export interface ProjectInput {
  readonly vessel?: Readonly<Vessel>;
  readonly systems?: readonly System[];
  readonly nodeTypes?: readonly NodeType[];
  readonly variants: readonly { readonly id: string; readonly label: string; readonly parent?: string; readonly design: DesignInput }[];
}

export interface SettingDef {
  key: string;
  label: string;
  type: 'number' | 'text' | 'boolean' | 'json';
  default: unknown;
  /** Shown beside the setting; INVENTED values say so here. */
  note?: string;
}

/** Results of declared dependencies: by plugin id (variant scope) or by plugin id then variant id (project scope). */
export type Deps = Record<string, unknown>;
export type ProjectDeps = Record<string, Record<string, unknown>>;

interface Common {
  contractVersion: number;
  id: string;
  name: string;
  version: string;
  kind: 'authoring' | 'analysis' | 'exchange';
  answers: string;
  reads: ReadPart[];
  dependsOn: { plugin: string; minTrust: Trust | null }[];
  settings: SettingDef[];
  references: string[];
}

export interface VariantPlugin<D = unknown> extends Common {
  scope?: 'variant';
  compute: (input: DesignInput, settings: Record<string, unknown>, deps: Deps) => D;
}

export interface ProjectPlugin<D = unknown> extends Common {
  scope: 'project';
  computeProject: (input: ProjectInput, settings: Record<string, unknown>, deps: ProjectDeps) => D;
}

export type Plugin<D = unknown> = VariantPlugin<D> | ProjectPlugin<D>;

export const isProjectScoped = (p: Plugin): p is ProjectPlugin => p.scope === 'project';

/** The core refuses a plugin whose manifest is incomplete or invalid. Returns the problems found. */
export function validateManifest(manifest: unknown): string[] {
  if (!manifest || typeof manifest !== 'object') return ['manifest missing'];
  const m = manifest as Partial<Common> & { scope?: unknown; compute?: unknown; computeProject?: unknown };
  const errs: string[] = [];
  if (m.contractVersion !== CONTRACT_VERSION) errs.push(`contractVersion must be ${CONTRACT_VERSION}, found ${String(m.contractVersion)}`);
  if (!m.id || !modules.some((x) => x.id === m.id)) errs.push(`id "${String(m.id)}" is not a module in docs/status.json`);
  if (!m.name) errs.push('name missing');
  if (!m.version || !/^\d+\.\d+\.\d+$/.test(m.version)) errs.push(`version "${String(m.version)}" is not semver`);
  if (!m.kind || !['authoring', 'analysis', 'exchange'].includes(m.kind)) errs.push(`kind "${String(m.kind)}" invalid`);
  if (m.scope !== undefined && m.scope !== 'variant' && m.scope !== 'project') errs.push(`scope "${String(m.scope)}" invalid`);
  if (!m.answers || !/^Q[1-6]$/.test(m.answers)) errs.push(`answers must be exactly one of Q1–Q6, found "${String(m.answers)}"`);
  if (!Array.isArray(m.reads) || m.reads.length === 0 || m.reads.some((r) => !READ_PARTS.includes(r))) errs.push('reads must list parts of the design model');
  if (!Array.isArray(m.dependsOn)) errs.push('dependsOn must be a list');
  if (!Array.isArray(m.settings)) errs.push('settings must be a list');
  if (!Array.isArray(m.references)) errs.push('references must be a list');
  if (m.scope === 'project' ? typeof m.computeProject !== 'function' : typeof m.compute !== 'function') errs.push('compute missing');
  return errs;
}
