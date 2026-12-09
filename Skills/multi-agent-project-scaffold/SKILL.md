---
name: multi-agent-project-scaffold
description: Scaffold a multi-agent AI-ready software project structure and 3-Tier Markdown documentation system (CLAUDE.md, AGENTS.md, GEMINI.md, WORKING_METHOD.md, WORK_CHECKPOINT.md, ROADMAP_RESUME.md, CODE_MAP.md, auto-generated CODE_INDEX.md, ARCHITECTURE.md, QA_AUDIT_REPORT.md, and CONTEXT_LOG.md) with Resume Protocol, Roadmap Protocol, drift checks, and automated doc-sync QA gates. Use whenever starting a new software project, setting up multi-agent AI collaboration (Claude, Gemini, Codex, Cursor), organizing project Markdown docs to save tokens, or enforcing consistent handoffs and zero-regression workflows across sessions.
---
# Multi-Agent Project Documentation & Workflow Scaffold

Bootstrap any new software project with a token-efficient **3-Tier Markdown architecture**, cross-agent entry points (`CLAUDE.md`, `AGENTS.md`, `GEMINI.md`), Resume and Roadmap protocols, and automated doc-sync QA checks so multiple AI agents and humans can collaborate across dozens of sessions without context loss or regressions.

## When to Use

- Creating a brand-new software project (desktop, web, CLI, backend, or hardware/CAD tool) that will be developed iteratively with one or more AI agents.
- Structuring repository `.md` documentation so onboarding stays small even as the codebase grows past 50,000+ lines.
- Preventing multi-agent drift, silent overwrites, forgotten roadmap items, and stale documentation banners.
- Establishing a repeatable per-request engineering workflow with proof-based verification and safe archive-before-write habits.

## Core Architecture: 3-Tier Token-Budgeted Documentation

Organize project Markdown files into three strict reading tiers so agents never waste context reading huge logs or symbol dumps up front:

```text
<project-root>/
├── README.md                              # Human quickstart + link to AGENTS.md & ROADMAP_RESUME.md
├── CLAUDE.md                              # Auto-loaded by Claude Code (3-Tier index + Resume + Roadmap protocols)
├── AGENTS.md                              # Universal entry point (Codex, Cursor, Windsurf, Gemini)
├── GEMINI.md                              # Lightweight Gemini pointer to Tier 1 files
├── <PROJECT>_WORK_CHECKPOINT.md           # Tier 1: active task (IN PROGRESS/BLOCKED) + verified history
├── <PROJECT>_ROADMAP_RESUME.md            # Tier 1: single source of truth for planned/partial/pending/rejected ideas
├── <PROJECT>_TASK_PROGRESS.md             # Tier 3: batch summary + top QA status banner
├── <PROJECT>_CONVERSATION_AND_CONTEXT_LOG.md  # Tier 3: chronological history + module ownership + write-back rules
├── .claude/skills/<project>-guardrails/
│   └── SKILL.md                           # Tier 1: hard technical rules, QA gate, anti-regression list
├── docs/
│   ├── WORKING_METHOD.md                  # Tier 1: engineering principles, 10-step workflow, anti-patterns, lessons
│   ├── CODE_MAP.md                        # Tier 2: symbol-based navigation (NO line numbers) + core data shapes
│   ├── ARCHITECTURE.md                    # Tier 3: system diagram + module responsibility table
│   ├── QA_AUDIT_REPORT.md                 # Tier 2: latest QA banner + audit history
│   ├── CODE_INDEX.md                      # Tier 3 (generated): exact file:line symbol index (--check gate)
│   └── <DOMAIN>_RULES.md                  # Tier 2: domain-specific technical rules (e.g., standards, UI, security)
├── tools/
│   └── build_code_index.js                # Generates docs/CODE_INDEX.md with --check drift verification
└── qa/
    └── run_full_qa.js                     # Static + doc-sync + unit + runtime QA gate
```

## Steps

### 1. Create Universal Agent Entry Points (Tier 1)

1. Write `CLAUDE.md` and `AGENTS.md` with the exact same **3-Tier Onboarding Index**:
   - **Tier 1 (Always read on session start):** Entry point, `docs/WORKING_METHOD.md`, `.claude/skills/<project>-guardrails/SKILL.md`, `<PROJECT>_WORK_CHECKPOINT.md`, and `<PROJECT>_ROADMAP_RESUME.md`.
   - **Tier 2 (Read on demand by topic):** `docs/CODE_MAP.md`, `docs/QA_AUDIT_REPORT.md`, and domain rulebooks.
   - **Tier 3 (Lookup via `grep` only, never read whole up front):** `docs/CODE_INDEX.md`, `<PROJECT>_CONVERSATION_AND_CONTEXT_LOG.md`, `docs/ARCHITECTURE.md`, and `<PROJECT>_TASK_PROGRESS.md`.
