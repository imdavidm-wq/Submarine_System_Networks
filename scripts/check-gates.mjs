#!/usr/bin/env node
// Gate checker: enforces the research-before-build rules in docs/04-roadmap-and-gates.md §4.
// Usage: node scripts/check-gates.mjs [projectRoot]
// Exit code 0 = all rules pass, 1 = one or more rules broken, 2 = status file unreadable.

import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(process.argv[2] ?? '.');
const statusPath = join(root, 'docs', 'status.json');

const STAGE_ORDER = ['S0', 'S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7'];
const INACTIVE = ['parked', 'split', 'retired'];
const NOTE_SECTIONS = [
  'TASK', 'QUESTION', 'ESTABLISHED FACTS', 'ASSUMPTIONS', 'ANALYSIS',
  'UNCERTAINTIES', 'CONCLUSIONS', 'OPEN QUESTIONS', 'SOURCES', 'CONFIDENCE', 'RED TEAM',
];
const SPEC_SECTIONS = ['CONTRACT', 'ACCEPTANCE TESTS'];
const EXPECTED_TRUST = { S5: ['T0', 'T1'], S6: ['T2'], S7: ['T3'] };

function rank(stage) { return STAGE_ORDER.indexOf(stage); }

function hasCode(dir) {
  if (!existsSync(dir) || !statSync(dir).isDirectory()) return false;
  // A folder holding only a .gitkeep or README does not count as code.
  return readdirSync(dir, { recursive: true }).some(
    (f) => typeof f === 'string' && /\.(ts|tsx|js|jsx|mjs|cjs|json)$/i.test(f),
  );
}

function headings(text) {
  return new Set(
    text.split('\n')
      .filter((l) => /^#{1,4}\s/.test(l))
      .map((l) => l.replace(/^#{1,4}\s+/, '').trim().toUpperCase()),
  );
}

function gateApproves(id) {
  const dir = join(root, 'docs', 'gates');
  if (!existsSync(dir)) return false;
  return readdirSync(dir)
    .filter((f) => f.endsWith('.md'))
    .some((f) => {
      const t = readFileSync(join(dir, f), 'utf8');
      const namesModule = new RegExp(`^Modules?:.*\\b${id}\\b`, 'mi').test(t);
      const approved = /^Approved by:\s*David\b/mi.test(t);
      const buildApproval = /^Decision:.*\b(build approved|S4)\b/mi.test(t);
      return namesModule && approved && buildApproval;
    });
}

let status;
try {
  status = JSON.parse(readFileSync(statusPath, 'utf8'));
} catch (e) {
  console.error(`check-gates: cannot read ${statusPath}: ${e.message}`);
  process.exit(2);
}

const phase = Number(status.programmePhase);
const problems = [];
const notes = [];

for (const m of status.modules) {
  const { id, stage, plannedPhase, trust, codePath } = m;
  const codeDir = join(root, codePath);
  const notePath = join(root, 'docs', 'modules', `${id}.md`);
  const r = rank(stage);

  if (!INACTIVE.includes(stage) && r === -1) {
    problems.push(`${id}: unknown stage "${stage}"`);
    continue;
  }

  // Rule 5: parked/split/retired modules must not have code.
  if (INACTIVE.includes(stage)) {
    if (hasCode(codeDir)) problems.push(`${id}: is ${stage} but has code in ${codePath}`);
    continue;
  }

  // Rule 1: no code before build approval (S4).
  if (hasCode(codeDir) && r < rank('S4')) {
    problems.push(`${id}: code exists in ${codePath} but stage is ${stage} (needs S4 Build approved). Move experiments to spikes/.`);
  }

  // Rule 2: research note complete from S2.
  if (r >= rank('S2')) {
    if (!existsSync(notePath)) {
      problems.push(`${id}: stage ${stage} needs research note docs/modules/${id}.md`);
    } else {
      const h = headings(readFileSync(notePath, 'utf8'));
      const missing = NOTE_SECTIONS.filter((s) => ![...h].some((x) => x.startsWith(s)));
      if (missing.length) problems.push(`${id}: research note missing sections: ${missing.join(', ')}`);
      if (r >= rank('S3')) {
        const missingSpec = SPEC_SECTIONS.filter((s) => ![...h].some((x) => x.startsWith(s)));
        if (missingSpec.length) problems.push(`${id}: stage ${stage} needs spec sections: ${missingSpec.join(', ')}`);
      }
    }
  }

  // Rule 3: gate record for build approval from S4.
  if (r >= rank('S4') && !gateApproves(id)) {
    problems.push(`${id}: stage ${stage} needs a gate record in docs/gates/ with "Module: ${id}", "Decision: build approved" and "Approved by: David"`);
  }

  // Rule 4: no jumping ahead of the programme phase.
  if (r > rank('S3') && phase < plannedPhase) {
    problems.push(`${id}: stage ${stage} is beyond S3 but the programme is in phase ${phase} and ${id} is planned for phase ${plannedPhase}`);
  }

  // Rule 6: trust matches stage.
  const expected = EXPECTED_TRUST[stage];
  if (expected && !expected.includes(trust)) {
    problems.push(`${id}: stage ${stage} expects trust ${expected.join(' or ')}, found ${trust}`);
  }
  if (!expected && trust !== null && trust !== undefined) {
    problems.push(`${id}: stage ${stage} should have no trust level yet, found ${trust}`);
  }

  if (r >= rank('S5')) notes.push(`${id} ${stage} ${trust}`);
}

// Code in src/plugins for a module that isn't listed at all.
const pluginsDir = join(root, 'src', 'plugins');
if (existsSync(pluginsDir)) {
  const known = new Set(status.modules.map((m) => m.id));
  for (const d of readdirSync(pluginsDir)) {
    if (statSync(join(pluginsDir, d)).isDirectory() && !known.has(d) && hasCode(join(pluginsDir, d))) {
      problems.push(`${d}: code in src/plugins/${d} but no module "${d}" in docs/status.json`);
    }
  }
}

if (problems.length) {
  console.error(`check-gates: ${problems.length} problem(s) (programme phase ${phase}):`);
  for (const p of problems) console.error(`  ✗ ${p}`);
  console.error('See docs/04-roadmap-and-gates.md §4. Do not work around these: raise a gate review instead.');
  process.exit(1);
}

console.log(`check-gates: OK (programme phase ${phase}: ${status.phases?.[phase] ?? ''})` +
  (notes.length ? `\n  Built modules: ${notes.join('; ')}` : ''));
