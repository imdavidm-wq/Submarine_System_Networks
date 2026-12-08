// Concept-stage layout and architecture choices (schema v3, ADR-0014). The engineer lays out blocks on a side
// profile; the generator (M10) builds the system from architectural choices, and detail rules (M07) estimate
// the parts. Coordinates: x from the bow (m), z from the keel (m). Side P/C/S is a plan-view offset.
import type { Side } from './types';

export const ITEM_KINDS = [
  'compressor', 'bottle-group', 'mbt-blow', 'weapons', 'reducing-station', 'hyd-topup', 'diesel-start', 'bibs',
] as const;
export type ItemKind = (typeof ITEM_KINDS)[number];

export const SOURCE_KINDS: readonly ItemKind[] = ['compressor', 'bottle-group'];

export interface Compartment { id: string; name: string; x0_m: number; x1_m: number }
export interface DeckLine { id: string; name: string; z_m: number }
export interface LayoutItem { id: string; kind: ItemKind; x_m: number; z_m: number; side: Side; count: number }

export interface ConceptLayout {
  /** Overall length and pressure-hull diameter. */
  length_m: number;
  diameter_m: number;
  /** Pressure hull ends; forward and aft main ballast tanks lie outside them. */
  hullStart_m: number;
  hullEnd_m: number;
  /** Casing over the pressure hull (free-flooding), from–to and its height above the hull top. */
  casing: { x0_m: number; x1_m: number; height_m: number };
  compartments: Compartment[];
  decks: DeckLine[];
  items: LayoutItem[];
}

export const TOPOLOGIES = ['spine', 'ring', 'split', 'radial'] as const;
export type Topology = (typeof TOPOLOGIES)[number];
export type Grouping = 'direct' | 'chest';

/** One option: a single value of every architectural choice. */
export interface ArchOption {
  topology: Topology;
  compressors: number;
  bottleGroups: number;
  bottlesOutside: boolean;
  separation: boolean;
  grouping: Grouping;
  scale: number;
}

/** Which values of each choice to include when generating the option set. */
export type ChoiceSet = { [K in keyof ArchOption]: ArchOption[K][] };

export interface ConceptDimensions {
  /** Height of the mains above the keel. */
  mainHeight_m: number;
  /** Plan-view offset of port and stbd mains and items from the centreline. */
  sideOffset_m: number;
  /** Extra length per branch for bends and fittings. */
  branchAllowance_m: number;
  spoolLength_m: number;
}

export interface Concept {
  layout: ConceptLayout;
  include: ChoiceSet;
  dimensions: ConceptDimensions;
  /** Detail rules for part expansion (M07 rule format); empty = the built-in starter set. */
  detailRules: unknown[];
}
