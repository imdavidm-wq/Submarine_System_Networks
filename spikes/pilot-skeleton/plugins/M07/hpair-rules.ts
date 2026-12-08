// Detail rules for generated HP air systems. ALL INVENTED: plausible placeholders to show how detail rules
// turn an architecture into parts. Replace with real practice before drawing any conclusion.
import type { PartRule } from './manifest';

export const HP_AIR_RULES: PartRule[] = [
  { id: 'HV1', on: 'node', category: 'hull-valve', part: 'Hull valve', per: 'item', qty: 1, kind: 'valve', note: 'Each pressure-hull penetration' },
  { id: 'HV2', on: 'node', category: 'hull-valve', part: 'Second-barrier (backup) valve', per: 'item', qty: 1, kind: 'valve', note: 'Two barriers at every hull opening' },
  { id: 'HV3', on: 'node', category: 'hull-valve', part: 'Hull insert piece', per: 'item', qty: 1, kind: 'item' },
  { id: 'CP1', on: 'node', nodeType: 'compressor', part: 'Compressor outlet non-return valve', per: 'item', qty: 1, kind: 'valve' },
  { id: 'CP2', on: 'node', nodeType: 'compressor', part: 'Compressor outlet isolating valve', per: 'item', qty: 1, kind: 'valve' },
  { id: 'BG1', on: 'node', nodeType: 'bottle-group', part: 'Group isolating valve', per: 'item', qty: 1, kind: 'valve' },
  { id: 'BG2', on: 'node', nodeType: 'bottle-group', part: 'Relief valve', per: 'item', qty: 1, kind: 'valve' },
  { id: 'BG3', on: 'node', nodeType: 'bottle-group', part: 'Drain valve', per: 'item', qty: 1, kind: 'valve' },
  { id: 'BG4', on: 'node', nodeType: 'bottle-group', part: 'HP air bottle', per: 'item', qty: 4, kind: 'item' },
  { id: 'TE1', on: 'node', nodeType: 'tee', part: 'Tee fitting', per: 'item', qty: 1, kind: 'item' },
  { id: 'VC1', on: 'node', nodeType: 'valve-chest', part: 'Valve chest body', per: 'item', qty: 1, kind: 'item' },
  { id: 'VC2', on: 'end', nodeType: 'valve-chest', commodity: '*', part: 'Valve chest outlet valve', per: 'item', qty: 1, kind: 'valve', note: 'One per pipe connected to the chest' },
  { id: 'MF1', on: 'node', nodeType: 'manifold', part: 'Central manifold body', per: 'item', qty: 1, kind: 'item' },
  { id: 'MF2', on: 'end', nodeType: 'manifold', commodity: '*', part: 'Manifold outlet valve', per: 'item', qty: 1, kind: 'valve', note: 'One per pipe connected to the manifold' },
  { id: 'US1', on: 'node', category: 'user', part: 'Consumer isolating valve', per: 'item', qty: 1, kind: 'valve' },
  { id: 'US2', on: 'node', category: 'regulator', part: 'Reducing station assembly', per: 'item', qty: 1, kind: 'item' },
  { id: 'US3', on: 'node', category: 'regulator', part: 'Reducing station inlet valve', per: 'item', qty: 1, kind: 'valve' },
  { id: 'EN1', on: 'end', category: '*', commodity: 'air', part: 'Pipe end connection', per: 'item', qty: 1, kind: 'joint' },
  { id: 'RN1', on: 'run', commodity: 'air', sizeBand: '*', part: 'HP pipe spool', per: 'spool', qty: 1, kind: 'item' },
  { id: 'RN2', on: 'run', commodity: 'air', sizeBand: '*', part: 'Spool butt weld', per: 'spool', qty: 2, kind: 'joint' },
  { id: 'RN3', on: 'run', commodity: 'air', sizeBand: '*', part: 'Pipe support', per: 'metre', qty: 0.67, kind: 'item', note: 'About one per 1.5 m' },
  { id: 'XB1', on: 'crossing', type: 'main-wt-bulkhead', part: 'Bulkhead stop valve', per: 'item', qty: 1, kind: 'valve', note: 'Isolate each compartment' },
  { id: 'XB2', on: 'crossing', type: 'main-wt-bulkhead', part: 'Bulkhead penetration piece', per: 'item', qty: 1, kind: 'item' },
  { id: 'XP1', on: 'crossing', type: 'pressure-hull', part: 'Hull penetration piece', per: 'item', qty: 1, kind: 'item' },
  { id: 'XD1', on: 'crossing', type: 'deck', part: 'Deck penetration spigot', per: 'item', qty: 1, kind: 'item' },
];
