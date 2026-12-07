# Verification matrix

Every acceptance criterion in `BRIEF.md` maps to at least one check. A criterion with no check is not done. Module-level test cases and tolerances for later phases are in `docs/06-verification-plan.md`.

| AC | Check | Type | Independent basis (where the expected answer comes from) | Tolerance | Where | Status |
|---|---|---|---|---|---|---|
| AC-01 | MEKO and radial counts from M02-lite | integration test | [Rigterink2014] Table 5.1 by hand: 92/2 = 46, 32/2 = 16; Fig. 5.8 node labels 36 and 14 | Exact | `tests/` (planned) | not started |
| AC-02 | Save → load round trip of the three paper-test projects | unit test | The original file itself | Exact (deep equal) | `tests/` (planned) | not started |
| AC-03 | Bad-file cases: not JSON, no version, future version, unresolved reference | unit test | Hand-written bad fixtures, one fault each | Exact (load refused, message names fault) | `tests/` (planned) | not started |
| AC-04 | Old-version file migrates | unit test | Hand-written old-version fixture and its hand-migrated expected form | Exact | `tests/` (planned) | not started |
| AC-05 | Three-way plugin test (all, each alone, none) | integration test | Architecture §5 rule | All pass | `npm run check` (planned) | not started |
| AC-06 | Import rule for plugins | post-build check | Deliberately bad fixture plugin | Fails with import named | `scripts/check-imports.mjs` (planned) | not started |
| AC-07 | Placeholder cards match `docs/status.json` | unit test | `docs/status.json` module list | Exact | `tests/` (planned) | not started |
| AC-08 | Provenance fields shown; stale on design change | unit test | Architecture §4 field list | Exact | `tests/` (planned) | not started |
| AC-09 | M01-lite consistency checks on seeded errors | unit test | Hand list of seeded errors (paper-test lessons, findings F2–F10) | Exact (each once, no extras) | `tests/` (planned) | not started |
| AC-10 | Analysis plugin leaves design unchanged | unit test | Frozen design object | Exact | `tests/` (planned) | not started |
| AC-11 | End-to-end demo in the browser | manual step | M-01 below | — | M-01 | not started |

**Types:** unit test · integration test · post-build check · runtime audit · manual step (written as numbered steps someone else could follow).

**Verification vs validation.** Verification asks "did we build it right?" (the code solves the chosen model correctly; automated). Validation asks "did we build the right thing?" (the model or design suits the real use; evidence and judgement). Keep them in separate sections when both apply.

## Manual checks

Steps that cannot be automated (visual, device, third-party). Run before each release; record date and result.

| ID | Steps | Expected | Last run | Result |
|---|---|---|---|---|
| M-01 | 1. `npm run dev`, open the URL. 2. Create a new project. 3. Import the MEKO CSV (nodes, then edges). 4. Open the M02 panel. 5. Save the project file. 6. Reload the page and open the saved file. 7. Open the report. | Step 4: S-EL 36 nodes, 46 connections, marked Experimental. Step 6: same model and counts. Step 7: counts listed with plugin, version, trust and input hash. Placeholder cards visible for unbuilt modules throughout | — | — |
