# G0 paper test: findings

Phase 0, Foundations. Date: 2026-12-07. Tests the draft model in `docs/05-data-model-draft.md` against hand-written networks. Evidence tags: **[E]** read in source, **[A]** abstract or secondary, **[I]** inference.

## Networks

| File | Basis | Status | Nodes | Connections |
| --- | --- | --- | --- | --- |
| `meko-power.json` | [Rigterink2014] Fig. 5.8 | **Not written.** The figure is an image and cannot be read yet (see Blocker) | expected 36 (MEKO), 14 (radial) | expected 46, 16 |
| `corvette-deck.json` | Invented, using the method of [Rigterink2014] §6.1.1 | Written | 21 | 20 |
| `submarine-hp-air.json` | Simplified from [Mukti2022] Table 5.9; compartments invented | Written, 2 variants | A 21 / B 20 | A 22 / B 21 |

Counts were made by hand, then confirmed by `spikes/paper-test-check/check.mjs`. It reports 0 unresolved references, and its counts and densities match the hand values (corvette 40/420 = 0.0952; HP A 44/420 = 0.1048; HP B 42/380 = 0.1105).

### Blocker: MEKO network

Fig. 5.8 (PDF p.94) is a raster image. PDF page rendering is not available in this environment (installing poppler was refused by the session's permission check). Two routes: David approves the install, or David pastes screenshots of Fig. 5.8 (a) and (b). Transcribing without seeing the figure would mean inventing it, so it was not attempted.

### Edge convention: confirmed by two tables [E]

The data-model draft says Rigterink's "Edges" column counts adjacency-matrix entries, so it is twice the number of connections. Two independent tables agree, by hand calculation with density = Edges / (n(n−1)):

- Table 5.1 MEKO: 92 / (36 × 35) = 0.0730 and 92 / 36 = 2.556, matching the published 0.073 and 2.556. Radial: 32 / (14 × 13) = 0.1758 and 32 / 14 = 2.286, matching 0.176 and 2.286. So there are 46 and 16 connections.
- Table 6.1 passageway: 194 / (74 × 73) = 0.0359 and 194 / 74 = 2.62, matching. So there are 97 connections.

This is the expected-value basis for the M01/M02 tests in `docs/06-verification-plan.md`.

## What fitted [I]

- Systems, node types, zones, decks and boundaries were enough to describe both networks with no new entities.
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
| F5 | `node.deck` duplicates `zone.deck` and can disagree with it (the checker had to test consistency) | All nodes | Recommend deriving deck from zone. Not an ADR yet; open question 4 |
| F6 | Zones outside the pressure hull (MBTs, casing) were forced to have a deck and an order, which mean little there | Z-MBTF, Z-MBTA, Z-CAS | Open question 5 |
| F7 | Variant B reused edge id E09 with a different endpoint (J-AP→HV-BOA became J-AP→BO-A). It is unclear whether M04 should treat this as the same edge | HP variant B | Rule for M04 research (Phase 2): an edge id is kept only while both endpoints are unchanged. Logged for the M04 note, not a G0 change |
| F8 | Each variant is a full copy (20 of 21 nodes identical) | HP variants | Accept for now: simple and diff-able. Revisit only if files get large |

Hand counts that depend on F3, for M06's later test (HP variant A): **main watertight bulkhead crossings = 6** (E06 ×2, E07 ×2, E12, E16) **only if** the E06/E07 routes are known; **pressure-hull crossings = 3** (E10, E15, E17). Variant B: 6 and 2.

## Answers to the draft's open questions

1. **Frame numbers?** Not needed for this test; `longitudinalOrder` was enough [I]. M11 (run length) may need positions. Defer to its research (Phase 7).
2. **"via" list on edges?** Yes. See F3 and ADR-0006.
3. **Size band on edges from the start?** Yes as a dictionary key (`sizeBand`), not a mandatory field. See ADR-0004. The bands themselves need David (open question 3).
4. **Confidence attribute?** Nothing in this test needed it. Recommend not adding it now (core stays small). David to decide.

## Deviation from the roadmap

The roadmap asks for "one corvette deck from Ch. 6". Rigterink publishes the Cougar-108 passageway network only as an image and summary statistics (Table 6.1). The deck here is therefore invented using his method, and tests the model, not his numbers. Logged in `DECISIONS.md`.
