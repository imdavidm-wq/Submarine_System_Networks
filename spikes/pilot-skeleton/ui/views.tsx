// One view per plugin result, plus a plain-language "what this shows" note for each module.
import type { JSX } from 'preact';
import type { Finding } from '../plugins/M01/checks';
import type { M02Data } from '../plugins/M02/compute';
import type { M03Data } from '../plugins/M03/compute';
import type { M04Data } from '../plugins/M04/manifest';
import type { M05Data } from '../plugins/M05/manifest';
import type { M06Data } from '../plugins/M06/manifest';
import type { M07Data } from '../plugins/M07/manifest';
import type { M08Data } from '../plugins/M08/manifest';
import type { M11Data } from '../plugins/M11/manifest';
import type { Proposal } from '../plugins/M10/manifest';

export const EXPLAIN: Record<string, string> = {
  M01: 'Is the model consistent? Rule checks on references, systems, decks, isolated items, routes and boundary fittings. Problems are reported, never fixed silently.',
  M02: 'How is the network structured? Size, density, longest path (diameter), hubs (betweenness: how many shortest routes pass through a node) and natural groupings (communities, with modularity Q: above about 0.3 means clear groupings). Communities hint at where block breaks or switchboards fall.',
  M03: 'How tangled is it? P is the share of communities that cannot be drawn without crossings (0 = fully planar). Sinha complexity C combines part count, connection count and graph energy. Use for comparing variants, not as an absolute score.',
  M04: 'How do the variants differ? Structure side by side, and exactly which items were added, removed or moved between a variant and its parent.',
  M05: 'Where are systems entangled? Shared items between systems, and which compartments and decks hold which systems. Compartments with many systems need early attention.',
  M06: 'How many boundary crossings? Every run is followed through its compartments; each pressure-hull, watertight bulkhead or deck crossing is counted and listed in a draft penetration register.',
  M07: 'Roughly how many parts? Simple rules turn items, connection ends, run lengths and crossings into a parts list, each part traceable to its rule. The starter rules are invented.',
  M08: 'Relative work content: each variant as a percentage of a baseline for parts, joints, penetrations and run length. Not hours or cost.',
  M09: 'Reusable fragments (templates) with named connection points, inserted in one step.',
  M10: 'Alternative topologies proposed by simple heuristics: remove redundancy, close a ring, or go radial. Create one as a new variant, then compare.',
  M11: 'Estimated run lengths without routing, from compartment order, deck and side using invented dimensions. Stated lengths override.',
  M14: 'Export to GraphML (Gephi, yEd, NetworkX) and CSV for any table.',
};

const fmt = (x: number | null | undefined, dp = 2) => (x === null || x === undefined ? '–' : Number.isInteger(x) ? String(x) : x.toFixed(dp));

function Table({ head, rows, num = true }: { head: string[]; rows: (string | number | null | JSX.Element)[][]; num?: boolean }) {
  return (
    <table class={`list ${num ? 'num' : ''}`}>
      <thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{typeof c === 'number' ? fmt(c) : c}</td>)}</tr>)}</tbody>
    </table>
  );
}

function Matrix({ rows, cols, m }: { rows: string[]; cols: string[]; m: number[][] }) {
  const max = Math.max(1, ...m.flat());
  return (
    <div class="table-wrap">
      <table class="list matrix">
        <thead><tr><th />{cols.map((c) => <th key={c}>{c}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => (
          <tr key={r}><th>{r}</th>{cols.map((c, j) => {
            const v = m[i]?.[j] ?? 0;
            return <td key={c} style={{ background: v ? `rgba(29,78,216,${0.1 + (0.6 * v) / max})` : undefined, color: v / max > 0.6 ? '#fff' : undefined }}>{v || ''}</td>;
          })}</tr>
        ))}</tbody>
      </table>
    </div>
  );
}

