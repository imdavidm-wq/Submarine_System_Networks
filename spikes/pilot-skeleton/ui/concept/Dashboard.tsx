// Step 3: dashboard. Overview of the option space (feasible first, discounted greyed with the reason), a matrix
// view, and the selected design with KPIs, an interactive diagram and the detailed analyses as panels.
import { useMemo, useState } from 'preact/hooks';
import type { ArchOption, Concept } from '../../model/concept';
import { OUTPUT_LABELS, outLabel, scores, tradeOffSet, type Evaluation, type Outputs } from '../../app/concept/evaluate';
import { HP_TERMS, termsOf, type Terms } from '../../model/concept';
import type { Instance } from '../../plugins/M10/resilience';
import type { Ranking, ScenarioKind } from '../../model/concept';
import { DEFAULT_RANKING } from '../../model/presets';
import { analyse } from '../../plugins/M02/compute';
import { conceptVessel, nodeTypesOf } from '../../plugins/M10/generate';
import { CHOICE_TEXT } from './OptionsAndRules';
import { buildLineup, writeLineup, type LineupFormat, type LineupPages } from '../../app/concept/lineup';
import { FITTING_FILL, Profile, type Overlay } from './Profile';

const COST: (keyof Outputs)[] = ['weightIndex', 'bulkheadPen', 'hullPen', 'deckPen', 'valves', 'joints', 'items', 'pipe_m', 'flowLength', 'conversions', 'interfaces'];
const RESILIENCE: (keyof Outputs)[] = ['leakWorst', 'leakMean', 'compartmentWorst', 'sideWorst', 'equipmentWorst', 'otherSystemWorst', 'redundancyVital', 'redundancyAll', 'sections', 'worstLost', 'longest_m'];
const KPIS: (keyof Outputs)[] = [...COST, ...RESILIENCE];
const BAR_KPIS: (keyof Outputs)[] = ['weightIndex', 'bulkheadPen', 'valves', 'leakWorst', 'compartmentWorst', 'sideWorst', 'redundancyVital'];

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

type SortKey = keyof Outputs | 'score';

/** The current system's words; set on each render of the dashboard (one system per model). */
let TERMS: Terms = HP_TERMS;

