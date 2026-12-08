// M03 Complexity scores (docs/02-module-catalogue.md). Answers Q2. Depends on M02 communities.
import type { VariantPlugin } from '../../core/plugin';
import { complexity, type M03Data } from './compute';

export type { M03Data } from './compute';

export const M03: VariantPlugin<M03Data> = {
  contractVersion: 1,
  id: 'M03',
  name: 'Complexity scores',
  version: '0.1.0',
  kind: 'analysis',
  answers: 'Q2',
  reads: ['nodes', 'edges'],
  dependsOn: [{ plugin: 'M02', minTrust: null }],
  settings: [
    { key: 'alpha', label: 'Component complexity α (each node)', type: 'number', default: 1, note: 'INVENTED default; Sinha (2013) uses expert estimates' },
    { key: 'beta', label: 'Interface complexity β (each connection end)', type: 'number', default: 1, note: 'INVENTED default' },
    { key: 'randomSamples', label: 'Random networks for P_rand', type: 'number', default: 20 },
    { key: 'seed', label: 'Random seed', type: 'number', default: 1 },
    { key: 'runs', label: 'Louvain runs per random network', type: 'number', default: 20 },
    { key: 'gamma', label: 'Resolution γ for random networks', type: 'number', default: 1, note: 'Keep equal to M02 γ' },
  ],
  references: ['Rigterink2014', 'Sinha2013', 'Paparistodimou2018'],
  compute: (input, settings, deps) => {
    const m02 = deps.M02 as { whole?: { communities?: { membership?: Record<string, number> } | null } } | undefined;
    return complexity(input, settings, m02?.whole?.communities?.membership ?? null);
  },
};
