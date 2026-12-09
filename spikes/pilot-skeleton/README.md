# Pilot: Systems Workbench, concept-stage tool for one system

**Throwaway pilot**, built without gate approvals at David's request (2026-12-07 and 2026-12-08). Every assumption is in `docs/pilot-log.md` (P1–P78); the current design is ADR-0015. The generic submarine, the HP air specs and all rules marked **INVENTED** are placeholders. Nothing in `src/` imports this folder.

## Run it

```sh
cd spikes/pilot-skeleton
npm install      # once
npm run dev      # open the URL it prints
npm test         # 126 tests
npm run build    # one self-contained dist/index.html (about 230 kB); opens from disk
```

Deep links: `#options` opens step 2, `#dashboard` opens step 3.

## The idea

You lay out one system's equipment on the boat: sources, storage and consumers, each with a spec. The tool generates every way of connecting it from **generation rules**, estimates the parts from **detail rules**, and discounts options that break **design rules**. A dashboard lets you choose which design to look at, compare, and probe.

## A 10-minute tour

1. **1 · System and layout.**
   - Drag bulkheads, decks and equipment on the profile.
   - The palette is grouped by Sources / Storage / Consumers. Transfer items (mains, reducing stations, valve chests, hull valves) are never placed by hand.
   - In the equipment library, change a consumer's level (for example diesel start 40 → 300 bar) and its "Conversion" column changes; criticality, duty, demand, "storage only" and interfaces are all editable.
   - "+ Add equipment type" adds your own type, which then appears on the palette.
2. **2 · Options and rules.**
   - Tick the choices: topology, grouping, where pressure is reduced, vital consumers' supply, and a sensitivity on consumer numbers. The count shows the product (32 by default).
   - **Design rules** discount options: add one from a template (for example "Hull penetrations ≤ 4") and see how many options fail it.
   - **Generation rules** explain how each system is built; their values are editable.
   - **Detail rules** estimate parts: add one (for example 2 pressure gauges per reducing station).
3. **3 · Dashboard.**
   - **Overview:** the options that meet every rule come first; the discounted ones are greyed, with the rule and reason. The bars show where each option sits in the set.
   - **Matrix:** the whole option space at a glance, coloured by any output, with discounted cells hatched.
   - **Selected design:** KPIs (with Δ against a pinned option), then the system drawn on the profile and plan.
     - **Click a pipe or fitting to fail it:** the lost consumers turn red, vital ones are flagged.
     - **Hover a pipe:** its length splits into fore–aft, athwartships, vertical and allowance.
     - **Overlays:** pressure levels, crossings, failure "heat", criticality and natural groupings.
   - **Panels:** worst failures (each with "Show"), penetrations along the boat, parts by rule, interfaces to other systems, network structure, design-rule results, and compare (pin up to 2).
   - **Export line-up ▾** (selected-design header): choose a format and pages, then Download.
     - **draw.io:** an editable diagram. Open it in diagrams.net (desktop or app.diagrams.net) or import it into Visio. Connectors are attached to the symbols, so they follow when a symbol is moved; each layer (hull, bulkheads, mains, branches, symbols, valves, text, title) can be hidden or locked.
     - **SVG:** opens in Inkscape or Illustrator, with one group per page and per layer; text stays text.
     - **DXF (R12):** opens in AutoCAD and other CAD tools, on the same layers.
     - **Pages:** a schematic line-up (not to scale: one column per compartment fwd → aft, port main above and stbd below, branch trees with converters, boards and isolation points, a legend and a title block with the key metrics), and/or the to-scale elevation and plan.
4. **New ▾ → Electrical distribution example.** The same tool on a second system: an INVENTED conventional SSK with diesel generators and a main battery on a 440 V main, transformers/converters to 115 V and 24 V, and distribution boards in place of valve chests. Everything reads in that system's words (breakers, terminations, cable length, load in kW). `#electrical` in the URL opens it directly.

## What it shows on the generic boat (invented specs and rules, so trends only)

- **32 options, 16 meet the starter design rules.**
- **Equal weights:** the single spine (score 92) and a ring main (87) are both in the trade-off set ★.
  - The spine is cheaper and, **on this boat**, just as resilient to single failures, because storage sits at both ends: every leak, compartment loss or side hit leaves both halves fed.
  - The ring has more vital consumers with two routes (69 % against 62 %).
- **Weight resilience ×5:** the ring moves to the top (96 against 95).
- **Move the forward bottle group aft** (storage at one end only): the ring options lead and the cheaper spine options fail the leak rules (one leak cuts off 16 consumers). The tool's preference follows the layout, not a built-in bias.
- **Every "vital shared" option fails:** one reducing station feeds up to 9 emergency-breathing points.
- **Every radial option fails:** losing the manifold cuts off 18 consumers.
- **Layout finding:** the fwd MBT blow depends only on the fwd bottle group, so compartment or side damage forward always cuts it off, in every option (rule D4 is off by default for that reason).
- **Not modelled yet:** double failures, pressure drop, maintenance access.
- **Electrical example:** 13 of 32 options meet the starter rules (the same templates as HP air); a ring main with direct branches, local conversion and vital loads on their own supply leads with equal weights (74 ★). Emergency lighting is fed only from the battery and survives "all sources lost". An electrical fault is treated like a leak (the breakers around its section open); protection discrimination, fault level and voltage drop are not modelled.

## Layout of the code

| Folder | Holds |
| --- | --- |
| `model/concept.ts`, `model/presets.ts` | Schema v4 concept types; HP air preset and the generic boat |
| `plugins/M10/generate.ts`, `resilience.ts` | Generation rules G1–G7; failure analysis |
| `plugins/M07/` | Detail-rule engine and the HP air starter rules |
| `plugins/M06`, `plugins/M02` | Crossings; network structure (used by the dashboard) |
| `app/concept/` | Option enumeration, evaluation, design-rule templates |
| `ui/concept/` | Profile, system and library, options and rules, dashboard |
