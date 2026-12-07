# Architecture

Status: draft for Gate G0. Decisions recorded in `docs/decisions/ADR-0001` to `ADR-0003`.

## 1. Shape: a small core with switchable plugins

The pattern is the microkernel (plug-in) architecture: a minimal core plus independent plugins registered through a contract, so features can be added, swapped or dropped without changing the core [Richards; arc42-plugin]. The closest naval precedent is the US Navy's LEAPS repository, with many design tools reading and writing one product model [Chalfant2014; LEAPS-MIT].

```
                      ┌─────────────────────────────────────────────┐
                      │                    CORE                     │
                      │  Design model ─ Project files ─ Migrations  │
                      │  Plugin registry ─ Results store ─ Trust    │
                      │  UI shell (panels, reports, settings)       │
                      └───────▲───────────────▲───────────────▲─────┘
                              │ contract      │ contract      │ contract
            ┌─────────────────┴──┐   ┌────────┴────────┐   ┌──┴──────────────┐
            │ AUTHORING plugins  │   │ ANALYSIS plugins │   │ EXCHANGE plugins│
            │ write design data  │   │ read design data │   │ translate files │
            │ M01 Capture        │   │ write own results│   │ M14 Import/     │
            │ M09 Templates      │   │ M02–M08, M10–M11 │   │     Export      │
            └────────────────────┘   └──────────────────┘   └─────────────────┘
```

## 2. Three kinds of plugin

| Kind | May read | May write | Examples |
| --- | --- | --- | --- |
| **Authoring** | Design data | Design data, only through core commands (undoable, validated) | M01, M09 |
| **Analysis** | Design data; results of declared dependencies | Only its own results namespace | M02–M08, M10, M11 |
| **Exchange** | Design data and results | Files outside the app | M14 |

An analysis plugin **never** changes the design. Switching one off can therefore never break the design or another plugin, except plugins that declare a dependency on it, which are switched off with it and say why.

## 3. The plugin contract (manifest)

Every plugin ships a manifest. The core refuses to load a plugin whose manifest is incomplete.

| Field | Meaning |
| --- | --- |
| `id`, `name`, `version` | e.g. `M02`, "Network structure", `0.3.0` |
| `kind` | authoring, analysis or exchange |
| `answers` | Which charter question (Q1–Q6). A plugin must answer exactly one primary question. |
| `reads` | Which parts of the design model it uses (e.g. `nodes`, `edges`, `zones`) |
| `writes` | Its results namespace (analysis) or the design commands it issues (authoring) |
| `dependsOn` | Other plugins' results it needs, with minimum trust level |
| `settings` | Typed settings with defaults (e.g. community resolution γ, random seed) |
| `compute()` | Pure function: (design, settings, dependency results) → result. Deterministic for the same inputs. |
| `views` | Panels it adds to the UI |
| `report()` | The section it contributes to the project report |
| `references` | Research sources behind its method (keys in `references.md`) |

**Trust level is not in the manifest.** It comes from `docs/status.json`, set only through a gate review. A plugin cannot declare itself trusted.

## 4. Results and provenance

Every result is stored with:

```json
{
  "plugin": "M02", "pluginVersion": "0.3.0",
  "trust": "T2-verified",
  "variant": "zonal-A",
  "settings": { "gamma": 1.0, "seed": 42 },
  "inputHash": "sha256:…",
  "createdAt": "2027-01-15T10:00:00Z",
  "stale": false,
  "data": { }
}
```

- If the design changes, results whose `inputHash` no longer matches are marked stale and shown greyed out until recomputed.
- Results from plugins below T2 carry a visible "Experimental" mark in every view and report.
- Any number in a report can be clicked back to its plugin, settings, rule or formula, and inputs (charter principle 2).

## 5. Switching plugins on and off

- Each project file records which plugins are enabled. Defaults come from trust level: T2 and above on, below T2 off unless you switch them on.
- Disabling a plugin hides its views and results; it does not delete them.
- CI runs the full test suite three ways: all plugins on; each plugin alone with the core; and core with no plugins. A plugin that breaks either of the last two fails the build.

## 6. Design data model (summary)

Full draft in `05-data-model-draft.md`. In outline:

- **Vessel frame:** decks, zones (compartments), boundaries between zones with a type (pressure hull, main watertight bulkhead, minor bulkhead, deck).
- **Systems:** e.g. HP air, LP air, chilled water, EL distribution, each with a commodity type.
- **Nodes:** equipment and junctions, with type, system memberships, zone, deck and 2D diagram position.
- **Edges:** connections within a system, with attributes (class, size band, notes). Optional "interface" edges between systems (power to a pump, cooling to a switchboard), because single-line diagrams hide these [Brefort2018].
- **Spaces layer (optional):** zone adjacency, for passageway-type analyses [Rigterink2014].
- **Variants:** each variant is a full design graph; nodes keep stable IDs across variants so comparisons can match them [Rigterink2014, multislice].
- **Results:** per plugin, per variant, with provenance (above).

The data model deliberately has **no** hull geometry, weights, operating conditions or damage scenarios. Needing any of these is a split-test trigger (charter).

## 7. Technology (to confirm at G1)

Aligned with your App Standard "web-app" profile and the Grillage tool, so the build process is familiar:

- Vite, TypeScript, Preact, Vitest; static site on GitHub Pages; projects as local JSON files with a schema version and migrations.
- Each plugin in its own folder: `src/plugins/<id>/` with `manifest.ts`, `compute.ts`, `view.tsx`, `tests/`.
- Core in `src/core/`; shared types in `src/model/`.
- Graph algorithms: a JavaScript graph library is the likely route (e.g. graphology). **To confirm during M02 research:** community detection, betweenness and a planarity test, with deterministic seeding.
- `scripts/check-gates.mjs` runs inside `npm run check`, so the gate rules are enforced by the same checks that already run on every Claude Code turn and in CI.

## 8. If a module becomes a separate tool

If a module fails the split test, it becomes a sibling app, not a plugin:

- It reads and writes the same project file format (the `src/model/` schema becomes a small shared package).
- It does not share UI or core code.
- This mirrors the LEAPS pattern of tools that connect through translators rather than living inside one program [Chalfant2014].

## 9. Known failure modes and guards

| Failure mode | Evidence | Guard |
| --- | --- | --- |
| Shared model bloats to hold everything | LEAPS–S3D mapping problems [Chalfant2014] | Core changes only by decision record; split test |
| Vocabulary drift between plugins | Same source | Data dictionary agreed at G0; types in one place |
| Contract churn breaks plugins | Plugin contracts become a maintained product [arc42-plugin] | Contract versioned; changes need a decision record |
| Plugins depend on each other's internals | General pattern risk | Plugins import only from `src/core` and `src/model`; enforced by a lint rule |
| Untrusted results used as if trusted | NASA CAS exists to show decision-makers the evidence [Babula2009] | Trust from gates only; Experimental mark on outputs |
| Non-deterministic analysis | Community detection randomness [Rigterink2014] | Seeds in settings; spread reported |
