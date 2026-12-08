// Printable report. Every number shows where it came from (rule 9, AC-08).
import type { Plugin } from '../core/plugin';
import { ALL_VARIANTS } from '../core/run';
import { QUESTIONS } from '../core/status';
import { buildReport } from '../app/report';
import type { Project } from '../model/types';
import { ProvenanceBox } from './Panels';
import { EXPLAIN, ResultView } from './views';

const ORDER = ['Q1', 'Q2', 'Q3', 'Q4', 'Q5', 'Q6'];

export function Report({ project, registry, onClose }: { project: Project; registry: readonly Plugin[]; onClose: () => void }) {
  const r = buildReport(project, registry);
  const sections = r.sections.filter((s) => s.plugin.id !== 'M09' && s.plugin.id !== 'M14' && s.plugin.id !== 'M10');
  return (
    <div class="report">
      <div class="no-print bar">
        <button onClick={onClose}>← Back</button>
        <button class="primary" onClick={() => window.print()}>Print or save as PDF</button>
      </div>
      <h1>{r.name}</h1>
      <p class="classification">{r.classification}</p>
      <p class="pilot-note">Pilot build (first pass, not gate-approved). Every result is Experimental: no method has yet been verified in this tool against a real system. Items marked INVENTED use placeholder rules, factors or dimensions.</p>
      <h2>Variants</h2>
      <table class="list num">
        <thead><tr><th>Variant</th><th>Nodes</th><th>Connections</th></tr></thead>
        <tbody>{r.variants.map((v) => <tr key={v.id}><td>{v.id}: {v.label}</td><td>{v.nodes}</td><td>{v.edges}</td></tr>)}</tbody>
      </table>
      {ORDER.map((q) => {
        const qs = sections.filter((s) => s.plugin.answers === q);
        if (!qs.length) return null;
        return (
          <div key={q}>
            <h2 class="question">{q}: {QUESTIONS[q]}</h2>
            {qs.map((s) => (
              <section key={`${s.plugin.id}-${s.variant}`} class="report-section">
                <h3>{s.plugin.id} {s.plugin.name}{s.variant === ALL_VARIANTS ? ' (all variants)' : `: variant ${s.variant}`}</h3>
                <p class="explain">{EXPLAIN[s.plugin.id]}</p>
                {!s.result ? <p class="empty">Not computed.</p> : (
                  <div>
                    <ResultView plugin={s.plugin.id} data={s.result.data} />
                    <ProvenanceBox result={s.result} />
                  </div>
                )}
              </section>
            ))}
          </div>
        );
      })}
      {r.disabled.length > 0 && <p>Switched off: {r.disabled.map((d) => `${d.id} (${d.reason})`).join('; ')}.</p>}
      <h2>Not available</h2>
      <ul class="placeholders">
        {r.placeholders.map((c) => <li key={c.id}><b>{c.id}</b> {c.name}: {c.note}, stage {c.stage}</li>)}
      </ul>
      <p class="hint">Connections are counted one per stored edge. Rigterink (2014) counts each undirected connection twice in his "Edges" column, and his diameters and betweenness are likewise doubled.</p>
    </div>
  );
}
