// Placeholder cards for every module that is not built yet (AC-07), straight from docs/status.json.
import type { Plugin } from './plugin';
import { MODULE_ANSWERS, QUESTIONS, modules, stageNames } from './status';

export interface Card { id: string; name: string; answers: string; question: string; stage: string; stageName: string; note: string }

export function placeholderCards(registry: readonly Plugin[]): Card[] {
  const built = new Set(['CORE', ...registry.map((p) => p.id)]);
  return modules.filter((m) => !built.has(m.id)).map((m) => {
    const answers = MODULE_ANSWERS[m.id] ?? '';
    const question = answers.split(',').map((q) => QUESTIONS[q.trim()]).filter(Boolean).join(' / ');
    return {
      id: m.id, name: m.name, answers, question, stage: m.stage, stageName: stageNames[m.stage] ?? m.stage,
      note: m.stage === 'parked' ? 'parked' : `not built (planned for phase ${m.plannedPhase})`,
    };
  });
}
