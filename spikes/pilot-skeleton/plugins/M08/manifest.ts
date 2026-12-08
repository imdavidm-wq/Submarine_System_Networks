// M08 Work-content indicators. Answers Q6 (relative work content). Project scope: for each variant, part
// items and joints (M07), penetrations (M06) and estimated run length (M11), each as a percentage of a
// baseline variant, plus a weighted composite. Never hours or cost: no calibration data exists (catalogue).
// WEIGHTS ARE INVENTED.
import type { ProjectPlugin } from '../../core/plugin';

export const INDICATORS = ['items', 'joints', 'penetrations', 'length_m'] as const;
export type Indicator = (typeof INDICATORS)[number];

export interface M08Data {
  baseline: string;
  rows: { variant: string; label: string; values: Record<Indicator, number>; relative: Record<Indicator, number | null>; composite: number | null; warnings: string[] }[];
  weights: Record<Indicator, number>;
}

const round = (x: number, dp = 1) => Math.round(x * 10 ** dp) / 10 ** dp;

export const M08: ProjectPlugin<M08Data> = {
  contractVersion: 1,
  id: 'M08',
  name: 'Work-content indicators',
  version: '0.1.0',
  kind: 'analysis',
  scope: 'project',
  answers: 'Q6',
  reads: ['systems'],
  dependsOn: [{ plugin: 'M06', minTrust: null }, { plugin: 'M11', minTrust: null }, { plugin: 'M07', minTrust: null }],
  settings: [
    { key: 'baseline', label: 'Baseline variant id (blank = first)', type: 'text', default: '' },
    { key: 'weights', label: 'Indicator weights', type: 'json', default: { items: 1, joints: 1, penetrations: 1, length_m: 1 }, note: 'INVENTED: equal weights' },
  ],
  references: ['Dobson2014', 'Sinha2013', 'Keane2014'],
  computeProject: (input, settings, deps) => {
    const weights = { items: 1, joints: 1, penetrations: 1, length_m: 1, ...(settings.weights as Partial<Record<Indicator, number>> ?? {}) };
    const baseId = String(settings.baseline || input.variants[0]?.id || '');
    const values = new Map(input.variants.map((v) => {
      const m07 = deps.M07?.[v.id] as { totals?: { items: number; joints: number } } | undefined;
      const m06 = deps.M06?.[v.id] as { penetrations?: number } | undefined;
      const m11 = deps.M11?.[v.id] as { total?: number } | undefined;
      return [v.id, { items: m07?.totals?.items ?? 0, joints: m07?.totals?.joints ?? 0, penetrations: m06?.penetrations ?? 0, length_m: m11?.total ?? 0 }];
    }));
    // Where a variant's inputs are incomplete, its indicators are undercounts: say so beside the numbers.
    const warningsFor = (id: string) => {
      const w: string[] = [];
      const m06 = deps.M06?.[id] as { unplaced?: string[]; unknownRoutes?: unknown[] } | undefined;
      const m11 = deps.M11?.[id] as { bySystem?: { unknown: number }[] } | undefined;
      const m07 = deps.M07?.[id] as { unmatchedNodes?: string[] } | undefined;
      if (m06?.unplaced?.length) w.push(`${m06.unplaced.length} connection(s) have an unplaced end: crossings undercounted`);
      if (m06?.unknownRoutes?.length) w.push(`${m06.unknownRoutes.length} route step(s) unknown: crossings undercounted`);
      const unknownLen = (m11?.bySystem ?? []).reduce((s, b) => s + b.unknown, 0);
      if (unknownLen) w.push(`${unknownLen} run length(s) unknown: length and spools undercounted`);
      if (m07?.unmatchedNodes?.length) w.push(`${m07.unmatchedNodes.length} node(s) match no part rule`);
      return w;
    };
    const base = values.get(baseId);
    const rows = input.variants.map((v) => {
      const val = values.get(v.id)!;
      const relative = Object.fromEntries(INDICATORS.map((k) => [k, base && base[k] > 0 ? round((100 * val[k]) / base[k]) : null])) as Record<Indicator, number | null>;
      const used = INDICATORS.filter((k) => relative[k] !== null && weights[k] > 0);
      const wsum = used.reduce((s, k) => s + weights[k], 0);
      const composite = wsum ? round(used.reduce((s, k) => s + weights[k] * relative[k]!, 0) / wsum) : null;
      return { variant: v.id, label: v.label, values: val, relative, composite, warnings: warningsFor(v.id) };
    });
    return { baseline: baseId, rows, weights };
  },
};
