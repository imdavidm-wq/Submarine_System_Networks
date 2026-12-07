# Module catalogue

Each module is a plugin with its **own development path** (see `04-roadmap-and-gates.md` §2). The live stage and trust level of each module is held in `docs/status.json`, which the gate checker reads. This catalogue says what each module is for and what research supports it.

All modules except M01 and M09 **read** design data and **write only their own results**. That is what makes them safe to switch on and off.

"Phase" is the earliest programme phase in which a module may be built. M01 and M02 appear in Phase 1 only in their walking-skeleton (lite) form: table entry and plain counts. Their full versions follow research sprint A.

## Summary

| ID | Module | Answers | Phase | Research basis | Can be verified without your data? |
| --- | --- | --- | --- | --- | --- |
| CORE | Shared model, files, registry, provenance | (infrastructure) | 1 | LEAPS, microkernel pattern | Yes (round-trip tests) |
| M01 | Capture: draw systems | Q1 | 1–3 | Rigterink, UCL NBA, S3D, DEXPI | Yes (redraw published networks) |
| M02 | Network structure | Q2 | 3 | Rigterink, Strathclyde | Yes (MEKO vs radial) |
| M03 | Complexity scores | Q2 | 3 | Rigterink planarity, Sinha–de Weck | Partly (Minnesota roads; engine example) |
| M04 | Compare and evolve | Q3 | 3 | Rigterink multislice, set-based design | Partly (zonal vs radial) |
| M05 | System coupling | Q4 | 5 | Rigterink multiplex, DSM, Brefort | Hand-checked cases only |
| M06 | Placement and crossings | Q5 | 5 | Rigterink Fig. 7.2, DEF STAN 02-136, zonal power | Hand-checked cases only |
| M07 | Part expansion | Q6 | 5 | TU Delft/Fluor rules, Ingalls, harness KBE | Rule unit tests only; needs your rules |
| M08 | Work-content indicators | Q6 | 7 | Sinha, Dobson, Keane, Ooms | No (needs calibration) |
| M09 | Templates and style library | Q1, Q3 | 5 | S3D templates, Gunawan modules | Yes (insert and count) |
| M10 | Generate variants | Q3 | 7+ | de Vos, Paparistodimou 2020 | Partly |
| M11 | Run-length estimate | Q5 | 7+ | UCL highways, Rent's rule | No |
| M12 | Single-system energy budget | (none yet) | Parked | Mukti Operational Matrix, AFO | Yes (SSK 29 × 31) |
| M13 | Vulnerability | (none yet) | Parked | Habben Jansen, de Vos, Paparistodimou | Partly |
| M14 | Import and export | Q1–Q6 outputs | 3 onwards, as needed | DEXPI, DEF STAN register format, CSV | Yes (round-trip) |

---

## CORE: shared model, project files, plugin registry, provenance

- **Purpose:** hold the design data, load and save project files, register plugins, store results with provenance, show trust badges. Nothing else.
- **Research basis:** LEAPS as a shared Navy design repository with tools connected directly or via translators, and its lessons on vocabulary mapping and backward compatibility [Chalfant2014; LEAPS-MIT]. Microkernel pattern: minimal core, registry, contracts [Richards; arc42-plugin].
- **Must not:** contain analysis, rules or engineering judgement.
- **Verification:** save/load round trip; schema migration tests; every plugin switched off in turn with the rest still working.
- **Research still needed:** data dictionary (system codes, node types, boundary types) agreed with you before code, as the S3D–LEAPS experience recommends [Chalfant2014].

## M01 Capture: draw systems

- **Answers:** Q1.
- **What it does:** draw nodes and connections per system over an optional deck-plan backdrop; tag each node to a zone and deck; enter by table or CSV for speed; basic consistency checks (orphans, unconnected users, wrong connection types).
- **Research basis:** Rigterink's node conventions (spaces, junctions, equipment) [Rigterink2014]; UCL's NBA network building and the burden of data entry [Mukti2024; Mukti2022COMPIT]; logical vs physical views [Brefort2018]; P&ID object structure [pyDEXPI2025]; AI-assisted drawing as a future option [Oeing2022].
- **Writes:** design data (the only module besides M09 that does).
- **Key risk:** grows into a full CAD or P&ID editor. Guard: the charter's "under one hour to draw a known system" target, and no geometry beyond 2D diagram positions.
- **Research still needed:** which symbols and node types your engineers use; whether table entry beats drawing for first use; how S3D users found drawing [Patterson2022].

## M02 Network structure

- **Answers:** Q2.
- **What it does:** counts, density, diameter, betweenness (hubs), communities and modularity quality, degree distribution, per system and per deck.
- **Research basis:** [Rigterink2014, Ch. 3, 5, 6]; [Paparistodimou2018].
- **Verification:** rebuild the MEKO and radial networks from Fig. 5.8 and match Table 5.1 (36/14 nodes, density 0.073/0.176, 5/4 communities, quality 0.598/0.367), stating the edge-count convention.
- **Key risks:** community detection varies between runs (fix seeds, report spread); degree-distribution fits on small networks are weak (show as indicative).
- **Research still needed:** choose a JavaScript graph library and confirm its community detection can be made deterministic; decide whether to match Rigterink's spectral method or use Louvain with a stated difference.

## M03 Complexity scores

