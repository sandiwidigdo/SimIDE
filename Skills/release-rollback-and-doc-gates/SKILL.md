---
name: release-rollback-and-doc-gates
description: Build an out-of-band SHA-256 release manifest rollback guard to detect silent cloud-sync or disk snapshot reverts, enforce bidirectional CODE_MAP/CODE_INDEX coverage QA gates across multi-agent onboarding docs, and deduplicate overlapping working-method docs. Use when protecting cloud-synced projects from silent rollbacks, hardening multi-agent documentation QA gates, or fixing intermittent DOM-measurement test flakiness.
---
# Release Rollback Guard and Bidirectional Doc Gates

Protect cloud-synced software projects against silent snapshot rollbacks, enforce two-way code-map coverage across AI agent onboarding docs.

## When to Use

- A project synced through Google Drive, Dropbox, OneDrive, or local backups risks silently reverting to an older, internally consistent snapshot that normal QA checks cannot catch.
- Multi-agent repositories need automated QA gates guaranteeing `CODE_MAP.md`, `CODE_INDEX.md`, and agent entrypoints stay synchronized in both directions.
- Workflow markdown files (`WORKING_METHOD.md`, `CLAUDE.md`, `AGENTS.md`) accumulate duplicate rules and need single-source deduplication.

## Steps

### 1. Build an Out-of-Band Release Manifest Rollback Guard

Internal QA checks (bundle hashes, code index checks, unit/runtime tests) cannot detect a **full rollback** to an older release because the older snapshot is internally consistent with itself.

1. Create a zero-dependency Python CLI tool (e.g., `tools/release_manifest.py`) with two modes:
   - `--write`: run immediately after a green full QA pass and before syncing/releasing. Compute the current release counter (e.g., latest request/release number) and SHA-256 hashes of all tracked code and doc files, then write:
     1. `release_manifest.json` inside the project root.
     2. A **local shadow copy outside the synced folder** (for example in `~/.<app>_release_history/<project_id>.json`) that appends each release's number and per-file historical SHA-256 list.
   - `--check`: run inside the static QA suite (e.g., `S5.13`) to compare the current workspace against the local shadow copy.
   - Also fail when the manifest **lags** the project's version counter (e.g. the latest request in the log is newer than the manifest's): a guard that only detects going back silently accepts a manifest nobody rewrote for weeks. Run this staleness check before any "no local copy → skip", so CI catches it too.
2. Flag `ROLLBACK` on four concrete conditions:
   - The local shadow copy recorded a strictly newer release number than the current project manifest.
   - `release_manifest.json` disappeared from the project folder after previously existing.
   - The project's changelog/request counter moved backward.
   - Any tracked file's current SHA-256 matches an **older** release's hash from the local history (different from the latest recorded release hash).
3. Avoid false positives during normal development:
   - Treat unseen new hashes as **work in progress** (never flag them as rollbacks).
   - Return `SKIP` cleanly on a fresh machine that has no local shadow copy yet.
4. Cover all 5 cases with unit tests (`tests/test_release_manifest.py`): fresh machine skip, clean match, active new edit (pass), full snapshot rollback (fail), and single-file revert to older hash (fail).

### 2. Enforce Bidirectional Code-Map and Onboarding Lookup Gates

One-way checks ("symbols in `CODE_MAP.md` exist in code") still allow entire new modules to go undocumented.

1. Keep the forward symbol check (`S5.5`) scanning all loaded frontend modules **plus** backend and desktop launcher files so no documented symbol goes stale.
2. Add a reverse coverage check (`S5.12`) in the static QA runner that:
   - Parses all loaded source modules and fails if any module prefix is absent from `docs/CODE_MAP.md` section 4.
   - Verifies every agent onboarding/workflow file (`CLAUDE.md`, `AGENTS.md`, `GEMINI.md`, `docs/WORKING_METHOD.md`) explicitly references both `CODE_MAP.md` and `CODE_INDEX.md`.
3. Define the canonical "check `CODE_MAP.md` then `grep CODE_INDEX.md` before opening full files or proposing features" rule in **one place** (`CODE_MAP.md` section 1) and cross-reference it from `WORKING_METHOD.md` rather than duplicating full prose in multiple sections.

### 3. Deduplicate Working-Method and Principle Docs

- Anchor owner principles once in section 1 of `WORKING_METHOD.md`, keep agent execution principles distinct in section 2, and audit for overlapping rules (such as repeating "never fabricate data" or "single renderer" across three sections) whenever new lessons are added.

## Verification

