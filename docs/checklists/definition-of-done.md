# Definition of done

A milestone, feature or fix is done when every box is ticked. Claude checks the automatic ones; David checks the rest.

## Automatic (the gate: `npm run check`)

- [ ] Types check with no errors (web-app)
- [ ] All tests pass; none skipped, deleted or weakened to get there
- [ ] Content and data files match their schemas (static-site)
- [ ] Build succeeds
- [ ] Post-build checks pass: no forbidden text, broken links, missing alt text or titles; within size budget
- [ ] CI is green on GitHub after push

## Traceability

- [ ] Every acceptance criterion the milestone claims has a check in `docs/VERIFICATION.md`, and the check passes
- [ ] Each test's expected value states its independent basis (hand calc, reference, spreadsheet), not the code's own output
- [ ] New decisions are in `DECISIONS.md`; new unknowns in `OPEN-QUESTIONS.md`
- [ ] `STATUS.md` updated (`/handover`)

## David's review

- [ ] I ran it myself (the "Look at" line in Claude's summary) and it did what the brief says
- [ ] I read the diff for anything surprising (`git diff` or GitHub's compare view)
- [ ] Manual checks for this milestone (docs/VERIFICATION.md, "Manual checks") done and dated
- [ ] Committed in small, clearly named commits; pushed
