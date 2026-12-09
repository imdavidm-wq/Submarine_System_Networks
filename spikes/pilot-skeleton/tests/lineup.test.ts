// System line-up export: drawing model (schematic and to scale) and the three writers. The expectations are
// structural (one symbol per node, one connector per edge, file-format rules), not values from the code.
import { describe, expect, it } from 'vitest';
import { enumerateOptions, evaluate } from '../app/concept/evaluate';
import type { Sym } from '../app/concept/lineup/drawing';
import { LAYERS } from '../app/concept/lineup/drawing';
import { buildLineup, writeLineup } from '../app/concept/lineup';
import { wrap } from '../app/concept/lineup/schematic';
import { defaultConcept } from '../model/presets';

const meta = { project: 'Test boat', date: '2026-12-09', score: 90, star: true };
const syms = (shapes: { t: string }[]) => shapes.filter((s): s is Sym => s.t === 'sym');

/** Minimal XML well-formedness check: every tag closes in order and attributes are quoted. */
function wellFormed(xml: string): boolean {
  const body = xml.replace(/<\?xml[^>]*\?>/, '').replace(/<!--[\s\S]*?-->/g, '');
  const stack: string[] = [];
  for (const m of body.matchAll(/<(\/?)([A-Za-z][\w:.-]*)((?:\s+[\w:.-]+="[^"<]*")*)\s*(\/?)>/g)) {
    const [, close, name, , self] = m;
    if (close) { if (stack.pop() !== name) return false; } else if (!self) stack.push(name!);
  }
  // Nothing tag-like may be left once all valid tags are removed.
  const rest = body.replace(/<(\/?)([A-Za-z][\w:.-]*)((?:\s+[\w:.-]+="[^"<]*")*)\s*(\/?)>/g, '');
  return stack.length === 0 && !/[<>]/.test(rest);
}

describe.each(['hp-air', 'electrical'] as const)('line-up drawing, %s preset', (preset) => {
  const c = defaultConcept(preset);
  const opts = enumerateOptions(c.include);

  it('schematic: one symbol per node and one connector per edge, for every option', () => {
    for (const o of opts) {
      const ev = evaluate(c, o);
      const page = buildLineup(c, ev, 'schematic', meta).pages[0]!;
      const nodeSyms = syms(page.shapes).filter((s) => s.node);
      expect(nodeSyms.map((s) => s.node).sort(), ev.key).toEqual(ev.variant.nodes.map((n) => n.id).sort());
      const conns = page.shapes.filter((s) => s.t === 'conn');
      expect(conns.length, ev.key).toBe(ev.variant.edges.length);
    }
  });

  it('schematic: no two equipment symbols overlap, for every option', () => {
    for (const o of opts) {
      const ev = evaluate(c, o);
      const page = buildLineup(c, ev, 'schematic', meta).pages[0]!;
      const big = syms(page.shapes).filter((s) => s.node && s.kind !== 'junction' && s.kind !== 'manifold');
      for (let i = 0; i < big.length; i++) {
        for (let j = i + 1; j < big.length; j++) {
          const a = big[i]!, b = big[j]!;
          const overlap = Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2;
          expect(overlap, `${ev.key}: ${a.node} vs ${b.node}`).toBe(false);
        }
      }
    }
  });

  it('schematic: compartment headers run fwd to aft and the title block names the option', () => {
    const ev = evaluate(c, opts[0]!);
    const page = buildLineup(c, ev, 'schematic', meta).pages[0]!;
    const heads = page.shapes.filter((s) => s.t === 'text' && s.id.startsWith('cn-')) as { x: number; id: string }[];
    const order = [...c.layout.compartments].sort((a, b) => a.x0_m - b.x0_m).map((x) => `cn-${x.id}`);
    expect([...heads].sort((a, b) => a.x - b.x).map((h) => h.id)).toEqual(order);
    const texts = page.shapes.filter((s) => s.t === 'text').map((s) => (s as { text: string }).text);
    expect(texts).toContain(ev.description);
    expect(texts.some((t) => /INVENTED/.test(t))).toBe(true);
  });

  it('to scale: one elevation and one plan symbol per node; "both" gives two pages', () => {
    const ev = evaluate(c, opts[0]!);
    const d = buildLineup(c, ev, 'both', meta);
    expect(d.pages.map((p) => p.name)).toEqual(['Schematic line-up', 'To scale']);
    const sc = syms(d.pages[1]!.shapes);
    expect(sc.filter((s) => s.id.startsWith('se-')).length).toBe(ev.variant.nodes.length);
    expect(sc.filter((s) => s.id.startsWith('sp-')).length).toBe(ev.variant.nodes.length);
  });

  it('writers: draw.io, SVG and DXF are well-formed and complete', () => {
    const ev = evaluate(c, opts[opts.length - 1]!);
    const d = buildLineup(c, ev, 'both', meta);
    const nSym = d.pages.reduce((s, p) => s + syms(p.shapes).length, 0);
    const nConn = d.pages.reduce((s, p) => s + p.shapes.filter((x) => x.t === 'conn').length, 0);

    const dio = writeLineup(d, 'drawio');
    expect(dio.ext).toBe('drawio');
    expect(wellFormed(dio.text)).toBe(true);
    expect((dio.text.match(/<diagram /g) ?? []).length).toBe(2);
    const ids = new Set([...dio.text.matchAll(/<mxCell id="([^"]+)"/g)].map((m) => m[1]));
    const edges = [...dio.text.matchAll(/source="([^"]+)" target="([^"]+)"/g)];
    expect(edges.length).toBe(nConn);
    for (const [, s, t] of edges) { expect(ids.has(s)).toBe(true); expect(ids.has(t)).toBe(true); }

    const svg = writeLineup(d, 'svg');
    expect(wellFormed(svg.text)).toBe(true);
    expect((svg.text.match(/<g id="page-/g) ?? []).length).toBe(2);

    const dxf = writeLineup(d, 'dxf').text.split('\n');
    const pairs: [string, string][] = [];
    for (let i = 0; i + 1 < dxf.length; i += 2) pairs.push([dxf[i]!, dxf[i + 1]!]);
    const zero = pairs.filter(([g]) => g === '0').map(([, v]) => v);
    expect(zero.filter((v) => v === 'SECTION').length).toBe(3);
    expect(zero.filter((v) => v === 'ENDSEC').length).toBe(3);
    expect(zero.at(-1)).toBe('EOF');
    const layerNames = pairs.filter(([g], i) => g === '2' && pairs[i - 1]?.[1] === 'LAYER').map(([, v]) => v);
    expect(layerNames).toEqual([...LAYERS]);
    // Every symbol yields at least one entity; every entity is on a declared layer.
    const ents = zero.filter((v) => v === 'LINE' || v === 'CIRCLE' || v === 'TEXT');
    expect(ents.length).toBeGreaterThanOrEqual(nSym + nConn);
    const onLayers = pairs.filter(([g], i) => g === '8' && i > pairs.findIndex(([, v]) => v === 'ENTITIES')).map(([, v]) => v);
    expect(onLayers.every((l) => (LAYERS as readonly string[]).includes(l))).toBe(true);
  });
});

describe('label wrapping', () => {
  it('splits at a space within the limit and ellipsises a long second line', () => {
    expect(wrap('Sonar and combat system', 18)).toBe('Sonar and combat\nsystem');
    expect(wrap('Lighting', 18)).toBe('Lighting');
    expect(wrap('Hydraulic accumulator top-up supply line', 18).split('\n')[1]!.endsWith('…')).toBe(true);
  });
});
