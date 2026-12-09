# AGENTS.md — SimIDE (Universal Entry Point for All AI Agents: Claude, Codex, Cursor, Gemini, Windsurf)

> Full instructions are in **`CLAUDE.md`** (same folder). Follow the **3-Tier** reading order below so onboarding is fast, accurate, and token-efficient.

> **Git repo (P158, FND-1):** working source = `~/Developer/SimIDE` (git, **public** remote `github.com/sandiwidigdo/SimIDE` — owner decision P183; `LICENSE` stays proprietary). Edit and commit there; the Google Drive folder is only a **release mirror that must equal `main` exactly** (P172: `tools/drive_mirror_check.py`, run by `sync_drive.py`; local-only data listed in its `LOCAL_DATA`) (synced with the `_prev_` archive). Never commit the real `projects/server_workspace/dashboard_config.json` (bot token) — see `.gitignore`. Binding architecture decisions: **`docs/adr/`** (ADR-0001..0004: git/GitHub, esbuild, strict, data migration) and the foundation checklist **`docs/FOUNDATION_CHECKLIST.md`** — read them before changing structure, build, types, or data formats.

## 1. Master Index of Instruction Files (3-Tier Onboarding)

### Tier 1 — Required reading during onboarding (±35 KB total)
1. **`AGENTS.md`** / **`CLAUDE.md`** — document index, Resume Protocol, Roadmap Resume Protocol.
2. **`.claude/skills/simide-engineering-guardrails/SKILL.md`** — hard technical rules, QA gate, Drive protocol, anti-regression list P1–P139.
3. **`SIMIDE_WORK_CHECKPOINT.md`** — active task status & evidence of the last step.
4. **`SIMIDE_ROADMAP_RESUME.md`** — **the single official source** for all plans, concepts, & unimplemented ideas (+ `PENDING APPROVAL` status). Onboarding reads §1–§5 (~97 KB); **§6 = one specification card per open item (~59 KB), read on demand** with `grep -n "#### <ID> —" SIMIDE_ROADMAP_RESUME.md` before working on that item.
5. **`docs/WORKING_METHOD.md`** — mandatory way of thinking & working methodology for all agents (the 4 core SimIDE principles from the user, working principles, workflow, lessons from issues, anti-patterns).

### Tier 2 — Read according to the task topic (*On-Demand*)
* **REQUIRED before opening a full code file or proposing a new feature:** check `docs/CODE_MAP.md` §4 → then look up `file:line` via `grep -n <symbol> docs/CODE_INDEX.md` (do not read a 6,000-line file in full or propose a feature that already exists).
* Hardware / components / wiring → `docs/COMPONENTS_AND_WIRING.md`
* EPLAN pages / frame / title block / viewport / PDF → `docs/CAD_LAYOUT_AND_SUBASSEMBLY.md`
* `.ino` firmware / emulation / trace / scenarios → `docs/ESP32_EMULATION.md`
* QA / regressions / audit banner → `docs/QA_AUDIT_REPORT.md`
* Detailed specifications of Packages A/B/C → already represented in `SIMIDE_ROADMAP_RESUME.md` (§E, §G); original archive: `logs_sim_archive/_prev_20261128h_Request__Request-Sheet Terpadu, Persistensi Aman, Net Persisten, Konsolidasi Arsitektur.md`

### Tier 3 — Search via `grep` only (*DO NOT read in full at the start*)
* `docs/CODE_INDEX.md` (~168 KB) — `file:line` index (`grep -n <symbol> docs/CODE_INDEX.md`).
* `docs/SIMIDE_CONVERSATION_AND_CONTEXT_LOG.md` (~90 KB) — full historical chronology of Requests 1–50 (just read Chapter 1/Chapter 3/the last 3 requests, or `grep`).
* `docs/ARCHITECTURE.md` (~79 KB) — read only the relevant `§` chapters.
* `docs/SIMIDE_TASK_PROGRESS.md` (~12 KB) — check only the status header & the last batch.

