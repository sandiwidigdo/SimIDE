# AGENTS.md — SimIDE: the single source of agent rules (Claude, Codex, Cursor, Gemini, Windsurf)

> **One source (FND-15, P186):** every agent rule lives here, once. `CLAUDE.md` imports this file (`@AGENTS.md`, so Claude Code loads it automatically) and `GEMINI.md` only points here — never copy rules into them. Engineering rules: `.claude/skills/simide-engineering-guardrails/SKILL.md`; resolved-complaint history: `docs/ANTI_REGRESSION_HISTORY.md` (grep only).

> **Git repo (P158, FND-1):** working source = `~/Developer/SimIDE` (git, **public** remote `github.com/sandiwidigdo/SimIDE` — owner decision P183; `LICENSE` stays proprietary). Edit and commit there; the Google Drive folder is only a **release mirror that must equal `main` exactly** (P172: `tools/drive_mirror_check.py`, run by `sync_drive.py`; local-only data listed in its `LOCAL_DATA`) (in sync with the `_prev_` archive). Never commit the real `projects/server_workspace/dashboard_config.json` (bot token) — see `.gitignore`. Binding architecture decisions: **`docs/adr/`** (ADR-0001..0004: git/GitHub, esbuild, strict, data migration) and the foundation checklist **`docs/FOUNDATION_CHECKLIST.md`** — read them before changing the structure, build, types, or data formats.

## 1. Master Index of Instruction Files & Documents (3-Tier Onboarding)

### Tier 1 — Required reading During Onboarding (±160 KB total)
1. **`AGENTS.md`** (~15 KB; this file; `CLAUDE.md` / `GEMINI.md` only point here) — 3-Tier index, Resume Protocol, Roadmap Resume Protocol.
2. **`.claude/skills/simide-engineering-guardrails/SKILL.md`** (~18 KB) — all hard engineering rules, the QA gate, the anti-duplicate Drive protocol, mandatory write-back (the P1–P185 history is in `docs/ANTI_REGRESSION_HISTORY.md`, Tier 3).
3. **`SIMIDE_WORK_CHECKPOINT.md`** (~3 KB; History keeps 5 entries, older ones in `docs/CHECKPOINT_HISTORY.md`) — status of active tasks (`IN PROGRESS` / `BLOCKED`) and evidence of the last step.
4. **`SIMIDE_ROADMAP_RESUME.md`** — **the single official source** for all plans, concepts, and ideas not yet implemented (including `PENDING APPROVAL` status & the list of rejected ideas). Onboarding reads §1–§5 (~105 KB); **§6 = one specification card per open item (~62 KB), read on demand** with `grep -n "#### <ID> —" SIMIDE_ROADMAP_RESUME.md` before working on that item.
5. **`docs/WORKING_METHOD.md`** (~19 KB) — **the 4 core SimIDE principles from the user** (real industry standards, CAD muscle memory, one entry point & non-destructive automation, density + offline + QA discipline) and how agents work (8 working principles including *open-source prior art first*, the standard workflow, methods per type of work, lessons from issues, anti-patterns, report checklist).

> **Markdown file layout (P99):** the root contains only onboarding files (`AGENTS.md` + the pointers `CLAUDE.md`, `GEMINI.md`, `SIMIDE_WORK_CHECKPOINT.md`, `SIMIDE_ROADMAP_RESUME.md`) + `README.md` for humans. All other markdown lives in **`docs/`**. New markdown files must be created in `docs/`.

