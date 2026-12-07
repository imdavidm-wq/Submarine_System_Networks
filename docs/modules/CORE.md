# CORE research note: Shared model, files, registry, provenance

Module: CORE
Stage: S1 Researching (note complete, ready for S2 review)
Answers: (infrastructure for Q1–Q6)
Planned phase: 1
Process: Researcher → Analyst → Red team → Writer (see .claude/commands/research-module.md)
Date: 2026-12-07

Evidence tags: **[E]** established (read in source), **[A]** abstract or secondary only, **[I]** inference.

## TASK

Hold the shared design model, load and save local project files with a schema version and migrations, register plugins through a versioned contract, store plugin results with provenance, and show each plugin's trust level. Nothing else: no analysis, rules or engineering judgement (module catalogue).

## QUESTION

1. Data dictionary: which system codes, node types and boundary types are needed for the first systems?
2. Does the draft model hold the three Phase 0 paper-test networks without new fields?
3. How should variants share node IDs so comparisons (M04) can match nodes?
4. How is staleness detected (input hashing) and shown?
5. What does the plugin contract need beyond `docs/03-architecture.md` §3 for the walking skeleton?
6. How are files opened, validated, migrated and saved in a single-file browser app?
7. How is trust shown so that it informs rather than reassures?

## ESTABLISHED FACTS

- **F1.** LEAPS is a ship-design data repository that keeps all of a ship's information in a single file format, readable by many Navy design and analysis tools [E] [Patterson2022 §1.1].
- **F2.** Objects in LEAPS that follow defined properties, identifiers and semantics are "FOCUS compliant". The product metamodel is what lets data from one tool be used by another [E] [Patterson2022 §1.2].
- **F3.** Integrating S3D fully with LEAPS still needed many new component types and properties to be created for FOCUS compliance [E] [Patterson2022 §7.3.3].
- **F4.** Building S3D templates is tedious and time-consuming [E] [Patterson2022 §7.2.3].
- **F5.** Connecting S3D to LEAPS ran into these problems: vocabularies did not map cleanly, some concepts had no equivalent, pipe and cable lengths were awkward to store, and units were handled differently. A translator was built first. LEAPS's object model is kept backward compatible [A] [Chalfant2014, as recorded in `docs/01-literature-review.md`; the source refused download in this session and was not re-read].
- **F6.** In a plugin architecture the core owns stable extension-point contracts, and plugins implement them and register. The extension API becomes a public product whose compatibility must be maintained, and a breaking change strands plugins [E] [arc42-plugin].
- **F7.** NASA's Credibility Assessment Scale does not claim to measure credibility. It presents the evidence behind M&S results to the decision maker, alongside the best estimate. Levels must be climbed in order: level 1 must be met before level 2 [E] [Babula2009].
- **F8.** The JSON Canonicalization Scheme (RFC 8785) gives a hashable form of JSON: object properties sorted recursively by UTF-16 code units, and numbers serialised as ECMAScript does [E] [RFC8785].
- **F9.** `SubtleCrypto.digest()` supports SHA-256, is asynchronous, and works only in secure contexts. `file://` pages and `http://localhost` count as secure contexts [E] [MDN-digest; MDN-secure].
- **F10.** The project's stack rule for saved files: a `schemaVersion`, validation on load with a clear error, migration of old versions, and round-trip, bad-file and old-version tests [E] [`docs/STACK.md`].
- **F11.** Paper-test results (`docs/paper-test/findings.md`):
  - [E] Rigterink's "Edges" counts each connection twice. Table 5.1 (92/(36×35) = 0.073; 32/(14×13) = 0.176) and Table 6.1 (194/(74×73) = 0.0359) reproduce the published densities only on that reading [Rigterink2014].
  - [I] His published diameters (26, 8) are likewise twice the hand-counted diameters in links (13, 4).
  - [E] Passageway networks weight edges by length in metres [Rigterink2014 §6.1.1].
- **F12.** A published submarine HP air network has 44 nodes, and the case study as a whole has more than 200 DS3 entities [E] [Mukti2022 §5.5, §7]. This gives the expected scale of one project.

## ASSUMPTIONS

- **A1.** A project holds at most a few thousand nodes per variant and a handful of variants. Whole-variant hashing and full-copy variants are therefore cheap enough in a browser. Risk: low, given F12.
- **A2.** One user edits a file at a time; there is no concurrent editing or merge.
- **A3.** Users run a current Chromium-based browser or Firefox.
- **A4.** All plugins are compiled into the build. No third-party plugins are loaded at run time. This keeps security and versioning simple (F6 risks).

