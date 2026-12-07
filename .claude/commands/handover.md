---
description: End-of-session handover. Updates STATUS.md and summarises.
---
1. Run `npm run check` and note the result.
2. Run `git status` and `git log --oneline -10`. If there is uncommitted work, say what it is; commit it only if it passes the gate and is a complete change.
   Run `git remote -v` and `git status -sb`. If there is no `origin` remote, start the summary with **"Not on GitHub yet"** and the steps from "Put a project on GitHub" in the App Standard README. If commits are ahead of `origin`, say how many and remind David to `git push`.
3. Add a new session block at the top of `STATUS.md`: date, phase, done, gate result, next (numbered, who does each), blocked on. About 15 lines.
4. Make sure `OPEN-QUESTIONS.md` and `DECISIONS.md` reflect the session.
5. Update the "Current phase" line in `CLAUDE.md` only if the phase changed (ask first: it is protected).
6. Give the five-line summary from `CLAUDE.md`.
