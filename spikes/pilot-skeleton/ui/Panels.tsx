// Tables, checks, results and module cards.
import type { Command, EntityKind } from '../core/commands';
import { isProjectScoped, type Plugin } from '../core/plugin';
import { placeholderCards } from '../core/cards';
import { ALL_VARIANTS, enabledPlugins, settingsFor } from '../core/run';
import { QUESTIONS, moduleStatus, stageNames } from '../core/status';
import type { Project, Result, Variant } from '../model/types';
import { RULES, type Finding } from '../plugins/M01/checks';
import { provenanceOf } from '../app/report';
import { EXPLAIN, ResultView } from './views';
import { EditTable, asBool, asList, asNumber, asText, type Col } from './EditTable';

type Dispatch = (cmd: Command) => void;

const nextId = (prefix: string, ids: string[]) => {
  let i = ids.length + 1;
  while (ids.includes(`${prefix}${i}`)) i++;
  return `${prefix}${i}`;
};

export function Tables({ project, variant, dispatch, findings, onCsv, onExport }: {
  project: Project; variant: Variant; dispatch: Dispatch; findings: Finding[];
  onCsv: (files: FileList) => void; onExport: (kind: 'zones' | 'boundaries' | 'nodes' | 'edges') => void;
}) {
  const flagged = new Set(findings.map((f) => f.ref));
  const upd = (kind: EntityKind, scoped: boolean) => (id: string, patch: Record<string, unknown>) =>
    dispatch({ op: 'update', kind, id, patch, ...(scoped ? { variant: variant.id } : {}) });
  const rm = (kind: EntityKind, scoped: boolean) => (id: string) =>
    dispatch({ op: 'remove', kind, id, ...(scoped ? { variant: variant.id } : {}) });

  const nodeCols: Col<Variant['nodes'][number]>[] = [
    { key: 'id', label: 'ID', get: (n) => n.id, width: '6em' },
    { key: 'type', label: 'Type', get: (n) => n.type, parse: asText('type') },
    { key: 'label', label: 'Label', get: (n) => n.label, parse: asText('label'), width: '16em' },
    { key: 'systems', label: 'Systems (;)', get: (n) => n.systems.join(';'), parse: asList('systems') },
    { key: 'zone', label: 'Zone', get: (n) => n.zone ?? '', parse: asText('zone') },
    { key: 'deck', label: 'Deck', get: (n) => n.deck ?? '', parse: asText('deck') },
    { key: 'side', label: 'Side', get: (n) => n.side ?? '', parse: asText('side'), width: '3em' },
    { key: 'boundary', label: 'On boundary', get: (n) => n.boundary ?? '', parse: asText('boundary') },
  ];
  const edgeCols: Col<Variant['edges'][number]>[] = [
    { key: 'id', label: 'ID', get: (e) => e.id, width: '6em' },
    { key: 'system', label: 'System', get: (e) => e.system, parse: asText('system') },
    { key: 'from', label: 'From', get: (e) => e.from, parse: asText('from') },
    { key: 'to', label: 'To', get: (e) => e.to, parse: asText('to') },
    { key: 'directed', label: 'Directed', get: (e) => String(e.directed), parse: asBool('directed'), kind: 'bool', width: '5em' },
    { key: 'via', label: 'Via zones (;)', get: (e) => (e.via ?? []).join(';'), parse: (t) => ({ via: t ? t.split(';').map((x) => x.trim()) : undefined }) },
    { key: 'class', label: 'Class', get: (e) => String(e.attrs?.class ?? ''), parse: (t) => ({ attrs: { class: t || undefined } }) },
  ];
  // Attribute edits must merge into the row's own attrs, so build the patch from the row being edited.
  const updEdge = (id: string, patch: Record<string, unknown>) => {
    if ('attrs' in patch) {
      const own = variant.edges.find((e) => e.id === id)?.attrs ?? {};
      const cls = (patch.attrs as Record<string, unknown>).class;
      const attrs = { ...own };
      if (cls === undefined) delete attrs.class; else attrs.class = cls;
      return upd('edges', true)(id, { attrs });
    }
    return upd('edges', true)(id, patch);
  };
  const zoneCols: Col<Project['vessel']['zones'][number]>[] = [
    { key: 'id', label: 'ID', get: (z) => z.id, width: '6em' },
    { key: 'name', label: 'Name', get: (z) => z.name, parse: asText('name'), width: '18em' },
    { key: 'deck', label: 'Deck', get: (z) => z.deck ?? '', parse: asText('deck') },
    { key: 'order', label: 'Longitudinal order', get: (z) => String(z.longitudinalOrder), parse: asNumber('longitudinalOrder') },
    { key: 'side', label: 'Side', get: (z) => z.side, parse: asText('side'), width: '3em' },
  ];
  const boundaryCols: Col<Project['vessel']['boundaries'][number]>[] = [
    { key: 'id', label: 'ID', get: (b) => b.id, width: '8em' },
    { key: 'between', label: 'Between (;)', get: (b) => b.between.join(';'), parse: asList('between') },
    { key: 'type', label: 'Type', get: (b) => b.type, parse: asText('type') },
  ];
  const deckCols: Col<Project['vessel']['decks'][number]>[] = [
    { key: 'id', label: 'ID', get: (d) => d.id, width: '6em' },
    { key: 'name', label: 'Name', get: (d) => d.name, parse: asText('name') },
    { key: 'order', label: 'Order (top = 1)', get: (d) => String(d.order), parse: asNumber('order') },
  ];
  const systemCols: Col<Project['systems'][number]>[] = [
    { key: 'id', label: 'ID', get: (s) => s.id, width: '6em' },
    { key: 'code', label: 'Code', get: (s) => s.code, parse: asText('code') },
    { key: 'name', label: 'Name', get: (s) => s.name, parse: asText('name') },
    { key: 'commodity', label: 'Commodity', get: (s) => s.commodity, parse: asText('commodity') },
  ];
  const typeCols: Col<Project['nodeTypes'][number]>[] = [
    { key: 'id', label: 'ID', get: (t) => t.id, width: '10em' },
    { key: 'name', label: 'Name', get: (t) => t.name, parse: asText('name') },
    { key: 'category', label: 'Category', get: (t) => t.category, parse: asText('category') },
  ];

  const firstType = project.nodeTypes[0]?.id;
  return (
    <div class="tables">
      <section class="csv-box">
        <strong>CSV entry.</strong> Choose one or more CSV files (zones, boundaries, nodes, edges; any order). The table type is read from the header row. Each file replaces that table in variant <b>{variant.id}</b>.
        <div class="csv-row">
          <input type="file" accept=".csv,text/csv" multiple onChange={(e) => { const f = (e.currentTarget as HTMLInputElement).files; if (f?.length) onCsv(f); (e.currentTarget as HTMLInputElement).value = ''; }} />
          <span class="hint">Columns: nodes <code>id,type,label,systems,zone,deck,side,boundary[,category]</code> · edges <code>id,system,from,to,directed,via,class,sizeBand,length_m</code> · zones <code>id,name,deck,longitudinalOrder,side</code> · boundaries <code>id,between,type</code>. Use <code>;</code> between several values.</span>
        </div>
        <div class="csv-row">Download as CSV: {(['zones', 'boundaries', 'nodes', 'edges'] as const).map((k) => <button key={k} onClick={() => onExport(k)}>{k}</button>)}</div>
      </section>

      <h3>Nodes ({variant.nodes.length})</h3>
      <EditTable rows={variant.nodes} cols={nodeCols} onCommit={upd('nodes', true)} onRemove={rm('nodes', true)} flagged={flagged}
        {...(firstType ? { onAdd: () => dispatch({ op: 'add', kind: 'nodes', variant: variant.id, item: { id: nextId('N', variant.nodes.map((n) => n.id)), type: firstType, label: 'New node', systems: [] } }) } : {})}
        addLabel={firstType ? 'Add node' : 'Add a node type first'} />

      <h3>Connections ({variant.edges.length})</h3>
      <EditTable rows={variant.edges} cols={edgeCols} onCommit={updEdge} onRemove={rm('edges', true)} flagged={flagged}
        {...(variant.nodes.length >= 2 && project.systems.length ? { onAdd: () => dispatch({ op: 'add', kind: 'edges', variant: variant.id, item: { id: nextId('E', variant.edges.map((e) => e.id)), system: project.systems[0]!.id, from: variant.nodes[0]!.id, to: variant.nodes[1]!.id, directed: false } }) } : {})}
        addLabel="Add connection" />

      <h3>Vessel: zones ({project.vessel.zones.length})</h3>
      <EditTable rows={project.vessel.zones} cols={zoneCols} onCommit={upd('zones', false)} onRemove={rm('zones', false)}
        onAdd={() => dispatch({ op: 'add', kind: 'zones', item: { id: nextId('Z', project.vessel.zones.map((z) => z.id)), name: 'New zone', longitudinalOrder: project.vessel.zones.length + 1, side: 'C' } })} addLabel="Add zone" />
      <h3>Vessel: boundaries ({project.vessel.boundaries.length})</h3>
      <EditTable rows={project.vessel.boundaries} cols={boundaryCols} onCommit={upd('boundaries', false)} onRemove={rm('boundaries', false)}
        {...(project.vessel.zones.length ? { onAdd: () => dispatch({ op: 'add', kind: 'boundaries', item: { id: nextId('B', project.vessel.boundaries.map((b) => b.id)), between: [project.vessel.zones[0]!.id, 'sea'], type: 'none' } }) } : {})}
        addLabel="Add boundary" />
      <div class="two-col">
        <div>
          <h3>Decks</h3>
          <EditTable rows={project.vessel.decks} cols={deckCols} onCommit={upd('decks', false)} onRemove={rm('decks', false)}
            onAdd={() => dispatch({ op: 'add', kind: 'decks', item: { id: nextId('D', project.vessel.decks.map((d) => d.id)), name: 'New deck', order: project.vessel.decks.length + 1 } })} addLabel="Add deck" />
        </div>
        <div>
          <h3>Systems</h3>
          <EditTable rows={project.systems} cols={systemCols} onCommit={upd('systems', false)} onRemove={rm('systems', false)}
            onAdd={() => dispatch({ op: 'add', kind: 'systems', item: { id: nextId('S-', project.systems.map((s) => s.id)), code: 'NEW', name: 'New system', commodity: 'unknown' } })} addLabel="Add system" />
        </div>
      </div>
      <h3>Node types</h3>
      <p class="hint">Category must be one of: source, conditioner, store, regulator, junction, switchboard, user, hull-valve, boundary-opening, vertical, terminal.</p>
      <EditTable rows={project.nodeTypes} cols={typeCols} onCommit={upd('nodeTypes', false)} onRemove={rm('nodeTypes', false)}
        onAdd={() => dispatch({ op: 'add', kind: 'nodeTypes', item: { id: nextId('type-', project.nodeTypes.map((t) => t.id)), name: 'New type', category: 'junction' } })} addLabel="Add node type" />
    </div>
  );
}

