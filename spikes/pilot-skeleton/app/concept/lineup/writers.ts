// Writers for the line-up drawing: SVG (vector, opens in browsers, Inkscape, Illustrator, Office), draw.io
// (diagrams.net; shapes and attached connectors stay editable; Visio can import) and DXF R12 (CAD, layered).
import { LAYERS, esc, symbolPrims, type Drawing, type Page, type Prim, type Shape, type Sym } from './drawing';

// ---------- SVG
function primSvg(p: Prim, ox: number, oy: number): string {
  if (p.p === 'circle') return `<circle cx="${ox + p.cx}" cy="${oy + p.cy}" r="${p.r}" fill="${p.fill ?? 'none'}" stroke="${p.stroke ?? 'none'}" stroke-width="${p.sw ?? 1}"/>`;
  if (p.p === 'poly') {
    const pts = p.pts.map(([x, y]) => `${ox + x},${oy + y}`).join(' ');
    return p.closed ? `<polygon points="${pts}" fill="${p.fill ?? 'none'}" stroke="${p.stroke ?? 'none'}" stroke-width="${p.sw ?? 1}"/>`
      : `<polyline points="${pts}" fill="none" stroke="${p.stroke ?? '#000'}" stroke-width="${p.sw ?? 1}"/>`;
  }
  return `<text x="${ox + p.x}" y="${oy + p.y}" font-size="${p.size}" text-anchor="${p.anchor}" fill="${p.colour ?? '#0f172a'}"${p.bold ? ' font-weight="bold"' : ''}>${esc(p.text)}</text>`;
}

function shapeSvg(s: Shape): string {
  switch (s.t) {
    case 'sym': return `<g id="${esc(s.id)}" class="sym ${s.kind}">${symbolPrims(s).map((p) => primSvg(p, s.x, s.y)).join('')}</g>`;
    case 'conn': {
      const pts = s.points.map((p) => `${p.x},${p.y}`).join(' ');
      const mid = s.points[Math.floor((s.points.length - 1) / 2)]!, nxt = s.points[Math.floor((s.points.length - 1) / 2) + 1] ?? mid;
      const label = s.label ? `<text x="${(mid.x + nxt.x) / 2}" y="${(mid.y + nxt.y) / 2 - 4}" font-size="8" text-anchor="middle" fill="#475569">${esc(s.label)}</text>` : '';
      return `<polyline id="${esc(s.id)}" points="${pts}" fill="none" stroke="${s.colour}" stroke-width="${s.width}"${s.dashed ? ' stroke-dasharray="6 4"' : ''}/>${label}`;
    }
    case 'line': return `<polyline id="${esc(s.id)}" points="${s.points.map((p) => `${p.x},${p.y}`).join(' ')}" fill="none" stroke="${s.colour}" stroke-width="${s.width}"${s.dashed ? ' stroke-dasharray="6 4"' : ''}/>`;
    case 'rect': return `<rect id="${esc(s.id)}" x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" fill="${s.fill ?? 'none'}" stroke="${s.stroke}"${s.dashed ? ' stroke-dasharray="5 3"' : ''}/>`;
    case 'text': return `<text id="${esc(s.id)}" x="${s.x}" y="${s.y}" font-size="${s.size}" text-anchor="${s.anchor ?? 'start'}" fill="${s.colour ?? '#0f172a'}"${s.bold ? ' font-weight="bold"' : ''}>${esc(s.text)}</text>`;
  }
}

