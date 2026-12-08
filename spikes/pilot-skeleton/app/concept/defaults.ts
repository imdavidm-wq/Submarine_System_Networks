// The generic submarine the Concept screen opens with. EVERYTHING HERE IS INVENTED: a plausible
// conventional-submarine arrangement for demonstration, not any real boat (rule 8).
import type { Concept, ConceptDimensions, ChoiceSet, ConceptLayout } from '../../model/concept';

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
    { id: 'i1', kind: 'compressor', x_m: 47, z_m: 1.6, side: 'P', count: 1 },
    { id: 'i2', kind: 'compressor', x_m: 50, z_m: 1.6, side: 'S', count: 1 },
    { id: 'i3', kind: 'bottle-group', x_m: 13, z_m: 1.5, side: 'C', count: 1 },
    { id: 'i4', kind: 'bottle-group', x_m: 57, z_m: 1.5, side: 'C', count: 1 },
    { id: 'i5', kind: 'mbt-blow', x_m: 4, z_m: 3.5, side: 'C', count: 2 },
    { id: 'i6', kind: 'mbt-blow', x_m: 66, z_m: 3.5, side: 'C', count: 2 },
    { id: 'i7', kind: 'weapons', x_m: 11, z_m: 4.4, side: 'C', count: 4 },
    { id: 'i8', kind: 'reducing-station', x_m: 31, z_m: 4.4, side: 'S', count: 1 },
    { id: 'i9', kind: 'hyd-topup', x_m: 39, z_m: 1.8, side: 'P', count: 1 },
    { id: 'i10', kind: 'diesel-start', x_m: 49, z_m: 2.2, side: 'C', count: 2 },
    { id: 'i11', kind: 'bibs', x_m: 15, z_m: 4.6, side: 'C', count: 2 },
    { id: 'i12', kind: 'bibs', x_m: 22, z_m: 4.6, side: 'C', count: 2 },
    { id: 'i13', kind: 'bibs', x_m: 32, z_m: 4.6, side: 'C', count: 2 },
    { id: 'i14', kind: 'bibs', x_m: 40, z_m: 4.6, side: 'C', count: 1 },
    { id: 'i15', kind: 'bibs', x_m: 51, z_m: 4.6, side: 'C', count: 1 },
    { id: 'i16', kind: 'bibs', x_m: 58, z_m: 4.6, side: 'C', count: 1 },
  ],
};

export const DEFAULT_DIMENSIONS: ConceptDimensions = {
  mainHeight_m: 2.6,
  sideOffset_m: 2,
  branchAllowance_m: 1,
  spoolLength_m: 6,
};

/** Values offered for each choice, and the ones ticked when the screen opens. */
export const CHOICE_VALUES: ChoiceSet = {
  topology: ['spine', 'ring', 'split', 'radial'],
  compressors: [1, 2, 3],
  bottleGroups: [2, 4, 6],
  bottlesOutside: [false, true],
  separation: [true, false],
  grouping: ['direct', 'chest'],
  scale: [0.5, 1, 1.5],
};

export const DEFAULT_INCLUDE: ChoiceSet = {
  topology: ['spine', 'ring', 'split', 'radial'],
  compressors: [2],
  bottleGroups: [2, 4],
  bottlesOutside: [false, true],
  separation: [true],
  grouping: ['direct', 'chest'],
  scale: [1],
};

export const defaultConcept = (): Concept => ({
  layout: structuredClone(GENERIC_LAYOUT),
  include: structuredClone(DEFAULT_INCLUDE),
  dimensions: { ...DEFAULT_DIMENSIONS },
  detailRules: [],
});
