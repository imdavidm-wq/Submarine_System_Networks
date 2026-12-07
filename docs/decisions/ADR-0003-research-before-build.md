# ADR-0003: Research before build, enforced by the build

Status: Accepted (G0, 2026-12-07)
Date: 2026-12-06

## Context

You have noticed a habit of jumping from a phased plan straight to the final build. That works on simple apps but is risky here: complex systems that work evolve from simple systems that worked [Gall1975].

## Decision

- Every module follows the stages S0–S7 in `docs/04-roadmap-and-gates.md`.
- Module stages and the programme phase are recorded in `docs/status.json`.
- `scripts/check-gates.mjs` runs in `npm run check` and CI, and fails the build if code appears before build approval, if a module advances beyond its phase, or if research notes or gate records are missing.
- Only you approve gates. Claude Code never writes the "Approved by: David" line.
- Two release valves: the Phase 1 walking skeleton shows the whole tool end to end early [Cockburn]; `spikes/` allows throwaway experiments outside `src/`.

## Consequences

- Slower start, faster finish: problems in the data model or methods surface before they are built on.
- The rules are visible and automatic, so Claude Code cannot quietly drift ahead either.
