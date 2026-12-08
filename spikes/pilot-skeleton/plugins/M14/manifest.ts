// M14 Import and export. Exchange plugin; the pilot answers Q1 as the nearest single question (the catalogue
// says "Q1–Q6 outputs"; logged). Exports: GraphML (for Gephi, yEd, NetworkX), and CSV for any table or matrix
// the other modules produce. DEXPI and GraphML import are deferred.
import type { VariantPlugin } from '../../core/plugin';
import type { Project } from '../../model/types';

const xml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function toGraphML(project: Project, variantId: string): string {
  const v = project.variants.find((x) => x.id === variantId);
  if (!v) throw new Error(`unknown variant ${variantId}`);
  const keys = [
    ['label', 'node'], ['type', 'node'], ['systems', 'node'], ['zone', 'node'], ['deck', 'node'], ['side', 'node'],
    ['system', 'edge'], ['directed', 'edge'], ['via', 'edge'], ['length_m', 'edge'],
  ] as const;
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<graphml xmlns="http://graphml.graphdrawing.org/xmlns">',
    ...keys.map(([k, f]) => `  <key id="${f[0]}_${k}" for="${f}" attr.name="${k}" attr.type="${k === 'length_m' ? 'double' : 'string'}"/>`),
    `  <graph id="${xml(v.id)}" edgedefault="undirected">`,
  ];
  const data = (prefix: string, k: string, val: unknown) =>
    val === undefined || val === null || val === '' ? '' : `<data key="${prefix}_${k}">${xml(Array.isArray(val) ? val.join(';') : String(val))}</data>`;
  for (const n of v.nodes) {
    lines.push(`    <node id="${xml(n.id)}">${['label', 'type', 'systems', 'zone', 'deck', 'side'].map((k) => data('n', k, (n as unknown as Record<string, unknown>)[k])).join('')}</node>`);
  }
  for (const e of v.edges) {
    lines.push(`    <edge id="${xml(e.id)}" source="${xml(e.from)}" target="${xml(e.to)}"${e.directed ? ' directed="true"' : ''}>${data('e', 'system', e.system)}${data('e', 'directed', e.directed)}${data('e', 'via', e.via)}${data('e', 'length_m', e.attrs?.length_m)}</edge>`);
  }
  lines.push('  </graph>', '</graphml>', '');
  return lines.join('\n');
}

const cell = (v: unknown): string => {
  const s = v === undefined || v === null ? '' : Array.isArray(v) ? v.join(';') : typeof v === 'object' ? JSON.stringify(v) : String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** Any list of records as CSV (RFC 4180, CRLF). Columns default to the keys of the first row. */
export function rowsToCsv(rows: readonly object[], columns?: string[]): string {
  const cols = columns ?? Object.keys(rows[0] ?? {});
  return [cols.join(','), ...rows.map((r) => cols.map((c) => cell((r as Record<string, unknown>)[c])).join(','))].join('\r\n') + '\r\n';
}

/** A square or rectangular matrix with row and column labels as CSV. */
export function matrixToCsv(rowLabels: string[], colLabels: string[], m: number[][]): string {
  return [['', ...colLabels].map(cell).join(','), ...rowLabels.map((r, i) => [r, ...(m[i] ?? [])].map(cell).join(','))].join('\r\n') + '\r\n';
}

export const M14: VariantPlugin<{ exports: string[] }> = {
  contractVersion: 1,
  id: 'M14',
  name: 'Import and export',
  version: '0.1.0',
  kind: 'exchange',
  answers: 'Q1',
  reads: ['systems'],
  dependsOn: [],
  settings: [],
  references: ['pyDEXPI2025'],
  compute: () => ({ exports: ['Project JSON', 'GraphML', 'CSV tables', 'DSM CSV', 'Penetration register CSV', 'Parts list CSV'] }),
};