export function Dashboard({ concept, evals, onChange, projectName = 'Concept study' }: { concept: Concept; evals: Evaluation[]; onChange: (c: Concept) => void; projectName?: string }) {
  TERMS = termsOf(concept.system);
  const feasible = evals.filter((e) => e.feasible);
  const ranking = concept.ranking ?? DEFAULT_RANKING;
  const criteria = ranking.criteria.filter((k): k is keyof Outputs => k in OUTPUT_LABELS);
  const score = useMemo(() => scores(evals, criteria, ranking.weights), [evals, ranking]);
  const star = useMemo(() => tradeOffSet(evals, criteria), [evals, ranking]);
  const [sortKey, setSortKey] = useState<SortKey>('score');
  const [showDiscounted, setShowDiscounted] = useState(true);
  const [onlyStar, setOnlyStar] = useState(false);
  const [selectedKey, setSelected] = useState<string | null>(null);
  const [pinned, setPinned] = useState<string[]>([]);
  const [overlay, setOverlay] = useState<Overlay>('level');
  const [scenario, setScenario] = useState<Instance | null>(null);
  const [inspect, setInspect] = useState<string | null>(null);
  const [tab, setTab] = useState<'scenarios' | 'crossings' | 'parts' | 'interfaces' | 'structure' | 'rules' | 'compare'>('scenarios');
  const [matrixKpi, setMatrixKpi] = useState<keyof Outputs>('leakWorst');
  const [showRanking, setShowRanking] = useState(false);
  const r = useMemo(() => ranges(evals), [evals]);
  const order = (a: Evaluation, b: Evaluation) => (sortKey === 'score'
    ? (score.get(b.key) ?? 0) - (score.get(a.key) ?? 0)
    : (badness(sortKey, a.outputs[sortKey], r[sortKey]) - badness(sortKey, b.outputs[sortKey], r[sortKey])));
  const sorted = [...evals].filter((e) => (showDiscounted || e.feasible) && (!onlyStar || star.has(e.key)))
    .sort((a, b) => Number(b.feasible) - Number(a.feasible) || order(a, b));
  const selected = evals.find((e) => e.key === selectedKey) ?? sorted[0] ?? evals[0] ?? null;
  const pinnedEvals = pinned.map((k) => evals.find((e) => e.key === k)).filter((e): e is Evaluation => Boolean(e));
  const select = (k: string) => { setSelected(k); setScenario(null); setInspect(null); };
  const togglePin = (k: string) => setPinned((p) => (p.includes(k) ? p.filter((x) => x !== k) : [...p, k].slice(-2)));
  const setRanking = (next: Ranking) => onChange({ ...concept, ranking: next });

  const pick = (kind: 'edge' | 'node', id: string) => {
    if (!selected) return;
    const res = selected.resilience;
    if (kind === 'node') {
      const n = selected.variant.nodes.find((x) => x.id === id);
      if (n?.attrs?.category === 'source' || n?.attrs?.category === 'storage') {
        const inst = res.instances.equipment.find((i) => i.key === `Q-${id}`) ?? null;
        setScenario(scenario?.key === inst?.key ? null : inst);
        return;
      }
      if (n?.attrs?.category === 'consumer') return;
    }
    // A pipe or a fitting: shut in the isolation section it belongs to.
    const piece = res.pieces.pieces.find((p) => !p.stub && (kind === 'edge' ? p.edge === id : p.a === id || p.b === id));
    if (!piece) return;
    const s = res.pieces.sectionOf.get(piece.id);
    const inst = res.instances.leak.find((i) => i.key === `S${s}`) ?? null;
    setScenario(scenario?.key === inst?.key ? null : inst);
  };

  return (
    <div class="dashboard">
      <section class="card">
        <div class="overview-head">
          <h3>{feasible.length} of {evals.length} options meet every design rule · {star.size} in the trade-off set ★</h3>
          <label>Sort by <select value={sortKey} onChange={(e) => setSortKey((e.currentTarget as HTMLSelectElement).value as SortKey)}>
            <option value="score">Weighted score</option>
            {KPIS.map((k) => <option key={k} value={k}>{outLabel(k, TERMS)}</option>)}
          </select></label>
          <label><input type="checkbox" checked={onlyStar} onChange={(e) => setOnlyStar((e.currentTarget as HTMLInputElement).checked)} /> only ★</label>
          <label><input type="checkbox" checked={showDiscounted} onChange={(e) => setShowDiscounted((e.currentTarget as HTMLInputElement).checked)} /> show discounted</label>
          <button onClick={() => setShowRanking(!showRanking)}>{showRanking ? 'Hide' : 'Set'} ranking criteria and weights</button>
        </div>
        <p class="hint">★ = no other option is at least as good on every ranking criterion and better on one. Score 0–100 = weighted position between the worst (0) and best (100) of this option set on those criteria: <b>{criteria.map((k) => `${outLabel(k, TERMS)} ×${ranking.weights[k] ?? 0}`).join(', ')}</b> <span class="badge exp">your weights</span></p>
        {showRanking && <RankingPanel ranking={ranking} onChange={setRanking} />}
        <div class="table-wrap overview">
          <table class="list">
            <thead><tr><th>Pin</th><th>Score</th><th>Option</th>{BAR_KPIS.map((k) => <th key={k} class={`bar-th ${OUTPUT_LABELS[k].group ?? ''}`}>{outLabel(k, TERMS)}</th>)}<th>Status</th></tr></thead>
            <tbody>{sorted.map((e) => (
              <tr key={e.key} class={`clickable ${e.feasible ? '' : 'discounted'} ${selected?.key === e.key ? 'sel' : ''}`} onClick={() => select(e.key)}>
                <td onClick={(ev) => ev.stopPropagation()}><input type="checkbox" checked={pinned.includes(e.key)} onChange={() => togglePin(e.key)} /></td>
                <td class="score"><b>{score.get(e.key)}</b>{star.has(e.key) ? ' ★' : ''}</td>
                <td>{chips(e.option).map((c) => <span key={c} class="chip">{c}</span>)}</td>
                {BAR_KPIS.map((k) => {
                  const t = badness(k, e.outputs[k], r[k]);
                  return <td key={k} class="bar-cell"><span class="bar" style={{ width: `${10 + 90 * t}%`, background: shade(t) }} /><span class="bar-v">{fmt(e.outputs[k])}{OUTPUT_LABELS[k].unit === '%' ? '%' : ''}</span></td>;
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
            <span class="badge score-badge">score {score.get(selected.key)}{star.has(selected.key) ? ' ★' : ''}</span>
            {selected.feasible ? <span class="badge ok">meets every design rule</span> : <span class="badge stale">discounted: {selected.rules.filter((x) => !x.pass).map((x) => x.rule.id).join(', ')}</span>}
            <button onClick={() => togglePin(selected.key)}>{pinned.includes(selected.key) ? 'Unpin' : 'Pin to compare'}</button>
            <button onClick={() => window.print()}>Print</button>
            <ExportLineup concept={concept} projectName={projectName} ev={selected} score={score.get(selected.key)} star={star.has(selected.key)} />
          </div>
          {([['Cost and complexity', COST], ['Resilience', RESILIENCE]] as const).map(([title, keys]) => (
            <div key={title}>
              <h4 class="kpi-group">{title}</h4>
              <div class="kpis">
                {keys.map((k) => {
                  const v = selected.outputs[k];
                  const t = badness(k, v, r[k]);
                  const ref = pinnedEvals.find((p) => p.key !== selected.key);
                  const d = ref && v !== null && ref.outputs[k] !== null ? v - ref.outputs[k]! : null;
                  return (
                    <div key={k} class={`kpi ${criteria.includes(k) ? 'criterion' : ''}`} title={OUTPUT_LABELS[k].help}>
                      <div class="kpi-v">{fmt(v)}{OUTPUT_LABELS[k].unit ? <small> {OUTPUT_LABELS[k].unit}</small> : null}</div>
                      <div class="kpi-l">{outLabel(k, TERMS)}</div>
                      <div class="range"><span style={{ left: `${100 * t}%`, background: shade(t) }} /></div>
                      {d !== null && d !== 0 && <div class="delta">{d > 0 ? '+' : ''}{fmt(d)} vs pinned</div>}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}

          <div class="diagram-bar">
            <label>Show <select value={overlay} onChange={(e) => setOverlay((e.currentTarget as HTMLSelectElement).value as Overlay)}>
              <option value="level">pressure levels</option><option value="crossings">boundary crossings</option><option value="isolation">isolation sections (G8)</option>
              <option value="heat">leak impact ("heat")</option><option value="flow">flow carried</option>
              <option value="criticality">consumer criticality</option><option value="communities">natural groupings (M02)</option>
            </select></label>
            {scenario && <button onClick={() => setScenario(null)}>Clear scenario</button>}
            <span class="hint">Click a pipe or fitting to shut in its isolation section; click a compressor or bottle group to put it out of action; use "Show" in the Scenarios tab for compartment and side damage. Hover a pipe for its length.</span>
          </div>
          <div class="design-body">
            <div class="design-diagram">
              <DesignProfile concept={concept} ev={selected} overlay={overlay} failure={scenario} onPick={pick} setInspect={setInspect} />
            </div>
            <aside class="design-side">
              <ScenarioBox ev={selected} inst={scenario} />
              <PipePanel ev={selected} edgeId={inspect} unit={concept.system.unit} />
            </aside>
          </div>

          <nav class="tabs inner">
            {([['scenarios', 'Scenarios'], ['crossings', 'Crossings'], ['parts', 'Parts'], ['interfaces', 'Interfaces'], ['structure', 'Structure'], ['rules', 'Design rules'], ['compare', `Compare (${pinnedEvals.length})`]] as const).map(([id, label]) => (
              <button key={id} class={tab === id ? 'active' : ''} onClick={() => setTab(id)}>{label}</button>
            ))}
          </nav>
          <div class="panel-body">
            {tab === 'scenarios' && <ScenariosPanel ev={selected} onShow={(i) => setScenario(i)} />}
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

function RankingPanel({ ranking, onChange }: { ranking: Ranking; onChange: (r: Ranking) => void }) {
  const toggle = (k: keyof Outputs) => {
    const on = ranking.criteria.includes(k);
    onChange({ criteria: on ? ranking.criteria.filter((x) => x !== k) : [...ranking.criteria, k], weights: { ...ranking.weights, [k]: ranking.weights[k] ?? 1 } });
  };
  const setW = (k: string, w: number) => onChange({ ...ranking, weights: { ...ranking.weights, [k]: w } });
  return (
    <div class="ranking-panel">
      {([['Cost and complexity', COST], ['Resilience', RESILIENCE]] as const).map(([title, keys]) => (
        <div key={title} class="rank-group">
          <b>{title}</b>
          {keys.map((k) => (
            <div key={k} class="rank-row">
              <label title={OUTPUT_LABELS[k].help}><input type="checkbox" checked={ranking.criteria.includes(k)} onChange={() => toggle(k)} /> {outLabel(k, TERMS)}</label>
              {ranking.criteria.includes(k) && <><input type="range" min={0} max={5} step={1} value={ranking.weights[k] ?? 1} onInput={(e) => setW(k, Number((e.currentTarget as HTMLInputElement).value))} /><span class="w">×{ranking.weights[k] ?? 1}</span></>}
            </div>
          ))}
        </div>
      ))}
      <button onClick={() => onChange(structuredClone(DEFAULT_RANKING))}>Reset to default (equal weights)</button>
    </div>
  );
}

function DesignProfile({ concept, ev, overlay, failure, onPick, setInspect }: {
  concept: Concept; ev: Evaluation; overlay: Overlay; failure: Instance | null; onPick: (kind: 'edge' | 'node', id: string) => void; setInspect: (e: string | null) => void;
}) {
  const communities = useMemo(() => (overlay === 'communities' ? analyse({ systems: [], nodes: ev.variant.nodes, edges: ev.variant.edges }, { runs: 20 }).whole.communities?.membership ?? null : null), [ev, overlay]);
  return <Profile layout={concept.layout} library={concept.library} evaluation={ev} levels={[concept.system.supplyLevel, ...concept.system.levels.filter((l) => l < concept.system.supplyLevel)]}
    unit={concept.system.unit} overlay={overlay} failure={failure} onPick={onPick} onInspect={setInspect} communities={communities}
    fittingName={(() => { const t = termsOf(concept.system); return { tee: t.junction, 'valve-chest': t.chest, manifold: t.manifold, conversion: t.conversion, 'hull-valve': t.penetration }; })()} />;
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
          {KPIS.map((k) => <option key={k} value={k}>{outLabel(k, TERMS)}</option>)}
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

function ScenarioBox({ ev, inst }: { ev: Evaluation; inst: Instance | null }) {
  if (!inst) return <div class="side-box"><b>Failure scenario</b><p class="hint">Click a pipe or fitting, or a compressor or bottle group, or use "Show" in the Scenarios tab.</p></div>;
  const label = (id: string) => ev.variant.nodes.find((n) => n.id === id)?.label ?? id;
  const crit = (id: string) => String(ev.variant.nodes.find((n) => n.id === id)?.attrs?.criticality ?? '');
  return (
    <div class="side-box failure">
      <b>{inst.label[0]!.toUpperCase()}{inst.label.slice(1)}</b>
      {inst.lost.length
        ? <><p><b>{inst.lost.length}</b> consumer(s) {inst.kind === 'leak' ? 'beyond the shut-in section ' : 'outside the damage '}lose supply{inst.lost.some((c) => crit(c) === 'vital') ? <span class="warn">, {inst.lost.filter((c) => crit(c) === 'vital').length} vital</span> : ''}:</p>
          <ul>{inst.lost.map((c) => <li key={c} class={crit(c) === 'vital' ? 'warn' : ''}>{label(c)} <span class="hint">{crit(c)}</span></li>)}</ul></>
        : <p class="ok">No consumer {inst.kind === 'leak' ? 'beyond the section' : 'outside the damage'} loses supply.</p>}
      {inst.destroyed.length > 0 && <p class="hint">{inst.kind === 'leak' ? 'Isolated with the section (their branch leaves it, so in any design)' : 'Inside the damage'}: {inst.destroyed.map(label).join(', ')}</p>}
      {inst.bounds && inst.bounds.length > 0 && <p class="hint">Shut in by: {inst.bounds.join('; ')}</p>}
    </div>
  );
}

const SCENARIO_TITLES: Record<ScenarioKind, string> = {
  leak: 'Isolated leak', compartment: 'Compartment loss (flood or fire)', side: 'Side damage', equipment: 'Equipment loss',
  'other-system': 'Supporting-system loss', 'all-sources': 'All sources lost',
};

function ScenariosPanel({ ev, onShow }: { ev: Evaluation; onShow: (i: Instance) => void }) {
  const [open, setOpen] = useState<ScenarioKind | null>(null);
  const label = (id: string) => ev.variant.nodes.find((n) => n.id === id)?.label ?? id;
  const res = ev.resilience;
  return (
    <div>
      <table class="list">
        <thead><tr><th>Scenario</th><th class="num">Cases</th><th>Worst case</th><th class="num">Consumers lost</th><th class="num">Average</th><th /></tr></thead>
        <tbody>{(Object.keys(SCENARIO_TITLES) as ScenarioKind[]).map((k) => {
          const s = res.summary[k];
          const worst = s.worst ?? res.instances[k][0] ?? null;
          return (
            <>
              <tr key={k}>
                <td><b>{SCENARIO_TITLES[k]}</b></td>
                <td class="num">{s.count}</td>
                <td>{s.worst ? s.worst.label : <span class="ok">none loses a consumer</span>}</td>
                <td class="num">{s.worst ? s.worst.lost.length : 0}</td>
                <td class="num">{s.mean}</td>
                <td>{worst && <button onClick={() => onShow(worst)}>Show</button>} {res.instances[k].length > 1 && <button onClick={() => setOpen(open === k ? null : k)}>{open === k ? 'Hide' : 'All'}</button>}</td>
              </tr>
              {open === k && res.instances[k].slice().sort((a, b) => b.lost.length - a.lost.length).map((i) => (
                <tr key={i.key} class="sub-row">
                  <td colSpan={2} class="hint">{i.key}</td><td>{i.label}</td><td class="num">{i.lost.length}</td>
                  <td class="hint">{i.lost.slice(0, 3).map(label).join(', ')}{i.lost.length > 3 ? '…' : ''}</td>
                  <td><button onClick={() => onShow(i)}>Show</button></td>
                </tr>
              ))}
            </>
          );
        })}</tbody>
      </table>
      <p class="hint">Consumers inside the damage (or isolated with a leaking section) are not counted as lost. Indicative: no flow or pressure check; damage extents INVENTED (a compartment; one side to just past the centreline).</p>
      <p>Independent routes: <b>{ev.outputs.redundancyVital}%</b> of vital consumers and <b>{ev.outputs.redundancyAll}%</b> of all consumers have two routes to supply beyond their own branch.</p>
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
            <tr key={k}><td>{outLabel(k, TERMS)}</td>{evals.map((e) => {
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

/** "Export line-up" menu: format x pages, downloads an editable system diagram of the selected option. */
function ExportLineup({ concept, projectName, ev, score, star }: { concept: Concept; projectName: string; ev: Evaluation; score: number | undefined; star: boolean }) {
  const [open, setOpen] = useState(false);
  const [format, setFormat] = useState<LineupFormat>('drawio');
  const [pages, setPages] = useState<LineupPages>('both');
  const [project, setProject] = useState(projectName);
  const download = () => {
    const meta = { project, date: new Date().toISOString().slice(0, 10), star, ...(score !== undefined ? { score } : {}) };
    const out = writeLineup(buildLineup(concept, ev, pages, meta), format);
    const slug = (x: string) => x.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([out.text], { type: out.mime }));
    a.download = `${slug(project) || 'concept'}-${slug(ev.key)}-lineup.${out.ext}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  return (
    <span class="export-lineup">
      <button onClick={() => setOpen(!open)}>Export line-up ▾</button>
      {open && (
        <div class="export-menu">
          <label>Project <input value={project} onInput={(e) => setProject((e.currentTarget as HTMLInputElement).value)} /></label>
          <label>Format <select value={format} onChange={(e) => setFormat((e.currentTarget as HTMLSelectElement).value as LineupFormat)}>
            <option value="drawio">draw.io (editable diagram: diagrams.net, Visio import)</option>
            <option value="svg">SVG (Inkscape, Illustrator, browser)</option>
            <option value="dxf">DXF R12 (AutoCAD and other CAD)</option>
          </select></label>
          <label>Pages <select value={pages} onChange={(e) => setPages((e.currentTarget as HTMLSelectElement).value as LineupPages)}>
            <option value="both">Schematic line-up + to scale</option>
            <option value="schematic">Schematic line-up only</option>
            <option value="scale">To scale only</option>
          </select></label>
          <button class="primary" onClick={download}>Download</button>
        </div>
      )}
    </span>
  );
}