## ANALYSIS

**Q1 Data dictionary.** Settled at G0: `docs/data-dictionary-draft.md` (ADR-0004), versioned with `schemaVersion`. This follows the LEAPS lesson that vocabulary must be agreed before tools depend on it (F2, F3, F5) [I].

**Q2 Paper test.** All three networks were written. No new entities were needed, but field-level gaps appeared, and ADR-0004 to 0008 fixed them in schema v1 [I]. A throwaway checker (since deleted) confirmed the hand counts. The lesson for the core is that reference resolution and deck/zone consistency must be checked from day one, so these belong in the core validator, not only in M01 [I].

**Q3 Variant identity.**
- Recommended:
  - node IDs are stable across variants and matched by ID;
  - edges are matched by `(system, unordered {from, to})` for undirected edges and `(system, from, to)` for directed ones, not by edge ID, because the paper test showed an edge ID being reused with a changed endpoint (findings F7);
  - edge IDs are kept for reference only [I].
- Variants that share no node identity (MEKO vs radial, findings F11) are still allowed, but M04 must report "no matched nodes", not a diff [I].

**Q4 Staleness.**
- Recommended: `inputHash` = SHA-256 (F9) of the RFC 8785 canonical JSON (F8) of an object containing:
  - the **projection** of the variant onto the plugin's declared `reads`;
  - the plugin's settings;
  - its version;
  - the `inputHash` of each dependency result.
- A result is stale when its stored hash differs from the hash recomputed from the current design.
- Canonicalisation needs only key sorting, because `JSON.stringify` already serialises numbers the way JCS requires (F8), so no dependency is needed [I].
- Alternative rejected: a revision counter. It is lost across save and load, and it invalidates every result on any edit.

**Q5 Contract.**
- The architecture §3 manifest is enough, with four additions [I]:
  - **`contractVersion`:** F6 makes the contract a maintained product, so plugins must state which version they implement and the core refuses unknown ones;
  - **typed `reads`** (a list of model parts, such as `nodes`, `edges`, `zones`, `boundaries`): the core passes `compute()` only that projection, deep-frozen. This enforces both "analysis never modifies design" (ADR-0002) and correct staleness (Q4);
  - **a static registry:** one file lists the compiled-in plugins (A4). "Switching off" is a per-project `enabledPlugins` flag, not unloading;
  - **dependency handling:** when a plugin is disabled, plugins that depend on it are disabled too, with the reason shown (architecture §2).
- Authoring plugins (M01) write through core commands that validate before they apply. **Undo is deferred** to Phase 3 (full M01); the skeleton only needs validated add, edit and remove [I].

**Q6 Files.**
- Open through a file input, and save through a downloaded Blob. Both work from `file://` and on GitHub Pages (A3). The File System Access API (save in place) is Chromium-only and is deferred [I].
- Validation is a hand-written TypeScript validator returning path-specific errors (for example `variants[0].edges[12].to: unknown node "M37"`) [I]:
  - the hard checks (cross-references, `boundary` zone membership, deck consistency) are not expressible in plain JSON Schema;
  - a schema library (ajv) would add a dependency and still need custom code.
- Migrations are an ordered list of pure functions `vN → vN+1`. Files newer than the app are refused (F10).
- Schema v1 is the first released version. The paper-test files, written before ADR-0004 to 0008, act as the "v0" fixture for the first migration test (`attrs.onBoundary` → `boundary`; `attrs.side` → `side`) [I].

**Q7 Trust display.**
- Trust comes only from `docs/status.json`, imported at build time. A plugin cannot set its own trust (architecture §3).
- Following F7, the badge states the evidence level ("Experimental: no evidence yet" / "hand-checked" / "Verified against published results" / "Validated on a real system"), not a quality score.
- Results below T2 carry the Experimental mark in every view and report line [I].

## UNCERTAINTIES

- [Chalfant2014] was not re-read this session (F5 is [A]). The conclusions use only its general lesson about vocabulary and compatibility, which [Patterson2022] supports independently (F2–F4).
- Scale (A1) is unproven above a few hundred nodes. If a real project reaches tens of thousands of nodes, whole-variant hashing may need incremental hashing.
- Whether results should be saved in the project file or always recomputed (see OPEN QUESTIONS 1).
- MEKO compartment placement is inferred (findings). This does not affect CORE.

## CONCLUSIONS

