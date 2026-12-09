// Page 2: the system to scale, as on the dashboard: side elevation (x from the bow, z from the keel) and plan
// (port at the top), with the hull, casing, MBTs, compartments, decks, routed runs and items, and a scale bar.
import type { Concept } from '../../../model/concept';
import { termsOf } from '../../../model/concept';
import { isInside } from '../../../plugins/M10/generate';
import type { Evaluation } from '../evaluate';
import type { Conn, Line, Page, Rect, Shape, Sym, Text } from './drawing';
import { LEVEL_COLOURS, kindOf } from './schematic';

export function toScalePage(concept: Concept, ev: Evaluation, project: string): Page {
  const l = concept.layout;
  const sys = concept.system;
  const T = termsOf(sys);
  const electrical = /electr/i.test(sys.carrier);
  const W = 1100, PAD = 40;
  const s = (W - 2 * PAD) / l.length_m;
  const top = l.diameter_m + l.casing.height_m + 0.6;
  const elevTop = 50;
  const X = (x: number) => PAD + x * s;
  const Z = (z: number) => elevTop + (top - z) * s;
  const planTop = Z(0) + 60;
  const Y = (y: number) => planTop + (l.diameter_m / 2 + y) * s;
  const levels = [sys.supplyLevel, ...sys.levels.filter((x) => x < sys.supplyLevel)];
  const colour = (lv: unknown) => LEVEL_COLOURS[Math.max(0, levels.indexOf(Number(lv))) % LEVEL_COLOURS.length]!;
  const zm = concept.params.mainHeight_m;
  const v = ev.variant;
  const pos = ev.positions;
  const node = new Map(v.nodes.map((n) => [n.id, n]));
  const shapes: Shape[] = [];
  const comps = [...l.compartments].sort((a, b) => a.x0_m - b.x0_m);

  shapes.push({ t: 'text', id: 'h1', x: PAD, y: 24, text: `${sys.name}: ${ev.description} (to scale)`, size: 12, bold: true, layer: 'TITLE' } as Text);
  // Elevation: MBT outline as straight segments, casing, hull, compartments, decks.
  const outline = [[0, l.diameter_m / 2], [l.hullStart_m * 0.3, l.diameter_m * 0.95], [l.hullStart_m, l.diameter_m], [l.hullEnd_m, l.diameter_m],
    [l.hullEnd_m + (l.length_m - l.hullEnd_m) * 0.7, l.diameter_m * 0.8], [l.length_m, l.diameter_m / 2], [l.hullEnd_m + (l.length_m - l.hullEnd_m) * 0.7, l.diameter_m * 0.2],
    [l.hullEnd_m, 0], [l.hullStart_m, 0], [l.hullStart_m * 0.3, l.diameter_m * 0.05], [0, l.diameter_m / 2]].map(([x, z]) => ({ x: X(x!), y: Z(z!) }));
  shapes.push({ t: 'line', id: 'mbt', points: outline, colour: '#7dd3fc', width: 1.2, layer: 'HULL' } as Line);
  shapes.push({ t: 'rect', id: 'casing', x: X(l.casing.x0_m), y: Z(l.diameter_m + l.casing.height_m), w: (l.casing.x1_m - l.casing.x0_m) * s, h: l.casing.height_m * s, stroke: '#67e8f9', dashed: true, layer: 'HULL' } as Rect);
  shapes.push({ t: 'rect', id: 'hull', x: X(l.hullStart_m), y: Z(l.diameter_m), w: (l.hullEnd_m - l.hullStart_m) * s, h: l.diameter_m * s, stroke: '#0f172a', layer: 'HULL' } as Rect);
  comps.slice(0, -1).forEach((c) => shapes.push({ t: 'line', id: `bh-${c.id}`, points: [{ x: X(c.x1_m), y: Z(l.diameter_m) }, { x: X(c.x1_m), y: Z(0) }], colour: '#0f172a', width: 1.5, dashed: true, layer: 'BULKHEAD' } as Line));
  comps.forEach((c) => shapes.push({ t: 'text', id: `cn-${c.id}`, x: X((c.x0_m + c.x1_m) / 2), y: Z(0) + 14, text: c.id, size: 9, anchor: 'middle', bold: true, layer: 'TEXT' } as Text));
  l.decks.forEach((d) => shapes.push({ t: 'line', id: `dk-${d.id}`, points: [{ x: X(l.hullStart_m), y: Z(d.z_m) }, { x: X(l.hullEnd_m), y: Z(d.z_m) }], colour: '#94a3b8', width: 1, layer: 'BULKHEAD' } as Line));

  // Runs and items, elevation.
  const inside = (id: string) => isInside(node.get(id)!.zone ?? '');
  for (const e of v.edges) {
    const a = pos[e.from]!, b = pos[e.to]!;
    const pts = inside(e.from) && inside(e.to)
      ? [{ x: X(a.x), y: Z(a.z) }, { x: X(a.x), y: Z(zm) }, { x: X(b.x), y: Z(zm) }, { x: X(b.x), y: Z(b.z) }]
      : [{ x: X(a.x), y: Z(a.z) }, { x: X(b.x), y: Z(b.z) }];
    shapes.push({ t: 'conn', id: `ce-${e.id}`, from: `se-${e.from}`, to: `se-${e.to}`, points: pts, colour: colour(e.attrs?.level), width: 1.6, layer: 'BRANCH' } as Conn);
  }
  for (const n of v.nodes) {
    const p = pos[n.id]!;
    const kind = kindOf(n.type, n.attrs?.category);
    const lib = concept.library.find((t) => t.type === n.type);
    const big = kind === 'source' || kind === 'storage' || kind === 'consumer';
    shapes.push({ t: 'sym', id: `se-${n.id}`, node: n.id, kind, x: X(p.x), y: Z(p.z), w: big ? 12 : 7, h: big ? 12 : 7, colour: lib?.colour ?? '#334155', vital: n.attrs?.criticality === 'vital', electrical, layer: 'SYMBOL' } as Sym);
  }

  // Plan.
  shapes.push({ t: 'text', id: 'plan-t', x: X(l.hullStart_m), y: planTop - 8, text: 'Plan: port at the top, stbd at the bottom', size: 9, layer: 'TEXT' } as Text);
  shapes.push({ t: 'rect', id: 'hull-p', x: X(l.hullStart_m), y: Y(-l.diameter_m / 2), w: (l.hullEnd_m - l.hullStart_m) * s, h: l.diameter_m * s, stroke: '#0f172a', layer: 'HULL' } as Rect);
  comps.slice(0, -1).forEach((c) => shapes.push({ t: 'line', id: `bhp-${c.id}`, points: [{ x: X(c.x1_m), y: Y(-l.diameter_m / 2) }, { x: X(c.x1_m), y: Y(l.diameter_m / 2) }], colour: '#0f172a', width: 1.5, dashed: true, layer: 'BULKHEAD' } as Line));
  for (const e of v.edges) {
    const a = pos[e.from]!, b = pos[e.to]!;
    shapes.push({ t: 'conn', id: `cp-${e.id}`, from: `sp-${e.from}`, to: `sp-${e.to}`, points: [{ x: X(a.x), y: Y(a.y) }, { x: X(b.x), y: Y(a.y) }, { x: X(b.x), y: Y(b.y) }], colour: colour(e.attrs?.level), width: 1.6, layer: 'BRANCH' } as Conn);
  }
  for (const n of v.nodes) {
    const p = pos[n.id]!;
    const kind = kindOf(n.type, n.attrs?.category);
    const big = kind === 'source' || kind === 'storage' || kind === 'consumer';
    shapes.push({ t: 'sym', id: `sp-${n.id}`, node: n.id, kind, x: X(p.x), y: Y(p.y), w: big ? 9 : 6, h: big ? 9 : 6, colour: concept.library.find((t) => t.type === n.type)?.colour ?? '#334155', electrical, layer: 'SYMBOL' } as Sym);
  }

  // Scale bar (10 m) and caption.
  const sb = Y(l.diameter_m / 2) + 40;
  shapes.push({ t: 'line', id: 'sb', points: [{ x: X(0), y: sb }, { x: X(10), y: sb }], colour: '#0f172a', width: 2, layer: 'TITLE' } as Line);
  shapes.push({ t: 'text', id: 'sbt', x: X(10) + 6, y: sb + 4, text: `10 m · ${l.length_m} m overall · pressure hull Ø ${l.diameter_m} m`, size: 9, layer: 'TITLE' } as Text);
  shapes.push({ t: 'text', id: 'cap', x: X(0), y: sb + 24, text: `${project} · ${T.run.toLowerCase()}s routed by the pilot's generation rules · INVENTED data, not for design use`, size: 8, layer: 'TITLE' } as Text);
  return { name: 'To scale', width: W, height: sb + 40, shapes };
}
