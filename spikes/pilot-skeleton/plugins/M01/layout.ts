// Plain physical-order layout (docs/modules/M01.md conclusion 3, after [Mukti2022] §7.4): x by zone
// longitudinal order (forward on the left), y by side band (P, C, S) then deck; unplaced nodes in a separate
// band, laid out by breadth-first layers. No force-directed layout.
import type { DesignInput } from '../../core/plugin';

export const SLOT = 70;      // horizontal spacing between nodes in one slot
export const ROW_H = 90;     // height of one side/deck row
export const PAD = 40;

export interface Layout {
  pos: Map<string, { x: number; y: number }>;
  columns: { x0: number; x1: number; label: string }[];
  rows: { y: number; label: string }[];
  unplacedTop: number | null;
  width: number;
  height: number;
}

const SIDE_ORDER = ['P', 'C', 'S'] as const;
const SIDE_NAME: Record<string, string> = { P: 'Port', C: 'Centre', S: 'Stbd' };

export function layout(input: DesignInput): Layout {
  const zones = new Map((input.vessel?.zones ?? []).map((z) => [z.id, z]));
  const deckOrder = new Map((input.vessel?.decks ?? []).map((d) => [d.id, d.order]));
  const deckName = new Map((input.vessel?.decks ?? []).map((d) => [d.id, d.name]));
  const nodes = input.nodes ?? [];
  const edges = input.edges ?? [];
  const pos = new Map<string, { x: number; y: number }>();

  const placed = nodes.filter((n) => n.zone !== undefined && zones.has(n.zone));
  const unplaced = nodes.filter((n) => !placed.includes(n));

  // Columns: one per distinct longitudinal order.
  const orders = [...new Set(placed.map((n) => zones.get(n.zone!)!.longitudinalOrder))].sort((a, b) => a - b);
  // Rows: side band, then deck by order; nodes with no deck last in their band.
  const rowKey = (n: (typeof nodes)[number]) => {
    const z = zones.get(n.zone!)!;
    return `${n.side ?? z.side}|${n.deck ?? z.deck ?? ''}`;
  };
  const rowKeys = [...new Set(placed.map(rowKey))].sort((a, b) => {
    const [sa, da] = a.split('|') as [string, string];
    const [sb, db] = b.split('|') as [string, string];
    const s = SIDE_ORDER.indexOf(sa as 'P') - SIDE_ORDER.indexOf(sb as 'P');
    if (s) return s;
    return (deckOrder.get(da) ?? 1e9) - (deckOrder.get(db) ?? 1e9);
  });

  const slots = new Map<string, string[]>();
  for (const n of [...placed].sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true }))) {
    const key = `${zones.get(n.zone!)!.longitudinalOrder}#${rowKey(n)}`;
    slots.set(key, [...(slots.get(key) ?? []), n.id]);
  }

  const columns: Layout['columns'] = [];
  let x = PAD;
  for (const o of orders) {
    const widest = Math.max(1, ...rowKeys.map((r) => slots.get(`${o}#${r}`)?.length ?? 0));
    const w = widest * SLOT + 20;
    const label = [...zones.values()].filter((z) => z.longitudinalOrder === o && placed.some((n) => n.zone === z.id)).map((z) => z.id).join(' / ');
    columns.push({ x0: x, x1: x + w, label });
    rowKeys.forEach((r, ri) => {
      const ids = slots.get(`${o}#${r}`) ?? [];
      ids.forEach((id, i) => pos.set(id, { x: x + (w * (i + 1)) / (ids.length + 1), y: PAD + 30 + ri * ROW_H + ROW_H / 2 }));
    });
    x += w;
  }
  const rows = rowKeys.map((r, ri) => {
    const [side, deck] = r.split('|') as [string, string];
    return { y: PAD + 30 + ri * ROW_H, label: `${SIDE_NAME[side] ?? side}${deck ? ` · ${deckName.get(deck) ?? deck}` : ''}` };
  });

  // Unplaced band: each connected component laid out by breadth-first layers from its best-connected node.
  let unplacedTop: number | null = null;
  let height = PAD + 30 + rowKeys.length * ROW_H;
  if (unplaced.length) {
    unplacedTop = height + (rowKeys.length ? 30 : 0);
    const ids = new Set(unplaced.map((n) => n.id));
    const adj = new Map<string, string[]>([...ids].map((id) => [id, []]));
    for (const e of edges) {
      if (ids.has(e.from) && ids.has(e.to)) { adj.get(e.from)!.push(e.to); adj.get(e.to)!.push(e.from); }
    }
    const seen = new Set<string>();
    let cx = PAD;
    let maxLayer = 0;
    const byDegree = [...ids].sort((a, b) => adj.get(b)!.length - adj.get(a)!.length || a.localeCompare(b, 'en', { numeric: true }));
    for (const root of byDegree) {
      if (seen.has(root)) continue;
      const layers: string[][] = [];
      let frontier = [root];
      seen.add(root);
      while (frontier.length) {
        layers.push(frontier);
        const next: string[] = [];
        for (const id of frontier) {
          for (const m of adj.get(id)!.sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))) {
            if (!seen.has(m)) { seen.add(m); next.push(m); }
          }
        }
        frontier = next;
      }
      layers.forEach((layer, li) => layer.forEach((id, i) => pos.set(id, { x: cx + li * SLOT * 1.3, y: unplacedTop! + 40 + i * SLOT })));
      maxLayer = Math.max(maxLayer, ...layers.map((l) => l.length));
      cx += layers.length * SLOT * 1.3 + SLOT;
    }
    x = Math.max(x, cx);
    height = unplacedTop + 40 + maxLayer * SLOT;
  }

  return { pos, columns, rows, unplacedTop, width: x + PAD, height: height + PAD };
}
