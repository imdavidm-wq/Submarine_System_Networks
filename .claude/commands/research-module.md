---
description: Research one module (Researcher → Analyst → Red team → Writer) and write its research note. No code.
argument-hint: <module ID, e.g. M02>
---

Research module **$ARGUMENTS** for the Systems Workbench. This is research only: do not create or edit anything under `src/`.

## Before starting

1. Read `docs/status.json`. Report the programme phase and the stage of $ARGUMENTS. If $ARGUMENTS is parked, split out or retired, stop and say so.
2. Read the module's entry in `docs/02-module-catalogue.md`, the relevant sections of `docs/01-literature-review.md`, the charter question it answers in `docs/00-charter.md`, and `docs/references.md`.
3. If `docs/modules/$ARGUMENTS.md` does not exist, create it from `docs/modules/_TEMPLATE.md`.

## Pass 1: Researcher

- List the module's research questions (from the catalogue's "Research still needed" plus your own).
- Find and read sources. Prefer primary sources and full texts. Record for each source what was actually read (full, part, abstract).
- Add new sources to `docs/references.md` with a key, link and "Read" column.
- Fill ESTABLISHED FACTS with tagged claims: [E] read directly, [A] abstract or secondary only.

## Pass 2: Analyst

- Fill ASSUMPTIONS, ANALYSIS, UNCERTAINTIES, CONCLUSIONS, OPEN QUESTIONS, CONFIDENCE.
- Mark your own reasoning [I]. Surface contradictions between sources explicitly.
- Recommend one method, with alternatives rejected and why.
- Identify published test cases and tolerances for `docs/06-verification-plan.md`.

## Pass 3: Red team

Switch roles and challenge pass 2 as a sceptical senior naval architect and software engineer would:

- Which conclusions rest on [A] or [I] claims?
- Could this module mislead an engineer? How?
- Does it really answer its charter question, or a different one?
- Does it need data the core does not hold, or core changes? (Split-test triggers.)
- What is the simplest version that would still be useful?

Write the challenges and the author's response to each in RED TEAM. Then fill SPLIT TEST.

## Pass 4: Writer

- Tighten the note so a reader who has not seen this conversation can follow it.
- Keep claims traceable. No quotes over 15 words.

## Finish

- Do **not** change `docs/status.json`. Tell David the note is ready for review and suggest `/gate-review` for stage S2.
- List the open questions only David can answer.
