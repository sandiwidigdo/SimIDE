# SimIDE — Work Checkpoint (read first when resuming)

> Updated by the agent when **starting** each task and after **every verified step**.
> When resuming after an interruption: follow the **RESUME PROTOCOL** in `AGENTS.md` §2 — re-verify the last task before continuing.
> Status: `TODO` · `IN PROGRESS` · `DONE` (verified) · `BLOCKED` (state the reason).

## In progress

(none — P186 DONE; next per roadmap: tier 0 user checks, then tier 2 FND-7, FND-10, IEC-G3)

## Drive sync PENDING

(none)

format: `- <base commit>..<merged commit> <date> <task id>`; rule in `AGENTS.md` §2. A session without access to the local Drive folder adds a line; the next session on the Mac syncs and removes it.

## History (summary)
- **9 Dec 2026 — P186 DONE (FND-15 one source of agent rules):** `AGENTS.md` = rules, `CLAUDE.md` imports it (`@AGENTS.md`), `GEMINI.md` points to it; P1–P185 history → `docs/ANTI_REGRESSION_HISTORY.md` (skill 56 → 18 KB); Tier-1 sizes fixed; QA S5.6/9/12/14 adapted + S5.37.
- **9 Dec 2026 — P185 DONE (agent efficiency):** search hygiene (`.ignore` + QA S5.35, long data moved to `src/02b_wokwi_svg_data.js`, `src/03b_part_svg_data.js`, `simide_desktop_icons.py`, proven identical), `tools/finish.py` + `tools/ship.py`, QA `--quiet`, 0 ResourceWarnings, CI push only on `main`, short resume + History capped at 5 (QA S5.36, older in `docs/CHECKPOINT_HISTORY.md`); AGT-3 and AGT-8 deferred by the user; FND-15 first in tier 2.
- **9 Dec 2026 — P184 DONE:** `run_full_simide_qa.js --docs-only` + guard D1 `tools/docs_only.js` (test `tests_js/test_docs_only.js`, both directions proven); rules updated in CLAUDE / guardrails / WORKING_METHOD / GIT_WORKFLOW / skill. P183 merged as PR #30.
- **9 Dec 2026 — P183 DONE:** repository stays **public** (user decision); git history scanned — only dummy tokens; ADR-0001 amendment, LICENSING / GIT_WORKFLOW / checklist / CLAUDE / AGENTS / roadmap updated; GitHub-side protection is a new open owner decision (§3). Nothing changed on GitHub.
- **9 Dec 2026 — P182 DONE (roadmap tidy-up):** 13 false `DONE` corrected (11 `PARTIAL`, 2 `SUPERSEDED`), UX-6 `DONE`, new VER-6 + B5, Rev 146 tier/status errors fixed, §6 Item Specifications (76 cards) in Markdown + HTML with row ↔ card links, header rule 7, secondary docs corrected; public-repo finding left to the user (roadmap §3). Branch `docs/p182-roadmap-specs`.

Older entries: `docs/CHECKPOINT_HISTORY.md` (newest first; QA S5.36 keeps this section at 5 entries).
