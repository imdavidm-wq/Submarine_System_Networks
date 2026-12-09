// M10 generator (ADR-0015): builds one system from the concept layout and one connection option, applying the
// generation rules G1–G7. Pure and deterministic. Routing conventions are INVENTED simplifications for
// concept-stage comparison: mains run fore and aft at one height, branches rise or drop to their item, and
// anything outside the pressure hull is reached through a hull valve on the boundary it crosses.
import type { ArchOption, Concept, ConceptLayout, EquipmentType, GenerationParams, SystemDef, Terms } from '../../model/concept';
import { HP_TERMS, termsOf } from '../../model/concept';
import type { Boundary, Category, DesignNode, Edge, NodeType, Side, System, Variant, Vessel, Zone } from '../../model/types';
import { routeFlow } from './flow';

export const MBT_F = 'MBT-F';
export const MBT_A = 'MBT-A';
export const CASING = 'CAS';

/** Generated (transfer) item types; equipment types come from the library. */
export const GENERATED_TYPES: NodeType[] = [
  { id: 'tee', name: 'Main tee', category: 'junction' },
  { id: 'valve-chest', name: 'Valve chest', category: 'junction' },
  { id: 'manifold', name: 'Central manifold', category: 'junction' },
  { id: 'conversion', name: 'Conversion (reducing station)', category: 'regulator' },
  { id: 'hull-valve', name: 'Hull valve', category: 'hull-valve' },
];
export const SHARED_TYPES = new Set(GENERATED_TYPES.map((t) => t.id));

const CATEGORY_OF: Record<EquipmentType['category'], Category> = { source: 'source', storage: 'store', consumer: 'user' };

export function systemOf(s: SystemDef): System {
  return { id: 'SYS', code: s.name.replace(/\W+/g, '').slice(0, 6).toUpperCase() || 'SYS', name: s.name, commodity: s.carrier };
}

export function nodeTypesOf(library: EquipmentType[], terms: Terms = HP_TERMS): NodeType[] {
  const names: Record<string, string> = { tee: terms.junction, 'valve-chest': terms.chest, manifold: terms.manifold, conversion: terms.conversion, 'hull-valve': terms.penetration };
  return [...library.map((t) => ({ id: t.type, name: t.label, category: CATEGORY_OF[t.category] })), ...GENERATED_TYPES.map((g) => ({ ...g, name: names[g.id] ?? g.name }))];
}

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

export function zoneAt(l: ConceptLayout, x: number, z: number): string {
  if (z > l.diameter_m && x >= l.casing.x0_m && x <= l.casing.x1_m) return CASING;
  if (x < l.hullStart_m) return MBT_F;
  if (x > l.hullEnd_m) return MBT_A;
  const comps = sortedCompartments(l);
  return (comps.filter((c) => c.x0_m <= x).at(-1) ?? comps[0])?.id ?? MBT_F;
}

export const isInside = (zone: string) => zone !== MBT_F && zone !== MBT_A && zone !== CASING;

export function deckAt(l: ConceptLayout, z: number): string | undefined {
  return [...l.decks].sort((a, b) => b.z_m - a.z_m).find((d) => d.z_m <= z + 1e-9)?.id;
}

/** The standard level a conversion would deliver for a consumer, or null if it can take the supply level. */
export function conversionLevel(s: SystemDef, required: number): number | null {
  if (required >= s.supplyLevel - s.tolerance) return null;
  const candidates = [...s.levels].filter((v) => v >= required && v < s.supplyLevel).sort((a, b) => a - b);
  return candidates[0] ?? required;
}

export function sizeBand(s: SystemDef, demand: number): string {
  return s.demandBands.find((b) => demand <= b.upTo)?.band ?? s.demandBands.at(-1)?.band ?? '';
}

export interface Pos { x: number; y: number; z: number }

export interface LengthParts { fa: number; ath: number; vert: number; allowance: number; via: string[] }