export function Checks({ findings }: { findings: Finding[] }) {
  return (
    <div>
      <p>M01-lite checks report problems; they never change the design. Errors make counts and crossings unreliable; warnings are worth a look.</p>
      {findings.length === 0 ? <p class="ok">No findings in this variant.</p> : (
        <table class="list">
          <thead><tr><th>Rule</th><th>Level</th><th>Item</th><th>Finding</th></tr></thead>
          <tbody>{findings.map((f, i) => <tr key={i} class={f.level}><td>{f.rule}</td><td>{f.level}</td><td>{f.ref}</td><td>{f.message}</td></tr>)}</tbody>
        </table>
      )}
      <h3>Rules</h3>
      <table class="list">
        <thead><tr><th>ID</th><th>Level</th><th>Rule</th><th>Why it matters</th><th>Source</th></tr></thead>
        <tbody>{RULES.map((r) => <tr key={r.id}><td>{r.id}</td><td>{r.level}</td><td>{r.description}</td><td>{r.explanation}</td><td>{r.source}</td></tr>)}</tbody>
      </table>
    </div>
  );
}

export function ProvenanceBox({ result }: { result: Result }) {
  const p = provenanceOf(result);
  return (
    <div class={`prov ${p.stale ? 'stale' : ''}`}>
      {p.experimental && <span class="badge exp">{p.trust}</span>}
      {!p.experimental && <span class="badge ok">{p.trust}</span>}
      {p.stale && <span class="badge stale">Stale: the design changed since this was computed</span>}
      <div class="prov-grid">
        <span>Plugin</span><span>{p.plugin} v{p.pluginVersion}</span>
        <span>Settings</span><span>{p.settings}</span>
        <span>Input hash</span><code title={p.inputHash}>{p.inputHash.slice(0, 23)}…</code>
        <span>Computed</span><span>{new Date(p.createdAt).toLocaleString('en-GB')}</span>
      </div>
    </div>
  );
}