### Folder map (P100)
| Path | Contents | Notes |
| :--- | :--- | :--- |
| `simide_studio_modular.html` + `src/` | **UI source** (HTML shell + JS/CSS modules `00`…`06`; pure core as ES modules in `src/modules/*.mjs`) | Edit here (pure functions: edit `.mjs`; esbuild bundles them via `src/00b_esm_core.js`, FND-A2). Module map → `docs/CODE_MAP.md` |
| `simide_studio.html` | Single-file bundle, **build output** (`python3 build_simide_bundle.py`) | Do not edit, do not read (ignored via `.ignore`) |
| `simide_bridge.py` + `bridge_parts/` | Local `/sim/*` server (token, project files, dashboard). `simide_bridge.py` = entry point; the code lives in Python modules `bridge_parts/b00…b70` (one namespace, P140) | New feature = new part; max 300 KB per file (QA S5.17) |
| `simide_desktop.py` | Desktop app (WKWebView macOS / WebView2 Windows), builds `SimIDE.app` | |
| `start_simide.command` / `.bat`, `SimIDE.app`, `Start SimIDE.app` | Ways to run SimIDE (all used by the user) | |
| `run_full_simide_qa.js` + `qa/` | QA gate; `qa/` = runtime suites in the browser (R…) | `tests/` = Python bridge tests, `tests_js/` = Node unit tests |
| `tools/` | `build_code_index.js` (→ `docs/CODE_INDEX.md`), `docs_only.js` (guard D1 for `run_full_simide_qa.js --docs-only`, P184), `build_roadmap_html.py` (→ `SIMIDE_ROADMAP_RESUME.html`), `build_skills_bundle.py` (shared skills → index + zip, automatically also installs changed skills into Claude's personal skills, also on `--check`/QA S5.14; `--no-install` to skip; plus the claude.ai upload queue `--upload-status`/`--mark-uploaded`, P153), `lint.js` + `typecheck.js` (QA S5.21/S5.22, ratchet baseline; tools via `setup_devtools.py`, installed outside Drive), `release_manifest.py` (rollback guard, → `release_manifest.json`; `--write` before sync, QA S5.13), `module_order.js` (load order from the ES module import chain, FND-A2), `window_coupling.js` + `window_api.json` (explicit window API, QA S5.33), `qa_text_pins.js` (QA text pin ratchet, S5.24), `coverage.js` (line+branch test coverage ratchet, S5.25; built-in Node V8 + coverage.py in devtools, P154), `refactor/` (proven refactor tools: `split.js`, `to_esm.js`, comparator) | |
| `types/` | Core data types (`simide_types.d.ts`) + generated globals for `tsc --checkJs` (P147) | Not loaded by the app |
| `docs/` | All non-onboarding documentation (IEC/UI rules, architecture, log, progress, QA) | |
| `assets/` | Icons, examples (`examples/`), title block templates, offline JS vendor libraries (`vendor/`) | |
| `vendor_packages/` | Offline Python packages for the dashboard | Ignored by search |
| `custom_parts_library.json` | User-made part/macro library | The built-in board/part catalog is in `src/02` (`WOKWI_BOARDS`, `WOKWI_NATIVE_PIN_INFO`, `PART_CATALOG_SPECS`) |
| `Skills/` + `SimIDE_Skills_Bundle.zip` | **Shared skills for all agents** (P117): proven ways to build features / fix issues; index & rules in `Skills/README.md`; zip = build output | Must be created/updated after a successful feature or new fix (`tools/build_skills_bundle.py`) |
| `projects/` | **User data** (system, diagram.json, firmware, workspace_tree.json) | Do not change without a copy + hash + archive |
| `logs_sim_archive/` | Archive of old versions `_prev_<tag>_*` (Drive protocol) | History, not a source of truth; ignored by search |

### Tier 2 — Read According to the Task Topic (*On-Demand*)
| File | Purpose | When to Read |
| :--- | :--- | :--- |
| `docs/CODE_MAP.md` | Map of task → module → symbol name, data shapes, call flows, Check run codes | **REQUIRED** before searching/editing code **or proposing a new feature** (then `grep` `docs/CODE_INDEX.md` before opening full source files) |
| `docs/COMPONENTS_AND_WIRING.md` | Hardware component specs, physical pins, and wiring/offline SVG rules | When adding/changing components, pins, or the Wiring renderer |
| `docs/CAD_LAYOUT_AND_SUBASSEMBLY.md` | Specs for EPLAN pages, frames, title blocks, viewports, print/PDF, sub-assemblies | When touching `src/03g`–`03j` or `src/06` |
| `docs/UI_UX_RULES.md` | **Complete UI/UX rules** following EPLAN/ELCAD (principles, 4 px grid, colour tokens, type scale, controls, dialogs, CAD interaction, messages, accessibility, offline CSS) | Before creating/changing any UI |
| `docs/UI_STYLE_RULES.md` | **UI style rules** (menubar 22 px / gap 6 px, EPLAN-style dialogs & popovers, Settings dialog, one control per action) | Before changing the menubar, dialogs, popovers, panels |
| `docs/IEC_SCHEMATIC_RULES.md` | **Applied IEC schematic engineering rules** (pages, ToC & numbering, ISO 7200 title block, IEC 81346 tags, conductors, interruption point labels, contact mirrors, tidy-up procedure) | Before changing schematic drawings, Auto-Arrange, title blocks, or tidying up user projects |
| `docs/ESP32_EMULATION.md` | `.ino` firmware parser/simulator, signal trace, UART/RS485 bus, scenarios | When touching `src/04`, `04b`, `04c`, or scenarios |
| `docs/QA_AUDIT_REPORT.md` | Latest QA result banner & details of the `S`/`U`/`R` suites | When changing QA, fixing regressions, or updating the QA banner |
| `docs/LICENSING.md` | Open-core licensing (MIT: `assets/hostsim/`, `src/modules/`; rest proprietary, paid) and rules for third-party code | Before moving code into/out of an MIT path or adding a dependency |

### Tier 3 — Search via `grep` / Read Specific Sections Only (*DO NOT Read in Full Up Front*)
| File | Size | Efficient Usage |
| :--- | :---: | :--- |
| `docs/CODE_INDEX.md` | ~192 KB | **Lookup only**: find `file:line` with `grep -n <symbol> docs/CODE_INDEX.md`. |
| `docs/SIMIDE_CONVERSATION_AND_CONTEXT_LOG.md` | ~314 KB | Historical source of truth (Request 1–98). During onboarding just read Chapter 1, Chapter 3, or the last 2–3 requests; for the rest use `grep` when you need the chronology of old complaints. |
| `docs/ARCHITECTURE.md` | ~142 KB | Read only the Chapter 1 diagram or the `§` sub-chapter relevant to the target module. |
| `docs/SIMIDE_TASK_PROGRESS.md` | ~45 KB | Summary of Batch 1–99; just check the status header & the last 2–3 batches. |
| `docs/ANTI_REGRESSION_HISTORY.md` | ~35 KB | Resolved complaints P1–P185, each still binding. `grep -n` the area or P-number before changing it. |
| `docs/CHECKPOINT_HISTORY.md` | ~31 KB | Older checkpoint History entries (P185). `grep` only. |

**Search hygiene (P185):** `rg` skips what `.ignore` lists (= `.cursorignore` = `.geminiignore`: the bundle, archives, SVG/icon data files, project JSON, `*.bak*`, the roadmap HTML). Use `rg -n --max-columns 300 <pattern> <path>` and narrow the path; for a broad term list the files first (`rg -l`, `rg -c`). Open an ignored data file only when the task changes it. QA S5.35 keeps every searchable line ≤ 10,000 chars — put long data in its own ignored file.

## 2. RESUME PROTOCOL — mandatory
Applies whenever work stops midway and is then resumed: usage limit, interrupted session,
summarised context, app closed, or commands such as "lanjutkan" / "continue" / "it has reset now, please continue".

**What to read (P185, user decision):** a **new session** reads all of Tier 1 as listed in §1. A **resume** of the same work (usage limit, interrupted or summarised session, "lanjutkan" / "continue") reads only: the top of `SIMIDE_WORK_CHECKPOINT.md` (In progress, Drive sync PENDING, the 5 History entries), `SIMIDE_ROADMAP_RESUME.md` §1 + §1A, and then `grep` for the item being worked on (its §2 row and its §6 card: `grep -n "#### <ID> —" SIMIDE_ROADMAP_RESUME.md`). Open other files only when the re-check below needs them.

**Do not jump straight to the next task.** The order is:
1. **Read the top of `SIMIDE_WORK_CHECKPOINT.md`.** Determine the last task with status `IN PROGRESS` and the last task marked `DONE`.
2. **Re-check the real state of that last task — do not trust the notes alone.**
   - Are the changes really in the files? (`git status` / `git diff` in the working copy, or `grep` on the target file.)
   - Are the changed files still valid? (`node --check`, `python3 -m py_compile`, `python3 build_simide_bundle.py --check`, `node tools/build_code_index.js --check`.)
   - Re-run the tests specific to that task (Node / bridge / related runtime suite tests).
   - If the task includes a Drive sync: verify that the `logs_sim_archive/_prev_*` archive and the target file really exist and have identical content (sha256).
   - If the task includes write-back: verify that the log / docs / skill entries have really been written.
   - **Drive sync PENDING:** if the `## Drive sync PENDING` section of the checkpoint lists anything and this session can reach the local Drive folder, sync it first and clear the line. **Drive sync PENDING (P165):** a session that cannot reach the local Google Drive folder (cloud session, another machine) never skips the mirror silently: after merging to `main` it adds a line to the `## Drive sync PENDING` section of `SIMIDE_WORK_CHECKPOINT.md` — `` - `<base commit>..<merged commit>` <date> <task id> `` — and says so in its report. The next session running on the Mac finishes it first (resume step 2): `git pull`, `python3 -B tools/sync_drive.py . "<Drive folder>" <tag> <base commit> --apply`, then deletes the line (back to `(none)`).
3. **If the last task is unfinished or broken: finish or fix it first**, then verify. Only then mark it `DONE`.
4. **Only then continue to the next task**, and update the checkpoint *before* starting (status `IN PROGRESS`).
5. Report to the user in one sentence what you found during the re-check (e.g. "Task 3 turned out to be only half done: X was not written, I have completed it").
6. A conversation summary or a "done" message from another agent is **not evidence**. Evidence is files, tests, and hashes.

## 3. Checkpoint Discipline & ROADMAP RESUME PROTOCOL (mandatory)
- Update `SIMIDE_WORK_CHECKPOINT.md` when **starting** each task and after **every verified step**
  (changed files, tests that passed, commit, Drive sync status, next step).
- One `IN PROGRESS` task at a time. Deferred tasks get status `BLOCKED` together with the reason.
- When a request is entirely finished (QA green, log written, Drive synced), move its summary to the "History" section in the checkpoint
  and clear the "In progress" section. History keeps only the **5 newest** entries; move the oldest to the top of `docs/CHECKPOINT_HISTORY.md` (P185, QA S5.36).
- **ROADMAP RESUME PROTOCOL (MANDATORY):** `SIMIDE_ROADMAP_RESUME.md` is the **single reference for the roadmap & unimplemented ideas** for all agents. Whenever a new idea, concept change, priority shift, plan cancellation, or completion of a roadmap item occurs, the agent **MUST update `SIMIDE_ROADMAP_RESUME.md`** and then run `python3 tools/build_roadmap_html.py` (generates `SIMIDE_ROADMAP_RESUME.html`, a read view for the user/developer; QA S5.10 fails if it is out of sync) in the same session (including the "Roadmap Update History" section) and sync it to Google Drive (`_prev_` archive first). Items with status `PENDING APPROVAL` must not be executed without explicit approval from the user.

- **SHARED SKILLS PROTOCOL (P117, mandatory):** every new feature that succeeds (QA green) or new way of fixing an issue → create or update a skill in **`Skills/<name>/SKILL.md`** in the same session, then `python3 tools/build_skills_bundle.py` (QA S5.14). Before working on a feature/issue, check the index `Skills/README.md` and follow the relevant skills. Full rules: `Skills/README.md`.

## 4. Engineering Rules
All technical rules (modular-first, `?v=`, bundle, `main_py` only via 🎯 Set Main, 100% offline, universal, bridge security,
Canvas = Paper = PDF parity, per-context undo, tick < 16 ms, code map, anti-duplicate Drive protocol, write-back) are in the skill
`simide-engineering-guardrails`. QA is mandatory: `node run_full_simide_qa.js` exit 0 before reporting done. **Documentation-only changes (P184)** — only root `*.md`, `docs/`, `Skills/`, `.claude/skills/`, `LICENSE`/`NOTICE`, and the generated roadmap HTML / skills zip / `release_manifest.json` — use `node run_full_simide_qa.js --docs-only` instead (static + unit checks; guard D1 fails on any other changed file; the runtime suites run in CI `runtime-qa`, which `tools/pr_merge.py` requires before the merge). No banner rewrite and no bundle rebuild are needed for such a change.
