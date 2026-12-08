// Side profile of the boat: editable layout (drag bulkheads, decks and equipment) and, optionally, a generated
// system drawn over it. x runs from the bow (left) aft; z up from the keel. A plan strip below shows port/stbd.
import { useRef, useState } from 'preact/hooks';
import type { ConceptLayout, ItemKind, LayoutItem } from '../../model/concept';
import { ITEM_KINDS, SOURCE_KINDS } from '../../model/concept';
import type { Side } from '../../model/types';
import type { Evaluation } from '../../app/concept/evaluate';
import { KIND_LABEL } from '../../plugins/M10/generate';

export const KIND_ICON: Record<ItemKind, { letter: string; colour: string }> = {
  compressor: { letter: 'C', colour: '#2563eb' },
  'bottle-group': { letter: 'B', colour: '#1e40af' },
  'mbt-blow': { letter: 'M', colour: '#0891b2' },
  weapons: { letter: 'W', colour: '#b91c1c' },
  'reducing-station': { letter: 'R', colour: '#7c3aed' },
  'hyd-topup': { letter: 'H', colour: '#15803d' },
  'diesel-start': { letter: 'D', colour: '#a16207' },
  bibs: { letter: 'E', colour: '#db2777' },
};

const W = 1100; // drawing width in px
const PAD = 30;

interface Props {
  layout: ConceptLayout;
  onChange?: (l: ConceptLayout) => void;
  evaluation?: Evaluation | null;
}

type Drag = { kind: 'item'; id: string } | { kind: 'bulkhead'; index: number } | { kind: 'deck'; id: string } | null;

