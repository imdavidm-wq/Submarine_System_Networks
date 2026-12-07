# ADR-0008: Placement fields on zones and nodes

Status: Accepted (G0, 2026-12-07)
Date: 2026-12-07

## Context

The paper test (`docs/paper-test/findings.md`, F5, F6, F9, F10) found four placement problems with the draft model:

- A watertight compartment spans several decks. In the MEKO network the port and stbd mains sit at tank top and the load centre on 3 deck, all in the same compartment [E] [Rigterink2014 p.78]. A zone with one `deck` cannot hold all three.
- Zones outside the pressure hull (MBTs, casing) had to be given a deck that means little there.
- Port and stbd items in the same compartment (HP compressors P/S; MEKO port and stbd mains) cannot record their side, because only zones have `side`.
- Networks taken from the literature often have no placement at all (the radial network in Fig. 5.8b), but the draft makes `zone` mandatory.

## Decision

- `zone.deck` becomes **optional**. Leave it out for zones that span decks (a watertight compartment) or have no meaningful deck (external tanks, casing).
- `node.deck` stays, and is optional. It is checked against `zone.deck` only when the zone has one.
- Add an optional `node.side` (P/C/S).
- `node.zone` becomes **optional**. A node without a zone is "unplaced". Plugins that need placement (M06, M07, M11) list unplaced nodes and exclude them, and their report says so.

## Consequences

- Topology-only work (M02 on literature networks) does not need invented placement.
- M01 must show unplaced nodes clearly so they get placed before placement analyses.
- This reverses the earlier suggestion in the findings (F5) to derive a node's deck from its zone.

## Alternatives considered

- One zone per compartment per deck per side: rejected. It triples zone counts and adds fictitious boundaries between sides of one space.
- A placeholder "unplaced" zone: rejected. It would be counted as a real zone by crossing analyses.
