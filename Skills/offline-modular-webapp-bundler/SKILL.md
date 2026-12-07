---
name: offline-modular-webapp-bundler
description: Build deterministic zero-CDN single-file HTML bundlers from modular JS/CSS sources with SHA-256 drift detection (--check), uniform cache-buster enforcement, offline CSS subsetting, and automated CODE_INDEX.md symbol indexing. Use whenever maintaining a modular browser app that also ships as a single offline HTML file, preventing drift between modular sources and compiled bundles, validating JS syntax across modules, or auto-generating a codebase symbol index.
---
# Offline Modular WebApp Bundler & Code Indexer

Maintain a clean multi-module JS/CSS source tree for development while compiling a 100% deterministic, zero-CDN single-file HTML bundle verified by SHA-256 (`--check`) and paired with an auto-generated `CODE_INDEX.md` symbol map.

## When to Use

- Developing a large frontend app split across ordered JS/CSS modules (`src/00_*.js`, `src/01_*.css`, ...) that must also run offline as a single standalone `.html` file.
- Enforcing that the single-file bundle never drifts out of sync with modular source files (e.g., via CI or pre-release `--check`).
- Guaranteeing uniform `?v=<tag>` cache-busters across all `<script>` and `<link>` tags in the modular entry HTML.
- Auto-generating a compact `docs/CODE_INDEX.md` listing every module, exported symbol, Python function, and test suite so engineers and AI agents can navigate large codebases quickly.

## Core Architecture

1. **Single Source of Truth (Modular-First):** Edit only the modular HTML shell and `src/*` files; treat the compiled single-file HTML bundle and `docs/CODE_INDEX.md` strictly as generated artifacts.
2. **Deterministic Inliner & Hash Stamp:** Parse `<link rel="stylesheet" href="src/...">` and `<script src="src/..."></script>` tags in load order (`collect_sources`), validate JS syntax (`node --check`), compute a truncated SHA-256 hash over the ordered source contents (`sources_hash`), inline CSS into `<style>` and JS into `<script>` (escaping `</script>` sequences safely), and stamp a build metadata comment (`v=<tag> | sha256=<hash>`).
3. **Drift Gate (`--check`):** Recompute the bundle in memory and compare its source hash (and cache-buster uniformity) against the committed bundle; exit non-zero on any mismatch.
4. **Automated Symbol Indexer (`build_code_index.js`):** Parse module load order from the modular HTML, extract top-level headers and function/class symbols from JS, Python, and HTML files, and write `docs/CODE_INDEX.md` with its own `--check` drift gate.

## Steps

### 1. Enforce Uniform Cache-Busters and Load Order

1. Keep all modular `<link>` and `<script>` references in the modular HTML pointing to relative `src/...` paths with an identical `?v=<version_tag>` query parameter.
2. Have the bundler assert that every local `src/` reference uses the exact same `cache_buster` tag and fail loudly if any tag was missed during a bump.

### 2. Implement Safe Inlining and `--check` Verification

1. Before bundling, run `node --check` on every JS module (`validate_js`) so syntax errors fail fast.
2. When inlining `<script src="src/...">`, escape any literal `</script` inside JS strings as `<\/script` so the HTML parser never prematurely closes the script block.
3. Strip `?v=...` query strings when resolving local disk paths.
4. Embed a single-line build header comment in the output bundle recording version tag, module count, line count, and `sha256` hash.
5. Support `--check`: exit `0` only if the existing bundle matches the current modular sources byte-for-byte (ignoring volatile timestamps if included, or comparing normalized content/hash).

### 3. Generate and Verify `docs/CODE_INDEX.md`

1. Read the module load order directly from the modular HTML (`loadedModules`) so the index always matches runtime execution order.
2. Extract file line counts, header comments, exported `window.*` / `function` declarations (`jsSymbols`), Python `def`/`class` symbols (`pySymbols`), and test suite IDs.
3. Support `--check` in `build_code_index.js` so stale documentation is caught automatically before release.

### 4. Keep Offline CSS Complete Without CDNs

1. Bundle all required utility classes in a local `01_offline_tailwind.css` file with zero external `@import` or CDN links.
2. Whenever adding a new utility class in HTML (such as `.sr-only` or arbitrary spacing/colors), verify it exists in the offline stylesheet or use explicit inline styles for critical layout/accessibility rules.

## Verification

Run this exact validation chain after every source edit:

```bash
node --check src/*.js
python3 build_simide_bundle.py && python3 build_simide_bundle.py --check
node tools/build_code_index.js && node tools/build_code_index.js --check
```

Confirm all commands exit `0`, module counts match expected load order, and zero external `http://` or `https://` `<script>`/`<link>` CDN references exist in the compiled HTML.

## Gotchas

- **Hand-editing the compiled bundle:** Direct edits to the single-file HTML are wiped out on the next build and break `--check`. Always edit modular sources first.
- **Unescaped `</script>` inside inlined JS:** A string literal containing `"</script>"` inside any JS module will break the entire compiled HTML page unless escaped during inlining.
- **Missing utility class in offline CSS:** Offline Tailwind subsets do not include every Tailwind v3 utility (for example `.sr-only` or new arbitrary values); always verify visually in headless Chromium after adding new classes.

## Content-hash cache-buster instead of a hand-typed ?v= (verified, SimIDE FND-12)
- Keep the app version in a `VERSION` file (semver) and derive `?v=<semver>-<sha256 over the sorted source files>[:8]` with a small script (`--stamp` writes every tag, `--check` fails a QA gate when the HTML differs). Hash only the sources, never the HTML that holds the value (no circularity).
- Any tool that reads `?v=` back must accept `.` and `-` (a `[A-Za-z0-9_]+` regex silently returned `0`).
- Releases: `--release patch|minor|major` bumps `VERSION`, moves `## [Unreleased]` in a Keep-a-Changelog `CHANGELOG.md`, restamps; tag `vX.Y.Z` on the merged main.

## Converting classic `<script>` files to ES modules + esbuild (proven, SimIDE FND-A2)
Do it with a reproducible codemod driven by scope analysis (espree + eslint-scope), never by hand:
1. `export` every top-level declaration; turn every bare cross-file reference into `import { … } from "./owner.js"`.
2. Keep the old load order: each module's first line imports its predecessor (`import "./prev.js";`) and the entry imports only
   the LAST file. ES modules evaluate depth-first, and while module i runs all later modules are still on the stack, so their
   imports never evaluate them early. Check the order in esbuild's output (`// src/…` comments).
3. Classic top-level `let`/`const`/`class` were visible to every classic script (inline `onclick=` handlers, injected test
   scripts). Re-expose them with lazy `Object.defineProperties(window, { x: { get, set } })` (lazy = no TDZ at module start);
   top-level functions with `Object.assign(window, { … })` at the top of the module (hoisted).
4. Find functions that another file replaces via `window.f = g` and call them through `window.f` everywhere — an import
   would keep calling the original.
5. Imported bindings are read-only: route cross-file writes to a `let` through an exported setter.
6. Module scripts are deferred, so any script injected after the entry (a QA harness) needs `defer` too.
7. Tools that listed `<script src>` tags (lint, typecheck, code index, QA gates) read the order from the import chain instead;
   Node tests that `vm`-evaluate source slices strip `import` lines and the `export` keyword first.

### After the conversion: removing `window.X` coupling (proven, SimIDE FND-A2 M2)
- Ratchet first: count reads of project names through `window.X` per file; the count may only fall (QA gate).
- Reads of exported names → imports (skip reads at load time in a module that loads before the owner: TDZ).
- Names published by `window.X = …` inside IIFEs → `export let X` + a per-module `bind(name, value)` helper used as
  `window.X = bind("X", value)` (works even when an IIFE local shadows X). Exclude names written outside the module graph
  (server-injected inline scripts, test harnesses) — their module binding would never update.
- Functions wrapped or silenced through `window.X` → hoisted exported dispatcher + `swap(fn)` / `current()`; callable before
  the owner module runs.
- Finish with an explicit, tested allow-list of the window API (test seams, injected values, state flags) and shrink any
  blanket window exposure to names reachable from inline handlers, generated markup, tests and the host app.


### Retiring a custom ESM linker after an esbuild migration (verified)
- Replace the generated classic script with one real ES module that imports every pure module as a namespace and
  exposes the old "publish" contract as an export; legacy files import it instead of reading `window`.
- Keep the old linker only as a test-time generator (output gitignored, built on demand once per test process) when
  Node `vm` tests and coverage mapping depend on one classic script; record that deviation in the ADR.
- Include the pure modules in the bundle's stamp hash, and turn the old "generated file is fresh" gate into
  "generated file must not exist + core imports every module + each module published once".
- Doc gates that search "the code" for symbols must now also search the `.mjs` sources.
