# SimIDE — Work Checkpoint (read first when resuming)

> Updated by the agent when **starting** each task and after **every verified step**.
> When resuming after an interruption: follow the **RESUME PROTOCOL** in `AGENTS.md` §2 — re-verify the last task before continuing.
> Status: `TODO` · `IN PROGRESS` · `DONE` (verified) · `BLOCKED` (state the reason).

## In progress

(none — P191 DONE; next per roadmap: tier 0 user checks, then tier 2 FND-7, FND-10, IEC-G3)

## Drive sync PENDING

(none)

format: `- <base commit>..<merged commit> <date> <task id>`; rule in `AGENTS.md` §2. A session without access to the local Drive folder adds a line; the next session on the Mac syncs and removes it.

## History (summary)
- **9 Dec 2026 — P191 DONE (Linguist):** `.gitattributes` marks the bundle/roadmap HTML generated and the vendor folders vendored (user edit, merged).
- **9 Dec 2026 — P190 DONE (fail fast):** `finish.py` quick checks (types, lint, module chain + docs) before the build; QA `--fail-fast`. P189 Windows check by the user still pending.
- **9 Dec 2026 — P189 DONE (host g++ on Windows):** confirm dialog installs w64devkit 2.12.0 (pinned SHA-256) into the SimIDE data folder; twins restart. Not yet verified on a Windows PC.
- **9 Dec 2026 — P188 DONE (core relink):** Windows link error (no `main`/`digitalWrite`) = stale cached core; compile retries once with `--clean`.
- **9 Dec 2026 — P187 DONE (library lookup):** `U8g2lib.h` → U8g2 (known-name map + `lib`-suffix search), arduino-cli output UTF-8 (Windows), index refresh before install + upgrade check after; no vendored source (48 MB).

Older entries: `docs/CHECKPOINT_HISTORY.md` (newest first; QA S5.36 keeps this section at 5 entries).
