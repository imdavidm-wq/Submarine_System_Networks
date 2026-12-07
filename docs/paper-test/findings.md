# G0 paper test: findings

Phase 0, Foundations. Date: 2026-12-07. Tests the draft model in `docs/05-data-model-draft.md` against hand-written networks. Evidence tags: **[E]** read in source, **[A]** abstract or secondary, **[I]** inference.

## Networks

| File | Basis | Status | Nodes | Connections |
| --- | --- | --- | --- | --- |
| `meko-power.json` | [Rigterink2014] Fig. 5.8, transcribed by hand from David's screenshot (`references/Rigterink Fig 5.8.png`) | Written, 2 variants. MEKO placement inferred from text p.78; radial unplaced | MEKO 36 / radial 14 | MEKO 46 / radial 16 |
| `corvette-deck.json` | Invented, using the method of [Rigterink2014] §6.1.1 | Written | 21 | 20 |
| `submarine-hp-air.json` | Simplified from [Mukti2022] Table 5.9; compartments invented | Written, 2 variants | A 21 / B 20 | A 22 / B 21 |

Counts were made by hand, then confirmed by `spikes/paper-test-check/check.mjs`. It reports 0 unresolved references, and its counts, densities and diameters match the hand values (MEKO 92/1260 = 0.0730, 13 links; radial 32/182 = 0.1758, 4 links; corvette 40/420 = 0.0952; HP A 44/420 = 0.1048; HP B 42/380 = 0.1105).

### MEKO transcription [E]/[I]

Topology [E]: the port main is the chain 1–…–12 (11 links) and the stbd main is the chain 25–…–36 (11 links). Each node k from 13 to 24 joins port node k−12 and stbd node k+12 (24 links). Total 46, matching Table 5.1 without adjustment. Radial: 16 links, matching.

Placement [I]: the text says port and stbd mains run at tank top, with one centreline load centre per watertight compartment on 3 deck [E]. The ladder structure therefore reads as 12 compartments, with nodes 13–24 as load centres. Which end is forward is not stated. On this reading the MEKO mains cross 22 main watertight bulkheads (11 per main), and the load-centre feeders cross none.

### Edge convention: confirmed by two tables [E]

The data-model draft says Rigterink's "Edges" column counts adjacency-matrix entries, so it is twice the number of connections. Two independent tables agree, by hand calculation with density = Edges / (n(n−1)):

- Table 5.1 MEKO: 92 / (36 × 35) = 0.0730 and 92 / 36 = 2.556, matching the published 0.073 and 2.556. Radial: 32 / (14 × 13) = 0.1758 and 32 / 14 = 2.286, matching 0.176 and 2.286. So there are 46 and 16 connections.
- Table 6.1 passageway: 194 / (74 × 73) = 0.0359 and 194 / 74 = 2.62, matching. So there are 97 connections.

This is the expected-value basis for the M01/M02 tests in `docs/06-verification-plan.md`.

### Diameter: published values are also doubled [I]

By hand, the longest shortest path is 13 links in MEKO (load centre 24 → 12 → … → 1 → load centre 13) and 4 links in radial (6–5–7–11–12). Table 5.1 publishes 26 and 8, exactly twice. This is consistent with each connection having been entered twice (weight 2) in his adjacency matrix. For M02 verification: compare diameter as 2 × links, or state our convention. Community count and modularity quality are unaffected by uniform weights; betweenness values need checking at M02 research.

## What fitted [I]

- Systems, node types, zones, decks and boundaries were enough to describe all three networks with no new entities.
- A node belonging to several systems (compressors in HP and EL; the hydraulic top-up node in HP and HY) expressed coupling naturally.
- `directed` per edge handled mixed flow (bidirectional ring main, one-way branches to users).
- Variants with stable node IDs worked: variant B differs from A by one moved node (BO-A), one removed node (HV-BOA) and one removed edge (E10).
- `longitudinalOrder` was enough placement for everything in this test; no frame numbers were needed.

