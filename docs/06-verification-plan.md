# Verification and validation plan

**Verification** means the module does what its method says, checked against published or hand-worked results.
**Validation** means the results agree with a real boat.
Trust levels T0–T3 are defined in `04-roadmap-and-gates.md` §2.

## Test cases by module

| Module | Case | Source | Target | Tolerance | Notes |
| --- | --- | --- | --- | --- | --- |
| CORE | Round trip | — | Save → load gives identical model | Exact | Plus schema migration tests |
| CORE | Three-way plugin test | — | All tests pass with all on, each alone, none | Exact | In CI |
| M01 | Redraw MEKO and radial power networks | [Rigterink2014, Fig. 5.8] | 36 and 14 nodes | Exact | Edge count stated in our convention |
| M02 | MEKO vs radial | [Rigterink2014, Table 5.1] | Density 0.073 / 0.176; communities 5 / 4; quality 0.598 / 0.367 | Density exact; communities ±1; quality ±0.05 | Confirmed by the M02 spike: Edges, diameter and betweenness are all 2 × ours (connections 46 / 16; diameter 13 / 4 links; betweenness over unordered pairs). Communities seed-dependent for MEKO (5–6, Q 0.598–0.621): report best of N seeds with range (`docs/modules/M02.md`) |
| M02 | Corvette passageway | [Rigterink2014, Table 6.1] | 74 nodes; density 0.0359; 11 communities; quality 0.802 | Trend only | Network not published; rebuild from general arrangement would be approximate |
| M03 | Minnesota roads | [Rigterink2014, §4.3] | P = 0.013; P_ratio = 0.42; 78 communities | P within ±0.01; communities ±10% | Public dataset; match his γ procedure |
| M03 | Planar and non-planar toy graphs | Textbook (K5, K3,3) | Planarity test correct | Exact | Unit tests for the planarity routine |
| M03 | Engine example | [Sinha2013] | Structural complexity 548 vs 767 | ±2% | Only if the paper gives component and interface data |
| M04 | Zonal vs radial, 20 resolution steps | [Rigterink2014, §5.2.2] | Communities 14→4 and 5→4 | Endpoints ±1 | Depends on community method |
| M04 | Change list | Hand-built | Added, removed, rezoned items correct | Exact | |
| M05 | Small coupled example | Hand-built | DSM entries correct | Exact | Corvette for trends only |
| M06 | Two- and four-zone examples | Hand-built | Crossings by type correct | Exact | |
| M07 | Rule unit tests | [SchulzeBalhorn2025] style; [DEFSTAN02-136] hull-valve rule | Each rule fires only on its pattern | Exact | One test per rule |
| M07 | **Real system** | Your data | Parts by type vs final list | Agreed band, e.g. ±20% | Phase 6; run locally, only summaries leave |
| M08 | — | Your calibration data | Relative ranking of variants agrees with expert judgement | Qualitative first | Stays Experimental until calibrated |
| M12 (parked) | SSK energy balance | [Mukti2024OM] | Printed flows | ±1% | Only if unparked |

## Determinism

- All randomised algorithms (community detection, random comparison networks for P_ratio) take a seed from settings.
- For results that depend on randomness, report the spread over at least 10 seeds alongside the seeded result.

## Data handling for validation

- Real-system data never enters the repository or the app's code.
- Validation runs on your machine against a local project file.
- Only summary comparisons (counts by part type, percentage differences) are recorded in `docs/gates/`.
