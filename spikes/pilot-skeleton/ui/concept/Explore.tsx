// Architecture choices, the generated option set (table and trade-off chart), the selected option in detail,
// and the detail rules.
import { useMemo, useState } from 'preact/hooks';
import type { ArchOption, ChoiceSet, Concept } from '../../model/concept';
import { CHOICE_VALUES } from '../../app/concept/defaults';
import { OUTPUT_LABELS, nonDominated, rulesOf, type Evaluation, type Outputs } from '../../app/concept/evaluate';
import type { PartRule } from '../../plugins/M07/manifest';
import { HP_AIR_RULES } from '../../plugins/M07/hpair-rules';

const CHOICE_LABEL: Record<keyof ArchOption, string> = {
  topology: 'Topology', compressors: 'Compressors', bottleGroups: 'Bottle groups', bottlesOutside: 'Bottle groups outside hull',
  separation: 'Port/stbd separation of sources', grouping: 'Consumer grouping', scale: 'Consumer numbers',
};
const VALUE_LABEL = (k: keyof ArchOption, v: unknown): string => {
  if (k === 'topology') return { spine: 'Single spine', ring: 'Ring main', split: 'Split P/S + cross-connection', radial: 'Radial manifold' }[v as string]!;
  if (k === 'bottlesOutside' || k === 'separation') return v ? 'yes' : 'no';
  if (k === 'grouping') return v === 'chest' ? 'Valve chest per compartment' : 'Direct branches';
  if (k === 'scale') return `×${String(v)}`;
  return String(v);
};
const SHORT: Record<keyof ArchOption, (v: never) => string> = {
  topology: (v: string) => ({ spine: 'Spine', ring: 'Ring', split: 'Split', radial: 'Radial' }[v]!),
  compressors: (v: number) => `${v}`, bottleGroups: (v: number) => `${v}`, bottlesOutside: (v: boolean) => (v ? 'out' : 'in'),
  separation: (v: boolean) => (v ? 'yes' : 'no'), grouping: (v: string) => (v === 'chest' ? 'chest' : 'direct'), scale: (v: number) => `×${v}`,
} as never;

export function Choices({ concept, onChange, count }: { concept: Concept; onChange: (c: Concept) => void; count: number }) {
  const toggle = <K extends keyof ChoiceSet>(k: K, v: ChoiceSet[K][number]) => {
    const cur = concept.include[k] as unknown[];
    const next = cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v];
    if (!next.length) return;
    const ordered = (CHOICE_VALUES[k] as unknown[]).filter((x) => next.includes(x));
    onChange({ ...concept, include: { ...concept.include, [k]: ordered } });
  };
  return (
    <div class="choices">
      <h3>Architecture choices <span class="hint">tick the values to explore</span></h3>
      {(Object.keys(CHOICE_VALUES) as (keyof ChoiceSet)[]).map((k) => (
        <div key={k} class="choice">
          <span class="choice-label">{CHOICE_LABEL[k]}</span>
          {(CHOICE_VALUES[k] as unknown[]).map((v) => (
            <label key={String(v)} class="tick">
              <input type="checkbox" checked={(concept.include[k] as unknown[]).includes(v)} onChange={() => toggle(k, v as never)} />{VALUE_LABEL(k, v)}
            </label>
          ))}
        </div>
      ))}
      <p class={count > 200 ? 'warn' : ''}><b>{count}</b> options generated{count > 200 ? ' (large: tick fewer values for speed)' : ''}.</p>
    </div>
  );
}

const COLS: (keyof Outputs)[] = ['hullPen', 'bulkheadPen', 'deckPen', 'valves', 'joints', 'pipe_m', 'longest_m', 'worstLost', 'consumers'];

