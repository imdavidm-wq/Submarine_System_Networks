# ADR-0013: Concept stage works by layout and generation, not by drawing networks (charter change proposal)

Status: Proposed (pilot 3, 2026-12-08; David to review; changes how the charter's questions are answered)
Date: 2026-12-08

## Context

David's review of pilot 2: drawing every node and connection is detailed-design work and is not usable at concept stage. At concept stage the engineer knows roughly where compartments, decks, sources and consumers are, and wants to explore **architectural rules** (topology, sources and redundancy separation, consumer grouping, consumer numbers). The **detail rules** (valves at hull openings, spools and joints, bulkhead fittings) must be applied but not explored. Valves, connections, lengths and penetrations are **outputs**: early estimates for comparing options.

## Decision

- The default screen becomes **Concept**: lay out blocks on a side profile, tick architectural choices, and compare an automatically generated option set (ranking table, trade-off chart, the selected option drawn on the profile and plan).
- **M10** becomes the generator: it enumerates options rather than optimising, so the M10 split-test watch on optimisation does not trigger.
- **M07** becomes the detail-rule engine applied to every option. **M06** counts crossings for every option.
- **New output:** single-failure resilience (worst consumers lost when one pipe or shared fitting fails), indicative only.
- Network entry and the pilot 2 modules remain under **Detailed model**. An option can be saved as a variant to use them.
- First system: HP air only, at David's choice.

## Effect on the charter (for David to accept, change or reject)

- Q1 ("is it drawn correctly?") weakens at concept stage: the system is generated, so the question becomes "is the layout right?".
- Q3 ("how do styles differ?"), Q5 (crossings) and Q6 (parts) become the centre of the tool.
- A new implicit question: "how robust is each style to a single failure?" It touches the parked M13 (vulnerability), though here it is a simple graph check, not a damage assessment.

## Consequences

- The tool's value depends on the realism of the generator conventions and the detail rules. Both are INVENTED in the pilot and must be replaced with real practice before any conclusion is drawn.
- Each additional system (electrical power, LP air, trim) needs its own generator and detail rules.

## Alternatives considered

- Keep network drawing as the main input and add templates (pilot 2's M09): rejected by David as too detailed for concept stage.