1. **Schema v1** as in `docs/05-data-model-draft.md`, with vocabularies from `docs/data-dictionary-draft.md`, both versioned by `schemaVersion` (Q1, Q2; F2, F5).
2. **Validator:** hand-written in `src/model/`, covering structure, cross-references and placement consistency, with path-specific errors. No schema library (Q6; F10).
3. **Migrations:** ordered pure functions; future versions refused; the paper-test format is the first old-version fixture (Q6; F10).
4. **Files:** open by file input, save by download; no server; works from `file://` (Q6; F9).
5. **Variant matching:** node IDs stable; edges matched by system and endpoints (Q3; findings F7, F11).
6. **Staleness:** `inputHash` = SHA-256 over RFC 8785-style canonical JSON of the declared-reads projection, settings, plugin version and dependency hashes (Q4; F8, F9).
7. **Contract v1:** architecture §3 plus `contractVersion`, typed `reads` with a frozen projection, a static registry, per-project enable flags, and dependency cascade. Recorded in ADR-0010 before code (Q5; F6).
8. **Trust:** from `status.json` only, shown as evidence wording with an Experimental mark below T2 (Q7; F7).
9. **Deferred:** undo/redo, save-in-place, runtime plugin loading, incremental hashing.

## OPEN QUESTIONS

1. Should computed results be saved inside the project file (so a report can be reproduced offline and staleness shown), or always recomputed on open? **Recommended: save them**, marked stale when inputs change.
2. Is save-by-download (a new file each time, not overwriting in place) acceptable for Phase 1?

## SOURCES

| Key | What was read |
| --- | --- |
| [Patterson2022] | Part: §1.1, §1.2, §7.2, §7.3.3 (local copy) |
| [Chalfant2014] | Not re-read (download refused, HTTP 403); claims carried from the literature review as [A] |
| [arc42-plugin] | Full (web page, 2026-12-07) |
| [Babula2009] | Part: introduction and worked example (local copy) |
| [RFC8785] | Part: abstract, sorting and number rules (new) |
| [MDN-digest], [MDN-secure] | Full (web pages, 2026-12-07) (new) |
| [Rigterink2014] | Part: Ch. 5.1.4, Table 5.1, Fig. 5.8, §6.1.1, Table 6.1 |
| [Mukti2022] | Part: §5.5, Table 5.9, §7 |

## CONFIDENCE

| Conclusion | Confidence | Why |
| --- | --- | --- |
| 1 Schema v1 | High | Tested by hand on three networks, including two published ones |
| 2 Hand-written validator | Medium–high | Cross-reference checks need custom code anyway; risk of drift from types (see red team) |
| 3 Migrations | High | Standard pattern; required by the project stack rule |
| 4 Files by input and download | High | Works in every target browser and from `file://` |
| 5 Variant matching | Medium | Based on one paper-test case; M04 research may refine it |
| 6 Staleness hashing | High | Established algorithms (F8, F9); projection makes it precise |
| 7 Contract v1 | Medium–high | Follows the pattern's known risks (F6); proven only once plugins exist |
| 8 Trust display | Medium | Wording follows Babula; user reaction untested |

## RED TEAM

*Written as a separate pass, challenging the sections above as a sceptical naval architect and software engineer would.*

1. **Challenge:** "Hashing the declared `reads` assumes the plugin declares them correctly. A plugin that reads `zones` without declaring it will show fresh results that are actually stale. That is a silent, misleading number."
   **Response:** accepted as the main risk. Mitigation is built into conclusion 7: `compute()` receives only the projection of its declared `reads`, so undeclared data is not available to it at all. A wrong declaration then fails loudly (missing data) instead of silently going stale. A unit test per plugin will assert that its result is unchanged when undeclared parts of the model change.
2. **Challenge:** "A static registry contradicts 'switchable plugins'. You can't remove a broken plugin without rebuilding."
   **Response:** the charter asks for plugins that can be switched off per project, not hot-loaded. The three-way CI test (all, each alone, none) is the guard that a plugin can be disabled without breaking anything. Runtime loading would bring F6's supply-chain risks with no user benefit for a one-person tool.
3. **Challenge:** "A hand-written validator will drift from the TypeScript types. Ajv with a JSON Schema at least generates one from the other."
   **Response:** partly accepted. Types and validator live in one module, and the round-trip and bad-file tests (AC-02, AC-03) run against every fixture. If drift appears, revisit at R1. Ajv would still not cover cross-references, the checks that matter most.
4. **Challenge:** "Saving results in the file means a stale number can travel to a client in a report."
   **Response:** the report shows staleness on every result line and greys it out, the same rule as in the app (architecture §4). Open question 1 lets David decide.
