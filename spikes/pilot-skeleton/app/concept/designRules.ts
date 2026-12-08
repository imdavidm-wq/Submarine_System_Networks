// Design rules (ADR-0015): requirements that discount options. Built from templates so engineers can add their
// own without code. Each returns pass, or fail with a plain-language reason.
import type { Criticality, DesignRule } from '../../model/concept';
import type { Variant } from '../../model/types';
import type { Resilience } from '../../plugins/M10/resilience';

export const RULE_TEMPLATES: { kind: DesignRule['kind']; label: string; help: string }[] = [
  { kind: 'survive-shared', label: 'Consumers of a criticality survive any single shared failure', help: 'Fails if one pipe or fitting that also cuts off another consumer can cut off a consumer of this class. Losing a consumer\'s own branch is accepted.' },
  { kind: 'sources-lost', label: 'Consumers stay supplied with all sources lost', help: 'With every source (e.g. compressor) out, these consumers must still reach storage.' },
  { kind: 'max-lost', label: 'No single failure loses more than N consumers', help: 'Worst single pipe or fitting failure.' },
  { kind: 'limit', label: 'Output limit', help: 'Any output must stay at or below (or at or above) a value.' },
  { kind: 'scenario', label: 'Consumers keep supply in a failure scenario', help: 'In every instance of the scenario (each leak section, each compartment, each side, each item, each supporting system), consumers of this class outside the damage keep supply.' },
];

export const SCENARIO_TEXT: Record<string, string> = {
  leak: 'an isolated leak', compartment: 'loss of any compartment', side: 'side damage in any compartment',
  equipment: 'loss of any one source or storage item', 'other-system': 'loss of any supporting system', 'all-sources': 'loss of all sources',
};

export interface RuleResult { rule: DesignRule; pass: boolean; reason: string }

const who = (w: 'storageOnly' | Criticality | 'all') => (w === 'storageOnly' ? 'storage-only consumers' : w === 'all' ? 'all consumers' : `${w} consumers`);

export function describeRule(r: DesignRule, outputLabel: (k: string) => string = (k) => k): string {
  switch (r.kind) {
    case 'survive-shared': return `${r.criticality[0]!.toUpperCase()}${r.criticality.slice(1)} consumers survive any single shared failure`;
    case 'sources-lost': return `${who(r.who)[0]!.toUpperCase()}${who(r.who).slice(1)} stay supplied with all sources lost`;
    case 'max-lost': return `No single failure loses more than ${r.value} consumer(s)`;
    case 'limit': return `${outputLabel(r.output)} ${r.op === '<=' ? '≤' : '≥'} ${r.value}`;
    case 'scenario': return `${who(r.who)[0]!.toUpperCase()}${who(r.who).slice(1)} keep supply after ${SCENARIO_TEXT[r.scenario]}`;
  }
}

export function checkRules(
  rules: DesignRule[], v: Variant, res: Resilience, outputs: Record<string, number | null>, outputLabel: (k: string) => string = (k) => k,
): RuleResult[] {
  const attr = (id: string, k: string) => v.nodes.find((n) => n.id === id)?.attrs?.[k];
  const label = (id: string) => v.nodes.find((n) => n.id === id)?.label ?? id;
  return rules.filter((r) => r.enabled).map((r): RuleResult => {
    switch (r.kind) {
      case 'survive-shared': {
        const victims = Object.entries(res.sharedVictims).filter(([c]) => attr(c, 'criticality') === r.criticality);
        return victims.length
          ? { rule: r, pass: false, reason: `${label(victims[0]![0])} is lost if ${victims[0]![1]} fails${victims.length > 1 ? ` (and ${victims.length - 1} more ${r.criticality} consumer(s) exposed)` : ''}` }
          : { rule: r, pass: true, reason: `no shared failure cuts off a ${r.criticality} consumer` };
      }
      case 'sources-lost': {
        const lost = res.allSourcesLost.filter((c) => r.who === 'all' || (r.who === 'storageOnly' ? attr(c, 'storageOnly') === true : attr(c, 'criticality') === r.who));
        return lost.length
          ? { rule: r, pass: false, reason: `${lost.length} ${who(r.who)} lose supply with all sources out, e.g. ${label(lost[0]!)}` }
          : { rule: r, pass: true, reason: `${who(r.who)} still reach storage with all sources out` };
      }
      case 'max-lost':
        return res.worstLost > r.value
          ? { rule: r, pass: false, reason: `${res.worstElement} cuts off ${res.worstLost} consumers` }
          : { rule: r, pass: true, reason: `worst single failure cuts off ${res.worstLost}` };
      case 'scenario': {
        const hit = Object.entries(res.victims[r.scenario] ?? {}).filter(([c]) => r.who === 'all' || (r.who === 'storageOnly' ? attr(c, 'storageOnly') === true : attr(c, 'criticality') === r.who));
        return hit.length
          ? { rule: r, pass: false, reason: `${label(hit[0]![0])} loses supply: ${hit[0]![1]}${hit.length > 1 ? ` (and ${hit.length - 1} more)` : ''}` }
          : { rule: r, pass: true, reason: `${who(r.who)} keep supply after ${SCENARIO_TEXT[r.scenario]}` };
      }
      case 'limit': {
        const val = outputs[r.output];
        if (val === null || val === undefined) return { rule: r, pass: true, reason: `${outputLabel(r.output)} not available` };
        const ok = r.op === '<=' ? val <= r.value : val >= r.value;
        return { rule: r, pass: ok, reason: `${outputLabel(r.output)} is ${val} (limit ${r.op === '<=' ? '≤' : '≥'} ${r.value})` };
      }
    }
  });
}
