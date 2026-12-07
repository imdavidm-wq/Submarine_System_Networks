---
description: Reflection point (R1, R2, R3) - check modules still fit together, apply the split test, guard the charter.
argument-hint: <R1 | R2 | R3>
---

Run reflection point **$ARGUMENTS** for the Systems Workbench. Write the record to `docs/gates/$ARGUMENTS-reflection.md`. Do not change code or `docs/status.json`.

1. **Charter check.** Restate Q1–Q6 from `docs/00-charter.md`. For each researched or built module, name the question it answers. Flag any module or feature that answers none, or more than one.
2. **Complementarity table.** Update the table in `docs/01-literature-review.md` §7 (reads, writes, dependencies) from the latest research notes. Flag overlaps (two modules computing the same thing) and gaps (a charter question no module answers).
3. **Core pressure.** List every requested addition to the data model or plugin contract since the last reflection. For each: which modules need it, and is it within the charter?
4. **Split test.** Apply the six questions in the charter to every module at S2 or beyond, and to every parked module. Record yes/no per question and a verdict: plugin, separate tool, park, retire.
5. **Use check.** Has the tool been used on a real question of David's since the last reflection? If not, recommend doing that before more building.
6. **Recommendations.** What to drop, what to split, what to research next, and any charter changes. Charter changes need a decision record.
7. Ask David to confirm the verdicts. Record his decisions in the reflection file.
