// Plain SVG line diagram from M01's physical-order layout. Edges coloured by system; node shape by category.
import { useMemo, useState } from 'preact/hooks';
import type { Finding } from '../plugins/M01/checks';
import { layout } from '../plugins/M01/layout';
import type { Project, Variant } from '../model/types';

export const SYSTEM_COLOURS = ['#2563eb', '#dc2626', '#16a34a', '#9333ea', '#ea580c', '#0891b2', '#ca8a04', '#db2777'];

export function systemColour(project: Project, id: string): string {
  const i = project.systems.findIndex((s) => s.id === id);
  return SYSTEM_COLOURS[(i < 0 ? 0 : i) % SYSTEM_COLOURS.length]!;
}

function Shape({ category, x, y, fill, stroke }: { category: string; x: number; y: number; fill: string; stroke: string }) {
  const r = 9;
  if (category === 'switchboard' || category === 'source') {
    return <rect x={x - r} y={y - r} width={2 * r} height={2 * r} fill={fill} stroke={stroke} stroke-width={2} />;
  }
  if (category === 'hull-valve' || category === 'boundary-opening') {
    return <polygon points={`${x},${y - r - 2} ${x + r + 2},${y} ${x},${y + r + 2} ${x - r - 2},${y}`} fill={fill} stroke={stroke} stroke-width={2} />;
  }
  if (category === 'store') {
    return <rect x={x - r - 2} y={y - r + 2} width={2 * r + 4} height={2 * r - 4} rx={6} fill={fill} stroke={stroke} stroke-width={2} />;
  }
  return <circle cx={x} cy={y} r={r} fill={fill} stroke={stroke} stroke-width={2} />;
}

export function Diagram({ project, variant, findings }: { project: Project; variant: Variant; findings: Finding[] }) {
  const [zoom, setZoom] = useState(1);
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const l = useMemo(() => layout({ vessel: project.vessel, nodes: variant.nodes, edges: variant.edges }), [project.vessel, variant]);
  const category = new Map(project.nodeTypes.map((t) => [t.id, t.category]));
  const flagged = new Map<string, Finding[]>();
  for (const f of findings) flagged.set(f.ref, [...(flagged.get(f.ref) ?? []), f]);
  const usedSystems = project.systems.filter((s) => variant.edges.some((e) => e.system === s.id) || variant.nodes.some((n) => n.systems.includes(s.id)));

  if (!variant.nodes.length) {
    return <p class="empty">No nodes in this variant yet. Load an example, import CSV files, or add nodes in the Tables tab.</p>;
  }
  const toggle = (id: string) => setHidden((h) => { const n = new Set(h); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  return (
    <div>
      <div class="diagram-bar">
        <span>Systems:</span>
        {usedSystems.map((s) => (
          <label key={s.id} class="legend">
            <input type="checkbox" checked={!hidden.has(s.id)} onChange={() => toggle(s.id)} />
            <span class="swatch" style={{ background: systemColour(project, s.id) }} />{s.id} {s.name}
          </label>
        ))}
        <span class="spacer" />
        <span class="hint">Forward ← left · shapes: ■ source/switchboard ◆ hull valve/opening ▭ store ● other</span>
        <button onClick={() => setZoom((z) => Math.max(0.4, z / 1.25))}>−</button>
        <button onClick={() => setZoom(1)}>{Math.round(zoom * 100)}%</button>
        <button onClick={() => setZoom((z) => Math.min(3, z * 1.25))}>+</button>
      </div>
      <div class="diagram-scroll">
        <svg width={l.width * zoom} height={l.height * zoom} viewBox={`0 0 ${l.width} ${l.height}`} role="img" aria-label="System line diagram">
          <defs>
            <marker id="arrow" viewBox="0 0 10 10" refX="19" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" fill="#555" />
            </marker>
          </defs>
          {l.columns.map((c, i) => (
            <g key={c.label}>
              <rect x={c.x0} y={20} width={c.x1 - c.x0} height={(l.unplacedTop ?? l.height - 40) - 20} class={i % 2 ? 'zone odd' : 'zone'} />
              <text x={(c.x0 + c.x1) / 2} y={34} class="zone-label">{c.label}</text>
            </g>
          ))}
          {l.rows.map((r) => (
            <g key={r.label}>
              <line x1={0} x2={l.width} y1={r.y} y2={r.y} class="row-line" />
              <text x={4} y={r.y + 12} class="row-label">{r.label}</text>
            </g>
          ))}
          {l.unplacedTop !== null && (
            <g>
              <line x1={0} x2={l.width} y1={l.unplacedTop} y2={l.unplacedTop} class="unplaced-line" />
              <text x={4} y={l.unplacedTop + 16} class="row-label">Unplaced (no zone): laid out by connection, not position</text>
            </g>
          )}
          {variant.edges.filter((e) => !hidden.has(e.system)).map((e) => {
            const a = l.pos.get(e.from);
            const b = l.pos.get(e.to);
            if (!a || !b) return null;
            const bad = flagged.has(e.id);
            return (
              <line key={e.id} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={systemColour(project, e.system)}
                stroke-width={bad ? 4 : 2} stroke-dasharray={bad ? '6 4' : undefined} marker-end={e.directed ? 'url(#arrow)' : undefined}>
                <title>{`${e.id} (${e.system}) ${e.from} ${e.directed ? '→' : '–'} ${e.to}${e.via?.length ? ` via ${e.via.join(', ')}` : ''}${bad ? `\n${flagged.get(e.id)!.map((f) => `${f.rule}: ${f.message}`).join('\n')}` : ''}`}</title>
              </line>
            );
          })}
          {variant.nodes.map((n) => {
            const p = l.pos.get(n.id);
            if (!p) return null;
            const issues = flagged.get(n.id);
            const fill = n.systems.length > 1 ? '#fde68a' : '#fff';
            const stroke = issues ? '#b91c1c' : systemColour(project, n.systems[0] ?? '');
            return (
              <g key={n.id}>
                <Shape category={category.get(n.type) ?? 'junction'} x={p.x} y={p.y} fill={fill} stroke={stroke} />
                <text x={p.x} y={p.y + 22} class="node-label">{n.id}</text>
                <title>{`${n.id}: ${n.label}\ntype ${n.type} · systems ${n.systems.join(', ') || '(none)'}\nzone ${n.zone ?? '(unplaced)'}${n.deck ? ` · deck ${n.deck}` : ''}${n.side ? ` · side ${n.side}` : ''}${n.boundary ? ` · on ${n.boundary}` : ''}${issues ? `\n${issues.map((f) => `${f.rule}: ${f.message}`).join('\n')}` : ''}`}</title>
              </g>
            );
          })}
        </svg>
      </div>
      <p class="hint">Yellow fill: node in more than one system (coupling). Red outline or dashed line: a check finding (hover for details).</p>
    </div>
  );
}