export function toSVG(d: Drawing): string {
  const gap = 40;
  const width = Math.max(...d.pages.map((p) => p.width));
  const height = d.pages.reduce((s, p) => s + p.height + gap, 0);
  let y = 0;
  const pages = d.pages.map((p, i) => {
    const layers = LAYERS.map((L) => {
      const inner = p.shapes.filter((s) => s.layer === L).map(shapeSvg).join('\n');
      return inner ? `<g id="p${i + 1}-${L}" inkscape:groupmode="layer" inkscape:label="${L}">\n${inner}\n</g>` : '';
    }).join('\n');
    const out = `<g id="page-${i + 1}" transform="translate(0,${y})"><rect width="${p.width}" height="${p.height}" fill="#ffffff"/>\n${layers}\n</g>`;
    y += p.height + gap;
    return out;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="Segoe UI, Arial, sans-serif">
<title>${esc(d.title)}</title>
${pages.join('\n')}
</svg>
`;
}

// ---------- draw.io
const DRAWIO_STYLE: Record<Sym['kind'], (s: Sym) => string> = {
  source: (s) => `ellipse;shape=doubleEllipse;fillColor=#ffffff;strokeColor=${s.colour};strokeWidth=2;`,
  storage: (s) => (s.electrical ? `shape=mxgraph.electrical.miscellaneous.batteryStack;fillColor=#ffffff;strokeColor=${s.colour};` : `rounded=1;arcSize=30;fillColor=#ffffff;strokeColor=${s.colour};strokeWidth=2;`),
  consumer: (s) => `ellipse;fillColor=#ffffff;strokeColor=${s.vital ? '#dc2626' : s.colour};strokeWidth=${s.vital ? 3 : 2};`,
  conversion: (s) => (s.electrical ? `ellipse;shape=doubleEllipse;fillColor=#ffffff;strokeColor=${s.colour};` : `triangle;direction=east;fillColor=#ffffff;strokeColor=${s.colour};`),
  chest: (s) => `rounded=0;fillColor=#fff7ed;strokeColor=${s.colour};`,
  manifold: (s) => `rounded=0;fillColor=${s.colour};strokeColor=${s.colour};`,
  junction: (s) => `ellipse;fillColor=${s.colour};strokeColor=${s.colour};`,
  penetration: (s) => (s.electrical ? `rounded=0;fillColor=#ffffff;strokeColor=${s.colour};` : `shape=mxgraph.pid.valves.gate;fillColor=#ffffff;strokeColor=${s.colour};`),
  valve: (s) => (s.electrical ? `rounded=0;fillColor=#ffffff;strokeColor=${s.colour};` : `shape=mxgraph.pid.valves.gate;fillColor=#ffffff;strokeColor=${s.colour};`),
};
const labelPos = (s: Sym) => (s.labelAt === 'right' ? 'labelPosition=right;verticalLabelPosition=middle;align=left;verticalAlign=middle;'
  : s.labelAt === 'above' ? 'labelPosition=center;verticalLabelPosition=top;align=center;verticalAlign=bottom;'
  : 'labelPosition=center;verticalLabelPosition=bottom;align=center;verticalAlign=top;');

function pageDrawio(p: Page, i: number): string {
  const cells: string[] = ['<mxCell id="0"/>'];
  for (const L of LAYERS) cells.push(`<mxCell id="L${i}-${L}" value="${L}" parent="0"/>`);
  const layer = (L: string) => `L${i}-${L}`;
  const id = (x: string) => `p${i}-${esc(x)}`;
  for (const s of p.shapes) {
    if (s.t === 'sym') {
      const value = [s.letter && !s.label ? s.letter : '', (s.label ?? '').replace(/\n/g, ' '), s.sub ?? ''].filter(Boolean).join('\n');
      cells.push(`<mxCell id="${id(s.id)}" value="${esc(value).replace(/\n/g, '&#xa;')}" style="${DRAWIO_STYLE[s.kind](s)}${labelPos(s)}fontSize=9;whiteSpace=wrap;html=0;" vertex="1" parent="${layer(s.layer)}"><mxGeometry x="${s.x - s.w / 2}" y="${s.y - s.h / 2}" width="${s.w}" height="${s.h}" as="geometry"/></mxCell>`);
    } else if (s.t === 'conn') {
      const way = s.points.slice(1, -1).map((pt) => `<mxPoint x="${pt.x}" y="${pt.y}"/>`).join('');
      cells.push(`<mxCell id="${id(s.id)}" value="${esc(s.label ?? '')}" style="edgeStyle=orthogonalEdgeStyle;rounded=0;endArrow=none;html=0;fontSize=8;strokeColor=${s.colour};strokeWidth=${s.width};${s.dashed ? 'dashed=1;' : ''}" edge="1" parent="${layer(s.layer)}" source="${id(s.from)}" target="${id(s.to)}"><mxGeometry relative="1" as="geometry">${way ? `<Array as="points">${way}</Array>` : ''}</mxGeometry></mxCell>`);
    } else if (s.t === 'line') {
      const a = s.points[0]!, b = s.points.at(-1)!;
      const way = s.points.slice(1, -1).map((pt) => `<mxPoint x="${pt.x}" y="${pt.y}"/>`).join('');
      cells.push(`<mxCell id="${id(s.id)}" value="" style="endArrow=none;html=0;rounded=0;strokeColor=${s.colour};strokeWidth=${s.width};${s.dashed ? 'dashed=1;' : ''}" edge="1" parent="${layer(s.layer)}"><mxGeometry relative="1" as="geometry"><mxPoint x="${a.x}" y="${a.y}" as="sourcePoint"/><mxPoint x="${b.x}" y="${b.y}" as="targetPoint"/>${way ? `<Array as="points">${way}</Array>` : ''}</mxGeometry></mxCell>`);
    } else if (s.t === 'rect') {
      cells.push(`<mxCell id="${id(s.id)}" value="" style="rounded=0;fillColor=${s.fill ?? 'none'};strokeColor=${s.stroke};${s.dashed ? 'dashed=1;' : ''}" vertex="1" parent="${layer(s.layer)}"><mxGeometry x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" as="geometry"/></mxCell>`);
    } else {
      const w = Math.max(20, s.text.length * s.size * 0.6);
      const x = s.anchor === 'middle' ? s.x - w / 2 : s.anchor === 'end' ? s.x - w : s.x;
      cells.push(`<mxCell id="${id(s.id)}" value="${esc(s.text)}" style="text;html=0;fontSize=${s.size};align=${s.anchor === 'middle' ? 'center' : s.anchor === 'end' ? 'right' : 'left'};verticalAlign=middle;${s.bold ? 'fontStyle=1;' : ''}" vertex="1" parent="${layer(s.layer)}"><mxGeometry x="${x}" y="${s.y - s.size}" width="${w}" height="${s.size * 1.6}" as="geometry"/></mxCell>`);
    }
  }
  return `<diagram id="page-${i + 1}" name="${esc(p.name)}"><mxGraphModel dx="1200" dy="800" grid="1" gridSize="10" guides="1" page="1" pageWidth="${Math.ceil(p.width)}" pageHeight="${Math.ceil(p.height)}" math="0" shadow="0"><root>${cells.join('')}</root></mxGraphModel></diagram>`;
}

export function toDrawio(d: Drawing): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<mxfile host="Systems Workbench pilot" type="device">${d.pages.map(pageDrawio).join('')}</mxfile>
`;
}

// ---------- DXF (R12 ASCII)
const LAYER_COLOUR: Record<string, number> = { HULL: 7, BULKHEAD: 8, MAIN: 5, BRANCH: 4, SYMBOL: 3, VALVE: 1, TEXT: 7, TITLE: 7 };

export function toDXF(d: Drawing): string {
  const out: string[] = [];
  const g = (code: number, value: string | number) => { out.push(String(code), typeof value === 'number' ? value.toFixed(3) : value); };
  g(0, 'SECTION'); g(2, 'HEADER'); g(9, '$ACADVER'); g(1, 'AC1009'); g(0, 'ENDSEC');
  g(0, 'SECTION'); g(2, 'TABLES');
  g(0, 'TABLE'); g(2, 'LTYPE'); g(70, '2');
  g(0, 'LTYPE'); g(2, 'CONTINUOUS'); g(70, '0'); g(3, 'Solid line'); g(72, '65'); g(73, '0'); g(40, 0);
  g(0, 'LTYPE'); g(2, 'DASHED'); g(70, '0'); g(3, 'Dashed __ __ __'); g(72, '65'); g(73, '2'); g(40, 9); g(49, 6); g(49, -3);
  g(0, 'ENDTAB');
  g(0, 'TABLE'); g(2, 'LAYER'); g(70, String(LAYERS.length));
  for (const L of LAYERS) { g(0, 'LAYER'); g(2, L); g(70, '0'); g(62, String(LAYER_COLOUR[L] ?? 7)); g(6, L === 'BULKHEAD' ? 'DASHED' : 'CONTINUOUS'); }
  g(0, 'ENDTAB'); g(0, 'ENDSEC');
  g(0, 'SECTION'); g(2, 'ENTITIES');
  let offset = 0;
  for (const p of d.pages) {
    const Y = (y: number) => -(y + offset);
    const line = (L: string, x1: number, y1: number, x2: number, y2: number) => { g(0, 'LINE'); g(8, L); g(10, x1); g(20, Y(y1)); g(30, 0); g(11, x2); g(21, Y(y2)); g(31, 0); };
    const poly = (L: string, pts: { x: number; y: number }[], closed = false) => {
      for (let i = 0; i + 1 < pts.length; i++) line(L, pts[i]!.x, pts[i]!.y, pts[i + 1]!.x, pts[i + 1]!.y);
      if (closed && pts.length > 2) line(L, pts.at(-1)!.x, pts.at(-1)!.y, pts[0]!.x, pts[0]!.y);
    };
    const text = (L: string, x: number, y: number, size: number, t: string, anchor: 'start' | 'middle' | 'end' = 'start') => {
      const w = t.length * size * 0.55;
      const x0 = anchor === 'middle' ? x - w / 2 : anchor === 'end' ? x - w : x;
      g(0, 'TEXT'); g(8, L); g(10, x0); g(20, Y(y)); g(30, 0); g(40, size * 0.8); g(1, t.replace(/[\r\n]/g, ' '));
    };
    for (const s of p.shapes) {
      if (s.t === 'sym') {
        for (const pr of symbolPrims(s)) {
          if (pr.p === 'circle') { g(0, 'CIRCLE'); g(8, s.layer); g(10, s.x + pr.cx); g(20, Y(s.y + pr.cy)); g(30, 0); g(40, pr.r); }
          else if (pr.p === 'poly') poly(s.layer, pr.pts.map(([x, y]) => ({ x: s.x + x, y: s.y + y })), pr.closed);
          else text(pr.text.length > 2 ? 'TEXT' : s.layer, s.x + pr.x, s.y + pr.y, pr.size, pr.text, pr.anchor);
        }
      } else if (s.t === 'conn' || s.t === 'line') {
        poly(s.layer, s.points);
        if (s.t === 'conn' && s.label) { const m = s.points[Math.floor((s.points.length - 1) / 2)]!; text('TEXT', m.x + 4, m.y - 4, 8, s.label); }
      } else if (s.t === 'rect') {
        poly(s.layer, [{ x: s.x, y: s.y }, { x: s.x + s.w, y: s.y }, { x: s.x + s.w, y: s.y + s.h }, { x: s.x, y: s.y + s.h }], true);
      } else {
        text(s.layer, s.x, s.y, s.size, s.text, s.anchor ?? 'start');
      }
    }
    offset += p.height + 80;
  }
  g(0, 'ENDSEC'); g(0, 'EOF');
  return out.join('\n') + '\n';
}
