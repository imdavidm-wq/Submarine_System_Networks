# Gate record: G1-build

Gate: G1-build (Phase 1, build approval for the walking-skeleton modules)
Date: 2026-12-07 (drafted during the pilot; see `docs/pilot-log.md`)
Modules: CORE, M01, M02
Decision: build approved (S4), proposed

## What this gate was meant to show

That CORE, M01-lite and M02-lite are specified (CONTRACT and ACCEPTANCE TESTS sections in their notes), and that core and contract decisions are recorded (ADR-0009, ADR-0010), so code may go into `src/core`, `src/plugins/M01` and `src/plugins/M02`.

## Evidence

| Item | Where |
| --- | --- |
| Specs | `docs/modules/CORE.md`, `M01.md`, `M02.md`: CONTRACT and ACCEPTANCE TESTS |
| Technology | `docs/decisions/ADR-0009-technology.md` (Proposed, pilot) |
| Plugin contract v1 | `docs/decisions/ADR-0010-plugin-contract-v1.md` (Proposed, pilot) |
| Pilot build against these specs | `spikes/pilot-skeleton/` on branch `pilot/first-build`, with its own test suite |
| Assumptions made without approval | `docs/pilot-log.md` |

## Checklist

- [ ] G1-research approved first (`docs/gates/G1-research.md`, still unsigned; blocked on G0 condition 4)
- [x] CONTRACT and ACCEPTANCE TESTS sections present for CORE, M01, M02
- [x] Each acceptance test maps to a `BRIEF.md` criterion (AC-01 to AC-10); AC-11 is manual check M-01
- [x] Core and contract decisions have ADRs (0009, 0010), status Proposed
- [ ] David has reviewed `docs/pilot-log.md`

## Changes to docs/status.json to make with this gate (not applied)

- CORE, M01, M02: stage S2 → S3 → S4 (after G1-research)
- No trust changes (trust stays null until S5)

## Conditions or follow-ups

1. After approval, move the pilot code from `spikes/pilot-skeleton/` into `src/model`, `src/core`, `src/plugins/M01`, `src/plugins/M02` and `src/ui`; move its tests to `tests/`; add Preact to the root `package.json`; add the three-way test and `scripts/check-imports.mjs` to `npm run check`.
2. Delete `spikes/pilot-skeleton/` and `spikes/m02-communities/` once promoted.

Approved by: (David to sign: replace this line with "Approved by: David")
