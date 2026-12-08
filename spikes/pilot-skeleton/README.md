# Pilot: walking skeleton, first build

**Throwaway pilot**, built without gate approvals at David's request (2026-12-07). Every assumption is in `docs/pilot-log.md`. Nothing in `src/` imports this folder. Once `docs/gates/G1-research.md` and `docs/gates/G1-build.md` are signed, the folders move into `src/` (layout already mirrors it) and this folder is deleted.

## Run it

```sh
cd spikes/pilot-skeleton
npm install      # once
npm run dev      # open the URL it prints
npm test         # 35 tests: AC-01 to AC-10
npm run build    # one self-contained dist/index.html
```

## Try (manual check M-01)

1. **Load example → MEKO and radial power.** Diagram: port mains on top, load centres in the middle, stbd mains at the bottom, one column per compartment. Switch variant to RADIAL: no placement in the source, so it is laid out by connection in the "unplaced" band.
2. **Results:** M02 shows S-EL 36 nodes / 46 connections (radial 14 / 16), marked Experimental, with plugin, version and input hash.
3. **Tables & CSV:** change a connection's "To" node. The Results tab shows the M02 result as stale; Recompute clears it.
4. **New**, then **Tables & CSV → choose the four files in `examples/`** (any order). Counts and diagram appear.
5. **Save**, then **Open** the downloaded `.workbench.json`: same model and counts.
6. **Report**: counts with provenance, and the list of modules not yet built. Print or save as PDF.
7. **Load example → Submarine HP air**: yellow nodes belong to two systems (coupling); the Checks tab lists findings.

## Layout

| Folder | Becomes | Holds |
| --- | --- | --- |
| `model/` | `src/model` | schema v1 types, validator, migrations, canonical JSON |
| `core/` | `src/core` | contract v1, registry functions, runs, provenance, staleness, commands, status and cards |
| `plugins/M01`, `plugins/M02` | `src/plugins/…` | checks, CSV, layout; counts |
| `ui/`, `app/` | `src/ui`, `src/` | Preact shell, static registry, examples, report data |
| `tests/` | `tests/` | acceptance tests |
