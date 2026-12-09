// Step 2: the option space (how the placed equipment may be connected) and the three kinds of rule.
import { useState } from 'preact/hooks';
import type { ArchOption, ChoiceSet, Concept, Criticality, DesignRule, ScenarioKind } from '../../model/concept';
import { CRITICALITIES, SCENARIOS, termsOf } from '../../model/concept';
import { CHOICE_VALUES } from '../../model/presets';
import { OUTPUT_LABELS, outLabel, rulesOf, starterRulesOf, type Outputs } from '../../app/concept/evaluate';
import { RULE_TEMPLATES, SCENARIO_TEXT, describeRule } from '../../app/concept/designRules';
import type { PartRule } from '../../plugins/M07/manifest';

export const CHOICE_TEXT: Record<keyof ArchOption, { label: string; help: string; value: (v: unknown) => string }> = {
  topology: {
    label: 'Topology of the supply main',
    help: 'How sources, storage and branches are joined: one main; a ring (two routes to everything); split port and stbd mains with one cross-connection; or everything piped from one central manifold.',
    value: (v) => ({ spine: 'Single spine', ring: 'Ring main', split: 'Split P/S + cross-connection', radial: 'Radial manifold' }[v as string] ?? String(v)),
  },
  grouping: {
    label: 'Consumer grouping',
    help: 'Each consumer branched straight off the main, or two or more in a compartment grouped on a local valve chest or distribution board (fewer runs and joints, but the chest or board is shared).',
    value: (v) => (v === 'chest' ? 'Grouped per compartment' : 'Direct branches'),
  },
  conversion: {
    label: 'Where the level is converted',
    help: 'For consumers below the supply level (generation rule G1): one reducing station or transformer/converter per level for the whole boat, or one per level in each compartment that needs it.',
    value: (v) => (v === 'central' ? 'Central, one per level' : 'Local, per compartment'),
  },
  vitalSupply: {
    label: 'Vital consumers',
    help: 'Vital consumers share conversions (reducing stations, transformers) and chests or boards with the rest, or each gets its own straight off the main.',
    value: (v) => (v === 'dedicated' ? 'Own supply each' : 'Shared'),
  },
  scale: {
    label: 'Sensitivity: consumer numbers',
    help: 'Scale every consumer count to see how each architecture grows. Not an architecture choice.',
    value: (v) => `×${String(v)}`,
  },
};

export function Choices({ concept, onChange, count }: { concept: Concept; onChange: (c: Concept) => void; count: number }) {
  const toggle = (k: keyof ChoiceSet, v: unknown) => {
    const cur = concept.include[k] as unknown[];
    const next = cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v];
    if (!next.length) return;
    onChange({ ...concept, include: { ...concept.include, [k]: (CHOICE_VALUES[k] as unknown[]).filter((x) => next.includes(x)) } });
  };
  const sizes = (Object.keys(CHOICE_VALUES) as (keyof ChoiceSet)[]).map((k) => concept.include[k].length);
  return (
    <div class="choices">
      <h3>Option space <span class="hint">the equipment is fixed by the layout; options are only how it is connected</span></h3>
      {(Object.keys(CHOICE_VALUES) as (keyof ChoiceSet)[]).map((k) => (
        <div key={k} class="choice">
          <div class="choice-head"><b>{CHOICE_TEXT[k].label}</b><span class="hint">{CHOICE_TEXT[k].help}</span></div>
          <div class="choice-values">
            {(CHOICE_VALUES[k] as unknown[]).map((v) => (
              <label key={String(v)} class="tick">
                <input type="checkbox" checked={(concept.include[k] as unknown[]).includes(v)} onChange={() => toggle(k, v)} />{CHOICE_TEXT[k].value(v)}
              </label>
            ))}
          </div>
        </div>
      ))}
      <p class="option-count"><b>{count}</b> options = {sizes.join(' × ')}. Design rules then discount the ones that fail a requirement.</p>
    </div>
  );
}

