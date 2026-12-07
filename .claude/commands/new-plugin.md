---
description: Scaffold a plugin, only if docs/status.json shows it is build approved (S4).
argument-hint: <module ID, e.g. M02>
---

Scaffold plugin **$ARGUMENTS**.

1. Read `docs/status.json`. If $ARGUMENTS is below S4, **stop**: say what stage it is at, and that the route is `/research-module`, then `/gate-review`. Offer a spike in `spikes/` if David wants to experiment.
2. Run `node scripts/check-gates.mjs` and confirm it passes before creating anything.
3. Read the CONTRACT and ACCEPTANCE TESTS sections of `docs/modules/$ARGUMENTS.md` and the contract rules in `docs/03-architecture.md` §3.
4. Create `src/plugins/$ARGUMENTS/` with `manifest.ts`, `compute.ts`, `view.tsx` and `tests/`, implementing the manifest fields exactly as specified. Import only from `src/core` and `src/model`.
5. Write the acceptance tests first, named as in `docs/06-verification-plan.md`, and expect them to fail until the method is implemented.
6. Results from this plugin must show as Experimental until a gate moves it to S6.
7. Run `npm run check` and report.