export function M01View({ data }: { data: Finding[] }) {
  const errors = data.filter((f) => f.level === 'error').length;
  return <p>{errors} error(s), {data.length - errors} warning(s). Details in the Checks tab.</p>;
}

export function M02View({ data }: { data: M02Data }) {
  const w = data.whole;
  const c = w.communities;
  return (
    <div>
      <Table head={['', 'Nodes', 'Connections', 'Avg degree', 'Density', 'Diameter (links)', 'Max betweenness', 'Mean betweenness']}
        rows={[
          ['Whole variant', w.nodes, w.connections, w.avgDegree, w.density, w.diameter, w.betweenness.max, w.betweenness.mean],
          ...data.bySystem.map((s) => [s.system, s.nodes, s.connections, s.avgDegree, s.density, s.diameter, s.betweenness.max, s.betweenness.mean]),
        ]} />
      <p><b>Hubs</b> (highest betweenness): {w.betweenness.top.map((t) => `${t.id} (${fmt(t.value, 1)})`).join(', ') || '–'}</p>
      {c && (
        <p><b>Communities:</b> {c.count}, modularity Q = {fmt(c.q, 3)} (best of {c.runs} seeded runs; over all runs {c.countRange[0]}–{c.countRange[1]} communities, Q {fmt(c.qRange[0], 3)}–{fmt(c.qRange[1], 3)}).
          {c.outcomes.length > 1 && <span class="hint"> Seed-dependent: {c.outcomes.map((o) => `${o.count}/${o.q} ×${o.seeds}`).join(', ')}.</span>}</p>
      )}
      <p class="hint">Degree histogram: {Object.entries(w.degreeHistogram).sort((a, b) => Number(a[0]) - Number(b[0])).map(([d, n]) => `${d}:${n}`).join('  ')} · Rigterink (2014) convention (×2): Edges {data.rigterink.edges}, diameter {data.rigterink.diameter}, max betweenness {data.rigterink.maxBetweenness}, mean {data.rigterink.meanBetweenness}</p>
    </div>
  );
}

export function M03View({ data }: { data: M03Data }) {
  return (
    <div>
      <Table head={['Planar?', 'Communities C', 'Non-planar K', 'P = K/C', 'P_rand', 'P_ratio', 'Sinha C']}
        rows={[[data.planar ? 'yes' : 'no', data.C, data.K, data.P, data.Prand, data.Pratio, data.sinha.C]]} />
      <p class="hint">Sinha: C1 = {data.sinha.C1} (α = {data.sinha.alpha} per node), C2 = {data.sinha.C2} (β = {data.sinha.beta} per connection end), C3 = graph energy {fmt(data.sinha.energy, 2)} / n = {fmt(data.sinha.C3, 3)}.
        {data.planar && ' The whole network is planar, so P = 0 by definition (Rigterink §4.2).'}
        {data.Prand === 0 && ' Random networks of this density are planar too, so P_ratio is undefined.'}</p>
      {!data.planar && <Table head={['Community', 'Nodes', 'Connections', 'Planar']} rows={data.communities.map((c) => [c.id, c.nodes, c.connections, c.planar ? 'yes' : 'NO'])} />}
    </div>
  );
}

export function M04View({ data }: { data: M04Data }) {
  return (
    <div>
      <Table head={['Variant', 'Nodes', 'Connections', 'Density', 'Diameter', 'Max betweenness', 'Communities', 'Q']}
        rows={data.metrics.map((m) => [`${m.variant}: ${m.label}`, m.nodes, m.connections, m.density, m.diameter, m.maxBetweenness, m.communities, m.q])} />
      {data.diffs.map((d) => (
        <div key={`${d.from}-${d.to}`} class="diff">
          <h4>{d.from} → {d.to}</h4>
          <p>{d.verdict}</p>
          {d.matchedNodes > 0 && (
            <ul>
              {d.nodesAdded.length > 0 && <li>Nodes added: {d.nodesAdded.join(', ')}</li>}
              {d.nodesRemoved.length > 0 && <li>Nodes removed: {d.nodesRemoved.join(', ')}</li>}
              {d.rezoned.map((r) => <li key={r.id}>Moved: {r.id} {r.from} → {r.to}</li>)}
              {d.resystemed.map((r) => <li key={r.id}>Systems changed: {r.id} {r.from.join('+')} → {r.to.join('+')}</li>)}
              {d.connectionsAdded.length > 0 && <li>Connections added: {d.connectionsAdded.join('; ')}</li>}
              {d.connectionsRemoved.length > 0 && <li>Connections removed: {d.connectionsRemoved.join('; ')}</li>}
            </ul>
          )}
        </div>
      ))}
    </div>
  );
}

