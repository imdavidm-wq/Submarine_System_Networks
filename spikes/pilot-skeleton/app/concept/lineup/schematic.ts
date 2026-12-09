// Page 1: schematic system line-up (not to scale). Compartments are columns forward → aft; the main(s) run as
// straight horizontal lines (port above stbd); each main tee's branch tree (conversion → chest/board → consumers)
// hangs below the main (or above the port main). Isolation points (G8) are drawn on the connectors.
import type { Concept } from '../../../model/concept';
import { termsOf } from '../../../model/concept';
import type { Evaluation } from '../evaluate';
import type { Conn, Line, Page, Rect, Shape, Sym, SymbolKind, Text } from './drawing';

export const LEVEL_COLOURS = ['#1d4ed8', '#0891b2', '#16a34a', '#ca8a04', '#c2410c', '#be185d'];
const SLOT = 100;
const LEVEL = 80;
const LEG_GAP = 70;
const COL_PAD = 24;
const LEFT = 90;

export interface LineupMeta { project: string; score?: number; star?: boolean; date: string }

export function kindOf(type: string, category: unknown): SymbolKind {
  if (type === 'tee') return 'junction';
  if (type === 'manifold') return 'manifold';
  if (type === 'conversion') return 'conversion';
  if (type === 'valve-chest') return 'chest';
  if (type === 'hull-valve') return 'penetration';
  if (category === 'source') return 'source';
  if (category === 'storage') return 'storage';
  return 'consumer';
}

export const SIZES: Record<SymbolKind, [number, number]> = {
  source: [30, 30], storage: [36, 22], consumer: [24, 24], conversion: [26, 22], chest: [30, 18],
  manifold: [80, 9], junction: [7, 7], penetration: [14, 12], valve: [10, 8],
};

/** Point at distance d along a polyline (from its start). */
export function along(pts: { x: number; y: number }[], d: number): { x: number; y: number } {
  let left = d;
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i]!, b = pts[i + 1]!;
    const seg = Math.hypot(b.x - a.x, b.y - a.y);
    if (left <= seg && seg > 0) return { x: a.x + ((b.x - a.x) * left) / seg, y: a.y + ((b.y - a.y) * left) / seg };
    left -= seg;
  }
  return pts.at(-1)!;
}
const lengthOf = (pts: { x: number; y: number }[]) => pts.slice(1).reduce((s, p, i) => s + Math.hypot(p.x - pts[i]!.x, p.y - pts[i]!.y), 0);

/** Wrap to at most two lines of about n characters (the second shortened with an ellipsis). */
export function wrap(s: string, n: number): string {
  if (s.length <= n) return s;
  const words = s.split(' ');
  let a = '';
  while (words.length && `${a} ${words[0]}`.trim().length <= n) a = `${a} ${words.shift()}`.trim();
  if (!a) a = words.shift() ?? '';
  let b = words.join(' ');
  if (b.length > n) b = `${b.slice(0, n - 1)}…`;
  return b ? `${a}\n${b}` : a;
}