export function SettingsEditor({ plugin, project, dispatch }: { plugin: Plugin; project: Project; dispatch: Dispatch }) {
  if (!plugin.settings.length) return null;
  const current = settingsFor(plugin, project);
  const set = (key: string, value: unknown) =>
    dispatch({ op: 'setSettings', plugin: plugin.id, settings: { ...(project.pluginSettings[plugin.id] ?? {}), [key]: value } });
  return (
    <details class="settings">
      <summary>Settings{Object.keys(project.pluginSettings[plugin.id] ?? {}).length ? ' (changed)' : ''}</summary>
      {plugin.settings.map((s) => (
        <div key={s.key} class="setting">
          <label>{s.label}</label>
          {s.type === 'json' ? (
            <textarea key={JSON.stringify(current[s.key])} rows={8} defaultValue={JSON.stringify(current[s.key], null, 1)}
              onBlur={(e) => {
                const text = (e.currentTarget as HTMLTextAreaElement).value;
                try { set(s.key, JSON.parse(text)); } catch { window.alert(`${s.label}: not valid JSON, not saved`); }
              }} />
          ) : s.type === 'boolean' ? (
            <input type="checkbox" checked={Boolean(current[s.key])} onChange={(e) => set(s.key, (e.currentTarget as HTMLInputElement).checked)} />
          ) : (
            <input key={String(current[s.key])} defaultValue={String(current[s.key] ?? '')}
              onBlur={(e) => {
                const v = (e.currentTarget as HTMLInputElement).value;
                if (v !== String(current[s.key] ?? '')) set(s.key, s.type === 'number' ? Number(v) : v);
              }} />
          )}
          {s.note && <span class={`hint ${/INVENTED/.test(s.note) ? 'invented' : ''}`}>{s.note}</span>}
        </div>
      ))}
      {project.pluginSettings[plugin.id] && <button onClick={() => dispatch({ op: 'setSettings', plugin: plugin.id, settings: {} })}>Reset to defaults</button>}
    </details>
  );
}

