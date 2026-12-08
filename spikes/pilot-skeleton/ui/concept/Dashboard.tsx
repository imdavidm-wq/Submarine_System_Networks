// Step 3: dashboard. Overview of the option space (feasible first, discounted greyed with the reason), a matrix
// view, and the selected design with KPIs, an interactive diagram and the detailed analyses as panels.
import { useMemo, useState } from 'preact/hooks';
import type { ArchOption, Concept } from '../../model/concept';
import { OUTPUT_LABELS, type Evaluation, type Outputs } from '../../app/concept/evaluate';
import { analyse } from '../../plugins/M02/compute';
import { conceptVessel, nodeTypesOf } from '../../plugins/M10/generate';
import { CHOICE_TEXT } from './OptionsAndRules';
import { FITTING_FILL, Profile, type Overlay } from './Profile';

const KPIS: (keyof Outputs)[] = ['hullPen', 'bulkheadPen', 'deckPen', 'valves', 'joints', 'items', 'pipe_m', 'conversions', 'interfaces', 'worstLost', 'longest_m'];
const BAR_KPIS: (keyof Outputs)[] = ['bulkheadPen', 'valves', 'joints', 'pipe_m', 'conversions', 'worstLost'];

const fmt = (v: number | null | undefined) => (v === null || v === undefined ? '–' : Number.isInteger(v) ? String(v) : v.toFixed(1));

function ranges(evals: Evaluation[]) {
  return Object.fromEntries(KPIS.map((k) => {
    const vals = evals.map((e) => e.outputs[k]).filter((v): v is number => v !== null);
    return [k, [Math.min(...vals), Math.max(...vals)] as [number, number]];
  })) as Record<keyof Outputs, [number, number]>;
}

/** 0 = best in the option set, 1 = worst. */
const badness = (k: keyof Outputs, v: number | null, r: [number, number]) => {
  if (v === null || r[1] === r[0]) return 0;
  const t = (v - r[0]) / (r[1] - r[0]);
  return OUTPUT_LABELS[k].better === 'low' ? t : 1 - t;
};
const shade = (t: number) => `hsl(${Math.round(120 - 120 * t)}, 65%, 45%)`;

function chips(o: ArchOption) {
  return (Object.keys(CHOICE_TEXT) as (keyof ArchOption)[]).filter((k) => k !== 'scale' || o.scale !== 1).map((k) => CHOICE_TEXT[k].value(o[k]));
}

