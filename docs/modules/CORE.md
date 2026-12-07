# CORE research note: Shared model, files, registry, provenance

Module: CORE
Stage: S1 Researching
Answers: (infrastructure for Q1–Q6)
Planned phase: 1
Process: Researcher → Analyst → Red team → Writer (see .claude/commands/research-module.md)

Evidence tags: **[E]** established (read in source), **[A]** abstract or secondary only, **[I]** inference.

## TASK

Hold the shared design model, load and save local project files with a schema version and migrations, register plugins through a versioned contract, store plugin results with provenance, and show each plugin's trust level. Nothing else.

## QUESTION

1. Data dictionary: which system codes, node types and boundary types are needed for the first systems? (Agree with David before code, as the S3D–LEAPS experience recommends [Chalfant2014].)
2. Does the draft model in docs/05-data-model-draft.md hold the three Phase 0 paper-test networks without new fields?
3. How should variants share node IDs so comparisons (M04) can match nodes?
4. How is staleness detected (input hashing) and shown?
5. What does the plugin contract need beyond docs/03-architecture.md §3 for the walking skeleton?

## ESTABLISHED FACTS

What the sources say, each with a key from docs/references.md and an evidence tag.

- Rigterink's "Edges" column counts adjacency-matrix entries (twice the connections): Table 5.1 (92/(36×35) = 0.073; 32/(14×13) = 0.176) and Table 6.1 (194/(74×73) = 0.0359) both reproduce the published densities only on that reading [E] [Rigterink2014].
- Passageway networks weight edges by length in metres; nodes sit at doorways and intersections [E] [Rigterink2014 §6.1.1].
- The published submarine HP air network has 44 nodes in a ring-main configuration with P/S compressors and dryers, aft and fwd bottle groups, reducing stations, emergency blow groups, and links to hydraulic, exhaust, trim and ballast systems [E] [Mukti2022 §5.5, Table 5.9].

## ASSUMPTIONS

What we are assuming that no source states. Each one is a risk.

## ANALYSIS

How the facts answer the questions. Which method to implement and why. Alternatives rejected and why.

**Q2 (paper test, 2026-12-07).** All three networks were written (MEKO and radial from Fig. 5.8, HP air, corvette deck). No new entities were needed, but field-level gaps were found: standard attribute keys (ADR-0004), boundary-mounted nodes (ADR-0005), intermediate zones on edges (ADR-0006), the meaning of interfaces (ADR-0007), and placement (ADR-0008: optional zone deck, node side, unplaced nodes) [I]. Rigterink's published diameters (26, 8) are twice the hand-counted link diameters (13, 4), consistent with his doubled edge counts [I]. Full record: docs/paper-test/findings.md. A throwaway checker (spikes/paper-test-check) confirmed the hand counts; the lesson for the real core is that M01 needs reference-resolution and deck/zone consistency checks from day one [I].

## UNCERTAINTIES

What we do not know, and what would change the conclusion.

- MEKO compartment placement is inferred from the text, not given in the figure.
- Variant edge identity (findings F7) is unresolved and matters for M04.

## CONCLUSIONS

The recommended method, numbered, each traceable to facts above.

## OPEN QUESTIONS

For David, numbered.

## SOURCES

Keys used, with what was read (full, part, abstract). Add any new sources to docs/references.md.

## CONFIDENCE

| Conclusion | Confidence | Why |
| --- | --- | --- |

## RED TEAM

Written by a separate pass that did not write the sections above. Challenges each conclusion; lists what could make the module useless, misleading or a source of scope creep; the author's response to each challenge.

## SPLIT TEST

Apply the six questions in docs/00-charter.md. Record yes/no for each and the verdict (plugin, or separate tool).

## CONTRACT

(Added at S3.) Manifest fields: kind, answers, reads, writes, dependsOn, settings with defaults, views, report section, references.

## ACCEPTANCE TESTS

(Added at S3.) Named test cases from docs/06-verification-plan.md, with targets and tolerances.
