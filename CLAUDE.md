# CLAUDE.md: System_Network

Rules for Claude Code in this folder. Read this file, then `BRIEF.md`, then `STATUS.md`, before doing anything.

## What this is

Submarine system design layout through networked approach

- **Stack profile:** web-app (see `docs/STACK.md`)
- **Owner:** David. Claude builds; David reviews, approves and pushes.
- **Current phase:** see `docs/status.json` (programme phase and module stages). Do not track the phase here.

## Source of truth

| Question | Where the answer lives |
|---|---|
| What are we building and how do we know it is right? | `BRIEF.md` (goals, non-goals, acceptance criteria) |
| What has been decided and why? | `DECISIONS.md` |
| What is unknown or waiting on someone? | `OPEN-QUESTIONS.md` |
| Where are we and what is next? | `STATUS.md` |
| How is each requirement checked? | `docs/VERIFICATION.md` and `docs/06-verification-plan.md` |
| Purpose, questions Q1–Q6, anti-goals, split test | `docs/00-charter.md` |
| Phase, module stages and trust | `docs/status.json` |

If code and these files disagree, stop and say so. Do not silently pick one.

## How to work

1. **Plan before code.** For any change bigger than a small fix, show a short plan (files, dependencies, risks, which acceptance criteria it serves) and wait for "OK".
2. **One milestone at a time.** Each milestone ends in a working, checked, committed state. Then stop and summarise.
3. **Test first for logic.** Anything that calculates, transforms or decides gets a test before or with the code. Expected values come from an independent source (hand calc, reference, spreadsheet), never from running the code.
4. **Run the gate.** `npm run check` must pass before every commit. Never commit red. Never weaken, skip or delete a test to make it pass; if a test looks wrong, stop and explain.
5. **Small commits.** One logical change per commit, imperative message ("Add load-case validation"). No "WIP" commits on `main`.
6. **Log as you go.** New decision or deviation from the brief: one row in `DECISIONS.md`. Missing fact: one line in `OPEN-QUESTIONS.md`. Never invent facts, figures, names or citations.
7. **Finish every session** with `/handover` (updates `STATUS.md`, five-line summary in chat).

## Summary format (end of every milestone)

- **Changed:** what was built (files, features)
- **Verified:** which checks ran and their result (`npm run check`: pass, N tests)
- **Look at:** the URL or command David should try, and what to look for
- **Open:** new questions or risks
- **Next:** the proposed next milestone

## Boundaries

- Write only inside this folder.
- Ask before: adding a dependency, changing the stack, changing a file in `docs/` that David wrote, changing an acceptance criterion.
- Never: `git push`, deploy, publish, change DNS, sign up for services, commit secrets or `.env` files, run destructive commands (`rm -rf`, `git reset --hard`, `git clean`, force-push), or rewrite history.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Local preview with live reload |
| `npm run check:fast` | Types + tests (runs automatically when Claude finishes a turn) |
| `npm run check` | The full gate: types + tests + build + post-build checks |
| `npm run build` | Production build |

## Systems Workbench rules

This project follows a research-before-build process with module gates. The rules below are imported and take precedence over the general rules above where they are stricter (for example, no code in `src/core` or `src/plugins` before a module is build approved).

@docs/PROJECT-RULES.md
