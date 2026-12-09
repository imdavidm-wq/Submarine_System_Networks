# Pilot log: first build (first pass, David to review)

Started 2026-12-07 at David's request: "lets pretend that this is a pilot ... run through the first build of the model by going through each step without my approvals ... capture it and I will review altogether after the first build".

Everything below is an **assumption made to keep moving**. None of it is approved. Each line is for David to accept, change or reject at review.

## Where the pilot lives and why

| # | Assumption | Why | To undo or confirm |
|---|---|---|---|
| P1 | The pilot app is built in `spikes/pilot-skeleton/`, not in `src/` | `scripts/check-gates.mjs` rule 3 lets code into `src/core` and `src/plugins/<ID>` only with a gate record signed "Approved by: David", which Claude may never write, and the checker may not be weakened | After David signs `docs/gates/G1-research.md` and `docs/gates/G1-build.md`, move `model/`, `core/`, `plugins/` and `ui/` into `src/` (folder layout already mirrors it) |
| P2 | All pilot work is on branch `pilot/first-build`; `main` is untouched; nothing is pushed | David reviews it as one diff | Merge or discard the branch |
| P3 | `docs/status.json` is not changed; all modules stay at their current stages | Project rule 2 | Gate reviews |
| P4 | The pilot has its own `package.json` (preact, vite, vite-plugin-singlefile, typescript, vitest); the root `package.json` is unchanged | Keeps the root `npm run check` exactly as it was | Preact was approved by David on 2026-12-07; the others are already root dev dependencies |

## Gates treated as passed for the pilot only

| # | Assumption | Why |
|---|---|---|
| P5 | G1-research treated as passed; G0 condition 4 (David reads the literature review, open question 7) **waived for the pilot only** | David asked to proceed without approvals |
| P6 | S3 specs (CONTRACT, ACCEPTANCE TESTS) written for CORE, M01, M02 and treated as accepted | Same |
| P7 | ADR-0009 (technology) and ADR-0010 (plugin contract v1) written as "Proposed (pilot)" and followed by the code | Rule 6: contract decisions recorded before code |
| P8 | G1-build drafted with the approval line unsigned | Rule 2 |

## Answers assumed to the open questions in the research notes

