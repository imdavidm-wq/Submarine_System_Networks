# Open questions

Things the build needs and cannot invent. Strike through when answered (`~~…~~`), with who answered and when, and record the outcome in `DECISIONS.md` if it changes anything.

| # | Raised | Question | Waiting on | Blocks |
|---|---|---|---|---|
| 1 | 2026-12-07 | ~~How should Claude read Rigterink Fig. 5.8 (image only)?~~ Answered by David 2026-12-07: screenshot saved as `references/Rigterink Fig 5.8.png` | — | — |
| 2 | 2026-12-07 | ~~Which pressure or voltage classes should the data dictionary list per commodity? **Provisional** (Claude best guess at David's request, 2026-12-07): see `docs/data-dictionary-draft.md`~~ Accepted as drafted by David at G0, 2026-12-07 | — | — |
| 3 | 2026-12-07 | ~~Which size bands should edges use? **Provisional:** XS ≤ DN15, S DN20–50, M DN65–150, L > DN150 (invented limits; not yet checked against DEF STAN 02-136 critical hole size)~~ Accepted as drafted by David at G0, 2026-12-07 | — | — |
| 4 | 2026-12-07 | ~~Should `node.deck` be derived from the zone? **Provisional: no.** The MEKO test showed compartments span decks; ADR-0008 makes `zone.deck` optional instead~~ Accepted as drafted by David at G0, 2026-12-07 | — | — |
| 5 | 2026-12-07 | ~~Should deck be optional for zones outside the pressure hull? **Provisional: yes** (ADR-0008)~~ Accepted as drafted by David at G0, 2026-12-07 | — | — |
| 6 | 2026-12-07 | ~~Add a "confidence" attribute (sketched vs agreed)? **Provisional: no**; revisit at R1 if M04 needs it~~ Accepted as drafted by David at G0, 2026-12-07 | — | — |
| 7 | 2026-12-07 | David has not yet reviewed `docs/01-literature-review.md` (G0 condition 4) | David | S2 for CORE, M01, M02; G1 |
| 8 | 2026-12-07 | ~~Is the GitHub repository public or private?~~ Answered by David 2026-12-07: **public**. Only published or invented examples may be committed; reference PDFs and figure images stay git-ignored | — | — |
