// CSV entry for M01-lite (docs/modules/M01.md conclusion 1): an RFC 4180-tolerant parser, header-detected
// tables for zones, boundaries, nodes and edges, and import as core commands. Hand-written, no dependency.
import { applyAll, type Command } from '../../core/commands';
import { BOUNDARY_TYPES, CATEGORIES, SIDES, type Issue, type Project } from '../../model/types';

export class CsvError extends Error {
  constructor(public row: number, public col: number, message: string) { super(message); }
}

/** Parses CSV text into rows of fields. Quoted fields may hold commas, doubled quotes and line breaks.
 * Accepts CRLF, LF or CR line endings. Blank lines are skipped. Rows and columns in errors are 1-based. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  let fieldStarted = false;
  let line = 1;
  let i = 0;
  const endField = () => { row.push(field); field = ''; fieldStarted = false; };
  const endRow = () => {
    endField();
    if (!(row.length === 1 && row[0] === '')) rows.push(row);
    row = [];
  };
  if (text.charCodeAt(0) === 0xfeff) i = 1; // byte-order mark from spreadsheet exports
  for (; i < text.length; i++) {
    const c = text[i]!;
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; } else quoted = false;
      } else {
        if (c === '\n') line++;
        field += c;
      }
    } else if (c === '"') {
      if (fieldStarted && field.length) throw new CsvError(line, row.length + 1, 'a quote can only start a field');
      quoted = true; fieldStarted = true;
    } else if (c === ',') endField();
    else if (c === '\r' || c === '\n') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      endRow(); line++;
    } else { field += c; fieldStarted = true; }
  }
  if (quoted) throw new CsvError(line, row.length + 1, 'a quoted field is not closed');
  if (field.length || row.length) endRow();
  return rows;
}

export type CsvKind = 'zones' | 'boundaries' | 'nodes' | 'edges';

export const COLUMNS: Record<CsvKind, { required: string[]; optional: string[] }> = {
  zones: { required: ['id', 'name', 'longitudinalOrder', 'side'], optional: ['deck'] },
  boundaries: { required: ['id', 'between', 'type'], optional: [] },
  nodes: { required: ['id', 'type', 'label', 'systems'], optional: ['zone', 'deck', 'side', 'boundary', 'category'] },
  edges: { required: ['id', 'system', 'from', 'to'], optional: ['directed', 'via', 'class', 'sizeBand', 'length_m'] },
};

/** Import order, so later tables can refer to earlier ones. */
export const KIND_ORDER: CsvKind[] = ['zones', 'boundaries', 'nodes', 'edges'];

export function detectKind(header: string[]): CsvKind | null {
  const h = new Set(header.map((x) => x.trim()));
  if (h.has('from') && h.has('to')) return 'edges';
  if (h.has('between')) return 'boundaries';
  if (h.has('systems') && h.has('type')) return 'nodes';
  if (h.has('longitudinalOrder')) return 'zones';
  return null;
}

const list = (s: string) => s.split(';').map((x) => x.trim()).filter(Boolean);

/** Known system codes from docs/data-dictionary-draft.md, used to describe systems created by an import. */
const DICTIONARY_SYSTEMS: Record<string, [string, string]> = {
  HP: ['HP air', 'air'], LP: ['LP air', 'air'], EL: ['Electrical power', 'electrical power'],
  HY: ['Main hydraulic', 'hydraulic oil'], TB: ['Trim and ballast', 'sea water'], PW: ['Passageways', 'personnel'],
};

export interface CsvImport { kind: CsvKind; commands: Command[]; notes: string[] }

/**
 * Turns one CSV file into core commands that replace the variant's (or vessel's) items of that kind.
 * Decks, systems and node types that the file names but the project lacks are created and listed in notes.
 * Errors name the file, row and column.
 */
