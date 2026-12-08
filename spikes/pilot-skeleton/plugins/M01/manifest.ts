// M01-lite: capture by table and CSV, consistency checks, plain layout (docs/modules/M01.md CONTRACT). Answers Q1.
// Its compute() returns the check findings, so they carry provenance like any result.
import type { Plugin } from '../../core/plugin';
import { runChecks, type Finding } from './checks';

export const M01: Plugin<Finding[]> = {
  contractVersion: 1,
  id: 'M01',
  name: 'Capture: draw systems',
  version: '0.1.0',
  kind: 'authoring',
  answers: 'Q1',
  reads: ['vessel', 'systems', 'nodeTypes', 'nodes', 'edges'],
  dependsOn: [],
  settings: [],
  references: ['Mukti2022', 'Mukti2022COMPIT', 'SchulzeBalhorn2025', 'RFC4180'],
  compute: (input) => runChecks(input),
};
