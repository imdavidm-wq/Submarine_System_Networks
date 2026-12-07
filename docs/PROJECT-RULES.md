# Project rules for Claude Code

These rules are imported into `CLAUDE.md`. They sit alongside the App Standard rules and take precedence where they are stricter.

## Where things are

| What | Where |
| --- | --- |
| Purpose, questions Q1–Q6, anti-goals, split test | `docs/00-charter.md` |
| Research basis | `docs/01-literature-review.md`, `docs/references.md` |
| Modules | `docs/02-module-catalogue.md`; research notes in `docs/modules/<ID>.md` |
| Architecture and plugin contract | `docs/03-architecture.md` |
| Phases, stages, gates | `docs/04-roadmap-and-gates.md` |
| Data model | `docs/05-data-model-draft.md` |
| Test cases and tolerances | `docs/06-verification-plan.md` |
| Live phase and module stages | `docs/status.json` |
| Decisions | `docs/decisions/ADR-*.md` |
| Gate records | `docs/gates/*.md` |

## Before doing any work

1. Read `docs/status.json` and state the current programme phase and the stage of any module the request touches.
2. If the request needs a module to be further along than its stage allows, **stop and say so**. Offer the next legitimate step instead (research note, spec, gate review or a spike).

## Hard rules

1. **No code in `src/plugins/<ID>/` or `src/core/` before that module is at S4 Build approved.** Experiments go in `spikes/<topic>/`, which must not be imported by `src/` and is deleted once its lesson is written into a research note.
2. **Never write or edit the line "Approved by: David"** in any file, and never change `stage`, `trust` or `programmePhase` in `docs/status.json` except while running `/gate-review` with David's explicit approval in chat.
3. **Never weaken `scripts/check-gates.mjs`** or remove it from `npm run check`. If it blocks something, report the rule and the legitimate route.
4. **Analysis plugins never modify design data.** They read the design model and write only their own results with provenance.
5. **Plugins import only from `src/core` and `src/model`**, never from another plugin. Use declared `dependsOn` results instead.
6. **Core and contract changes need a decision record** in `docs/decisions/` before code.
7. **Every plugin answers exactly one charter question (Q1–Q6).** If a request does not map to one, raise it as a charter question for David, not as a feature.
8. **No project or boat data in the repository.** Test fixtures use published or invented examples only.
9. **Every reported number must be traceable** to plugin, version, settings, rule or formula, and inputs.
10. **Randomised methods take a seed** from settings and report spread when it matters.

## How research is done

- Use `/research-module <ID>` (Researcher → Analyst → Red team → Writer).
- Tag every claim **[E]**, **[A]** or **[I]**, with a key from `docs/references.md`.
- Separate what is known, inferred and unsupported. Surface contradictions.
- The red-team section is written in a separate pass that challenges the conclusions, including "does this module belong in this tool at all?"

## How to report progress

- Say which phase and stage the work belongs to.
- When finishing, run `npm run check` (which includes check-gates) and report the result.
- If you notice scope growing (new data types, new users, new questions), say so explicitly and suggest `/reflect`.
