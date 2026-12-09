---
name: scoped-qa-doc-pipeline-hygiene
description: Implement tiered dynamic QA execution (--only filtering), deterministic Markdown-to-HTML human-readable roadmap generation with SHA-256 drift gates, and AI-optimized repository folder hygiene with synced ignore files. Use when speeding up browser QA suites for UI tweaks, generating offline HTML views of Markdown roadmaps, organizing onboarding vs archive docs to save AI tokens, keeping .ignore/.cursorignore/.geminiignore synchronized, auditing a roadmap for false DONE statuses and giving every open item a specification card, or cutting AI-agent token use (search output blown up by long data lines, noisy QA/test output, duplicate CI runs, long resume reading).
---
# Scoped QA, Doc Pipeline, and Repo Hygiene

Speed up iterative development and multi-agent context efficiency using tiered QA execution, deterministic Markdown-to-HTML doc builds, and clean repository boundaries.

## When to Use

- Running full headless browser QA suites takes too long for small CSS/UI tweaks and needs a safe scoped filter (`--only`).
- Stakeholders or developers need a clean, searchable, printable offline HTML view of a living Markdown roadmap that stays automatically synchronized.
- A repository has accumulated stale logs, archives, compiled bundles, or redundant request folders that waste AI agent tokens during onboarding and search.

## Steps

### 1. Implement Tiered Dynamic QA with Safety Guards

1. Add a `--only=<prefix1,prefix2>` CLI flag to the QA runner that always executes fast static checks plus only the runtime browser suites whose IDs match the requested prefixes (passing the filter to the browser harness via query parameter or config).
2. Clearly label scoped runs as `SCOPED GREEN - not a final gate` so no agent mistakes a partial pass for release sign-off.
3. Enforce a clear QA tier policy:
   - **Documentation-only edits:** a `--docs-only` mode that runs the static + unit checks and a guard that FAILS unless every file changed against the merge base with `origin/main` (committed, uncommitted, untracked; `git diff --no-renames` so a rename counts both paths) is on a documentation allowlist. Leave example projects and other app-loaded assets off the allowlist. The browser suites then run only in CI, which the merge script requires — so nothing reaches `main` untested, and a docs edit takes ~35 s instead of minutes.
   - **Data-only edits:** static checks + data validators.
   - **CSS/visual-only edits:** `--only=<relevant-ui-suite>` during iteration.
   - **JS logic or HTML structure edits:** full QA suite.
   - **Before final sync or release:** always run the full QA gate once.
4. Keep QA fixtures aligned with clean project data using resilient helpers (such as finding the first device page rather than hardcoding page 1 when a Table of Contents can occupy page 1, and reading dynamic title-block page text).

### 2. Build a Deterministic Markdown-to-HTML Doc Generator

1. Write a zero-dependency Python stdlib script (e.g., `tools/build_roadmap_html.py`) that converts the authoritative `.md` roadmap into a single self-contained offline `.html` file featuring:
   - A sticky sidebar Table of Contents.
   - Client-side quick filter controls for status badges (`DONE`, `PARTIAL`, `PENDING APPROVAL`, `PLANNED`).
   - Dark theme with clean `@media print` styling.
   - A source integrity tag: `<meta name="simide-source-sha256" content="<sha256-of-md>">`.
2. Add a static QA gate that computes the SHA-256 of the source `.md` file and fails if the generated `.html` is missing or has a mismatched hash.
3. Treat the `.html` file as strictly generated output (never hand-edited) and require running the generator whenever the `.md` file changes.

### 2b. Keep Roadmap Statuses Honest and Give Every Open Item a Specification

1. **Status discipline rule in the roadmap header:** `DONE` only when every part of the row's text exists in the code with evidence (file, test or QA check); an open remainder = `PARTIAL` with the remainder named in the row; a result later reverted = `SUPERSEDED`; an item absorbed by another = `MERGED`. A decision row may be `DECIDED` and still have an open execution part.
2. **Audit every `DONE` row against the code, not the notes:** split the rows over a few read-only agents, ask each for evidence per claim (file / symbol / test / count) and for claims with no evidence, then re-check each finding yourself before changing a status. Typical false `DONE` causes: a metric that changed meaning (reads reduced, publications not), a split that a later refactor reverted, a row whose text promises more than one deliverable, a manual check that never ran.
3. **One spec card per open item** in a separate section after the history (`#### <ID> — title`), with fixed fields: Goal, Source (request / date), Scope (+ out of scope), Acceptance, Touches (real paths / symbols), Depends on, Tests, Open questions. Facts only — anything not known goes into Open questions, never invented. Delete the card when the item becomes `DONE`.
4. **Keep onboarding cheap:** state in the agent entry files that the table sections are onboarding reading and the spec section is read on demand (`grep -n "#### <ID> —"`).
5. **Generator support:** parse the spec headings first, then render table rows with `id="row-<id>"` plus a "spec ↓" link only when a card exists, and each card as `<div class="spec" id="spec-<id>">` with an "↑ table" link back; include the cards in the quick filter. Match status badges by prefix (`APPROVED (concept)`) and keep the status words in one map.
6. **Consistency checks before shipping:** every table row has the same cell count (an unescaped `|` inside backticks silently splits a row — escape it as `\|` and split rows on `(?<!\\)\|`); every non-`DONE` row has a card and every card has a row; every card ID appears in the priority tiers.

