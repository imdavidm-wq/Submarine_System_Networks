# Data model: schema v1

This is the shared model every plugin reads. It is deliberately small. **Schema v1** was fixed at Gate G0 (2026-12-07, `docs/gates/G0.md`) after the Phase 0 paper test (`docs/paper-test/`) and ADR-0004 to 0008. Vocabularies are in `docs/data-dictionary-draft.md`. Any further field change needs a decision record and a schema-version bump.

## Entities

| Entity | Key fields | Notes |
| --- | --- | --- |
| `project` | `schemaVersion`, `name`, `classification` (free-text label; the file itself must never hold classified content), `enabledPlugins` | One file per project; local only |
| `vessel` | `decks[]`, `zones[]`, `boundaries[]` | No hull geometry |
| `deck` | `id`, `name`, `order` | e.g. "1 deck", "2 deck" |
| `zone` | `id`, `name`, `deck?`, `longitudinalOrder`, `side` (P/C/S) | A compartment or space. `deck` optional: leave out for compartments spanning decks and for external tanks or casing (ADR-0008) |
| `boundary` | `id`, `between: [zoneA, zoneB or "sea"]`, `type` | `type`: pressure-hull, main-wt-bulkhead, minor-bulkhead, deck, weather, none (ADR-0004) |
| `system` | `id`, `code`, `name`, `commodity` | e.g. `HP` HP air, `EL` electrical, `CW` chilled water |
| `nodeType` | `id`, `name`, `category`, `symbol` | `category` from the closed list in the data dictionary (ADR-0004) |
| `node` | `id` (stable across variants), `type`, `label`, `systems[]`, `zone?`, `deck?`, `side?` (P/C/S), `boundary?`, `diagram: {x, y}`, `attrs{}` | One physical item may belong to several systems (coupling). No `zone` = unplaced (ADR-0008). `boundary` for hull valves and doors; `zone` must then be one of the boundary's zones (ADR-0005). `deck` checked against `zone.deck` only when the zone has one |
| `edge` | `id`, `system`, `from`, `to`, `directed`, `via?: [zoneId…]`, `attrs{}` | One edge = one physical connection (see edge convention). `via` lists intermediate zones in order (ADR-0006). Standard `attrs` keys: `class`, `sizeBand`, `length_m`, `notes` (ADR-0004) |
| `interface` | `id`, `from` (node), `to` (node), `kind` | Only for dependencies with no physical connection in the model. System-to-system coupling is derived from nodes in several systems, never stored (ADR-0007) |
| `variant` | `id`, `label`, `parent`, `nodes[]`, `edges[]`, `interfaces[]` | Full design graph per variant; node IDs stable for matching |
| `result` | `plugin`, `pluginVersion`, `trust`, `variant`, `settings`, `inputHash`, `createdAt`, `stale`, `data` | Written only by analysis plugins |

## Edge convention (decided here, stated everywhere)

- One stored edge = one physical connection.
- Undirected unless `directed: true`.
- Reports state counts as "connections". When matching Rigterink's tables, multiply by 2 where his "Edges" column counts adjacency-matrix entries (see literature review §4.2). Confirmed by the paper test on Tables 5.1 and 6.1. His published diameters are likewise twice the diameter in links.

## Minimal example

```json
{
  "schemaVersion": 1,
  "name": "Example: two-zone LP air",
  "classification": "Unclassified example",
  "enabledPlugins": ["M01", "M02"],
  "vessel": {
    "decks": [{ "id": "D2", "name": "2 deck", "order": 2 }],
    "zones": [
      { "id": "Z1", "name": "Fwd compartment", "deck": "D2", "longitudinalOrder": 1, "side": "C" },
      { "id": "Z2", "name": "Aft compartment", "deck": "D2", "longitudinalOrder": 2, "side": "C" }
    ],
    "boundaries": [
      { "id": "B12", "between": ["Z1", "Z2"], "type": "main-wt-bulkhead" }
    ]
  },
  "systems": [{ "id": "S-LP", "code": "LP", "name": "LP air", "commodity": "air" }],
  "nodeTypes": [
    { "id": "src", "name": "Compressor", "category": "source" },
    { "id": "man", "name": "Manifold", "category": "junction" },
    { "id": "usr", "name": "User", "category": "user" }
  ],
  "variants": [
    {
      "id": "A", "label": "Single manifold",
      "nodes": [
        { "id": "N1", "type": "src", "label": "LP compressor", "systems": ["S-LP"], "zone": "Z2", "deck": "D2", "diagram": { "x": 0, "y": 0 } },
        { "id": "N2", "type": "man", "label": "LP manifold", "systems": ["S-LP"], "zone": "Z2", "deck": "D2", "diagram": { "x": 100, "y": 0 } },
        { "id": "N3", "type": "usr", "label": "Fwd user", "systems": ["S-LP"], "zone": "Z1", "deck": "D2", "diagram": { "x": 200, "y": 0 } }
      ],
      "edges": [
        { "id": "E1", "system": "S-LP", "from": "N1", "to": "N2", "directed": false },
        { "id": "E2", "system": "S-LP", "from": "N2", "to": "N3", "directed": false }
      ],
      "interfaces": []
    }
  ],
  "results": []
}
```

In this example M06 would report one main watertight bulkhead crossing (E2, Z2 → Z1), and M07 would apply whatever rules you define for that crossing type.

## Deliberately absent

Hull geometry, weights, centres of gravity, operating conditions, efficiencies, damage scenarios, costs. Needing any of them is a split-test trigger (charter).

## Phase 0 open questions: answered at G0

1. Frame numbers: not needed; `longitudinalOrder` is enough. Revisit in M11 research.
2. "via" list on edges: yes, optional (ADR-0006).
3. Size band on edges: yes, as the dictionary key `sizeBand` (ADR-0004); limits provisional until checked against DEF STAN 02-136.
4. Confidence attribute: not added; revisit at R1 if M04 needs it.
