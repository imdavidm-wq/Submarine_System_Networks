// Schema v1 types, as docs/05-data-model-draft.md. Vocabularies from docs/data-dictionary-draft.md (ADR-0004).

import type { Concept } from './concept';

export const SIDES = ['P', 'C', 'S'] as const;
export type Side = (typeof SIDES)[number];

export const CATEGORIES = [
  'source', 'conditioner', 'store', 'regulator', 'junction', 'switchboard',
  'user', 'hull-valve', 'boundary-opening', 'vertical', 'terminal',
] as const;
export type Category = (typeof CATEGORIES)[number];

export const BOUNDARY_TYPES = [
  'pressure-hull', 'main-wt-bulkhead', 'minor-bulkhead', 'deck', 'weather', 'none',
] as const;
export type BoundaryType = (typeof BOUNDARY_TYPES)[number];

/** Pseudo-zone used in `boundary.between` for the outside of the hull. */
export const SEA = 'sea';

export interface Deck { id: string; name: string; order: number }

export interface Zone {
  id: string;
  name: string;
  deck?: string;
  longitudinalOrder: number;
  side: Side;
}

export interface Boundary { id: string; between: [string, string]; type: BoundaryType }

export interface Vessel { decks: Deck[]; zones: Zone[]; boundaries: Boundary[] }

export interface System { id: string; code: string; name: string; commodity: string }

export interface NodeType { id: string; name: string; category: Category; symbol?: string }

export type Attrs = Record<string, unknown>;

export interface DesignNode {
  id: string;
  type: string;
  label: string;
  systems: string[];
  zone?: string;
  deck?: string;
  side?: Side;
  boundary?: string;
  diagram?: { x: number; y: number };
  attrs?: Attrs;
}

export interface Edge {
  id: string;
  system: string;
  from: string;
  to: string;
  directed: boolean;
  via?: string[];
  attrs?: Attrs;
}

export interface Interface { id: string; from: string; to: string; kind: string }

export interface Variant {
  id: string;
  label: string;
  parent?: string;
  nodes: DesignNode[];
  edges: Edge[];
  interfaces: Interface[];
}

export type Trust = 'T0' | 'T1' | 'T2' | 'T3';

export interface Result {
  plugin: string;
  pluginVersion: string;
  trust: Trust | null;
  variant: string;
  settings: Record<string, unknown>;
  inputHash: string;
  createdAt: string;
  stale: boolean;
  data: unknown;
}

export interface Project {
  schemaVersion: 4;
  name: string;
  classification: string;
  enabledPlugins: string[];
  vessel: Vessel;
  systems: System[];
  nodeTypes: NodeType[];
  variants: Variant[];
  results: Result[];
  /** Per-plugin settings chosen for this project (schema v2, ADR-0011). Defaults come from the manifest. */
  pluginSettings: Record<string, Record<string, unknown>>;
  /** Concept layout and architecture choices (schema v3, ADR-0014). Absent for projects entered as networks. */
  concept?: Concept;
}

export interface Issue { path: string; message: string }
