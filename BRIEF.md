# Brief: System_Network (Systems Workbench)

Drafted by Claude on 2026-12-07 at David's request, from `docs/00-charter.md` and `docs/04-roadmap-and-gates.md`. **David owns this file:** edit freely. Only David changes the acceptance criteria. The charter remains the authority on purpose, questions Q1–Q6 and anti-goals; this brief turns it into checkable criteria for the current phase.

## 1. Problem

At submarine concept stage, distributed systems (HP air, power, hydraulics, trim) are drawn as line diagrams, but nobody can quickly see how many parts, boundary crossings and cross-system interactions each choice of system style creates. Those consequences show up late, in detailed design, when changing the style is expensive.

## 2. Users

| User | What they need to do | How often | Skill level |
|---|---|---|---|
| David (specialist consultant) | Capture systems, compare styles, explain the trade-offs to a client | Per study, several sessions | Expert in the domain, comfortable with the tool's methods |
| Concept-team systems engineer or naval architect | Enter a line diagram with zone tags; read structure and crossing results | Occasional, per design iteration | Expert in the domain, new to network methods |

Not for: detailed designers, cost estimators who need absolute figures, or survivability assessors (charter).

## 3. Goals

1. An engineer can turn a line diagram they already have into a checked network model in under an hour (charter success measure).
2. Every number the tool reports can be traced to its plugin, version, trust level, settings and inputs.
3. Methods are added one at a time, each switchable and each showing its evidence level, without destabilising the rest.
4. **Phase 1 goal:** the whole tool works end to end on the real architecture, with every future module visible as an honest placeholder.

## 4. Non-goals

- Sizing the submarine, weight or trim balance, or displacement prediction.
- Replacing CAD, routing or detailed design tools; becoming an MBSE tool.
- Absolute cost estimates without calibration.
- Storing classified, company-sensitive or real boat data in the app or repository.
- **Phase 1 specifically:** no real analysis beyond counts, no drawing tools, no rules (roadmap §3).

## 5. Acceptance criteria (Phase 1: walking skeleton)

Expected values come from an independent source, never from running the code.

| ID | Given / When / Then | How it is checked | Priority |
|---|---|---|---|
| AC-01 | Given the MEKO and radial networks from [Rigterink2014] Fig. 5.8 entered through M01-lite, when M02-lite runs, then it reports 36 nodes / 46 connections (MEKO) and 14 / 16 (radial) | Integration test; basis: Table 5.1 by hand (Edges = 2 × connections) | Must |
| AC-02 | Given any of the three paper-test projects, when it is saved and loaded, then the loaded model is identical to the original | Unit test (deep equality) | Must |
| AC-03 | Given a bad file (not JSON, no `schemaVersion`, a future version, or an unresolved reference), when it is opened, then nothing is loaded and the error names the problem and its location | Unit tests, one per case | Must |
| AC-04 | Given a file with an older `schemaVersion`, when it is opened, then it is migrated to the current version and passes AC-02 afterwards | Unit test with a hand-written old-version fixture | Must |
| AC-05 | Given the plugin set, when the test suite runs with all plugins on, with each plugin alone with the core, and with no plugins, then all three pass | Test matrix in `npm run check`, so in CI | Must |
| AC-06 | Given a plugin that imports from another plugin or from outside `src/core` and `src/model`, when `npm run check` runs, then it fails and names the import | Script test with a deliberately bad fixture | Must |
| AC-07 | Given `docs/status.json`, when the app opens, then every module not yet built shows a card with its ID, name, charter question, stage and "not built" | Unit test of the card list against `status.json` | Must |
| AC-08 | Given a computed result, when it is shown in the app or the report, then it shows plugin, version, trust (with an "Experimental" mark below T2), settings and input hash; and when the design changes, then the result is marked stale | Unit tests | Must |
| AC-09 | Given a fixture with one seeded error of each kind (unresolved reference, node not in its edge's system, deck/zone mismatch, isolated node, edge between non-adjacent zones with no `via`), when M01-lite checks it, then each error is flagged once and nothing else is | Unit test; seeded errors listed by hand | Must |
| AC-10 | Given an analysis plugin, when it computes, then the design model is unchanged | Unit test on a frozen design | Must |
| AC-11 | Given a new project in the browser, when the MEKO network is entered by CSV, then counts and a diagram appear, and the project can be saved, reloaded and reported | Manual check M-01 in `docs/VERIFICATION.md` | Must |

Criteria for later phases live in `docs/06-verification-plan.md` and are added here as each phase starts.

## 6. Constraints

- **Where it runs:** in the browser, as a single `dist/index.html` (Vite single-file). It can be hosted on GitHub Pages; deployment is David's action, never Claude's.
- **Who edits content:** engineers edit their own local project files; only David changes the repository's docs and gates.
- **Data and privacy:** projects are local `.workbench.json` files (git-ignored). The repository holds only published or invented examples. Repository visibility (public or private) is to be confirmed by David.
- **Budget for dependencies:** as few as possible, each approved in `DECISIONS.md`. Approved so far: Preact (UI). The graph library is decided in M02 research.
- **Process:** research before build (ADR-0003); `scripts/check-gates.mjs` must pass.

## 7. Done means

Phase 1 milestones, each ending in something David can see or run:

1. Research notes for CORE, M01 and M02 approved (S2), then specified and build-approved (S3, S4).
2. Model and file handling: open, save, migrate, with tests (AC-02 to AC-04).
3. Core: plugin registry, results with provenance, trust and staleness (AC-05, AC-08, AC-10).
4. UI shell with placeholder cards (AC-07).
5. M01-lite: table and CSV entry, consistency checks, plain diagram (AC-09).
6. M02-lite: counts per system (AC-01).
7. Report, import-rule check, three-way test in CI (AC-05, AC-06), then the manual demo (AC-11) and Gate G1.

## 8. Known unknowns

- David has not yet reviewed the literature review (open question 7).
- Whether the GitHub repository is public or private (affects what may ever be committed as an example).
- The CSV column layout engineers would actually paste from their tools (M01 research).
- Whether Rigterink's community results (Table 5.1) can be reproduced at all (M02 research; not needed for Phase 1).
