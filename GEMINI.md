# GEMINI.md — SimIDE

The 3-Tier onboarding instructions, Resume Protocol, and Roadmap Resume Protocol for all AI agents (including Gemini) live in **`AGENTS.md`** and **`CLAUDE.md`** in this folder.

**Start from Tier 1 (~35 KB):**
1. `AGENTS.md` (3-Tier Master Index of all `.md` files)
2. `.claude/skills/simide-engineering-guardrails/SKILL.md`
3. `SIMIDE_WORK_CHECKPOINT.md`
4. `SIMIDE_ROADMAP_RESUME.md` (the only reference for plans and ideas not yet implemented — must be updated whenever an idea/concept/status changes, then run `python3 tools/build_roadmap_html.py` so `SIMIDE_ROADMAP_RESUME.html` changes too) Onboarding reads §1–§5 (~97 KB); **§6 = one specification card per open item (~59 KB), read on demand** with `grep -n "#### <ID> —" SIMIDE_ROADMAP_RESUME.md` before working on that item.
5. `docs/WORKING_METHOD.md` (the 4 core SimIDE principles from the user + the mandatory way of thinking and working methodology for all agents)

**Resuming interrupted work (P185):** read only the top of `SIMIDE_WORK_CHECKPOINT.md`, roadmap §1 + §1A, and `grep` the item being worked on (§2 row + §6 card) — details in `CLAUDE.md` §2.

- **Required before opening a full code file or proposing a new feature:** check `docs/CODE_MAP.md` §4 first, then `grep -n <symbol> docs/CODE_INDEX.md` for the exact line.
- `docs/IEC_SCHEMATIC_RULES.md` — the IEC schematic engineering rules already applied (must be read before changing a schematic / tidying a project). `docs/UI_STYLE_RULES.md` — UI style rules (menubar, dialogs, popovers; required before changing the UI).

> **Markdown file layout (P99):** the root holds only onboarding files (CLAUDE/AGENTS/GEMINI, `SIMIDE_WORK_CHECKPOINT.md`, `SIMIDE_ROADMAP_RESUME.md`) + `README.md`; all other markdown lives in `docs/`. New markdown files are created in `docs/`.

> **Folder map:** see `CLAUDE.md` §1 "Folder map" (source = `simide_studio_modular.html` + `src/`; `simide_studio.html` = build output; `projects/` = user data; `logs_sim_archive/` = archive). Paths ignored by search: `.ignore` (= `.cursorignore` = `.geminiignore`).

## Shared Skills Protocol (mandatory)
**SHARED SKILLS PROTOCOL (P117, mandatory):** every new feature that succeeds (QA green) or new way of fixing an issue → create or update a skill in **`Skills/<name>/SKILL.md`** in the same session, then run `python3 tools/build_skills_bundle.py` (QA S5.14). Before working on a feature/issue, check the index `Skills/README.md` and follow the relevant skills. Full rules: `Skills/README.md`.
