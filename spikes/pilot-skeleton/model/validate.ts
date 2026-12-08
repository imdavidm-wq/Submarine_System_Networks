// Hand-written schema v1 validator (CORE conclusion 2). Refuses structural faults only: shape, unique IDs,
// unresolved references and closed vocabularies. Placement consistency (deck/zone, boundary zone) is left to
// M01's report-only checks (pilot log P10).
import { BOUNDARY_TYPES, CATEGORIES, SEA, SIDES, type Issue } from './types';

type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === 'string' && v.length > 0;

export function validateProject(p: unknown): Issue[] {
  const issues: Issue[] = [];
  const bad = (path: string, message: string) => issues.push({ path, message });

  if (!isObj(p)) return [{ path: '', message: 'project must be a JSON object' }];
  if (p.schemaVersion !== 4) bad('schemaVersion', `expected 4, found ${JSON.stringify(p.schemaVersion)}`);
  if (p.concept !== undefined) {
    const c = p.concept as Obj;
    const l = (isObj(c) ? c.layout : undefined) as Obj | undefined;
    if (!isObj(c) || !isObj(l) || !isObj(c.system) || !Array.isArray(c.library) || !isObj(c.include) || !isObj(c.params) || !Array.isArray(c.designRules) || !Array.isArray(c.detailRules)) {
      bad('concept', 'must hold system, library, layout, include, params, designRules and detailRules');
    }
    else {
      for (const k of ['length_m', 'diameter_m', 'hullStart_m', 'hullEnd_m']) if (typeof l[k] !== 'number') bad(`concept.layout.${k}`, 'must be a number');
      for (const k of ['compartments', 'decks', 'items']) if (!Array.isArray(l[k])) bad(`concept.layout.${k}`, 'must be a list');
    }
  }
  if (!isObj(p.pluginSettings) || Object.values(p.pluginSettings).some((s) => !isObj(s))) {
    bad('pluginSettings', 'must be an object of settings per plugin');
  }
  for (const k of ['name', 'classification'] as const) if (typeof p[k] !== 'string') bad(k, 'must be text');

  const arr = (v: unknown, path: string): unknown[] => {
    if (Array.isArray(v)) return v;
    bad(path, 'must be a list');
    return [];
  };

  // Collects the IDs of a list of objects, reporting missing and duplicate IDs.
  const ids = (list: unknown[], path: string): Set<string> => {
    const seen = new Set<string>();
    list.forEach((item, i) => {
      if (!isObj(item)) bad(`${path}[${i}]`, 'must be an object');
      else if (!isStr(item.id)) bad(`${path}[${i}].id`, 'missing id');
      else {
        if (seen.has(item.id)) bad(`${path}[${i}].id`, `duplicate id "${item.id}"`);
        seen.add(item.id);
      }
    });
    return seen;
  };
  const objs = (list: unknown[]) => list.map((x) => (isObj(x) ? x : {}));
  const ref = (v: unknown, set: Set<string>, path: string, what: string, optional = true) => {
    if (v === undefined && optional) return;
    if (!isStr(v)) bad(path, `${what} reference must be text`);
    else if (!set.has(v)) bad(path, `unknown ${what} "${v}"`);
  };
  const oneOf = (v: unknown, allowed: readonly string[], path: string, optional = false) => {
    if (v === undefined && optional) return;
    if (typeof v !== 'string' || !allowed.includes(v)) {
      bad(path, `must be one of ${allowed.join(', ')}; found ${JSON.stringify(v)}`);
    }
  };
  const num = (v: unknown, path: string) => {
    if (typeof v !== 'number' || !Number.isFinite(v)) bad(path, 'must be a number');
  };
  const attrs = (v: unknown, path: string) => {
    if (v !== undefined && !isObj(v)) bad(path, 'must be an object');
  };

  const enabled = arr(p.enabledPlugins, 'enabledPlugins');
  enabled.forEach((e, i) => { if (!isStr(e)) bad(`enabledPlugins[${i}]`, 'must be a plugin id'); });

  const vessel = isObj(p.vessel) ? p.vessel : (bad('vessel', 'must be an object'), {} as Obj);
  const decks = arr(vessel.decks, 'vessel.decks');
  const zones = arr(vessel.zones, 'vessel.zones');
  const boundaries = arr(vessel.boundaries, 'vessel.boundaries');
  const systems = arr(p.systems, 'systems');
  const nodeTypes = arr(p.nodeTypes, 'nodeTypes');
  const variants = arr(p.variants, 'variants');
  const results = arr(p.results, 'results');

  const deckIds = ids(decks, 'vessel.decks');
  const zoneIds = ids(zones, 'vessel.zones');
  const boundaryIds = ids(boundaries, 'vessel.boundaries');
  const systemIds = ids(systems, 'systems');
  const typeIds = ids(nodeTypes, 'nodeTypes');
  const variantIds = ids(variants, 'variants');

  objs(decks).forEach((d, i) => {
    if (typeof d.name !== 'string') bad(`vessel.decks[${i}].name`, 'must be text');
    num(d.order, `vessel.decks[${i}].order`);
  });
  objs(zones).forEach((z, i) => {
    const at = `vessel.zones[${i}]`;
    if (typeof z.name !== 'string') bad(`${at}.name`, 'must be text');
    ref(z.deck, deckIds, `${at}.deck`, 'deck');
    num(z.longitudinalOrder, `${at}.longitudinalOrder`);
    oneOf(z.side, SIDES, `${at}.side`);
  });
  const zonesOrSea = new Set([...zoneIds, SEA]);
  objs(boundaries).forEach((b, i) => {
    const at = `vessel.boundaries[${i}]`;
    if (!Array.isArray(b.between) || b.between.length !== 2) bad(`${at}.between`, 'must list exactly two zones');
    else b.between.forEach((z, j) => ref(z, zonesOrSea, `${at}.between[${j}]`, 'zone', false));
    oneOf(b.type, BOUNDARY_TYPES, `${at}.type`);
  });
  objs(systems).forEach((s, i) => {
    for (const k of ['code', 'name', 'commodity']) if (typeof s[k] !== 'string') bad(`systems[${i}].${k}`, 'must be text');
  });
  objs(nodeTypes).forEach((t, i) => {
    if (typeof t.name !== 'string') bad(`nodeTypes[${i}].name`, 'must be text');
    oneOf(t.category, CATEGORIES, `nodeTypes[${i}].category`);
  });

  objs(variants).forEach((v, vi) => {
    const at = `variants[${vi}]`;
    if (typeof v.label !== 'string') bad(`${at}.label`, 'must be text');
    ref(v.parent, variantIds, `${at}.parent`, 'variant');
    const nodes = arr(v.nodes, `${at}.nodes`);
    const edges = arr(v.edges, `${at}.edges`);
    const ifaces = arr(v.interfaces, `${at}.interfaces`);
    const nodeIds = ids(nodes, `${at}.nodes`);
    ids(edges, `${at}.edges`);
    ids(ifaces, `${at}.interfaces`);

    objs(nodes).forEach((n, i) => {
      const np = `${at}.nodes[${i}]`;
      ref(n.type, typeIds, `${np}.type`, 'node type', false);
      if (typeof n.label !== 'string') bad(`${np}.label`, 'must be text');
      if (!Array.isArray(n.systems)) bad(`${np}.systems`, 'must be a list');
      else n.systems.forEach((s, j) => ref(s, systemIds, `${np}.systems[${j}]`, 'system', false));
      ref(n.zone, zoneIds, `${np}.zone`, 'zone');
      ref(n.deck, deckIds, `${np}.deck`, 'deck');
      oneOf(n.side, SIDES, `${np}.side`, true);
      ref(n.boundary, boundaryIds, `${np}.boundary`, 'boundary');
      if (n.diagram !== undefined) {
        if (!isObj(n.diagram)) bad(`${np}.diagram`, 'must be {x, y}');
        else { num(n.diagram.x, `${np}.diagram.x`); num(n.diagram.y, `${np}.diagram.y`); }
      }
      attrs(n.attrs, `${np}.attrs`);
    });
    objs(edges).forEach((e, i) => {
      const ep = `${at}.edges[${i}]`;
      ref(e.system, systemIds, `${ep}.system`, 'system', false);
      ref(e.from, nodeIds, `${ep}.from`, 'node', false);
      ref(e.to, nodeIds, `${ep}.to`, 'node', false);
      if (typeof e.directed !== 'boolean') bad(`${ep}.directed`, 'must be true or false');
      if (e.via !== undefined) {
        if (!Array.isArray(e.via)) bad(`${ep}.via`, 'must be a list of zones');
        else e.via.forEach((z, j) => ref(z, zoneIds, `${ep}.via[${j}]`, 'zone', false));
      }
      attrs(e.attrs, `${ep}.attrs`);
    });
    objs(ifaces).forEach((f, i) => {
      const fp = `${at}.interfaces[${i}]`;
      ref(f.from, nodeIds, `${fp}.from`, 'node', false);
      ref(f.to, nodeIds, `${fp}.to`, 'node', false);
      if (typeof f.kind !== 'string') bad(`${fp}.kind`, 'must be text');
    });
  });

  objs(results).forEach((r, i) => {
    const rp = `results[${i}]`;
    for (const k of ['plugin', 'pluginVersion', 'variant', 'inputHash', 'createdAt']) {
      if (typeof r[k] !== 'string') bad(`${rp}.${k}`, 'must be text');
    }
    if (typeof r.stale !== 'boolean') bad(`${rp}.stale`, 'must be true or false');
  });

  return issues;
}
