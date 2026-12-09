// Electrical distribution preset on the same generic submarine. EVERYTHING HERE IS INVENTED: a plausible
// conventional SSK arrangement (diesel generators and a main battery on a 440 V AC main, transformers and
// converters to 115 V AC and 24 V DC), not any real boat (rule 8).
import type { ConceptLayout, EquipmentType, GenerationParams, SystemDef } from './concept';

export const EL_SYSTEM: SystemDef = {
  name: 'Electrical distribution',
  carrier: 'electrical power',
  supplyLevel: 440,
  unit: 'V',
  levels: [440, 115, 24],
  tolerance: 20,
  demandUnit: 'kW',
  demandBands: [{ band: 'XS', upTo: 5 }, { band: 'S', upTo: 50 }, { band: 'M', upTo: 500 }, { band: 'L', upTo: 1e9 }],
  weightFactors: { bands: { XS: 0.2, S: 0.5, M: 2, L: 6 }, valve: 2, hullPen: 20 },
  terms: {
    conversion: 'Transformer/converter', chest: 'Distribution board', manifold: 'Main switchboard', junction: 'Busbar joint',
    penetration: 'Hull cable penetrator', isolator: 'Circuit breaker', isolators: 'Breakers', joints: 'Terminations',
    run: 'Cable', main: 'Main bus', flow: 'Load',
  },
};

export const EL_LIBRARY: EquipmentType[] = [
  { type: 'diesel-gen', label: 'Diesel generator', category: 'source', level: 440, interfaces: ['Fuel', 'Cooling water', 'Control'], letter: 'G', colour: '#2563eb' },
  { type: 'battery', label: 'Main battery', category: 'storage', level: 440, interfaces: [], letter: 'B', colour: '#1e3a8a' },
  { type: 'propulsion', label: 'Propulsion motor', category: 'consumer', level: 440, criticality: 'vital', duty: 'continuous', demand: 2000, interfaces: ['Cooling water', 'Control'], letter: 'P', colour: '#0f172a' },
  { type: 'hp-compressor-motor', label: 'HP air compressor motor', category: 'consumer', level: 440, criticality: 'important', duty: 'intermittent', demand: 90, interfaces: ['HP air'], letter: 'A', colour: '#0891b2' },
  { type: 'hyd-pump', label: 'Hydraulic pump', category: 'consumer', level: 440, criticality: 'important', duty: 'continuous', demand: 75, interfaces: ['Hydraulics'], letter: 'H', colour: '#15803d' },
  { type: 'trim-pump', label: 'Trim and ballast pump', category: 'consumer', level: 440, criticality: 'important', duty: 'intermittent', demand: 30, interfaces: ['Trim and ballast'], letter: 'T', colour: '#4d7c0f' },
  { type: 'galley', label: 'Galley', category: 'consumer', level: 440, criticality: 'non-vital', duty: 'intermittent', demand: 60, interfaces: [], letter: 'K', colour: '#a16207' },
  { type: 'sonar-combat', label: 'Sonar and combat system', category: 'consumer', level: 115, criticality: 'vital', duty: 'continuous', demand: 40, interfaces: ['Cooling water'], letter: 'S', colour: '#b91c1c' },
  { type: 'lighting', label: 'Lighting', category: 'consumer', level: 115, criticality: 'non-vital', duty: 'continuous', demand: 5, interfaces: [], letter: 'L', colour: '#ca8a04' },
  { type: 'nav-comms', label: 'Navigation and communications', category: 'consumer', level: 24, criticality: 'vital', duty: 'continuous', demand: 2, interfaces: [], letter: 'N', colour: '#7c3aed' },
  { type: 'emergency-lighting', label: 'Emergency lighting', category: 'consumer', level: 24, criticality: 'vital', duty: 'emergency', demand: 0.3, storageOnly: true, interfaces: [], letter: 'E', colour: '#db2777' },
];

/** Items on the generic boat (compartments FWD 8–18, ACC 18–27, CTL 27–36, AUX 36–44, MCH 44–54, MOT 54–62). */
export const EL_ITEMS: ConceptLayout['items'] = [
  { id: 'e1', type: 'diesel-gen', x_m: 47, z_m: 1.6, side: 'P', count: 1 },
  { id: 'e2', type: 'diesel-gen', x_m: 50, z_m: 1.6, side: 'S', count: 1 },
  { id: 'e3', type: 'battery', x_m: 40, z_m: 0.9, side: 'C', count: 1 },
  { id: 'e4', type: 'propulsion', x_m: 58, z_m: 2, side: 'C', count: 1 },
  { id: 'e5', type: 'hp-compressor-motor', x_m: 48.5, z_m: 2.4, side: 'C', count: 2 },
  { id: 'e6', type: 'hyd-pump', x_m: 38, z_m: 1.8, side: 'P', count: 2 },
  { id: 'e7', type: 'trim-pump', x_m: 15, z_m: 1.4, side: 'S', count: 1 },
  { id: 'e8', type: 'trim-pump', x_m: 30, z_m: 1.4, side: 'S', count: 1 },
  { id: 'e9', type: 'galley', x_m: 23, z_m: 4.4, side: 'C', count: 1 },
  { id: 'e10', type: 'sonar-combat', x_m: 12, z_m: 4.4, side: 'C', count: 2 },
  { id: 'e11', type: 'sonar-combat', x_m: 31, z_m: 4.4, side: 'P', count: 2 },
  { id: 'e12', type: 'nav-comms', x_m: 29, z_m: 4.6, side: 'S', count: 2 },
  { id: 'e13', type: 'lighting', x_m: 16, z_m: 4.8, side: 'C', count: 1 },
  { id: 'e14', type: 'lighting', x_m: 22, z_m: 4.8, side: 'C', count: 1 },
  { id: 'e15', type: 'lighting', x_m: 34, z_m: 4.8, side: 'C', count: 1 },
  { id: 'e16', type: 'lighting', x_m: 42, z_m: 4.8, side: 'C', count: 1 },
  { id: 'e17', type: 'lighting', x_m: 52, z_m: 4.8, side: 'C', count: 1 },
  { id: 'e18', type: 'lighting', x_m: 60, z_m: 4.8, side: 'C', count: 1 },
  { id: 'e19', type: 'emergency-lighting', x_m: 17, z_m: 5, side: 'C', count: 1 },
  { id: 'e20', type: 'emergency-lighting', x_m: 25, z_m: 5, side: 'C', count: 1 },
  { id: 'e21', type: 'emergency-lighting', x_m: 33, z_m: 5, side: 'C', count: 1 },
  { id: 'e22', type: 'emergency-lighting', x_m: 53, z_m: 5, side: 'C', count: 1 },
  { id: 'e23', type: 'emergency-lighting', x_m: 61, z_m: 5, side: 'C', count: 1 },
];

export const EL_PARAMS: GenerationParams = {
  mainHeight_m: 2.6,
  sideOffset_m: 2,
  branchAllowance_m: 1.5,
  spoolLength_m: 50,
  chestInterfaces: ['Control'],
  rootValves: true,
  bulkheadStopValves: false,
};
