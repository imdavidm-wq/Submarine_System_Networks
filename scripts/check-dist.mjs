// Post-build checks on dist/: the last line of defence before anything is published.
// Run by `npm run check` after the build. Fails (exit 1) on errors, prints warnings.
// Adjust CONFIG for the project; record changes in DECISIONS.md.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, dirname, resolve, relative } from 'node:path';

const CONFIG = {
  dist: 'dist',
  // Text that must never reach a published page. Matched against visible text only.
  forbidden: [/\bTODO\b/, /\bFIXME\b/, /lorem ipsum/i, /\[to supply\]/i, /\[placeholder\]/i, /\bundefined\b/, /\bNaN\b/, /\[object Object\]/],
  // Text that is allowed but worth seeing (warn, not fail).
  warn: [/\(to confirm\)/i, /TO CONFIRM/],
  maxTotalKB: 5000,        // whole dist/ budget
  maxPageKB: 1500,         // any single HTML file
  allowExternalScripts: false, // offline / single-file apps: no <script src="https://…">
};

const errors = [];
const warnings = [];
const root = resolve(CONFIG.dist);
if (!existsSync(root)) { console.error(`check-dist: ${CONFIG.dist}/ not found. Run the build first.`); process.exit(1); }

const files = [];
(function walk(d) { for (const n of readdirSync(d)) { const p = join(d, n); statSync(p).isDirectory() ? walk(p) : files.push(p); } })(root);

const totalKB = files.reduce((s, f) => s + statSync(f).size, 0) / 1024;
if (totalKB > CONFIG.maxTotalKB) errors.push(`dist/ is ${totalKB.toFixed(0)} KB, over the ${CONFIG.maxTotalKB} KB budget`);

const html = files.filter(f => f.endsWith('.html'));
if (html.length === 0) errors.push('no HTML files in dist/');

const visibleText = s => s
  .replace(/<script[\s\S]*?<\/script>/gi, ' ')
  .replace(/<style[\s\S]*?<\/style>/gi, ' ')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;/g, ' ');

for (const f of html) {
  const rel = relative(root, f);
  const src = readFileSync(f, 'utf8');
  const kb = Buffer.byteLength(src) / 1024;
  if (kb > CONFIG.maxPageKB) errors.push(`${rel}: ${kb.toFixed(0)} KB, over the ${CONFIG.maxPageKB} KB page budget`);
  if (!/<title>[^<]+<\/title>/i.test(src)) errors.push(`${rel}: missing or empty <title>`);
  if (!/<html[^>]*\blang=/i.test(src)) errors.push(`${rel}: <html> has no lang attribute`);

  const text = visibleText(src);
  for (const re of CONFIG.forbidden) { const m = text.match(re); if (m) errors.push(`${rel}: forbidden text "${m[0]}"`); }
  for (const re of CONFIG.warn) { const m = text.match(re); if (m) warnings.push(`${rel}: "${m[0]}"`); }

  for (const m of src.matchAll(/<img\b[^>]*>/gi)) if (!/\balt=/i.test(m[0])) errors.push(`${rel}: <img> without alt: ${m[0].slice(0, 80)}`);

  if (!CONFIG.allowExternalScripts) for (const m of src.matchAll(/<script[^>]+src=["'](https?:)?\/\//gi)) errors.push(`${rel}: external script ${m[0].slice(0, 80)}`);

  // Internal links and assets must resolve to a file in dist/.
  for (const m of src.matchAll(/\b(?:href|src)=["']([^"'#?]+)/gi)) {
    const url = m[1];
    if (/^(https?:|mailto:|tel:|data:|javascript:|\/\/)/i.test(url)) continue;
    const target = url.startsWith('/') ? join(root, url) : join(dirname(f), url);
    const ok = existsSync(target) && (statSync(target).isFile() || existsSync(join(target, 'index.html')));
    if (!ok && !existsSync(target + '.html')) errors.push(`${rel}: broken link or asset "${url}"`);
  }
}

for (const w of warnings) console.warn(`warn  ${w}`);
for (const e of errors) console.error(`FAIL  ${e}`);
console.log(`check-dist: ${html.length} pages, ${totalKB.toFixed(0)} KB, ${errors.length} errors, ${warnings.length} warnings`);
process.exit(errors.length ? 1 : 0);
