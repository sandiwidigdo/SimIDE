---
name: legacy-js-lint-typecheck-ratchet
description: Add ESLint, a TypeScript checkJs type check and ruff to a large legacy browser app made of plain script-tag files that share one global scope, without converting the code and without blocking on thousands of old findings — tools installed outside a cloud-synced project, cross-file globals derived with the real scope analyser, a per-file+rule "ratchet" baseline that may only go down, and a zero list of rules (undefined names, const reassignment …) that are never accepted. Use when introducing linting or type checking to an untyped JS/Python codebase, when bare cross-file globals make no-undef useless, or when dead `typeof X === "function"` guards hide typos.
---
# Lint + type check for a legacy multi-script app (ratchet)

Proven in SimIDE P147 (33 script files, ~3.8 MB; Python bridge). First run found 5 real bugs: a function called by a
wrong name in 4 places (`toast` instead of `showToast`, three hidden by `typeof … === "function"` guards, one crashing),
an undefined variable in a success message, and calls to a function that existed nowhere.

## When to Use
- Many plain `<script>` files share the global scope (functions declared in one file, called bare in another).
- You want new bugs blocked now, while old findings are paid down over time.
- The project folder syncs to a cloud drive (never put `node_modules` there).

## Steps
1. **Tools outside the project**: a setup script installs `eslint`, `globals`, `typescript` (npm) and `ruff` (venv) into a
   per-user folder (e.g. `~/Library/Application Support/<App>/devtools`); lint scripts resolve them with
   `createRequire(<devtools>/package.json)`. Missing tools → exit 2 → QA WARN, not FAIL.
2. **Cross-file globals for ESLint**: parse every file with `espree` + `eslint-scope` (both ship inside eslint; resolve
   through `createRequire(require.resolve("eslint"))`) and take `globalScope.variables`, plus every `window.X =`.
   A regex for "top-level function" fails when files are indented fragments of one former script.
   Set `no-redeclare: { builtinGlobals: false }`, otherwise every declaration "redeclares" its own global.
3. **Rules**: only bug-finding core rules (no-undef, no-unused-vars locals, no-dupe-keys, no-const-assign,
   no-func-assign, no-unreachable, use-isnan, valid-typeof …). No style rules.
4. **TypeScript checkJs** via the API (`ts.createProgram`, `allowJs`, `checkJs`, `noEmit`, non-strict):
   - generate a `.d.ts` with `declare var X: any;` for names published as `window.X` and for functions declared
     inside top-level blocks (global in sloppy browser scripts, block-scoped for TS);
   - files containing `module.exports =` are CommonJS modules for TS — declare their top-level names too;
   - `interface Window { [key: string]: any }` stops thousands of `window.X` errors;
   - core data shapes as interfaces in `types/*.d.ts`, used from JSDoc (`@param {Part} part`).
5. **Ratchet baseline** per `file + rule`: fail when a count rises or a new pair appears; `--update` rewrites after counts
   fall. A **zero list** (undefined names `no-undef` / `TS2304`, const/func reassignment, duplicate keys, parse errors,
   ruff F821/F811) fails regardless of the baseline.
6. **Fix before baselining**: list all findings first; fix undefined names and dead guards; remove unused locals only
   when the initializer has no side effects (AST check: no call/new/assignment/update) — then re-lint, because removing
   a declaration whose variable is still *assigned* later turns it into an undefined name.
7. Wire both into the QA gate; run them before every report.

## Verification
- Break something on purpose (call an undefined function, add an unused import) → gate fails with file:line.
- Run unit tests after automatic removals (strict-mode tests catch an assignment to a removed declaration).

## Gotchas
- `typeof X === "function" && X()` guards hide typos forever; ESLint allows `typeof` of undefined names, TypeScript
  reports them (TS2304) — the type check found the last hidden one.
- Never let `--update` absorb a zero-list finding; make the script refuse.
- `no-unused-vars` "assigned but never used" still means it may be written later — removal needs a re-lint.

## Step 2: gradual ES modules without breaking the offline single-file app (verified)
- Write new or extracted pure code as real ES modules (`src/modules/*.mjs`). Use only a small subset: `import {a as b} from "./x.mjs"`, plus `export function` / `class` / `const` / `let` and `export {…}`. A linker rejects anything outside that subset.
- A zero-dependency linker (Python) turns every module into a strict IIFE that returns `Object.freeze(exports)`. It emits them in topological order, rejects cycles and imports that are not exported, and writes ONE generated classic script. That script is loaded via `<script src>` at the old position, so file:// WebViews and the inlining bundler keep working.
- The only way into legacy code is an exported `SIMIDE_GLOBALS` object (name → function), copied onto `window`. Nothing else leaks.
- Lint `.mjs` with `sourceType: "module"` and browser globals only. Any legacy global used in a module then shows up as `no-undef`, which enforces the isolation. TypeScript gets the `.mjs` files in a separate root list, so their top-level names never land in the generated globals.
- Add a QA gate (`linker --check`): the generated file must be byte-identical to a fresh link, and it must be loaded before its first consumer. Mark the generated file `/* eslint-disable */ // @ts-nocheck`.
- Proof of equivalence: run the old Node tests against the generated file, and compare `await import("x.mjs")` results with the linked globals.

