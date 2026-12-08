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

export interface Overlays {
  communities?: Record<string, number>;
  hubs?: string[];
  crossings?: Map<string, number>;
  unknownRoutes?: Set<string>;
  nonPlanar?: Set<string>;
}

type OverlayKind = 'none' | 'communities' | 'hubs' | 'crossings' | 'nonPlanar';

const COMMUNITY_COLOURS = ['#fca5a5', '#93c5fd', '#86efac', '#fde047', '#c4b5fd', '#fdba74', '#67e8f9', '#f9a8d4', '#d9f99d', '#a5b4fc', '#fcd34d', '#99f6e4'];

export function Diagram({ project, variant, findings, overlays = {} }: { project: Project; variant: Variant; findings: Finding[]; overlays?: Overlays }) {
  const [zoom, setZoom] = useState(1);
  const [overlay, setOverlay] = useState<OverlayKind>('none');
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
        <label>Overlay <select value={overlay} onChange={(e) => setOverlay((e.currentTarget as HTMLSelectElement).value as OverlayKind)}>
          <option value="none">none</option>
          <option value="communities" disabled={!overlays.communities}>communities (M02)</option>
          <option value="hubs" disabled={!overlays.hubs}>hubs (M02)</option>
          <option value="crossings" disabled={!overlays.crossings}>boundary crossings (M06)</option>
          <option value="nonPlanar" disabled={!overlays.nonPlanar}>non-planar areas (M03)</option>
        </select></label>
        <span class="hint">Forward ← left · shapes: ■ source/switchboard ◆ hull valve/opening ▭ store ● other</span>
        <button onClick={() => setZoom((z) => Math.max(0.4, z / 1.25))}>−</button>
        <button onClick={() => setZoom(1)}>{Math.round(zoom * 100)}%</button>
        <button onClick={() => setZoom((z) => Math.min(3, z * 1.25))}>+</button>
      </div>
      <div class="diagram-scroll">
        <svg width={l.width * zoom} height={l.height * zoom} viewBox={`0 0 ${l.width} ${l.height}`} role="img" aria-label="System line diagram">
          <defs>
            <marker id="arrow" viewBox="0 0 10 10" refX="22" refY="5" markerWidth="12" markerHeight="12" markerUnits="userSpaceOnUse" orient="auto-start-reverse">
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
            const crossings = overlay === 'crossings' ? overlays.crossings?.get(e.id) ?? 0 : 0;
            const unknown = overlay === 'crossings' && overlays.unknownRoutes?.has(e.id);
            const dim = overlay === 'crossings' && !crossings && !unknown;
            return (
              <polyline key={e.id} fill="none" points={[a, ...(e.via ?? []).map((z, i, all) => ({ x: l.zoneX.get(z) ?? a.x, y: a.y + ((b.y - a.y) * (i + 1)) / (all.length + 1) })), b].map((p) => `${p.x},${p.y}`).join(' ')} stroke={crossings ? '#ea580c' : unknown ? '#b91c1c' : systemColour(project, e.system)}
                opacity={dim ? 0.25 : 1}
                stroke-width={crossings ? 3 + 2 * crossings : bad ? 4 : 2} stroke-dasharray={bad || unknown ? '6 4' : undefined} marker-end={e.directed ? 'url(#arrow)' : undefined}>
                <title>{`${crossings ? `${crossings} boundary crossing(s)
` : ''}${e.id} (${e.system}) ${e.from} ${e.directed ? '→' : '–'} ${e.to}${e.via?.length ? ` via ${e.via.join(', ')}` : ''}${bad ? `\n${flagged.get(e.id)!.map((f) => `${f.rule}: ${f.message}`).join('\n')}` : ''}`}</title>
              </polyline>
            );
          })}
          {variant.nodes.map((n) => {
            const p = l.pos.get(n.id);
            if (!p) return null;
            const issues = flagged.get(n.id);
            const community = overlays.communities?.[n.id];
            const hub = overlays.hubs?.indexOf(n.id) ?? -1;
            const fill = overlay === 'communities' && community !== undefined ? COMMUNITY_COLOURS[(community - 1) % COMMUNITY_COLOURS.length]!
              : overlay === 'hubs' && hub >= 0 ? '#f97316'
              : overlay === 'nonPlanar' && overlays.nonPlanar?.has(n.id) ? '#ef4444'
              : n.systems.length > 1 ? '#fde68a' : '#fff';
            const stroke = issues ? '#b91c1c' : systemColour(project, n.systems[0] ?? '');
            return (
              <g key={n.id}>
                <Shape category={category.get(n.type) ?? 'junction'} x={p.x} y={p.y} fill={fill} stroke={stroke} />
                <text x={p.x} y={p.y + 22} class="node-label">{n.id}</text>
                {overlay === 'communities' && community !== undefined && <text x={p.x} y={p.y + 4} class="node-tag">{community}</text>}
                {overlay === 'hubs' && hub >= 0 && <text x={p.x} y={p.y + 4} class="node-tag">{hub + 1}</text>}
                <title>{`${n.id}: ${n.label}\ntype ${n.type} · systems ${n.systems.join(', ') || '(none)'}\nzone ${n.zone ?? '(unplaced)'}${n.deck ? ` · deck ${n.deck}` : ''}${n.side ? ` · side ${n.side}` : ''}${n.boundary ? ` · on ${n.boundary}` : ''}${issues ? `\n${issues.map((f) => `${f.rule}: ${f.message}`).join('\n')}` : ''}`}</title>
              </g>
            );
          })}
        </svg>
      </div>
      <p class="hint">
        {overlay === 'none' && 'Yellow fill: node in more than one system (coupling). Red outline or dashed line: a check finding (hover for details).'}
        {overlay === 'communities' && 'Fill colour and number: community from M02 (best-Q partition). Groupings suggest where block breaks or local switchboards could fall.'}
        {overlay === 'hubs' && 'Orange, numbered 1–5: the five nodes most shortest routes pass through (M02 betweenness).'}
        {overlay === 'crossings' && 'Orange, thicker per crossing: connections that cross a boundary (M06). Red dashed: route unknown. Hover a line for the count.'}
        {overlay === 'nonPlanar' && 'Red: nodes in communities that cannot be drawn without crossings (M03). None means the network is planar.'}
      </p>
    </div>
  );
}
