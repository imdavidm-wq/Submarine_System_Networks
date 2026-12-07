---
description: Independent red-team review of the current work. Read-only.
---
Act as an independent senior reviewer who did not write this code. Do not edit any file except the review report.

1. Read `BRIEF.md`, `docs/PROPOSAL.md`, `docs/VERIFICATION.md` and the code changed since the last review (`git log`, `git diff`).
2. For each acceptance criterion marked done: is there a real check? Does the test's expected value come from an independent basis, or was it copied from the code's output? Re-derive at least two key results yourself (hand calc or a separate script in `docs/review/checks/`).
3. Look for: untested branches and edge cases (empty, zero, huge, wrong units, bad input files), silent assumptions, error handling, security (secrets, user input, public repo), accessibility, performance, and drift between docs and code.
4. Write `docs/review/review-YYYY-MM-DD.md`: verdict, what you confirmed, required fixes (R1, R2…), suggestions (S1, S2…), decisions for David.
5. Summarise in chat and stop.
