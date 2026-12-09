// Neutral drawing model for the system line-up export. Each writer (SVG, draw.io, DXF) works from this, so the
// diagrams match. Coordinates in drawing units (px at 1:1), y down; DXF flips y.

export type SymbolKind = 'source' | 'storage' | 'consumer' | 'conversion' | 'chest' | 'manifold' | 'junction' | 'penetration' | 'valve';

export interface Sym {
  t: 'sym';
  id: string;
  node?: string;
  kind: SymbolKind;
  /** Centre. */
  x: number;
  y: number;
  w: number;
  h: number;
  letter?: string;
  label?: string;
  sub?: string;
  /** Where the label goes relative to the symbol. */
  labelAt?: 'below' | 'above' | 'right';
  colour?: string;
  vital?: boolean;
  electrical?: boolean;
  layer: string;
}

export interface Conn {
  t: 'conn';
  id: string;
  from: string;
  to: string;
  /** Full orthogonal route, first and last points at the symbol centres. */
  points: { x: number; y: number }[];
  colour: string;
  width: number;
  dashed?: boolean;
  label?: string;
  layer: string;
}

export interface Line { t: 'line'; id: string; points: { x: number; y: number }[]; colour: string; width: number; dashed?: boolean; layer: string }
export interface Rect { t: 'rect'; id: string; x: number; y: number; w: number; h: number; stroke: string; fill?: string; dashed?: boolean; layer: string }
export interface Text { t: 'text'; id: string; x: number; y: number; text: string; size: number; anchor?: 'start' | 'middle' | 'end'; bold?: boolean; colour?: string; layer: string }

export type Shape = Sym | Conn | Line | Rect | Text;

export interface Page { name: string; width: number; height: number; shapes: Shape[] }
export interface Drawing { title: string; pages: Page[] }

export const LAYERS = ['HULL', 'BULKHEAD', 'MAIN', 'BRANCH', 'SYMBOL', 'VALVE', 'TEXT', 'TITLE'] as const;

/** Primitive geometry of a symbol (local coordinates around its centre), shared by the SVG and DXF writers. */
export type Prim =
  | { p: 'circle'; cx: number; cy: number; r: number; fill?: string; stroke?: string; sw?: number }
  | { p: 'poly'; pts: [number, number][]; closed: boolean; fill?: string; stroke?: string; sw?: number }
  | { p: 'text'; x: number; y: number; text: string; size: number; anchor: 'start' | 'middle' | 'end'; colour?: string; bold?: boolean };

export function symbolPrims(s: Sym): Prim[] {
  const w = s.w / 2, h = s.h / 2;
  const col = s.colour ?? '#334155';
  const out: Prim[] = [];
  const rect = (fill = '#ffffff', stroke = col, sw = 1.5): Prim => ({ p: 'poly', pts: [[-w, -h], [w, -h], [w, h], [-w, h]], closed: true, fill, stroke, sw });
  switch (s.kind) {
    case 'source':
      out.push({ p: 'circle', cx: 0, cy: 0, r: w, fill: '#ffffff', stroke: col, sw: 2 }, { p: 'circle', cx: 0, cy: 0, r: w - 3, stroke: col, sw: 1 });
      break;
    case 'storage':
      if (s.electrical) {
        // Battery: two plates of different lengths, plus a frame.
        out.push(rect('#ffffff', col, 1.5), { p: 'poly', pts: [[-4, -h + 3], [-4, h - 3]], closed: false, stroke: col, sw: 2.5 }, { p: 'poly', pts: [[4, -h + 6], [4, h - 6]], closed: false, stroke: col, sw: 2.5 });
      } else {
        out.push({ p: 'poly', pts: [[-w + 5, -h], [w - 5, -h], [w, -h + 5], [w, h - 5], [w - 5, h], [-w + 5, h], [-w, h - 5], [-w, -h + 5]], closed: true, fill: '#ffffff', stroke: col, sw: 2 });
      }
      break;
    case 'consumer':
      out.push({ p: 'circle', cx: 0, cy: 0, r: w, fill: '#ffffff', stroke: col, sw: 2 });
      if (s.vital) out.push({ p: 'circle', cx: 0, cy: 0, r: w + 3, stroke: '#dc2626', sw: 1.5 });
      break;
    case 'conversion':
      if (s.electrical) {
        out.push({ p: 'circle', cx: -w * 0.35, cy: 0, r: w * 0.62, fill: '#ffffff', stroke: col, sw: 1.5 }, { p: 'circle', cx: w * 0.35, cy: 0, r: w * 0.62, stroke: col, sw: 1.5 });
      } else {
        out.push({ p: 'poly', pts: [[-w, -h], [w, 0], [-w, h]], closed: true, fill: '#ffffff', stroke: col, sw: 1.5 });
      }
      break;
    case 'chest':
      out.push(rect('#fff7ed', col, 1.5));
      for (let i = -1; i <= 1; i++) out.push({ p: 'poly', pts: [[i * w * 0.5, h], [i * w * 0.5, h + 4]], closed: false, stroke: col, sw: 1 });
      break;
    case 'manifold':
      out.push(rect(col, col, 1));
      break;
    case 'junction':
      out.push({ p: 'circle', cx: 0, cy: 0, r: w, fill: col, stroke: col, sw: 1 });
      break;
    case 'penetration':
    case 'valve':
      if (s.electrical) out.push(rect('#ffffff', col, 1.2));
      else out.push({ p: 'poly', pts: [[-w, -h], [w, h], [w, -h], [-w, h]], closed: true, fill: '#ffffff', stroke: col, sw: 1.2 });
      break;
  }
  if (s.letter) out.push({ p: 'text', x: 0, y: 4, text: s.letter, size: 11, anchor: 'middle', colour: col, bold: true });
  const at = s.labelAt ?? 'below';
  const nameLines = (s.label ?? '').split('\n').filter(Boolean);
  const lines = [...nameLines, ...(s.sub ? [s.sub] : [])];
  lines.forEach((text, i) => {
    const isSub = Boolean(s.sub) && i === lines.length - 1;
    const size = isSub ? 8 : 9;
    const colour = isSub ? '#475569' : '#0f172a';
    if (at === 'right') out.push({ p: 'text', x: w + 4, y: 3 + (i - (lines.length - 1) / 2) * 10, text, size, anchor: 'start', colour });
    else if (at === 'above') out.push({ p: 'text', x: 0, y: -h - 6 - (lines.length - 1 - i) * 10, text, size, anchor: 'middle', colour });
    else out.push({ p: 'text', x: 0, y: h + 11 + i * 10, text, size, anchor: 'middle', colour });
  });
  return out;
}

export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
