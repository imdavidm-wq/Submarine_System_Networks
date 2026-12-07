# Data dictionary (draft for G0)

Status: **provisional.** These are best guesses by Claude at David's request (2026-12-07), to be confirmed or corrected by David at G0. They support ADR-0004. Nothing here is a requirement from a standard unless a source key is given.

## Systems (first set)

| Code | Name | Commodity | Basis |
| --- | --- | --- | --- |
| HP | HP air | air | [Mukti2022] §5.5 |
| LP | LP air | air | [Mukti2022] §5.5 |
| EL | Electrical power | electrical power | [Mukti2022]; [Rigterink2014] Ch. 5 |
| HY | Main hydraulic | hydraulic oil | [Mukti2022] §5.5 |
| TB | Trim and ballast | sea water | [Mukti2022] §5.5 (named as adjacent to HP) |
| PW | Passageways | personnel | [Rigterink2014] §6.1.1 |

## Node categories (closed list)

`source`, `conditioner`, `store`, `regulator`, `junction`, `switchboard`, `user`, `hull-valve`, `boundary-opening`, `vertical`, `terminal`

Each project defines its own `nodeTypes`, but every node type must use one of these categories.

## Boundary types (closed list)

`pressure-hull`, `main-wt-bulkhead`, `minor-bulkhead`, `deck`, `weather`, `none`

`weather` is new (surface-ship weather-deck openings, corvette paper test).

## Standard edge attribute keys

| Key | Type | Values | Notes |
| --- | --- | --- | --- |
| `class` | text | per commodity, below | pressure or voltage class |
| `sizeBand` | text | `XS`, `S`, `M`, `L` | below |
| `length_m` | number | metres | passage or run length where known |
| `notes` | text | free | never analysed |

**`class` by commodity (provisional):**

- air: `HP` (storage pressure; military HP air bottles 276–300 bar [Mukti2022] [E]), `reduced` (after a reducing station), `LP`.
- electrical power: `main` (generation and main distribution), `distribution` (load centre to consumers), `DC`.
- hydraulic oil: `main`, `return`.
- other commodities: none until needed.

**`sizeBand` (provisional, invented limits):** `XS` ≤ DN15, `S` DN20–50, `M` DN65–150, `L` > DN150. For cables, use the same letters for rating bands to be defined. These limits must be checked against the critical hole size rule in the current issue of DEF STAN 02-136 before M06 uses them [DEFSTAN02-136]; that check has not been done.

## Not included

- **Confidence attribute (sketched vs agreed):** not added. The paper test did not need it, and the core stays small. Revisit at R1 if M04 comparisons need it.
