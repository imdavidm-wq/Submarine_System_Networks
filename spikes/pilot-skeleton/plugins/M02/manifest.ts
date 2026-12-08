// M02 Network structure (docs/modules/M02.md). Answers Q2.
import type { VariantPlugin } from '../../core/plugin';
import { analyse, type M02Data } from './compute';

export type { M02Data } from './compute';

export const M02: VariantPlugin<M02Data> = {
  contractVersion: 1,
  id: 'M02',
  name: 'Network structure',
  version: '0.2.0',
  kind: 'analysis',
  answers: 'Q2',
  reads: ['systems', 'nodes', 'edges'],
  dependsOn: [],
  settings: [
    { key: 'gamma', label: 'Community resolution γ', type: 'number', default: 1, note: 'Rigterink (2014) Eq. 3.6; 1 = standard modularity' },
    { key: 'seed', label: 'First random seed', type: 'number', default: 1 },
    { key: 'runs', label: 'Louvain runs (best Q kept)', type: 'number', default: 50, note: 'MEKO results vary between seeds; the range is reported' },
  ],
  references: ['Rigterink2014', 'graphology-louvain'],
  compute: (input, settings) => analyse(input, settings),
};