export const GENERATION_RULES: { id: string; title: string; text: (c: Concept) => string }[] = [
  { id: 'G1', title: 'Level conversion', text: (c) => { const t = termsOf(c.system); return `A consumer more than ${c.system.tolerance} ${c.system.unit} below the supply level (${c.system.supplyLevel} ${c.system.unit}) is fed through a ${t.conversion.toLowerCase()} at the lowest standard level that still covers it (${c.system.levels.join(' / ')} ${c.system.unit}). Placement: option "where the level is converted".`; } },
  { id: 'G2', title: 'Storage-only supply', text: (c) => `A consumer marked "storage only" gets a dedicated ${termsOf(c.system).run.toLowerCase()} from the nearest storage, with its own ${termsOf(c.system).conversion.toLowerCase()} if needed, independent of the sources and the ${termsOf(c.system).main.toLowerCase()}.` },
  { id: 'G3', title: 'Hull penetrations', text: (c) => `Every ${termsOf(c.system).run.toLowerCase()} leaving the pressure hull (to the casing or an MBT) goes through a ${termsOf(c.system).penetration.toLowerCase()} on that boundary.` },
  { id: 'G4', title: 'Local grouping', text: (c) => `With grouping per compartment, two or more consumers in one compartment, on one side and at one level, share a ${termsOf(c.system).chest.toLowerCase()}. Each needs: ${c.params.chestInterfaces.join(', ') || 'nothing'} from other systems.` },
  { id: 'G5', title: 'Supply main', text: (c) => `The ${termsOf(c.system).main.toLowerCase()} runs fore and aft ${c.params.mainHeight_m} m above the keel, port and stbd runs ${c.params.sideOffset_m} m off the centreline. Branches rise or drop to each item, plus ${c.params.branchAllowance_m} m allowance.` },
  { id: 'G6', title: 'Interfaces', text: () => 'Each item lists the other systems it needs (library column "Interfaces"); generated chests or boards add theirs. They are counted, not designed.' },
  { id: 'G7', title: 'Size band', text: (c) => `From the demand each ${termsOf(c.system).run.toLowerCase()} carries when every consumer is fed along its shortest route from the nearest supply: ${c.system.demandBands.map((b) => `${b.band} ≤ ${b.upTo >= 1e9 ? '∞' : b.upTo}`).join(', ')} ${c.system.demandUnit}.` },
  { id: 'G8', title: 'Isolation points', text: (c) => { const t = termsOf(c.system); return `${t.isolators} at every item end of a ${t.run.toLowerCase()} (consumer, ${t.chest.toLowerCase()}, ${t.manifold.toLowerCase()}, ${t.conversion.toLowerCase()}, source, storage, ${t.penetration.toLowerCase()})${(c.params.rootValves ?? true) ? '; one where each branch leaves the ' + t.main.toLowerCase() : ''}${(c.params.bulkheadStopValves ?? true) ? '; a stop valve where a run crosses a WT bulkhead' : ''}. ${t.junction}s have none. A leak or fault is isolated up to the nearest ${t.isolators.toLowerCase()} (one "isolation section").`; } },
];

