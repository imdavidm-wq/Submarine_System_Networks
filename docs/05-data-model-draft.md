# Data model (draft for the Phase 0 paper test)

This is the shared model every plugin reads. It is deliberately small. **Phase 0 test:** write three networks in this format by hand (Rigterink's MEKO power network, one corvette deck, one submarine system sketch of yours). Any field you find missing gets added by a decision record, not silently.

## Entities

| Entity | Key fields | Notes |
| --- | --- | --- |
| `project` | `schemaVersion`, `name`, `classification` (free-text label; the file itself must never hold classified content), `enabledPlugins` | One file per project; local only |
| `vessel` | `decks[]`, `zones[]`, `boundaries[]` | No hull geometry |
| `deck` | `id`, `name`, `order` | e.g. "1 deck", "2 deck" |
| `zone` | `id`, `name`, `deck`, `longitudinalOrder`, `side` (P/C/S) | A compartment or space |
| `boundary` | `id`, `between: [zoneA, zoneB or "sea"]`, `type` | `type`: pressure-hull, main-wt-bulkhead, minor-bulkhead, deck, none |
| `system` | `id`, `code`, `name`, `commodity` | e.g. `HP` HP air, `EL` electrical, `CW` chilled water |
| `nodeType` | `id`, `name`, `category`, `symbol` | Data dictionary: source, user, valve, junction, switchboard, manifold, hull-valve… |
| `node` | `id` (stable across variants), `type`, `label`, `systems[]`, `zone`, `deck`, `diagram: {x, y}`, `attrs{}` | One physical item may belong to several systems (coupling) |
| `edge` | `id`, `system`, `from`, `to`, `directed`, `attrs{}` (class, size band, notes) | One edge = one physical connection (see edge convention) |
| `interface` | `id`, `from`, `to`, `kind` | Dependency between systems, e.g. EL feeds CW pump; makes hidden dependencies visible [Brefort2018] |
| `variant` | `id`, `label`, `parent`, `nodes[]`, `edges[]`, `interfaces[]` | Full design graph per variant; node IDs stable for matching |
| `result` | `plugin`, `pluginVersion`, `trust`, `variant`, `settings`, `inputHash`, `createdAt`, `stale`, `data` | Written only by analysis plugins |

## Edge convention (decided here, stated everywhere)

- One stored edge = one physical connection.
- Undirected unless `directed: true`.
- Reports state counts as "connections". When matching Rigterink's tables, multiply by 2 where his "Edges" column counts adjacency-matrix entries (see literature review §4.2).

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

## Open questions for Phase 0

1. Is zone + deck + side enough placement, or is a longitudinal position (frame number) needed for M06/M11?
2. Do runs that pass through intermediate zones need to list them (a "via" list on edges), or is "from zone → to zone" enough at concept stage?
3. Should size band (e.g. bore) be on edges from the start, given DEF STAN's critical hole size rule depends on it?
4. Do you want a "confidence" attribute on nodes and edges (sketched vs agreed)?
