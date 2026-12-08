// Library tab: insert templates (M09) and create variants from generated proposals (M10).
import { useState } from 'preact/hooks';
import type { Command } from '../core/commands';
import { projectReads } from '../core/run';
import type { Project, Variant } from '../model/types';
import { LIBRARY, insertTemplate } from '../plugins/M09/manifest';
import { propose, proposalToVariant } from '../plugins/M10/manifest';

export function Library({ project, variant, applyCommands, enabled }: {
  project: Project; variant: Variant; applyCommands: (cmds: Command[], done: string) => boolean; enabled: Set<string>;
}) {
  const [tid, setTid] = useState(LIBRARY[0]!.id);
  const [prefix, setPrefix] = useState('T1-');
  const [zone, setZone] = useState('');
  const [deck, setDeck] = useState('');
  const [side, setSide] = useState('');
  const [connect, setConnect] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const t = LIBRARY.find((x) => x.id === tid)!;
  const proposals = enabled.has('M10') ? propose(projectReads(project, variant, ['vessel', 'systems', 'nodeTypes', 'nodes', 'edges'])) : [];

  const insert = () => {
    const r = insertTemplate(project, t, {
      variant: variant.id, prefix,
      ...(zone ? { zone } : {}), ...(deck ? { deck } : {}), ...(side ? { side: side as 'P' | 'C' | 'S' } : {}),
      connect: Object.entries(connect).filter(([, to]) => to).map(([point, to]) => ({ point, to })),
    });
    if (!r.ok) { setError(r.error); return; }
    setError('');
    if (applyCommands(r.commands, `Inserted ${t.name} as ${prefix}…${r.created.length ? `; created ${r.created.join(', ')}` : ''}`)) {
      setPrefix(prefix.replace(/\d+/, (n) => String(Number(n) + 1)));
      setConnect({});
    }
  };

  const newVariantId = (base: string) => {
    let i = 1;
    while (project.variants.some((v) => v.id === `${base}${i}`)) i++;
    return `${base}${i}`;
  };

  return (
    <div class="library">
      {enabled.has('M09') && (
        <section class="card">
          <h3>M09 · Insert a template into variant {variant.id} <span class="badge exp">INVENTED library</span></h3>
          <div class="form">
            <label>Template <select value={tid} onChange={(e) => { setTid((e.currentTarget as HTMLSelectElement).value); setConnect({}); }}>
              {LIBRARY.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select></label>
            <span class="hint">{t.description} {t.nodes.length} items, {t.edges.length} connections.</span>
            <label>ID prefix <input value={prefix} onInput={(e) => setPrefix((e.currentTarget as HTMLInputElement).value)} /></label>
            <label>Zone <select value={zone} onChange={(e) => setZone((e.currentTarget as HTMLSelectElement).value)}>
              <option value="">(unplaced)</option>{project.vessel.zones.map((z) => <option key={z.id} value={z.id}>{z.id} {z.name}</option>)}
            </select></label>
            <label>Deck <select value={deck} onChange={(e) => setDeck((e.currentTarget as HTMLSelectElement).value)}>
              <option value="">(zone's)</option>{project.vessel.decks.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select></label>
            <label>Side <select value={side} onChange={(e) => setSide((e.currentTarget as HTMLSelectElement).value)}>
              <option value="">(zone's)</option><option value="P">Port</option><option value="C">Centre</option><option value="S">Stbd</option>
            </select></label>
            {Object.entries(t.points).map(([name, p]) => (
              <label key={name}>Connect point <b>{name}</b> ({p.system}) to <select value={connect[name] ?? ''} onChange={(e) => setConnect({ ...connect, [name]: (e.currentTarget as HTMLSelectElement).value })}>
                <option value="">(leave open)</option>{variant.nodes.map((n) => <option key={n.id} value={n.id}>{n.id} {n.label}</option>)}
              </select></label>
            ))}
            <button class="primary" onClick={insert}>Insert</button>
            {error && <span class="warn">{error}</span>}
          </div>
        </section>
      )}
      {enabled.has('M10') && (
        <section class="card">
          <h3>M10 · Generated alternatives for variant {variant.id} <span class="badge exp">heuristics</span></h3>
          {!proposals.length && <p class="empty">No proposals: systems need at least three items and one connection.</p>}
          <table class="list">
            <thead><tr><th>Proposal</th><th>What it does</th><th /></tr></thead>
            <tbody>{proposals.map((p) => (
              <tr key={p.id}>
                <td>{p.label}</td>
                <td>{p.description}</td>
                <td><button onClick={() => {
                  const id = newVariantId(`${variant.id}-${p.kind}-`);
                  applyCommands([proposalToVariant(variant, p, id)], `Created variant ${id}. Compute all, then open the Compare tab.`);
                }}>Create variant</button></td>
              </tr>
            ))}</tbody>
          </table>
        </section>
      )}
    </div>
  );
}
