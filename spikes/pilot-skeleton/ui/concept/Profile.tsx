// Side profile of the boat. Editable layout (drag bulkheads, decks and equipment) or a generated design with
// interaction: click a pipe or fitting to fail it, hover a pipe for its length breakdown, choose an overlay.
// x runs from the bow (left) aft; z up from the keel. A plan strip below shows port (top) and stbd (bottom).
import { useRef, useState } from 'preact/hooks';
import type { ConceptLayout, EquipmentType, LayoutItem } from '../../model/concept';
import type { Side } from '../../model/types';
import type { Evaluation } from '../../app/concept/evaluate';
import type { LengthParts } from '../../plugins/M10/generate';
import type { Instance } from '../../plugins/M10/resilience';

const W = 1100;
const PAD = 30;

export type Overlay = 'level' | 'crossings' | 'heat' | 'flow' | 'isolation' | 'criticality' | 'communities';

export const FITTING_FILL: Record<string, string> = { tee: '#334155', 'valve-chest': '#f59e0b', manifold: '#dc2626', conversion: '#7c3aed', 'hull-valve': '#0f766e' };
const LEVEL_COLOURS = ['#1d4ed8', '#0891b2', '#16a34a', '#ca8a04', '#c2410c', '#be185d'];
const COMMUNITY_COLOURS = ['#fca5a5', '#93c5fd', '#86efac', '#fde047', '#c4b5fd', '#fdba74', '#67e8f9', '#f9a8d4', '#d9f99d', '#a5b4fc'];

interface Props {
  layout: ConceptLayout;
  library: EquipmentType[];
  onChange?: (l: ConceptLayout) => void;
  evaluation?: Evaluation | null;
  levels?: number[];
  unit?: string;
  overlay?: Overlay;
  /** A scenario instance to draw: failed pipes and items, damaged zone, lost and isolated consumers. */
  failure?: Instance | null;
  /** Click on a pipe or an item of the generated design. */
  onPick?: (kind: 'edge' | 'node', id: string) => void;
  onInspect?: (edge: string | null) => void;
  communities?: Record<string, number> | null;
  /** Names of generated fittings in the system's own words. */
  fittingName?: Record<string, string>;
}

type Drag = { kind: 'item'; id: string } | { kind: 'bulkhead'; index: number } | { kind: 'deck'; id: string } | null;

