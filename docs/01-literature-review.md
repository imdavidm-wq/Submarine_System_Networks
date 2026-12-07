# Literature review: early-stage tools for submarine distributed systems

Status: draft 1, 6 December 2026. Owner: David. Prepared with Claude.
Purpose: give the research basis for each candidate module, so the roadmap (`04-roadmap-and-gates.md`) is built on evidence, not enthusiasm.

## How to read this

Every substantive claim carries a source key (see `references.md`) and an evidence tag:

| Tag | Meaning |
| --- | --- |
| **[E]** | Established: stated in a source that was read directly. |
| **[A]** | Abstract-level: from an abstract, summary page or secondary source only. Check before relying on it. |
| **[I]** | Inference: my own reasoning from the sources, not stated by any of them. Treat as a hypothesis. |

Sections follow your handover structure: questions, method, established findings by theme, contradictions, gaps, conclusions, open questions and confidence.

---

## 1. Task and research questions

**Task.** Find out what published research can support a software tool that brings detailed-design insight about submarine distributed systems (the "spaghetti": parts, crossings, interactions, complexity) into concept design, without changing how engineers already work. Then work out how such a tool should be broken into modules and phases.

**Research questions**

| # | Question |
| --- | --- |
| RQ1 | What do engineers lack at concept stage that only appears at detailed design? Is there evidence that it matters? |
| RQ2 | Which published methods answer part of that gap, and how mature and checkable are they? |
| RQ3 | Can the methods share one data representation, or do they need fundamentally different data? |
| RQ4 | Which methods can be verified against published results, and which need real boat data? |
| RQ5 | What evidence exists on building several tools on one shared data model without uncontrolled growth? |
| RQ6 | Where does no source help, so that the tool would be original work? |

**Out of scope for this review** (by your decision): whole-boat sizing, weight and trim balance, and vulnerability. Sources on these are listed in §4.8 and §4.9 for completeness and parked.

## 2. Method and limitations

