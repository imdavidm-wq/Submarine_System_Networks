// M10 generator: builds an HP air network from a profile layout and one architectural option (ADR-0013).
// Pure and deterministic. All routing conventions here are INVENTED simplifications for concept-stage
// comparison: mains run fore and aft at one height; branches rise or drop to their item; anything outside the
// pressure hull is reached through a hull valve on the boundary it crosses.
import type { ArchOption, ConceptDimensions, ConceptLayout, ItemKind, LayoutItem } from '../../model/concept';
import { SOURCE_KINDS } from '../../model/concept';
import type { Boundary, DesignNode, Edge, NodeType, Side, System, Variant, Vessel, Zone } from '../../model/types';

export const HP_SYSTEM: System = { id: 'S-HP', code: 'HP', name: 'HP air', commodity: 'air' };

export const KIND_LABEL: Record<ItemKind, string> = {
  compressor: 'HP compressor', 'bottle-group': 'Bottle group', 'mbt-blow': 'MBT blow', weapons: 'Weapons discharge',
  'reducing-station': 'Reducing station (LP/services)', 'hyd-topup': 'Hydraulic top-up', 'diesel-start': 'Diesel start air', bibs: 'Emergency breathing (BIBS)',
};

export const CONCEPT_NODE_TYPES: NodeType[] = [
  { id: 'compressor', name: 'HP air compressor', category: 'source' },
  { id: 'bottle-group', name: 'HP air bottle group', category: 'store' },
  { id: 'tee', name: 'Main tee', category: 'junction' },
  { id: 'valve-chest', name: 'Local valve chest', category: 'junction' },
  { id: 'manifold', name: 'Central HP manifold', category: 'junction' },
  { id: 'hull-valve', name: 'Hull valve', category: 'hull-valve' },
  { id: 'mbt-blow', name: 'MBT blow', category: 'user' },
  { id: 'weapons', name: 'Weapons discharge', category: 'user' },
  { id: 'reducing-station', name: 'Reducing station (LP/services)', category: 'regulator' },
  { id: 'hyd-topup', name: 'Hydraulic top-up', category: 'user' },
  { id: 'diesel-start', name: 'Diesel start air', category: 'user' },
  { id: 'bibs', name: 'Emergency breathing (BIBS)', category: 'user' },
];

export const CONSUMER_TYPES = new Set(['mbt-blow', 'weapons', 'reducing-station', 'hyd-topup', 'diesel-start', 'bibs']);
export const SOURCE_TYPES = new Set(['compressor', 'bottle-group']);
export const SHARED_TYPES = new Set(['tee', 'valve-chest', 'manifold', 'hull-valve']);

export const MBT_F = 'MBT-F';
export const MBT_A = 'MBT-A';
export const CASING = 'CAS';

const sortedCompartments = (l: ConceptLayout) => [...l.compartments].sort((a, b) => a.x0_m - b.x0_m);

/** Zones and boundaries derived from the profile: compartments, end MBTs and the casing. */
export function conceptVessel(l: ConceptLayout): Vessel {
  const comps = sortedCompartments(l);
  const decks = [...l.decks].sort((a, b) => b.z_m - a.z_m).map((d, i) => ({ id: d.id, name: d.name, order: i + 1 }));
  const zones: Zone[] = [
    { id: MBT_F, name: 'Fwd main ballast tank (outside pressure hull)', longitudinalOrder: 0, side: 'C' },
    ...comps.map((c, i) => ({ id: c.id, name: c.name, longitudinalOrder: i + 1, side: 'C' as Side })),
    { id: MBT_A, name: 'Aft main ballast tank (outside pressure hull)', longitudinalOrder: comps.length + 1, side: 'C' },
    { id: CASING, name: 'Casing (outside pressure hull, free-flooding)', longitudinalOrder: (comps.length + 1) / 2, side: 'C' },
  ];
  const boundaries: Boundary[] = [];
  if (comps.length) {
    boundaries.push({ id: `B-${MBT_F}`, between: [MBT_F, comps[0]!.id], type: 'pressure-hull' });
    boundaries.push({ id: `B-${MBT_A}`, between: [comps.at(-1)!.id, MBT_A], type: 'pressure-hull' });
  }
  for (let i = 0; i + 1 < comps.length; i++) {
    boundaries.push({ id: `B-${comps[i]!.id}-${comps[i + 1]!.id}`, between: [comps[i]!.id, comps[i + 1]!.id], type: 'main-wt-bulkhead' });
  }
  for (const c of comps) {
    if (c.x1_m > l.casing.x0_m && c.x0_m < l.casing.x1_m) boundaries.push({ id: `B-${c.id}-${CASING}`, between: [c.id, CASING], type: 'pressure-hull' });
  }
  return { decks, zones, boundaries };
}

