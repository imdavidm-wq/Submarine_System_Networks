// Import rule (rule 5, AC-06): plugin code may import only from core/, model/ and its own folder.
// Approved third-party packages (DECISIONS.md) are allowed; other packages are not.
// Pure function over { path: source text } so it can be tested on a deliberately bad fixture.

export const APPROVED_PACKAGES = ['graphology', 'graphology-communities-louvain', 'graphology-metrics'];
const approved = (spec: string) => APPROVED_PACKAGES.some((p) => spec === p || spec.startsWith(`${p}/`));

export interface ImportViolation { file: string; specifier: string; reason: string }

function normalise(parts: string[]): string {
  const out: string[] = [];
  for (const p of parts) {
    if (p === '' || p === '.') continue;
    if (p === '..') out.pop(); else out.push(p);
  }
  return out.join('/');
}

const IMPORT_RE = /(?:import|export)\s[^'"]*?from\s*['"]([^'"]+)['"]|import\s*\(\s*['"]([^'"]+)['"]\s*\)|import\s+['"]([^'"]+)['"]/g;

/** files: paths relative to the pilot root, e.g. "plugins/M02/compute.ts". */
export function checkImports(files: Record<string, string>): ImportViolation[] {
  const out: ImportViolation[] = [];
  for (const [file, text] of Object.entries(files)) {
    const m = /^(?:.*\/)?plugins\/([^/]+)\//.exec(file);
    if (!m) continue;
    const root = file.slice(0, file.indexOf(`plugins/${m[1]}/`));
    const own = `${root}plugins/${m[1]}/`;
    const dir = file.split('/').slice(0, -1);
    for (const match of text.matchAll(IMPORT_RE)) {
      const spec = match[1] ?? match[2] ?? match[3]!;
      if (!spec.startsWith('.')) {
        if (!approved(spec)) out.push({ file, specifier: spec, reason: 'only approved packages may be used in plugins' });
        continue;
      }
      const target = normalise([...dir, ...spec.split('/')]);
      const ok = [`${root}core/`, `${root}model/`, own].some((prefix) => `${target}/`.startsWith(prefix) || target.startsWith(prefix));
      if (!ok) out.push({ file, specifier: spec, reason: 'plugins may import only from core/, model/ or their own folder' });
    }
  }
  return out;
}