export interface Generated {
  variant: Variant;
  positions: Record<string, Pos>;
  notes: string[];
  conversions: { id: string; level: number; zone: string; feeds: number }[];
  interfaces: { node: string; label: string; system: string; zone: string }[];
}

const r2 = (x: number) => Math.round(x * 100) / 100;

export function generate(concept: Concept, o: ArchOption, id = 'G', label = 'Generated'): Generated {
  const { layout: l, system: sys, params } = concept;
  const T = termsOf(sys);
  const p: GenerationParams = params;
  const lib = new Map(concept.library.map((t) => [t.type, t]));
  const notes: string[] = [];
  const comps = sortedCompartments(l);
  const order = new Map(comps.map((c, i) => [c.id, i]));
  const zm = p.mainHeight_m;
  const yOf = (side: Side) => (side === 'P' ? -p.sideOffset_m : side === 'S' ? p.sideOffset_m : 0);
  const clampX = (x: number) => Math.min(l.hullEnd_m - 0.5, Math.max(l.hullStart_m + 0.5, x));
  const nodes: DesignNode[] = [];
  const edges: Edge[] = [];
  const pos: Record<string, Pos> = {};
  const demandOf = new Map<string, number>();
  const levelOf = new Map<string, number>();
  const conversions: Generated['conversions'] = [];
  const interfaces: Generated['interfaces'] = [];

  const addNode = (nid: string, type: string, text: string, at: Pos, side: Side, attrs: Record<string, unknown>, extra: Partial<DesignNode> = {}) => {
    const zone = extra.zone ?? zoneAt(l, at.x, at.z);
    const deck = isInside(zone) ? deckAt(l, Math.min(at.z, l.diameter_m - 0.01)) : undefined;
    nodes.push({ id: nid, type, label: text, systems: ['SYS'], zone, ...(deck ? { deck } : {}), side, ...extra, attrs: { x_m: r2(at.x), y_m: r2(at.y), z_m: r2(at.z), ...attrs } });
    pos[nid] = at;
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
  const terminal = new Set<string>();
  const addEdge = (a: string, b: string, level: number, demand: number) => {
    const pa = pos[a]!, pb = pos[b]!;
    const inside = isInside(zoneOf(a)) && isInside(zoneOf(b));
    const parts: LengthParts = {
      fa: r2(Math.abs(pa.x - pb.x)),
      ath: r2(Math.abs(pa.y - pb.y)),
      vert: r2(inside ? Math.abs(pa.z - zm) + Math.abs(pb.z - zm) : Math.abs(pa.z - pb.z)),
      allowance: terminal.has(a) || terminal.has(b) ? p.branchAllowance_m : 0,
      via: viaBetween(zoneOf(a), zoneOf(b)),
    };
    const len = r2(parts.fa + parts.ath + parts.vert + parts.allowance);
    // G8 isolation valves: at every end except a tee; a root valve at the tee end of a branch (if set);
    // a stop valve at each WT bulkhead the pipe crosses (if set).
    const typeOf = (id: string) => nodes.find((n) => n.id === id)!.type;
    const ta = typeOf(a), tb = typeOf(b);
    const branch = (ta === 'tee') !== (tb === 'tee');
    const valveAt = (t: string) => t !== 'tee' || (branch && (p.rootValves ?? true));
    const oa = order.get(zoneOf(a)), ob = order.get(zoneOf(b));
    const bulkheads = (p.bulkheadStopValves ?? true) && oa !== undefined && ob !== undefined ? Math.abs(oa - ob) : 0;
    edges.push({
      id: `E${edges.length + 1}`, system: 'SYS', from: a, to: b, directed: false,
      ...(parts.via.length ? { via: parts.via } : {}),
      attrs: {
        length_m: len, sizeBand: sizeBand(sys, demand), level, demand: r2(demand), parts,
        valves: { fromEnd: valveAt(ta), toEnd: valveAt(tb), bulkheads },
        ...(branch && (p.rootValves ?? true) ? { rootValve: true } : {}),
      },
    });
  };

  // G3: an item outside the pressure hull is reached through a hull valve on the boundary it crosses.
  let hv = 0;
  const connect = (from: string, item: string, level: number) => {
    const demand = demandOf.get(item) ?? 0;
    const zi = zoneOf(item);
    if (isInside(zi)) { addEdge(from, item, level, demand); return; }
    const q = pos[item]!;
    const at: Pos = zi === CASING ? { x: clampX(q.x), y: q.y, z: l.diameter_m }
      : { x: zi === MBT_F ? l.hullStart_m : l.hullEnd_m, y: q.y, z: Math.min(l.diameter_m, Math.max(0, q.z)) };
    const inner = zi === CASING ? zoneAt(l, at.x, l.diameter_m - 0.01) : zi === MBT_F ? comps[0]!.id : comps.at(-1)!.id;
    const boundary = zi === CASING ? `B-${inner}-${CASING}` : `B-${zi}`;
    const hid = addNode(`HV${++hv}`, 'hull-valve', `${T.penetration} to ${item}`, at, 'C', { generatedBy: 'G3', level }, { zone: inner, boundary });
    terminal.add(hid);
    demandOf.set(hid, demand);
    addEdge(from, hid, level, demand);
    addEdge(hid, item, level, demand);
  };

  // Equipment exactly as placed (scale applies to consumers only, as a sensitivity).
  type Placed = { id: string; t: EquipmentType; side: Side; x: number };
  const placed: Placed[] = [];
  const counter: Record<string, number> = {};
  for (const it of [...l.items].sort((a, b) => a.x_m - b.x_m || a.id.localeCompare(b.id))) {
    const t = lib.get(it.type);
    if (!t) { notes.push(`item ${it.id}: unknown type "${it.type}", left out`); continue; }
    const n = t.category === 'consumer' ? Math.max(1, Math.ceil(it.count * o.scale - 1e-9)) : Math.max(1, it.count);
    for (let j = 0; j < n; j++) {
      counter[t.type] = (counter[t.type] ?? 0) + 1;
      const k = counter[t.type]!;
      const prefix = t.category === 'source' ? 'S' : t.category === 'storage' ? 'ST' : 'U';
      const nid = addNode(`${prefix}-${t.type}-${k}`, t.type, `${t.label} ${k}`, { x: it.x_m + (j - (n - 1) / 2) * 0.6, y: yOf(it.side), z: it.z_m }, it.side, {
        level: t.level, category: t.category, ...(t.criticality ? { criticality: t.criticality } : {}), ...(t.duty ? { duty: t.duty } : {}),
        ...(t.storageOnly ? { storageOnly: true } : {}), demand: t.demand ?? 0,
      });
      terminal.add(nid);
      demandOf.set(nid, t.demand ?? 0);
      for (const s of t.interfaces) interfaces.push({ node: nid, label: `${t.label} ${k}`, system: s, zone: zoneOf(nid) });
      placed.push({ id: nid, t, side: it.side, x: pos[nid]!.x });
    }
  }
  const sources = placed.filter((q) => q.t.category === 'source');
  const storage = placed.filter((q) => q.t.category === 'storage');
  const consumers = placed.filter((q) => q.t.category === 'consumer');
  if (!sources.length && !storage.length) notes.push('no sources or storage placed: nothing can be supplied');

  const legOf = (side: Side): Side => (o.topology === 'spine' || o.topology === 'radial' ? 'C' : side === 'S' ? 'S' : 'P');
  const compOf = (x: number) => zoneAt(l, clampX(x), Math.min(zm, l.diameter_m - 0.01));
  type Entry = { id: string; x: number; leg: Side };
  const entries: Entry[] = [...sources, ...storage].map((q) => ({ id: q.id, x: clampX(q.x), leg: legOf(q.side) }));
  const directEntry = (c: { id: string; x: number; side: Side }) => entries.push({ id: c.id, x: clampX(c.x), leg: legOf(c.side) });

  // G4: group consumers into valve chests (per compartment, main side and level) when chosen; 2+ consumers only.
  const feed = (hub: string, list: Placed[], level: number, chestKey: string): void => {
    if (o.grouping === 'chest') {
      const groups = new Map<string, Placed[]>();
      for (const c of list) groups.set(`${compOf(c.x)}|${legOf(c.side)}`, [...(groups.get(`${compOf(c.x)}|${legOf(c.side)}`) ?? []), c]);
      for (const [key, cs] of groups) {
        if (cs.length < 2) { cs.forEach((c) => connect(hub, c.id, level)); continue; }
        const [comp, leg] = key.split('|') as [string, Side];
        const x = clampX(cs.reduce((s, c) => s + c.x, 0) / cs.length);
        const demand = cs.reduce((s, c) => s + (c.t.demand ?? 0), 0);
        const ch = addNode(`CH-${comp}-${leg}${chestKey}`, 'valve-chest', `${T.chest} ${comp}${leg === 'C' ? '' : ` ${leg}`}${chestKey ? ` (${level} ${sys.unit})` : ''}`, { x, y: yOf(leg), z: zm }, leg, { generatedBy: 'G4', level });
        demandOf.set(ch, demand);
        for (const s of p.chestInterfaces) interfaces.push({ node: ch, label: `${T.chest} ${comp}`, system: s, zone: comp });
        for (const c of cs) connect(ch, c.id, level);
        connect(hub, ch, level);
      }
    } else {
      list.forEach((c) => connect(hub, c.id, level));
    }
  };

  // G2: storage-only consumers get a dedicated line from the nearest storage, independent of the main.
  const dedicated = consumers.filter((c) => c.t.storageOnly && storage.length);
  if (consumers.some((c) => c.t.storageOnly) && !storage.length) notes.push('storage-only consumers but no storage placed: fed from the main instead');
  for (const c of dedicated) {
    const st = [...storage].sort((a, b) => Math.abs(pos[a.id]!.x - pos[c.id]!.x) + Math.abs(pos[a.id]!.z - pos[c.id]!.z) - (Math.abs(pos[b.id]!.x - pos[c.id]!.x) + Math.abs(pos[b.id]!.z - pos[c.id]!.z)))[0]!;
    const lv = conversionLevel(sys, c.t.level);
    if (lv === null) { connect(st.id, c.id, sys.supplyLevel); continue; }
    const cv = addNode(`CVD-${c.id}`, 'conversion', `Dedicated ${T.conversion.toLowerCase()} for ${c.id}`, { x: clampX(c.x), y: yOf(c.side), z: zm }, c.side, { generatedBy: 'G2', level: lv });
    demandOf.set(cv, c.t.demand ?? 0);
    conversions.push({ id: cv, level: lv, zone: zoneOf(cv), feeds: 1 });
    connect(st.id, cv, sys.supplyLevel);
    connect(cv, c.id, lv);
  }

  // G1: consumers below the supply level are fed through conversions at their standard level.
  // Vital consumers with their own supply: a dedicated conversion (if needed) straight off the main, no chest.
  const ownVital = o.vitalSupply === 'dedicated' ? consumers.filter((c) => !dedicated.includes(c) && c.t.criticality === 'vital') : [];
  for (const c of ownVital) {
    const lv = conversionLevel(sys, c.t.level);
    if (lv === null) continue;
    const cv = addNode(`CVV-${c.id}`, 'conversion', `Own ${T.conversion.toLowerCase()} for ${c.id}`, { x: clampX(c.x), y: yOf(c.side), z: zm }, c.side, { generatedBy: 'G1', level: lv });
    demandOf.set(cv, c.t.demand ?? 0);
    conversions.push({ id: cv, level: lv, zone: zoneOf(cv), feeds: 1 });
    entries.push({ id: cv, x: clampX(c.x), leg: legOf(c.side) });
  }
  const onMain = consumers.filter((c) => !dedicated.includes(c) && !ownVital.includes(c));
  const atSupply = onMain.filter((c) => conversionLevel(sys, c.t.level) === null);
  const byLevel = new Map<number, Placed[]>();
  for (const c of onMain) {
    const lv = conversionLevel(sys, c.t.level);
    if (lv !== null) byLevel.set(lv, [...(byLevel.get(lv) ?? []), c]);
  }
  const pending: { hub: string; list: Placed[]; level: number }[] = [];
  for (const [lv, list] of [...byLevel.entries()].sort((a, b) => b[0] - a[0])) {
    const groups = o.conversion === 'central' ? new Map([['ALL', list]]) : (() => {
      const g = new Map<string, Placed[]>();
      for (const c of list) g.set(compOf(c.x), [...(g.get(compOf(c.x)) ?? []), c]);
      return g;
    })();
    for (const [where, cs] of groups) {
      const x = clampX(cs.reduce((s, c) => s + c.x, 0) / cs.length);
      const cvId = `CV-${lv}${where === 'ALL' ? '' : `-${where}`}`;
      const cv = addNode(cvId, 'conversion', `${T.conversion} ${sys.supplyLevel}→${lv} ${sys.unit}${where === 'ALL' ? '' : ` (${where})`}`, { x, y: 0, z: zm }, 'C', { generatedBy: 'G1', level: lv });
      demandOf.set(cv, cs.reduce((s, c) => s + (c.t.demand ?? 0), 0));
      conversions.push({ id: cv, level: lv, zone: zoneOf(cv), feeds: cs.length });
      entries.push({ id: cv, x, leg: legOf('C') });
      pending.push({ hub: cv, list: cs, level: lv });
    }
  }

  // Vital consumers at supply level with their own supply attach directly.
  for (const c of ownVital) if (conversionLevel(sys, c.t.level) === null) directEntry(c);
  // Consumers at supply level attach to the main (directly or through chests).
  const mainDemand = onMain.reduce((s, c) => s + (c.t.demand ?? 0), 0);
  if (o.grouping === 'chest') {
    const groups = new Map<string, Placed[]>();
    for (const c of atSupply) groups.set(`${compOf(c.x)}|${legOf(c.side)}`, [...(groups.get(`${compOf(c.x)}|${legOf(c.side)}`) ?? []), c]);
    for (const [key, cs] of groups) {
      const [comp, leg] = key.split('|') as [string, Side];
      if (cs.length < 2) { cs.forEach((c) => entries.push({ id: c.id, x: clampX(c.x), leg })); continue; }
      const x = clampX(cs.reduce((s, c) => s + c.x, 0) / cs.length);
      const ch = addNode(`CH-${comp}-${leg}`, 'valve-chest', `${T.chest} ${comp}${leg === 'C' ? '' : ` ${leg}`}`, { x, y: yOf(leg), z: zm }, leg, { generatedBy: 'G4', level: sys.supplyLevel });
      demandOf.set(ch, cs.reduce((s, c) => s + (c.t.demand ?? 0), 0));
      for (const s of p.chestInterfaces) interfaces.push({ node: ch, label: `${T.chest} ${comp}`, system: s, zone: comp });
      for (const c of cs) connect(ch, c.id, sys.supplyLevel);
      entries.push({ id: ch, x, leg });
    }
  } else {
    atSupply.forEach((c) => entries.push({ id: c.id, x: clampX(c.x), leg: legOf(c.side) }));
  }

  // G5: topology of the supply main.
  let tees = 0;
  const tee = (x: number, leg: Side) => addNode(`T${++tees}`, 'tee', `${T.junction}${leg === 'C' ? '' : ` ${leg}`}`, { x, y: yOf(leg), z: zm }, leg, { generatedBy: 'G5', level: sys.supplyLevel });
  const mainEdge = (a: string, b: string) => addEdge(a, b, sys.supplyLevel, mainDemand);
  const buildLeg = (leg: Side, list: Entry[], extraX: number[] = []): { ids: string[]; extras: string[] } => {
    const points = [...list.map((e) => ({ x: e.x, e: e as Entry | null })), ...extraX.map((x) => ({ x, e: null as Entry | null }))]
      .sort((a, b) => a.x - b.x || (a.e ? 0 : 1) - (b.e ? 0 : 1));
    const ids: string[] = [];
    const extras: string[] = [];
    for (const pt of points) {
      const t = tee(pt.x, leg);
      if (ids.length) mainEdge(ids.at(-1)!, t);
      if (pt.e) connect(t, pt.e.id, sys.supplyLevel); else extras.push(t);
      ids.push(t);
    }
    return { ids, extras };
  };

  if (!entries.length) notes.push('nothing to connect to a main');
  else if (o.topology === 'radial') {
    const basis = sources.length ? sources : storage;
    const mx = clampX(basis.length ? basis.reduce((s, b) => s + pos[b.id]!.x, 0) / basis.length : (l.hullStart_m + l.hullEnd_m) / 2);
    const man = addNode('MAN', 'manifold', T.manifold, { x: mx, y: 0, z: zm }, 'C', { generatedBy: 'G5', level: sys.supplyLevel });
    for (const e of entries) connect(man, e.id, sys.supplyLevel);
  } else if (o.topology === 'spine') {
    buildLeg('C', entries);
  } else if (o.topology === 'ring') {
    const xmin = Math.min(...entries.map((e) => e.x)), xmax = Math.max(...entries.map((e) => e.x));
    if (xmax - xmin < 0.01) { notes.push('everything at one position: built as a spine'); buildLeg('C', entries); }
    else {
      const legP = entries.filter((e) => e.leg !== 'S'), legS = entries.filter((e) => e.leg === 'S');
      const ends = (list: Entry[]) => [xmin, xmax].filter((x) => !list.some((e) => Math.abs(e.x - x) < 0.01));
      const pl = buildLeg('P', legP, ends(legP));
      const sl = buildLeg('S', legS, ends(legS));
      mainEdge(pl.ids[0]!, sl.ids[0]!);
      mainEdge(pl.ids.at(-1)!, sl.ids.at(-1)!);
    }
  } else {
    const legP = entries.filter((e) => e.leg !== 'S'), legS = entries.filter((e) => e.leg === 'S');
    if (!legP.length || !legS.length) { notes.push('everything on one side: split mains built as a single main'); buildLeg(legP.length ? 'P' : 'S', entries); }
    else {
      const mid = clampX((l.hullStart_m + l.hullEnd_m) / 2);
      const pl = buildLeg('P', legP, [mid]);
      const sl = buildLeg('S', legS, [mid]);
      mainEdge(pl.extras[0]!, sl.extras[0]!);
    }
  }

  for (const c of ownVital) {
    const cv = `CVV-${c.id}`;
    if (nodes.some((n) => n.id === cv)) connect(cv, c.id, conversionLevel(sys, c.t.level)!);
  }
  // Converted consumers hang off their conversion station.
  for (const q of pending) feed(q.hub, q.list, q.level, `-${q.level}`);
  for (const n of nodes) levelOf.set(n.id, Number(n.attrs?.level ?? sys.supplyLevel));

  // G7: pipe size band from the demand each pipe actually carries (routed flow).
  const variant: Variant = { id, label, nodes, edges, interfaces: [] };
  const flow = routeFlow(variant);
  for (const e of edges) {
    const f = flow.edgeFlow.get(e.id) ?? 0;
    e.attrs = { ...e.attrs, demand: r2(f), sizeBand: sizeBand(sys, f) };
  }
  return { variant, positions: pos, notes, conversions, interfaces };
}

export function describe(o: ArchOption): string {
  const topo = { spine: 'Single spine main', ring: 'Ring main', split: 'Split P/S mains', radial: 'Radial manifold' }[o.topology];
  return `${topo} · ${o.grouping === 'chest' ? 'grouped per compartment' : 'direct branches'} · ${o.conversion === 'central' ? 'central conversion' : 'local conversion'} · ${o.vitalSupply === 'dedicated' ? 'vital on own supply' : 'vital shared'}${o.scale !== 1 ? ` · consumers ×${o.scale}` : ''}`;
}