/** Which zone a point on the profile lies in. */
export function zoneAt(l: ConceptLayout, x: number, z: number): string {
  if (z > l.diameter_m && x >= l.casing.x0_m && x <= l.casing.x1_m) return CASING;
  if (x < l.hullStart_m) return MBT_F;
  if (x > l.hullEnd_m) return MBT_A;
  const comps = sortedCompartments(l);
  return (comps.filter((c) => c.x0_m <= x).at(-1) ?? comps[0])?.id ?? MBT_F;
}

export const isInside = (zone: string) => zone !== MBT_F && zone !== MBT_A && zone !== CASING;

/** The deck a point stands on: the highest deck line at or below it. */
export function deckAt(l: ConceptLayout, z: number): string | undefined {
  return [...l.decks].sort((a, b) => b.z_m - a.z_m).find((d) => d.z_m <= z + 1e-9)?.id;
}

export interface Pos { x: number; y: number; z: number }

export interface Generated {
  variant: Variant;
  positions: Record<string, Pos>;
  notes: string[];
}

const r2 = (x: number) => Math.round(x * 100) / 100;

export function generate(l: ConceptLayout, o: ArchOption, dims: ConceptDimensions, id = 'G', label = 'Generated'): Generated {
  const notes: string[] = [];
  const comps = sortedCompartments(l);
  const order = new Map(comps.map((c, i) => [c.id, i]));
  const zm = dims.mainHeight_m;
  const yOf = (side: Side) => (side === 'P' ? -dims.sideOffset_m : side === 'S' ? dims.sideOffset_m : 0);
  const clampX = (x: number) => Math.min(l.hullEnd_m - 0.5, Math.max(l.hullStart_m + 0.5, x));
  const nodes: DesignNode[] = [];
  const edges: Edge[] = [];
  const pos: Record<string, Pos> = {};

  const addNode = (nid: string, type: string, labelText: string, p: Pos, side: Side, extra: Partial<DesignNode> = {}) => {
    const zone = zoneAt(l, p.x, p.z);
    const deck = isInside(zone) ? deckAt(l, p.z) : undefined;
    nodes.push({
      id: nid, type, label: labelText, systems: [HP_SYSTEM.id], zone, ...(deck ? { deck } : {}), side, ...extra,
      attrs: { x_m: r2(p.x), y_m: r2(p.y), z_m: r2(p.z), generated: true },
    });
    pos[nid] = p;
    return nid;
  };
  const zoneOf = (nid: string) => nodes.find((n) => n.id === nid)!.zone!;
  const viaBetween = (za: string, zb: string): string[] => {
    const a = order.get(za), b = order.get(zb);
    if (a === undefined || b === undefined || Math.abs(a - b) < 2) return [];
    const [lo, hi] = a < b ? [a, b] : [b, a];
    const between = comps.slice(lo + 1, hi).map((c) => c.id);
    return a < b ? between : between.reverse();
  };
  const branchEnds = new Set<string>();
  const addEdge = (a: string, b: string) => {
    const pa = pos[a]!, pb = pos[b]!;
    const inside = isInside(zoneOf(a)) && isInside(zoneOf(b));
    const vertical = inside ? Math.abs(pa.z - zm) + Math.abs(pb.z - zm) : Math.abs(pa.z - pb.z);
    const isBranch = branchEnds.has(a) || branchEnds.has(b);
    const len = Math.abs(pa.x - pb.x) + Math.abs(pa.y - pb.y) + vertical + (isBranch ? dims.branchAllowance_m : 0);
    const via = viaBetween(zoneOf(a), zoneOf(b));
    edges.push({ id: `E${edges.length + 1}`, system: HP_SYSTEM.id, from: a, to: b, directed: false, ...(via.length ? { via } : {}), attrs: { length_m: r2(len) } });
  };

  // Hull valves: an item outside the pressure hull is reached through a valve on the boundary it crosses.
  let hv = 0;
  const connect = (from: string, item: string) => {
    const zi = zoneOf(item);
    if (isInside(zi)) { addEdge(from, item); return; }
    const p = pos[item]!;
    const at: Pos = zi === CASING ? { x: clampX(p.x), y: p.y, z: l.diameter_m }
      : { x: zi === MBT_F ? l.hullStart_m : l.hullEnd_m, y: p.y, z: Math.min(l.diameter_m, Math.max(0, p.z)) };
    const inner = zi === CASING ? zoneAt(l, at.x, l.diameter_m - 0.01) : zi === MBT_F ? comps[0]!.id : comps.at(-1)!.id;
    const boundary = zi === CASING ? `B-${inner}-${CASING}` : `B-${zi}`;
    const hid = `HV${++hv}`;
    nodes.push({ id: hid, type: 'hull-valve', label: `Hull valve to ${item}`, systems: [HP_SYSTEM.id], zone: inner, side: 'C', boundary, attrs: { x_m: r2(at.x), y_m: r2(at.y), z_m: r2(at.z), generated: true } });
    const deck = deckAt(l, Math.min(at.z, l.diameter_m - 0.01));
    if (deck) nodes.at(-1)!.deck = deck;
    pos[hid] = at;
    branchEnds.add(hid);
    addEdge(from, hid);
    addEdge(hid, item);
  };

  // 1. Sources.
  const markers = (k: ItemKind) => l.items.filter((i) => i.kind === k).sort((a, b) => a.x_m - b.x_m);
  const sources: { id: string; side: Side }[] = [];
  const placeSources = (kind: 'compressor' | 'bottle-group', n: number, prefix: string) => {
    const ms = markers(kind);
    if (n > 0 && !ms.length) { notes.push(`no ${KIND_LABEL[kind]} position on the profile, so none placed`); return; }
    for (let i = 0; i < n; i++) {
      const m = ms[i % ms.length]!;
      const side: Side = o.separation ? (i % 2 === 0 ? 'P' : 'S') : 'C';
      let x = m.x_m + 0.8 * Math.floor(i / ms.length);
      let z = m.z_m;
      if (kind === 'bottle-group' && o.bottlesOutside) {
        x = Math.min(l.casing.x1_m - 0.5, Math.max(l.casing.x0_m + 0.5, x));
        z = l.diameter_m + l.casing.height_m / 2;
      }
      const nid = addNode(`${prefix}${i + 1}`, kind, `${KIND_LABEL[kind]} ${i + 1}`, { x, y: yOf(side), z }, side);
      branchEnds.add(nid);
      sources.push({ id: nid, side });
    }
  };
  placeSources('compressor', o.compressors, 'CMP');
  placeSources('bottle-group', o.bottleGroups, 'BG');

  // 2. Consumers, scaled.
  const consumers: { id: string; side: Side; x: number }[] = [];
  const counter: Record<string, number> = {};
  for (const m of l.items.filter((i) => !SOURCE_KINDS.includes(i.kind)).sort((a, b) => a.x_m - b.x_m || a.id.localeCompare(b.id))) {
    const n = Math.max(1, Math.ceil(m.count * o.scale - 1e-9));
    for (let j = 0; j < n; j++) {
      counter[m.kind] = (counter[m.kind] ?? 0) + 1;
      const nid = addNode(`U-${m.kind}-${counter[m.kind]}`, m.kind, `${KIND_LABEL[m.kind]} ${counter[m.kind]}`,
        { x: m.x_m + (j - (n - 1) / 2) * 0.6, y: yOf(m.side), z: m.z_m }, m.side);
      branchEnds.add(nid);
      consumers.push({ id: nid, side: m.side, x: pos[nid]!.x });
    }
  }

  // 3. Grouping: a local valve chest per compartment and main, for two or more consumers.
  const legOf = (side: Side): Side => (o.topology === 'spine' || o.topology === 'radial' ? 'C' : side === 'S' ? 'S' : 'P');
  type Entry = { id: string; x: number; leg: Side };
  const entries: Entry[] = sources.map((s) => ({ id: s.id, x: clampX(pos[s.id]!.x), leg: legOf(s.side) }));
  if (o.grouping === 'chest') {
    const groups = new Map<string, typeof consumers>();
    for (const c of consumers) {
      const comp = zoneAt(l, clampX(c.x), Math.min(zm, l.diameter_m - 0.01));
      const key = `${comp}|${legOf(c.side)}`;
      groups.set(key, [...(groups.get(key) ?? []), c]);
    }
    for (const [key, cs] of groups) {
      const [comp, leg] = key.split('|') as [string, Side];
      if (cs.length < 2) { cs.forEach((c) => entries.push({ id: c.id, x: clampX(c.x), leg })); continue; }
      const x = clampX(cs.reduce((s, c) => s + c.x, 0) / cs.length);
      const ch = addNode(`CH-${comp}-${leg}`, 'valve-chest', `Valve chest ${comp}${leg === 'C' ? '' : ` ${leg}`}`, { x, y: yOf(leg), z: zm }, leg);
      for (const c of cs) connect(ch, c.id);
      entries.push({ id: ch, x, leg });
    }
  } else {
    consumers.forEach((c) => entries.push({ id: c.id, x: clampX(c.x), leg: legOf(c.side) }));
  }

  // 4. Topology.
  let tees = 0;
  const tee = (x: number, leg: Side, tag = '') => addNode(`T${tag || ++tees}`, 'tee', `Main tee${leg === 'C' ? '' : ` ${leg}`}`, { x, y: yOf(leg), z: zm }, leg);
  const buildLeg = (leg: Side, list: Entry[], extraX: number[] = []): { ids: string[]; extras: string[] } => {
    const points = [...list.map((e) => ({ x: e.x, e: e as Entry | null })), ...extraX.map((x) => ({ x, e: null as Entry | null }))]
      .sort((a, b) => a.x - b.x || (a.e ? 0 : 1) - (b.e ? 0 : 1));
    const ids: string[] = [];
    const extras: string[] = [];
    for (const p of points) {
      const t = tee(p.x, leg);
      if (ids.length) addEdge(ids.at(-1)!, t);
      if (p.e) connect(t, p.e.id); else extras.push(t);
      ids.push(t);
    }
    return { ids, extras };
  };

  if (!entries.length) notes.push('nothing to connect');
  else if (o.topology === 'radial') {
    const cmp = sources.filter((s) => s.id.startsWith('CMP'));
    const basis = cmp.length ? cmp : sources;
    const mx = clampX(basis.length ? basis.reduce((s, b) => s + pos[b.id]!.x, 0) / basis.length : (l.hullStart_m + l.hullEnd_m) / 2);
    const man = addNode('MAN', 'manifold', 'Central HP manifold', { x: mx, y: 0, z: zm }, 'C');
    for (const e of entries) connect(man, e.id);
  } else if (o.topology === 'spine') {
    buildLeg('C', entries);
  } else if (o.topology === 'ring') {
    const xmin = Math.min(...entries.map((e) => e.x)), xmax = Math.max(...entries.map((e) => e.x));
    if (xmax - xmin < 0.01) { notes.push('everything at one position: no ring possible, built as a spine'); buildLeg('C', entries); }
    else {
      const legP = entries.filter((e) => e.leg === 'P'), legS = entries.filter((e) => e.leg === 'S');
      const ends = (list: Entry[]) => [xmin, xmax].filter((x) => !list.some((e) => Math.abs(e.x - x) < 0.01));
      const p = buildLeg('P', legP, ends(legP));
      const s = buildLeg('S', legS, ends(legS));
      addEdge(p.ids[0]!, s.ids[0]!);
      addEdge(p.ids.at(-1)!, s.ids.at(-1)!);
    }
  } else {
    // split: port and stbd mains, joined by one cross-connection amidships.
    const legP = entries.filter((e) => e.leg === 'P'), legS = entries.filter((e) => e.leg === 'S');
    if (!legP.length || !legS.length) {
      notes.push('everything on one side: split mains built as a single main');
      buildLeg(legP.length ? 'P' : 'S', entries);
    } else {
      const mid = clampX((l.hullStart_m + l.hullEnd_m) / 2);
      const p = buildLeg('P', legP, [mid]);
      const s = buildLeg('S', legS, [mid]);
      addEdge(p.extras[0]!, s.extras[0]!);
    }
  }

  const variant: Variant = { id, label, nodes, edges, interfaces: [] };
  return { variant, positions: pos, notes };
}

export function describe(o: ArchOption): string {
  const topo = { spine: 'single spine main', ring: 'ring main', split: 'split P/S mains + cross-connection', radial: 'radial from central manifold' }[o.topology];
  return `${topo}; ${o.compressors} compressor(s), ${o.bottleGroups} bottle group(s) ${o.bottlesOutside ? 'outside the hull' : 'inside'}; ${o.separation ? 'P/S separated' : 'not separated'}; ${o.grouping === 'chest' ? 'valve chest per compartment' : 'direct branches'}; consumers ×${o.scale}`;
}

export type { LayoutItem };
