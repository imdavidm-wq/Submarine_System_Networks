# Pilot: Systems Workbench, concept-stage HP air explorer

**Throwaway pilot**, built without gate approvals at David's request (2026-12-07 and 2026-12-08). Every assumption is in `docs/pilot-log.md` (P1–P52). The submarine, the generator conventions and the detail rules marked **INVENTED** are placeholders. Nothing in `src/` imports this folder.

## Run it

```sh
cd spikes/pilot-skeleton
npm install      # once
npm run dev      # open the URL it prints
npm test         # 102 tests
npm run build    # one self-contained dist/index.html (about 310 kB); opens from disk
```

Deep link for review: add `#explore` to the URL to open step 2, or `#explore-select` to open it with the first option selected.

## The idea (pilot 3)

At concept stage you shouldn't have to draw a system. You say where things are, and choose the **architecture** you want to explore. The tool generates each system and applies the **detail rules** automatically. Valves, joints, pipe length and penetrations come out as early estimates for comparing options.

## A 5-minute tour

1. **Concept → 1 · Lay out the boat.** A generic (invented) submarine opens:
   - **Bulkheads:** drag the dashed lines to move one; × removes it; click a compartment name to split it.
   - **Decks:** drag them up or down.
   - **Equipment:** drag it; click it to set its count and side; add more from the palette.
2. **2 · Explore HP air architectures.** Tick the values to explore:
   - topology (spine, ring, split mains, radial manifold);
   - number of compressors and bottle groups, bottles inside or outside the hull, port/stbd separation;
   - direct branches or valve chests;
   - consumer numbers ×0.5 / ×1 / ×1.5.

   Every combination is generated at once.
3. **Trade-offs chart:** pick any two outputs, for example valves against "worst single failure". Outlined points are not beaten on both axes. Click one.
4. **The selected option:**
   - its key numbers, with differences against the first option;
   - its weakest point (which single failure cuts off most consumers);
   - a parts estimate, each line traceable to a rule;
   - the generated system drawn on the profile and on a plan view, with pipes crossing bulkheads or the hull in orange.
5. **All options table:** sort by any output; green is better, red worse.
6. **Detail rules and dimensions:** change a quantity (for example backup valves per hull opening) and every option updates.
7. **Save as variant**, then **Detailed model:** the pilot 2 network views, structure, coupling and comparisons work on the generated system.

## What it shows on the generic boat (invented rules, so trends only)

- **Spine:** fewest bulkhead penetrations (5) and least pipe, but one main break cuts off up to 6 of 21 consumers.
- **Ring main:** twice the bulkhead penetrations (10) and about 60 % more pipe, but no single failure loses more than 1 consumer.
- **Radial manifold with direct branches:** around 54 bulkhead penetrations and 600 m of pipe, and a manifold failure loses all 21. Valve chests cut the penetrations to about 16.
- **Valve chests:** fewer joints but more valves, and a chest failure loses its whole group (up to 8 consumers).
- **Bottle groups outside the hull:** +1 hull penetration and 2 valves per group.

## Layout of the code

| Folder | Holds |
| --- | --- |
| `model/` | Schema v3 types (including `concept.ts`), validator, migrations |
| `core/` | Contract, runs, provenance, staleness, commands, graph helpers |
| `plugins/M10/generate.ts`, `resilience.ts` | The HP air generator and the single-failure check |
| `plugins/M07/hpair-rules.ts` | Invented HP air detail rules |
| `plugins/M06` | Crossing counts, reused for every option |
| `app/concept/` | Generic boat, option enumeration and evaluation |
| `ui/concept/` | Profile editor, choices, trade-off chart, option table, option detail, rules |
| `ui/` (other) | Detailed model (pilot 2) |