export function OptionsTable({ evals, selected, onSelect, keep }: { evals: Evaluation[]; selected: string | null; onSelect: (k: string) => void; keep: Set<string> }) {
  const [sort, setSort] = useState<keyof Outputs>('valves');
  const [asc, setAsc] = useState(true);
  const varying = (Object.keys(CHOICE_LABEL) as (keyof ArchOption)[]).filter((k) => new Set(evals.map((e) => String(e.option[k]))).size > 1);
  const range = Object.fromEntries(COLS.map((c) => {
    const vals = evals.map((e) => e.outputs[c]).filter((v): v is number => v !== null);
    return [c, [Math.min(...vals), Math.max(...vals)]];
  })) as Record<keyof Outputs, [number, number]>;
  const shade = (c: keyof Outputs, v: number | null) => {
    if (v === null) return undefined;
    const [lo, hi] = range[c];
    if (hi === lo) return undefined;
    let t = (v - lo) / (hi - lo);
    if (OUTPUT_LABELS[c].better === 'high') t = 1 - t;
    return `hsl(${Math.round(120 - 120 * t)}, 70%, 88%)`;
  };
  const rows = [...evals].sort((a, b) => ((a.outputs[sort] ?? Infinity) - (b.outputs[sort] ?? Infinity)) * (asc ? 1 : -1));
  return (
    <div class="table-wrap options-table">
      <table class="list">
        <thead>
          <tr>
            <th title="Not beaten on both chart axes by another option">★</th>
            {varying.map((k) => <th key={k}>{CHOICE_LABEL[k]}</th>)}
            {COLS.map((c) => (
              <th key={c} class="sortable" onClick={() => { if (sort === c) setAsc(!asc); else { setSort(c); setAsc(true); } }}>
                {OUTPUT_LABELS[c].label}{OUTPUT_LABELS[c].unit ? ` (${OUTPUT_LABELS[c].unit})` : ''}{sort === c ? (asc ? ' ▲' : ' ▼') : ''}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((e) => (
            <tr key={e.key} class={`${selected === e.key ? 'sel' : ''} clickable`} onClick={() => onSelect(e.key)}>
              <td>{keep.has(e.key) ? '★' : ''}</td>
              {varying.map((k) => <td key={k}>{(SHORT[k] as (v: unknown) => string)(e.option[k])}</td>)}
              {COLS.map((c) => <td key={c} class="num" style={{ background: shade(c, e.outputs[c]) }}>{e.outputs[c] ?? '–'}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      <p class="hint">Green = better, red = worse within this option set. Click a column to sort, a row to see the option drawn.</p>
    </div>
  );
}

const TOPO_COLOUR: Record<string, string> = { spine: '#2563eb', ring: '#16a34a', split: '#ea580c', radial: '#9333ea' };

export function TradeChart({ evals, x, y, setX, setY, selected, onSelect, keep }: {
  evals: Evaluation[]; x: keyof Outputs; y: keyof Outputs; setX: (k: keyof Outputs) => void; setY: (k: keyof Outputs) => void;
  selected: string | null; onSelect: (k: string) => void; keep: Set<string>;
}) {
  const W = 520, H = 340, L = 56, B = 40, T = 12, R = 12;
  const xs = evals.map((e) => e.outputs[x] ?? 0), ys = evals.map((e) => e.outputs[y] ?? 0);
  const [x0, x1] = [Math.min(...xs), Math.max(...xs)], [y0, y1] = [Math.min(...ys), Math.max(...ys)];
  const pad = (a: number, b: number) => (b - a || Math.max(1, Math.abs(a))) * 0.08;
  const sx = (v: number) => L + ((v - (x0 - pad(x0, x1))) / ((x1 + pad(x0, x1)) - (x0 - pad(x0, x1)))) * (W - L - R);
  const sy = (v: number) => H - B - ((v - (y0 - pad(y0, y1))) / ((y1 + pad(y0, y1)) - (y0 - pad(y0, y1)))) * (H - B - T);
  const ticks = (a: number, b: number) => Array.from({ length: 5 }, (_, i) => a + ((b - a) * i) / 4);
  const opts = Object.keys(OUTPUT_LABELS) as (keyof Outputs)[];
  const label = (k: keyof Outputs) => `${OUTPUT_LABELS[k].label}${OUTPUT_LABELS[k].unit ? ` (${OUTPUT_LABELS[k].unit})` : ''}`;
  return (
    <div class="trade">
      <div class="trade-axes">
        <label>x <select value={x} onChange={(e) => setX((e.currentTarget as HTMLSelectElement).value as keyof Outputs)}>{opts.map((o) => <option key={o} value={o}>{label(o)}</option>)}</select></label>
        <label>y <select value={y} onChange={(e) => setY((e.currentTarget as HTMLSelectElement).value as keyof Outputs)}>{opts.map((o) => <option key={o} value={o}>{label(o)}</option>)}</select></label>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" class="chart">
        {ticks(x0, x1).map((t) => <g key={`x${t}`}><line x1={sx(t)} x2={sx(t)} y1={T} y2={H - B} class="gridline" /><text x={sx(t)} y={H - B + 14} class="tick">{Math.round(t * 10) / 10}</text></g>)}
        {ticks(y0, y1).map((t) => <g key={`y${t}`}><line x1={L} x2={W - R} y1={sy(t)} y2={sy(t)} class="gridline" /><text x={L - 6} y={sy(t) + 4} class="tick end">{Math.round(t * 10) / 10}</text></g>)}
        <text x={(L + W - R) / 2} y={H - 6} class="axis-label">{label(x)}</text>
        <text x={14} y={(T + H - B) / 2} class="axis-label" transform={`rotate(-90 14 ${(T + H - B) / 2})`}>{label(y)}</text>
        {evals.map((e) => (
          <circle key={e.key} cx={sx(e.outputs[x] ?? 0)} cy={sy(e.outputs[y] ?? 0)} r={selected === e.key ? 8 : 5.5}
            fill={TOPO_COLOUR[e.option.topology]} fill-opacity={keep.has(e.key) ? 0.95 : 0.35}
            stroke={selected === e.key ? '#111' : keep.has(e.key) ? '#111' : 'none'} stroke-width={selected === e.key ? 2.5 : 1}
            class="clickable" onClick={() => onSelect(e.key)}>
            <title>{`${e.description}\n${label(x)}: ${e.outputs[x] ?? '–'} · ${label(y)}: ${e.outputs[y] ?? '–'}`}</title>
          </circle>
        ))}
      </svg>
      <p class="hint legend-line">
        {Object.entries(TOPO_COLOUR).map(([k, c]) => <span key={k}><span class="sw dot" style={{ background: c }} />{k} </span>)}
        · outlined = not beaten on both axes (lower is better{OUTPUT_LABELS[x].better === 'high' || OUTPUT_LABELS[y].better === 'high' ? ', except consumers' : ''}).
      </p>
    </div>
  );
}

export function OptionSummary({ ev, baseline }: { ev: Evaluation; baseline: Evaluation | null }) {
  const pct = (k: keyof Outputs) => {
    const a = ev.outputs[k], b = baseline?.outputs[k];
    if (a === null || b === null || b === undefined || b === 0 || baseline === ev) return '';
    const d = Math.round((100 * (a - b)) / b);
    return d === 0 ? ' (same)' : ` (${d > 0 ? '+' : ''}${d} %)`;
  };
  return (
    <div class="option-summary">
      <h3>{ev.description}</h3>
      <div class="kpis">
        {COLS.map((c) => (
          <div key={c} class="kpi">
            <div class="kpi-v">{ev.outputs[c] ?? '–'}{OUTPUT_LABELS[c].unit ? <small> {OUTPUT_LABELS[c].unit}</small> : null}</div>
            <div class="kpi-l">{OUTPUT_LABELS[c].label}<span class="delta">{pct(c)}</span></div>
          </div>
        ))}
      </div>
      {baseline && baseline !== ev && <p class="hint">Percentages against the first option in the table ({baseline.description}).</p>}
      <p><b>Weakest point:</b> {ev.resilience.worstElement ? `losing ${ev.resilience.worstElement} cuts off ${ev.resilience.worstLost} of ${ev.resilience.consumers} consumers` : 'none'}{ev.resilience.sharedFailures ? `; ${ev.resilience.sharedFailures} single failures each cut off more than one consumer` : ''}.</p>
      {ev.notes.length > 0 && <p class="warn">{ev.notes.join('; ')}</p>}
      <details>
        <summary>Parts estimate ({ev.parts.byPart.length} part types; every line traceable to a detail rule)</summary>
        <table class="list">
          <thead><tr><th>Part</th><th>Kind</th><th class="num">Quantity</th><th>Rules</th></tr></thead>
          <tbody>{ev.parts.byPart.map((p) => <tr key={p.part}><td>{p.part}</td><td>{p.kind}</td><td class="num">{Math.round(p.qty * 10) / 10}</td><td>{p.rules.join(', ')}</td></tr>)}</tbody>
        </table>
      </details>
    </div>
  );
}

export function RulesPanel({ concept, onChange }: { concept: Concept; onChange: (c: Concept) => void }) {
  const rules = rulesOf(concept);
  const set = (next: PartRule[]) => onChange({ ...concept, detailRules: next });
  const patch = (i: number, p: Partial<PartRule>) => set(rules.map((r, j) => (j === i ? { ...r, ...p } : r)));
  const applies = (r: PartRule) => {
    if (r.on === 'node') return `each ${r.nodeType ?? r.category} item`;
    if (r.on === 'end') return `each pipe end at ${r.nodeType ?? (r.category === '*' ? 'any item' : r.category)}`;
    if (r.on === 'run') return `pipe runs (${r.per})`;
    return `each ${r.type} crossing`;
  };
  const d = concept.dimensions;
  const setDim = (k: keyof typeof d, v: number) => onChange({ ...concept, dimensions: { ...d, [k]: v } });
  return (
    <div class="rules">
      <p><span class="badge exp">INVENTED</span> These detail rules run automatically on every option. They are placeholders: change a quantity and every option updates.</p>
      <div class="dims">
        {([['mainHeight_m', 'Main height above keel (m)'], ['sideOffset_m', 'Port/stbd main offset (m)'], ['branchAllowance_m', 'Allowance per branch (m)'], ['spoolLength_m', 'Max spool length (m)']] as const).map(([k, lab]) => (
          <label key={k}>{lab} <input type="number" step="0.1" value={d[k]} onChange={(e) => setDim(k, Number((e.currentTarget as HTMLInputElement).value))} /></label>
        ))}
      </div>
      <table class="list">
        <thead><tr><th>Rule</th><th>Applies to</th><th>Part</th><th>Qty</th><th>Kind</th><th>Note</th><th /></tr></thead>
        <tbody>{rules.map((r, i) => (
          <tr key={`${r.id}-${i}`}>
            <td>{r.id}</td><td>{applies(r)}</td>
            <td><input value={r.part} onChange={(e) => patch(i, { part: (e.currentTarget as HTMLInputElement).value })} /></td>
            <td><input type="number" step="0.1" class="qty" value={r.qty} onChange={(e) => patch(i, { qty: Number((e.currentTarget as HTMLInputElement).value) })} /></td>
            <td>{r.kind}</td><td class="hint">{r.note ?? ''}</td>
            <td><button class="icon" title="Remove rule" onClick={() => set(rules.filter((_, j) => j !== i))}>×</button></td>
          </tr>
        ))}</tbody>
      </table>
      <button onClick={() => onChange({ ...concept, detailRules: [] })}>Reset to starter rules ({HP_AIR_RULES.length})</button>
    </div>
  );
}

export function useEvaluations(concept: Concept, evaluateAll: (c: Concept) => Evaluation[]) {
  return useMemo(() => evaluateAll(concept), [concept]);
}

export { nonDominated };
