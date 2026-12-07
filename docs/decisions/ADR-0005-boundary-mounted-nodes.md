# ADR-0005: Nodes mounted on a boundary

Status: Accepted (G0, 2026-12-07)
Date: 2026-12-07

## Context

Hull valves (HP air sketch: HV-BOA, HV-EBF, HV-EBA), watertight doors and weather doors (corvette deck: N03, N08, N10…) sit on a boundary, not inside a zone. The draft model only allows `zone`, so the paper test had to place them in an arbitrary adjacent zone and record the boundary in `attrs.onBoundary` (findings F2). M06 needs to count penetrations by boundary type (for example the pressure hull and DEF STAN 02-136 watertight-integrity rules [DEFSTAN02-136]), so this must be reliable, not a free attribute.

## Decision

Add an optional `boundary` field to `node` (a boundary id). When it is set, `zone` is still required and names the side the item is fitted or operated from. Consistency check: `zone` must be one of the boundary's `between` zones.

## Consequences

- Penetration counts per boundary become a direct query.
- One extra consistency check in M01.
- Edges that cross a boundary without a boundary node (an unvalved penetration) are still detectable from zone change.

## Alternatives considered

- Keep `attrs.onBoundary`: rejected, see ADR-0004 (plugins would depend on an undeclared key).
- Model boundaries as nodes: rejected. It mixes vessel layout into system graphs and distorts every network metric.