## Findings (what did not fit)

| # | Finding | Where it showed | Proposed fix |
| --- | --- | --- | --- |
| F1 | Pressure class, passage length and several node categories had to be invented in free `attrs{}` or new category names | HP edges `class`; corvette `length_m` (Rigterink weights passage edges in metres [E]) | ADR-0004: data dictionary of standard keys and closed vocabularies, including a `weather` boundary type |
| F2 | Hull valves and doors sit on a boundary, not in a zone | HV-BOA, HV-EBF, HV-EBA; N03, N08, N10, N11, N12, N15 | ADR-0005: optional `node.boundary` |
| F3 | Runs through intermediate zones cannot be expressed, so crossings are undetermined | E06, E07 run MC → CC → FC; CC is on a different deck, so zone order cannot infer the route | ADR-0006: optional `edge.via[]` |
| F4 | `interface.from/to` is ambiguous (system or node?) and duplicated coupling already shown by shared nodes | I1, I2 in the HP sketch | ADR-0007: interfaces refer to nodes; coupling is derived |
| F5 | `node.deck` duplicates `zone.deck`, but a watertight compartment spans decks (MEKO mains at tank top, load centre on 3 deck, same compartment), so the node's deck cannot be derived | MEKO all compartments | ADR-0008: `zone.deck` optional; `node.deck` kept and checked only when the zone has a deck. Reverses the first suggestion to derive deck from zone |
| F6 | Zones outside the pressure hull (MBTs, casing) were forced to have a deck, which means little there | Z-MBTF, Z-MBTA, Z-CAS | ADR-0008 (`zone.deck` optional). `longitudinalOrder` kept: fwd/aft still matters |
| F7 | Variant B reused edge id E09 with a different endpoint (J-AP→HV-BOA became J-AP→BO-A). It is unclear whether M04 should treat this as the same edge | HP variant B | Rule for M04 research (Phase 2): an edge id is kept only while both endpoints are unchanged. Logged for the M04 note, not a G0 change |
| F8 | Each variant is a full copy (20 of 21 nodes identical) | HP variants | Accept for now: simple and diff-able. Revisit only if files get large |
| F9 | Port and stbd items in one compartment cannot record their side (only zones have `side`) | HP CMP-P/S, DR-P/S; MEKO mains (held in `attrs.side`) | ADR-0008: optional `node.side` |
| F10 | The radial network has no placement in the source, but `zone` is mandatory | Radial, all 14 nodes left without a zone | ADR-0008: `node.zone` optional ("unplaced") |
| F11 | MEKO and radial share no node identity (Node 3 in each is a different item), so they are not variants of one design in the M04 sense | meko-power.json | Kept as variants, with distinct id prefixes (M, R). M04 research should define "comparable variants" |

Hand counts that depend on F3, for M06's later test (HP variant A): **main watertight bulkhead crossings = 6** (E06 ×2, E07 ×2, E12, E16) **only if** the E06/E07 routes are known; **pressure-hull crossings = 3** (E10, E15, E17). Variant B: 6 and 2.

## Answers to the draft's open questions

1. **Frame numbers?** Not needed for this test; `longitudinalOrder` was enough [I]. M11 (run length) may need positions. Defer to its research (Phase 7).
2. **"via" list on edges?** Yes. See F3 and ADR-0006.
3. **Size band on edges from the start?** Yes as a dictionary key (`sizeBand`), not a mandatory field. See ADR-0004. Provisional bands are in `docs/data-dictionary-draft.md`, to be checked against DEF STAN 02-136.
4. **Confidence attribute?** Nothing in this test needed it. Not added (core stays small). Provisional, David to confirm.

## Deviation from the roadmap

The roadmap asks for "one corvette deck from Ch. 6". Rigterink publishes the Cougar-108 passageway network only as an image and summary statistics (Table 6.1). The deck here is therefore invented using his method, and tests the model, not his numbers. Logged in `DECISIONS.md`.
