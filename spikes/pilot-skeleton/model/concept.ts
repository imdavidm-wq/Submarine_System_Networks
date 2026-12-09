// Concept model (schema v4, ADR-0015): one system per model. The engineer defines the system, an equipment
// library (sources, storage, consumers, each with a spec), and a layout on the side profile. The option space is
// only how the equipment is connected. Three kinds of rule: generation (how a system is built), design (which
// options are discounted) and detail (parts estimate). Coordinates: x from the bow (m), z from the keel (m).
import type { Side } from './types';

export const CATEGORIES = ['source', 'storage', 'consumer'] as const;
export type EquipmentCategory = (typeof CATEGORIES)[number];
export const CRITICALITIES = ['vital', 'important', 'non-vital'] as const;
export type Criticality = (typeof CRITICALITIES)[number];
export const DUTIES = ['continuous', 'intermittent', 'emergency'] as const;
export type Duty = (typeof DUTIES)[number];

/** Words a system uses for its generated items and outputs (e.g. "Reducing station" or "Transformer/converter"). */
export interface Terms {
  conversion: string;
  chest: string;
  manifold: string;
  junction: string;
  penetration: string;
  isolator: string;
  isolators: string;
  joints: string;
  run: string;
  main: string;
  flow: string;
}

export const HP_TERMS: Terms = {
  conversion: 'Reducing station', chest: 'Valve chest', manifold: 'Central manifold', junction: 'Main tee',
  penetration: 'Hull valve', isolator: 'Valve', isolators: 'Valves', joints: 'Joints', run: 'Pipe', main: 'Main', flow: 'Flow',
};

export const termsOf = (s: { terms?: Terms }): Terms => s.terms ?? HP_TERMS;

export interface SystemDef {
  name: string;
  terms?: Terms;
  carrier: string;
  /** Level delivered by the sources and held in storage (e.g. 300 bar). */
  supplyLevel: number;
  unit: string;
  /** Standard levels a conversion can deliver, highest first (e.g. 300, 200, 40, 7). */
  levels: number[];
  /** A consumer more than this below the supply level needs a conversion. */
  tolerance: number;
  demandUnit: string;
  /** Pipe size band by demand: the first band whose upper limit covers the demand. */
  demandBands: { band: string; upTo: number }[];
  /** Weight index factors (relative, INVENTED): per metre by size band, per valve, per hull penetration. */
  weightFactors?: { bands: Record<string, number>; valve: number; hullPen: number };
}

export interface EquipmentType {
  type: string;
  label: string;
  category: EquipmentCategory;
  /** Required (consumer) or delivered (source, storage) level. */
  level: number;
  criticality?: Criticality;
  duty?: Duty;
  demand?: number;
  /** Must be supplied from storage alone, independent of the sources and the main. */
  storageOnly?: boolean;
  /** Other systems this item needs (e.g. EL power, cooling water). */
  interfaces: string[];
  letter: string;
  colour: string;
}

export interface Compartment { id: string; name: string; x0_m: number; x1_m: number }
export interface DeckLine { id: string; name: string; z_m: number }
export interface LayoutItem { id: string; type: string; x_m: number; z_m: number; side: Side; count: number }

export interface ConceptLayout {
  length_m: number;
  diameter_m: number;
  hullStart_m: number;
  hullEnd_m: number;
  casing: { x0_m: number; x1_m: number; height_m: number };
  compartments: Compartment[];
  decks: DeckLine[];
  items: LayoutItem[];
}

export const TOPOLOGIES = ['spine', 'ring', 'split', 'radial'] as const;
export type Topology = (typeof TOPOLOGIES)[number];
export type Grouping = 'direct' | 'chest';
export type ConversionPlacement = 'central' | 'local';
/** Vital consumers share conversion and chests with others, or get their own off the main. */
export type VitalSupply = 'shared' | 'dedicated';

/** One option: how the placed equipment is connected. */
export interface ArchOption {
  topology: Topology;
  grouping: Grouping;
  conversion: ConversionPlacement;
  vitalSupply: VitalSupply;
  scale: number;
}

export type ChoiceSet = { [K in keyof ArchOption]: ArchOption[K][] };

export interface GenerationParams {
  mainHeight_m: number;
  sideOffset_m: number;
  branchAllowance_m: number;
  spoolLength_m: number;
  /** Interfaces a valve chest needs (remote operation), e.g. control, EL power. */
  chestInterfaces: string[];
  /** G8: a root valve where each branch leaves the main (default on). */
  rootValves?: boolean;
  /** G8: a stop valve where a pipe crosses a WT bulkhead (default on). */
  bulkheadStopValves?: boolean;
}

export const SCENARIOS = ['leak', 'compartment', 'side', 'equipment', 'other-system', 'all-sources'] as const;
export type ScenarioKind = (typeof SCENARIOS)[number];

export type DesignRule =
  | { id: string; enabled: boolean; kind: 'limit'; output: string; op: '<=' | '>='; value: number }
  | { id: string; enabled: boolean; kind: 'survive-shared'; criticality: Criticality }
  | { id: string; enabled: boolean; kind: 'sources-lost'; who: 'storageOnly' | Criticality | 'all' }
  | { id: string; enabled: boolean; kind: 'max-lost'; value: number }
  | { id: string; enabled: boolean; kind: 'scenario'; scenario: ScenarioKind; who: Criticality | 'storageOnly' | 'all' };

/** How options are ranked on the dashboard: chosen criteria and their weights (0–5). */
export interface Ranking { criteria: string[]; weights: Record<string, number> }

export interface Concept {
  /** Which example this concept started from (selects its starter detail rules). */
  preset?: string;
  system: SystemDef;
  library: EquipmentType[];
  layout: ConceptLayout;
  include: ChoiceSet;
  params: GenerationParams;
  designRules: DesignRule[];
  /** Detail rules for the parts estimate (M07 rule format); empty = the built-in starter set. */
  detailRules: unknown[];
  ranking?: Ranking;
}
