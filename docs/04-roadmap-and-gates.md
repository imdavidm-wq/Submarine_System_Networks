# Roadmap and gates

Status: draft for Gate G0.

## 1. Why this is phased, and how it stops you jumping ahead

- **Gall's law:** complex systems that work evolve from simple systems that worked; a complex system designed from scratch cannot be patched into working [Gall1975]. This project has at least ten candidate modules. Building towards all of them at once is the failure the law describes.
- **Your own pattern:** on simple apps, jumping to the final build works. Here it would mean building part expansion before the data model has been tested, or complexity scores before the structure metrics are verified, and finding out late that the foundations were wrong.
- **The release valve is the walking skeleton.** A walking skeleton is a tiny end-to-end implementation linking the main architectural components, after which architecture and features evolve in parallel [Cockburn]. In Phase 1 you get to see the whole tool working end to end, with every future module visible as an honest placeholder, without building the real features out of order.
- **Second release valve: spikes.** If you want to try something before its gate, build it in `spikes/` (never in `src/`, never imported, deleted once its lesson is written into a research note). The gate checker allows `spikes/` and blocks `src/plugins/<id>/` until approval.

## 2. Two timelines: programme phases and module paths

There are two kinds of progress, and they are tracked separately in `docs/status.json`.

**Programme phases** (§3) are the whole project's stages. They decide **which modules are allowed to advance**.

**Module paths** are each plugin's own journey. Every module goes through the same stages independently:

| Stage | Name | Exit evidence | Who signs it off |
| --- | --- | --- | --- |
| S0 | Proposed | Entry in the module catalogue | You |
| S1 | Researching | Research note started | — |
| S2 | Researched | Research note complete in handover format, with red-team section | You, at a research gate |
| S3 | Specified | Contract (reads, writes, settings, dependencies) and acceptance tests with named test cases | You |
| S4 | Build approved | Gate record in `docs/gates/` | You |
| S5 | Experimental | Code exists, unit tests pass, outputs marked Experimental | Automatic (CI) |
| S6 | Verified | Reproduces published or hand-checked results within stated tolerance | You, at a module gate |
| S7 | Validated | Agrees with real boat data within the agreed band | You, at G6 |
| — | Parked / Split out / Retired | Decision record | You |

**Trust levels** shown in the app follow the module stage, loosely mapped to NASA-STD-7009's credibility scale [Babula2009]:

| Trust | Module stage | NASA CAS validation analogue | Shown in the app as |
| --- | --- | --- | --- |
| T0 | S5, no evidence yet | 0: insufficient evidence | Experimental (red) |
| T1 | S5, hand-checked | 1: agrees with textbook or general-problem referents | Experimental (amber) |
| T2 | S6 Verified | 2: agrees with experimental data or higher-fidelity models on unit problems (here: published results) | Verified (no mark) |
| T3 | S7 Validated | 3–4: agrees with real-system measurements | Validated (green) |

As NASA stresses, the scale shows the evidence behind a result; it does not measure credibility itself [Babula2009]. The badge says "what has been checked", not "this is right".

## 3. Programme phases

```
 Phase:   0            1            2             3             4             5             6            7
       Foundations  Walking      Research      Build A       Research      Build B       Validate     Research C
       (no code)    skeleton     sprint A      M01–M04       sprint B      M05–M07,M09   real system  M08,M10,M11
 Gate:     G0 ────────► G1 ────────► G2 ──(R1)───► G3 ──────────► G4 ──(R2)───► G5 ─────────► G6 ──(R3)──► …
```

### Phase 0: Foundations (no code)