export function csvToCommands(
  fileName: string, text: string, project: Project, variant: string, alsoKnown: { decks?: Set<string>; systems?: Set<string>; types?: Set<string> } = {},
): { ok: true; result: CsvImport } | { ok: false; errors: Issue[] } {
  const errors: Issue[] = [];
  const at = (row: number, col: string | number) => `${fileName}, row ${row}, column ${col}`;
  let rows: string[][];
  try { rows = parseCsv(text); } catch (e) {
    const ce = e as CsvError;
    return { ok: false, errors: [{ path: at(ce.row, ce.col), message: ce.message }] };
  }
  const header = (rows[0] ?? []).map((h) => h.trim());
  const kind = detectKind(header);
  if (!kind) {
    return { ok: false, errors: [{ path: at(1, '-'), message: 'cannot tell which table this is from the header row (expected zones, boundaries, nodes or edges columns)' }] };
  }
  for (const col of COLUMNS[kind].required) {
    if (!header.includes(col)) errors.push({ path: at(1, col), message: `missing required column "${col}"` });
  }
  if (errors.length) return { ok: false, errors };

  const notes: string[] = [];
  const commands: Command[] = [];
  const items: ({ id: string } & Record<string, unknown>)[] = [];
  const decks = new Set([...project.vessel.decks.map((d) => d.id), ...(alsoKnown.decks ?? [])]);
  const systems = new Set([...project.systems.map((s) => s.id), ...(alsoKnown.systems ?? [])]);
  const types = new Set([...project.nodeTypes.map((t) => t.id), ...(alsoKnown.types ?? [])]);
  const needDeck = (id: string) => {
    if (!id || decks.has(id)) return;
    decks.add(id);
    const order = decks.size;
    commands.push({ op: 'add', kind: 'decks', item: { id, name: id, order } });
    notes.push(`created deck ${id} (order ${order}; edit its name and order in the Vessel tab)`);
  };

  rows.slice(1).forEach((cells, r) => {
    const rowNo = r + 2;
    const get = (col: string) => {
      const i = header.indexOf(col);
      return i < 0 ? '' : (cells[i] ?? '').trim();
    };
    const need = (col: string) => {
      const v = get(col);
      if (!v) errors.push({ path: at(rowNo, col), message: `"${col}" is empty` });
      return v;
    };
    const id = need('id');
    switch (kind) {
      case 'zones': {
        const order = Number(get('longitudinalOrder'));
        if (!Number.isFinite(order) || get('longitudinalOrder') === '') errors.push({ path: at(rowNo, 'longitudinalOrder'), message: 'must be a number' });
        const side = need('side');
        if (side && !(SIDES as readonly string[]).includes(side)) errors.push({ path: at(rowNo, 'side'), message: `must be P, C or S; found "${side}"` });
        const deck = get('deck');
        needDeck(deck);
        items.push({ id, name: get('name') || id, deck, longitudinalOrder: order, side });
        break;
      }
      case 'boundaries': {
        const between = list(get('between'));
        if (between.length !== 2) errors.push({ path: at(rowNo, 'between'), message: 'must name two zones separated by ";" (use "sea" for outside)' });
        const type = need('type');
        if (type && !(BOUNDARY_TYPES as readonly string[]).includes(type)) errors.push({ path: at(rowNo, 'type'), message: `must be one of ${BOUNDARY_TYPES.join(', ')}` });
        items.push({ id, between, type });
        break;
      }
      case 'nodes': {
        const type = need('type');
        if (type && !types.has(type)) {
          const category = get('category') || 'junction';
          if (!(CATEGORIES as readonly string[]).includes(category)) {
            errors.push({ path: at(rowNo, 'category'), message: `must be one of ${CATEGORIES.join(', ')}` });
          } else {
            types.add(type);
            commands.push({ op: 'add', kind: 'nodeTypes', item: { id: type, name: type, category } });
            notes.push(`created node type ${type} (category ${category}${get('category') ? '' : ', assumed'})`);
          }
        }
        const sys = list(get('systems'));
        sys.forEach(needSystem);
        const side = get('side');
        if (side && !(SIDES as readonly string[]).includes(side)) errors.push({ path: at(rowNo, 'side'), message: `must be P, C or S; found "${side}"` });
        needDeck(get('deck'));
        items.push({ id, type, label: get('label') || id, systems: sys, zone: get('zone'), deck: get('deck'), side, boundary: get('boundary') });
        break;
      }
      case 'edges': {
        const system = need('system');
        needSystem(system);
        const d = get('directed').toLowerCase();
        if (!['', 'true', 'false', 'yes', 'no', '1', '0'].includes(d)) errors.push({ path: at(rowNo, 'directed'), message: `must be true or false; found "${get('directed')}"` });
        const attrs: Record<string, unknown> = {};
        for (const k of ['class', 'sizeBand']) if (get(k)) attrs[k] = get(k);
        if (get('length_m')) {
          const len = Number(get('length_m'));
          if (!Number.isFinite(len)) errors.push({ path: at(rowNo, 'length_m'), message: 'must be a number' });
          attrs.length_m = len;
        }
        const via = list(get('via'));
        items.push({
          id, system, from: need('from'), to: need('to'), directed: ['true', 'yes', '1'].includes(d),
          ...(via.length ? { via } : {}), ...(Object.keys(attrs).length ? { attrs } : {}),
        });
        break;
      }
    }
  });

  function needSystem(id: string) {
    if (!id || systems.has(id)) return;
    systems.add(id);
    const code = id.replace(/^S-/, '');
    const [name, commodity] = DICTIONARY_SYSTEMS[code] ?? [code, 'unknown'];
    commands.push({ op: 'add', kind: 'systems', item: { id, code, name, commodity } });
    notes.push(`created system ${id} (${name})`);
  }

  if (errors.length) return { ok: false, errors };
  const scope = kind === 'nodes' || kind === 'edges' ? { variant } : {};
  commands.push({ op: 'replace', kind, ...scope, items });
  notes.unshift(`${fileName}: ${items.length} ${kind}`);
  return { ok: true, result: { kind, commands, notes } };
}