export function Profile({ layout: l, onChange, evaluation }: Props) {
  const editable = Boolean(onChange) && !evaluation;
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
  const addItem = (kind: ItemKind) => {
    const id = `i${Date.now().toString(36)}`;
    const mid = (l.hullStart_m + l.hullEnd_m) / 2;
    onChange?.({ ...l, items: [...l.items, { id, kind, x_m: round(mid), z_m: round(l.diameter_m / 2), side: 'C', count: 1 }] });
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

  // Generated system overlay.
  const ev = evaluation;
  const pos = ev?.positions ?? {};
  const crossing = new Map<string, number>();
  for (const c of ev?.crossings ?? []) crossing.set(c.edge, (crossing.get(c.edge) ?? 0) + 1);
  const zm = ev ? Number(ev.variant.nodes.find((n) => n.type === 'tee' || n.type === 'manifold')?.attrs?.z_m ?? 0) : 0;
  const isInsideNode = (id: string) => !['MBT-F', 'MBT-A', 'CAS'].includes(ev?.variant.nodes.find((n) => n.id === id)?.zone ?? '');
  const routeElev = (a: string, b: string) => {
    const pa = pos[a]!, pb = pos[b]!;
    if (isInsideNode(a) && isInsideNode(b)) return `${X(pa.x)},${Z(pa.z)} ${X(pa.x)},${Z(zm)} ${X(pb.x)},${Z(zm)} ${X(pb.x)},${Z(pb.z)}`;
    return `${X(pa.x)},${Z(pa.z)} ${X(pb.x)},${Z(pb.z)}`;
  };
  const NODE_FILL: Record<string, string> = { tee: '#334155', 'valve-chest': '#f59e0b', manifold: '#dc2626', 'hull-valve': '#0f766e' };

  const hullPath = `M ${X(l.hullStart_m)} ${Z(0)} L ${X(l.hullEnd_m)} ${Z(0)} L ${X(l.hullEnd_m)} ${Z(l.diameter_m)} L ${X(l.hullStart_m)} ${Z(l.diameter_m)} Z`;
  const outer = `M ${X(0)} ${Z(l.diameter_m / 2)} Q ${X(0)} ${Z(l.diameter_m)} ${X(l.hullStart_m)} ${Z(l.diameter_m)} L ${X(l.hullEnd_m)} ${Z(l.diameter_m)} Q ${X(l.length_m)} ${Z(l.diameter_m * 0.8)} ${X(l.length_m)} ${Z(l.diameter_m / 2)} Q ${X(l.length_m)} ${Z(l.diameter_m * 0.2)} ${X(l.hullEnd_m)} ${Z(0)} L ${X(l.hullStart_m)} ${Z(0)} Q ${X(0)} ${Z(0)} ${X(0)} ${Z(l.diameter_m / 2)} Z`;

  return (
    <div class="profile">
      {editable && (
        <div class="palette">
          <span>Add:</span>
          {ITEM_KINDS.map((k) => (
            <button key={k} onClick={() => addItem(k)} title={`Add ${KIND_LABEL[k]}, then drag it into place`}>
              <span class="icon-dot" style={{ background: KIND_ICON[k].colour }}>{KIND_ICON[k].letter}</span>{KIND_LABEL[k]}
            </button>
          ))}
          <span class="hint">Drag equipment, bulkheads (dashed) and decks. Click a compartment name to split it; click × on a bulkhead to remove it.</span>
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
            <text x={X(l.hullStart_m) - 4} y={Z(d.z_m) + 3} class="deck-label">{d.name}</text>
            {editable && <line x1={X(l.hullStart_m)} x2={X(l.hullEnd_m)} y1={Z(d.z_m)} y2={Z(d.z_m)} class="grab horizontal"
              onPointerDown={(e) => { e.preventDefault(); setDrag({ kind: 'deck', id: d.id }); }}><title>Drag to move this deck</title></line>}
          </g>
        ))}

        {ev && ev.variant.edges.map((e) => (
          <polyline key={e.id} points={routeElev(e.from, e.to)} class={`pipe ${crossing.has(e.id) ? 'crossing' : ''}`}>
            <title>{`${e.id}: ${e.from} – ${e.to}, ${String(e.attrs?.length_m ?? '?')} m${crossing.has(e.id) ? `, ${crossing.get(e.id)} boundary crossing(s)` : ''}`}</title>
          </polyline>
        ))}
        {ev && ev.variant.nodes.filter((n) => NODE_FILL[n.type]).map((n) => {
          const p = pos[n.id]!;
          return <rect key={n.id} x={X(p.x) - 4} y={Z(p.z) - 4} width={8} height={8} fill={NODE_FILL[n.type]} class="fitting"><title>{n.label}</title></rect>;
        })}
        {ev && ev.variant.nodes.filter((n) => !NODE_FILL[n.type]).map((n) => {
          const p = pos[n.id]!;
          const icon = KIND_ICON[n.type as ItemKind];
          return <circle key={n.id} cx={X(p.x)} cy={Z(p.z)} r={5} fill={icon?.colour ?? '#555'} class="gen-item"><title>{n.label}</title></circle>;
        })}

        {!ev && cur.items.map((it) => {
          const icon = KIND_ICON[it.kind];
          return (
            <g key={it.id} class={`item ${selected === it.id ? 'selected' : ''} ${editable ? 'draggable' : ''}`}
              onPointerDown={(e) => { if (!editable) return; e.preventDefault(); setSelected(it.id); setDrag({ kind: 'item', id: it.id }); }}>
              <circle cx={X(it.x_m)} cy={Z(it.z_m)} r={11} fill={icon.colour} />
              <text x={X(it.x_m)} y={Z(it.z_m) + 4} class="item-letter">{icon.letter}</text>
              {it.count > 1 && <text x={X(it.x_m) + 12} y={Z(it.z_m) - 8} class="item-count">×{it.count}</text>}
              {it.side !== 'C' && <text x={X(it.x_m) - 15} y={Z(it.z_m) - 8} class="item-count">{it.side}</text>}
              <title>{`${KIND_LABEL[it.kind]} ×${it.count}, ${it.side === 'P' ? 'port' : it.side === 'S' ? 'stbd' : 'centre'} (${it.x_m} m from bow, ${it.z_m} m above keel)`}</title>
            </g>
          );
        })}
        <text x={PAD} y={H - 4} class="hint-svg">Bow ← · {l.length_m} m overall · pressure hull Ø {l.diameter_m} m</text>
      </svg>

      {ev && (
        <svg width="100%" viewBox={`0 0 ${W} ${planH}`} class="plan-svg">
          <rect x={X(l.hullStart_m)} y={Y(-l.diameter_m / 2)} width={(l.hullEnd_m - l.hullStart_m) * s} height={l.diameter_m * s * 0.9} class="hull" />
          {comps.slice(0, -1).map((c) => <line key={c.id} x1={X(c.x1_m)} x2={X(c.x1_m)} y1={Y(-l.diameter_m / 2)} y2={Y(l.diameter_m / 2)} class="bulkhead" />)}
          <text x={X(l.hullStart_m) + 4} y={Y(-l.diameter_m / 2) + 12} class="zone-tag">Plan view: port (top) / stbd (bottom)</text>
          {ev.variant.edges.map((e) => {
            const a = pos[e.from]!, b = pos[e.to]!;
            return <polyline key={e.id} points={`${X(a.x)},${Y(a.y)} ${X(b.x)},${Y(a.y)} ${X(b.x)},${Y(b.y)}`} class={`pipe ${crossing.has(e.id) ? 'crossing' : ''}`} />;
          })}
          {ev.variant.nodes.map((n) => {
            const p = pos[n.id]!;
            const icon = KIND_ICON[n.type as ItemKind];
            return NODE_FILL[n.type]
              ? <rect key={n.id} x={X(p.x) - 3} y={Y(p.y) - 3} width={6} height={6} fill={NODE_FILL[n.type]}><title>{n.label}</title></rect>
              : <circle key={n.id} cx={X(p.x)} cy={Y(p.y)} r={4} fill={icon?.colour ?? '#555'}><title>{n.label}</title></circle>;
          })}
        </svg>
      )}
      {ev && (
        <p class="hint legend-line">
          <span class="sw" style={{ background: '#334155' }} /> tee <span class="sw" style={{ background: '#f59e0b' }} /> valve chest
          <span class="sw" style={{ background: '#dc2626' }} /> manifold <span class="sw" style={{ background: '#0f766e' }} /> hull valve
          <span class="sw line" /> pipe <span class="sw line crossing" /> pipe crossing a bulkhead or the hull. Elevation above, plan below; hover anything for details.
        </p>
      )}

      {editable && sel && (
        <div class="item-editor">
          <b>{KIND_LABEL[sel.kind]}</b>
          <label>Count <input type="number" min={1} value={sel.count} onChange={(e) => update({ count: Math.max(1, Number((e.currentTarget as HTMLInputElement).value) || 1) })} /></label>
          <label>Side <select value={sel.side} onChange={(e) => update({ side: (e.currentTarget as HTMLSelectElement).value as Side })}>
            <option value="P">Port</option><option value="C">Centre</option><option value="S">Stbd</option>
          </select></label>
          <span class="hint">{sel.x_m} m from bow, {sel.z_m} m above keel{SOURCE_KINDS.includes(sel.kind) ? ' · source position: the number of sources is an architecture choice' : ''}</span>
          <button onClick={() => { onChange?.({ ...l, items: l.items.filter((i) => i.id !== sel.id) }); setSelected(null); }}>Delete</button>
        </div>
      )}
    </div>
  );
}
