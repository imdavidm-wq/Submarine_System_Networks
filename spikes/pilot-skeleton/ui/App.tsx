// Application shell (pilot 4): one concept tool for a single system. Step 1 system and layout, step 2 option
// space and rules, step 3 dashboard. Project files stay local (Open / Save).
import { useMemo, useState } from 'preact/hooks';
import { evaluateAll } from '../app/concept/evaluate';
import { emptyProject, parseProject, serialiseProject } from '../model/file';
import type { Concept } from '../model/concept';
import { PRESET_LABELS, defaultConcept } from '../model/presets';
import type { Issue, Project } from '../model/types';
import { Dashboard } from './concept/Dashboard';
import { Choices, DesignRules, DetailRules, GenerationRules } from './concept/OptionsAndRules';
import { Profile } from './concept/Profile';
import { SystemPanel } from './concept/SystemPanel';

type Step = 'layout' | 'options' | 'dashboard';

interface Message { kind: 'error' | 'info'; title: string; lines: string[] }

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'project';
const issueLines = (errs: Issue[]) => errs.slice(0, 20).map((e) => `${e.path || '(file)'}: ${e.message}`);
const newProject = (preset: 'hp-air' | 'electrical' = 'hp-air'): Project => ({
  ...emptyProject(`Concept study (generic submarine, ${preset === 'electrical' ? 'electrical distribution' : 'HP air'})`), enabledPlugins: [], concept: defaultConcept(preset),
});
const initialStep = (): Step => {
  const h = typeof location === 'undefined' ? '' : location.hash;
  return h.includes('dashboard') ? 'dashboard' : h.includes('options') ? 'options' : 'layout';
};

