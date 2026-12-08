import { describe, expect, it } from 'vitest';
import statusJson from '../../../docs/status.json';
import { loadExample, type ExampleKey } from '../app/examples';
import { REGISTRY } from '../app/registry';
import { buildReport } from '../app/report';
import { placeholderCards } from '../core/cards';
import { apply } from '../core/commands';
import { validateManifest, type Plugin } from '../core/plugin';
import { enabledPlugins, isStale, refreshStale, runAll, runPlugin, storeResult, withDependencies } from '../core/run';
import { isProjectScoped } from '../core/plugin';
import { trustWording } from '../core/status';
import { checkImports } from '../tools/checkImports';
import { M02 } from '../plugins/M02/manifest';

const EXAMPLES: ExampleKey[] = ['meko', 'hpAir', 'corvette'];

describe('AC-05 three-way plugin test', () => {
  // "Each alone" means the plugin with the plugins it declares it depends on, and nothing else.
  const sets: [string, Plugin[]][] = [
    ['all plugins', REGISTRY],
    ...REGISTRY.map((p): [string, Plugin[]] => [`${p.id} alone (with its dependencies)`, withDependencies(p.id, REGISTRY)]),
    ['no plugins', []],
  ];
  for (const [name, registry] of sets) {
    it(`${name}: registry, compute and report run on every example`, async () => {
      for (const key of EXAMPLES) {
        const base = loadExample(key);
        const p = await runAll({ ...base, enabledPlugins: registry.map((x) => x.id) }, registry);
        const expected = registry.reduce((n, x) => n + (isProjectScoped(x) ? 1 : p.variants.length), 0);
        expect(p.results).toHaveLength(expected);
        const report = buildReport(p, registry);
        expect(report.sections.every((s) => s.result && !s.result.stale)).toBe(true);
        expect(report.placeholders.length).toBe(statusJson.modules.length - 1 - registry.length);
      }
    });
  }
});

describe('AC-06 import rule', () => {
  const pluginSources = import.meta.glob('../plugins/**/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
  const badSources = import.meta.glob('./fixtures/bad/plugins/**/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
  const rel = (files: Record<string, string>, prefix: string) =>
    Object.fromEntries(Object.entries(files).map(([k, v]) => [k.replace(/^\.\.?\//, prefix), v]));

  it('real plugins import only core, model and their own folder', () => {
    expect(Object.keys(pluginSources).length).toBeGreaterThan(3);
    expect(checkImports(rel(pluginSources, ''))).toEqual([]);
  });
  it('a bad plugin fails and the offending imports are named', () => {
    const v = checkImports(rel(badSources, 'tests/'));
    expect(v.map((x) => x.specifier).sort()).toEqual(['../../ui/App', '../M02/compute', 'lodash']);
  });
});

describe('AC-07 placeholder cards', () => {
  it('one card per unbuilt module in status.json, with ID, name, question and stage', () => {
    const cards = placeholderCards(REGISTRY);
    const built = ['CORE', ...REGISTRY.map((p) => p.id)];
    const expected = statusJson.modules.filter((m) => !built.includes(m.id));
    expect(cards.map((c) => [c.id, c.name, c.stage])).toEqual(expected.map((m) => [m.id, m.name, m.stage]));
    expect(cards.map((c) => c.id)).toEqual(['M12', 'M13']);
    expect(cards[0]!.note).toBe('parked');
    // With only M01 and M02 built, M06's card shows its question.
    const m06 = placeholderCards(REGISTRY.filter((p) => ['M01', 'M02'].includes(p.id))).find((c) => c.id === 'M06')!;
    expect(m06.answers).toBe('Q5');
    expect(m06.question).toMatch(/boundary crossings/);
    expect(m06.note).toMatch(/not built/);
  });
});

describe('AC-08 provenance and staleness', () => {
  it('a result carries plugin, version, trust, settings and input hash, with the Experimental mark', async () => {
    const p = await runAll(loadExample('hpAir'), REGISTRY);
    const r = buildReport(p, REGISTRY).sections.find((s) => s.plugin.id === 'M02' && s.variant === 'A')!;
    expect(r.provenance).toMatchObject({ plugin: 'M02', pluginVersion: '0.2.0', experimental: true, settings: '{"gamma":1,"seed":1,"runs":50}', stale: false });
    expect(r.provenance!.trust).toBe('Experimental: no evidence yet');
    expect(r.provenance!.inputHash).toMatch(/^sha256:[0-9a-f]{64}$/);
    expect(trustWording('T2')).toBe('Verified against published results');
  });

  it('changing an edge it reads makes the result stale; changing a zone name (not read) does not', async () => {
    const base = loadExample('hpAir');
    const p = storeResult(base, await runPlugin(M02, base, 'A'));
    const result = p.results[0]!;
    expect(await isStale(result, p, REGISTRY)).toBe(false);

    const zoneRenamed = apply(p, { op: 'update', kind: 'zones', id: 'Z-FC', patch: { name: 'Renamed' } });
    if (!zoneRenamed.ok) throw new Error('rename failed');
    expect(await isStale(result, zoneRenamed.project, REGISTRY)).toBe(false);

    const edge = p.variants[0]!.edges[0]!;
    const rewired = apply(p, { op: 'update', kind: 'edges', variant: 'A', id: edge.id, patch: { to: 'CMP-S' } });
    if (!rewired.ok) throw new Error(JSON.stringify(rewired.errors));
    expect(await isStale(result, rewired.project, REGISTRY)).toBe(true);
    const refreshed = await refreshStale(rewired.project, REGISTRY);
    expect(refreshed.results[0]!.stale).toBe(true);
  });
});

describe('AC-10 analysis never changes the design', () => {
  it('plugins receive a frozen copy; the design is unchanged after running', async () => {
    const p = loadExample('meko');
    const before = structuredClone(p);
    await runAll(p, REGISTRY);
    expect(p).toEqual(before);
  });
  it('a plugin that tries to mutate its input throws', async () => {
    const vandal: Plugin = { ...M02, compute: (input) => { (input.nodes as unknown as { label: string }[])[0]!.label = 'x'; return null; } };
    await expect(runPlugin(vandal, loadExample('meko'), 'MEKO')).rejects.toThrow();
  });
});

describe('Contract v1 manifests (ADR-0010)', () => {
  it('registered plugins are valid', () => {
    for (const p of REGISTRY) expect(validateManifest(p)).toEqual([]);
  });
  it('refuses a wrong contract version, an unknown module and two answers', () => {
    expect(validateManifest({ ...(M02 as Plugin), contractVersion: 2 })).toHaveLength(1);
    expect(validateManifest({ ...(M02 as Plugin), id: 'M99' })).toHaveLength(1);
    expect(validateManifest({ ...(M02 as Plugin), answers: 'Q2, Q3' })).toHaveLength(1);
  });
  it('disabling a dependency cascades', () => {
    const child: Plugin = { ...(M02 as Plugin), id: 'M03', dependsOn: [{ plugin: 'M02', minTrust: null }] };
    const p = { ...loadExample('meko'), enabledPlugins: ['M03'] };
    const s = enabledPlugins(p, [M02 as Plugin, child]);
    expect(s.enabled).toEqual([]);
    expect(s.disabled.find((d) => d.plugin.id === 'M03')!.reason).toMatch(/needs M02, which is off/);
  });
});
