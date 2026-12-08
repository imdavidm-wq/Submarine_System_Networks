// Plugin contract v1 (ADR-0010).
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

export interface SettingDef {
  key: string;
  label: string;
  type: 'number' | 'text' | 'boolean';
  default: number | string | boolean;
}

export interface Plugin<D = unknown> {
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
  compute: (input: DesignInput, settings: Record<string, unknown>, deps: Record<string, unknown>) => D;
}

/** The core refuses a plugin whose manifest is incomplete or invalid. Returns the problems found. */
export function validateManifest(m: Partial<Plugin> | null | undefined): string[] {
  if (!m || typeof m !== 'object') return ['manifest missing'];
  const errs: string[] = [];
  if (m.contractVersion !== CONTRACT_VERSION) errs.push(`contractVersion must be ${CONTRACT_VERSION}, found ${String(m.contractVersion)}`);
  if (!m.id || !modules.some((x) => x.id === m.id)) errs.push(`id "${String(m.id)}" is not a module in docs/status.json`);
  if (!m.name) errs.push('name missing');
  if (!m.version || !/^\d+\.\d+\.\d+$/.test(m.version)) errs.push(`version "${String(m.version)}" is not semver`);
  if (!m.kind || !['authoring', 'analysis', 'exchange'].includes(m.kind)) errs.push(`kind "${String(m.kind)}" invalid`);
  if (!m.answers || !/^Q[1-6]$/.test(m.answers)) errs.push(`answers must be exactly one of Q1–Q6, found "${String(m.answers)}"`);
  if (!Array.isArray(m.reads) || m.reads.length === 0 || m.reads.some((r) => !READ_PARTS.includes(r))) errs.push('reads must list parts of the design model');
  if (!Array.isArray(m.dependsOn)) errs.push('dependsOn must be a list');
  if (!Array.isArray(m.settings)) errs.push('settings must be a list');
  if (!Array.isArray(m.references)) errs.push('references must be a list');
  if (typeof m.compute !== 'function') errs.push('compute missing');
  return errs;
}
