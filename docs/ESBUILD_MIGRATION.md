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
- **M1** codemod `tools/refactor/to_esm_all.js` (scope-analysis driven, reproducible, no hand edits): every file → ES module
  (`export` top-level, `import` cross-file names, setters for the 17 writes, explicit `window` exposure list for inline handlers and
  `window.X` readers); `src/main.js` imports the files in the old order; `build_simide_bundle.py` inlines the esbuild IIFE output.
  Gate: full QA green on the branch + comparator (old vs new bundle: unit tests, runtime suites, sample project).
- **M2** replace internal `window.X` coupling by imports, file by file, with a ratchet on the exposure list (completes CLEAN-7).
- **M3** remove `tools/build_esm_modules.py` + `src/00b_esm_modules.gen.js`, asset version = content hash, update CODE_MAP /
  CODE_INDEX / QA gates that read the `<script>` order, test SimIDE desktop on macOS + Windows → cutover to `main`.