## 1A. SHARED SKILLS PROTOCOL (mandatory)
**SHARED SKILLS PROTOCOL (P117, mandatory):** every new feature that succeeds (QA green) or new way of fixing an issue → create or update a skill in **`Skills/<name>/SKILL.md`** in the same session, then run `python3 tools/build_skills_bundle.py` (QA S5.14). Before working on a feature/issue, check the `Skills/README.md` index and follow the relevant skills. Full rules: `Skills/README.md`.

## 2. RESUME PROTOCOL (mandatory — details in `CLAUDE.md` §2)
Whenever resuming interrupted work (usage limit, dropped session, summarized context, the command "continue"):
0. **What to read (P185):** a new session reads all of Tier 1; a resume reads only the top of `SIMIDE_WORK_CHECKPOINT.md`, roadmap §1 + §1A, and `grep`s the item being worked on (§2 row + §6 card).
1. Read the top of `SIMIDE_WORK_CHECKPOINT.md` (History keeps the 5 newest entries; older ones are in `docs/CHECKPOINT_HISTORY.md`).
2. Re-verify the real state of the last task (files, tests, bundle/index, Drive sync, write-back) — notes or summaries are not evidence.
   - **Drive sync PENDING (P165):** a session that cannot reach the local Google Drive folder (cloud session, another machine) never skips the mirror silently: after merging to `main` it adds a line to the `## Drive sync PENDING` section of `SIMIDE_WORK_CHECKPOINT.md` — `` - `<base commit>..<merged commit>` <date> <task id> `` — and says so in its report. The next session running on the Mac finishes it first (resume step 2): `git pull`, `python3 -B tools/sync_drive.py . "<Drive folder>" <tag> <base commit> --apply`, then deletes the line (back to `(none)`).
3. Finish / fix that task first if it is not complete, then mark it `DONE`.
4. Only then start the next task, and update the checkpoint before starting.

## 3. ROADMAP RESUME PROTOCOL (mandatory — details in `CLAUDE.md` §3)
`SIMIDE_ROADMAP_RESUME.md` is the **single roadmap & ideas reference** for all agents. Whenever there is a new idea, concept change, priority shift, cancellation, or completion of a plan item, the agent **MUST update `SIMIDE_ROADMAP_RESUME.md`** and then run `python3 tools/build_roadmap_html.py` (generates `SIMIDE_ROADMAP_RESUME.html`, a read view for the user/developer; QA S5.10 fails if it is out of sync) in the same session and sync it to Google Drive (`_prev_` archive first). Do not execute `PENDING APPROVAL` items without explicit approval from the user.

- `docs/IEC_SCHEMATIC_RULES.md` — IEC schematic engineering rules already applied (must be read before changing schematics / tidying up projects). `docs/UI_UX_RULES.md` — complete UI/UX rules referencing EPLAN/ELCAD (required before creating/changing UI); `docs/UI_STYLE_RULES.md` — component values (menubar, dialog, popover).

> **Markdown file layout (P99):** the root contains only onboarding files (CLAUDE/AGENTS/GEMINI, `SIMIDE_WORK_CHECKPOINT.md`, `SIMIDE_ROADMAP_RESUME.md`) + `README.md`; all other markdown lives in `docs/`. New markdown files are created in `docs/`.

> **Folder map:** see `CLAUDE.md` §1 "Folder map" (source = `simide_studio_modular.html` + `src/`; `simide_studio.html` = build output; `projects/` = user data; `logs_sim_archive/` = archive). Paths ignored by search: `.ignore` (= `.cursorignore` = `.geminiignore`). **Search hygiene (P185):** `rg` skips what `.ignore` lists (= `.cursorignore` = `.geminiignore`: the bundle, archives, SVG/icon data files, project JSON, `*.bak*`, the roadmap HTML). Use `rg -n --max-columns 300 <pattern> <path>` and narrow the path; for a broad term list the files first (`rg -l`, `rg -c`). Open an ignored data file only when the task changes it. QA S5.35 keeps every searchable line ≤ 10,000 chars — put long data in its own ignored file.
