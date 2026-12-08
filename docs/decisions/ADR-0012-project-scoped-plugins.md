# ADR-0012: Project-scoped plugins (contract v1.1)

Status: Proposed (pilot, 2026-12-08; David to review)
Date: 2026-12-08

## Context

Contract v1 (ADR-0010) runs a plugin on one variant at a time. M04 (compare variants) and M08 (relative work content against a baseline) need every variant at once, plus their dependencies' results for every variant.

## Decision

- A manifest may declare `scope: 'project'` and provide `computeProject(input, settings, deps)` instead of `compute`.
- `input` holds the shared parts (vessel, systems, node types) once and each variant's declared parts under `variants[]`, deep-frozen as before.
- `deps[plugin][variantId]` holds each dependency's data per variant.
- The result is stored with `variant: "*"`. Its input hash covers every variant's projection and every dependency hash, so a change to any variant makes it stale.
- `contractVersion` stays 1. The field is optional and defaults to `'variant'`, so v1 plugins are unchanged.

## Consequences

- Cross-variant comparison stays inside the plugin contract, with provenance, rather than living in the UI.
- Any edit to any variant makes project-scoped results stale, which is correct but means they recompute often.

## Alternatives considered

- Comparing in the UI only: no provenance, and not testable through the contract.