- **Goal:** agree what the tool is for and prove the data model on paper.
- **Work:**
  - approve the charter (`00-charter.md`)
  - review the literature review
  - agree the data dictionary: system codes, node types, boundary types, naming
  - approve ADR-0001 to ADR-0003
  - **paper test of the data model:** write three networks in the draft JSON format by hand (Rigterink's MEKO power network from Fig. 5.8, one corvette deck from Ch. 6, and a sketch of one submarine system of yours) and check nothing needed is missing
- **Modules allowed to advance:** CORE and M01 to S2. Others stay at S0 or S1.
- **Gate G0 passes when:** charter approved; three networks written in the draft format without needing new fields, or the fields added by a decision record.

### Phase 1: Walking skeleton

- **Goal:** one thin path through the whole tool, end to end, built on the real architecture.
- **Scope:**
  - Core: model, save/load, schema version, plugin registry, enable/disable, results store with provenance, trust badges
  - M01-lite: enter nodes and edges by table and CSV; plain auto-layout diagram
  - M02-lite: node and edge counts per system only
  - Every other module present as a **placeholder card** showing its question, stage and "not built"
  - Report: one page listing results with provenance
- **Not in scope:** any real analysis, drawing tools, rules.
- **Gate G1 passes when:**
  - create project → enter the MEKO network → see counts → save → reload → report, all working
  - `check-gates` running in `npm run check` and CI
  - the three-way plugin test (all on, each alone, none) in CI

### Phase 2: Research sprint A

- **Goal:** research the analysis core properly before building it.
- **Work:** research notes for M01, M02, M03 and M04, each using `/research-module` (Researcher → Analyst → Red team → Writer, in your handover format). Includes the open questions listed in the catalogue, for example the graph library, a deterministic community method and a planarity test.
- **Reflection point R1** (`/reflect`): update the complementarity table; check for overlap; list any core changes requested; apply the split test to each module; confirm the charter questions still hold.
- **Gate G2 passes when:** four research notes approved; R1 record written; M01–M04 at S3 with acceptance tests named.

### Phase 3: Build track A

- **Goal:** M01–M04 each reach S6 Verified on their own path.
- **Order within the phase:** M01 (capture) first, because every test needs networks entered. Then M02, M03 and M04 can proceed in any order, each with its own gate.
- **Module gates (G3-M0x):** each module passes when its acceptance tests reproduce the named results (see `06-verification-plan.md`).
- **Phase exit:** all four verified, or explicitly parked by a decision record.
- **Checkpoint:** use the tool on one real design question of yours before Phase 4. If it isn't useful for that, stop and rethink before adding anything.

### Phase 4: Research sprint B

- **Goal:** research the submarine-specific modules, which need your input.
- **Work:** research notes for M05, M06, M07 and M09. **Inputs needed from you:** the first system, its component types, 20–40 expansion rules, a generic compartment layout, the current DEF STAN 02-136 issue.
- **Reflection point R2:** the big one. Is part expansion (M07) the same tool or a separate rules tool? Do M12 (energy) and M13 (vulnerability) pass or fail the split test? Is the core still small?
- **Gate G4 passes when:** notes approved; R2 record written; split decisions recorded.

### Phase 5: Build track B

- **Goal:** M05, M06, M07 and M09 each reach S6 on hand-checked cases.
- **Order:** M06 (crossings) before M07 (parts), because M07 depends on it. M05 and M09 independent.

### Phase 6: Validation on a real system

- **Goal:** move M06 and M07 to S7 Validated.
- **Method:** draw one real system as it was at concept stage; expand it; compare with its final parts list by type, on your machine, with only summary results leaving it.
- **Gate G6:** within the agreed band, or a documented reason why not and what to change. **This gate also decides whether the project continues.**

### Phase 7: Research sprint C and beyond

- M08 work-content indicators (needs calibration data), M10 variant generation, M11 run-length estimate (and the Rent's rule research question), richer M14 exchange.
- Parked modules return only through the split test at reflection point R3.

## 4. Rules that are enforced, not just written

`scripts/check-gates.mjs` runs in `npm run check` (so on every Claude Code turn via your App Standard hooks, and in CI). It fails the build if:

1. Code exists in `src/plugins/<id>/` for a module below S4 (build approved).
2. A module is at S2 or above without a research note containing all handover sections and a red-team section.
3. A module is at S4 or above without a gate record in `docs/gates/` naming it and showing your approval.
4. A module is beyond S3 while the programme is in an earlier phase than the module's planned phase. **This is the "no jumping ahead" rule.**
5. A parked or split-out module has code in `src/plugins/`.
6. A module's trust level doesn't match its stage.

`CLAUDE.md` tells Claude Code to stop and say so rather than work around any of these.

## 5. Gate checklist

Use `/gate-review <gate>` to run this and write the record in `docs/gates/`.

- [ ] What the gate was meant to show is shown, with evidence linked
- [ ] Acceptance tests or paper tests named and passed
- [ ] Research notes have all handover sections, including a red team
- [ ] Charter questions still hold; no module answers a question outside Q1–Q6
- [ ] Split test applied where relevant, and recorded
- [ ] Core changes, if any, have decision records
- [ ] `npm run check` passes, including `check-gates`
- [ ] **Approved by: David** (only you can write this line)

## 6. Rough size of each phase

Sizes are relative, in Claude Code working sessions, to help planning, not to commit:

| Phase | Size | Main dependency |
| --- | --- | --- |
| 0 Foundations | Small (2–3 sessions) | Your review time |
| 1 Walking skeleton | Medium (3–5) | App Standard web-app profile builds |
| 2 Research sprint A | Medium (4 notes) | Access to sources |
| 3 Build track A | Large | Reproducing published numbers |
| 4 Research sprint B | Medium | **Your rules and layout** |
| 5 Build track B | Large | Rules quality |
| 6 Validation | Small to medium | **Access to one real system's data** |
| 7 Beyond | Open | Decisions at R3 |
