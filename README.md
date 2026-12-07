# Systems Workbench: project seed

Research-led plan and Claude Code setup for an early-stage tool for submarine distributed-system line diagrams. It covers structure, complexity, comparison, coupling, crossings and part counts, built as a small core with plugins you can switch on and off by trust level.

**Current state:** Phase 0 (Foundations). No code yet, by design.

## Reading order

1. `docs/00-charter.md`: what the tool is for, the six questions it answers, what it will never do, and the split test. *10 minutes.*
2. `docs/01-literature-review.md`: the research basis, theme by theme, with evidence tags and gaps. *45 minutes.*
3. `docs/02-module-catalogue.md`: every candidate module, its research basis, and whether it can be verified without your data. *20 minutes.*
4. `docs/04-roadmap-and-gates.md`: phases, module stages, gates, and the rules that stop jumping ahead. *20 minutes.*
5. `docs/03-architecture.md` and `docs/05-data-model-draft.md`: how the plugins share data. *20 minutes.*
6. `docs/06-verification-plan.md`: what each module is tested against.

## Setting it up in Claude Code (Windows, using your App Standard kit)

1. Create the app with your kit (web-app profile), from your Documents folder:

   ```powershell
   $env:Path += ";$env:LOCALAPPDATA\Programs\node-v26.13.1-win-x64"
   cd "$HOME\Documents"
   node "App Standard\new-app.mjs" "Systems Workbench" web-app "Early-stage submarine distributed-system line diagrams: structure, complexity, crossings and part counts"
   ```

2. Copy into the new `Systems Workbench` folder, **without overwriting** the kit's files:
   - the whole `docs/` folder
   - `scripts/check-gates.mjs`
   - the five files in `.claude/commands/` (they sit alongside the kit's `/kickoff`, `/milestone`, `/review` and `/handover`)
3. Add this line to the kit's `CLAUDE.md` (don't replace it):

   ```
   @docs/PROJECT-RULES.md
   ```

4. Add the gate checker to the kit's checks in `package.json`, so it runs on every Claude Code turn and in CI. For example, if `check` currently runs `npm run typecheck && npm test`:

   ```json
   "check:gates": "node scripts/check-gates.mjs",
   "check": "npm run check:gates && npm run typecheck && npm test"
   ```

5. Add a `spikes/` folder for throwaway experiments, and make sure local project files never get committed. Add to `.gitignore`:

   ```
   projects/
   *.workbench.json
   ```

6. Run `npm install`, then `npm run check`. You should see `check-gates: OK (programme phase 0: Foundations (no code))`.

If you would rather not create the app until Phase 1, put this folder in a git repository on its own and run `node scripts/check-gates.mjs` directly. Nothing in Phase 0 needs the app.

## Commands added for this project

| Command | What it does |
| --- | --- |
| `/status` | Phase, module stages and trust, and the next legitimate step |
| `/research-module M02` | Researcher → Analyst → Red team → Writer research note for one module. No code. |
| `/gate-review G0` | Checks a gate, drafts the record, and changes status only after you approve in chat |
| `/reflect R1` | Reflection point: complementarity, core pressure, split test, "have we used it yet?" |
| `/new-plugin M02` | Scaffolds a plugin, but refuses unless the module is build approved |

## What stops this growing arms and legs

- **Charter questions Q1–Q6.** Every plugin answers exactly one, or it doesn't belong.
- **Split test.** Modules needing new kinds of data, users or sensitivity become separate tools sharing the file format.
- **Gate checker in the build.** Code before approval, jumping phases, or missing research notes fail `npm run check`.
- **Only you sign gates.** Claude Code is told never to write "Approved by: David".
- **Two release valves:** the Phase 1 walking skeleton shows the whole tool end to end early, and `spikes/` lets you try things without them becoming the product.

## Folder map

```
CLAUDE.md                      imports docs/PROJECT-RULES.md
docs/
  00-charter.md                purpose, questions, anti-goals, split test
  01-literature-review.md      research basis with evidence tags
  02-module-catalogue.md       modules, research basis, verification route
  03-architecture.md           core + plugins, contract, provenance, trust
  04-roadmap-and-gates.md      phases, stages S0–S7, gates, enforced rules
  05-data-model-draft.md       shared model for the Phase 0 paper test
  06-verification-plan.md      test cases and tolerances per module
  PROJECT-RULES.md             rules for Claude Code
  references.md                bibliography with what was read
  status.json                  live phase, stages and trust (read by the checker)
  decisions/                   ADR-0001 to ADR-0003 and template
  modules/                     research notes (template; one per module)
  gates/                       gate and reflection records (template)
scripts/check-gates.mjs        the gate checker
.claude/commands/              /status /research-module /gate-review /reflect /new-plugin
```

## Phase 0: what to do next

1. Read the charter and approve or change it.
2. Read the literature review and answer its open questions (§11).
3. Do the data-model paper test (`05-data-model-draft.md`): write MEKO power, one corvette deck and one of your submarine systems in the draft format.
4. Run `/gate-review G0`.
