# Pilot: Systems Workbench, every active module

**Throwaway pilot**, built without gate approvals at David's request (2026-12-07 and 2026-12-08). Every assumption is in `docs/pilot-log.md` (P1–P39). Rules, factors, templates and dimensions marked **INVENTED** are placeholders. Nothing in `src/` imports this folder. After the gates are signed, the folders move into `src/` (the layout already mirrors it).

## Run it

```sh
cd spikes/pilot-skeleton
npm install      # once
npm run dev      # open the URL it prints
npm test         # 84 tests
npm run build    # one self-contained dist/index.html (about 270 kB), opens from disk
```

## A 10-minute tour

1. **Load example → Submarine HP air.**
   - **Diagram:** compartments run forward to aft, left to right.
   - **Overlay → boundary crossings:** the orange lines are runs through bulkheads and the pressure hull.
   - **Overlay → communities:** shows the natural groupings.
2. **Results:** one card per module, each with a "what this shows" note, the numbers and their provenance.
   - **M06:** 9 penetrations (6 bulkhead, 3 pressure hull) and a draft penetration register.
   - **M07:** a parts list, every line traceable to an (invented) rule.
3. **Compare variants:**
   - **M04:** what changed from A to B (bottle group moved inside, one hull valve removed).
   - **M05:** coupling matrices.
   - **M08:** B is about 95 % of A's work content.
4. **Library → M10 → Create variant** (for example "S-HP: remove redundancy"), then **Compare variants → Compute all**. You get a third column, and the cost of the ring main in parts and crossings.
5. **Results → M07 → Settings:** edit the rules (JSON). The M07 and M08 results go stale until you recompute.
6. **Load example → MEKO.** The community overlay splits the ship into five contiguous blocks of compartments. Switch the variant to RADIAL to see its structure, and compare the two in the Compare tab.
7. **Report:** everything grouped by charter question Q1–Q6, with provenance. Print or save it as PDF.
8. **Export:** GraphML (opens in Gephi or yEd), coupling DSM, penetration register and parts list as CSV.

## Modules

| Module | Question | What the pilot does | Verified against |
| --- | --- | --- | --- |
| M01 | Q1 | Tables, CSV import and export, checks C01–C06, physical-order diagram with overlays | Seeded faults; RFC 4180 cases; MEKO CSV round trip |
| M02 | Q2 | Counts, density, diameter, betweenness, hubs, seeded best-of-N Louvain with spread | Rigterink (2014) Table 5.1 (exact, ×2 convention); radial communities exact |
| M03 | Q2 | Planarity complexity P, P_ratio; Sinha structural complexity | K5, K3,3, Petersen, grids; random graphs of known planarity; energy of K_n, stars, cycles |
| M04 | Q3 | Side-by-side metrics; change list against the parent variant | Paper-test A → B by hand |
| M05 | Q4 | DSMs: systems × systems, × compartments, × decks; busiest compartments | HP air hand counts |
| M06 | Q5 | Crossings by boundary type and system; draft penetration register | Paper test: A 6 + 3, B 6 + 2 |
| M07 | Q6 | Rule-based parts list (INVENTED rules) | Hand-applied rules |
| M08 | Q6 | Relative indicators against a baseline, with incompleteness warnings | Hand calculation |
| M09 | Q1 | Template insertion with named connection points (INVENTED library) | Counts after insertion |
| M10 | Q3 | Proposals: spanning tree, ring, radial; create as a child variant | Cycle and connectivity counts |
| M11 | Q5 | Run lengths from compartment order, deck and side (INVENTED dimensions) | Hand calculation |
| M14 | Q1 | GraphML and CSV exports | Counts; CSV round trip |

M12 (energy) and M13 (vulnerability) stay parked. They need data the model deliberately does not hold.
