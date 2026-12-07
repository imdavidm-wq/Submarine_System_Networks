# ADR-0006: Optional "via" zones on edges

Status: Accepted (G0, 2026-12-07)
Date: 2026-12-07

## Context

Open question 2 in `docs/05-data-model-draft.md` asked whether runs that pass through intermediate zones need to list them. The paper test answers yes (findings F3). In the HP air sketch, the ring-main legs E06 and E07 run from the machinery compartment to the fwd compartment through the control compartment. With only `from` and `to` zones, the crossings cannot be counted: the end zones are not adjacent, and `longitudinalOrder` cannot be used to infer the path because the control compartment is on a different deck. A hand count gives 6 main-watertight-bulkhead crossings in variant A with the intermediate zone known. Without it, E06 and E07 (4 of the 6) are undetermined.

## Decision

Add an optional ordered `via: [zoneId…]` to `edge`, listing the zones between the end nodes' zones. If `via` is absent, M06 treats the edge as crossing only a boundary that directly joins its end zones, and flags edges whose end zones share no boundary as "route unknown".

## Consequences

- Crossing counts become exact where the engineer states the route, and are honestly flagged where not.
- Changing a route changes the edge (relevant to M04 comparison).
- Concept-stage users can leave `via` empty and still get a warning list.

## Alternatives considered

- Insert pass-through junction nodes in each zone: rejected. It adds nodes with no engineering meaning and changes M02 structure metrics.
- Infer the route from zone order: rejected. It fails across decks, as the paper test showed.