export function App() {
  const [project, setProject] = useState<Project>(() => newProject(typeof location !== 'undefined' && location.hash.includes('electrical') ? 'electrical' : 'hp-air'));
  const [step, setStep] = useState<Step>(initialStep);
  const [ruleTab, setRuleTab] = useState<'design' | 'generation' | 'detail'>('design');
  const [msg, setMsg] = useState<Message | null>(null);
  const [dirty, setDirty] = useState(false);
  const concept = project.concept ?? defaultConcept();
  const evals = useMemo(() => evaluateAll(concept), [concept]);
  const failCounts = useMemo(() => {
    const out: Record<string, number> = {};
    for (const e of evals) for (const r of e.rules) if (!r.pass) out[r.rule.id] = (out[r.rule.id] ?? 0) + 1;
    return out;
  }, [evals]);
  const feasible = evals.filter((e) => e.feasible).length;

  const setConcept = (c: Concept) => { setProject({ ...project, concept: c }); setDirty(true); };
  const onNew = (preset: 'hp-air' | 'electrical') => {
    if (dirty && !window.confirm('Discard unsaved changes?')) return;
    setProject(newProject(preset)); setDirty(false); setStep('layout');
    setMsg({ kind: 'info', title: `New concept study: ${PRESET_LABELS[preset]}`, lines: ['Starts from the generic (invented) submarine. Equipment, specs and rules are INVENTED placeholders.'] });
  };
  const onOpen = async (file: File) => {
    const r = parseProject(await file.text());
    if (!r.ok) { setMsg({ kind: 'error', title: `Not opened: ${file.name}`, lines: issueLines(r.errors) }); return; }
    const p = r.project.concept ? r.project : { ...r.project, concept: defaultConcept() };
    setProject(p); setDirty(false);
    setMsg({ kind: 'info', title: `Opened ${file.name}`, lines: [...(r.migratedFrom !== null ? [`Migrated from schema version ${r.migratedFrom}.`] : []), ...r.notes, ...(r.project.concept ? [] : ['The file had no concept layout, so the generic one was added.'])] });
  };
  const onSave = () => { download(`${slug(project.name)}.workbench.json`, serialiseProject(project), 'application/json'); setDirty(false); };

  return (
    <div class="app">
      <header class="top">
        <div class="brand">Systems Workbench <span class="pilot">PILOT</span></div>
        <input class="name" value={project.name} title="Project name" onChange={(e) => { setProject({ ...project, name: (e.currentTarget as HTMLInputElement).value }); setDirty(true); }} />
        <span class="sysname">{concept.system.name} · supply {concept.system.supplyLevel} {concept.system.unit}</span>
        <select class="new-menu" value="" onChange={(e) => { const v = (e.currentTarget as HTMLSelectElement).value; (e.currentTarget as HTMLSelectElement).value = ''; if (v) onNew(v as 'hp-air' | 'electrical'); }}>
          <option value="">New…</option>
          <option value="hp-air">New: {PRESET_LABELS['hp-air']}</option>
          <option value="electrical">New: {PRESET_LABELS.electrical}</option>
        </select>
        <label class="button">Open…<input type="file" accept=".json,application/json" hidden
          onChange={(e) => { const f = (e.currentTarget as HTMLInputElement).files?.[0]; if (f) void onOpen(f); (e.currentTarget as HTMLInputElement).value = ''; }} /></label>
        <button onClick={onSave}>Save{dirty ? ' *' : ''}</button>
      </header>
      <nav class="steps">
        <button class={step === 'layout' ? 'active' : ''} onClick={() => setStep('layout')}>1 · System and layout</button>
        <button class={step === 'options' ? 'active' : ''} onClick={() => setStep('options')}>2 · Options and rules <span class="count">{evals.length}</span></button>
        <button class={step === 'dashboard' ? 'active' : ''} onClick={() => setStep('dashboard')}>3 · Dashboard <span class="count">{feasible} meet the rules</span></button>
        <span class="hint">Everything marked INVENTED is a placeholder · outputs are early-stage estimates for comparing options</span>
      </nav>
      {msg && (
        <div class={`msg ${msg.kind}`}>
          <b>{msg.title}</b><button class="icon" onClick={() => setMsg(null)}>×</button>
          {msg.lines.length > 0 && <ul>{msg.lines.map((l, i) => <li key={i}>{l}</li>)}</ul>}
        </div>
      )}
      <main class="panel concept-panel">
        {step === 'layout' && (
          <>
            <section class="card">
              <h3>Layout <span class="hint">where the equipment is: no pipes, no IDs</span></h3>
              <Profile layout={concept.layout} library={concept.library} unit={concept.system.unit} onChange={(l) => setConcept({ ...concept, layout: l })} />
            </section>
            <section class="card"><SystemPanel concept={concept} onChange={setConcept} /></section>
            <div class="bar"><button class="primary" onClick={() => setStep('options')}>Next: options and rules →</button></div>
          </>
        )}
        {step === 'options' && (
          <>
            <section class="card"><Choices concept={concept} onChange={setConcept} count={evals.length} /></section>
            <section class="card">
              <h3>Rules</h3>
              <nav class="tabs inner">
                <button class={ruleTab === 'design' ? 'active' : ''} onClick={() => setRuleTab('design')}>Design rules (discount options) · {concept.designRules.filter((r) => r.enabled).length}</button>
                <button class={ruleTab === 'generation' ? 'active' : ''} onClick={() => setRuleTab('generation')}>Generation rules (how it is built) · 8</button>
                <button class={ruleTab === 'detail' ? 'active' : ''} onClick={() => setRuleTab('detail')}>Detail rules (parts estimate)</button>
              </nav>
              {ruleTab === 'design' && <DesignRules concept={concept} onChange={setConcept} failCounts={failCounts} />}
              {ruleTab === 'generation' && <GenerationRules concept={concept} onChange={setConcept} />}
              {ruleTab === 'detail' && <DetailRules concept={concept} onChange={setConcept} />}
            </section>
            <div class="bar"><button class="primary" onClick={() => setStep('dashboard')}>Next: dashboard ({feasible} of {evals.length} meet the rules) →</button></div>
          </>
        )}
        {step === 'dashboard' && <Dashboard concept={concept} evals={evals} onChange={setConcept} projectName={project.name} />}
      </main>
      <footer class="foot">Pilot build · one system per model · project files stay on your computer (Open / Save) · assumptions in docs/pilot-log.md</footer>
    </div>
  );
}
