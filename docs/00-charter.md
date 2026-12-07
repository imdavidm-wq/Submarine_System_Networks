# Charter

Working title: **Systems Workbench** (rename freely).
Status: draft for your approval at Gate G0. Once approved, changes need a decision record (`docs/decisions/`).

## Purpose (one sentence)

Let engineers draw submarine distributed systems the way they already do, and see early, with traceable evidence, how many parts, crossings and interactions each choice of system style creates.

## The questions the tool answers

Every module must answer one of these. If a proposed feature answers none, it does not belong in this tool.

| # | Question | Typical user | Typical decision |
| --- | --- | --- | --- |
| Q1 | What does this system look like as a network, and is it drawn correctly? | Systems engineer | Is the diagram complete and consistent? |
| Q2 | How is it structured: hubs, natural groupings, how tangled? | Systems engineer, naval architect | Where to put switchboards, manifolds, block breaks |
| Q3 | How do two styles or two iterations differ? | Naval architect, design lead | Which style to carry forward |
| Q4 | Where are systems entangled with each other and with spaces? | Design lead | Which spaces and decks need early attention |
| Q5 | How many boundary crossings (pressure hull, watertight bulkheads, decks) does each style create? | Naval architect | Penetration count and layout trade-offs |
| Q6 | Roughly how many parts does each style generate, and of what kind? | Systems engineer, cost engineer | Relative work content between options |

## Who it is for

- **Primary:** you, as a specialist consultant on submarine concept and integration work.
- **Next:** systems engineers and naval architects on a concept team, who already draw line diagrams.
- **Not for:** detailed designers (they have CAD), cost estimators needing absolute figures, survivability assessors (parked).

## Principles

1. **Do not change how engineers work.** The input is a line diagram plus zone tags, which engineers already make. Outputs use formats they already know: diagrams, equipment lists, penetration registers, DSMs.
2. **Every number is traceable.** Each result shows which module produced it, the module's trust level, the rule or formula used, and the inputs.
3. **Trust is earned and shown.** Modules start as Experimental and move up only on evidence (see `06-verification-plan.md`).
4. **Research before build.** No module is coded before its research note, specification and gate approval exist (see `04-roadmap-and-gates.md`).
5. **Small core, independent plugins.** The core holds the data and the plugin registry. Everything else is a plugin that can be switched off without breaking anything else.
6. **Relative before absolute.** Until calibrated on real data, outputs compare options rather than predict absolute quantities.
7. **Your data stays yours.** The app holds no project data. Projects are local files, never committed to the repository.

## Anti-goals (what it will never do)

- Size the whole submarine, balance weight or trim, or predict displacement.
- Replace CAD, routing or detailed design tools.
- Become an MBSE tool. It may exchange data with one later.
- Produce absolute cost estimates without calibration.
- Store classified or company-sensitive data in the app or repository.

## The split test

A proposed module belongs in a **separate tool** (sharing the file format, not the code) if two or more of these are true:

1. It serves a different primary user or decision from Q1–Q6.
2. It needs core data that the charter does not cover (e.g. hull geometry, operating conditions, damage scenarios).
3. It needs core changes that no other module needs.
4. It works at a different fidelity or design stage (e.g. detailed design).
5. It handles data with a different sensitivity or security level.
6. Its output cannot be explained in one sentence using the language of Q1–Q6.

The split test is applied at every reflection point (R1, R2, R3) in the roadmap.

## Success measures

| Measure | Target |
| --- | --- |
| Time to draw a known system | Under one hour for an engineer new to the tool |
| Time to compare a new variant | Under 15 minutes |
| Analysis modules verified | Reproduce published results within stated tolerance |
| Part expansion validated | Within an agreed band (e.g. ±20%) of one real system's parts list |
| Traceability | Every reported number links to its rule, formula and inputs |
