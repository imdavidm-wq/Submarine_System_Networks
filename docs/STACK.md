# Stack: web-app profile

For tools and calculators that run in the browser: engineering calculators, explorers, small utilities. Reference project: **Grillage tool**.

| Part | Choice | Why |
|---|---|---|
| Language | TypeScript, `strict` | Type errors caught before running; Claude writes better TS than loose JS |
| Build | Vite, single-file output | `dist/index.html` opens from disk or GitHub Pages, no server |
| Tests | Vitest | Fast, same syntax as Jest, runs TS directly |
| UI | Plain DOM by default. Preact allowed if the UI has many interacting panels (record in `DECISIONS.md`) | Fewer dependencies, less to break |
| Node | Version in `.nvmrc` (used by CI too) | Same Node locally and in CI |

## Folder layout

```
src/core/      pure logic, no DOM: every function unit-tested
src/ui/        reading inputs, drawing results
src/main.ts    wires ui to core
tests/         *.test.ts, named after acceptance criteria
scripts/       check-dist.mjs (post-build checks)
docs/          proposal, verification matrix, reviews
references/    source material (PDFs git-ignored; list them in references/README.md)
```

## Rule of thumb

If it calculates, decides or transforms data, it goes in `src/core/` and gets a test. The UI should be too thin to need many tests.

## Saved files

If users save projects as JSON: give the file a `schemaVersion`, validate on load with a clear error, migrate old versions, and test the round trip (save → load → identical) plus a bad file and an old-version file.
