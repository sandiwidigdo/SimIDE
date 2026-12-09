# SimIDE — Work Checkpoint (read first when resuming)

> Updated by the agent when **starting** each task and after **every verified step**.
> When resuming after an interruption: follow the **RESUME PROTOCOL** in `AGENTS.md` §2 — re-verify the last task before continuing.
> Status: `TODO` · `IN PROGRESS` · `DONE` (verified) · `BLOCKED` (state the reason).

## In progress

(none — P189 DONE (Windows check by the user pending); next per roadmap: tier 0 user checks, then tier 2 FND-7, FND-10, IEC-G3)

## Drive sync PENDING

(none)

format: `- <base commit>..<merged commit> <date> <task id>`; rule in `AGENTS.md` §2. A session without access to the local Drive folder adds a line; the next session on the Mac syncs and removes it.

## History (summary)
- **9 Dec 2026 — P189 DONE (host g++ on Windows):** confirm dialog installs w64devkit 2.12.0 (pinned SHA-256) into the SimIDE data folder; twins restart. Not yet verified on a Windows PC.
- **9 Dec 2026 — P188 DONE (core relink):** Windows link error (no `main`/`digitalWrite`) = stale cached core; compile retries once with `--clean`.
- **9 Dec 2026 — P187 DONE (library lookup):** `U8g2lib.h` → U8g2 (known-name map + `lib`-suffix search), arduino-cli output UTF-8 (Windows), index refresh before install + upgrade check after; no vendored source (48 MB).
- **9 Dec 2026 — P186 DONE (FND-15 one source of agent rules):** `AGENTS.md` = rules, `CLAUDE.md` imports it (`@AGENTS.md`), `GEMINI.md` points to it; P1–P185 history → `docs/ANTI_REGRESSION_HISTORY.md` (skill 56 → 18 KB); Tier-1 sizes fixed; QA S5.6/9/12/14 adapted + S5.37.
- **9 Dec 2026 — P185 DONE (agent efficiency):** search hygiene (`.ignore` + QA S5.35, long data moved to `src/02b_wokwi_svg_data.js`, `src/03b_part_svg_data.js`, `simide_desktop_icons.py`, proven identical), `tools/finish.py` + `tools/ship.py`, QA `--quiet`, 0 ResourceWarnings, CI push only on `main`, short resume + History capped at 5 (QA S5.36, older in `docs/CHECKPOINT_HISTORY.md`); AGT-3 and AGT-8 deferred by the user; FND-15 first in tier 2.

Older entries: `docs/CHECKPOINT_HISTORY.md` (newest first; QA S5.36 keeps this section at 5 entries).