| Note | Question | Assumed answer (the note's recommendation) |
|---|---|---|
| CORE | 1 Save results in the file? | Yes, saved with provenance, marked stale when inputs change |
| CORE | 2 Save by download acceptable? | Yes for Phase 1 |
| M01 | 1 Symbol set | None in Phase 1: plain shapes by node category |
| M01 | 2 How system data is held today | Unknown; CSV columns as in the M01 note |
| M02 | 1 Best-of-N or most frequent partition | Best-of-N with range (not used in M02-lite) |
| M02 | 2 Show ×2 numbers by default | No; only in verification output |

## Build-time assumptions

| # | Assumption | Why |
|---|---|---|
| P9 | The paper-test files in `docs/paper-test/` say `schemaVersion: 1` but use the pre-ADR-0005/0008 shape (`attrs.onBoundary`, `attrs.side`). The pilot loads them as **version 0** (the example loader sets `schemaVersion: 0` before migrating) | CORE conclusion 3 names them as the v0 fixture; editing the G0 evidence files was avoided |
| P10 | The validator rejects only structural faults (bad JSON, version, unknown references, unknown vocabulary). Modelling issues (C01–C06) are warnings from M01, never refusals | CORE conclusion 2, M01 conclusion 2. Note: C01 "unresolved reference" can therefore only be seen on data entered through the tables or CSV before it is applied; a file with one is refused by the core (AC-03) |
| P11 | Edits through the tables and CSV import apply even if they create C01–C06 warnings, but never if they would make the file structurally invalid (for example an edge to a missing node) | Validate-before-apply (CORE Q5); report-only checks (M01) |
| P12 | Trust for every pilot plugin is null (S0/S1 in `status.json`), so every result shows "Experimental: no evidence yet" | Trust comes from `status.json` only |
| P13 | The diagram uses zone `longitudinalOrder` with **forward on the left**; MEKO orientation is unknown (DECISIONS row 4), so its left/right is arbitrary | M01 conclusion 3 |
| P14 | Edge colours are by system; node shapes are by category (circle for most, square for switchboard and source, diamond for hull-valve and boundary-opening) | No symbol set yet (M01 open question 1) |
| P15 | `createdAt` is excluded from the save/load equality test only where the test recomputes results; saved files keep it | AC-02 compares the loaded model with the original file |

New entries are added at the bottom as the build goes.
| P16 | The v0 → v1 migration **drops system-level interfaces** (the HP air paper test had EL→HP and HP→HY), listing each drop in the "Opened" message. ADR-0007 says coupling is derived from shared nodes, and both were already shown by shared nodes | Found by the validator during the build; the alternative (refusing the paper-test files) would block the examples |
| P17 | CSV import **creates missing decks, systems and node types** and lists them. Systems get names from the data dictionary when the code is known (HP, LP, EL, HY, TB, PW); decks are ordered by first appearance | A new project must accept the MEKO CSV in one go (AC-11) |
| P18 | Nodes CSV accepts an optional **`category`** column (default `junction`, reported as assumed). Zones and boundaries CSV tables were added (`id,name,deck,longitudinalOrder,side` and `id,between,type`) | The M01 note listed only node and edge columns; without zones and boundaries C05 fires on every inter-zone connection |
| P19 | M01 runs as a plugin whose `compute` returns its check findings, so findings carry provenance; the Checks tab also shows them live | Simplest fit with contract v1 |
| P20 | Removing a node also removes its connections, and the app says which | Validate-before-apply would otherwise refuse every node removal |
| P21 | The UI was **not exercised in a browser by Claude** (the browser extension was not connected). The build compiles, the dev server serves every module, and all logic is covered by tests. Manual check M-01 is for David | Honest status |
| P22 | The import-rule check (AC-06) is a tested function in the pilot (`tools/checkImports.ts`), not yet `scripts/check-imports.mjs` in the root gate | Added to the root gate at promotion |

## Pilot 2: every active module (2026-12-08)

David: build all modules as a pilot in one run; invent what only he could supply, labelled; graphology approved; M12 and M13 stay parked.

| # | Assumption | Why |
|---|---|---|
| P23 | Schema v2 adds `pluginSettings` (ADR-0011, Proposed); contract gains optional `scope: 'project'` (ADR-0012, Proposed) | M02 seeds, M07 rules and M08 weights must be editable and in provenance; M04 and M08 need every variant |
| P24 | Neutral graph helpers (simple graph, BFS, components, diameter, seeded PRNG) live in `core/graph.ts` | Several plugins need them and plugins may not import each other; they hold no engineering judgement |
| P25 | The HP air example loader adds `via: [Z-CC]` to E06 and E07, from the file's own notes ("passes through Z-CC"); with the raw file M06 reports them as route unknown (tested) | Needed to reach the paper test's hand count of 6 bulkhead crossings |
| P26 | Import rule allows approved packages (graphology family) in plugins; any other package fails | Rule 5 is about plugin-to-plugin coupling; graphology was approved by David |
| P27 | **M02 full** reports connections, links and unordered-pair betweenness; Rigterink's ×2 figures shown in a hint line only | M02 note conclusion 1 and open question 2 (recommended answer) |
| P28 | **M03** P = K/C exactly as Rigterink Eq. 4.1 (read in §4.2), using M02's best partition; P_rand from 20 seeded G(n, m) random graphs. Planarity test hand-written (left-right criterion, Brandes 2009) instead of Boyer–Myrvold; verified on known graphs and 60 random graphs with known answers | No JavaScript planarity library found |
| P29 | **M03** Sinha C uses α = β = 1 (INVENTED), C2 counts each connection in both directions, C3 = graph energy / n | No component-complexity data for ship equipment |
| P30 | All three examples are planar, so P = 0 and P_ratio is undefined everywhere. M03's planarity score says nothing useful at this scale | Honest result; may matter only for large, dense networks (Rigterink used it on a 1,000+ node power grid) |
| P31 | **M04** pairs each variant with its parent, or with the first variant if no parents; multislice ω view deferred | Smallest useful comparison |
| P32 | **M06** counts one crossing per zone step; a boundary-mounted node on that boundary is the crossing's fitting, not an extra crossing. Penetration register columns INVENTED (DEF STAN 02-136 format not seen). Boundaries of type `none` are listed but not counted as penetrations | Matches the paper test's hand counts (A: 6 + 3; B: 6 + 2) |
| P33 | **M11** dimensions INVENTED (compartment 10 m, deck 2.5 m, side offset 3 m, 3 m within a zone); rectilinear path through zone centres. Rent-type fit shown as indicative; on all three examples the exponent is outside 0–1, so meaningless at this size | No hull geometry in the model by design |
| P34 | **M07** 25 INVENTED starter rules (node categories, connection ends by commodity, runs by commodity per metre/spool/run, crossings by boundary type). Passageways (commodity "personnel") generate no parts | Mechanism demonstration only; the real rules are David's (catalogue: "needs your rules") |
| P35 | **M08** equal INVENTED weights; composite = weighted mean of percentages against a baseline; warns when a variant's data is incomplete (unplaced, unknown routes or lengths, nodes with no rule) | Without the warning, MEKO vs radial read as "radial = 10 %" because radial has no placement |
| P36 | **M09** library of three INVENTED templates (zonal EL load centre, HP bottle group, trim manifold) with named connection points | Mechanism demonstration |
| P37 | **M10** three heuristics (spanning tree, close a ring, radial with hubs chained by compartment order). Proposals only; "Create variant" adds a child variant | Not optimisation; the catalogue's split-test watch applies if optimisation is wanted |
| P38 | **M14** answers Q1 in the manifest (contract allows one question); exports GraphML and CSV only; DEXPI and imports deferred | The catalogue lists "Q1–Q6 outputs" |
| P39 | The UI was exercised in Chrome by Claude this time: load examples, overlays, Results, Compare, Library (create a generated variant), Report; no console errors. File Open/Save dialogs and CSV file picking were not clicked through (covered by tests) | Browser extension connected for this run |

## Pilot 3: concept-stage HP air explorer (2026-12-08)

David's feedback on pilot 2: not usable at concept stage. He wants a simple layout input, systems generated by rules, architectural rules to explore, and detail outputs as early estimates. His answers: draw blocks on a profile; HP air only; explore topology, sources and redundancy, grouping and consumer numbers; an automatic option set with comparison.

| # | Assumption | Why |
|---|---|---|
| P40 | The tool's direction changes to "lay out, generate, compare" (ADR-0013, a charter change proposal) and schema v3 adds `concept` (ADR-0014) | David's feedback |
| P41 | The generic submarine is INVENTED: 70 m, Ø 7 m pressure hull from 8 to 62 m, 6 compartments, 2 decks, casing 10–60 m, equipment positions and counts | No boat data in the repository (rule 8) |
| P42 | Generator conventions are INVENTED: mains run fore and aft at one height (2.6 m); P/S mains 2 m off the centreline; a tee for each attached item; a branch rises or drops to its item; anything outside the pressure hull goes through a hull valve on the boundary it crosses (casing or MBT); a valve chest is formed only for 2 or more consumers in one compartment and main | Simplest rules that make the architectural differences visible |
| P43 | **Topologies:** spine (one centreline main); ring (P and S legs spanning all attachments, joined at both ends); split (P and S mains joined by one cross-connection amidships); radial (central manifold at the compressors' mean position, every item piped directly) | Common HP air and distribution styles; David to confirm the set |
| P44 | **Sources:** the number of compressors and bottle groups is an option, and the profile markers are positions only (used in turn). Separation alternates P/S sides. "Outside" moves bottle groups into the casing above their marker | Lets source count and separation be explored without redrawing |
| P45 | **Consumer numbers** scale every marker's count (rounded up, minimum 1) | Simplest scaling |
| P46 | **Detail rules** (`plugins/M07/hpair-rules.ts`) are INVENTED, and every one is editable on screen: 2 valves per hull opening, bulkhead stop valve per WT crossing, isolating valve per consumer, 3 valves and 4 bottles per bottle group, chest and manifold outlet valves per pipe, a joint at each pipe end, 6 m spools with 2 welds, a support every 1.5 m, a deck spigot per deck crossing | The "devil in the detail": needed, not explored |
| P47 | **Lengths** are rectilinear through the routing conventions; deck penetrations are counted where a run rises or drops through a deck line inside the hull | Geometry from the profile replaces M11's invented compartment sizes for generated designs |
| P48 | **Single-failure resilience** removes each pipe and each shared fitting (tee, chest, manifold, hull valve) in turn and counts consumers left with no path to any source. A consumer's own branch always loses 1, so 1 is the best possible. Indicative only; touches the parked M13 | Gives the architectural choices a "goodness" to trade against parts |
| P49 | The trade-off chart outlines options not beaten on both chosen axes (lower is better, except consumers) | Standard non-dominated filter |
| P50 | "Save as variant" replaces the project's vessel with the one derived from the concept and drops empty variants; it refuses if other variants don't fit | Keeps the file valid |
| P51 | Header controls for examples, export and report are shown only in Detailed model; there is no concept-level report yet | Keeps the concept screen simple |
| P52 | **Verification:** 102 tests (generator values worked by hand, with the reasoning written in the tests); headless Edge walkthrough via the DevTools protocol: drag a bulkhead and an item, untick Radial (32 → 24 options), sort, select, change the chart axis, edit a detail rule (backup valves 1 → 3 adds 8 valves = 4 hull openings × 2), save as variant, compute the detailed results; no console errors. The Claude-in-Chrome screenshots froze on this page, so the headless route was used | Honest status |

## Pilot 4: one concept tool for a single system (2026-12-08)

David's feedback on pilot 3, and his answers: a generic single-system definition with an HP air preset; consumer spec of level, criticality, demand and duty, and storage only; transfer items generated by rules only; discounted options shown greyed with the reason.

| # | Assumption | Why |
|---|---|---|
| P53 | ADR-0015 (Proposed): one mode, one system per model, three kinds of rule, a dashboard; the "Detailed model" UI removed (`git rm`; history keeps it). The engine plugins and their tests are kept | David's feedback |
| P54 | **Too many options:** pilot 3's source counts, bottles in or out, and separation were layout facts, not connection choices. Pilot 4 fixes equipment from the layout; the option space is topology × grouping × conversion placement × vital supply (32), then design rules discount | David: "are we accidentally introducing too much variability?" |
| P55 | The **vital supply** choice (shared, or own reducing station off the main) was added after the starter rules discounted all 16 options of the first cut. Every one failed because vital emergency-breathing points shared a reducing station. It is an architectural decision the engineer should see | Found while building; recorded |
| P56 | HP air preset specs are INVENTED (`model/presets.ts`): levels 300 / 200 / 40 / 7 bar, tolerance 20 bar, demands, criticality (MBT blow and BIBS vital; MBT blow storage only), interfaces (compressor: EL power, cooling water, control; chest: control) | No real data in the repository |
| P57 | **G1:** a consumer more than the tolerance below supply goes through a reducing station at the lowest standard level ≥ its need. Central = one per level at the mean position of its consumers; local = one per level per compartment. Stations are self-acting (no interfaces) | After [Mukti2022] §5.5 (reducing station serving several pressures) |
| P58 | **G2:** a storage-only consumer gets a dedicated line from the nearest storage (by distance), with its own station if needed. Storage stays connected to the main for charging | Emergency blow must work with sources and EL lost |
| P59 | **Pipe size band** from demand carried: branches carry their consumer's demand; chests and stations the sum; mains the total demand of consumers on the main. Bands INVENTED (XS ≤ 0.5, S ≤ 2, M ≤ 8 Nm³/min, L above) | Simplest demand-based sizing |
| P60 | **Failure analysis:** one pipe or one generated fitting (tee, chest, manifold, station, hull valve) at a time; supply = any source or storage. "Shared failure" = one that cuts off 2 or more consumers. Equipment items themselves are not failed | Keeps "own branch" losses out of the criticality rule |
| P61 | **Starter design rules** (INVENTED): D1 vital consumers survive any single shared failure; D2 storage-only consumers supplied with all sources lost; D3 no single failure loses more than 6 | Shows discounting; David to set real requirements |
| P62 | **Detail rules** gain matching by item type and by level; the HP air rules now include reducing stations (assembly, inlet isolating valve, relief valve). Pipe and joint rules apply to any carrier | Rules for generated items; one system per model |
| P63 | **Dashboard:** overview (feasible first, inline bars relative to the option set), matrix (topology × other choices, hatched = discounted), selected design with KPI tiles (range marker, Δ vs pinned), diagram (overlays: levels, crossings, failure heat, criticality, M02 groupings; click to fail; hover for the length breakdown), panels (failures, crossings strip and register, parts, interfaces, structure, design rules, compare up to 2 pinned) | David: a dashboard to choose which design to view |
| P64 | Generated item IDs (T1, CV-40 …) differ between options, so "compare" shows KPIs and counts of item types, not M04's item-by-item change list | Item-level diff is meaningless across generated designs |
| P65 | **Verification:** 106 tests (hand-worked generator, conversion, storage-only, failure, design- and detail-rule cases); headless Edge walkthrough via the DevTools protocol: change diesel start to 300 bar → its conversion disappears; add a type and place it; untick Radial (32 → 24); add a design rule; add a detail rule (2 gauges per reducing station: other parts 299 → 321 = 11 stations × 2); pin 2 and compare; fail a pipe and a reducing station (4 consumers marked lost); hover a pipe (4.7 m = 3.7 fore–aft + 1 allowance); overlays; structure; crossings strip; no console errors | Honest status; Open and Save dialogs not clicked through (covered by round-trip tests) |

## Pilot 4.1: failure scenarios, resilience metrics and ranking (2026-12-08)

David: "the single spine is really basic … but is coming out on top. do we have all the right metrics … and done all the right failure mode tests?" His answers:
- failure modes: an isolated leak, compartment loss, side damage, equipment and supporting-system loss;
- ranking: a trade-off set plus his weights;
- metrics: path redundancy, flow, isolation, and a weight proxy.

| # | Assumption | Why |
|---|---|---|
| P66 | Diagnosis recorded in ADR-0016: "top" was a sort by valves; the tests were lenient; the generic boat feeds the spine from both ends | Answering David's question honestly |
| P67 | **G8 valve positions** (INVENTED, switchable): every item end, a root valve on each branch, a stop valve at each WT bulkhead crossed; tees have none. Recorded on edges; node and edge counts are unchanged | Leaks must be isolated between valves |
| P68 | **Leak:** consumers whose own branch (consumer → pass-through hull valve or dedicated reducing station → first tee or shared fitting) is in the shut-in section are "isolated with it" in any design and not counted; only consumers beyond count | Otherwise every design fails equally and nothing is learnt |
| P69 | **Side damage extent:** one side of a compartment to just past the centreline (INVENTED), so a centreline main is inside either side's damage, and only runs on the other side escape | The first cut made the centreline immune and flattered the spine |
| P70 | **Compartment loss** removes everything in the compartment and every pipe passing through it. Supporting-system loss removes every item that lists that system (compressors need EL power; chests and some consumers need Control) | Simple, explainable extents |
| P71 | **Redundancy** = vertex-disjoint routes (max 2) from a consumer's attachment point to any supply. A consumer fed straight from storage counts 1 | Standard graph measure; conservative |
| P72 | **Flow:** each consumer's demand is routed along its shortest path from the nearest supply. There is no simultaneity or parallel sharing. Size bands now follow this flow | A proxy, not hydraulics |
| P73 | **Weight index** factors INVENTED (XS 0.5 / S 1 / M 2 / L 4 per metre, 5 per valve, 20 per hull penetration), editable in the system panel | Relative only |
| P74 | **Starter rules changed:** D1 is now "vital consumers survive an isolated leak"; D3 is "worst leak ≤ 6 lost beyond"; D4 "vital consumers survive compartment loss" is **off** by default, because it fails every option for a layout reason (the fwd MBT blow depends only on the fwd bottle group) | Keeps the dashboard informative; the finding is reported |
| P75 | **Ranking:** default criteria are weight index, bulkhead penetrations, valves, worst leak, worst compartment loss and vital redundancy, with equal weights (INVENTED). The score is the default sort; the ★ set needs no weights | David's choice: a trade-off set plus weights |
| P76 | **Results** (generic boat): 16/32 meet the rules; spine 92 ★ and ring 87 ★; with resilience ×5, ring 96 and spine 95. With the fwd bottle group moved aft: ring 85 leads, and the cheaper spine options fail D1/D3 (16 consumers lost beyond one leak). No rule or weight was tuned to produce either result | Honest report |
| P77 | **Verification:** 126 tests (hand-worked sections, leaks, compartment, side, equipment, supporting-system, redundancy, flow, weight, scenario rule, trade-off set and score). Three of my own hand expectations were wrong at first, and each correction is explained in its test. Headless Edge walkthrough: ranking weights change the order; a pipe click shuts in a 12-pipe section; a compressor click is covered by storage; side damage is shaded; isolation and flow overlays; a scenario rule added; no console errors | Honest status |
| P78 | **Not modelled:** double failures, pressure drop and flow capacity, valve operability and maintenance access, realistic damage extents | For David to prioritise |

## Pilot 4.2: electrical distribution example and system line-up export (2026-12-09)

David: "can you add a section example for the electrical distribution system. also can you have an export button for system lineup … look more like a system diagram … in a format that is editable." His answers: all three formats (draw.io, SVG, DXF); both a schematic and a to-scale view; a conventional SSK.

| # | Assumption or decision | Why |
| --- | --- | --- |
| P79 | **Electrical example is INVENTED,** not from any boat: 2 diesel generators (MCH), main battery (AUX), 440 V AC main; standard levels 440 / 115 / 24 V; consumers propulsion motor 2000 kW (vital), HP air compressor motors 90 kW, hydraulic pumps 75 kW, trim/ballast pumps 30 kW, galley 60 kW, sonar/combat 40 kW at 115 V (vital), lighting 5 kW at 115 V, navigation/comms 2 kW at 24 V (vital), emergency lighting 0.3 kW at 24 V (vital, battery only) | Public repository: published or invented examples only |
| P80 | **Size bands** by routed load: XS ≤ 5 kW, S ≤ 50, M ≤ 500, L above. Weight factors XS 0.2 / S 0.5 / M 2 / L 6 per metre, 2 per breaker, 20 per hull penetration (INVENTED) | Relative ranking only |
| P81 | **Same generator and option space** as HP air, with a vocabulary per system: reducing station → transformer/converter, valve chest → distribution board, central manifold → main switchboard, main tee → busbar joint, hull valve → hull cable penetrator, valve → circuit breaker, pipe → cable. Internal keys are unchanged | One engine for every distribution system; the words are data |
| P82 | **G8 for electrical:** a breaker at each item end and at the branch root; no bulkhead "stop valves" (cables cross WT bulkheads through glands, not isolators) | Closer to practice; editable |
| P83 | **A fault is treated like a leak:** the breakers around the faulted section open. Protection discrimination, fault level and voltage drop are **not** modelled | Keeps one scenario engine; stated limit |
| P84 | **Detail rules (INVENTED):** generator breaker; battery breaker and fuse; converter input and output breakers; board enclosure plus an outgoing breaker per circuit; switchboard section plus a feeder per circuit; busbar joint box; consumer starter/isolator; hull penetrator and gland; termination per cable end; cable and tray per metre; WT gland per bulkhead and deck crossing | Order of magnitude only |
| P85 | **Result** (generic boat, starter rules, equal weights): 13 of 32 options meet every rule; ring · direct · local conversion · vital on own supply leads (74 ★) | Honest report; no rule or weight tuned |
| P86 | **Line-up export:** one neutral drawing model, three writers (draw.io mxfile, uncompressed, with attached connectors and layers; SVG with page and layer groups; DXF R12 ASCII with LINE / CIRCLE / TEXT on layers HULL, BULKHEAD, MAIN, BRANCH, SYMBOL, VALVE, TEXT, TITLE). No new dependency | Editable in common tools; R12 for the widest CAD compatibility |
| P87 | **Schematic conventions (mine, not a drawing standard):** one column per compartment fwd → aft; port main above, stbd below (a spine sits on the upper line); branch trees above the port main and below the stbd main; simple symbols (circle with a letter for equipment, red ring for vital, two circles for a transformer, triangle for a reducing station, square or bow-tie for an isolation point); converters and penetrations labelled by level only; names wrapped to two lines of 18 characters; consumers show level and demand, not zone | Readable first; David to say which standard to follow |
| P88 | **Verification:** 143 tests (11 new for the line-up: one symbol per node and one connector per edge for all 64 options, no symbol overlap, fwd → aft order, title block, both pages; draw.io and SVG well-formed; draw.io edges attached to existing cells; DXF sections, layers and EOF). Headless Edge: New → Electrical, Export line-up in each format through the button, files downloaded, the SVG rendered as a readable diagram, no console errors. **Not checked:** opening the files in diagrams.net, Inkscape or AutoCAD themselves | Honest status |
