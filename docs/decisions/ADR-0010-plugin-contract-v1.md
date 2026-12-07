# ADR-0010: Plugin contract v1

Status: Proposed (pilot, 2026-12-07; David to accept at G1-build)
Date: 2026-12-07

## Context

`docs/03-architecture.md` §3 defines the manifest. CORE research (conclusion 7) recommended four additions so that the contract can be versioned, analysis stays read-only (ADR-0002), and staleness is correct. Rule 6 requires a decision record before core code.

## Decision

A plugin is an object with this manifest. The core refuses a plugin with any field missing or invalid.

| Field | Type | Rule |
| --- | --- | --- |
| `contractVersion` | `1` | The core refuses any other value |
| `id`, `name`, `version` | strings | `id` must be a module in `docs/status.json`; `version` is semver |
| `kind` | `authoring` \| `analysis` \| `exchange` | |
| `answers` | `Q1`…`Q6` | Exactly one |
| `reads` | list of `vessel`, `systems`, `nodeTypes`, `nodes`, `edges`, `interfaces` | The core passes `compute()` a deep-frozen projection holding only these parts of the chosen variant |
| `dependsOn` | list of `{ plugin, minTrust }` | If a dependency is disabled, this plugin is disabled too, with the reason shown |
| `settings` | list of `{ key, label, type, default }` | Defaults fill missing values |
| `compute(input, settings, deps)` | pure function | Analysis only. Returns `data`; must not mutate its input; deterministic for the same inputs |
| `references` | list of keys in `docs/references.md` | |

Views and report sections are attached in the UI layer (`ui/`), keyed by plugin ID, so the plugin's logic stays testable without a DOM.

**Results.** The core wraps `data` as `{ plugin, pluginVersion, trust, variant, settings, inputHash, createdAt, stale, data }`. `inputHash` is `sha256:` + hex SHA-256 of canonical JSON (keys sorted, `JSON.stringify` numbers) of `{ reads: projection, settings, version, deps: [dependency inputHashes] }`. A result is stale when the recomputed hash differs.

**Registry.** A static list of compiled-in plugins. A project's `enabledPlugins` switches them on or off; disabling hides views and results but does not delete them.

**Trust.** Read from `docs/status.json` at build time, never from the manifest.

**Authoring plugins** change the design only through core commands (`addNode`, `updateNode`, `removeNode`, `addEdge`, `updateEdge`, `removeEdge`, `replaceVariantContent`), which validate the result before applying it.

## Consequences

- One contract version to maintain. Any change to the fields above needs a new ADR and `contractVersion: 2`.
- Analysis plugins physically cannot mutate the design: they only receive a frozen copy.
- Hash work grows with model size. Acceptable at concept-stage scale (CORE uncertainty).

## Alternatives considered

- Passing the whole project to `compute()`: breaks staleness precision and read-only enforcement.
- Runtime plugin loading: not needed; deferred (CORE conclusion 9).