- Started from [Mukti2024], then followed its references and the groups it cites (UCL, Michigan, Virginia Tech, TU Delft, Strathclyde, MIT).
- Added lateral fields where the problem has already been solved elsewhere: process-plant P&IDs, aircraft and vehicle wiring harnesses, and chip design.
- Added software-engineering sources only where they bear directly on the architecture or process questions (RQ5).
- **Depth varies.** [Rigterink2014] and [Mukti2024] were read in full. Most others were read in part or at abstract level, as recorded in `references.md`. Several important sources are behind paywalls (DSM book, Brown's AFO book, [Brefort2018] journal version), so their content here is second-hand.
- **No submarine-specific complexity data was found in the open literature** [I]. That is expected for a classified domain, and it shapes the verification plan.

---

## 3. RQ1: the gap, and whether it matters

### Established

- A 3,000-tonne diesel-electric submarine needs around 350,000 parts, 2 million design hours and 700,000 construction hours [Mukti2024, citing Budell 2014] **[E]**.
- At concept stage, submarine systems have traditionally been sized from past practice and simple parametric algorithms, which limits the designer's ability to see the effect of choices [Mukti2024] **[E]**.
- Rigterink frames the problem as: early design information is disparate and incomplete, and distributed-system decisions based on it lead to unnecessary complexity when the design moves to detailed design [Rigterink2014, abstract] **[E]**.
- He reports, citing others, that on outfit-density and compensated-gross-tonnage measures surface combatants are two to four times as complex as commercial ships and submarines an order of magnitude more complex again, and that as much as 70% of life-cycle cost is locked in by the end of early design [Rigterink2014, pp. 3–5] **[E]**.
- System interactions are currently found by visual inspection of 3D CAD models, which are usually not available early [Rigterink2014, p. 3] **[E]**.
- Growth in contract work content explained 95% of the variation in total cost growth on early production ships, 1992–2011 [Keane2014, citing AT&L 2013] **[E]**. Production hours rise with outfit density, and unnecessarily dense designs increase cost and schedule risk [Keane2014] **[E]**.
- In the UCL validation, the auxiliary systems weight group came out 20.7% (about 15 t) light. The authors attribute this mainly to detailed nodes such as valves not being modelled, and they cover that detail with about 20% margins [Mukti2022IMDC; Mukti2022] **[E]**.
- In traditional shipyard practice, the system diagram shows general routing and approximate valve positions, is not to scale, and omits elbows, bends and tees. The detail designer extracts the requirements by hand [Ingalls1987] **[E]**.

### Analysis

- The evidence supports your observation from three directions: cost growth follows work content [Keane2014]; concept methods deliberately omit the detail that drives work content [Mukti2022]; and the hand-off from diagram to parts is manual [Ingalls1987] **[I]**.
- None of the sources measures how far concept-stage part counts differ from final ones for a real submarine system. That number is the one your validation test would produce for the first time **[I]**.

---

## 4. RQ2–RQ4: themes and candidate methods

Each theme ends with **What it offers the tool**, and the module(s) it supports (module IDs as in `02-module-catalogue.md`).

### 4.1 Representing distributed systems as networks

**Established**

- Rigterink represents ship systems as networks whose nodes are spaces, passage junctions, dead ends and major equipment locations, and whose edges are physical connections [Rigterink2014, §6.1] **[E]**. Edge weights encode more than distance: electrical edges are distance × a voltage factor (1.0–3.0); firefighting edges are distance × a fire-risk factor (1.0–3.0) [Rigterink2014, Tables 6.2, 6.6] **[E]**.
- He argues network methods do not need 3D CAD or simulation and can be used by a single naval architect early on [Rigterink2014, abstract and §6.5] **[E]**.
- UCL's Network Block Approach links a 3D DBB layout with network models of each system: 231 nodes, 468 arcs and 14 system types for a 2,500 t SSK [Mukti2024; Mukti2022] **[E]**. Its data entry is heavy: about 16,000 values for the case study in [Mukti2022COMPIT] **[E]**.
- The architectural framework splits distributed systems into physical (where things are), logical (what connects to what, the closest match to a line diagram) and operational (how they are used over time) views [Brefort2018] **[E]**. It warns that a single-line diagram can hide dependencies between services, for example a radar losing cooling because the chiller has no backup power [Brefort2018] **[E]**.
- The US Navy's S3D tool holds distributed systems (electrical, piping, HVAC) with layout and simulation, and builds them from reusable templates [Patterson2022; Chalfant2014] **[E]**.
- In the process industry, DEXPI is an open, machine-readable P&ID standard, and pyDEXPI converts it to a graph [pyDEXPI2025] **[A]**.
- Michigan work treats compartments as nodes and design constraints as edges, ranking arrangement drivers before any spatial layout [Gillespie2012] **[A]**, and has since been extended to 3D arrangements with system interactions [Dowling2024] **[A]**.

**Analysis**

- All of these use the same basic structure: typed nodes, typed connections, attributes on both, a location for each node, and grouping by system **[I]**. That is strong evidence that **one shared data model can serve most candidate modules** (RQ3).
- Two node conventions exist and must not be mixed silently: Rigterink's *spatial* nodes (spaces and junctions) and UCL/S3D *equipment* nodes (components) **[I]**. The data model needs both a space layer and an equipment layer, linked by "this equipment sits in this space". Rigterink's own future-work sketch proposes exactly that link [Rigterink2014, Fig. 7.2] **[E]**.

**What it offers the tool:** the core data model; M01 Capture.

### 4.2 Measuring structure and complexity

**Established**

- Rigterink applies standard network measures to ship systems: degree distribution, density, diameter, betweenness centrality and community detection by modularity [Rigterink2014, Ch. 3, 5, 6] **[E]**.
- His worked comparison of a MEKO-style zonal power system and a radial system [Rigterink2014, Table 5.1] **[E]**:

| Property | MEKO zonal | Radial |
| --- | --- | --- |
| Nodes | 36 | 14 |
| Edges (as tabulated) | 92 | 32 |
| Density | 0.073 | 0.176 |
| Communities | 5 | 4 |
| Modularity quality | 0.598 | 0.367 |

- He creates a **planarity-complexity metric**: find communities, test each for planarity (Boyer–Myrvold), and report P = K/C, the share of communities containing a non-planar subgraph (0 = simple, 1 = maximum). A ratio against a random network of the same density, P_ratio, removes some dependence on the resolution setting [Rigterink2014, §4.2] **[E]**.
- Test results: the Minnesota road network (2,642 nodes, 6,606 edges) gave 78 communities, quality 0.84, P = 0.013, P_rand = 0.031, P_ratio = 0.42 [Rigterink2014, §4.3] **[E]**. The corvette passageway gave 11 communities and P = 1/11 = 0.091, with the non-planar community located in the hangar [Rigterink2014, §6.1.1.3] **[E]**.
- Sinha and de Weck define structural complexity as component complexity plus interface complexity multiplied by topological complexity (graph energy divided by number of components). In their engine example, components rose 6% but structural complexity rose 40% (548 to 767) [Sinha2013] **[E]**.
- Applied to US Navy ship subsystems, unit cost was strongly correlated with this complexity, following an exponential relationship [Dobson2014] **[A]**.
- Strathclyde proposes cheap metrics from the adjacency matrix alone: graph energy (complexity), average degree (integrality), modularity, and a robustness measure. Applied to two real warship power architectures, the results matched expert opinion [Paparistodimou2018] **[E]**.
- Design structure matrices (DSMs) are the established systems-engineering way to show elements and their interactions as an N × N matrix [Eppinger2012] **[A]**. They have been applied to naval ship design activities [DSM-Naval] **[A]**.

**Contradictions and quality issues**

- **How edges are counted.** In Table 5.1, average degree = Edges ÷ Nodes (92 ÷ 36 = 2.556) and density = Edges ÷ (N × (N − 1)). These are the standard formulas *if* the Edges column counts each connection twice (adjacency-matrix entries). Figure 5.8 shows far fewer than 92 lines, so the column almost certainly double-counts **[I]**. Any reproduction must state its convention.
- **Community detection is not deterministic.** Louvain and spectral methods can give different splits on repeated runs and with different resolution settings. Rigterink tunes resolution by hand (e.g. raising γ in 0.5 steps until quality falls below 0.85, a threshold he says has no other meaning) [Rigterink2014, §4.3] **[E]**. So P depends on choices the user must see **[I]**.
- **Weights are judgement.** Voltage and fire-risk factors are assumed, not derived [Rigterink2014, §6.1] **[E]**.
- **Degree-distribution fits on tiny networks.** Power-law vs exponential R² values are fitted to four or five points per deck [Rigterink2014, Fig. 6.7] **[E]**. They are weak evidence and should be shown as indicative only **[I]**.
- **Sinha's component scores** were proxies (technology readiness), and the cost link rests on few data points [Sinha2013] **[E]**.

**What it offers the tool:** M02 Network structure, M03 Complexity scores. Both have published numbers to test against (§5).

### 4.3 Comparing alternatives and tracking design evolution

**Established**

- Rigterink places design iterations in a *multislice* network: the same nodes in each slice, linked between slices by a coupling ω. The ω at which a node first splits into different communities across slices measures how different two designs are [Rigterink2014, §6.2.2] **[E]**.
- His worked redesign: moving the electrical and fire mains to opposite sides (iteration 2) and adding redundancy (iteration 3) raised the second-deck coupling threshold from ω = 0.040 to 0.131 and 0.122, and the third iteration added about 10% more edges (82 vs 74) [Rigterink2014, Tables 6.10, 6.18] **[E]**.
- For zonal vs radial, varying resolution over 20 slices merged communities from 14 to 4 for zonal but only 5 to 4 for radial. Rigterink reads this as zonal being more reconfigurable [Rigterink2014, §5.2.2] **[E]**.
- Set-based design keeps broad sets of alternatives alive and narrows them only for a logical reason. The US Navy has applied it on the Ship to Shore Connector and DDG(X) [Singer2009; Doerry2019; SBD-DDGX2024] **[A]**.
- de Vos generates many topology alternatives automatically and trades robustness against connection count [deVos2018] **[E]**.

**Analysis**

- Comparison is where engineers get value quickly, because a number on its own (a density of 0.073) means little, but a difference between two styles is a decision aid **[I]**.
- The ω-threshold measure is clever but opaque to engineers. A plain "what changed" listing (nodes and edges added, removed or moved, counts before and after) should come first, with ω as an advanced view **[I]**.

**What it offers the tool:** M04 Compare and evolve. Later, M10 Generate variants.

### 4.4 Interactions between systems

**Established**

- Rigterink's *multiplex* structure gives each system its own layer over the same nodes. Coupling between layers shows how entangled systems are. On the corvette, the second deck was the most coupled (ω = 0.040) [Rigterink2014, Table 6.17] **[E]**.
- Combining iterations and systems (time-dependent multiplex), 14 of 38 nodes fell into multiple communities, and only two into more than two: the auxiliary machinery room and the engine control room. He notes the engine control room is usually ignored early because it is small [Rigterink2014, §6.4] **[E]**.
- He applies the same structure to the 1997 USS Yorktown propulsion loss, a cascading failure through control, network and engine systems [Rigterink2014, §5.3] **[E]**.
- DSM and multi-domain matrices are the standard engineering alternative for showing interactions between elements [Eppinger2012] **[A]**.

**Analysis**

- A DSM view of "which systems touch which spaces and which other systems" would be familiar to systems engineers and is easier to explain than multiplex modularity **[I]**. Offer both, DSM first.

**What it offers the tool:** M05 System coupling.

### 4.5 Physical placement and boundary crossings

**Established**

- Rigterink's future work proposes linking deck-space networks, a "bulkhead connections" network marking each connection as watertight or not, and equipment networks per system, so that pipe and cable lengths and passage usage can be found [Rigterink2014, §7.2, Fig. 7.2] **[E]**. He did not build it.
- DEF STAN 02-136 defines pressure-hull penetration types A–E. Hull valves at or above the critical hole size that are normally used dived need a back-up valve, mounted directly or on a short welded spool (no longer than 2 m). Redundant penetrations are blanked, and double-blanked at or above critical hole size. A full register of pressure-hull penetrations is required, with specified fields [DEFSTAN02-136, cl. 7, 10, 11] **[E]**. *Check you have the current issue.*
- Submarine zonal power: against the Trafalgar class tree system, zonal distribution saved up to about 55% of cabling (about 30% on average), and the tree system's duplication needed multiple reactor compartment penetrations [Macalindin2007] **[E]**.
- Pearson's lessons from submarine control systems: minimise hard systems and hull penetrations, for example one compensating tank in the Swiftsure trim system [Pearson1984] **[E]**.
- UCL reserves routing space early on 28 longitudinal "highways", and reports run lengths for each system (e.g. EL 846 m, HP 708 m) [Mukti2024; Mukti2022] **[E]**.
- Chip design (lateral): Rent's rule says the number of connections at a block's boundary follows a power law in the number of components inside, with exponents typically 0.5–0.8, and is used to estimate wire lengths before routing [Rent] **[A]**.

**Analysis**

- Counting crossings needs only a zone tag on each node and a list of boundaries with their type (watertight bulkhead, pressure hull, deck). No geometry is needed **[I]**. This is a small step with high value for submarines.
- Whether ship systems follow a Rent-type law is untested. If they do, crossings could be estimated from equipment counts per compartment before any diagram exists **[I]**. It needs data from at least two real boats, so it is a research question, not a module feature.

**What it offers the tool:** M06 Placement and crossings. Later, M11 Run-length estimate.

### 4.6 From diagram to parts

**Established**

- Ingalls/NSRP demonstrated building a system diagram on restricted master files so the bill of materials could be generated and checked. It caught an out-of-spec elbow, a schedule mismatch and a wrong valve count [Ingalls1987] **[E]**.
- TU Delft and Fluor represent P&IDs as graphs and encode engineering rules as "pattern plus change" graphs. Each rule carries an ID, description, explanation, recommendation level and source. Examples: a check valve on a pump discharge; a strainer on a pump suction [SchulzeBalhorn2025] **[E]**. The rules were written for checking finished P&IDs, not expanding early diagrams [SchulzeBalhorn2025] **[E]**.
- Aircraft wiring design is described as largely repetitive and rule-based, with catalogue components, yet with very limited automation [Zhu2017] **[A]**. Harness tools link logical and physical views and produce wire lists and bills of materials automatically [Zuken] **[E]**. Suppliers price harnesses from cost drivers such as the number of splices and bundles [HarnessPatent] **[E]**.
- Gunawan groups valves, branches, pumps and coolers into standard modules using a DSM, shared across a ship series [Gunawan2018] **[E]**.

**Analysis**

- The "pattern plus change" rule format transfers directly. A naval rule such as "a run through a main watertight bulkhead adds a penetration piece and an isolating valve" is the same shape as the process-industry rules **[I]**.
- The rules themselves are the scarce input. No open source gives them for submarine systems. Some come from standards (DEF STAN 02-136), most from company practice. **This module depends on you more than on the literature** **[I]**.

**What it offers the tool:** M07 Part expansion. Later, M09 Templates and M14 Export (penetration register format).

### 4.7 Linking complexity to cost and work

**Established**

- Unit cost of US Navy ship subsystems rose exponentially with structural complexity [Dobson2014] **[A]**.
- Production hours rise with outfit density, and denser designs bring more interferences, rework and sequencing problems [Keane2014] **[E]**.
- For pipework, installation labour dominates. At the Damen yard studied, material-to-labour cost was about 1:4 and piping took nearly half of detailed design time [Ooms2026] **[E]**.

**Analysis**

- These links are statistical and come from US surface ships or commercial yards. Applying them to UK submarines would be extrapolation **[I]**. A cost or hours output should be **relative** (variant A needs roughly x% more installation work than B) until calibrated on your own data **[I]**.

**What it offers the tool:** M08 Work-content indicators (low trust until validated).

### 4.8 Parked: sizing and energy flow

- UCL's SUBFLOW / Operational Matrix sizes systems from an energy balance per operating condition, with a fully written-out LP and a printed small SSK solution [Mukti2024OM] **[E]**.
- Virginia Tech's Architecture Flow Optimisation does the same for surface combatants, including damage cases [Parsons2019; Robinson2018] **[A]**.
- **Parked** (your decision): risk of whole-boat scope. Could return later as a single-system energy budget plugin (M12), never as boat sizing.

### 4.9 Parked: vulnerability and robustness

- Markov-chain vulnerability over compartment hits [HabbenJansen2020] **[E]**; a framework mapping methods to design stage [HabbenJansen2020F] **[E]**; topology generation scored on robustness [deVos2018] **[E]**; random vs targeted attack testing [Paparistodimou2020] **[E]**; and Rigterink's robustness reading of degree distributions [Rigterink2014] **[E]**.
- **Parked** until the end (M13). Note that several of Rigterink's own conclusions are robustness conclusions, so those parts of his thesis are deferred with it.

---

## 5. RQ4: what can be verified against published results

| Module | Published test case | What can be matched | Limits |
| --- | --- | --- | --- |
| M02 Structure | MEKO vs radial power [Rigterink2014, Table 5.1, Fig. 5.8] | Node and edge counts, density, communities, quality | Network must be rebuilt from a figure; edge-count convention (§4.2) |
| M03 Complexity | Minnesota roads [Rigterink2014, §4.3] | P = 0.013, P_ratio = 0.42 | Public dataset, but his community method and γ procedure must be matched; expect a tolerance, not an exact match |
| M03 Complexity | Engine example [Sinha2013] | Structural complexity 548 vs 767 | Needs the paper's component and interface data (to confirm it is published in enough detail) |
| M04 Compare | Zonal vs radial multislice [Rigterink2014, §5.2.2] | Community counts 14→4 and 5→4 | Depends on the same community algorithm |
| M05 Coupling | Corvette decks [Rigterink2014, Ch. 6] | Trends only | Matrices not published |
| M07 Parts | Rule examples [SchulzeBalhorn2025]; DEF STAN hull-valve rule | Rule fires correctly on small test graphs | Process-industry rules, not naval |
| M12 Energy (parked) | SSK 29 × 31 example [Mukti2024OM] | Flows in printed solution | Parked |
| M06, M08 | None found | Hand-checked small cases only | Needs your data |

**Conclusion for RQ4:** M02, M03 and M04 can reach "verified" (reproduces published results) without any of your data. M06, M07 and M08 can only reach "verified against hand-checked cases" until real boat data is available **[I]**. That ordering is the main reason the roadmap starts where it does.

---

## 6. RQ5: building many tools on one data model without uncontrolled growth

### Established

- **Precedent: the US Navy's LEAPS.** NSWC Carderock built LEAPS as the data repository for ship design. Many early-stage tools connect to it directly or through translators [LEAPS-MIT] **[A]**. Its metamodel covers studies, concepts, components, properties, systems, catalogues and scenarios, accessed through an API, with an object model (FOCUS) guaranteed to stay backward compatible [Chalfant2014] **[E]**.
- **Lessons from connecting S3D to LEAPS:** vocabularies did not map cleanly; some concepts had no equivalent; cable and pipe lengths could not be stored conveniently; units were handled differently. The project built a translator first, then aimed for full integration [Chalfant2014] **[E]**.
- **Plugin (microkernel) architecture** separates a minimal core from independent plug-in modules registered through a registry and a contract, so features can be added, swapped or dropped without changing the core [Richards; arc42-plugin] **[E]**. The cost sits in the contract: once things depend on it, it must be kept stable [arc42-plugin] **[E]**.
- **Credibility levels.** NASA-STD-7009 assesses models on eight factors (verification, validation, input pedigree, results uncertainty, results robustness, use history, M&S management, people qualifications), scored 0–4. For validation, level 2 means agreement with experimental data or higher-fidelity models on unit problems; level 4 means agreement with the real system. The scale explicitly does not measure credibility; it shows decision-makers the evidence behind a result [Babula2009; NASA7009] **[E]**.
- **Start simple.** Gall's law: complex systems that work evolved from simple systems that worked; complex systems designed from scratch do not work and cannot be patched to work [Gall1975] **[A]**. A walking skeleton is a tiny implementation that performs a small end-to-end function linking the main architectural components, after which architecture and features evolve in parallel [Cockburn] **[A]**.
- **MBSE tools** such as Capella are used for naval system architecture (Naval Group; TU Delft study), with operational, functional, logical and physical views [NavalGroupCapella; Sideris2025] **[A]**.

### Analysis

- LEAPS is the closest precedent for your idea of plugins sharing one data model. It shows that this works at Navy scale, and also where it hurts: vocabulary mapping, things the shared model cannot hold, and the need for backward compatibility **[I]**.
- The microkernel pattern gives the mechanism for switching modules on and off. NASA's scale gives a disciplined meaning for "how much we trust this module" that is not just opinion **[I]**.
- The walking skeleton answers your habit of jumping to the final build. It lets you see the whole tool working end to end early, with honest placeholder modules, without building the real features out of order **[I]**.
- MBSE tools overlap with the logical-architecture part of this tool. Your tool should **not** become an MBSE tool. It should be able to import from or export to one later if needed (M14) **[I]**.

---

## 7. Complementarity: do the candidate modules fit together?

The table shows what each module reads from the shared model and what it produces.

| Module | Reads | Writes | Depends on other modules? |
| --- | --- | --- | --- |
| M01 Capture | (user input) | Design data: nodes, edges, systems, zone tags | No |
| M02 Structure | Nodes, edges, systems | Results: metrics, communities | No |
| M03 Complexity | Nodes, edges; M02 communities | Results: P, P_ratio, structural complexity | Uses M02 communities (declared) |
| M04 Compare | Two or more variants | Results: differences, ω thresholds | Optionally M02, M03 results |
| M05 Coupling | All systems in a variant; zone tags | Results: DSM, coupling per deck or zone | No |
| M06 Crossings | Zone tags, boundary list | Results: crossings by type and system | No |
| M07 Parts | Nodes, edges, zone tags, rule set; M06 crossings | Results: estimated parts list | Uses M06 (declared) |
| M08 Work content | M07 parts; M03 scores | Results: relative indicators | Uses M07, M03 (declared) |
| M09 Templates | Template library | Design data (inserts subgraphs) | No |
| M14 Export | Design data and any results | Files | No |

**Findings**

- Every module except M01 and M09 only **reads** design data and writes its own results. That makes switching modules on and off safe by construction **[I]**.
- The minimum shared model is: vessel boundaries and zones; systems; nodes (equipment and junctions) with type, zone and diagram position; edges with system and attributes; variants; and a results store with provenance. Nothing in M01–M09 needs hull geometry, weights or energy flows **[I]**.
- The two parked themes (M12 energy, M13 vulnerability) are where the shared model would need to grow: operating conditions, efficiencies, damage scenarios. **That is the warning sign that they may belong in separate tools** **[I]**. See the split test in `04-roadmap-and-gates.md`.

---

## 8. RQ6: gaps no source covers

| # | Gap | Why it matters | How the project could fill it |
| --- | --- | --- | --- |
| G1 | No published rule set for expanding naval concept diagrams into parts | It is the step that turns pictures into numbers | Your rules (M07), structured like the TU Delft/Fluor rules |
| G2 | No open submarine data linking concept diagrams to final part counts | Without it nothing can be validated | One real system, run on your machine, with only results leaving (validation plan) |
| G3 | Complexity-to-cost links come from US surface ships | May not transfer to UK submarines | Keep outputs relative until calibrated (M08) |
| G4 | Academic methods ship as MATLAB scripts or heavy toolchains | Engineers cannot use them | Same methods behind a drawing tool engineers recognise (M01) |
| G5 | No test of Rent-type laws for ship systems | Could allow crossing estimates before diagrams exist | Research question once two boats' data exist |

An IMDC 2024 paper observes that, despite more attention, industry experience of early-stage ship design has not significantly improved [IMDC2024-850] **[A]**. That supports your "thesis to tool" argument, but it is one author group's observation, not a measurement **[I]**.

---

## 9. Conclusions

1. **The gap is real and evidenced** (RQ1): work content drives cost; concept methods omit the parts-level detail; the hand-off from diagram to parts is manual.
2. **No single thesis covers the need.** Rigterink gives the analysis core (structure, complexity, comparison, coupling). UCL gives the submarine context and data structures. TU Delft/Fluor gives the rule mechanism. DEF STAN gives submarine-specific rules. MIT gives complexity scoring. None gives the drawing tool or part expansion.
3. **One shared data model is feasible** for M01–M09, because they need the same kinds of data (RQ3).
4. **Verification is possible early only for the analysis modules** (M02–M04). Modules that produce part counts need your rules and one real system.
5. **The architecture has precedent** (LEAPS, microkernel plugins), and so does the trust scale (NASA-STD-7009). Both also show the failure modes to plan for.
6. **Energy flow and vulnerability would force the shared model to grow.** They are candidates for separate tools, decided at a reflection point, not now.

## 10. Uncertainties

- Several key sources were read at abstract level only (Dobson, Sinha thesis, DSM book, Gillespie, Dowling, MBSE studies). Their claims are marked [A].
- Reproducing Rigterink's community-based numbers exactly depends on details of his algorithms (spectral modularity, γ stepping) that may not be fully specified.
- DEF STAN 02-136 read from a public 2010 copy; the current issue may differ.
- Whether engineers will accept zone-level placement as "good enough" is untested.

## 11. Open questions for you

1. Which first system will you use to test part expansion, and can its final parts list be counted by type?
2. Do company standards already state expansion rules (bulkhead crossings, branches, isolation)? Can they be used, even paraphrased?
3. Should the tool's outputs follow existing formats engineers use: equipment lists, penetration register, DSM?
4. Is there an MBSE tool in use (e.g. Capella) that the tool should eventually exchange data with?
5. Who is the first user other than you, and what decision would they use it for?

## 12. Confidence

| Conclusion | Confidence | Why |
| --- | --- | --- |
| The gap exists and matters | High | Several independent sources, read directly |
| One data model can serve M01–M09 | Medium-high | Inference from consistent structures across sources; not yet tested |
| M02–M04 can be verified on published cases | Medium | Depends on reproducing community detection details |
| Part expansion is feasible and valuable | Medium | Mechanism proven elsewhere; no naval rules or validation yet |
| Complexity predicts cost for UK submarines | Low | Evidence from US surface ships, abstract level |
| Energy and vulnerability belong in separate tools | Low-medium | Inference only; to be tested at reflection point R2 |