2. **One source of agent rules (proven):** put every rule once in `AGENTS.md` (read natively by Codex, Cursor and others). `CLAUDE.md` is a 3-line pointer ending with a line `@AGENTS.md` — Claude Code's import syntax, so the rules still load automatically; `GEMINI.md` is a one-paragraph pointer. Never copy a protocol into the pointers or into the guardrails skill (the skill holds engineering rules only).
3. Keep resolved-complaint / anti-regression history out of Tier 1: move it to `docs/ANTI_REGRESSION_HISTORY.md` (grep-only, entries stay binding) so the guardrails skill holds only current rules.
4. Add a QA gate that fails when a pointer grows rules, `CLAUDE.md` loses `@AGENTS.md`, the skill regains a protocol copy or history list, or a size claim in the Tier-1 list (`**\`file\`** (~N KB`) is off by more than ~30 % — size claims go stale silently otherwise.

### 2. Embed the Resume Protocol and Roadmap Protocol

1. **Resume Protocol (in `AGENTS.md` §2 only):** Whenever resuming after an interruption, compaction, or usage limit:
   - Read `<PROJECT>_WORK_CHECKPOINT.md` first.
   - Re-verify the real state of the last task on disk (git diff/grep, syntax checks, bundle/index `--check`, tests, cloud/remote hash) - never treat prior summaries or "done" messages as proof.
   - Finish or fix any incomplete step before marking it `DONE` and starting the next task.
2. **Roadmap Protocol (in `<PROJECT>_ROADMAP_RESUME.md` header):**
   - Maintain a single table of `PLANNED`, `PARTIAL`, `PENDING APPROVAL`, `DONE`, and a separate **Rejected / Do-Not-Repropose** section.
   - Never execute `PENDING APPROVAL` items without explicit user approval.
   - At the end of every request (including ad-hoc requests), scan the §2 roadmap table for partial or complete overlap (`PARTIAL` with remaining scope or `DONE`), sync the §1 baseline version tag, and prepend the latest revision at the top of §5.

### 3. Add `docs/WORKING_METHOD.md` (Engineering Discipline)

Include these core operating principles in every new project:

1. **Standards and specs first:** Check relevant standards or architecture specs before coding; call out conflicts explicitly.
2. **Evidence over claims:** Report "done" only after files, tests, hashes, and visual/runtime checks pass; state plainly what was not tested.
3. **Protect user data:** Work on copies, record SHA-256 hashes before writing, archive previous versions before replacing, and never fabricate user-owned metadata.
4. **Universal logic:** Key behavior off canonical types/attributes, never hardcoded example project IDs.
5. **Root-cause fixes:** Fix bugs in modular source code, add a regression test, and record the lesson in the anti-regression table.
6. **Scope-matched QA:** Data-only edits run targeted + static checks; any code change runs the full QA gate (`exit 0`).
7. **Standard 10-step loop:** Orient (checkpoint) -> Check drift -> Analyze -> Design minimal shared geometry/helpers -> Implement modularly -> Verify visually/interactively -> Run tests -> Write-back docs -> Sync/archive -> Report concisely.

### 4. Separate Symbol Navigation (`CODE_MAP.md`) from Line Numbers (`CODE_INDEX.md`)

1. Write `docs/CODE_MAP.md` manually with **symbol names and data contracts only** (never line numbers, which go stale every commit), plus copy-paste `grep` recipes for finding callers, exports, endpoints, and error codes.
2. Generate `docs/CODE_INDEX.md` automatically via `tools/build_code_index.js` with a `--check` flag so agents locate exact `file:line` coordinates with `grep -n <symbol> docs/CODE_INDEX.md` and read only the target function.

### 5. Enforce Doc-Sync Automatically in QA (`S5.*` Static Gates)

Add lightweight static checks to the project's QA runner so documentation cannot drift silently:

- `S5.1` / `S5.2`: Every loaded source module appears in `docs/ARCHITECTURE.md` (both overview diagram and module table).
- `S5.3` / `S5.7`: Top QA result banner and version/cache-buster tag in `docs/QA_AUDIT_REPORT.md` match `<PROJECT>_TASK_PROGRESS.md` and the live app entry file.
- `S5.4`: `node tools/build_code_index.js --check` exits `0`.
- `S5.5`: Symbols referenced in `docs/CODE_MAP.md` actually exist in source code.
- `S5.6` / `S5.9`: Resume Protocol and Roadmap Resume references exist in `CLAUDE.md`, `AGENTS.md`, `GEMINI.md`, `README.md`, and the project guardrails skill.

