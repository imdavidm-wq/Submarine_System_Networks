// System line-up export: build the drawing (schematic and/or to scale) for one option and write it in the
// chosen format.
import type { Concept } from '../../../model/concept';
import type { Evaluation } from '../evaluate';
import type { Drawing } from './drawing';
import { schematicPage, type LineupMeta } from './schematic';
import { toScalePage } from './toscale';
import { toDXF, toDrawio, toSVG } from './writers';

export type LineupFormat = 'drawio' | 'svg' | 'dxf';
export type LineupPages = 'schematic' | 'scale' | 'both';

export function buildLineup(concept: Concept, ev: Evaluation, pages: LineupPages, meta: LineupMeta): Drawing {
  const out: Drawing = { title: `${concept.system.name} line-up: ${ev.description}`, pages: [] };
  if (pages !== 'scale') out.pages.push(schematicPage(concept, ev, meta));
  if (pages !== 'schematic') out.pages.push(toScalePage(concept, ev, meta.project));
  return out;
}

export function writeLineup(d: Drawing, format: LineupFormat): { text: string; mime: string; ext: string } {
  if (format === 'drawio') return { text: toDrawio(d), mime: 'application/xml', ext: 'drawio' };
  if (format === 'dxf') return { text: toDXF(d), mime: 'application/dxf', ext: 'dxf' };
  return { text: toSVG(d), mime: 'image/svg+xml', ext: 'svg' };
}
