# Writing goals Claude can build right first time

Most rework comes from a goal that two people would read differently. Before Phase 0, run each line of `BRIEF.md` through these tests.

## 1. Outcome, not feature

| Weak (a feature) | Strong (an outcome) |
|---|---|
| Add a leaderboard | Bakers can see, within 1 s of voting, where their cake ranks this week |
| Support girders | An engineer can compare girder load paths A and B for one panel and see which governs, with the margin |

## 2. Testable acceptance criteria (Given / When / Then)

Each criterion names the situation, the action and an observable result with a number or a yes/no:

> **AC-04** Given a project file saved by version 1, when it is opened in version 2, then it loads with no data lost and shows a one-line "upgraded from v1" notice.

If you cannot say how you would check it, it is not a criterion yet. Ask: what would I look at, and what would make me say "fail"?

## 3. Say what it must NOT do

Non-goals stop Claude adding helpful extras: "No user accounts", "No server", "No editing of past votes", "Not a substitute for FE analysis".

## 4. Name the independent basis

For anything numerical, say where the right answer comes from: a hand calculation, a reference and page, a spreadsheet, a previous tool. Claude writes the test from that, not from its own code.

## 5. Size the milestone to one sitting

A good milestone ends in something you can see or run, closes 2–5 criteria, and is reviewable in under 30 minutes. "Stage 2: girders, equipment, schema v2 and migration" is three milestones.

## 6. Prefer examples to adjectives

"Fast", "clean", "intuitive" mean nothing to a test. Give a number ("next pair appears within 0.2 s"), a reference ("looks like design/prototype-media"), or a worked example.

## Quick test before you hit enter

- [ ] Could someone else check every criterion and agree with me?
- [ ] Does every number have a unit and a tolerance?
- [ ] Have I said what is out of scope?
- [ ] Does each milestone end in something I can run?
