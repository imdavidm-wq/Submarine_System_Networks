// Application shell: project file handling, variants, tabs, exports. All design changes go through core commands.
import { useEffect, useMemo, useState } from 'preact/hooks';
import { EXAMPLES, loadExample, type ExampleKey } from '../app/examples';
import { REGISTRY } from '../app/registry';
import { apply, applyAll, type Command } from '../core/commands';
import type { Plugin } from '../core/plugin';
import { ALL_VARIANTS, enabledPlugins, projectReads, refreshStale, runAll, runPlugin, storeResult, withDependencies } from '../core/run';
import { emptyProject, parseProject, serialiseProject } from '../model/file';
import type { Issue, Project, Result } from '../model/types';
import { validateProject } from '../model/validate';
import { runChecks } from '../plugins/M01/checks';
import { importCsvFiles, toCsv } from '../plugins/M01/csv';
import type { M02Data } from '../plugins/M02/compute';
import type { M03Data } from '../plugins/M03/compute';
import type { M05Data } from '../plugins/M05/manifest';
import type { M06Data } from '../plugins/M06/manifest';
import type { M07Data } from '../plugins/M07/manifest';
import { matrixToCsv, rowsToCsv, toGraphML } from '../plugins/M14/manifest';
import { Diagram, type Overlays } from './Diagram';
import { Library } from './Library';
import { Checks, Modules, Results, Tables } from './Panels';
import { Report } from './Report';
import { ConceptScreen } from './concept/ConceptScreen';
import { defaultConcept } from '../app/concept/defaults';
import { asProjectParts, type Evaluation } from '../app/concept/evaluate';
import type { Concept } from '../model/concept';

type Tab = 'diagram' | 'tables' | 'checks' | 'results' | 'compare' | 'library' | 'modules';
const TABS: [Tab, string][] = [
  ['diagram', 'Diagram'], ['tables', 'Tables & CSV'], ['checks', 'Checks'], ['results', 'Results'],
  ['compare', 'Compare variants'], ['library', 'Library'], ['modules', 'Modules'],
];

interface Message { kind: 'error' | 'info'; title: string; lines: string[] }

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'project';
const issueLines = (errs: Issue[]) => errs.slice(0, 20).map((e) => `${e.path || '(file)'}: ${e.message}`).concat(errs.length > 20 ? [`… and ${errs.length - 20} more`] : []);
const ALL_IDS = REGISTRY.map((p) => p.id);

