// Published or invented example projects from the G0 paper test (rule 8). They use the pre-v1 shape,
// so they are loaded as version 0 and migrated (pilot log P9).
import meko from '../../../docs/paper-test/meko-power.json';
import hpAir from '../../../docs/paper-test/submarine-hp-air.json';
import corvette from '../../../docs/paper-test/corvette-deck.json';
import { loadProject } from '../model/file';
import type { Project } from '../model/types';

export const EXAMPLES = {
  meko: { label: 'MEKO and radial power (Rigterink 2014, Fig. 5.8)', raw: meko as unknown },
  hpAir: { label: 'Submarine HP air (simplified, after Mukti 2022)', raw: hpAir as unknown },
  corvette: { label: 'Corvette passageways (invented)', raw: corvette as unknown },
} as const;

export type ExampleKey = keyof typeof EXAMPLES;

export function loadExample(key: ExampleKey): Project {
  const raw = { ...(EXAMPLES[key].raw as Record<string, unknown>), schemaVersion: 0 };
  const r = loadProject(raw);
  if (!r.ok) throw new Error(`example ${key} invalid: ${r.errors.map((e) => `${e.path}: ${e.message}`).join('; ')}`);
  return r.project;
}
