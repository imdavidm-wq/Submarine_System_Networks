# ADR-0002: One shared design model; analysis plugins never change it

Status: Accepted (G0, 2026-12-07)
Date: 2026-12-06

## Context

All candidate modules M01–M09 use the same kinds of data: typed nodes, typed connections, systems, zones and boundaries (literature review §4.1, §7). The US Navy's LEAPS shows a shared product model can serve many tools, and also that vocabulary mismatches and missing concepts cause pain [Chalfant2014].

## Decision

- One design model (`docs/05-data-model-draft.md`), with a data dictionary agreed at G0 and a schema version with migrations.
- Only authoring plugins (M01, M09) change design data, and only through core commands.
- Analysis plugins read design data and write only to their own results namespace, with provenance.
- The model will not hold hull geometry, weights, operating conditions, efficiencies, damage scenarios or costs. Needing them triggers the split test.

## Consequences

- Switching analysis plugins on and off is safe by construction.
- Results can be marked stale automatically when the design changes.
- Some future modules (energy, vulnerability) will probably become separate tools reading the same file format.
