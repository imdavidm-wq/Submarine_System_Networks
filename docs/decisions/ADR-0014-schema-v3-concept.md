# ADR-0014: Schema v3, concept layout in the project file

Status: Proposed (pilot 3, 2026-12-08; David to review)
Date: 2026-12-08

## Decision

Add an optional `project.concept`:

- `layout`: the profile and what sits where.
  - `length_m`, `diameter_m`, `hullStart_m`, `hullEnd_m`;
  - `casing { x0_m, x1_m, height_m }`;
  - `compartments[] { id, name, x0_m, x1_m }`;
  - `decks[] { id, name, z_m }`;
  - `items[] { id, kind, x_m, z_m, side, count }`, where `kind` is one of compressor, bottle-group, mbt-blow, weapons, reducing-station, hyd-topup, diesel-start, bibs.
- `include`: the values of each architectural choice to enumerate.
- `dimensions`: main height, side offset, branch allowance, spool length.
- `detailRules`: the M07 rule format; empty means the built-in starter set.

The migration from v2 to v3 only bumps the version; network-only projects have no `concept`. Generated options are not stored, because they are recomputed from the concept. An option saved as a variant becomes ordinary design data, and the vessel's zones and boundaries are derived from the layout.

## Consequences

- One file holds both the concept study and any detailed variants derived from it.
- Coordinates are in metres from the bow and keel: enough for run-length estimates, with no hull geometry beyond a length and a diameter.
