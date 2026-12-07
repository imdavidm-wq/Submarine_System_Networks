# Brief: System_Network

Written by David before any code. Claude may challenge it in the Phase 0 proposal, but only David changes it. Keep it to one or two pages.

## 1. Problem

Who has what problem today, and what does it cost them? (2–3 sentences)

## 2. Users

| User | What they need to do | How often | Skill level |
|---|---|---|---|
| | | | |

## 3. Goals

What will be true when this works? Each goal is an outcome, not a feature.

1.
2.
3.

## 4. Non-goals

What this deliberately will not do (stops scope creep and stops Claude adding it).

-

## 5. Acceptance criteria

Each criterion is testable: someone else could check it and agree pass or fail. Give each an ID; tests and `docs/VERIFICATION.md` refer to it.

| ID | Given / When / Then | How it is checked | Priority |
|---|---|---|---|
| AC-01 | Given …, when …, then … | automated test / post-build check / manual step | Must |
| AC-02 | | | Should |

Write them like this:
- Good: "Given a 2 m simply supported beam with 10 kN/m, the reported midspan moment is 5.0 kN·m ± 0.1%."
- Good: "A visitor on a 375 px wide phone can reach every film from the home screen in two taps."
- Weak: "Calculations are accurate." "The site looks good on mobile."

## 6. Constraints

- **Where it runs:** (browser file / GitHub Pages / Cloudflare / Google Apps Script / …)
- **Who edits content:** 
- **Data and privacy:** (public repo? personal data? classified? → see `checklists/` in the App Standard)
- **Budget for dependencies:** (default: as few as possible; each one approved in `DECISIONS.md`)

## 7. Done means

The milestone list Claude proposes in Phase 0, each ending in something David can see or run.

## 8. Known unknowns

Seed `OPEN-QUESTIONS.md` with these.