- Run the release manifest unit test suite (`python3 -m unittest tests/test_release_manifest.py`) and confirm all 5 rollback/pass/skip cases pass.
- Temporarily remove a loaded module reference from `docs/CODE_MAP.md` section 4 and verify the reverse coverage QA gate fails.

## Gotchas

- Storing the rollback history inside the same cloud-synced folder defeats the purpose because a sync revert rolls back the history file too; always store the shadow history outside the synced directory.
- Remember to include desktop launcher scripts (not just web modules and backend servers) in the `CODE_MAP.md` symbol-verification corpus so launcher symbols do not trigger false failures.
- Whenever a QA script itself is edited, immediately rebuild `CODE_INDEX.md` before running the full QA gate so the index freshness check stays green.

## Tracker text drift, bytecode caches and size budgets (verified 4 Dec 2026)

- **Drift hides in the words, not the numbers.** Write-back scripts that only replace counts and version tags leave dates and "last request N" text stale. Gate it: parse the roadmap baseline date, QA line and request number plus the QA banner date and request, and fail when any is older than the newest progress entry or disagrees with the others.
- **Append history, never insert above the newest entry.** Inserting each new entry before the previous newest one silently builds a descending block. Gate it: entry numbers must strictly ascend.
- **No `__pycache__` in a cloud-synced folder.** Set `sys.dont_write_bytecode = True` at the top of every entry script and `PYTHONDONTWRITEBYTECODE=1` in every launcher, compile-check with in-memory `compile()` instead of `py_compile`, and fail QA when a cache folder exists.
- **Size budget.** Fail QA when a source file exceeds a budget (e.g. 300 KB); give files already above it a cap slightly over their current size and lower the cap each time one is split.
- **Zero-behaviour split of a huge Python module.** Keep the entry file as a loader that runs `exec(compile(open(p).read(), p, "exec"), globals())` for each part in a fixed order. Names, `__file__`, `module.attr` monkeypatches in tests and `importlib` loading stay identical. Verify the split by rebuilding the original from loader + parts and comparing non-blank lines. Update every tool that reads the source as text (QA grep checks, code index, language scans, tests that copy the module to a temp folder).

## Splitting a huge closure (e.g. one DOMContentLoaded handler) without rewriting it
Verified in SimIDE P143 (src/05, 325 KB in one handler → 3 files, full QA green).
1. Cut only at existing section comments inside the closure. List the closure's top-level names (`function`, `const/let/var` at the closure's indent) per section and count which names each section uses from the others — usually only a handful.
2. Check every cross-section call happens inside an event handler or later function call, never in the section's own load-time statements.
3. Move each later section into `window.<init>Part = function () { ... }` in a new classic script loaded right after the original; the original handler calls the init functions at the exact spot the code used to be, so order is unchanged.
4. Pass the shared names through one object (`window.<module>Shared`): the earlier part `Object.assign`s what it owns, a later part destructures what it needs at the top and assigns its own names at the end (or at the top for hoisted functions). For names an earlier part needs from a later one, add a one-line forwarding function (`function f(...a) { return shared.f(...a); }`).
5. `node --check` each file, then run the full runtime QA; source-text QA checks should read the original file joined with its parts.
6. Search the moved parts for plain reassignment of a shared name (`name = ...`, not `window.name = ...`). A destructured `const` throws "Assignment to constant variable" at load (caught by SimIDE runtime QA R1.1). If the reassignment is meant to change the function for every part, give the owning part a setter on the shared object, make the other parts call the name through a forwarding function, and call the setter right after the reassignment.

## Turning a long if-chain renderer into a table without changing behaviour
Verified in SimIDE P144 (28 branches of one 121 KB function → `SIMIDE_PART_RENDERERS`, full QA green).
- Only do it when every top-level statement of the function is `if (pred) { ... }` (plus a preamble and a final fallback). Each branch becomes `{ order, key, family, match(args) => (pred), render(args) { { body } } }`; pass the preamble locals as arguments. Wrap the body in an extra `{ }` — a branch may redeclare a name that is now a parameter.
- Dispatcher: iterate entries sorted by `order` (= original branch order); if `match` is true and `render` returns something other than `undefined`, return it; otherwise continue (this is the old fall-through). Keep the predicates first; move them to data as a second step (below).
- Second step, predicates → data (SimIDE P146): one rule table keyed by renderer key with `ids`, `idPrefix`, `idUnlessTypeIncludes`, `types`, `typeIncludes`, `notIds`, `when(part)`; a part matches when an id field OR a type field matches and every guard holds. Index exact types and exact ids (direct lookup), scan only prefix/"contains" rules. Return ALL matching keys, not one: two entries can match the same part and the old render fall-through must stay. Prove it by running old `match()` (from `git show HEAD:`) and the new rules over every type string found in the sources and example projects × legacy ids × attribute variants — the candidate sets must be identical — and mutation-test the harness (drop one alias → it must report differences).
- Family files can push entries in any load order; sort lazily and re-sort when the table length changes.