export function schematicPage(concept: Concept, ev: Evaluation, meta: LineupMeta): Page {
  const v = ev.variant;
  const T = termsOf(concept.system);
  const sys = concept.system;
  const electrical = /electr/i.test(sys.carrier);
  const levels = [sys.supplyLevel, ...sys.levels.filter((l) => l < sys.supplyLevel)];
  const levelColour = (lv: unknown) => LEVEL_COLOURS[Math.max(0, levels.indexOf(Number(lv))) % LEVEL_COLOURS.length]!;
  const node = new Map(v.nodes.map((n) => [n.id, n]));
  const physX = (id: string) => ev.positions[id]?.x ?? 0;
  const isMain = (id: string) => ['tee', 'manifold'].includes(node.get(id)!.type);
  const adj = new Map<string, string[]>(v.nodes.map((n) => [n.id, []]));
  for (const e of v.edges) { adj.get(e.from)!.push(e.to); adj.get(e.to)!.push(e.from); }

  // Branch trees: each non-main item hangs from the first main node that reaches it.
  const mains = v.nodes.filter((n) => isMain(n.id)).sort((a, b) => physX(a.id) - physX(b.id));
  const parent = new Map<string, string>();
  const children = new Map<string, string[]>(v.nodes.map((n) => [n.id, []]));
  for (const m of mains) {
    const queue = [m.id];
    while (queue.length) {
      const u = queue.shift()!;
      for (const w of [...adj.get(u)!].sort((a, b) => physX(a) - physX(b))) {
        if (isMain(w) || parent.has(w) || w === m.id) continue;
        parent.set(w, u);
        children.get(u)!.push(w);
        queue.push(w);
      }
    }
  }
  const leaves = (id: string): number => { const c = children.get(id)!; return c.length ? c.reduce((s, x) => s + leaves(x), 0) : 1; };
  const depth = (id: string): number => { const c = children.get(id)!; return c.length ? 1 + Math.max(...c.map(depth)) : 0; };
  const legOf = (id: string): 'P' | 'S' | 'C' => (node.get(id)!.side === 'P' ? 'P' : node.get(id)!.side === 'S' ? 'S' : 'C');
  const pDepth = Math.max(0, ...mains.filter((m) => legOf(m.id) === 'P').map((m) => depth(m.id)));
  const top = 70;
  const yP = top + pDepth * LEVEL + 40;
  const hasP = mains.some((m) => legOf(m.id) === 'P');
  const legY = (leg: 'P' | 'S' | 'C') => (leg === 'P' ? yP : leg === 'S' ? yP + (hasP ? LEG_GAP : 0) : yP);
  const dir = (leg: 'P' | 'S' | 'C') => (leg === 'P' ? -1 : 1);

  // Columns: one per compartment, sized to the branch trees on each main leg within it.
  const comps = [...concept.layout.compartments].sort((a, b) => a.x0_m - b.x0_m);
  const span = (id: string) => Math.max(1, children.get(id)!.length ? leaves(id) : 0) * SLOT;
  const colOf = (id: string) => node.get(id)!.zone ?? comps[0]!.id;
  const shapes: Shape[] = [];
  const at = new Map<string, { x: number; y: number }>();
  let x = LEFT;
  const columns: { id: string; name: string; x0: number; x1: number }[] = [];
  for (const c of comps) {
    const here = mains.filter((m) => colOf(m.id) === c.id);
    const legs = (['P', 'S', 'C'] as const).map((leg) => here.filter((m) => legOf(m.id) === leg));
    const width = Math.max(SLOT * 1.5, ...legs.map((list) => list.reduce((s, m) => s + span(m.id), 0))) + COL_PAD * 2;
    for (const list of legs) {
      let cursor = x + COL_PAD;
      for (const m of list) {
        const w = span(m.id);
        at.set(m.id, { x: cursor + w / 2, y: legY(legOf(m.id)) });
        // Lay out the branch tree inside [cursor, cursor + w].
        const place = (id: string, x0: number, d: number) => {
          let cx = x0;
          for (const ch of children.get(id)!) {
            const cw = leaves(ch) * SLOT;
            at.set(ch, { x: cx + cw / 2, y: legY(legOf(m.id)) + dir(legOf(m.id)) * (d + 1) * LEVEL });
            place(ch, cx, d + 1);
            cx += cw;
          }
        };
        place(m.id, cursor, 0);
        cursor += w;
      }
    }
    columns.push({ id: c.id, name: c.name, x0: x, x1: x + width });
    x += width;
  }
  // Anything not placed (no main, e.g. a design with no tees): put it in a row at the bottom.
  let spare = LEFT;
  const maxY0 = Math.max(yP, ...[...at.values()].map((p) => p.y));
  for (const n of v.nodes) if (!at.has(n.id)) { at.set(n.id, { x: spare + SLOT / 2, y: maxY0 + LEVEL }); spare += SLOT; }

  const right = Math.max(x, spare) + 40;
  const bottom = Math.max(...[...at.values()].map((p) => p.y)) + 50;

  // Compartment bands, bulkheads and the pressure hull.
  shapes.push({ t: 'rect', id: 'band', x: LEFT, y: top - 50, w: x - LEFT, h: 22, stroke: '#94a3b8', fill: '#f1f5f9', layer: 'BULKHEAD' } as Rect);
  for (const c of columns) {
    shapes.push({ t: 'text', id: `cn-${c.id}`, x: (c.x0 + c.x1) / 2, y: top - 35, text: `${c.id} ${c.name}`, size: 10, anchor: 'middle', bold: true, layer: 'TEXT' } as Text);
  }
  columns.slice(0, -1).forEach((c) => shapes.push({ t: 'line', id: `bh-${c.id}`, points: [{ x: c.x1, y: top - 28 }, { x: c.x1, y: bottom }], colour: '#475569', width: 1.2, dashed: true, layer: 'BULKHEAD' } as Line));
  for (const [id, hx, label] of [['ph-f', LEFT, 'PRESSURE HULL (fwd)'], ['ph-a', x, 'PRESSURE HULL (aft)']] as const) {
    shapes.push({ t: 'line', id, points: [{ x: hx, y: top - 50 }, { x: hx, y: bottom }], colour: '#0f172a', width: 3, layer: 'HULL' } as Line);
    shapes.push({ t: 'text', id: `${id}-t`, x: hx + (id === 'ph-f' ? -6 : 6), y: bottom - 6, text: label, size: 8, anchor: id === 'ph-f' ? 'end' : 'start', layer: 'TEXT' } as Text);
  }
  if (hasP) {
    shapes.push({ t: 'text', id: 'leg-p', x: LEFT - 8, y: yP + 3, text: `PORT ${T.main.toUpperCase()}`, size: 8, anchor: 'end', layer: 'TEXT' } as Text);
    if (mains.some((m) => legOf(m.id) === 'S')) shapes.push({ t: 'text', id: 'leg-s', x: LEFT - 8, y: legY('S') + 3, text: `STBD ${T.main.toUpperCase()}`, size: 8, anchor: 'end', layer: 'TEXT' } as Text);
  } else {
    shapes.push({ t: 'text', id: 'leg-c', x: LEFT - 8, y: yP + 3, text: T.main.toUpperCase(), size: 8, anchor: 'end', layer: 'TEXT' } as Text);
  }

  // Connectors.
  const zoneName: Record<string, string> = { 'MBT-F': 'fwd MBT', 'MBT-A': 'aft MBT', CAS: 'casing' };
  const conns: Conn[] = [];
  for (const e of v.edges) {
    const a = at.get(e.from)!, b = at.get(e.to)!;
    const main = isMain(e.from) && isMain(e.to);
    let pts: { x: number; y: number }[];
    if (Math.abs(a.y - b.y) < 0.5) pts = [a, b];
    else if (Math.abs(a.x - b.x) < 0.5) pts = [a, b];
    else {
      const p = parent.get(e.to) === e.from ? a : parent.get(e.from) === e.to ? b : a;
      const c = p === a ? b : a;
      const ym = main ? (a.y + b.y) / 2 : p.y + (c.y - p.y) / 2;
      pts = [a, { x: a.x, y: ym }, { x: b.x, y: ym }, b];
    }
    const lv = e.attrs?.level;
    conns.push({
      t: 'conn', id: `c-${e.id}`, from: `s-${e.from}`, to: `s-${e.to}`, points: pts, colour: levelColour(lv), width: main ? 3 : 1.6,
      ...(main ? { label: `${String(lv)} ${sys.unit} · ${String(e.attrs?.sizeBand ?? '')}` } : {}), layer: main ? 'MAIN' : 'BRANCH',
    });
    // Isolation points (G8) on the connector.
    const val = (e.attrs?.valves ?? {}) as { fromEnd?: boolean; toEnd?: boolean; bulkheads?: number };
    const L = lengthOf(pts);
    const mark = (p: { x: number; y: number }, k: string) => shapes.push({ t: 'sym', id: `v-${e.id}-${k}`, kind: 'valve', x: p.x, y: p.y, w: SIZES.valve[0], h: SIZES.valve[1], colour: '#334155', electrical, layer: 'VALVE' } as Sym);
    const gap = Math.min(16, L / 3);
    if (val.fromEnd && L > 20) mark(along(pts, gap + (isMain(e.from) ? 0 : 6)), 'f');
    if (val.toEnd && L > 20) mark(along(pts, L - gap - (isMain(e.to) ? 0 : 6)), 't');
    for (let i = 1; i <= (val.bulkheads ?? 0); i++) {
      // On a main, put each stop valve on the bulkhead line it crosses; otherwise spread along the route.
      const bx = main ? columns.find((c, ci) => ci < columns.length - 1 && Math.min(a.x, b.x) < c.x1 && c.x1 < Math.max(a.x, b.x) && i === 1)?.x1 : undefined;
      mark(bx !== undefined ? { x: bx, y: a.y } : along(pts, (L * i) / ((val.bulkheads ?? 0) + 1)), `b${i}`);
    }
  }
  shapes.unshift(...conns);

  // Symbols.
  for (const n of v.nodes) {
    const p = at.get(n.id)!;
    const kind = kindOf(n.type, n.attrs?.category);
    const lib = concept.library.find((t) => t.type === n.type);
    const [w, h] = SIZES[kind];
    const lv = n.attrs?.level;
    const leg = legOf([...mains].find((m) => { let u: string | undefined = n.id; while (u && !isMain(u)) u = parent.get(u); return u === m.id; })?.id ?? n.id);
    // Consumers omit the zone (the column header and hull symbol show it) so the sub-label fits one slot.
    const sub = kind === 'consumer' ? `${String(lv)} ${sys.unit}${lib?.demand ? ` · ${lib.demand} ${sys.demandUnit}` : ''}`
      : kind === 'conversion' ? `${sys.supplyLevel}→${String(lv)} ${sys.unit}`
      : kind === 'source' || kind === 'storage' ? `${String(lv)} ${sys.unit}${zoneName[n.zone ?? ''] ? ` · in ${zoneName[n.zone ?? '']}` : ''}`
      : kind === 'penetration' ? 'hull' : undefined;
    // Short labels: generated converters and penetrations are named by their levels; others wrap to two lines.
    const raw = kind === 'junction' || kind === 'conversion' || kind === 'penetration' ? undefined : kind === 'manifold' ? T.manifold : n.label.replace(/\s*\(.*\)$/, '');
    const label = raw ? wrap(raw, 18) : undefined;
    const isLeaf = !children.get(n.id)!.length;
    shapes.push({
      t: 'sym', id: `s-${n.id}`, node: n.id, kind, x: p.x, y: p.y, w: kind === 'manifold' ? Math.max(80, (children.get(n.id)!.length - 1) * SLOT + 20) : w, h,
      ...(lib?.letter && (kind === 'consumer' || kind === 'source' || kind === 'storage') && !(kind === 'storage' && electrical) ? { letter: lib.letter } : {}),
      ...(label ? { label } : {}), ...(sub ? { sub } : {}),
      labelAt: kind === 'manifold' ? 'above' : isLeaf ? (leg === 'P' ? 'above' : 'below') : 'right',
      colour: lib?.colour ?? '#334155', vital: n.attrs?.criticality === 'vital', electrical, layer: kind === 'junction' || kind === 'manifold' ? 'MAIN' : 'SYMBOL',
    } as Sym);
  }

  // Legend and title block.
  const ly = bottom + 30;
  const legend: [SymbolKind, string][] = [['source', 'Source'], ['storage', 'Storage'], ['consumer', 'Consumer (red ring = vital)'], ['conversion', T.conversion],
    ['chest', T.chest], ['manifold', T.manifold], ['penetration', T.penetration], ['valve', `${T.isolator} (isolation point)`]];
  legend.forEach(([k, text], i) => {
    const lx = LEFT + (i % 4) * 190, lyy = ly + Math.floor(i / 4) * 34;
    const [w, h] = SIZES[k];
    shapes.push({ t: 'sym', id: `lg-${k}`, kind: k, x: lx + 15, y: lyy, w: k === 'manifold' ? 30 : w, h, colour: '#334155', electrical, layer: 'TITLE' } as Sym);
    shapes.push({ t: 'text', id: `lgt-${k}`, x: lx + 38, y: lyy + 4, text, size: 9, layer: 'TITLE' } as Text);
  });
  levels.forEach((lv, i) => {
    const lx = LEFT + i * 110, lyy = ly + 78;
    shapes.push({ t: 'line', id: `lgl-${lv}`, points: [{ x: lx, y: lyy }, { x: lx + 30, y: lyy }], colour: levelColour(lv), width: 3, layer: 'TITLE' } as Line);
    shapes.push({ t: 'text', id: `lglt-${lv}`, x: lx + 36, y: lyy + 4, text: `${lv} ${sys.unit}`, size: 9, layer: 'TITLE' } as Text);
  });
  const tbW = 420, tbH = 128;
  const tbx = Math.max(right - tbW - 10, LEFT + 790), tby = ly - 14;
  shapes.push({ t: 'rect', id: 'tb', x: tbx, y: tby, w: tbW, h: tbH, stroke: '#0f172a', fill: '#ffffff', layer: 'TITLE' } as Rect);
  const o = ev.outputs;
  const tb = [
    [`${sys.name}: system line-up (schematic, not to scale)`, 11, true],
    [meta.project, 9, false],
    [ev.description, 9, false],
    [`${meta.score !== undefined ? `Score ${meta.score}${meta.star ? ' ★' : ''} · ` : ''}${T.isolators} ${o.valves} · hull pen. ${o.hullPen} · bulkhead pen. ${o.bulkheadPen} · ${T.run.toLowerCase()} ${o.pipe_m} m`, 9, false],
    [`Worst leak/fault: ${o.leakWorst} lost beyond · compartment loss: ${o.compartmentWorst} · vital with 2 routes: ${o.redundancyVital}%`, 9, false],
    [`Systems Workbench pilot · ${meta.date} · INVENTED data, not for design use`, 8, false],
  ] as const;
  tb.forEach(([text, size, bold], i) => shapes.push({ t: 'text', id: `tb-${i}`, x: tbx + 10, y: tby + 20 + i * 18, text, size, bold, layer: 'TITLE' } as Text));

  return { name: 'Schematic line-up', width: Math.max(right, tbx + tbW + 20), height: tby + tbH + 30, shapes };
}
