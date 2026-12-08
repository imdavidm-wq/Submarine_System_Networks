# Decisions

One row per decision, newest at the bottom. A decision is anything a future reader might ask "why is it like this?" about: a dependency, a deviation from the brief, a trade-off, a rejected option.

| # | Date | Decision | Why | Alternatives rejected | Approved by |
|---|---|---|---|---|---|
| 1 | 2026-12-07 | Start from App Standard, web-app profile | Consistent tooling, gate and docs across all apps | Ad-hoc setup | David |
| 2 | 2026-12-07 | G0 corvette paper-test network is invented using Rigterink's Ch. 6 method, not a copy of Cougar-108 | The Cougar-108 passageway network is published only as an image and summary statistics; the test is of the data model, not of his numbers | Transcribing from the image (not readable yet; would still be approximate) | Proposed (David to confirm at G0) |
| 3 | 2026-12-07 | G0 submarine paper-test network is a simplified HP air system based on the published [Mukti2022] Table 5.9, with invented compartments | David chose HP air and delegated details; published basis keeps boat data out of the repo (rule 8) | A system sketch from David's own boat data | Proposed (David to confirm at G0) |
| 4 | 2026-12-07 | MEKO compartment, deck and side placement inferred from Rigterink's text (p.78); the radial network is left unplaced | The figure gives topology only; inventing placement for the radial network would be fabrication | Placing radial nodes by guess | Proposed (David to confirm at G0) |
| 5 | 2026-12-07 | Provisional data dictionary and answers to open questions 2–6 are Claude's best guesses | David asked for best guesses so G0 is not blocked | Waiting for David's input | Proposed (David to confirm at G0) |
| 6 | 2026-12-07 | Preact for the UI | Small (about 4 kB), React-like API; ADR-0009 | React (larger), plain DOM (hand-written rendering) | David (in chat, 2026-12-07) |
| 7 | 2026-12-07 | Pilot first build in `spikes/pilot-skeleton/` on branch `pilot/first-build`, with gates and open questions assumed (see `docs/pilot-log.md`) | David asked to see the model working and review all assumptions together; check-gates allows no code in `src/core` or `src/plugins` without his signature | Building in `src/` (blocked by check-gates rule 3); waiting for gate signatures | Proposed (pilot; David to review) |
| 8 | 2026-12-08 | graphology, graphology-communities-louvain and graphology-metrics (MIT) for M02 and M03, in the pilot | Reproduced Rigterink Table 5.1 in the M02 spike; seeded Louvain | Hand-written Louvain and betweenness (more to verify) | David (in chat, 2026-12-08) |
| 9 | 2026-12-08 | Pilot 2 builds every active module with invented rules, factors and dimensions where only David's knowledge would do, each labelled INVENTED (pilot log P23–P39) | David wants to judge quickly whether the tool is worthwhile | Waiting for real rules and data | Proposed (pilot; David to review) |
