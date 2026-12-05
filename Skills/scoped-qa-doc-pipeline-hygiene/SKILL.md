---
name: scoped-qa-doc-pipeline-hygiene
description: Implement tiered dynamic QA execution (--only filtering), deterministic Markdown-to-HTML human-readable roadmap generation with SHA-256 drift gates, and AI-optimized repository folder hygiene with synced ignore files. Use when speeding up browser QA suites for UI tweaks, generating offline HTML views of Markdown roadmaps, organizing onboarding vs archive docs to save AI tokens, or keeping .ignore/.cursorignore/.geminiignore synchronized.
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

### 3. Enforce Multi-Agent Repository Hygiene

1. **Keep the root directory strictly for onboarding:** Retain only agent entrypoints (`CLAUDE.md`, `AGENTS.md`, `GEMINI.md`), human entrypoint (`README.md`), active checkpoint, and active roadmap (`.md` + generated `.html`). Move historical logs and task progress tables into `docs/`.
2. **Consolidate overlapping planning folders:** Once items in ad-hoc request or spec folders are captured in the master roadmap, archive the raw files so agents never read conflicting plans.
3. **Maintain a Folder Map:** Add a concise table in `README.md` and agent onboarding docs distinguishing editable source directories, generated build artifacts, test suites, user project data, and archives.
4. **Synchronize AI ignore files:** Maintain identical `.ignore`, `.cursorignore`, and `.geminiignore` files excluding archives, compiled single-file bundles, vendor folders, `.app` bundles, caches, and PDF exports. Add a static QA gate that asserts all three ignore files are byte-identical.

## Verification

- Run `node run_full_simide_qa.js --only=<suite>` and confirm it runs only matching suites and prints the `SCOPED GREEN` disclaimer.
- Run the HTML generator, modify one character in the `.md` source, and verify the SHA-256 QA gate fails until regenerated.
- Verify `.ignore`, `.cursorignore`, and `.geminiignore` match byte-for-byte via the static QA check.

## Gotchas

- Never use `--only` as a final sign-off before committing or syncing to shared storage; always run the full suite once at the end.
- Do not prune historical context inside active onboarding/checkpoint/anti-regression logs without explicit owner approval, as agents rely on resolved-issue history to avoid regressions.
- Avoid external Python packages (like `python-docx` or `markdown`) in doc generators so they run reliably in any offline environment.
