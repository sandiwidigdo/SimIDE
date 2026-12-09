# ADR-0001 — Private Git + GitHub as the source of truth, Drive as a mirror

- **Status:** Accepted — 5 Dec 2026 (user: "A1. Use GitHub"; P157–P158). **Amended 9 Dec 2026 (P183):** the remote is **public** by the owner's decision ("Keep it public"); see the amendment at the end.
- **Roadmap:** FND-A1, FND-1

## Context
- The Google Drive folder is used directly as the working folder; history is only the `logs_sim_archive/_prev_*` archive.
- Several agents (Claude, Codex, Gemini, Cowork) edit Drive at the same time → conflicts and conflict copies.
- Git inside a Drive-synced folder is easily corrupted (`index.lock`, half-synced objects, conflict copies).
- A temporary git working copy in `/tmp` contains a real secret (the Telegram bot token) in its history.

## Decision
1. Source of truth = the git repo **`~/Developer/SimIDE`** (outside Drive) with the private remote **`github.com/sandiwidigdo/SimIDE`**, main branch `main`.
2. All edits, commits, and pushes happen in the repo. The Drive folder = **release mirror**, filled only via
   `python3 -B tools/sync_drive.py . "<folder Drive>" <tag> <base> --apply` (`_prev_` archive, sha256 check, refuses when a Drive file was changed by someone else).
3. GitHub history **starts fresh** (initial commit `619f665`); the old history is not pushed.
4. Secrets are never committed: `.gitignore` covers the real `dashboard_config.json`, `projects/logs_sim/`, `projects/exports_pdf/`, `*.bak`; example configuration lives in `assets/examples/**/dashboard_config.example.json`.
5. One task = one branch (`<agent>/<roadmap-id>-<summary>`), merged into `main` only when the QA gate is green (enforced by CI, FND-2).

## Consequences
- (+) Permanent history, rollback per commit; multi-agent conflicts are resolved through branches/merges.
- (+) Opens up CI (FND-2) and review before merge.
- (−) Two locations: an agent that opens the Drive folder must switch to the repo (rule written in `CLAUDE.md`/`AGENTS.md`).
- (−) Code is stored on an external service (public since P183); pushing needs internet. The app remains 100% offline.
- (−) The old Telegram token still exists in Drive/archives → the user must rotate it in BotFather (§3 of the roadmap).

## Rejected alternatives
- Git inside the Drive folder — risk of `.git` corruption, conflicts never resolved.
- Local git + `git bundle` in Drive without a remote — no remote CI/PR.
- Staying without git — no permanent history and no CI.

## Amendment — 9 Dec 2026 (P183): public remote
- The repository had been public since its creation, was switched to private in P167 and was found public again in the P182 audit (no logged decision in between). The owner decided to **keep it public**.
- Unchanged: `LICENSE` stays proprietary (only `assets/hostsim/` and `src/modules/` are MIT, `docs/LICENSING.md`); secrets are never committed — the full history was scanned in P183 and holds only dummy token values.
- Consequence: GitHub-side branch protection and secret scanning / push protection are available for free but not enabled yet (owner's OK needed, roadmap §3); until then the local guard from P168 (`tools/git-hooks/pre-push`, `tools/pr_merge.py`) stays the rule.
