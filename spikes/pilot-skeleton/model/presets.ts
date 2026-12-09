// HP air preset and the generic submarine. EVERYTHING HERE IS INVENTED: plausible placeholders for a
// conventional submarine, not any real boat (rule 8). Levels, criticality and interfaces are for David to replace.
import type { ChoiceSet, Concept, ConceptLayout, DesignRule, EquipmentType, GenerationParams, Ranking, SystemDef } from './concept';
import { EL_ITEMS, EL_LIBRARY, EL_PARAMS, EL_SYSTEM } from './presets-electrical';

export const HP_AIR_SYSTEM: SystemDef = {
  name: 'HP air',
  carrier: 'air',
  supplyLevel: 300,
  unit: 'bar',
  levels: [300, 200, 40, 7],
  tolerance: 20,
  demandUnit: 'Nm³/min',
  demandBands: [{ band: 'XS', upTo: 0.5 }, { band: 'S', upTo: 2 }, { band: 'M', upTo: 8 }, { band: 'L', upTo: 1e9 }],
  weightFactors: { bands: { XS: 0.5, S: 1, M: 2, L: 4 }, valve: 5, hullPen: 20 },
};

export const HP_AIR_LIBRARY: EquipmentType[] = [
  { type: 'compressor', label: 'HP compressor', category: 'source', level: 300, interfaces: ['EL power', 'Cooling water', 'Control'], letter: 'C', colour: '#2563eb' },
  { type: 'bottle-group', label: 'HP bottle group', category: 'storage', level: 300, interfaces: [], letter: 'B', colour: '#1e3a8a' },
  { type: 'mbt-blow', label: 'MBT blow', category: 'consumer', level: 300, criticality: 'vital', duty: 'emergency', demand: 20, storageOnly: true, interfaces: ['Control'], letter: 'M', colour: '#0891b2' },
  { type: 'weapons', label: 'Weapons discharge', category: 'consumer', level: 200, criticality: 'important', duty: 'intermittent', demand: 6, interfaces: ['Control'], letter: 'W', colour: '#b91c1c' },
  { type: 'hyd-topup', label: 'Hydraulic accumulator top-up', category: 'consumer', level: 200, criticality: 'important', duty: 'intermittent', demand: 0.3, interfaces: ['Hydraulics'], letter: 'H', colour: '#15803d' },
  { type: 'diesel-start', label: 'Diesel start air', category: 'consumer', level: 40, criticality: 'important', duty: 'intermittent', demand: 3, interfaces: ['Diesel generator'], letter: 'D', colour: '#a16207' },
  { type: 'lp-services', label: 'LP services (tools, vents)', category: 'consumer', level: 7, criticality: 'non-vital', duty: 'continuous', demand: 1, interfaces: [], letter: 'L', colour: '#7c3aed' },
  { type: 'bibs', label: 'Emergency breathing (BIBS)', category: 'consumer', level: 7, criticality: 'vital', duty: 'emergency', demand: 0.4, interfaces: [], letter: 'E', colour: '#db2777' },
];

export const GENERIC_LAYOUT: ConceptLayout = {
  length_m: 70,
  diameter_m: 7,
  hullStart_m: 8,
  hullEnd_m: 62,
  casing: { x0_m: 10, x1_m: 60, height_m: 1.6 },
  compartments: [
    { id: 'FWD', name: 'Fwd (weapons)', x0_m: 8, x1_m: 18 },
    { id: 'ACC', name: 'Accommodation', x0_m: 18, x1_m: 27 },
    { id: 'CTL', name: 'Control', x0_m: 27, x1_m: 36 },
    { id: 'AUX', name: 'Battery and auxiliaries', x0_m: 36, x1_m: 44 },
    { id: 'MCH', name: 'Machinery (diesels)', x0_m: 44, x1_m: 54 },
    { id: 'MOT', name: 'Motor room', x0_m: 54, x1_m: 62 },
  ],
  decks: [
    { id: 'LWR', name: 'Lower deck', z_m: 1.2 },
    { id: 'UPR', name: 'Upper deck', z_m: 3.8 },
  ],
  items: [
    { id: 'i1', type: 'compressor', x_m: 47, z_m: 1.6, side: 'P', count: 1 },
    { id: 'i2', type: 'compressor', x_m: 50, z_m: 1.6, side: 'S', count: 1 },
    { id: 'i3', type: 'bottle-group', x_m: 13, z_m: 1.5, side: 'C', count: 2 },
    { id: 'i4', type: 'bottle-group', x_m: 57, z_m: 1.5, side: 'C', count: 2 },
    { id: 'i5', type: 'mbt-blow', x_m: 4, z_m: 3.5, side: 'C', count: 2 },
    { id: 'i6', type: 'mbt-blow', x_m: 66, z_m: 3.5, side: 'C', count: 2 },
    { id: 'i7', type: 'weapons', x_m: 11, z_m: 4.4, side: 'C', count: 4 },
    { id: 'i8', type: 'lp-services', x_m: 31, z_m: 4.4, side: 'S', count: 2 },
    { id: 'i9', type: 'hyd-topup', x_m: 39, z_m: 1.8, side: 'P', count: 1 },
    { id: 'i10', type: 'diesel-start', x_m: 49, z_m: 2.2, side: 'C', count: 2 },
    { id: 'i11', type: 'bibs', x_m: 15, z_m: 4.6, side: 'C', count: 2 },
    { id: 'i12', type: 'bibs', x_m: 22, z_m: 4.6, side: 'C', count: 2 },
    { id: 'i13', type: 'bibs', x_m: 32, z_m: 4.6, side: 'C', count: 2 },
    { id: 'i14', type: 'bibs', x_m: 40, z_m: 4.6, side: 'C', count: 1 },
    { id: 'i15', type: 'bibs', x_m: 51, z_m: 4.6, side: 'C', count: 1 },
    { id: 'i16', type: 'bibs', x_m: 58, z_m: 4.6, side: 'C', count: 1 },
  ],
};