export function App() {
  const [project, setProject] = useState<Project>(() => ({ ...emptyProject('Concept study (generic submarine)'), enabledPlugins: ALL_IDS, concept: defaultConcept() }));
  const [mode, setMode] = useState<'concept' | 'detailed'>('concept');
  const [variantId, setVariantId] = useState('A');
  const [tab, setTab] = useState<Tab>('diagram');
  const [msg, setMsg] = useState<Message | null>(null);
  const [showReport, setShowReport] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);

  const variant = project.variants.find((v) => v.id === variantId) ?? project.variants[0]!;
  const findings = useMemo(
    () => runChecks(projectReads(project, variant, ['vessel', 'systems', 'nodeTypes', 'nodes', 'edges'])),
    [project.vessel, project.systems, project.nodeTypes, variant],
  );
  const resultOf = (plugin: string, v = variant.id): Result | undefined => project.results.find((r) => r.plugin === plugin && r.variant === v && !r.stale);
  const overlays = useMemo((): Overlays => {
    const m02 = resultOf('M02')?.data as M02Data | undefined;
    const m03 = resultOf('M03')?.data as M03Data | undefined;
    const m06 = resultOf('M06')?.data as M06Data | undefined;
    const crossings = new Map<string, number>();
    for (const c of m06?.crossings ?? []) crossings.set(c.edge, (crossings.get(c.edge) ?? 0) + 1);
    return {
      ...(m02?.whole.communities ? { communities: m02.whole.communities.membership } : {}),
      ...(m02 ? { hubs: m02.whole.betweenness.top.map((t) => t.id) } : {}),
      ...(m06 ? { crossings, unknownRoutes: new Set(m06.unknownRoutes.map((u) => u.edge)) } : {}),
      ...(m03 ? { nonPlanar: new Set(m03.nonPlanarNodes) } : {}),
    };
  }, [project.results, variant.id]);

  // Keep result staleness in step with the design (AC-08).
  useEffect(() => {
    let live = true;
    refreshStale(project, REGISTRY).then((p) => { if (live && p !== project) setProject(p); });
    return () => { live = false; };
  }, [project]);

  const open = (p: Project, info: Message | null) => {
    setProject(p); setVariantId(p.variants[0]?.id ?? 'A'); setMsg(info); setDirty(false); setShowReport(false);
  };

  const applyCommands = (cmds: Command[], done?: string): boolean => {
    const r = applyAll(project, cmds);
    if (!r.ok) { setMsg({ kind: 'error', title: 'Change refused: it would make the model invalid', lines: issueLines(r.errors) }); return false; }
    setProject(r.project); setDirty(true);
    const lines = [done, r.note].filter((x): x is string => Boolean(x));
    setMsg(lines.length ? { kind: 'info', title: 'Done', lines } : null);
    return true;
  };
  const dispatch = (cmd: Command) => { applyCommands([cmd]); };

  const onNew = () => {
    if (dirty && !window.confirm('Discard unsaved changes?')) return;
    open({ ...emptyProject('Concept study (generic submarine)'), enabledPlugins: ALL_IDS, concept: defaultConcept() }, { kind: 'info', title: 'New concept study', lines: ['Starts from the generic (invented) submarine: move bulkheads and equipment, then explore architectures.'] });
    setMode('concept');
  };

  const onOpen = async (file: File) => {
    const r = parseProject(await file.text());
    if (!r.ok) { setMsg({ kind: 'error', title: `Not opened: ${file.name}`, lines: issueLines(r.errors) }); return; }
    open(r.project, {
      kind: 'info', title: `Opened ${file.name}`,
      lines: r.migratedFrom !== null ? [`Migrated from schema version ${r.migratedFrom}.`, ...r.notes] : [],
    });
  };

  const computeAll = async (p: Project) => {
    setBusy(true);
    try { return await runAll(p, REGISTRY); } finally { setBusy(false); }
  };

  const onExample = async (key: ExampleKey) => {
    if (dirty && !window.confirm('Discard unsaved changes?')) return;
    const p = await computeAll({ ...loadExample(key), enabledPlugins: ALL_IDS });
    open(p, { kind: 'info', title: `Loaded example: ${EXAMPLES[key].label}`, lines: ['Every module was computed on every variant. Try the Diagram overlays, the Results and Compare tabs, and the Report.'] });
  };

  const onSave = () => {
    download(`${slug(project.name)}.workbench.json`, serialiseProject(project), 'application/json');
    setDirty(false);
  };

  const onCsv = async (files: FileList) => {
    const list = await Promise.all([...files].map(async (f) => ({ name: f.name, text: await f.text() })));
    const r = importCsvFiles(project, variant.id, list);
    if (!r.ok) { setMsg({ kind: 'error', title: 'CSV import refused (nothing was changed)', lines: issueLines(r.errors) }); return; }
    setProject(r.project); setDirty(true);
    setMsg({ kind: 'info', title: 'CSV imported', lines: r.notes });
  };

  const onRun = async (plugin?: Plugin) => {
    try {
      if (!plugin) { setProject(await computeAll(project)); setDirty(true); return; }
      // Compute the plugin's dependencies first if they are missing or stale.
      let p = project;
      for (const dep of withDependencies(plugin.id, REGISTRY)) {
        const targets = 'computeProject' in dep ? [ALL_VARIANTS] : dep === plugin ? [variant.id] : p.variants.map((v) => v.id);
        for (const t of targets) {
          const existing = p.results.find((r) => r.plugin === dep.id && r.variant === t);
          if (dep === plugin || !existing || existing.stale) p = storeResult(p, await runPlugin(dep, p, t));
        }
      }
      setProject(p); setDirty(true);
    } catch (e) { setMsg({ kind: 'error', title: 'Could not compute', lines: [(e as Error).message] }); }
  };

  const onToggle = (id: string, on: boolean) => {
    const ids = on ? [...new Set([...project.enabledPlugins, ...withDependencies(id, REGISTRY).map((p) => p.id)])] : project.enabledPlugins.filter((x) => x !== id);
    dispatch({ op: 'enable', plugins: ids });
  };

  // Concept screen.
  const setConcept = (c: Concept) => { setProject({ ...project, concept: c }); setDirty(true); };
  const saveAsVariant = (ev: Evaluation) => {
    const parts = asProjectParts(project.concept!, ev);
    let id = ev.key.replace(/·/g, '-');
    let i = 2;
    while (project.variants.some((v) => v.id === id)) id = `${ev.key.replace(/·/g, '-')}-${i++}`;
    const keepVariants = project.variants.filter((v) => v.nodes.length > 0);
    const types = [...project.nodeTypes.filter((t) => !parts.nodeTypes.some((n) => n.id === t.id)), ...parts.nodeTypes];
    const systems = [...project.systems.filter((s) => s.id !== parts.systems[0]!.id), ...parts.systems];
    const next: Project = {
      ...project, vessel: parts.vessel, systems, nodeTypes: types,
      variants: [...keepVariants, { ...structuredClone(parts.variant), id, label: ev.description }],
    };
    const errors = validateProject(next);
    if (errors.length) {
      setMsg({ kind: 'error', title: 'Could not add the option as a variant: other variants do not fit the concept layout', lines: issueLines(errors) });
      return;
    }
    setProject(next); setDirty(true); setVariantId(id);
    setMsg({ kind: 'info', title: `Saved as variant ${id}`, lines: ['Switch to "Detailed model" to see its network, structure, coupling and comparisons. Use Compute all there.'] });
  };

  // Variant management.
  const nextVariantId = () => { let i = project.variants.length + 1; while (project.variants.some((v) => v.id === `V${i}`)) i++; return `V${i}`; };
  const addVariant = (copy: boolean) => {
    const id = nextVariantId();
    const item = copy
      ? { ...structuredClone(variant), id, label: `Copy of ${variant.label}`, parent: variant.id }
      : { id, label: `Variant ${id}`, nodes: [], edges: [], interfaces: [] };
    if (applyCommands([{ op: 'add', kind: 'variants', item }], `Created variant ${id}.`)) setVariantId(id);
  };
  const removeVariant = () => {
    if (project.variants.length < 2) { setMsg({ kind: 'error', title: 'A project needs at least one variant', lines: [] }); return; }
    if (!window.confirm(`Delete variant ${variant.id} and its results?`)) return;
    const others = project.variants.filter((v) => v.id !== variant.id);
    if (applyCommands([{ op: 'remove', kind: 'variants', id: variant.id }], `Deleted variant ${variant.id}.`)) setVariantId(others[0]!.id);
  };

  // Exports (M14).
  const onExport = (what: string) => {
    const base = `${slug(project.name)}-${variant.id}`;
    const need = (plugin: string) => {
      const r = resultOf(plugin);
      if (!r) setMsg({ kind: 'error', title: `Compute ${plugin} for variant ${variant.id} first`, lines: [] });
      return r?.data;
    };
    if (what === 'graphml') download(`${base}.graphml`, toGraphML(project, variant.id), 'application/xml');
    if (what === 'dsm') { const d = need('M05') as M05Data | undefined; if (d) download(`${base}-dsm.csv`, matrixToCsv(d.systems, d.systems, d.shared), 'text/csv'); }
    if (what === 'zones') { const d = need('M05') as M05Data | undefined; if (d) download(`${base}-systems-by-zone.csv`, matrixToCsv(d.systems, d.zones, d.byZone), 'text/csv'); }
    if (what === 'register') { const d = need('M06') as M06Data | undefined; if (d) download(`${base}-penetration-register.csv`, rowsToCsv(d.register), 'text/csv'); }
    if (what === 'parts') { const d = need('M07') as M07Data | undefined; if (d) download(`${base}-parts.csv`, rowsToCsv(d.lines), 'text/csv'); }
  };

  if (showReport) return <Report project={project} registry={REGISTRY} onClose={() => setShowReport(false)} />;

  const errors = findings.filter((f) => f.level === 'error').length;
  const stale = project.results.filter((r) => r.stale).length;
  const enabled = new Set(enabledPlugins(project, REGISTRY).enabled.map((p) => p.id));

  return (
    <div class="app">
      <header class="top">
        <div class="brand">Systems Workbench <span class="pilot">PILOT</span></div>
        <div class="mode">
          <button class={mode === 'concept' ? 'active' : ''} onClick={() => setMode('concept')}>Concept</button>
          <button class={mode === 'detailed' ? 'active' : ''} onClick={() => setMode('detailed')}>Detailed model</button>
        </div>
        <input class="name" value={project.name} title="Project name"
          onChange={(e) => dispatch({ op: 'rename', name: (e.currentTarget as HTMLInputElement).value })} />
        <button onClick={onNew}>New</button>
        <label class="button">Open…<input type="file" accept=".json,application/json" hidden
          onChange={(e) => { const f = (e.currentTarget as HTMLInputElement).files?.[0]; if (f) void onOpen(f); (e.currentTarget as HTMLInputElement).value = ''; }} /></label>
        <button onClick={onSave}>Save{dirty ? ' *' : ''}</button>
        {mode === 'detailed' && <select value="" onChange={(e) => { const v = (e.currentTarget as HTMLSelectElement).value; if (v) void onExample(v as ExampleKey); }}>
          <option value="">Load example…</option>
          {(Object.keys(EXAMPLES) as ExampleKey[]).map((k) => <option key={k} value={k}>{EXAMPLES[k].label}</option>)}
        </select>}
        {mode === 'detailed' && <select value="" onChange={(e) => { const v = (e.currentTarget as HTMLSelectElement).value; if (v) onExport(v); (e.currentTarget as HTMLSelectElement).value = ''; }}>
          <option value="">Export…</option>
          <option value="graphml">GraphML (this variant)</option>
          <option value="dsm">System coupling DSM (CSV)</option>
          <option value="zones">Systems by compartment (CSV)</option>
          <option value="register">Penetration register (CSV)</option>
          <option value="parts">Parts list (CSV)</option>
        </select>}
        {mode === 'detailed' && <button class="primary" onClick={() => setShowReport(true)}>Report</button>}
      </header>
      {mode === 'concept' && msg && (
        <div class={`msg ${msg.kind}`}>
          <b>{msg.title}</b><button class="icon" onClick={() => setMsg(null)}>×</button>
          {msg.lines.length > 0 && <ul>{msg.lines.map((l, i) => <li key={i}>{l}</li>)}</ul>}
        </div>
      )}
      {mode === 'concept' && (
        <main class="panel concept-panel">
          {project.concept
            ? <ConceptScreen concept={project.concept} onChange={setConcept} onSaveVariant={saveAsVariant} />
            : <p>This project has no concept layout. <button onClick={() => setConcept(defaultConcept())}>Start one from the generic submarine</button></p>}
        </main>
      )}
      {mode === 'detailed' && <>
      <div class="sub">
        <label>Variant <select value={variant.id} onChange={(e) => setVariantId((e.currentTarget as HTMLSelectElement).value)}>
          {project.variants.map((v) => <option key={v.id} value={v.id}>{v.id}: {v.label}</option>)}
        </select></label>
        <input class="vlabel" key={variant.id} defaultValue={variant.label} title="Variant label"
          onChange={(e) => dispatch({ op: 'update', kind: 'variants', id: variant.id, patch: { label: (e.currentTarget as HTMLInputElement).value } })} />
        <button onClick={() => addVariant(true)} title="Copy this variant as a new child variant">Copy</button>
        <button onClick={() => addVariant(false)}>New blank</button>
        <button onClick={removeVariant}>Delete</button>
        <span>{variant.nodes.length} nodes · {variant.edges.length} connections{variant.parent ? ` · from ${variant.parent}` : ''}</span>
        <span class={errors ? 'warn' : ''}>Checks: {errors} error(s), {findings.length - errors} warning(s)</span>
        {stale > 0 && <span class="warn">{stale} stale result(s)</span>}
        {busy && <span>Computing…</span>}
      </div>
      {msg && (
        <div class={`msg ${msg.kind}`}>
          <b>{msg.title}</b><button class="icon" onClick={() => setMsg(null)}>×</button>
          {msg.lines.length > 0 && <ul>{msg.lines.map((l, i) => <li key={i}>{l}</li>)}</ul>}
        </div>
      )}
      <nav class="tabs">
        {TABS.map(([id, label]) => <button key={id} class={tab === id ? 'active' : ''} onClick={() => setTab(id)}>{label}</button>)}
      </nav>
      <main class="panel">
        {tab === 'diagram' && <Diagram project={project} variant={variant} findings={findings} overlays={overlays} />}
        {tab === 'tables' && <Tables project={project} variant={variant} dispatch={dispatch} findings={findings} onCsv={(f) => void onCsv(f)}
          onExport={(k) => download(`${slug(project.name)}-${variant.id}-${k}.csv`, toCsv(k, project, variant.id), 'text/csv')} />}
        {tab === 'checks' && <Checks findings={findings} />}
        {tab === 'results' && <Results project={project} variant={variant} registry={REGISTRY} dispatch={dispatch} onRun={(p) => void onRun(p)} only="variant" />}
        {tab === 'compare' && <Results project={project} variant={variant} registry={REGISTRY} dispatch={dispatch} onRun={(p) => void onRun(p)} only="compare" />}
        {tab === 'library' && <Library project={project} variant={variant} applyCommands={applyCommands} enabled={enabled} />}
        {tab === 'modules' && <Modules project={project} registry={REGISTRY} onToggle={onToggle} />}
      </main>
      </>}
      <footer class="foot">Pilot build · project files stay on your computer (Open / Save) · assumptions in docs/pilot-log.md</footer>
    </div>
  );
}

export { apply };
