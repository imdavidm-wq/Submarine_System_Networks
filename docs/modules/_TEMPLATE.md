# Mxx research note: <module name>

Module: Mxx
Stage: S1 Researching
Answers: Q? (from docs/00-charter.md)
Planned phase: ?
Process: Researcher → Analyst → Red team → Writer (see .claude/commands/research-module.md)

Evidence tags: **[E]** established (read in source), **[A]** abstract or secondary only, **[I]** inference.

## TASK

What this module must do, in one paragraph, in the language of the charter question it answers.

## QUESTION

The specific research questions for this module (numbered).

## ESTABLISHED FACTS

What the sources say, each with a key from docs/references.md and an evidence tag.

## ASSUMPTIONS

What we are assuming that no source states. Each one is a risk.

## ANALYSIS

How the facts answer the questions. Which method to implement and why. Alternatives rejected and why.

## UNCERTAINTIES

What we do not know, and what would change the conclusion.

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
