# ADR-0001: Small core with switchable plugins

Status: Accepted (G0, 2026-12-07)
Date: 2026-12-06

## Context

The research shows no single method or thesis covers the need (literature review §9). Several methods with different maturity will be added over time, and you want to switch them on or off according to how much you trust them. You also want to avoid a tool that "grows arms and legs".

## Decision

Use a microkernel (plug-in) architecture [Richards; arc42-plugin]: a minimal core (model, files, registry, results store, trust display) and independent plugins of three kinds (authoring, analysis, exchange) that implement a versioned contract (`docs/03-architecture.md` §3).

## Consequences

- Each module can follow its own research and build path, and be switched off without breaking others.
- The contract becomes something that must be kept stable; changes to it need a decision record.
- More up-front design than a single app. Mitigated by the walking skeleton in Phase 1.

## Alternatives considered

- **Single app with features added over time.** Simpler at first, but trust cannot be isolated per feature and scope is hard to police.
- **Separate apps for every method.** Maximum isolation, but each would re-implement capture and files. Kept as the fallback for modules that fail the split test.
