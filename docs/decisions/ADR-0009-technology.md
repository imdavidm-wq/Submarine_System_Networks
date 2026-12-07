# ADR-0009: Technology for the walking skeleton

Status: Proposed (pilot, 2026-12-07; David to accept at G1-build)
Date: 2026-12-07

## Context

`docs/03-architecture.md` §7 lists the intended stack, and `BRIEF.md` §6 sets the constraints: in the browser, one self-contained `dist/index.html`, local files only, as few dependencies as possible. David approved Preact for the UI on 2026-12-07. CORE research (conclusions 2, 4, 6) found that validation, file handling and hashing need no library.

## Decision

- **UI:** Preact (about 4 kB), with JSX through TypeScript's `jsxImportSource: "preact"`. No router, no state library: one top-level state object and Preact hooks.
- **Build:** Vite with `vite-plugin-singlefile`, so the app is one HTML file that opens from `file://` or GitHub Pages.
- **Files:** open with `<input type="file">`, save by downloading a Blob as `<name>.workbench.json`. No server, no browser storage of design data.
- **Hashing:** Web Crypto `crypto.subtle.digest('SHA-256')`.
- **No other runtime dependencies in Phase 1.** graphology is decided for Phase 3 (M02 note) and is added then, with a `DECISIONS.md` row.

## Consequences

- Runs anywhere a modern browser runs, offline.
- Saving makes a new download each time, not an in-place save (CORE open question 2).
- Preact's API is close to React's, so the code stays familiar and portable.

## Alternatives considered

- React: about ten times larger for the same API.
- Plain DOM: the tables, tabs and diagram would need a hand-written rendering layer.
- File System Access API (save in place): Chromium only; deferred.