export const DEFAULT_PARAMS: GenerationParams = {
  mainHeight_m: 2.6,
  sideOffset_m: 2,
  branchAllowance_m: 1,
  spoolLength_m: 6,
  chestInterfaces: ['Control'],
  rootValves: true,
  bulkheadStopValves: true,
};

/** Values offered for each choice. */
export const CHOICE_VALUES: ChoiceSet = {
  topology: ['spine', 'ring', 'split', 'radial'],
  grouping: ['direct', 'chest'],
  conversion: ['central', 'local'],
  vitalSupply: ['shared', 'dedicated'],
  scale: [1, 1.5],
};

export const DEFAULT_INCLUDE: ChoiceSet = {
  topology: ['spine', 'ring', 'split', 'radial'],
  grouping: ['direct', 'chest'],
  conversion: ['central', 'local'],
  vitalSupply: ['shared', 'dedicated'],
  scale: [1],
};

export const STARTER_DESIGN_RULES: DesignRule[] = [
  { id: 'D1', enabled: true, kind: 'scenario', scenario: 'leak', who: 'vital' },
  { id: 'D2', enabled: true, kind: 'sources-lost', who: 'storageOnly' },
  { id: 'D3', enabled: true, kind: 'limit', output: 'leakWorst', op: '<=', value: 6 },
  { id: 'D4', enabled: false, kind: 'scenario', scenario: 'compartment', who: 'vital' },
];

/** Default ranking: cost and complexity against resilience, equal weights (INVENTED). */
export const DEFAULT_RANKING: Ranking = {
  criteria: ['weightIndex', 'bulkheadPen', 'valves', 'leakWorst', 'compartmentWorst', 'redundancyVital'],
  weights: { weightIndex: 1, bulkheadPen: 1, valves: 1, leakWorst: 1, compartmentWorst: 1, redundancyVital: 1 },
};

export const PRESET_LABELS: Record<string, string> = { 'hp-air': 'HP air example', electrical: 'Electrical distribution example' };

export const defaultConcept = (preset: 'hp-air' | 'electrical' = 'hp-air'): Concept => (preset === 'electrical' ? {
  preset,
  system: structuredClone(EL_SYSTEM),
  library: structuredClone(EL_LIBRARY),
  layout: { ...structuredClone(GENERIC_LAYOUT), items: structuredClone(EL_ITEMS) },
  include: structuredClone(DEFAULT_INCLUDE),
  params: structuredClone(EL_PARAMS),
  designRules: structuredClone(STARTER_DESIGN_RULES),
  detailRules: [],
  ranking: structuredClone(DEFAULT_RANKING),
} : {
  preset,
  system: structuredClone(HP_AIR_SYSTEM),
  library: structuredClone(HP_AIR_LIBRARY),
  layout: structuredClone(GENERIC_LAYOUT),
  include: structuredClone(DEFAULT_INCLUDE),
  params: structuredClone(DEFAULT_PARAMS),
  designRules: structuredClone(STARTER_DESIGN_RULES),
  detailRules: [],
  ranking: structuredClone(DEFAULT_RANKING),
});