export function GenerationRules({ concept, onChange }: { concept: Concept; onChange: (c: Concept) => void }) {
  const p = concept.params;
  const set = (k: keyof typeof p, v: unknown) => onChange({ ...concept, params: { ...p, [k]: v } });
  return (
    <div>
      <p class="hint">How a system is built from the layout. Transfer and conversion items come only from these rules. The logic is fixed; the values below can be changed.</p>
      <p class="hint">Failure scenarios used by design rules and the dashboard: an isolated leak (one section shut in), loss of a compartment (flood or fire), side damage in a compartment (from one side to just past the centreline), loss of one source or storage item, loss of a supporting system (every item that needs it), and loss of all sources. Consumers inside the damage are listed but not counted as lost. <span class="badge exp">INVENTED extents</span></p>
      <ul class="gen-rules">{GENERATION_RULES.map((r) => <li key={r.id}><b>{r.id} {r.title}.</b> {r.text(concept)}</li>)}</ul>
      <div class="dims">
        {([['mainHeight_m', 'Main height above keel (m)'], ['sideOffset_m', 'P/S main offset (m)'], ['branchAllowance_m', 'Allowance per branch (m)'], ['spoolLength_m', 'Max spool length (m)']] as const).map(([k, lab]) => (
          <label key={k}>{lab} <input type="number" step="0.1" value={p[k]} onChange={(e) => set(k, Number((e.currentTarget as HTMLInputElement).value))} /></label>
        ))}
        <label><input type="checkbox" checked={p.rootValves ?? true} onChange={(e) => set('rootValves', (e.currentTarget as HTMLInputElement).checked)} /> G8 root valves on branches</label>
        <label><input type="checkbox" checked={p.bulkheadStopValves ?? true} onChange={(e) => set('bulkheadStopValves', (e.currentTarget as HTMLInputElement).checked)} /> G8 bulkhead stop valves</label>
        <label>Valve chest needs (,) <input value={p.chestInterfaces.join(', ')} onChange={(e) => set('chestInterfaces', (e.currentTarget as HTMLInputElement).value.split(',').map((x) => x.trim()).filter(Boolean))} /></label>
      </div>
    </div>
  );
}



export function DesignRules({ concept, onChange, failCounts }: { concept: Concept; onChange: (c: Concept) => void; failCounts: Record<string, number> }) {
  const rules = concept.designRules;
  const set = (next: DesignRule[]) => onChange({ ...concept, designRules: next });
  const patch = (i: number, p: Partial<DesignRule>) => set(rules.map((r, j) => (j === i ? ({ ...r, ...p } as DesignRule) : r)));
  const [kind, setKind] = useState<DesignRule['kind']>('limit');
  const add = () => {
    let n = rules.length + 1;
    while (rules.some((r) => r.id === `D${n}`)) n++;
    const id = `D${n}`;
    const r: DesignRule = kind === 'limit' ? { id, enabled: true, kind, output: 'hullPen', op: '<=', value: 6 }
      : kind === 'survive-shared' ? { id, enabled: true, kind, criticality: 'important' }
      : kind === 'sources-lost' ? { id, enabled: true, kind, who: 'vital' }
      : kind === 'scenario' ? { id, enabled: true, kind, scenario: 'side', who: 'vital' }
      : { id, enabled: true, kind: 'max-lost', value: 4 };
    set([...rules, r]);
  };
  return (
    <div>
      <p class="hint">Requirements that discount options. An option failing any enabled rule is greyed on the dashboard with the reason. <span class="badge exp">INVENTED starter set</span></p>
      <table class="list rules-table">
        <thead><tr><th>On</th><th>Rule</th><th>Settings</th><th>Options failing</th><th /></tr></thead>
        <tbody>{rules.map((r, i) => (
          <tr key={r.id} class={r.enabled ? '' : 'dim'}>
            <td><input type="checkbox" checked={r.enabled} onChange={(e) => patch(i, { enabled: (e.currentTarget as HTMLInputElement).checked })} /></td>
            <td><b>{r.id}</b> {describeRule(r, (k) => outLabel(k, termsOf(concept.system)))}</td>
            <td>
              {r.kind === 'limit' && <>
                <select value={r.output} onChange={(e) => patch(i, { output: (e.currentTarget as HTMLSelectElement).value })}>
                  {(Object.keys(OUTPUT_LABELS) as (keyof Outputs)[]).map((k) => <option key={k} value={k}>{outLabel(k, termsOf(concept.system))}</option>)}
                </select>
                <select value={r.op} onChange={(e) => patch(i, { op: (e.currentTarget as HTMLSelectElement).value as '<=' | '>=' })}><option value="<=">≤</option><option value=">=">≥</option></select>
                <input class="short" type="number" value={r.value} onChange={(e) => patch(i, { value: Number((e.currentTarget as HTMLInputElement).value) })} />
              </>}
              {r.kind === 'survive-shared' && <select value={r.criticality} onChange={(e) => patch(i, { criticality: (e.currentTarget as HTMLSelectElement).value as Criticality })}>{CRITICALITIES.map((c) => <option key={c}>{c}</option>)}</select>}
              {r.kind === 'sources-lost' && <select value={r.who} onChange={(e) => patch(i, { who: (e.currentTarget as HTMLSelectElement).value as 'storageOnly' })}>
                <option value="storageOnly">storage-only consumers</option>{CRITICALITIES.map((c) => <option key={c} value={c}>{c} consumers</option>)}<option value="all">all consumers</option>
              </select>}
              {r.kind === 'max-lost' && <input class="short" type="number" min={0} value={r.value} onChange={(e) => patch(i, { value: Number((e.currentTarget as HTMLInputElement).value) })} />}
              {r.kind === 'scenario' && <>
                <select value={r.who} onChange={(e) => patch(i, { who: (e.currentTarget as HTMLSelectElement).value as 'vital' })}>
                  {CRITICALITIES.map((c) => <option key={c} value={c}>{c} consumers</option>)}<option value="storageOnly">storage-only consumers</option><option value="all">all consumers</option>
                </select>
                <select value={r.scenario} onChange={(e) => patch(i, { scenario: (e.currentTarget as HTMLSelectElement).value as ScenarioKind })}>
                  {SCENARIOS.map((s) => <option key={s} value={s}>after {SCENARIO_TEXT[s]}</option>)}
                </select>
              </>}
            </td>
            <td class="num">{r.enabled ? failCounts[r.id] ?? 0 : '–'}</td>
            <td><button class="icon" title="Delete rule" onClick={() => set(rules.filter((_, j) => j !== i))}>×</button></td>
          </tr>
        ))}</tbody>
      </table>
      <div class="add-row">
        <select value={kind} onChange={(e) => setKind((e.currentTarget as HTMLSelectElement).value as DesignRule['kind'])}>
          {RULE_TEMPLATES.map((t) => <option key={t.kind} value={t.kind}>{t.label}</option>)}
        </select>
        <button class="add" onClick={add}>+ Add design rule</button>
        <span class="hint">{RULE_TEMPLATES.find((t) => t.kind === kind)?.help}</span>
      </div>
    </div>
  );
}

