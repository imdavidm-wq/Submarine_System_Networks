# Pilot log: first build (first pass, David to review)

Started 2026-12-07 at David's request: "lets pretend that this is a pilot ... run through the first build of the model by going through each step without my approvals ... capture it and I will review altogether after the first build".

Everything below is an **assumption made to keep moving**. None of it is approved. Each line is for David to accept, change or reject at review.

## Where the pilot lives and why

| # | Assumption | Why | To undo or confirm |
|---|---|---|---|
| P1 | The pilot app is built in `spikes/pilot-skeleton/`, not in `src/` | `scripts/check-gates.mjs` rule 3 lets code into `src/core` and `src/plugins/<ID>` only with a gate record signed "Approved by: David", which Claude may never write, and the checker may not be weakened | After David signs `docs/gates/G1-research.md` and `docs/gates/G1-build.md`, move `model/`, `core/`, `plugins/` and `ui/` into `src/` (folder layout already mirrors it) |
| P2 | All pilot work is on branch `pilot/first-build`; `main` is untouched; nothing is pushed | David reviews it as one diff | Merge or discard the branch |
| P3 | `docs/status.json` is not changed; all modules stay at their current stages | Project rule 2 | Gate reviews |
| P4 | The pilot has its own `package.json` (preact, vite, vite-plugin-singlefile, typescript, vitest); the root `package.json` is unchanged | Keeps the root `npm run check` exactly as it was | Preact was approved by David on 2026-12-07; the others are already root dev dependencies |

## Gates treated as passed for the pilot only

| # | Assumption | Why |
|---|---|---|
| P5 | G1-research treated as passed; G0 condition 4 (David reads the literature review, open question 7) **waived for the pilot only** | David asked to proceed without approvals |
| P6 | S3 specs (CONTRACT, ACCEPTANCE TESTS) written for CORE, M01, M02 and treated as accepted | Same |
| P7 | ADR-0009 (technology) and ADR-0010 (plugin contract v1) written as "Proposed (pilot)" and followed by the code | Rule 6: contract decisions recorded before code |
| P8 | G1-build drafted with the approval line unsigned | Rule 2 |

## Answers assumed to the open questions in the research notes

| Note | Question | Assumed answer (the note's recommendation) |
|---|---|---|
| CORE | 1 Save results in the file? | Yes, saved with provenance, marked stale when inputs change |
| CORE | 2 Save by download acceptable? | Yes for Phase 1 |
| M01 | 1 Symbol set | None in Phase 1: plain shapes by node category |
| M01 | 2 How system data is held today | Unknown; CSV columns as in the M01 note |
| M02 | 1 Best-of-N or most frequent partition | Best-of-N with range (not used in M02-lite) |
| M02 | 2 Show ×2 numbers by default | No; only in verification output |

## Build-time assumptions

| # | Assumption | Why |
|---|---|---|
| P9 | The paper-test files in `docs/paper-test/` say `schemaVersion: 1` but use the pre-ADR-0005/0008 shape (`attrs.onBoundary`, `attrs.side`). The pilot loads them as **version 0** (the example loader sets `schemaVersion: 0` before migrating) | CORE conclusion 3 names them as the v0 fixture; editing the G0 evidence files was avoided |
| P10 | The validator rejects only structural faults (bad JSON, version, unknown references, unknown vocabulary). Modelling issues (C01–C06) are warnings from M01, never refusals | CORE conclusion 2, M01 conclusion 2. Note: C01 "unresolved reference" can therefore only be seen on data entered through the tables or CSV before it is applied; a file with one is refused by the core (AC-03) |
| P11 | Edits through the tables and CSV import apply even if they create C01–C06 warnings, but never if they would make the file structurally invalid (for example an edge to a missing node) | Validate-before-apply (CORE Q5); report-only checks (M01) |
| P12 | Trust for every pilot plugin is null (S0/S1 in `status.json`), so every result shows "Experimental: no evidence yet" | Trust comes from `status.json` only |
| P13 | The diagram uses zone `longitudinalOrder` with **forward on the left**; MEKO orientation is unknown (DECISIONS row 4), so its left/right is arbitrary | M01 conclusion 3 |
| P14 | Edge colours are by system; node shapes are by category (circle for most, square for switchboard and source, diamond for hull-valve and boundary-opening) | No symbol set yet (M01 open question 1) |
| P15 | `createdAt` is excluded from the save/load equality test only where the test recomputes results; saved files keep it | AC-02 compares the loaded model with the original file |

New entries are added at the bottom as the build goes.
| P16 | The v0 → v1 migration **drops system-level interfaces** (the HP air paper test had EL→HP and HP→HY), listing each drop in the "Opened" message. ADR-0007 says coupling is derived from shared nodes, and both were already shown by shared nodes | Found by the validator during the build; the alternative (refusing the paper-test files) would block the examples |
| P17 | CSV import **creates missing decks, systems and node types** and lists them. Systems get names from the data dictionary when the code is known (HP, LP, EL, HY, TB, PW); decks are ordered by first appearance | A new project must accept the MEKO CSV in one go (AC-11) |
| P18 | Nodes CSV accepts an optional **`category`** column (default `junction`, reported as assumed). Zones and boundaries CSV tables were added (`id,name,deck,longitudinalOrder,side` and `id,between,type`) | The M01 note listed only node and edge columns; without zones and boundaries C05 fires on every inter-zone connection |
| P19 | M01 runs as a plugin whose `compute` returns its check findings, so findings carry provenance; the Checks tab also shows them live | Simplest fit with contract v1 |
| P20 | Removing a node also removes its connections, and the app says which | Validate-before-apply would otherwise refuse every node removal |
| P21 | The UI was **not exercised in a browser by Claude** (the browser extension was not connected). The build compiles, the dev server serves every module, and all logic is covered by tests. Manual check M-01 is for David | Honest status |
| P22 | The import-rule check (AC-06) is a tested function in the pilot (`tools/checkImports.ts`), not yet `scripts/check-imports.mjs` in the root gate | Added to the root gate at promotion |