export function Dashboard({ concept, evals }: { concept: Concept; evals: Evaluation[] }) {
  const feasible = evals.filter((e) => e.feasible);
  const [sortKey, setSortKey] = useState<keyof Outputs>('valves');
  const [showDiscounted, setShowDiscounted] = useState(true);
  const [selectedKey, setSelected] = useState<string | null>(null);
  const [pinned, setPinned] = useState<string[]>([]);
  const [overlay, setOverlay] = useState<Overlay>('level');
  const [failed, setFailed] = useState<string | null>(null);
  const [inspect, setInspect] = useState<string | null>(null);
  const [tab, setTab] = useState<'crossings' | 'parts' | 'interfaces' | 'resilience' | 'structure' | 'rules' | 'compare'>('resilience');
  const [matrixKpi, setMatrixKpi] = useState<keyof Outputs>('valves');
  const r = useMemo(() => ranges(evals), [evals]);
  const selected = evals.find((e) => e.key === selectedKey) ?? feasible[0] ?? evals[0] ?? null;
  const pinnedEvals = pinned.map((k) => evals.find((e) => e.key === k)).filter((e): e is Evaluation => Boolean(e));
  const sorted = [...evals].filter((e) => showDiscounted || e.feasible)
    .sort((a, b) => Number(b.feasible) - Number(a.feasible) || ((a.outputs[sortKey] ?? Infinity) - (b.outputs[sortKey] ?? Infinity)));
  const select = (k: string) => { setSelected(k); setFailed(null); setInspect(null); };
  const togglePin = (k: string) => setPinned((p) => (p.includes(k) ? p.filter((x) => x !== k) : [...p, k].slice(-2)));

  return (
    <div class="dashboard">
      <section class="card">
        <div class="overview-head">
          <h3>{feasible.length} of {evals.length} options meet every design rule</h3>
          <label>Sort by <select value={sortKey} onChange={(e) => setSortKey((e.currentTarget as HTMLSelectElement).value as keyof Outputs)}>
            {KPIS.map((k) => <option key={k} value={k}>{OUTPUT_LABELS[k].label}</option>)}
          </select></label>
          <label><input type="checkbox" checked={showDiscounted} onChange={(e) => setShowDiscounted((e.currentTarget as HTMLInputElement).checked)} /> show discounted</label>
          <span class="hint">Bars: short and green = best in this set; long and red = worst. Click a row to view it; pin up to 2 to compare.</span>
        </div>
        <div class="table-wrap overview">
          <table class="list">
            <thead><tr><th>Pin</th><th>Option</th>{BAR_KPIS.map((k) => <th key={k} class="bar-th">{OUTPUT_LABELS[k].label}</th>)}<th>Status</th></tr></thead>
            <tbody>{sorted.map((e) => (
              <tr key={e.key} class={`clickable ${e.feasible ? '' : 'discounted'} ${selected?.key === e.key ? 'sel' : ''}`} onClick={() => select(e.key)}>
                <td onClick={(ev) => ev.stopPropagation()}><input type="checkbox" checked={pinned.includes(e.key)} onChange={() => togglePin(e.key)} /></td>
                <td>{chips(e.option).map((c) => <span key={c} class="chip">{c}</span>)}</td>
                {BAR_KPIS.map((k) => {
                  const t = badness(k, e.outputs[k], r[k]);
                  return <td key={k} class="bar-cell"><span class="bar" style={{ width: `${10 + 90 * t}%`, background: shade(t) }} /><span class="bar-v">{fmt(e.outputs[k])}</span></td>;
                })}
                <td class="status">{e.feasible ? <span class="badge ok">meets rules</span> : <span class="reason" title={e.rules.filter((x) => !x.pass).map((x) => `${x.rule.id}: ${x.reason}`).join('\n')}>✗ {e.rules.find((x) => !x.pass)!.rule.id}: {e.rules.find((x) => !x.pass)!.reason}</span>}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
        <OptionMatrix evals={evals} kpi={matrixKpi} setKpi={setMatrixKpi} range={r[matrixKpi]} selected={selected?.key ?? null} onSelect={select} />
      </section>

      {selected && (
        <section class="card design">
          <div class="design-head">
            <h3>{chips(selected.option).join(' · ')}</h3>
            {selected.feasible ? <span class="badge ok">meets every design rule</span> : <span class="badge stale">discounted: {selected.rules.filter((x) => !x.pass).map((x) => x.rule.id).join(', ')}</span>}
            <button onClick={() => togglePin(selected.key)}>{pinned.includes(selected.key) ? 'Unpin' : 'Pin to compare'}</button>
            <button onClick={() => window.print()}>Print</button>
          </div>
          <div class="kpis">
            {KPIS.map((k) => {
              const v = selected.outputs[k];
              const t = badness(k, v, r[k]);
              const ref = pinnedEvals.find((p) => p.key !== selected.key);
              const d = ref && v !== null && ref.outputs[k] !== null ? v - ref.outputs[k]! : null;
              return (
                <div key={k} class="kpi" title={OUTPUT_LABELS[k].help}>
                  <div class="kpi-v">{fmt(v)}{OUTPUT_LABELS[k].unit ? <small> {OUTPUT_LABELS[k].unit}</small> : null}</div>
                  <div class="kpi-l">{OUTPUT_LABELS[k].label}</div>
                  <div class="range"><span style={{ left: `${100 * t}%`, background: shade(t) }} /></div>
                  {d !== null && d !== 0 && <div class="delta">{d > 0 ? '+' : ''}{fmt(d)} vs pinned</div>}
                </div>
              );
            })}
          </div>

          <div class="diagram-bar">
            <label>Show <select value={overlay} onChange={(e) => setOverlay((e.currentTarget as HTMLSelectElement).value as Overlay)}>
              <option value="level">pressure levels</option><option value="crossings">boundary crossings</option><option value="heat">failure impact ("heat")</option>
              <option value="criticality">consumer criticality</option><option value="communities">natural groupings (M02)</option>
            </select></label>
            {failed && <button onClick={() => setFailed(null)}>Clear failure</button>}
            <span class="hint">Click a pipe or fitting to fail it. Hover a pipe to see where its length comes from.</span>
          </div>
          <div class="design-body">
            <div class="design-diagram">
              <DesignProfile concept={concept} ev={selected} overlay={overlay} failed={failed} setFailed={setFailed} setInspect={setInspect} />
            </div>
            <aside class="design-side">
              <FailurePanel ev={selected} failed={failed} />
              <PipePanel ev={selected} edgeId={inspect} unit={concept.system.unit} />
            </aside>
          </div>

          <nav class="tabs inner">
            {([['resilience', 'Failures'], ['crossings', 'Crossings'], ['parts', 'Parts'], ['interfaces', 'Interfaces'], ['structure', 'Structure'], ['rules', 'Design rules'], ['compare', `Compare (${pinnedEvals.length})`]] as const).map(([id, label]) => (
              <button key={id} class={tab === id ? 'active' : ''} onClick={() => setTab(id)}>{label}</button>
            ))}
          </nav>
          <div class="panel-body">
            {tab === 'resilience' && <ResiliencePanel ev={selected} onFail={setFailed} />}
            {tab === 'crossings' && <CrossingsPanel concept={concept} ev={selected} />}
            {tab === 'parts' && <PartsPanel ev={selected} />}
            {tab === 'interfaces' && <InterfacesPanel ev={selected} />}
            {tab === 'structure' && <StructurePanel ev={selected} />}
            {tab === 'rules' && <RulesPanel ev={selected} />}
            {tab === 'compare' && <ComparePanel evals={[selected, ...pinnedEvals.filter((p) => p.key !== selected.key)]} ranges={r} />}
          </div>
        </section>
      )}
    </div>
  );
}

function DesignProfile({ concept, ev, overlay, failed, setFailed, setInspect }: {
  concept: Concept; ev: Evaluation; overlay: Overlay; failed: string | null; setFailed: (f: string | null) => void; setInspect: (e: string | null) => void;
}) {
  const communities = useMemo(() => (overlay === 'communities' ? analyse({ systems: [], nodes: ev.variant.nodes, edges: ev.variant.edges }, { runs: 20 }).whole.communities?.membership ?? null : null), [ev, overlay]);
  return <Profile layout={concept.layout} library={concept.library} evaluation={ev} levels={[concept.system.supplyLevel, ...concept.system.levels.filter((l) => l < concept.system.supplyLevel)]}
    unit={concept.system.unit} overlay={overlay} failed={failed} onFail={setFailed} onInspect={setInspect} communities={communities} />;
}

function OptionMatrix({ evals, kpi, setKpi, range, selected, onSelect }: {
  evals: Evaluation[]; kpi: keyof Outputs; setKpi: (k: keyof Outputs) => void; range: [number, number]; selected: string | null; onSelect: (k: string) => void;
}) {
  const topologies = [...new Set(evals.map((e) => e.option.topology))];
  const colKey = (o: ArchOption) => `${o.grouping}|${o.conversion}|${o.vitalSupply}|${o.scale}`;
  const cols = [...new Set(evals.map((e) => colKey(e.option)))];
  const colLabel = (k: string) => {
    const [g, c, v, s] = k.split('|');
    return [CHOICE_TEXT.grouping.value(g), CHOICE_TEXT.conversion.value(c), `vital: ${CHOICE_TEXT.vitalSupply.value(v)}`, s !== '1' ? `×${s}` : ''].filter(Boolean);
  };
  return (
    <div class="matrix-view">
      <div class="overview-head">
        <b>The whole option space at a glance</b>
        <label>colour by <select value={kpi} onChange={(e) => setKpi((e.currentTarget as HTMLSelectElement).value as keyof Outputs)}>
          {KPIS.map((k) => <option key={k} value={k}>{OUTPUT_LABELS[k].label}</option>)}
        </select></label>
        <span class="hint">Rows: topology. Columns: the other choices. Hatched = discounted by a design rule.</span>
      </div>
      <div class="table-wrap">
        <table class="list matrix">
          <thead><tr><th />{cols.map((c) => <th key={c}>{colLabel(c).map((x) => <div key={x}>{x}</div>)}</th>)}</tr></thead>
          <tbody>{topologies.map((t) => (
            <tr key={t}>
              <th>{CHOICE_TEXT.topology.value(t)}</th>
              {cols.map((c) => {
                const e = evals.find((x) => x.option.topology === t && colKey(x.option) === c);
                if (!e) return <td key={c} />;
                const b = badness(kpi, e.outputs[kpi], range);
                return (
                  <td key={c} class={`cell clickable ${e.feasible ? '' : 'hatched'} ${selected === e.key ? 'sel' : ''}`} style={{ background: `hsl(${Math.round(120 - 120 * b)}, 60%, ${e.feasible ? 80 : 92}%)` }}
                    onClick={() => onSelect(e.key)} title={e.feasible ? 'meets every design rule' : e.rules.filter((x) => !x.pass).map((x) => `${x.rule.id}: ${x.reason}`).join('\n')}>
                    {fmt(e.outputs[kpi])}{e.feasible ? '' : ' ✗'}
                  </td>
                );
              })}
            </tr>
          ))}</tbody>
        </table>
      </div>
    </div>
  );
}

function FailurePanel({ ev, failed }: { ev: Evaluation; failed: string | null }) {
  if (!failed) return <div class="side-box"><b>Failure test</b><p class="hint">Click a pipe or fitting on the diagram to see which consumers lose supply.</p></div>;
  const im = ev.resilience.impacts.find((i) => i.element === failed);
  const label = (id: string) => ev.variant.nodes.find((n) => n.id === id)?.label ?? id;
  const crit = (id: string) => String(ev.variant.nodes.find((n) => n.id === id)?.attrs?.criticality ?? '');
  return (
    <div class="side-box failure">
      <b>Failed: {im?.label ?? failed}</b>
      {!im || !im.lost.length ? <p class="ok">No consumer loses supply: there is another route, or nothing depends on it.</p> : (
        <>
          <p><b>{im.lost.length}</b> consumer(s) lose supply{im.lost.some((c) => crit(c) === 'vital') ? <span class="warn">, including {im.lost.filter((c) => crit(c) === 'vital').length} vital</span> : ''}:</p>
          <ul>{im.lost.map((c) => <li key={c} class={crit(c) === 'vital' ? 'warn' : ''}>{label(c)} <span class="hint">{crit(c)}</span></li>)}</ul>
        </>
      )}
    </div>
  );
}

function PipePanel({ ev, edgeId, unit }: { ev: Evaluation; edgeId: string | null; unit: string }) {
  const e = ev.variant.edges.find((x) => x.id === edgeId);
  if (!e) return <div class="side-box"><b>Pipe length</b><p class="hint">Hover a pipe to see where its length comes from.</p></div>;
  const p = e.attrs?.parts as { fa: number; ath: number; vert: number; allowance: number; via: string[] };
  const label = (id: string) => ev.variant.nodes.find((n) => n.id === id)?.label ?? id;
  const total = Number(e.attrs?.length_m);
  const seg = (v: number, c: string, name: string) => (v > 0 ? <span style={{ width: `${(100 * v) / total}%`, background: c }} title={`${name}: ${v} m`} /> : null);
  return (
    <div class="side-box">
      <b>{e.id}: {label(e.from)} → {label(e.to)}</b>
      <div class="len-bar">{seg(p.fa, '#2563eb', 'fore–aft')}{seg(p.ath, '#16a34a', 'athwartships')}{seg(p.vert, '#f59e0b', 'vertical')}{seg(p.allowance, '#94a3b8', 'allowance')}</div>
      <table class="list small">
        <tbody>
          <tr><td>Fore–aft</td><td class="num">{p.fa} m</td></tr>
          <tr><td>Athwartships</td><td class="num">{p.ath} m</td></tr>
          <tr><td>Vertical (to and from main height)</td><td class="num">{p.vert} m</td></tr>
          <tr><td>Branch allowance</td><td class="num">{p.allowance} m</td></tr>
          <tr><td><b>Total</b></td><td class="num"><b>{total} m</b></td></tr>
        </tbody>
      </table>
      <p class="hint">{String(e.attrs?.level)} {unit} · size band {String(e.attrs?.sizeBand)} · demand {String(e.attrs?.demand)}{p.via.length ? ` · passes through ${p.via.join(', ')}` : ''}</p>
    </div>
  );
}

function ResiliencePanel({ ev, onFail }: { ev: Evaluation; onFail: (e: string) => void }) {
  const label = (id: string) => ev.variant.nodes.find((n) => n.id === id)?.label ?? id;
  const top = ev.resilience.impacts.filter((i) => i.lost.length > 0).slice(0, 10);
  return (
    <div class="two-col">
      <div>
        <h4>Worst single failures</h4>
        <table class="list">
          <thead><tr><th>Failure</th><th class="num">Consumers lost</th><th /></tr></thead>
          <tbody>{top.map((i) => (
            <tr key={i.element}><td>{i.label}</td><td class="num">{i.lost.length}</td><td><button onClick={() => onFail(i.element)}>Show</button></td></tr>
          ))}</tbody>
        </table>
      </div>
      <div>
        <h4>All sources lost (storage only)</h4>
        {ev.resilience.allSourcesLost.length
          ? <><p>{ev.resilience.allSourcesLost.length} consumer(s) lose supply with every source out:</p><p class="hint">{ev.resilience.allSourcesLost.map(label).join(', ')}</p></>
          : <p class="ok">Every consumer still reaches storage.</p>}
        <p class="hint">Indicative: one pipe or fitting at a time; no flow or pressure-drop check.</p>
      </div>
    </div>
  );
}

function CrossingsPanel({ concept, ev }: { concept: Concept; ev: Evaluation }) {
  const l = concept.layout;
  const vessel = conceptVessel(l);
  const count = new Map<string, number>();
  for (const c of ev.crossings) count.set(c.boundary, (count.get(c.boundary) ?? 0) + 1);
  const comps = [...l.compartments].sort((a, b) => a.x0_m - b.x0_m);
  const xOf = (b: (typeof vessel.boundaries)[number]) => {
    if (b.id === 'B-MBT-F') return l.hullStart_m;
    if (b.id === 'B-MBT-A') return l.hullEnd_m;
    const c = comps.find((x) => b.between.includes(x.id) && b.type === 'main-wt-bulkhead' && b.between[0] === x.id);
    if (c) return c.x1_m;
    const cc = comps.find((x) => b.between.includes(x.id))!;
    return (cc.x0_m + cc.x1_m) / 2;
  };
  const W = 900, H = 150, s = (W - 40) / l.length_m;
  const max = Math.max(1, ...count.values());
  const bars = vessel.boundaries.map((b) => ({ b, x: xOf(b), n: count.get(b.id) ?? 0 })).filter((x) => x.n > 0);
  const colour = (t: string) => (t === 'pressure-hull' ? '#0f766e' : '#ea580c');
  return (
    <div>
      <h4>Penetrations along the boat <span class="hint">orange: WT bulkheads · green: pressure hull (ends and casing) · decks: {ev.deckCrossings.length}</span></h4>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" class="strip">
        <rect x={20 + l.hullStart_m * s} y={H - 30} width={(l.hullEnd_m - l.hullStart_m) * s} height={10} class="strip-hull" />
        {comps.map((c) => <text key={c.id} x={20 + ((c.x0_m + c.x1_m) / 2) * s} y={H - 5} class="tick">{c.id}</text>)}
        {bars.map(({ b, x, n }) => {
          const h = ((H - 50) * n) / max;
          const casing = b.id.endsWith('-CAS');
          return (
            <g key={b.id}>
              <rect x={20 + x * s - (casing ? 9 : 6)} y={H - 32 - h} width={casing ? 18 : 12} height={h} fill={colour(b.type)} opacity={casing ? 0.6 : 1}><title>{`${b.id} (${b.type}): ${n}`}</title></rect>
              <text x={20 + x * s} y={H - 36 - h} class="tick">{n}</text>
            </g>
          );
        })}
      </svg>
      <details><summary>Penetration register ({ev.crossings.filter((c) => c.type !== 'none').length} rows; columns INVENTED)</summary>
        <table class="list small">
          <thead><tr><th>Boundary</th><th>Type</th><th>From → to</th><th>Pipe</th><th>Fitting</th></tr></thead>
          <tbody>{ev.crossings.map((c, i) => <tr key={i}><td>{c.boundary}</td><td>{c.type}</td><td>{c.from} → {c.to}</td><td>{c.edge}</td><td>{c.fitting ?? '(unvalved run)'}</td></tr>)}</tbody>
        </table>
      </details>
    </div>
  );
}

function PartsPanel({ ev }: { ev: Evaluation }) {
  const kinds = ['valve', 'joint', 'item', 'length'] as const;
  const totals = { valve: ev.parts.totals.valves, joint: ev.parts.totals.joints, item: ev.parts.totals.items, length: ev.parts.totals.length_m };
  const max = Math.max(1, ...ev.parts.byPart.map((p) => p.qty));
  return (
    <div>
      <p><span class="badge exp">INVENTED detail rules</span> {kinds.map((k) => `${fmt(totals[k])} ${k === 'item' ? 'other parts' : k === 'length' ? 'm cable/length' : `${k}s`}`).join(' · ')}</p>
      <table class="list parts">
        <thead><tr><th>Part</th><th>Kind</th><th>Quantity</th><th>From rule(s)</th></tr></thead>
        <tbody>{ev.parts.byPart.map((p) => (
          <tr key={p.part}><td>{p.part}</td><td>{p.kind}</td>
            <td class="bar-cell"><span class="bar" style={{ width: `${8 + (92 * p.qty) / max}%`, background: p.kind === 'valve' ? '#7c3aed' : p.kind === 'joint' ? '#ea580c' : '#64748b' }} /><span class="bar-v">{fmt(Math.round(p.qty * 10) / 10)}</span></td>
            <td>{p.rules.join(', ')}</td></tr>
        ))}</tbody>
      </table>
    </div>
  );
}

function InterfacesPanel({ ev }: { ev: Evaluation }) {
  const bySystem = new Map<string, typeof ev.generated.interfaces>();
  for (const i of ev.generated.interfaces) bySystem.set(i.system, [...(bySystem.get(i.system) ?? []), i]);
  return (
    <div>
      <p>This design needs <b>{ev.generated.interfaces.length}</b> connections from other systems. Each adds work on that system (not explored in this model).</p>
      <table class="list">
        <thead><tr><th>Other system</th><th class="num">Points</th><th>Where</th></tr></thead>
        <tbody>{[...bySystem.entries()].sort((a, b) => b[1].length - a[1].length).map(([s, list]) => (
          <tr key={s}><td>{s}</td><td class="num">{list.length}</td><td class="hint">{list.map((i) => `${i.label} (${i.zone})`).join(', ')}</td></tr>
        ))}</tbody>
      </table>
    </div>
  );
}

function StructurePanel({ ev }: { ev: Evaluation }) {
  const d = useMemo(() => analyse({ systems: [], nodes: ev.variant.nodes, edges: ev.variant.edges }, { runs: 30 }), [ev]);
  const label = (id: string) => ev.variant.nodes.find((n) => n.id === id)?.label ?? id;
  const c = d.whole.communities;
  const counts = new Map<string, number>();
  for (const n of ev.variant.nodes) if (FITTING_FILL[n.type]) counts.set(n.type, (counts.get(n.type) ?? 0) + 1);
  return (
    <div class="two-col">
      <div>
        <h4>Network structure (M02)</h4>
        <table class="list small"><tbody>
          <tr><td>Items / pipes</td><td class="num">{d.whole.nodes} / {d.whole.connections}</td></tr>
          <tr><td>Loops (independent cycles)</td><td class="num">{d.whole.connections - d.whole.nodes + d.whole.components}</td></tr>
          <tr><td>Longest chain (links)</td><td class="num">{d.whole.diameter}</td></tr>
          <tr><td>Natural groupings</td><td class="num">{c ? `${c.count} (Q ${c.q.toFixed(2)})` : '–'}</td></tr>
        </tbody></table>
        <p class="hint">Loops = alternative routes. 0 loops means every item has exactly one supply route.</p>
      </div>
      <div>
        <h4>Hubs <span class="hint">most supply routes pass through these</span></h4>
        <ol>{d.whole.betweenness.top.map((t) => <li key={t.id}>{label(t.id)}</li>)}</ol>
        <h4>Generated transfer items</h4>
        <p>{[...counts.entries()].map(([k, n]) => `${n} ${k}`).join(' · ')}</p>
      </div>
    </div>
  );
}

function RulesPanel({ ev }: { ev: Evaluation }) {
  return (
    <ul class="rule-results">
      {ev.rules.map((r) => <li key={r.rule.id} class={r.pass ? 'ok' : 'warn'}>{r.pass ? '✓' : '✗'} <b>{r.rule.id}</b> {r.reason}</li>)}
      {!ev.rules.length && <li class="hint">No design rules enabled.</li>}
      {ev.generated.notes.map((n) => <li key={n} class="hint">Note: {n}</li>)}
    </ul>
  );
}

function ComparePanel({ evals, ranges: r }: { evals: Evaluation[]; ranges: Record<keyof Outputs, [number, number]> }) {
  if (evals.length < 2) return <p class="hint">Pin one or two options (tick "Pin" in the overview, or "Pin to compare" above) to compare them with the selected one.</p>;
  const typeCount = (e: Evaluation, t: string) => e.variant.nodes.filter((n) => n.type === t).length;
  return (
    <div class="table-wrap">
      <table class="list compare">
        <thead><tr><th />{evals.map((e, i) => <th key={e.key}>{i === 0 ? 'Selected: ' : 'Pinned: '}{chips(e.option).join(' · ')}</th>)}</tr></thead>
        <tbody>
          {KPIS.map((k) => (
            <tr key={k}><td>{OUTPUT_LABELS[k].label}</td>{evals.map((e) => {
              const t = badness(k, e.outputs[k], r[k]);
              return <td key={e.key} class="num" style={{ color: shade(t) }}><b>{fmt(e.outputs[k])}</b></td>;
            })}</tr>
          ))}
          {(['conversion', 'valve-chest', 'tee', 'hull-valve', 'manifold'] as const).map((t) => (
            <tr key={t}><td class="hint">{t} items</td>{evals.map((e) => <td key={e.key} class="num">{typeCount(e, t)}</td>)}</tr>
          ))}
          <tr><td>Design rules</td>{evals.map((e) => <td key={e.key}>{e.feasible ? 'all met' : e.rules.filter((x) => !x.pass).map((x) => x.rule.id).join(', ')}</td>)}</tr>
        </tbody>
      </table>
    </div>
  );
}

export { nodeTypesOf };