const cell = (v: unknown): string => {
  const s = v === undefined || v === null ? '' : Array.isArray(v) ? v.join(';') : String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** Writes one table as CSV with the columns above (CRLF line endings, RFC 4180). */
export function toCsv(kind: CsvKind, project: Project, variant: string): string {
  const v = project.variants.find((x) => x.id === variant);
  const cols = [...COLUMNS[kind].required, ...COLUMNS[kind].optional];
  const category = new Map(project.nodeTypes.map((t) => [t.id, t.category]));
  const rows: Record<string, unknown>[] =
    kind === 'zones' ? project.vessel.zones.map((z) => ({ ...z }))
    : kind === 'boundaries' ? project.vessel.boundaries.map((b) => ({ ...b }))
    : kind === 'nodes' ? (v?.nodes ?? []).map((n) => ({ ...n, category: category.get(n.type) }))
    : (v?.edges ?? []).map((e) => ({ ...e, ...(e.attrs ?? {}) }));
  return [cols.join(','), ...rows.map((r) => cols.map((c) => cell(r[c])).join(','))].join('\r\n') + '\r\n';
}

/**
 * Imports several CSV files at once, in table order (zones, boundaries, nodes, edges), as one all-or-nothing
 * change validated by the core.
 */
export function importCsvFiles(
  project: Project, variant: string, files: { name: string; text: string }[],
): { ok: true; project: Project; notes: string[] } | { ok: false; errors: Issue[] } {
  const kindOf = (f: { text: string }) => {
    try { return detectKind(parseCsv(f.text)[0] ?? []); } catch { return null; }
  };
  const sorted = [...files].sort((a, b) => KIND_ORDER.indexOf(kindOf(a) ?? 'edges') - KIND_ORDER.indexOf(kindOf(b) ?? 'edges'));
  const commands: Command[] = [];
  const notes: string[] = [];
  const errors: Issue[] = [];
  const known = { decks: new Set<string>(), systems: new Set<string>(), types: new Set<string>() };
  for (const f of sorted) {
    const r = csvToCommands(f.name, f.text, project, variant, known);
    if (!r.ok) { errors.push(...r.errors); continue; }
    for (const c of r.result.commands) {
      if (c.op === 'add' && c.kind === 'decks') known.decks.add(c.item.id);
      if (c.op === 'add' && c.kind === 'systems') known.systems.add(c.item.id);
      if (c.op === 'add' && c.kind === 'nodeTypes') known.types.add(c.item.id);
    }
    commands.push(...r.result.commands);
    notes.push(...r.result.notes);
  }
  if (errors.length) return { ok: false, errors };
  const applied = applyAll(project, commands);
  if (!applied.ok) return applied;
  return { ok: true, project: applied.project, notes: applied.note ? [...notes, applied.note] : notes };
}
