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
  /** Centre x of each placed zone's column, for drawing routes through "via" zones. */
  zoneX: Map<string, number>;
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

  // Nodes sharing a slot are set out as a small grid (not one line), so their connections do not overlap.
  const gridCols = (n: number) => (n <= 2 ? Math.max(1, n) : Math.min(n, Math.max(2, Math.ceil(Math.sqrt(n * 1.5)))));
  const gridRows = (n: number) => Math.ceil(n / gridCols(n));
  const SUB = 56;
  const rowH = rowKeys.map((r) => Math.max(ROW_H, 34 + SUB * Math.max(1, ...orders.map((o) => gridRows(slots.get(`${o}#${r}`)?.length ?? 0)))));
  const rowTop = rowKeys.map((_, ri) => PAD + 30 + rowH.slice(0, ri).reduce((s, h) => s + h, 0));

  const columns: Layout['columns'] = [];
  const zoneX = new Map<string, number>();
  let x = PAD;
  for (const o of orders) {
    const widest = Math.max(1, ...rowKeys.map((r) => gridCols(slots.get(`${o}#${r}`)?.length ?? 0)));
    const w = widest * SLOT + 30;
    const label = [...zones.values()].filter((z) => z.longitudinalOrder === o && placed.some((n) => n.zone === z.id)).map((z) => z.id).join(' / ');
    columns.push({ x0: x, x1: x + w, label });
    for (const z of zones.values()) if (z.longitudinalOrder === o) zoneX.set(z.id, x + w / 2);
    rowKeys.forEach((r, ri) => {
      const ids = slots.get(`${o}#${r}`) ?? [];
      const cols = gridCols(ids.length);
      const rowsN = gridRows(ids.length);
      ids.forEach((id, i) => {
        const gr = Math.floor(i / cols), gc = i % cols;
        const inRow = Math.min(cols, ids.length - gr * cols);
        const stagger = rowsN > 1 && gr % 2 === 1 ? SLOT / 4 : 0;
        pos.set(id, {
          x: x + (w * (gc + 1)) / (inRow + 1) + stagger,
          y: rowTop[ri]! + rowH[ri]! / 2 + (gr - (rowsN - 1) / 2) * SUB,
        });
      });
    });
    x += w;
  }
  const rows = rowKeys.map((r, ri) => {
    const [side, deck] = r.split('|') as [string, string];
    return { y: rowTop[ri]!, label: `${SIDE_NAME[side] ?? side}${deck ? ` · ${deckName.get(deck) ?? deck}` : ''}` };
  });

  // Unplaced band: each connected component laid out by breadth-first layers from its best-connected node.
  let unplacedTop: number | null = null;
  let height = PAD + 30 + rowH.reduce((s, h) => s + h, 0);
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

  return { pos, columns, zoneX, rows, unplacedTop, width: x + PAD, height: height + PAD };
}
