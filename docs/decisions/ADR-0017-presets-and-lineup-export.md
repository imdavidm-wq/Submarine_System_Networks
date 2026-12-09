# ADR-0017: System presets with their own vocabulary, and a system line-up export

Status: Proposed (pilot 4.2, 2026-12-09; David to review)
Date: 2026-12-09

## Context

David asked for two things:
- an electrical distribution example alongside HP air;
- an export of the system line-up that looks like a system diagram and can be edited.

His answers were:
- **example:** a conventional SSK;
- **formats:** all three (draw.io, SVG and DXF);
- **views:** both a schematic and the to-scale profile and plan.

## Decision

1. **Presets on one engine.**
   - A concept records the preset it started from (`hp-air` or `electrical`), which selects its starter detail rules.
   - The generator, option space, scenarios and ranking are unchanged.
   - The electrical example is INVENTED (pilot log P79–P84).
2. **A vocabulary per system** (`SystemDef.terms`). Generated items, outputs and rule texts use the system's own words, for example:
   - Transformer/converter;
   - Distribution board;
   - Main switchboard;
   - Circuit breaker;
   - Cable.

   Internal keys stay the same, so analysis code is shared.
3. **Electrical faults use the leak scenario:** the breakers around the faulted section open. Protection discrimination, fault level and voltage drop are out of scope for the pilot.
4. **Line-up export.**
   - **Drawing model:** one neutral model of symbols, connectors, lines, rectangles and text on named layers.
   - **Two pages:**
     - a schematic line-up (not to scale, in compartment columns);
     - the to-scale elevation and plan.
   - **Three writers:**
     - draw.io (uncompressed mxfile, with connectors attached to their symbols);
     - SVG (page and layer groups);
     - DXF R12 (LINE, CIRCLE and TEXT on layers).
   - No new dependency.

## Consequences

- **Editing the exports:**
  - The diagram can be edited in diagrams.net (and imported into Visio), Inkscape or Illustrator, and CAD.
  - Only the draw.io file keeps the connectivity: moving a symbol drags its connectors with it.
  - The DXF is plain geometry, with no blocks or attributes.
- **Symbols:** the schematic symbols are simple and not to any drawing standard. David is to name the standard and symbol set to follow.
- **Shared vocabulary:** a third system (for example chilled water or hydraulics) needs only a preset: a library, terms, parameters and detail rules.

## Alternatives considered

- **A separate electrical engine:** rejected. The topology, isolation and failure logic are the same, and only the words and parts differ.
- **PNG or PDF export:** rejected. These are not editable, and David asked for an editable format.
- **A diagram library dependency:** not needed. The formats are simple text, and writing them directly avoids a dependency approval.
