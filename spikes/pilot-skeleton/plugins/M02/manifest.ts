// M02-lite: node and connection counts per system (docs/modules/M02.md CONTRACT). Answers Q2.
import type { Plugin } from '../../core/plugin';
import { countBySystem, type M02Data } from './compute';

export type { M02Data } from './compute';

export const M02: Plugin<M02Data> = {
  contractVersion: 1,
  id: 'M02',
  name: 'Network structure',
  version: '0.1.0',
  kind: 'analysis',
  answers: 'Q2',
  reads: ['systems', 'nodes', 'edges'],
  dependsOn: [],
  settings: [],
  references: ['Rigterink2014'],
  compute: (input) => countBySystem(input),
};
