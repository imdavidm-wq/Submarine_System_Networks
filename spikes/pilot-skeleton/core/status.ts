// Trust and stage come only from docs/status.json, read at build time (architecture §3, CORE conclusion 8).
import statusJson from '../../../docs/status.json';
import type { Trust } from '../model/types';

export interface ModuleStatus {
  id: string;
  name: string;
  plannedPhase: number;
  stage: string;
  trust: Trust | null;
}

export const programmePhase: number = statusJson.programmePhase;
export const modules: ModuleStatus[] = statusJson.modules.map((m) => ({
  id: m.id, name: m.name, plannedPhase: m.plannedPhase, stage: m.stage, trust: m.trust as Trust | null,
}));
export const stageNames: Record<string, string> = statusJson.stages;

/** Charter questions, from docs/00-charter.md. */
export const QUESTIONS: Record<string, string> = {
  Q1: 'What does this system look like as a network, and is it drawn correctly?',
  Q2: 'How is it structured: hubs, natural groupings, how tangled?',
  Q3: 'How do two styles or two iterations differ?',
  Q4: 'Where are systems entangled with each other and with spaces?',
  Q5: 'How many boundary crossings (pressure hull, watertight bulkheads, decks) does each style create?',
  Q6: 'Roughly how many parts does each style generate, and of what kind?',
};

/** Which charter question each module answers, from docs/02-module-catalogue.md. */
export const MODULE_ANSWERS: Record<string, string> = {
  CORE: '(infrastructure)', M01: 'Q1', M02: 'Q2', M03: 'Q2', M04: 'Q3', M05: 'Q4', M06: 'Q5', M07: 'Q6',
  M08: 'Q6', M09: 'Q1, Q3', M10: 'Q3', M11: 'Q5', M12: '(none yet)', M13: '(none yet)', M14: 'Q1–Q6 outputs',
};

export function moduleStatus(id: string): ModuleStatus | undefined {
  return modules.find((m) => m.id === id);
}

export function trustOf(id: string): Trust | null {
  return moduleStatus(id)?.trust ?? null;
}

const TRUST_RANK: Record<string, number> = { T0: 0, T1: 1, T2: 2, T3: 3 };
export const trustRank = (t: Trust | null): number => (t === null ? -1 : TRUST_RANK[t] ?? -1);

/** Below T2 every view and report line carries the Experimental mark (architecture §4). */
export const isExperimental = (t: Trust | null): boolean => trustRank(t) < 2;

/** Evidence wording, not a quality score (CORE Q7, after NASA CAS [Babula2009]). */
export function trustWording(t: Trust | null): string {
  switch (t) {
    case 'T3': return 'Validated on a real system';
    case 'T2': return 'Verified against published results';
    case 'T1': return 'Experimental: hand-checked cases only';
    default: return 'Experimental: no evidence yet';
  }
}