5. **Challenge:** "The core is growing into a framework: registry, cascade, hashing, migrations, trust. Is this the 'small core' the charter promised?"
   **Response:** each part is required by an accepted ADR or an acceptance criterion (AC-02 to AC-08, AC-10). Undo, save-in-place and runtime loading are explicitly deferred (conclusion 9). The simplest useful core is model, file, registry, results with hash, and trust badge. That is exactly what is proposed.
6. **Challenge:** "The LEAPS evidence is about a Navy-scale multi-tool repository with many users. Why should its lessons apply to a one-person browser tool?"
   **Response:** only the vocabulary and compatibility lessons are used (F2–F5). Those apply at any scale where more than one module reads the same data. No LEAPS feature (API, server, ontology) is copied.
7. **Challenge:** "Does this module belong in the tool at all?"
   **Response:** yes. It is the infrastructure every module needs and answers no charter question itself, by design (catalogue).

## SPLIT TEST

| # | Question | Answer |
| --- | --- | --- |
| 1 | Different primary user or decision from Q1–Q6? | No (serves all modules) |
| 2 | Needs core data the charter does not cover? | No |
| 3 | Needs core changes no other module needs? | No (it is the core) |
| 4 | Different fidelity or design stage? | No |
| 5 | Different data sensitivity? | No (local files only) |
| 6 | Output not explainable in Q1–Q6 language? | No (it produces no analysis output) |

**Verdict:** stays in the tool as the core.

## CONTRACT

*Spec written in the pilot (first pass, `docs/pilot-log.md` P6), not yet approved.*

**Model (`model/`).**
- Types for schema v1 exactly as `docs/05-data-model-draft.md`; closed vocabularies from `docs/data-dictionary-draft.md`.
- `parseProject(text)` returns `{ ok: true, project }` or `{ ok: false, errors: { path, message }[] }`:
  - refuses not-JSON, a missing or non-integer `schemaVersion`, and a version newer than the app;
  - migrates older versions in order;
  - validates structure, unique IDs, every cross-reference (zone, deck, boundary, system, node type, edge endpoints, `via`, interfaces, variant parent), vocabularies (category, boundary type, side), and ADR-0005 (a `boundary` node's zone is one of the boundary's zones).
- `migrations[n]`: a pure function v`n` → v`n+1`. v0 → v1 moves `attrs.onBoundary` → `boundary` and `attrs.side` → `side`.
- `serialiseProject(project)`: pretty JSON. `parseProject(serialiseProject(p))` deep-equals `p`.
- `canonicalJson(value)`: keys sorted recursively, no whitespace.

**Core (`core/`).** As ADR-0010:
- `validateManifest(m)`, a static `registry`, and `enabledPlugins(project)` with dependency cascade;
- `projectReads(variant, project, reads)` returns a deep-frozen projection;
- `runPlugin(plugin, project, variantId)` returns a result with provenance, using `inputHash(...)` (SHA-256);
- `isStale(result, project)`, and `refreshStale(project)` to mark `stale`;
- commands that validate before they apply;
- `trustOf(id)` and `stageOf(id)` from `docs/status.json`, and `trustWording(trust)`.

## ACCEPTANCE TESTS

| ID | Test | Expected (independent basis) | AC |
| --- | --- | --- | --- |
| CORE-T1 | Load each paper-test file (as v0), save, load | Deep-equal to the migrated original | AC-02 |
| CORE-T2 | Not JSON; no `schemaVersion`; `schemaVersion: 99`; an edge to node "M99" | Refused; the error names the fault and its path | AC-03 |
| CORE-T3 | Hand-written v0 fixture with `attrs.onBoundary` and `attrs.side` | Equals the hand-written v1 expected form | AC-04 |
| CORE-T4 | Plugin sets: all, each alone, none | Registry, compute and report run in each case | AC-05 |
| CORE-T5 | Run M02 on HP air A, then change an S-HP edge endpoint | Hash differs and the result is marked stale. A change to zone names (not in M02's `reads`) leaves it fresh | AC-08 |
| CORE-T6 | A result shows plugin, version, trust wording with "Experimental", settings and hash | All present | AC-08 |
| CORE-T7 | An analysis plugin tries to mutate its input | Throws (frozen); design deep-equal before and after | AC-10 |
| CORE-T8 | Placeholder card list | One card per module in `status.json` that is not in the registry, with ID, name, question and stage | AC-07 |
| CORE-T9 | A manifest with `contractVersion: 2`, or a module ID not in `status.json` | Refused | ADR-0010 |