### 3. Enforce Multi-Agent Repository Hygiene

1. **Keep the root directory strictly for onboarding:** Retain only agent entrypoints (`CLAUDE.md`, `AGENTS.md`, `GEMINI.md`), human entrypoint (`README.md`), active checkpoint, and active roadmap (`.md` + generated `.html`). Move historical logs and task progress tables into `docs/`.
2. **Consolidate overlapping planning folders:** Once items in ad-hoc request or spec folders are captured in the master roadmap, archive the raw files so agents never read conflicting plans.
3. **Maintain a Folder Map:** Add a concise table in `README.md` and agent onboarding docs distinguishing editable source directories, generated build artifacts, test suites, user project data, and archives.
4. **Synchronize AI ignore files:** Maintain identical `.ignore`, `.cursorignore`, and `.geminiignore` files excluding archives, compiled single-file bundles, vendor folders, `.app` bundles, caches, and PDF exports. Add a static QA gate that asserts all three ignore files are byte-identical.

### 4. Cut Agent Token Use (measure first, then gate)

**Fail fast (verified P190):** list which checks made agents rerun the full gate, run those as seconds-fast steps before the build (type check, lint, module chain + docs naming), print the failing step's last lines so nobody reruns it to read them, and give the gate a `--fail-fast` that skips slow browser suites after a static failure.

1. **Measure:** `rg <common word> . | wc -c` (a search prints whole lines), `awk 'length>10000'` per file, the byte size of a green QA run and of `unittest` output, CI runs per change, and the KB an agent reads on resume.
2. **Long data lines:** move SVG libraries, base64 icons and similar blobs into their own data module (JS: `export const X = {…}` one entry per line, imported and re-exported by the old module so callers do not change; Python: a sibling module imported by the app). Prove old == new before deleting: Node `assert.deepStrictEqual` on old and new (`Object.keys` too for key order), Python string equality plus decoded bytes == the asset files. List the data files and big project JSON / `*.bak*` / generated HTML in the ignore files.
3. **Gate it:** a static check fails on any *searchable* line over 10,000 chars. Searchable = `git ls-files` minus what the search tool skips: `git -c core.excludesFile=.ignore check-ignore --no-index --stdin -z` matches both `.gitignore` and `.ignore` with git's own pattern rules (no glob re-implementation); skip binary files (NUL in the first 8 KB). Tell agents to use `rg -n --max-columns 300` and `rg -l` first for broad terms.
4. **Quiet output:** a `--quiet` flag prints only non-PASS lines plus the RESULT line (JSON report keeps everything). Fix `ResourceWarning: unclosed file` at the source — `open(p).read()` / `json.load(open(p))` → `pathlib.Path(p).read_text()` / `with open` — instead of filtering warnings.
5. **One finish command + one ship command:** finish = regenerate every derived file and run the right gate (docs-only vs full decided from the changed files); ship = commit if anything changed, push, open or reuse the PR, wait for checks (retry on network hiccups), merge through the guard script, pull, mirror sync. Keep machine paths (e.g. a Drive folder) out of the repo: env var or an app-data file. Unit-test the pure parts (step plan per mode, path lookup).
6. **CI without duplicates:** trigger `push` only on `main` plus `pull_request` (else each branch push runs twice); run unit tests only inside the gate and re-run them verbosely with `if: failure()`.
7. **Short resume:** new sessions read all of Tier 1; a resume reads only the checkpoint top, the roadmap's baseline + priority sections, and greps the item's row and spec card. Cap the checkpoint History (e.g. 5 entries) with a QA check and move older entries to `docs/CHECKPOINT_HISTORY.md` — only with the owner's approval (see Gotchas).

## Verification

- Run `node run_full_simide_qa.js --only=<suite>` and confirm it runs only matching suites and prints the `SCOPED GREEN` disclaimer.
- Docs-only guard: prove both directions — on a branch with a code file the mode must FAIL and name the file; in a throwaway clone (own refs: commit the runner there, `git update-ref refs/remotes/origin/main HEAD`, then edit one `.md`) it must exit 0. Unit-test the changed-file list in a temporary git repo (committed + unstaged + untracked + rename).
- Run the HTML generator, modify one character in the `.md` source, and verify the SHA-256 QA gate fails until regenerated.
- Verify `.ignore`, `.cursorignore`, and `.geminiignore` match byte-for-byte via the static QA check.
- Long-line gate: a temp git repo test with a tracked long line (reported with `file:line (N chars)`), an `.ignore`d one, a `.gitignore`d one, an untracked one and a binary file (all skipped). Re-measure `rg` output after the move.
- Roadmap with specs: a unit test builds a small Markdown sample and asserts `row-<id>` ↔ `spec-<id>` links both ways, no link for a row without a card, and status badges for every status word.

## Gotchas

- Never use `--only` as a final sign-off before committing or syncing to shared storage; always run the full suite once at the end.
- Do not prune historical context inside active onboarding/checkpoint/anti-regression logs without explicit owner approval, as agents rely on resolved-issue history to avoid regressions.
- `git check-ignore` exits 1 when nothing is ignored — treat 0 and 1 as success. `rg` with no path argument and no TTY may read stdin and hang in scripts: pass `.` and `</dev/null`.
- Avoid external Python packages (like `python-docx` or `markdown`) in doc generators so they run reliably in any offline environment.