- **Answers:** Q2.
- **What it does:** planarity-complexity P and P_ratio [Rigterink2014, §4.2]; structural complexity C = C1 + C2·C3 [Sinha2013]; graph energy [Paparistodimou2018]. Shows where the tangle is (the non-planar communities), not just a number.
- **Depends on:** M02 communities (declared dependency).
- **Verification:** Minnesota roads (P = 0.013, P_ratio = 0.42) within a tolerance; corvette passageway P = 1/11 as a structural check; Sinha engine example if the paper gives enough data.
- **Key risks:** a planarity test implementation in JavaScript may not exist and may need writing; P depends on the community settings, so settings must be shown with every result.
- **Research still needed:** read [Sinha2013] closely for the engine data; find or write a Boyer–Myrvold implementation; decide what "component complexity" means for ship equipment (novelty? maintenance burden?).

## M04 Compare and evolve

- **Answers:** Q3.
- **What it does:** side-by-side metrics for two or more variants; a plain "what changed" list (nodes and edges added, removed, rezoned); Rigterink's ω-threshold difference measure as an advanced view.
- **Research basis:** multislice comparison [Rigterink2014, §5.2, §6.2]; set-based design keeps several options alive [Singer2009; Doerry2019].
- **Verification:** zonal vs radial multislice (community counts 14→4 and 5→4 over 20 resolution steps); hand-checked change lists.
- **Research still needed:** how engineers want differences shown; whether variants share node IDs (needed for multislice) or are matched by name.

## M05 System coupling

- **Answers:** Q4.
- **What it does:** a DSM of systems × systems and systems × zones; shared nodes and spaces; multiplex coupling per deck or zone as an advanced view.
- **Research basis:** multiplex structure and coupling ω [Rigterink2014, §5.3, §6.3, §6.4]; DSM [Eppinger2012]; hidden cross-service dependencies [Brefort2018].
- **Verification:** hand-checked small cases; trend checks against the corvette (matrices not published).
- **Research still needed:** DSM conventions engineers recognise; whether "interface" connections (power to a pump, cooling to a switchboard) are modelled as edges or shared nodes.

## M06 Placement and crossings

- **Answers:** Q5.
- **What it does:** from zone tags and a boundary list, counts crossings of pressure hull, watertight bulkheads and decks, by system and type; flags DEF STAN penetration types; drafts a penetration register in the standard's format.
- **Research basis:** Rigterink's proposed bulkhead-connection layer [Rigterink2014, Fig. 7.2]; [DEFSTAN02-136]; penetration reduction from zonal power [Macalindin2007]; keep hull penetrations to a minimum [Pearson1984].
- **Verification:** hand-checked small cases; later, a real system's penetration count.
- **Key risk:** sensitivity of penetration data. Guard: data stays in local files.
- **Research still needed:** current DEF STAN 02-136 issue; how crossing type depends on routing assumptions (a run between two zones may cross several boundaries).

## M07 Part expansion

- **Answers:** Q6.
- **What it does:** applies editable "pattern plus change" rules to the diagram (and M06 crossings) to produce an estimated parts list, with every part traceable to its rule.
- **Research basis:** rule graphs on P&IDs [SchulzeBalhorn2025]; diagram-to-BOM on restricted files [Ingalls1987]; rule-based harness design [Zhu2017; Zuken; HarnessPatent].
- **Depends on:** M06 (declared).
- **Verification:** rule unit tests; then one real system's final parts list by type (the key validation of the whole project).
- **Key risks:** rules are the scarce input and come from you; rule conflicts and ordering [SchulzeBalhorn2025].
- **Research still needed:** your first 20–40 rules; whether company standards already state them.
- **Split-test watch:** if the rules become a large knowledge base with its own users, it may become a separate rules tool.

## M08 Work-content indicators

- **Answers:** Q6 (relative work content).
- **What it does:** relative indicators (variant B needs about x% more parts, joints and penetrations than A), not absolute hours or cost.
- **Research basis:** [Dobson2014; Sinha2013; Keane2014; Ooms2026].
- **Verification:** none possible without your calibration data. Stays Experimental until then.
- **Split-test watch:** absolute cost estimating serves a different user (cost engineers). That would be a separate tool.

## M09 Templates and style library

- **Answers:** Q1, Q3.
- **What it does:** reusable system fragments (e.g. a zonal electrical zone, a trim manifold) with named connection points, inserted into a design.
- **Research basis:** S3D templates and the problems users found (tedious creation, error-prone connection naming) [Patterson2022]; standard piping modules [Gunawan2018].
- **Writes:** design data (inserts subgraphs).
- **Research still needed:** which fragments recur in your work; automatic connection-point naming.

## M10 Generate variants (later)

- **What it does:** propose alternative topologies automatically.
- **Research basis:** [deVos2018; Paparistodimou2020].
- **Split-test watch:** optimisation tools have different users and run times. Decide at R3.

## M11 Run-length estimate (later)

- **What it does:** estimate pipe and cable lengths from zone positions without routing.
- **Research basis:** UCL highways and run lengths [Mukti2022]; Rent's rule and wire-length estimation [Rent]. Untested for ships.
- **Note:** really a research question first (does a Rent-type law hold for ship systems?).

## M12 Single-system energy budget (parked)

- **What it would do:** energy balance for one system per operating condition.
- **Research basis:** [Mukti2024OM; Parsons2019; Robinson2018].
- **Split test:** needs operating conditions and efficiencies (new core data). Likely a separate tool.

## M13 Vulnerability (parked)

- **Research basis:** [HabbenJansen2020; HabbenJansen2020F; deVos2018; Paparistodimou2020].
- **Split test:** different user (survivability), different data (damage scenarios), possibly different sensitivity. Likely a separate tool sharing the file format.

## M14 Import and export

- **What it does:** CSV and JSON in and out; penetration register; DSM to spreadsheet; later DEXPI or an MBSE exchange.
- **Research basis:** [pyDEXPI2025; DEFSTAN02-136; Chalfant2014] (build translators first).
- **Rule:** an exporter never adds engineering logic.
