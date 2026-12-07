---
description: Run a gate review, draft the gate record, and update status only after David approves in chat.
argument-hint: <gate, e.g. G0, G2, G3-M02> [modules]
---

Run gate review **$ARGUMENTS** for the Systems Workbench.

1. Read `docs/04-roadmap-and-gates.md` (§3 for what this gate must show, §5 for the checklist), `docs/status.json` and `docs/06-verification-plan.md`.
2. Run `npm run check` (or `node scripts/check-gates.mjs` if the app is not set up yet) and include the output.
3. For each checklist item, state pass, fail or not applicable, with the evidence (file paths, test names, results). Be strict: a missing red team, an untested tolerance or an unrecorded split test is a fail.
4. Draft `docs/gates/<gate>.md` from `docs/gates/_TEMPLATE.md`. Fill everything except the approval line, which must stay as "Approved by: (David to sign: …)".
5. List the exact changes to `docs/status.json` this gate would make (stage, trust, programmePhase).
6. Ask David to approve or reject. **Do not change `docs/status.json` and do not write "Approved by: David".**
7. Only if David explicitly approves in chat: apply the listed `docs/status.json` changes, tell David to replace the approval line himself, then run `npm run check` again and report.
