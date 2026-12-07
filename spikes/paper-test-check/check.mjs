// Purpose: G0 paper-test spike. Check that hand-written networks in docs/paper-test/ resolve every reference, and report counts. Delete after G0 once the lesson is in docs/modules/CORE.md.
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'docs', 'paper-test');
const files = readdirSync(dir).filter((f) => f.endsWith('.json'));
let problemCount = 0;

for (const file of files) {
  const p = JSON.parse(readFileSync(join(dir, file), 'utf8'));
  const problems = [];
  const decks = new Set(p.vessel.decks.map((d) => d.id));
  const zones = new Map(p.vessel.zones.map((z) => [z.id, z]));
  const boundaries = new Set(p.vessel.boundaries.map((b) => b.id));
  const systems = new Set(p.systems.map((s) => s.id));
  const types = new Set(p.nodeTypes.map((t) => t.id));

  for (const z of zones.values()) if (z.deck !== undefined && !decks.has(z.deck)) problems.push(`zone ${z.id}: unknown deck ${z.deck}`);
  for (const b of p.vessel.boundaries)
    for (const z of b.between) if (z !== 'sea' && !zones.has(z)) problems.push(`boundary ${b.id}: unknown zone ${z}`);

  console.log(`\n${file}`);
  for (const v of p.variants) {
    const nodes = new Map(v.nodes.map((n) => [n.id, n]));
    let unplaced = 0;
    if (nodes.size !== v.nodes.length) problems.push(`variant ${v.id}: duplicate node id`);
    for (const n of v.nodes) {
      if (!types.has(n.type)) problems.push(`${v.id}/${n.id}: unknown type ${n.type}`);
      if (n.deck !== undefined && !decks.has(n.deck)) problems.push(`${v.id}/${n.id}: unknown deck ${n.deck}`);
      if (n.zone === undefined) unplaced++;
      else if (!zones.has(n.zone)) problems.push(`${v.id}/${n.id}: unknown zone ${n.zone}`);
      else if (zones.get(n.zone).deck !== undefined && zones.get(n.zone).deck !== n.deck) problems.push(`${v.id}/${n.id}: deck ${n.deck} differs from zone deck`);
      for (const s of n.systems) if (!systems.has(s)) problems.push(`${v.id}/${n.id}: unknown system ${s}`);
      const ob = n.attrs?.onBoundary;
      if (ob && !boundaries.has(ob)) problems.push(`${v.id}/${n.id}: unknown boundary ${ob}`);
    }
    const degree = new Map([...nodes.keys()].map((id) => [id, 0]));
    const edgeIds = new Set();
    for (const e of v.edges) {
      if (edgeIds.has(e.id)) problems.push(`${v.id}/${e.id}: duplicate edge id`);
      edgeIds.add(e.id);
      if (!systems.has(e.system)) problems.push(`${v.id}/${e.id}: unknown system ${e.system}`);
      for (const end of [e.from, e.to]) {
        if (!nodes.has(end)) problems.push(`${v.id}/${e.id}: unknown node ${end}`);
        else {
          degree.set(end, degree.get(end) + 1);
          if (!nodes.get(end).systems.includes(e.system)) problems.push(`${v.id}/${e.id}: node ${end} not in system ${e.system}`);
        }
      }
    }
    for (const i of v.interfaces) for (const s of [i.from, i.to]) if (!systems.has(s)) problems.push(`${v.id}/${i.id}: unknown system ${s}`);
    const n = nodes.size;
    const m = v.edges.length;
    const isolated = [...degree].filter(([, d]) => d === 0).map(([id]) => id);
    const density = n > 1 ? (2 * m) / (n * (n - 1)) : 0;
    // Diameter in links (unweighted, undirected) by breadth-first search from every node.
    const adj = new Map([...nodes.keys()].map((id) => [id, []]));
    for (const e of v.edges) if (adj.has(e.from) && adj.has(e.to)) { adj.get(e.from).push(e.to); adj.get(e.to).push(e.from); }
    let diameter = 0, connected = true;
    for (const start of adj.keys()) {
      const dist = new Map([[start, 0]]); const queue = [start];
      while (queue.length) { const u = queue.shift(); for (const w of adj.get(u)) if (!dist.has(w)) { dist.set(w, dist.get(u) + 1); queue.push(w); } }
      if (dist.size < adj.size) connected = false;
      diameter = Math.max(diameter, ...dist.values());
    }
    console.log(`  variant ${v.id}: nodes ${n}, connections ${m}, degree sum ${2 * m}, density ${density.toFixed(4)}, diameter ${connected ? diameter + ' links' : 'n/a (disconnected)'}, unplaced ${unplaced}, isolated [${isolated.join(', ')}]`);
    for (const s of systems) {
      const sn = v.nodes.filter((x) => x.systems.includes(s)).length;
      const se = v.edges.filter((x) => x.system === s).length;
      if (sn) console.log(`    ${s}: nodes ${sn}, connections ${se}`);
    }
  }
  for (const pr of problems) console.log(`  PROBLEM ${pr}`);
  problemCount += problems.length;
}
console.log(`\n${problemCount} problem(s)`);
process.exit(problemCount ? 1 : 0);
