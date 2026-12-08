import { describe, expect, it } from 'vitest';
import { parseProject, serialiseProject } from '../model/file';
import { canonicalJson } from '../model/canonical';
import { loadExample, type ExampleKey } from '../app/examples';

import v0Small from './fixtures/v0-small.json?raw';
import v1Expected from './fixtures/v1-small-expected.json?raw';
import v2Expected from './fixtures/v2-small-expected.json?raw';
import v3Expected from './fixtures/v3-small-expected.json?raw';
import v4Expected from './fixtures/v4-small-expected.json?raw';

const FIXTURES: Record<string, string> = { 'v0-small.json': v0Small, 'v1-small-expected.json': v1Expected, 'v2-small-expected.json': v2Expected, 'v3-small-expected.json': v3Expected, 'v4-small-expected.json': v4Expected };
const fixture = (name: string) => FIXTURES[name]!;

describe('AC-02 save and load round trip', () => {
  for (const key of ['meko', 'hpAir', 'corvette'] as ExampleKey[]) {
    it(`${key}: load → save → load gives an identical model`, () => {
      const original = loadExample(key);
      const r = parseProject(serialiseProject(original));
      expect(r.ok).toBe(true);
      if (r.ok) expect(r.project).toEqual(original);
    });
  }
});

describe('AC-03 bad files are refused with the fault named', () => {
  const good = fixture('v4-small-expected.json');
  const expectRefused = (text: string, path: string, words: RegExp) => {
    const r = parseProject(text);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.some((e) => e.path === path && words.test(e.message))).toBe(true);
  };
  it('not JSON', () => expectRefused('{ this is not json', '', /not a JSON file/));
  it('no schemaVersion', () => {
    const p = JSON.parse(good); delete p.schemaVersion;
    expectRefused(JSON.stringify(p), 'schemaVersion', /missing/);
  });
  it('future version', () => {
    const p = JSON.parse(good); p.schemaVersion = 99;
    expectRefused(JSON.stringify(p), 'schemaVersion', /newer than this app/);
  });
  it('unresolved reference', () => {
    const p = JSON.parse(good); p.variants[0].edges[0].to = 'M99';
    expectRefused(JSON.stringify(p), 'variants[0].edges[0].to', /unknown node "M99"/);
  });
});

describe('AC-04 old version migrates', () => {
  it('v1 fixture gains empty plugin settings (v1 → v2 → v3)', () => {
    const r = parseProject(fixture('v1-small-expected.json'));
    expect(r.ok && r.migratedFrom).toBe(1);
    expect(r.ok && r.project).toEqual(JSON.parse(fixture('v4-small-expected.json')));
  });
  it('v2 fixture migrates to v4 unchanged apart from the version', () => {
    const r = parseProject(fixture('v2-small-expected.json'));
    expect(r.ok && r.project).toEqual(JSON.parse(fixture('v4-small-expected.json')));
  });
  it('v0 fixture equals the hand-migrated current form, then round-trips', () => {
    const r = parseProject(fixture('v0-small.json'));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.migratedFrom).toBe(0);
    expect(r.project).toEqual(JSON.parse(fixture('v4-small-expected.json')));
    const again = parseProject(serialiseProject(r.project));
    expect(again.ok && again.project).toEqual(r.project);
  });
});

describe('canonical JSON', () => {
  it('sorts keys recursively and drops undefined', () => {
    expect(canonicalJson({ b: 1, a: { d: [1, 'x'], c: undefined, b: true } })).toBe('{"a":{"b":true,"d":[1,"x"]},"b":1}');
  });
});
