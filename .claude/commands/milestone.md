---
description: Build the next approved milestone, test-first, ending in a green gate and a commit.
argument-hint: [milestone number or name]
---
Build milestone $ARGUMENTS from `docs/PROPOSAL.md`.

1. Restate the milestone's scope and the acceptance criteria it closes. Show a short plan (files, tests, dependencies, risks) and wait for OK.
2. Write or extend the tests for those criteria first, with expected values from the independent basis in `docs/VERIFICATION.md`. Run them and confirm they fail for the right reason.
3. Implement until they pass. Keep changes inside the milestone's scope; note anything else in `OPEN-QUESTIONS.md`.
4. Run `npm run check`. Fix until green. Never weaken or skip a test.
5. Update `docs/VERIFICATION.md` statuses and add any `DECISIONS.md` rows.
6. Commit in small logical commits.
7. Give the five-line summary from `CLAUDE.md` and stop.