export function Profile({ layout: l, library, onChange, evaluation: ev, levels = [], unit = '', overlay = 'level', failure = null, onPick, onInspect, communities, fittingName = {} }: Props) {
  const editable = Boolean(onChange) && !ev;
  const lib = new Map(library.map((t) => [t.type, t]));
  const s = (W - 2 * PAD) / l.length_m;
  const top = l.diameter_m + l.casing.height_m + 0.6;
  const H = top * s + 2 * PAD + 16;
  const X = (x: number) => PAD + x * s;
  const Z = (z: number) => PAD + (top - z) * s;
  const planH = l.diameter_m * s * 0.9 + 2 * PAD;
  const Y = (y: number) => PAD + (l.diameter_m / 2 + y) * s * 0.9;

  const svg = useRef<SVGSVGElement>(null);
  const [drag, setDrag] = useState<Drag>(null);
  const [draft, setDraft] = useState<ConceptLayout | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const cur = draft ?? l;

  const toModel = (e: PointerEvent) => {
    const m = svg.current!.getScreenCTM()!.inverse();
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m);
    return { x: (p.x - PAD) / s, z: top - (p.y - PAD) / s };
  };
  const round = (v: number) => Math.round(v * 10) / 10;
  const onMove = (e: PointerEvent) => {
    if (!drag) return;
    const { x, z } = toModel(e);
    const next = structuredClone(cur);
    if (drag.kind === 'item') {
      const it = next.items.find((i) => i.id === drag.id)!;
      it.x_m = round(Math.min(l.length_m, Math.max(0, x)));
      it.z_m = round(Math.min(top - 0.2, Math.max(0.2, z)));
    } else if (drag.kind === 'bulkhead') {
      const comps = [...next.compartments].sort((a, b) => a.x0_m - b.x0_m);
      const a = comps[drag.index]!, b = comps[drag.index + 1]!;
      const nx = round(Math.min(b.x1_m - 2, Math.max(a.x0_m + 2, x)));
      a.x1_m = nx; b.x0_m = nx;
    } else {
      const d = next.decks.find((x2) => x2.id === drag.id)!;
      d.z_m = round(Math.min(l.diameter_m - 0.5, Math.max(0.5, z)));
    }
    setDraft(next);
  };
  const onUp = () => {
    if (drag && draft && onChange) onChange(draft);
    setDrag(null); setDraft(null);
  };

  const comps = [...cur.compartments].sort((a, b) => a.x0_m - b.x0_m);
  const sel = cur.items.find((i) => i.id === selected);
  const update = (patch: Partial<LayoutItem>) => onChange?.({ ...l, items: l.items.map((i) => (i.id === selected ? { ...i, ...patch } : i)) });
  const addItem = (type: string) => {
    const id = `i${Date.now().toString(36)}`;
    onChange?.({ ...l, items: [...l.items, { id, type, x_m: round((l.hullStart_m + l.hullEnd_m) / 2), z_m: round(l.diameter_m / 2), side: 'C', count: 1 }] });
    setSelected(id);
  };
  const splitCompartment = (id: string) => {
    const c = l.compartments.find((x) => x.id === id)!;
    const mid = round((c.x0_m + c.x1_m) / 2);
    let n = l.compartments.length + 1;
    while (l.compartments.some((x) => x.id === `C${n}`)) n++;
    onChange?.({ ...l, compartments: [...l.compartments.map((x) => (x.id === id ? { ...x, x1_m: mid } : x)), { id: `C${n}`, name: `Compartment ${n}`, x0_m: mid, x1_m: c.x1_m }] });
  };
  const removeBulkhead = (index: number) => {
    const a = comps[index]!, b = comps[index + 1]!;
    onChange?.({ ...l, compartments: l.compartments.filter((x) => x.id !== b.id).map((x) => (x.id === a.id ? { ...x, x1_m: b.x1_m } : x)) });
  };

  // Generated design.
  const pos = ev?.positions ?? {};
  const nodeById = new Map(ev?.variant.nodes.map((n) => [n.id, n]) ?? []);
  const crossing = new Map<string, number>();
  for (const c of ev?.crossings ?? []) crossing.set(c.edge, (crossing.get(c.edge) ?? 0) + 1);
  // Heat: consumers lost beyond the isolated section when that pipe's section leaks.
  const heat = new Map<string, number>();
  for (const i of ev?.resilience.instances.leak ?? []) for (const e of i.failedEdges) heat.set(e, Math.max(heat.get(e) ?? 0, i.lost.length));
  const maxHeat = Math.max(1, ...heat.values());
  const lost = new Set(failure?.lost ?? []);
  const destroyed = new Set(failure?.destroyed ?? []);
  const failedEdges = new Set(failure?.failedEdges ?? []);
  const failedNodes = new Set(failure?.failedNodes ?? []);
  const flowOf = ev?.flow.edgeFlow ?? new Map<string, number>();
  const peak = Math.max(0.001, ...flowOf.values());
  const SECTION_COLOURS = ['#2563eb', '#16a34a', '#ea580c', '#9333ea', '#0891b2', '#ca8a04', '#db2777', '#4d7c0f', '#b91c1c', '#0f766e'];
  const sectionOfEdge = new Map<string, number>();
  for (const pc of ev?.resilience.pieces.pieces ?? []) if (!pc.stub && !sectionOfEdge.has(pc.edge)) sectionOfEdge.set(pc.edge, ev!.resilience.pieces.sectionOf.get(pc.id)!);
  const zm = ev ? Number(ev.variant.nodes.find((n) => n.type === 'tee' || n.type === 'manifold' || n.type === 'conversion')?.attrs?.z_m ?? 0) : 0;
  const inside = (id: string) => !['MBT-F', 'MBT-A', 'CAS'].includes(nodeById.get(id)?.zone ?? '');
  const route = (a: string, b: string) => {
    const pa = pos[a]!, pb = pos[b]!;
    if (inside(a) && inside(b)) return `${X(pa.x)},${Z(pa.z)} ${X(pa.x)},${Z(zm)} ${X(pb.x)},${Z(zm)} ${X(pb.x)},${Z(pb.z)}`;
    return `${X(pa.x)},${Z(pa.z)} ${X(pb.x)},${Z(pb.z)}`;
  };
  const levelColour = (lv: number) => LEVEL_COLOURS[Math.max(0, levels.indexOf(lv)) % LEVEL_COLOURS.length]!;
  const pipeColour = (e: { id: string; attrs?: Record<string, unknown> }) => {
    if (failedEdges.has(e.id)) return '#000';
    if (overlay === 'isolation') return SECTION_COLOURS[(sectionOfEdge.get(e.id) ?? 0) % SECTION_COLOURS.length]!;
    if (overlay === 'flow') return '#2563eb';
    if (overlay === 'crossings') return crossing.has(e.id) ? '#ea580c' : '#cbd5e1';
    if (overlay === 'heat') { const h = heat.get(e.id) ?? 0; return h === 0 ? '#cbd5e1' : `hsl(${Math.round(50 - (50 * h) / maxHeat)}, 90%, ${Math.round(55 - (15 * h) / maxHeat)}%)`; }
    if (overlay === 'level') return levelColour(Number(e.attrs?.level));
    return '#64748b';
  };
  const pipeWidth = (e: { id: string }) => (failedEdges.has(e.id) ? 4 : overlay === 'heat' ? 1.5 + (4 * (heat.get(e.id) ?? 0)) / maxHeat
    : overlay === 'flow' ? 1 + (7 * (flowOf.get(e.id) ?? 0)) / peak : overlay === 'crossings' && crossing.has(e.id) ? 3.5 : 2.2);
  const itemFill = (id: string, type: string) => {
    const n = nodeById.get(id);
    if (lost.has(id)) return '#dc2626';
    if (destroyed.has(id) || failedNodes.has(id)) return '#94a3b8';
    if (overlay === 'criticality') return n?.attrs?.criticality === 'vital' ? '#dc2626' : n?.attrs?.criticality === 'important' ? '#f59e0b' : '#94a3b8';
    if (overlay === 'communities' && communities?.[id] !== undefined) return COMMUNITY_COLOURS[(communities[id]! - 1) % COMMUNITY_COLOURS.length]!;
    return lib.get(type)?.colour ?? '#555';
  };
  const pipeTitle = (e: { id: string; from: string; to: string; attrs?: Record<string, unknown> }) => {
    const p = e.attrs?.parts as LengthParts | undefined;
    const lines = [
      `${e.id}: ${nodeById.get(e.from)?.label} → ${nodeById.get(e.to)?.label}`,
      `${String(e.attrs?.length_m)} m = ${p?.fa} fore–aft + ${p?.ath} athwartships + ${p?.vert} vertical + ${p?.allowance} allowance`,
      `${String(e.attrs?.level)} ${unit}, size band ${String(e.attrs?.sizeBand)}${p?.via.length ? `, through ${p.via.join(', ')}` : ''}`,
      crossing.has(e.id) ? `${crossing.get(e.id)} boundary crossing(s)` : '',
      `Flow carried ${flowOf.get(e.id) ?? 0}; a leak here shuts in its section and cuts off ${heat.get(e.id) ?? 0} consumer(s) beyond it. Click to try it.`,
    ];
    return lines.filter(Boolean).join('\n');
  };
  const click = (id: string) => onPick?.('edge', id);
  const pickNode = (id: string) => onPick?.('node', id);
  const zoneRect = (() => {
    if (!failure?.zone) return null;
    const c = l.compartments.find((x) => x.id === failure.zone!.compartment);
    return c ? { x0: c.x0_m, x1: c.x1_m, side: failure.zone.side } : null;
  })();

  const hullPath = `M ${X(l.hullStart_m)} ${Z(0)} L ${X(l.hullEnd_m)} ${Z(0)} L ${X(l.hullEnd_m)} ${Z(l.diameter_m)} L ${X(l.hullStart_m)} ${Z(l.diameter_m)} Z`;
  const outer = `M ${X(0)} ${Z(l.diameter_m / 2)} Q ${X(0)} ${Z(l.diameter_m)} ${X(l.hullStart_m)} ${Z(l.diameter_m)} L ${X(l.hullEnd_m)} ${Z(l.diameter_m)} Q ${X(l.length_m)} ${Z(l.diameter_m * 0.8)} ${X(l.length_m)} ${Z(l.diameter_m / 2)} Q ${X(l.length_m)} ${Z(l.diameter_m * 0.2)} ${X(l.hullEnd_m)} ${Z(0)} L ${X(l.hullStart_m)} ${Z(0)} Q ${X(0)} ${Z(0)} ${X(0)} ${Z(l.diameter_m / 2)} Z`;
  const cats: [string, EquipmentType['category']][] = [['Sources', 'source'], ['Storage', 'storage'], ['Consumers', 'consumer']];

  return (
    <div class="profile">
      {editable && (
        <div class="palette">
          {cats.map(([name, cat]) => (
            <div key={cat} class="palette-group">
              <span class="palette-cat">{name}</span>
              {library.filter((t) => t.category === cat).map((t) => (
                <button key={t.type} onClick={() => addItem(t.type)} title={`Add ${t.label}, then drag it into place`}>
                  <span class="icon-dot" style={{ background: t.colour }}>{t.letter}</span>{t.label}
                </button>
              ))}
            </div>
          ))}
          <span class="hint">Transfer items (mains, conversions, chests or boards, hull penetrations) are generated by rules. Drag equipment, bulkheads (dashed) and decks; click a compartment name to split it; × removes a bulkhead.</span>
        </div>
      )}
      <svg ref={svg} width="100%" viewBox={`0 0 ${W} ${H}`} class={`profile-svg ${drag ? 'dragging' : ''}`}
        onPointerMove={(e) => onMove(e as unknown as PointerEvent)} onPointerUp={onUp} onPointerLeave={onUp}
        onClick={(e) => { if ((e.target as Element).tagName === 'svg') setSelected(null); }}>
        <path d={outer} class="mbt" />
        <rect x={X(l.casing.x0_m)} y={Z(l.diameter_m + l.casing.height_m)} width={(l.casing.x1_m - l.casing.x0_m) * s} height={l.casing.height_m * s} class="casing" />
        <text x={X(l.casing.x0_m) + 4} y={Z(l.diameter_m + l.casing.height_m) + 12} class="zone-tag">Casing (outside hull)</text>
        <text x={X(l.hullStart_m / 2)} y={Z(l.diameter_m * 0.15)} class="zone-tag mid">Fwd MBT</text>
        <text x={X((l.hullEnd_m + l.length_m) / 2)} y={Z(l.diameter_m * 0.15)} class="zone-tag mid">Aft MBT</text>
        <path d={hullPath} class="hull" />
        {comps.map((c, i) => (
          <g key={c.id}>
            <rect x={X(c.x0_m)} y={Z(l.diameter_m)} width={(c.x1_m - c.x0_m) * s} height={l.diameter_m * s} class={i % 2 ? 'comp odd' : 'comp'} />
            <text x={X((c.x0_m + c.x1_m) / 2)} y={Z(0) + 16} class={`comp-label ${editable ? 'clickable' : ''}`}
              onClick={() => editable && c.x1_m - c.x0_m >= 4 && splitCompartment(c.id)}>
              <title>{editable ? 'Click to split this compartment' : c.name}</title>{c.id} {c.name}
            </text>
          </g>
        ))}
        {comps.slice(0, -1).map((c, i) => (
          <g key={`b${c.id}`}>
            <line x1={X(c.x1_m)} x2={X(c.x1_m)} y1={Z(l.diameter_m)} y2={Z(0)} class="bulkhead" />
            {editable && <line x1={X(c.x1_m)} x2={X(c.x1_m)} y1={Z(l.diameter_m)} y2={Z(0)} class="grab"
              onPointerDown={(e) => { e.preventDefault(); setDrag({ kind: 'bulkhead', index: i }); }}><title>Drag to move this bulkhead</title></line>}
            {editable && <text x={X(c.x1_m)} y={Z(l.diameter_m) - 4} class="remove" onClick={() => removeBulkhead(i)}>×<title>Remove this bulkhead</title></text>}
          </g>
        ))}
        {cur.decks.map((d) => (
          <g key={d.id}>
            <line x1={X(l.hullStart_m)} x2={X(l.hullEnd_m)} y1={Z(d.z_m)} y2={Z(d.z_m)} class="deck" />
            <text x={X(l.hullStart_m) + 3} y={Z(d.z_m) - 3} class="deck-label">{d.name}</text>
            {editable && <line x1={X(l.hullStart_m)} x2={X(l.hullEnd_m)} y1={Z(d.z_m)} y2={Z(d.z_m)} class="grab horizontal"
              onPointerDown={(e) => { e.preventDefault(); setDrag({ kind: 'deck', id: d.id }); }}><title>Drag to move this deck</title></line>}
          </g>
        ))}

        {zoneRect && <rect x={X(zoneRect.x0)} y={Z(l.diameter_m)} width={(zoneRect.x1 - zoneRect.x0) * s} height={l.diameter_m * s} class={`damage ${zoneRect.side ? 'side' : ''}`} />}
        {ev && ev.variant.edges.map((e) => (
          <g key={e.id} class="pipe-g" onClick={() => click(e.id)} onMouseEnter={() => onInspect?.(e.id)}>
            <polyline points={route(e.from, e.to)} class="pipe-hit" />
            <polyline points={route(e.from, e.to)} class="pipe" stroke={pipeColour(e)} stroke-width={pipeWidth(e)} stroke-dasharray={failedEdges.has(e.id) ? '6 4' : undefined} />
            <title>{pipeTitle(e)}</title>
          </g>
        ))}
        {ev && ev.variant.nodes.filter((n) => FITTING_FILL[n.type]).map((n) => {
          const p = pos[n.id]!;
          const h = heat.get(n.id) ?? 0;
          return (
            <rect key={n.id} x={X(p.x) - 5} y={Z(p.z) - 5} width={10} height={10} class={`fitting ${failedNodes.has(n.id) ? 'failed' : ''}`}
              fill={failedNodes.has(n.id) ? '#000' : FITTING_FILL[n.type]} onClick={() => pickNode(n.id)}>
              <title>{`${n.label}${n.attrs?.generatedBy ? ` (rule ${String(n.attrs.generatedBy)})` : ''}\n${String(n.attrs?.level ?? '')} ${unit}\nClick: shut in its isolation section.${h ? '' : ''}`}</title>
            </rect>
          );
        })}
        {ev && ev.variant.nodes.filter((n) => !FITTING_FILL[n.type]).map((n) => {
          const p = pos[n.id]!;
          const t = lib.get(n.type);
          return (
            <g key={n.id} class={n.attrs?.category === 'source' || n.attrs?.category === 'storage' ? 'clickable' : ''} onClick={() => pickNode(n.id)}>
              <circle cx={X(p.x)} cy={Z(p.z)} r={lost.has(n.id) ? 8 : 6} fill={itemFill(n.id, n.type)} class={lost.has(n.id) ? 'lost' : ''} />
              {n.attrs?.criticality === 'vital' && <circle cx={X(p.x)} cy={Z(p.z)} r={9} class="vital-ring" />}
              {(destroyed.has(n.id) || failedNodes.has(n.id)) && <path d={`M ${X(p.x) - 6} ${Z(p.z) - 6} L ${X(p.x) + 6} ${Z(p.z) + 6} M ${X(p.x) + 6} ${Z(p.z) - 6} L ${X(p.x) - 6} ${Z(p.z) + 6}`} class="cross" />}
              <title>{`${n.label}${t ? ` · ${t.level} ${unit}${t.criticality ? ` · ${t.criticality}` : ''}${t.duty ? ` · ${t.duty}` : ''}${t.storageOnly ? ' · storage only' : ''}` : ''}${lost.has(n.id) ? '\nLOSES SUPPLY in this scenario' : ''}${destroyed.has(n.id) ? '\ninside the damage / isolated with the section' : ''}${n.attrs?.category === 'source' || n.attrs?.category === 'storage' ? '\nClick: put this item out of action' : ''}`}</title>
            </g>
          );
        })}

        {!ev && cur.items.map((it) => {
          const t = lib.get(it.type);
          return (
            <g key={it.id} class={`item ${selected === it.id ? 'selected' : ''} ${editable ? 'draggable' : ''}`}
              onPointerDown={(e) => { if (!editable) return; e.preventDefault(); setSelected(it.id); setDrag({ kind: 'item', id: it.id }); }}>
              <circle cx={X(it.x_m)} cy={Z(it.z_m)} r={11} fill={t?.colour ?? '#999'} />
              <text x={X(it.x_m)} y={Z(it.z_m) + 4} class="item-letter">{t?.letter ?? '?'}</text>
              {it.count > 1 && <text x={X(it.x_m) + 12} y={Z(it.z_m) - 8} class="item-count">×{it.count}</text>}
              {it.side !== 'C' && <text x={X(it.x_m) - 15} y={Z(it.z_m) - 8} class="item-count">{it.side}</text>}
              <title>{`${t?.label ?? `unknown type ${it.type}`} ×${it.count}, ${it.side === 'P' ? 'port' : it.side === 'S' ? 'stbd' : 'centre'} (${it.x_m} m from bow, ${it.z_m} m above keel)`}</title>
            </g>
          );
        })}
        <text x={PAD} y={H - 4} class="hint-svg">Bow ← · {l.length_m} m overall · pressure hull Ø {l.diameter_m} m</text>
      </svg>

      {ev && (
        <svg width="100%" viewBox={`0 0 ${W} ${planH}`} class="plan-svg">
          <rect x={X(l.hullStart_m)} y={Y(-l.diameter_m / 2)} width={(l.hullEnd_m - l.hullStart_m) * s} height={l.diameter_m * s * 0.9} class="hull" />
          {comps.slice(0, -1).map((c) => <line key={c.id} x1={X(c.x1_m)} x2={X(c.x1_m)} y1={Y(-l.diameter_m / 2)} y2={Y(l.diameter_m / 2)} class="bulkhead" />)}
          {zoneRect && <rect x={X(zoneRect.x0)} y={zoneRect.side === 'S' ? Y(-0.5) : Y(-l.diameter_m / 2)} width={(zoneRect.x1 - zoneRect.x0) * s}
            height={zoneRect.side ? (l.diameter_m / 2 + 0.5) * s * 0.9 : l.diameter_m * s * 0.9} class="damage" />}
          <text x={X(l.hullStart_m) + 4} y={Y(-l.diameter_m / 2) + 12} class="zone-tag">Plan: port (top) / stbd (bottom)</text>
          {ev.variant.edges.map((e) => {
            const a = pos[e.from]!, b = pos[e.to]!;
            return (
              <g key={e.id} class="pipe-g" onClick={() => click(e.id)}>
                <polyline points={`${X(a.x)},${Y(a.y)} ${X(b.x)},${Y(a.y)} ${X(b.x)},${Y(b.y)}`} class="pipe-hit" />
                <polyline points={`${X(a.x)},${Y(a.y)} ${X(b.x)},${Y(a.y)} ${X(b.x)},${Y(b.y)}`} class="pipe" stroke={pipeColour(e)} stroke-width={pipeWidth(e)} />
                <title>{pipeTitle(e)}</title>
              </g>
            );
          })}
          {ev.variant.nodes.map((n) => {
            const p = pos[n.id]!;
            return FITTING_FILL[n.type]
              ? <rect key={n.id} x={X(p.x) - 4} y={Y(p.y) - 4} width={8} height={8} fill={failedNodes.has(n.id) ? '#000' : FITTING_FILL[n.type]} class="fitting" onClick={() => pickNode(n.id)}><title>{n.label}</title></rect>
              : <circle key={n.id} cx={X(p.x)} cy={Y(p.y)} r={lost.has(n.id) ? 6 : 4} fill={itemFill(n.id, n.type)} onClick={() => pickNode(n.id)}><title>{n.label}</title></circle>;
          })}
        </svg>
      )}
      {ev && (
        <div class="hint legend-line">
          {overlay === 'level' && levels.map((lv) => <span key={lv}><span class="sw line" style={{ background: levelColour(lv) }} />{lv} {unit} </span>)}
          {overlay === 'crossings' && <span><span class="sw line" style={{ background: '#ea580c' }} />pipe crossing a bulkhead or the hull</span>}
          {overlay === 'heat' && <span>Thicker and redder = more consumers beyond cut off if that pipe's section leaks</span>}
          {overlay === 'flow' && <span>Thicker = more demand carried (routed from the nearest supply)</span>}
          {overlay === 'isolation' && <span>Each colour is one isolation section between valves (G8)</span>}
          {overlay === 'criticality' && <span><span class="sw dot" style={{ background: '#dc2626' }} />vital <span class="sw dot" style={{ background: '#f59e0b' }} />important <span class="sw dot" style={{ background: '#94a3b8' }} />non-vital</span>}
          {overlay === 'communities' && <span>Fill colour: natural groupings (M02 communities)</span>}
          <span> · fittings: </span>
          {Object.entries(FITTING_FILL).map(([k, c]) => <span key={k}><span class="sw" style={{ background: c }} />{fittingName[k] ?? k} </span>)}
          <span> · ring = vital consumer · click a pipe or fitting to shut in its section; click a compressor or bottle group to put it out of action</span>
        </div>
      )}

      {editable && sel && (
        <div class="item-editor">
          <b>{lib.get(sel.type)?.label ?? sel.type}</b>
          <span class="hint">{(() => { const t = lib.get(sel.type); return t ? `${t.category} · ${t.level} ${unit}${t.criticality ? ` · ${t.criticality}` : ''}${t.storageOnly ? ' · storage only' : ''}` : ''; })()}</span>
          <label>Count <input type="number" min={1} value={sel.count} onChange={(e) => update({ count: Math.max(1, Number((e.currentTarget as HTMLInputElement).value) || 1) })} /></label>
          <label>Side <select value={sel.side} onChange={(e) => update({ side: (e.currentTarget as HTMLSelectElement).value as Side })}>
            <option value="P">Port</option><option value="C">Centre</option><option value="S">Stbd</option>
          </select></label>
          <span class="hint">{sel.x_m} m from bow, {sel.z_m} m above keel</span>
          <button onClick={() => { onChange?.({ ...l, items: l.items.filter((i) => i.id !== sel.id) }); setSelected(null); }}>Delete</button>
        </div>
      )}
    </div>
  );
}