export function M05View({ data }: { data: M05Data }) {
  return (
    <div>
      <h4>Systems × systems (shared items; diagonal = items in the system)</h4>
      <Matrix rows={data.systems} cols={data.systems} m={data.shared} />
      {data.interfaces.flat().some((x) => x > 0) && <><h4>Stored interfaces</h4><Matrix rows={data.systems} cols={data.systems} m={data.interfaces} /></>}
      <h4>Systems × compartments (forward → aft)</h4>
      <Matrix rows={data.systems} cols={data.zones} m={data.byZone} />
      <h4>Systems × decks</h4>
      <Matrix rows={data.systems} cols={data.decks} m={data.byDeck} />
      <p><b>Shared items:</b> {data.sharedNodes.map((n) => `${n.id} (${n.systems.join('+')})`).join(', ') || 'none'}</p>
      <p><b>Busiest compartments:</b> {data.hotspots.slice(0, 5).map((h) => `${h.zone} ${h.systems} systems / ${h.nodes} items`).join(' · ')}</p>
    </div>
  );
}

export function M06View({ data }: { data: M06Data }) {
  return (
    <div>
      <p><b>{data.penetrations} penetrations</b>: {Object.entries(data.byType).map(([t, n]) => `${n} ${t}`).join(', ') || 'none'}.</p>
      <Table head={['System', ...Object.keys(data.byType), 'Total']} rows={data.bySystem.map((s) => [s.system, ...Object.keys(data.byType).map((t) => s.byType[t] ?? 0), s.total])} />
      <Table head={['Boundary', 'Type', 'Between', 'Crossings']} rows={data.byBoundary.map((b) => [b.boundary, b.type, b.between, b.count])} num={false} />
      {data.unknownRoutes.length > 0 && <p class="warn">Route unknown (add "via" zones): {data.unknownRoutes.map((u) => `${u.edge} ${u.from}→${u.to}`).join(', ')}</p>}
      {data.unplaced.length > 0 && <p class="hint">{data.unplaced.length} connection(s) have an unplaced end and are not counted.</p>}
      {data.fittingsWithoutRun.length > 0 && <p class="hint">Boundary fittings with no crossing run: {data.fittingsWithoutRun.map((f) => `${f.node} on ${f.boundary}`).join(', ')}</p>}
      <details><summary>Draft penetration register ({data.register.length} rows; columns INVENTED)</summary>
        <Table head={['Ref', 'Boundary', 'Type', 'Between', 'System', 'Run', 'Fitting', 'Size band', 'Class']} num={false}
          rows={data.register.map((r) => [r.ref, r.boundary, r.type, r.between, r.system, r.item, r.fitting, r.sizeBand, r.class])} />
      </details>
    </div>
  );
}

