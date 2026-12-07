# ADR-0002 — esbuild + ES modules for the entire codebase (single migration)

- **Status:** Accepted — 5 Dec 2026 (the user: "A2. Esbuild for the whole codebase at once"; P157)
- **Roadmap:** FND-A2 (also completes CLEAN-7)

## Context
- 36 `src/*.js` files are loaded as classic `<script>` tags that share one global scope (±690 `window.X` across files).
- The pure core (8 modules) is already ES modules in `src/modules/*.mjs`, linked by the in-house tool `tools/build_esm_modules.py`
  (an ESM subset, no sourcemap/minify) into `src/00b_esm_modules.gen.js`.
- Distribution must remain a **single offline HTML file** (`simide_studio.html`) that runs in WKWebView `file://` and WebView2.
- The `?v=` cache-buster is written manually.

## Decision
1. The bundler = **esbuild** (a single binary, offline; installed per OS in the devtools outside the repo/Drive, version pinned).
2. **All** `src/*.js` are converted into ES modules with explicit `import`/`export` in **one migration** on a dedicated branch
   (`migrate/esbuild`), one entry point; the esbuild output (IIFE format, single file) is inlined into `simide_studio.html` by the build.
3. `window.X` only for intentionally exposed public APIs (QA/desktop bridge); the list is explicit and tested.
4. `tools/build_esm_modules.py`, `src/00b_esm_modules.gen.js`, and the manual `?v=` are removed after cutover; the asset version = content hash.
   *Implemented P178 (M3):* the gen file is gone and production bundles the `.mjs` via esbuild; the linker was kept as the test-only `tests_js/link_esm_for_tests.py` (output gitignored) so Node vm tests and coverage mapping keep working. `?v=` is already a content hash (`tools/version.py`).
5. Cutover to `main` only after: full QA green, an old-vs-new behavior comparator (unit tests + runtime suites + the bundle opened
   with the sample project), and tests on SimIDE desktop macOS + Windows.

## Consequences
- (+) Industry-standard tooling: full ESM syntax, sourcemaps, minify, tree-shaking, fast builds; opens the option of `.ts` files (ADR-0003).
- (+) Explicit dependencies between files → globals and load order are no longer fragile; CLEAN-7 is completed at the same time.
- (−) A large one-shot migration: high regression risk; `main` stays on the old code until cutover (new features during the migration are held or rebased).
- (−) Per-OS binaries (macOS arm64/x64, Windows x64) must be downloaded once and version-pinned.
- (−) The code map, `CODE_INDEX`, and the QA S5.x gates that read the `<script>` order must be updated together.

## Rejected alternatives
- Keep the in-house linker — maintained by ourselves, an ESM subset.
- Gradual hybrid (recommended by the agent) — lower risk, but the user chose a single migration.
- Vite/webpack — too heavy and dependent on node_modules for an offline single-file app.