const EMPTY_RULE: PartRule = { id: '', on: 'node', category: 'user', part: '', per: 'item', qty: 1, kind: 'item' };

export function DetailRules({ concept, onChange }: { concept: Concept; onChange: (c: Concept) => void }) {
  const rules = rulesOf(concept);
  const set = (next: PartRule[]) => onChange({ ...concept, detailRules: next });
  const patch = (i: number, p: Partial<PartRule>) => set(rules.map((r, j) => (j === i ? { ...r, ...p } : r)));
  const [draft, setDraft] = useState<PartRule>(EMPTY_RULE);
  const typeOptions = [...concept.library.map((t) => t.type), 'tee', 'valve-chest', 'manifold', 'conversion', 'hull-valve'];
  const applies = (r: PartRule) => {
    const what = r.nodeType ?? (r.category && r.category !== '*' ? `${r.category} items` : 'any item');
    const lv = r.level !== undefined ? ` at ${r.level} ${concept.system.unit}` : '';
    if (r.on === 'node') return `each ${what}${lv}`;
    if (r.on === 'end') return `each pipe end at ${what}`;
    if (r.on === 'run') return `pipe runs${r.sizeBand && r.sizeBand !== '*' ? `, size ${r.sizeBand}` : ''}${lv} (per ${r.per})`;
    return `each ${r.type} crossing`;
  };
  const add = () => {
    if (!draft.part.trim()) return;
    let n = 1;
    while (rules.some((r) => r.id === `U${n}`)) n++;
    const r: PartRule = { ...draft, id: `U${n}` };
    if (r.on !== 'node' && r.on !== 'end') { delete r.nodeType; delete r.category; }
    if (r.on === 'run') { r.commodity = '*'; r.sizeBand = r.sizeBand || '*'; }
    if (r.on === 'end') r.commodity = '*';
    set([...rules, r]);
    setDraft({ ...EMPTY_RULE });
  };
  const d = draft;
  return (
    <div class="rules">
      <p class="hint">The "devil in the detail": applied automatically to every option to estimate parts. <span class="badge exp">INVENTED starter set</span> Change a quantity and every option updates.</p>
      <table class="list">
        <thead><tr><th>Rule</th><th>Applies to</th><th>Part</th><th>Qty</th><th>Kind</th><th>Note</th><th /></tr></thead>
        <tbody>{rules.map((r, i) => (
          <tr key={`${r.id}-${i}`}>
            <td>{r.id}</td><td>{applies(r)}</td>
            <td><input value={r.part} onChange={(e) => patch(i, { part: (e.currentTarget as HTMLInputElement).value })} /></td>
            <td><input type="number" step="0.1" class="qty" value={r.qty} onChange={(e) => patch(i, { qty: Number((e.currentTarget as HTMLInputElement).value) })} /></td>
            <td>{r.kind}</td><td class="hint">{r.note ?? ''}</td>
            <td><button class="icon" title="Delete rule" onClick={() => set(rules.filter((_, j) => j !== i))}>×</button></td>
          </tr>
        ))}</tbody>
      </table>
      <div class="add-rule">
        <b>Add a detail rule:</b>
        <label>For <select value={d.on} onChange={(e) => setDraft({ ...d, on: (e.currentTarget as HTMLSelectElement).value as PartRule['on'] })}>
          <option value="node">each item</option><option value="end">each pipe end at an item</option><option value="run">pipe runs</option><option value="crossing">each boundary crossing</option>
        </select></label>
        {(d.on === 'node' || d.on === 'end') && <label>of type <select value={d.nodeType ?? ''} onChange={(e) => { const v = (e.currentTarget as HTMLSelectElement).value; const { nodeType: _, ...rest } = d; setDraft(v ? { ...rest, nodeType: v, category: '*' } : { ...rest, category: 'user' }); }}>
          <option value="">any consumer</option>{typeOptions.map((t) => <option key={t} value={t}>{t}</option>)}
        </select></label>}
        {d.on === 'crossing' && <label>of <select value={d.type ?? 'main-wt-bulkhead'} onChange={(e) => setDraft({ ...d, type: (e.currentTarget as HTMLSelectElement).value })}>
          <option value="main-wt-bulkhead">WT bulkhead</option><option value="pressure-hull">pressure hull</option><option value="deck">deck</option>
        </select></label>}
        {(d.on === 'node' || d.on === 'run') && <label>at level <input class="short" type="number" placeholder="any" value={d.level ?? ''} onChange={(e) => { const v = (e.currentTarget as HTMLInputElement).value; const { level: _, ...rest } = d; setDraft(v ? { ...rest, level: Number(v) } : rest); }} /></label>}
        <label>part <input value={d.part} placeholder="e.g. Pressure gauge" onInput={(e) => setDraft({ ...d, part: (e.currentTarget as HTMLInputElement).value })} /></label>
        <label>qty <input class="short" type="number" step="0.1" value={d.qty} onChange={(e) => setDraft({ ...d, qty: Number((e.currentTarget as HTMLInputElement).value) })} /></label>
        {d.on === 'run' && <label>per <select value={d.per} onChange={(e) => setDraft({ ...d, per: (e.currentTarget as HTMLSelectElement).value as PartRule['per'] })}><option value="metre">metre</option><option value="spool">spool</option><option value="run">run</option></select></label>}
        <label>kind <select value={d.kind} onChange={(e) => setDraft({ ...d, kind: (e.currentTarget as HTMLSelectElement).value as PartRule['kind'] })}><option value="valve">valve</option><option value="joint">joint</option><option value="item">other part</option><option value="length">length</option></select></label>
        <button class="primary" onClick={add} disabled={!d.part.trim()}>+ Add</button>
      </div>
      <button onClick={() => set([])}>Reset to starter rules ({starterRulesOf(concept).length})</button>
    </div>
  );
}
