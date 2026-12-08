// Application shell: project file handling, variant choice, tabs. All design changes go through core commands.
import { useEffect, useMemo, useState } from 'preact/hooks';
import { EXAMPLES, loadExample, type ExampleKey } from '../app/examples';
import { REGISTRY } from '../app/registry';
import { apply, type Command } from '../core/commands';
import type { Plugin } from '../core/plugin';
import { projectReads, refreshStale, runAll, runPlugin, storeResult } from '../core/run';
import { emptyProject, parseProject, serialiseProject } from '../model/file';
import type { Issue, Project } from '../model/types';
import { runChecks } from '../plugins/M01/checks';
import { importCsvFiles, toCsv } from '../plugins/M01/csv';
import { Diagram } from './Diagram';
import { Checks, Modules, Results, Tables } from './Panels';
import { Report } from './Report';

type Tab = 'diagram' | 'tables' | 'checks' | 'results' | 'modules';
const TABS: [Tab, string][] = [['diagram', 'Diagram'], ['tables', 'Tables & CSV'], ['checks', 'Checks'], ['results', 'Results'], ['modules', 'Modules']];

interface Message { kind: 'error' | 'info'; title: string; lines: string[] }

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'project';
const issueLines = (errs: Issue[]) => errs.slice(0, 20).map((e) => `${e.path || '(file)'}: ${e.message}`).concat(errs.length > 20 ? [`… and ${errs.length - 20} more`] : []);

export function App() {
  const [project, setProject] = useState<Project>(() => emptyProject());
  const [variantId, setVariantId] = useState('A');
  const [tab, setTab] = useState<Tab>('diagram');
  const [msg, setMsg] = useState<Message | null>(null);
  const [showReport, setShowReport] = useState(false);
  const [dirty, setDirty] = useState(false);

  const variant = project.variants.find((v) => v.id === variantId) ?? project.variants[0]!;
  const findings = useMemo(
    () => runChecks(projectReads(project, variant, ['vessel', 'systems', 'nodeTypes', 'nodes', 'edges'])),
    [project.vessel, project.systems, project.nodeTypes, variant],
  );

  // Keep result staleness in step with the design (AC-08).
  useEffect(() => {
    let live = true;
    refreshStale(project, REGISTRY).then((p) => { if (live && p !== project) setProject(p); });
    return () => { live = false; };
  }, [project]);

  const open = (p: Project, info: Message | null) => {
    setProject(p); setVariantId(p.variants[0]?.id ?? 'A'); setMsg(info); setDirty(false); setShowReport(false);
  };

  const dispatch = (cmd: Command) => {
    const r = apply(project, cmd);
    if (!r.ok) { setMsg({ kind: 'error', title: 'Change refused: it would make the model invalid', lines: issueLines(r.errors) }); return; }
    setProject(r.project); setDirty(true);
    setMsg(r.note ? { kind: 'info', title: 'Done', lines: [r.note] } : null);
  };

  const onNew = () => {
    if (dirty && !window.confirm('Discard unsaved changes?')) return;
    open(emptyProject(), { kind: 'info', title: 'New project', lines: ['Import CSV files or add rows in the Tables & CSV tab.'] });
    setTab('tables');
  };

  const onOpen = async (file: File) => {
    const r = parseProject(await file.text());
    if (!r.ok) { setMsg({ kind: 'error', title: `Not opened: ${file.name}`, lines: issueLines(r.errors) }); return; }
    open(r.project, {
      kind: 'info', title: `Opened ${file.name}`,
      lines: r.migratedFrom !== null ? [`Migrated from schema version ${r.migratedFrom} to 1.`, ...r.notes] : [],
    });
  };

  const onExample = async (key: ExampleKey) => {
    if (dirty && !window.confirm('Discard unsaved changes?')) return;
    const p = await runAll(loadExample(key), REGISTRY);
    open(p, { kind: 'info', title: `Loaded example: ${EXAMPLES[key].label}`, lines: ['All enabled plugins were run on every variant.'] });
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
      const p = plugin ? storeResult(project, await runPlugin(plugin, project, variant.id)) : await runAll(project, REGISTRY);
      setProject(p); setDirty(true);
    } catch (e) { setMsg({ kind: 'error', title: 'Could not compute', lines: [(e as Error).message] }); }
  };

  const onToggle = (id: string, on: boolean) => {
    const ids = on ? [...new Set([...project.enabledPlugins, id])] : project.enabledPlugins.filter((x) => x !== id);
    setProject({ ...project, enabledPlugins: ids }); setDirty(true);
  };

  if (showReport) return <Report project={project} registry={REGISTRY} onClose={() => setShowReport(false)} />;

  const errors = findings.filter((f) => f.level === 'error').length;
  const stale = project.results.filter((r) => r.stale).length;

  return (
    <div class="app">
      <header class="top">
        <div class="brand">Systems Workbench <span class="pilot">PILOT</span></div>
        <input class="name" value={project.name} title="Project name"
          onChange={(e) => dispatch({ op: 'rename', name: (e.currentTarget as HTMLInputElement).value })} />
        <button onClick={onNew}>New</button>
        <label class="button">Open…<input type="file" accept=".json,application/json" hidden
          onChange={(e) => { const f = (e.currentTarget as HTMLInputElement).files?.[0]; if (f) void onOpen(f); (e.currentTarget as HTMLInputElement).value = ''; }} /></label>
        <button onClick={onSave}>Save{dirty ? ' *' : ''}</button>
        <select value="" onChange={(e) => { const v = (e.currentTarget as HTMLSelectElement).value; if (v) void onExample(v as ExampleKey); }}>
          <option value="">Load example…</option>
          {(Object.keys(EXAMPLES) as ExampleKey[]).map((k) => <option key={k} value={k}>{EXAMPLES[k].label}</option>)}
        </select>
        <button onClick={() => setShowReport(true)}>Report</button>
      </header>
      <div class="sub">
        <label>Variant <select value={variant.id} onChange={(e) => setVariantId((e.currentTarget as HTMLSelectElement).value)}>
          {project.variants.map((v) => <option key={v.id} value={v.id}>{v.id}: {v.label}</option>)}
        </select></label>
        <span>{variant.nodes.length} nodes · {variant.edges.length} connections</span>
        <span class={errors ? 'warn' : ''}>Checks: {errors} error(s), {findings.length - errors} warning(s)</span>
        {stale > 0 && <span class="warn">{stale} stale result(s): recompute in Results</span>}
        <span class="classification" title="Classification label">{project.classification}</span>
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
        {tab === 'diagram' && <Diagram project={project} variant={variant} findings={findings} />}
        {tab === 'tables' && <Tables project={project} variant={variant} dispatch={dispatch} findings={findings} onCsv={(f) => void onCsv(f)}
          onExport={(k) => download(`${slug(project.name)}-${variant.id}-${k}.csv`, toCsv(k, project, variant.id), 'text/csv')} />}
        {tab === 'checks' && <Checks findings={findings} />}
        {tab === 'results' && <Results project={project} variant={variant} registry={REGISTRY} onRun={(p) => void onRun(p)} />}
        {tab === 'modules' && <Modules project={project} registry={REGISTRY} onToggle={onToggle} />}
      </main>
      <footer class="foot">Pilot first build · project files stay on your computer (Open / Save) · see docs/pilot-log.md</footer>
    </div>
  );
}