export function ResultCard({ plugin, project, variant, dispatch, onRun }: {
  plugin: Plugin; project: Project; variant: Variant; dispatch: Dispatch; onRun: (plugin?: Plugin) => void;
}) {
  const target = isProjectScoped(plugin) ? ALL_VARIANTS : variant.id;
  const r = project.results.find((x) => x.plugin === plugin.id && x.variant === target);
  return (
    <section class="card result">
      <header>
        <h3>{plugin.id} · {plugin.name}</h3>
        <span class="q">{plugin.answers}: {QUESTIONS[plugin.answers]}</span>
        <button onClick={() => onRun(plugin)}>{r ? (r.stale ? 'Recompute (stale)' : 'Recompute') : 'Compute'}</button>
      </header>
      <p class="explain">{EXPLAIN[plugin.id]}</p>
      {!r ? <p class="empty">Not computed{isProjectScoped(plugin) ? '' : ` for variant ${variant.id}`} yet.</p> : (
        <div class={r.stale ? 'dim' : ''}>
          <ResultView plugin={plugin.id} data={r.data} />
          <ProvenanceBox result={r} />
        </div>
      )}
      <SettingsEditor plugin={plugin} project={project} dispatch={dispatch} />
    </section>
  );
}

const PROJECT_LEVEL = ['M04', 'M05', 'M08'];

export function Results({ project, variant, registry, dispatch, onRun, only }: {
  project: Project; variant: Variant; registry: readonly Plugin[]; dispatch: Dispatch; onRun: (plugin?: Plugin) => void; only?: 'compare' | 'variant';
}) {
  const { enabled, disabled } = enabledPlugins(project, registry);
  const shown = enabled.filter((p) => p.id !== 'M09' && p.id !== 'M14' && (only === 'compare' ? PROJECT_LEVEL.includes(p.id) : !PROJECT_LEVEL.includes(p.id)));
  return (
    <div>
      <div class="bar"><button class="primary" onClick={() => onRun()}>Compute all enabled modules on all variants</button></div>
      {shown.map((p) => <ResultCard key={p.id} plugin={p} project={project} variant={variant} dispatch={dispatch} onRun={onRun} />)}
      {disabled.map((d) => <p key={d.plugin.id} class="hint">{d.plugin.id} is off: {d.reason}. Switch it on in the Modules tab.</p>)}
    </div>
  );
}

export function Modules({ project, registry, onToggle }: { project: Project; registry: readonly Plugin[]; onToggle: (id: string, on: boolean) => void }) {
  return (
    <div>
      <h3>Built (pilot)</h3>
      <div class="cards">
        {registry.map((p) => {
          const s = moduleStatus(p.id);
          return (
            <div key={p.id} class="card module built">
              <div class="card-head"><b>{p.id}</b> {p.name}</div>
              <div class="q">{p.answers}: {QUESTIONS[p.answers]}</div>
              <div>Stage in status.json: {s?.stage} {s ? stageNames[s.stage] : ''} · pilot build, not gate-approved</div>
              <label><input type="checkbox" checked={project.enabledPlugins.includes(p.id)} onChange={(e) => onToggle(p.id, (e.currentTarget as HTMLInputElement).checked)} /> Enabled for this project</label>
            </div>
          );
        })}
      </div>
      <h3>Not built yet</h3>
      <div class="cards">
        {placeholderCards(registry).map((c) => (
          <div key={c.id} class={`card module placeholder ${c.stage === 'parked' ? 'parked' : ''}`}>
            <div class="card-head"><b>{c.id}</b> {c.name}</div>
            <div class="q">{c.answers}{c.question ? `: ${c.question}` : ''}</div>
            <div>Stage {c.stage} ({c.stageName}) · {c.note}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
