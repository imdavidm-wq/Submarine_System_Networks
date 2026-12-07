# Open questions

Things the build needs and cannot invent. Strike through when answered (`~~…~~`), with who answered and when, and record the outcome in `DECISIONS.md` if it changes anything.

| # | Raised | Question | Waiting on | Blocks |
|---|---|---|---|---|
| 1 | 2026-12-07 | How should Claude read Rigterink Fig. 5.8 (image only)? Approve installing poppler (MSYS2 `mingw-w64-ucrt-x86_64-poppler`), or paste screenshots of Fig. 5.8 (a) and (b) | David | MEKO paper-test network (G0) |
| 2 | 2026-12-07 | Which pressure or voltage classes should the data dictionary list per commodity (e.g. HP air: HP, reduced, LP)? (ADR-0004) | David | Data dictionary (G0) |
| 3 | 2026-12-07 | Which size bands (bore or rating) should edges use, given DEF STAN 02-136 critical hole size? (ADR-0004) | David | Data dictionary; M06 rules |
| 4 | 2026-12-07 | Should `node.deck` be removed and derived from the node's zone? (findings F5) | David | Data model (G0) |
| 5 | 2026-12-07 | For zones outside the pressure hull (MBTs, casing), should deck and longitudinal order be optional? (findings F6) | David | Data model (G0) |
| 6 | 2026-12-07 | Add a "confidence" attribute (sketched vs agreed) to nodes and edges? The paper test did not need one | David | Data model (G0) |
