# Status: System_Network

Updated by `/handover` at the end of every session. Newest session at the top. Keep each session to about 15 lines; move detail into `DECISIONS.md`.

## 2026-12-09: Pilot 4.2, electrical example and line-up export (`main`)

- **Phase:** 1 Walking skeleton. No stage changes in `status.json`
- **Done:** INVENTED conventional-SSK electrical preset with its own terms and detail rules; "New ▾" menu; Export line-up (draw.io / SVG / DXF; schematic and to scale); ADR-0017
- **Gate:** root `npm run check` passes; pilot: 143 tests pass; headless Edge walkthrough clean
- **Next:** David opens the exports in diagrams.net / Inkscape / AutoCAD; says which drawing standard and symbols to follow; real electrical requirements (discrimination, voltage drop)
- **Blocked on:** David's review; a push to redeploy Pages

## 2026-12-08: Pilot 4.1, failure scenarios and ranking (branch `pilot/first-build`, merged to main)

- **Phase:** 1 Walking skeleton. No stage changes in `status.json`
- **Done:** answered "why does the basic spine win?"; G8 isolation valves; scenarios (isolated leak, compartment, side, equipment, supporting system); redundancy, flow, weight metrics; trade-off set and weighted score; scenario design rules; ADR-0016
- **Gate:** root `npm run check` passes; pilot: 126 tests pass; headless Edge walkthrough clean
- **Next:** David checks the dashboard; decides weights and real design requirements; considers double failures and pressure drop (not modelled)
- **Blocked on:** David's review

## 2026-12-08: Pilot 4, one concept tool for a single system (branch `pilot/first-build`)

- **Phase:** 1 Walking skeleton. No stage changes in `status.json`; pilot built without approvals at David's request
- **Done:** three steps (system and layout → options and rules → dashboard); equipment library with consumer specs driving generation rules (reducing stations, storage-only lines); design rules from templates discount options; detail rules can be added; dashboard with overview, matrix, KPIs, click-to-fail diagram, length breakdowns and analysis panels; detailed-model UI removed; ADR-0015, schema v4
- **Gate:** root `npm run check` passes; pilot: 106 tests pass, build 230 kB; headless Edge walkthrough clean
- **Next:** David tries the tour (`spikes/pilot-skeleton/README.md`); reviews pilot log P53–P65 and ADR-0015; replaces invented specs and rules with real HP air practice
- **Blocked on:** David's review; real HP air specs, detail rules and design requirements

## 2026-12-08: Pilot 3, concept-stage HP air explorer (branch `pilot/first-build`)

- **Phase:** 1 Walking skeleton. No stage changes in `status.json`; pilot built without approvals at David's request
- **Done:** David's feedback acted on: the Concept screen (profile layout → generated HP air options → trade-off chart, table, option on profile and plan, editable detail rules) is now the default; pilot 2 sits under "Detailed model"; schema v3 (ADR-0014) and a charter change proposal (ADR-0013)
- **Gate:** root `npm run check` passes; pilot: 102 tests pass, build 310 kB; headless Edge walkthrough clean
- **Next:** David tries the 5-minute tour (`spikes/pilot-skeleton/README.md`); decides on ADR-0013 and the topology set; replaces the invented detail rules and generator conventions with real practice
- **Blocked on:** David's review; real HP air detail rules

## 2026-12-08: Pilot 2, every active module (branch `pilot/first-build`)

- **Phase:** 1 Walking skeleton. No stage changes in `status.json`; pilot built without approvals at David's request
- **Done:** M02 full, M03–M11, M14 in `spikes/pilot-skeleton/`; schema v2 settings (ADR-0011) and project-scoped plugins (ADR-0012), both Proposed; UI with overlays, Compare and Library tabs, report by charter question, exports; walked through in Chrome
- **Gate:** root `npm run check` passes; pilot: 84 tests pass, build 270 kB
- **Next:** David tries the 10-minute tour in `spikes/pilot-skeleton/README.md`, reviews `docs/pilot-log.md` P23–P39, decides which modules are worth carrying forward
- **Blocked on:** David's review; real part rules (M07) and a real system for validation

## 2026-12-08: Pilot first build (branch `pilot/first-build`)

- **Phase:** 1 Walking skeleton. No stage changes in `status.json`; the pilot ran every step without approvals at David's request
- **Done:** S3 specs for CORE, M01, M02; ADR-0009/0010 (Proposed); `docs/gates/G1-build.md` drafted; pilot app in `spikes/pilot-skeleton/` (model, core, M01-lite, M02-lite, Preact UI, report); 35 tests covering AC-01 to AC-10
- **Gate:** root `npm run check` passes (check-gates phase 1); pilot `npm run check` passes. UI not exercised in a browser by Claude (extension not connected)
- **Next:** David runs M-01 (`spikes/pilot-skeleton/README.md`), reviews `docs/pilot-log.md` (P1–P22), signs G1-research and G1-build; then promote the pilot into `src/`
- **Blocked on:** David's review; open question 7 (waived for the pilot only)

## 2026-12-07: Research notes for CORE, M01, M02

- **Phase:** 1 Walking skeleton. CORE, M01 at S1; M02 at S0 (no stage changes yet)
- **Done:** BRIEF.md drafted (AC-01 to AC-11); full research notes for CORE, M01, M02 with red team and split test; M02 spike reproduced Rigterink Table 5.1; gate record drafted `docs/gates/G1-research.md`
- **Gate:** `npm run check` passes. G1-research awaits David; blocked by G0 condition 4 (literature review not yet read)
- **Next:** David reads the literature review (or waives), approves G1-research; then specs (S3), ADR-0009/0010, build-approval gate (S4)
- **Blocked on:** open question 7; David to delete untracked `spikes/m02-communities/`

## 2026-12-07: Gate G0 passed, Phase 1 started

- **Phase:** 1 Walking skeleton. CORE and M01 at S1, M02 at S0; no stage changes
- **Done:** G0 record `docs/gates/G0.md`; ADR-0001 to 0008 accepted; schema v1 in `docs/05-data-model-draft.md`; paper-test spike deleted
- **Gate:** `npm run check` passes, check-gates reports phase 1. David to sign the G0 approval line
- **Next:** draft `BRIEF.md` (milestone 1), then full research notes for CORE, M01, M02 (milestone 2)
- **Blocked on:** David's literature-review read before S2 (open question 7)

## 2026-12-07: G0 paper test (Phase 0)

- **Phase:** 0 Foundations. CORE and M01 at S1; no stage changes
- **Done:** baseline committed; all three paper-test networks (MEKO/radial from Fig. 5.8, corvette deck, HP air); spike checker confirms hand counts and diameters; findings F1–F11; draft ADR-0004 to 0008; provisional data dictionary; best-guess answers to open questions 2–6
- **Gate:** `npm run check` passes; G0 not yet run
- **Next:** `/gate-review G0` (charter and ADR-0001 to 0003 approved by David in chat, to be recorded there; ADR-0004 to 0008 and provisional answers for David's decision)
- **Blocked on:** nothing

## 2026-12-07: project created

- **Phase:** 0 (brief)
- **Done:** project created from App Standard (web-app profile)
- **Gate:** not yet run
- **Next:** David fills in `BRIEF.md`; then run the kickoff prompt (`/kickoff`)
- **Blocked on:** nothing
