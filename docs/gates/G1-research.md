# Gate record: G1-research

Gate: G1-research (Phase 1, research approval for the walking-skeleton modules)
Date: 2026-12-07 (drafted)
Modules: CORE, M01, M02
Decision: research approved (S2)

## What this gate was meant to show

That the CORE, M01 and M02 research notes are complete in handover format, with a red team and a split test, so the modules can move to S2 Researched. The stage table (`docs/04-roadmap-and-gates.md` §2) requires a "research note complete in handover format, with red-team section", signed off by David at a research gate.

## Evidence

| Module | Note | Key result | Open questions for David |
| --- | --- | --- | --- |
| CORE | `docs/modules/CORE.md` | Schema v1; hand-written validator; migrations; files by input and download; SHA-256 `inputHash` over canonical JSON of declared reads; contract v1 additions; trust wording after NASA CAS | 1 Save results in the file? 2 Save by download acceptable for Phase 1? |
| M01 | `docs/modules/M01.md` | Table and CSV first (backed by Mukti's effort data); six report-only checks; physical-order layout (Mukti §7.4); no DEXPI in the core | 1 Symbol set (Phase 3) 2 How system data is held today |
| M02 | `docs/modules/M02.md` | Spike reproduced Table 5.1 exactly (counts, density, diameter and betweenness under the ×2 convention; radial communities and Q). MEKO communities are seed-dependent (5–6, Q 0.598–0.621). Best-of-N seeded Louvain with spread. M02-lite needs no library | 1 Best-of-N or most frequent partition? 2 Show ×2 numbers by default? |

`npm run check` at commit `e186c8e`: check-gates OK (phase 1), 2 tests pass, build and check-dist pass. All three notes contain every heading check-gates requires (TASK … RED TEAM), plus SPLIT TEST.

## Checklist

- [x] What the gate was meant to show is shown, with evidence linked
- [ ] Acceptance tests or paper tests named and passed: not applicable at S2 (added at S3)
- [x] Research notes have all handover sections, including a red team
- [x] Charter questions still hold; no module answers a question outside Q1–Q6 (CORE infrastructure, M01 Q1, M02 Q2)
- [x] Split test applied where relevant, and recorded (all three: stays in the tool)
- [x] Core changes, if any, have decision records (none beyond ADR-0004 to 0008; contract v1 will be ADR-0010 at S3)
- [x] `npm run check` passes, including check-gates

## Blocking condition

**G0 condition 4 is not met:** David has not yet reviewed `docs/01-literature-review.md` (open question 7). G0 set this as a condition before these notes pass S2, because they build on it. This gate should not be approved until David has read it, or explicitly waives the condition in chat (to be recorded here).

## Changes to docs/status.json made with this gate

- CORE: stage S1 → S2
- M01: stage S1 → S2
- M02: stage S0 → S2

No trust changes (trust stays null until S5).

## Conditions or follow-ups

1. David's answers to the six open questions above feed the S3 specs. Where unanswered, the recommended option in each note is used.
2. `spikes/m02-communities/` (untracked) is to be deleted by David; its lesson is in `docs/modules/M02.md`. Claude may not run `rm -rf` under the project rules.

Approved by: (David to sign: replace this line with "Approved by: David")
