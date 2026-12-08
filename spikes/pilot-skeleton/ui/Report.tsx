// One-page printable report. Every number shows where it came from (rule 9, AC-08).
import type { Plugin } from '../core/plugin';
import { buildReport } from '../app/report';
import type { Project } from '../model/types';
import type { Finding } from '../plugins/M01/checks';
import type { M02Data } from '../plugins/M02/compute';
import { M01Summary, M02View, ProvenanceBox } from './Panels';

export function Report({ project, registry, onClose }: { project: Project; registry: readonly Plugin[]; onClose: () => void }) {
  const r = buildReport(project, registry);
  return (
    <div class="report">
      <div class="no-print bar">
        <button onClick={onClose}>← Back</button>
        <button class="primary" onClick={() => window.print()}>Print or save as PDF</button>
      </div>
      <h1>{r.name}</h1>
      <p class="classification">{r.classification}</p>
      <p class="pilot-note">Pilot build (first pass, not gate-approved). Every result below is Experimental: its method has not yet been verified against published results in this tool.</p>
      <h2>Variants</h2>
      <table class="list num">
        <thead><tr><th>Variant</th><th>Label</th><th>Nodes</th><th>Connections</th></tr></thead>
        <tbody>{r.variants.map((v) => <tr key={v.id}><td>{v.id}</td><td>{v.label}</td><td>{v.nodes}</td><td>{v.edges}</td></tr>)}</tbody>
      </table>
      {r.sections.map((s) => (
        <section key={`${s.plugin.id}-${s.variant}`} class="report-section">
          <h2>{s.plugin.id} {s.plugin.name}: variant {s.variant}</h2>
          <p class="q">Answers {s.plugin.answers}. Sources: {s.plugin.references.join(', ')}</p>
          {!s.result ? <p class="empty">Not computed.</p> : (
            <div>
              {s.plugin.id === 'M02' && <M02View data={s.result.data as M02Data} />}
              {s.plugin.id === 'M01' && <M01Summary data={s.result.data as Finding[]} />}
              <ProvenanceBox result={s.result} />
            </div>
          )}
        </section>
      ))}
      {r.disabled.length > 0 && (
        <p>Switched off: {r.disabled.map((d) => `${d.id} (${d.reason})`).join('; ')}.</p>
      )}
      <h2>Not yet available</h2>
      <ul class="placeholders">
        {r.placeholders.map((c) => <li key={c.id}><b>{c.id}</b> {c.name} ({c.answers}): {c.note}, stage {c.stage}</li>)}
      </ul>
      <p class="hint">Connections are counted one per stored edge. Rigterink (2014) counts each undirected connection twice in his "Edges" column.</p>
    </div>
  );
}
