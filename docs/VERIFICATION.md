# Verification matrix

Every acceptance criterion in `BRIEF.md` maps to at least one check. A criterion with no check is not done.

| AC | Check | Type | Independent basis (where the expected answer comes from) | Tolerance | Where | Status |
|---|---|---|---|---|---|---|
| AC-01 | | unit test | hand calc / reference p. N / spreadsheet | ±0.1% | `tests/…` | not started |

**Types:** unit test · integration test · post-build check · runtime audit · manual step (written as numbered steps someone else could follow).

**Verification vs validation.** Verification asks "did we build it right?" (the code solves the chosen model correctly; automated). Validation asks "did we build the right thing?" (the model or design suits the real use; evidence and judgement). Keep them in separate sections when both apply.

## Manual checks

Steps that cannot be automated (visual, device, third-party). Run before each release; record date and result.

| ID | Steps | Expected | Last run | Result |
|---|---|---|---|---|
| M-01 | | | | |
