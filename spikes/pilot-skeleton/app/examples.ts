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

/**
 * The HP air paper test was written before ADR-0006 added `via`; its notes say the ring-main legs E06 and E07
 * "pass through Z-CC". The pilot adds that route when loading (pilot log P25), so M06 can count the crossings.
 */
function patchHpAirRoutes(raw: Record<string, unknown>): Record<string, unknown> {
  const p = structuredClone(raw) as { variants: { edges: { id: string; via?: string[] }[] }[] };
  for (const v of p.variants) for (const e of v.edges) if (e.id === 'E06' || e.id === 'E07') e.via = ['Z-CC'];
  return p as unknown as Record<string, unknown>;
}

export function loadExample(key: ExampleKey, options: { raw?: boolean } = {}): Project {
  const base = EXAMPLES[key].raw as Record<string, unknown>;
  const patched = key === 'hpAir' && !options.raw ? patchHpAirRoutes(base) : base;
  const raw = { ...patched, schemaVersion: 0 };
  const r = loadProject(raw);
  if (!r.ok) throw new Error(`example ${key} invalid: ${r.errors.map((e) => `${e.path}: ${e.message}`).join('; ')}`);
  return r.project;
}
