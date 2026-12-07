# FND-A2 — esbuild + ES modules migration plan (ADR-0002)

Branch: `migrate/esbuild`. `main` keeps the old build until the single cutover.

## Inventory (P174, scope analysis with espree/eslint-scope over the 35 `<script>` files)
| Measure | Count | Meaning |
| :--- | ---: | :--- |
| Top-level names (249 functions, 58 const, 17 let, 2 classes) | 326 | become `export`s |
| Cross-file bare references to them | 3 819 (144 file→file edges) | become explicit `import`s (codemod) |
| Cross-file writes (`simideObjTokenSeq`, `simideGeomKeyMemo`, `dragContext`, `currentSchematic`) | 17 | imported bindings are read-only → setter functions |
| Forward references executed at load time | 0 | old load order = import order, safe |
| Parse errors as strict module | 0 | strict mode is not a syntax blocker |
| Implicit global writes | 1 (`onmessage`, worker source string) | check by hand |
| Inline `on*="…"` handlers in the HTML shell | 212 | their functions stay exposed on `window` (explicit list) |
| Top-level names also read as `window.X` | 161 | exposed on `window` until converted |
| `window.X = …` / `window.X` reads | 713 / 3 672 | the main coupling; converted to imports in M2 |
| `window.X` defined in several files | 7 | resolve one owner each |

## Decision (P174)
The user: cutover to `main` only after **M1 + M2 + M3** are all done (not after M1+M3). The branch lives until then; rebase on `main` regularly.

## Milestones
- **M0** esbuild 0.28.2 pinned in `tools/devtools` (lock covers macOS arm64/x64, Windows x64, Linux). ✅ P174
- **M1** ✅ P174 (full QA green on the branch). Codemod `tools/refactor/to_esm_all.js` (scope-analysis driven, reproducible, no hand edits): every file → ES module
  (`export` top-level, `import` cross-file names, setters for the 17 writes, explicit `window` exposure list for inline handlers and
  `window.X` readers); `src/main.js` imports the files in the old order; `build_simide_bundle.py` inlines the esbuild IIFE output.
  Gate: full QA green on the branch + comparator (old vs new bundle: unit tests, runtime suites, sample project).
- **M2** ✅ P177 — step A ✅ P175: ratchet `tools/window_coupling.js` (QA S5.33) and `tools/refactor/window_reads_to_imports.js`, 2 792 → 2 192 reads. Step B ✅ P176: the 3 window-replaced functions are exported swap hooks. Step C ✅ P176: 365 names published by `window.X = …` became exports (`tools/refactor/promote_window_names.js`); coupling 167. Names written outside src/ (bridge token) stay on window. Goal: replace internal `window.X` coupling by imports, file by file, with a ratchet on the exposure list (completes CLEAN-7).
- **M3** **DONE P178** — remove `tools/build_esm_modules.py` + `src/00b_esm_modules.gen.js`, asset version = content hash, update CODE_MAP /
  CODE_INDEX / QA gates that read the `<script>` order, test SimIDE desktop on macOS + Windows → cutover to `main`.

## M1 lessons (P174)
- Classic top-level `let`/`const`/`class` live in one global lexical scope shared by every classic script — inline `on*=` handlers
  and the injected QA suites read them bare. A module hides them, so the codemod adds lazy `window` accessors (no TDZ).
- A classic `window.f = g` replaces the global function `f` for every bare caller; with imports it would not. Such functions
  (3) are called through `window.f` everywhere.
- Module scripts are deferred: anything injected after them (QA suites) must be `defer` too to keep the order.
- Old-order evaluation: each module first imports its predecessor; while module i runs, later modules are still on the
  evaluation stack, so their imports never run them early. Verified in esbuild's output order.

## M2 result and lessons (P175–P177)
- Coupling 2 792 → 41 window reads; the 41 are the explicit window API in `tools/window_api.json` (test seams, names injected
  by the bridge/desktop, runtime state flags). `tools/window_coupling.js` (QA S5.33) fails on any other name and on unused entries.
- A function other modules wrap or silence through `window.X` becomes a hoisted exported dispatcher with `simideSwap__X` and
  `simideCurrent__X` (`tools/refactor/window_hook.js`); hoisting makes it callable before its owner module has run.
- Never promote a name that code outside the module graph writes (the bridge injects `window.SIMIDE_BRIDGE_TOKEN`): the module
  binding would stay empty — this broke every bridge request (401) until excluded.
- Shared registries filled by several modules become one exported array in the earliest module.
- The blanket M1 window exposure is cut to names reachable by name from outside: inline handlers, generated markup strings,
  QA suites, bridge, desktop (`tools/refactor/shrink_window_exposure.js`).