export function M07View({ data }: { data: M07Data }) {
  return (
    <div>
      <p><span class="badge exp">INVENTED rules</span> <b>{fmt(data.totals.items, 1)}</b> part items, <b>{fmt(data.totals.joints, 0)}</b> joints, <b>{fmt(data.totals.length_m, 1)} m</b> cable, from {data.ruleCount} rules.</p>
      <Table head={['Part', 'Kind', 'Quantity', 'Rules']} rows={data.byPart.map((b) => [b.part, b.kind, b.qty, b.rules.join(', ')])} />
      {data.unmatchedNodes.length > 0 && <p class="hint">No rule for: {data.unmatchedNodes.join(', ')}</p>}
      {data.unknownLengthRuns.length > 0 && <p class="hint">Length unknown (counted as one spool): {data.unknownLengthRuns.join(', ')}</p>}
      <details><summary>Every part line, with its rule ({data.lines.length})</summary>
        <Table head={['Rule', 'Part', 'Qty', 'From item']} num={false} rows={data.lines.map((l) => [l.rule, l.part, fmt(l.qty), l.item])} />
      </details>
    </div>
  );
}

export function M08View({ data }: { data: M08Data }) {
  const pct = (x: number | null) => (x === null ? '–' : `${x.toFixed(0)} %`);
  return (
    <div>
      <p>Baseline: <b>{data.baseline}</b> = 100 %. <span class="badge exp">INVENTED weights</span></p>
      <Table head={['Variant', 'Part items', 'Joints', 'Penetrations', 'Run length', 'Composite']}
        rows={data.rows.map((r) => [`${r.variant}: ${r.label}`, `${fmt(r.values.items, 0)} (${pct(r.relative.items)})`, `${fmt(r.values.joints, 0)} (${pct(r.relative.joints)})`,
          `${r.values.penetrations} (${pct(r.relative.penetrations)})`, `${fmt(r.values.length_m, 0)} m (${pct(r.relative.length_m)})`, pct(r.composite)])} />
      {data.rows.filter((r) => r.warnings.length).map((r) => <p key={r.variant} class="warn">{r.variant}: {r.warnings.join('; ')}</p>)}
    </div>
  );
}

export function M11View({ data }: { data: M11Data }) {
  return (
    <div>
      <p><b>{fmt(data.total, 0)} m</b> estimated in total.</p>
      <Table head={['System', 'Total (m)', 'Stated', 'Estimated', 'Unknown runs']} rows={data.bySystem.map((s) => [s.system, s.total, s.given, s.estimated, s.unknown])} />
      {data.rent && <p class="hint">Rent-type fit over communities: exponent p = {data.rent.p} ({data.rent.points} points){(data.rent.p < 0 || data.rent.p > 1) ? ': outside 0–1, so no Rent-type behaviour here (indicative only).' : ' (indicative only).'}</p>}
    </div>
  );
}

export function M10View({ data }: { data: { proposals: Proposal[] } }) {
  return <p>{data.proposals.length} proposal(s): {data.proposals.map((p) => p.label).join('; ') || 'none'}. Create them in the Library tab.</p>;
}

export function GenericView({ data }: { data: unknown }) {
  return <pre class="json">{JSON.stringify(data, null, 2).slice(0, 1500)}</pre>;
}

export function ResultView({ plugin, data }: { plugin: string; data: unknown }) {
  switch (plugin) {
    case 'M01': return <M01View data={data as Finding[]} />;
    case 'M02': return <M02View data={data as M02Data} />;
    case 'M03': return <M03View data={data as M03Data} />;
    case 'M04': return <M04View data={data as M04Data} />;
    case 'M05': return <M05View data={data as M05Data} />;
    case 'M06': return <M06View data={data as M06Data} />;
    case 'M07': return <M07View data={data as M07Data} />;
    case 'M08': return <M08View data={data as M08Data} />;
    case 'M10': return <M10View data={data as { proposals: Proposal[] }} />;
    case 'M11': return <M11View data={data as M11Data} />;
    case 'M09': {
      const d = data as { templates: { id: string; name: string; nodes: number; connections: number; points: string[] }[] };
      return <p>{d.templates.length} templates: {d.templates.map((t) => `${t.name} (${t.nodes} items, points ${t.points.join('/')})`).join('; ')}. Insert them in the Library tab.</p>;
    }
    case 'M14': return <p>Exports are in the Export menu at the top.</p>;
    default: return <GenericView data={data} />;
  }
}