### 6. Keep a Shared Skills Folder for All Agents

1. Create `Skills/<skill-name>/SKILL.md` inside the project (not only in one agent's personal skill folder), so every agent (Claude, Codex, Gemini, Cursor) reads the same proven know-how.
2. Put the rules and an auto-generated index in `Skills/README.md`: after every successful feature (QA green) or a new way to fix an issue, create or update a skill in the same session; update an existing skill before adding a new one; keep skills generic (no user data, names, emails, absolute paths, tokens).
3. Add a small build script that validates each skill (folder = frontmatter `name`, description length, forbidden patterns), regenerates the index between markers, builds a deterministic zip (sorted entries, fixed timestamps) and can install the skills into a personal skill folder.
4. Gate it in static QA (skill valid, index and zip current, rule present in every agent entry point) and mention the rule in `CLAUDE.md`, `AGENTS.md`, `GEMINI.md` and the write-back checklist.
5. Keep project-only guardrails (hard rules, anti-regression list) in the project's agent-specific skill location, separate from the portable shared skills, so a condensed copy never shadows the authoritative one.

## Verification

After scaffolding a new project with this blueprint:

1. Confirm total Tier 1 file size stays compact (target `<= 40 KB`) while covering all rules, active checkpoint, and roadmap.
2. Run `node tools/build_code_index.js --check` and confirm exit `0`.
3. Run the static doc-sync QA checks (`S5.1..S5.9`) and verify `0 FAIL`.
4. Open a fresh agent session, point it only to `AGENTS.md` / `CLAUDE.md`, and confirm it identifies the active task, architecture, and next planned item in one turn without reading Tier 3 files in full.

## Gotchas
- A script that rewrites an index inside a file must read the file **before** opening it for writing; opening with `"w"` first truncates it and the index generator then reads an empty file.

- **Putting line numbers in hand-written docs:** Line numbers rot immediately; keep `CODE_MAP.md` symbol-only and delegate line numbers exclusively to auto-generated `CODE_INDEX.md`.
- **Burying ideas in conversation logs:** Ideas mentioned only in chat or chronological logs get lost; every deferred idea must be added to a table row in `<PROJECT>_ROADMAP_RESUME.md`.
- **Forgetting partial roadmap updates:** Ad-hoc requests often complete half of a multi-part roadmap ID; require a quick §2 scan at the end of every request to mark `PARTIAL` cleanly.
- **Conflicting anti-regression rules:** When a newer standard or design decision supersedes an older rule, explicitly mark the older rule as superseded in the guardrails skill and context log so agents do not fight each other.

## Foundation lessons (verified in SimIDE P157–P160)
- Keep the git repo OUTSIDE cloud-synced folders (Drive/Dropbox corrupt `.git`); the cloud folder becomes a release mirror
  filled by a sync script that archives the old file and checks sha256.
- Before the first push, scan the tree and the history for secrets; if history holds real tokens, start a fresh history
  (one import commit) and gitignore the real config, keeping a `*.example.json`.
- Record binding decisions as ADRs (`docs/adr/NNNN-*.md`: Status · Context · Decision · Consequences · Rejected
  alternatives) plus one "Definition of Done" checklist per foundation phase, linked from the agent entry files.

## Mirror folders when some agents run in the cloud (verified, SimIDE P165)
- A cloud agent can push and merge but cannot reach a folder that only exists on the user's machine (e.g. a Google Drive mirror). A doc rule alone does not make it sync; the failure is that it is skipped silently.
- Add a `## <Mirror> sync PENDING` section to the work checkpoint with machine-readable lines (`- `<base>..<head>` <date> <task>`); agents without access append a line, the resume protocol makes the next local session sync and clear it, and a QA check validates the section format.

## Main-branch guard without paid branch protection (verified, SimIDE P168)
- GitHub branch protection/rulesets need a paid plan for private repos (API: 403 "Upgrade to GitHub Pro"). Replace it with a versioned `pre-push` hook (via `core.hooksPath`) that rejects `refs/heads/main`, plus a merge script that reads `gh pr checks --json name,state` and refuses unless every required check is `SUCCESS` (and base = main, no conflicts). Agents merge only through the script.