## Making exec()-loaded Python parts real modules
Verified in SimIDE P144 (8 parts + core + runner, 116 tests + full QA green).
1. AST-scan every part: top-level names it defines, names it uses from other parts, `global` statements naming another part's variable, and names used at import time (module level, decorators, defaults). Import-time uses must only point to earlier parts.
2. Rewrite every use of another part's name to `bNN.name` (Load and Store; drop those names from `global` lines), give each part its own stdlib imports, import earlier parts at the top and later parts at the bottom of the file (keeps import order; names are only used inside functions). Replace `__file__` used as "the bridge file" with a constant in the core part.
3. Entry file: set `sys.dont_write_bytecode` first, put its folder on `sys.path`, import parts in order, offer `owner_module(name)` and a read-only module `__getattr__`. Tests patch the owner: `mock.patch.object(b.owner_module("x"), "x", ...)` — patching the entry module would no longer reach the code.
4. Check for undefined names with a simple AST pass (no pyflakes needed); compare with the old combined source so pre-existing bugs are reported, not mistaken for new ones.

## Splitting giant closures without changing behaviour
Verified in SimIDE P147 (popover 1,792→244 lines, router 1,309→615, PDF writer 848→338; all outputs identical).
1. Measure with the AST (function length, top-level statements, locals). A long `if / else if` chain or a long nested
   helper is the unit to move.
2. Move a piece only when scope analysis shows it never REBINDS a local of the enclosing function and has no
   `return`/`this`/`arguments`/labelled `break` (AST, not text: the word "this" appears in comments). Pass the locals it
   reads as one context object; wrap the body in an extra `{ }` (it may redeclare a passed name).
3. Function declarations keep a thin wrapper at the old place (hoisting stays; context built per call). When the
   original parameters have defaults that read context names, evaluate them after unpacking the context
   (`return ((params) => { body }).apply(undefined, args)`).
4. Big `return { … }` data literals → a data module of functions returning a fresh object each call; pass the locals
   they read. Load the data module before any file that calls it during its own load.
5. The linter's no-undef is the safety net: anything that was only reachable through the closure shows up at once.
6. Prove equality: run the OLD commit and the NEW tree side by side (git worktree + two local servers on other
   ports) and compare hashes of real outputs (exported PDF without dates, JSON of generated data, popover HTML for
   every part type incl. synthetic ones, router polylines). Compare with fresh inputs per call — a first call may
   initialise state and make a second call differ.
7. Add a `max-lines-per-function` ratchet so new giants cannot appear. Leave hot paths (per-frame tick) alone unless a
   timing test covers them — a per-call context object allocates.

## Duplicate-copy gate for a cloud-synced mirror (verified, SimIDE P170)
- Google Drive and Finder leave copies named `name (2).ext`, `name 2.ext`, `name.json 2.bak2` and `name 01.08.31.ext`. Scan the mirror for these patterns after every sync (skip archive/vendor folders, report a duplicated folder once) and fail the sync step if any exist.
- Cleanup procedure: compare each copy with its base by hash and date, keep the newest, archive any content found nowhere else (search the whole tree by sha256 first), move the rest to the Trash.
- Stronger form (verified, SimIDE P172): make the mirror equal `git ls-files` exactly — compare the file sets and bytes after every sync and fail on EXTRA / MISSING / DIFFERENT, with an explicit allow-list of local-only data that must match `.gitignore`. Watch for blanket ignores hiding needed files (`*.pem` hid a vendored `certifi/cacert.pem`).

## Data-schema gate: no silent shape change (verified 9 Dec 2026)
- Keep one fixture file per old schema version (`fixtures/<doc>/v<N>_<name>.json`) and a test that opens each one,
  upgrades it to the current version, checks that records and unknown keys survive, and that the migration is idempotent.
- Lock the "shape" the app knows (e.g. the list of known root keys) together with the schema number in a small JSON
  lock file; the gate fails when the shape changes while the number stays the same, and when the number moves without
  `--update`. Cheap, catches the common "added a root key, forgot the migration" mistake.
- When two runtimes guard the same file (JS migration owner + server guard), the gate compares their schema constants.
- Back up the original once before the first upgrading save as `<file>.schema-v<old>.bak` and never overwrite it —
  rotating `.bak` copies lose the pre-migration file after a few saves.
- Prove the test bites: remove the backup call (mutation) and see the test fail before restoring it.
