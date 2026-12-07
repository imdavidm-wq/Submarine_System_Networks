# ADR-0004: Data dictionary for standard attribute keys and vocabularies

Status: Accepted (G0, 2026-12-07)
Date: 2026-12-07

## Context

The paper test (`docs/paper-test/findings.md`, F1) put three kinds of information into free-form `attrs{}`: pressure class on HP air edges (`class`), passage length on corvette edges (`length_m`, needed because [Rigterink2014] §6.1.1 weights passage edges in metres) and boundary-mounted nodes (`onBoundary`, see ADR-0005). The node categories (`conditioner`, `store`, `regulator`, `vertical`, `boundary-opening`) and the boundary type `none` used for weather doors were also invented while writing. If every project invents its own keys, plugins such as M02 (weighted metrics) and M06 (crossing rules) cannot rely on them. [Chalfant2014] recommends agreeing the data dictionary before code [A].

## Decision

Keep `attrs{}` open, but publish a data dictionary (provisional draft: `docs/data-dictionary-draft.md`, versioned with `schemaVersion`) that fixes:

- standard edge keys: `class` (pressure or voltage class, from a list per commodity), `sizeBand` (bore or rating band, from a list), `length_m` (number);
- the closed list of node `category` values;
- the closed list of boundary `type` values, adding `weather` (surface-ship weather-deck openings) alongside the existing submarine-oriented types.

Plugins may read only dictionary keys. Other keys are kept and shown but never analysed.

## Consequences

- Rules in M06/M07 can be written against known keys.
- The dictionary becomes a versioned artefact; adding a key needs a schema-version bump.
- The lists themselves need David's engineering input (open questions 2 and 3).

## Alternatives considered

- Promote each key to a first-class field: rejected for now. It would grow the core for every commodity.
- Leave `attrs{}` fully free: rejected. Plugins cannot use it reliably.