## Step 3: split giant functions mechanically, with proof (verified — but see the `clean-code` skill: only for small, nameable runs)
- **Lesson (P149):** mechanical splitting that passes a big `ctx` of the caller's locals (9–21 fields, in-outs mutated by both sides), `a0…a10` forwarding shims or names like `…More` lowers line counts but makes the code harder to read. `split.js` now refuses helpers needing > 5 caller locals (`--allow-wide` to override). Such splits were reverted to the original code.
- Tool idea (`split.js`): pick a run of sibling statements inside a long function. Compute from the scope analyser:
  - which enclosing locals the run reads (inputs);
  - which it reassigns (in-out — allowed only if no closure anywhere references the variable);
  - which names it declares that are used later (outputs).
  Emit `function helper(ctx){ const {in…}=ctx; let {inout…}=ctx; …; return {inout…, out…}; }` before the statement that holds the function, and replace the run with the call.
- Refuse (never "fix up") when moving the run could change behaviour:
  - `return` / `yield` / `break` / `continue` leaving the run, or `this` / `arguments`;
  - writes to `const` or function names;
  - closures over a local that is reassigned elsewhere (the context copy would go stale);
  - inputs declared after the run (TDZ);
  - names declared in the run but used before it (hoisting).
- Allowed special case: one `if (test) { …; return; }` that uses only bare `return;` — keep the test and call the helper, then `return;`.
- Use `--levels k` to place the helper outside k enclosing functions. Otherwise a helper inserted inside a nested function does not make the outer function any shorter.
- **Pitfall (found by output hashing):** re-indenting moved lines must skip lines that start inside a template literal. Their whitespace is data: HTML strings changed while the page still looked the same. Run a string/template-literal multiset check (`strings_same.js`) after every split.
- Proof that a split changed nothing:
  - run Node harnesses over every real input (old git revision vs. working copy);
  - plus two app servers side by side (old commit and new tree) comparing hashes of router output, popover HTML, PDF bytes and generator output.

## Step 4: move pure blocks to ES modules without moving the load order (verified)
- Convert each pure `(function (root) { … const api = {…}; publish })(window)` block into `src/modules/<name>.mjs`:
  - `export` the api functions;
  - `SIMIDE_GLOBALS = api`;
  - `const root = globalThis` only when the block used `root` for late-bound lookups.
- The legacy file keeps one line, `simideEsmPublish("<name>")`, at the old position. The generated linked script loads first and only *defines* modules, so no global appears earlier than before.
- Proof: compare the token streams of the old block and the new module (ignore the wrapper, `export`, and api → SIMIDE_GLOBALS). Identical tokens mean identical code. Moved type/lint errors may change files in the baseline, but only if the total goes down.
- Ratchet the number of distinct `window.X =` per legacy file (lint pseudo-rule), so new shared code goes into modules.

## Step 5: QA "text pins" → behaviour tests (verified)
- Static QA checks that search source files for code snippets break on harmless refactors and pass when behaviour is broken. Count them (`[src, "needle"]` pairs and string lists filtered with indexOf/includes), store a baseline and only allow it to go down.
- Remove a pin only when a named behaviour test covers it. The check then asserts that the test file or runtime suite exists, so the coverage cannot silently disappear.

## Step 6: measure understandability, not length (verified)
- The rules themselves (limits, split by concept, layers, proof, ratchet, coverage) live in the `clean-code` skill — follow it. Tool details:
- No plugin needed: a ~70-line local ESLint rule (`tools/eslint_rules/cognitive_complexity.js`) scores: +1 per if / else if / else / ?: / switch / loop / catch / labelled jump / run of mixed `&&`/`||`; +nesting for if, ?:, switch, loops and catch; callbacks passed to a call add one nesting level inside their enclosing function; other nested functions score alone. Unit-test it with the white-paper examples (sumOfPrimes = 7, getWords = 1). Watch `max: 0` — read options with `!= null`, not `||`.
- `eslint-plugin-sonarjs@3` pulls TypeScript helpers (`ts-api-utils`) and failed to load in a plain ESLint setup — the local rule avoids that.
- Layer rule for pure-core ES modules: `no-restricted-globals` for document, window, storage, fetch, navigator … in `src/modules/**/*.mjs`, zero tolerance.

## Step 7: coverage ratchet with zero npm packages (verified)
- Run every Node test with `NODE_V8_COVERAGE=<tmp dir>`: V8 writes precise block coverage for every script, including
  code loaded through `vm.runInContext(src, ctx, { filename })` — no c8/nyc needed, works offline.
- Code loaded from a generated/linked file: map ranges back to source modules by header comments in the generated file.
- Per script: fill a per-character count array with ranges sorted largest first (nested ranges override); a code line is
  covered when its first non-blank character ran. Branches = the block ranges after each function's first range; merge
  runs by OR over the range key.
- Python: `coverage run --branch --source=… -m unittest discover` + `coverage json`, from a venv outside the synced folder.
- Python coverage differs per OS (`sys.platform` branches): record the baseline platform in the baseline file (e.g. `"@py_platform": "darwin"`) and ratchet Python only there; other platforms (Linux CI) measure but do not compare. JS (V8) coverage is OS-independent and is ratcheted everywhere. Verified when a macOS baseline failed on GitHub Actions by ~1.7 %.
- First CI run on Linux also catches compiler-predefined macros: GNU-mode compilers define `unix`/`linux` as `1`, so a C++ member named `unix` breaks only on Linux — rename it.
- Ratchet file per module (line %, branch %), tolerance 0.1 point, new core modules need ≥ 80 % branch coverage.
- Gotcha: V8 omits blocks inside functions that never ran, so branch % is "of reached functions"; line % still drops.
- Unused variables: delete the binding but keep side effects (`const x = a.b = f()` → `a.b = f()`), then make the rule
  zero-tolerance so it never comes back.
