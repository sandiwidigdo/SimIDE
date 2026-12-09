# SimIDE — Work Checkpoint (read first when resuming)

> Updated by the agent when **starting** each task and after **every verified step**.
> When resuming after an interruption: follow the **RESUME PROTOCOL** in `CLAUDE.md` §2 — re-verify the last task before continuing.
> Status: `TODO` · `IN PROGRESS` · `DONE` (verified) · `BLOCKED` (state the reason).

## In progress

(none — P185 DONE; next per roadmap: tier 0 user checks, then tier 2 FND-15 (brought forward), FND-7, FND-10, IEC-G3)

## Drive sync PENDING

(none)

format: `- <base commit>..<merged commit> <date> <task id>`; rule in `CLAUDE.md` §2. A session without access to the local Drive folder adds a line; the next session on the Mac syncs and removes it.

## History (summary)
- **9 Dec 2026 — P185 DONE (agent efficiency):** search hygiene (`.ignore` + QA S5.35, long data moved to `src/02b_wokwi_svg_data.js`, `src/03b_part_svg_data.js`, `simide_desktop_icons.py`, proven identical), `tools/finish.py` + `tools/ship.py`, QA `--quiet`, 0 ResourceWarnings, CI push only on `main`, short resume + History capped at 5 (QA S5.36, older in `docs/CHECKPOINT_HISTORY.md`); AGT-3 and AGT-8 deferred by the user; FND-15 first in tier 2.
- **9 Dec 2026 — P184 DONE:** `run_full_simide_qa.js --docs-only` + guard D1 `tools/docs_only.js` (test `tests_js/test_docs_only.js`, both directions proven); rules updated in CLAUDE / guardrails / WORKING_METHOD / GIT_WORKFLOW / skill. P183 merged as PR #30.
- **9 Dec 2026 — P183 DONE:** repository stays **public** (user decision); git history scanned — only dummy tokens; ADR-0001 amendment, LICENSING / GIT_WORKFLOW / checklist / CLAUDE / AGENTS / roadmap updated; GitHub-side protection is a new open owner decision (§3). Nothing changed on GitHub.
- **9 Dec 2026 — P182 DONE (roadmap tidy-up):** 13 false `DONE` corrected (11 `PARTIAL`, 2 `SUPERSEDED`), UX-6 `DONE`, new VER-6 + B5, Rev 146 tier/status errors fixed, §6 Item Specifications (76 cards) in Markdown + HTML with row ↔ card links, header rule 7, secondary docs corrected; public-repo finding left to the user (roadmap §3). Branch `docs/p182-roadmap-specs`.
- **9 Dec 2026 — P181 DONE (tier 1 in the user's order):** FND-A4 (PR #24: old-version fixtures, `.schema-v<old>.bak` on the first upgrading save, QA S5.34), IEC-G1 + IEC-G2 (PR #25: ERC-PAGE-001, ERC-COL-001/002), B1 (PR #26: first-class nets, schema v3), B2 + B4 (PR #27: Nets & wire numbers dialog, wire number labels, wire list CSV, ERC-NET-001..003), SEL-1 + SEL-2 (branch `feat/p181-sel-multiselect`: multi-selection fields with *VARIES* + one undo, group lock one state, Select similar, location in Parts list, Manufacturer / Part no. in BOM; `src/modules/selection.mjs`, R31.20). Each item merged via `tools/pr_merge.py` and Drive synced. User still revokes the old Telegram tokens in BotFather.

Older entries: `docs/CHECKPOINT_HISTORY.md` (newest first; QA S5.36 keeps this section at 5 entries).
