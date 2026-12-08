# ADR-0011: Per-project plugin settings (schema v2)

Status: Proposed (pilot, 2026-12-08; David to review)
Date: 2026-12-08

## Context

Rule 10 requires randomised methods to take their seed from settings, and M02 (γ, seed, runs), M03 (α, β), M07 (part rules), M08 (weights) and M11 (dimensions) all have values an engineer must be able to change and see recorded. Schema v1 had nowhere to keep them, so every run used manifest defaults.

## Decision

- Add `project.pluginSettings: { [pluginId]: { [key]: value } }` (schema v2). Migration v1 → v2 adds `{}`.
- The core merges a project's settings over the manifest defaults. The merged settings are hashed into `inputHash` and stored with each result, so changing a setting makes the result stale.
- A setting type `json` holds tables (rules, weights).

## Consequences

- Settings travel with the project file and appear in every report line.
- Rule tables live in the project file, not the repository, which keeps company rules out of the public repository (rule 8).

## Alternatives considered

- Settings in browser storage: lost between machines, and not in provenance.
- Rules as design data: they are method inputs, not design, and would blur ADR-0002.
