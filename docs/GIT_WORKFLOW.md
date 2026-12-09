# Git workflow — SimIDE (P161, FND-1; decision: ADR-0001)

- **Source of truth:** `~/Developer/SimIDE`, remote `github.com/sandiwidigdo/SimIDE` (**public** since the owner's decision in P183; `LICENSE` stays proprietary, see `docs/LICENSING.md`). The Google Drive folder is a
  release mirror only: `python3 -B tools/sync_drive.py . "<Drive folder>" <tag> <base> --apply` after merging to `main`. Sessions without the local Drive folder (cloud) record the range under `## Drive sync PENDING` in `SIMIDE_WORK_CHECKPOINT.md` instead; the next Mac session syncs it (see `CLAUDE.md` §2).
- **One task = one branch:** `<agent>/<roadmap-id>-<short-name>` (e.g. `claude/fnd-2-ci`, `codex/bench-3-location`).
  Never commit straight to `main`; open a pull request.
- **Merge rule:** `main` only takes pull requests whose CI checks `static-qa` and `runtime-qa` (full gate incl. the
  headless runtime suites, FND-3) are green (`.github/workflows/ci.yml`). Windows QA (`.github/workflows/windows-qa.yml`, FND-13) never runs automatically: start it on request with `gh workflow run windows-qa.yml --ref <branch>`. Timing (R11.1) only WARNs there; run
  `node run_full_simide_qa.js --perf` when a change may affect speed and say so in the PR description.
  Documentation-only branches (P184) run `node run_full_simide_qa.js --docs-only` locally (guard D1 checks the changed files against `origin/main`); CI still runs `runtime-qa` before the merge.
- **Two scripts end every task (P185):** `python3 -B tools/finish.py --request <N>` regenerates every derived file and runs
  the right QA gate quietly (docs-only or full, decided from the changed files; `--full` / `--docs-only` to force). Then
  `python3 -B tools/ship.py --title "P<N>: …" --body-file <f> --trailer "Co-Authored-By: …"` commits what changed, pushes,
  opens or reuses the PR, waits for CI, merges via `tools/pr_merge.py`, pulls `main` and syncs Drive. The Drive folder comes
  from `$SIMIDE_DRIVE_DIR` or `drive_dir.txt` in the SimIDE app-data folder (never from the repo); without it ship prints
  the `## Drive sync PENDING` line instead. CI runs on pull requests and on `main` after a merge, not on each branch push.
- **Commits:** small, imperative subject (`Add coverage ratchet`), body says why; reference the roadmap id.
- **Hooks:** `python3 tools/setup_devtools.py` installs pinned tools and sets `core.hooksPath = tools/git-hooks`
  (pre-commit: secret scan, format check, lint). `--no-verify` only in an emergency, and CI still checks.
- **Secrets:** never commit real tokens; real config files are gitignored, commit `*.example.json` instead.
- **Releases (FND-12):** app version in `VERSION` (semver, `0.y.z` while the data format is not final). Record changes under `## [Unreleased]` in `CHANGELOG.md`; to release run `python3 tools/version.py --release patch|minor|major`, merge via PR, then tag `main`: `git tag -a vX.Y.Z -m "SimIDE X.Y.Z" && git push origin vX.Y.Z`. Drive sync tags stay as mirror labels.
- **`main` guard without GitHub branch protection (P168):** designed when the repo was private on a free plan, where GitHub cannot enforce required checks. Since P183 the repo is public, so GitHub branch protection and secret scanning are available, but they are **not enabled** (needs the owner's OK, roadmap §3); until then the local guard is the rule. Locally `tools/git-hooks/pre-push` blocks any push to `main` (installed by `setup_devtools.py` via `core.hooksPath`); merge only with `python3 tools/pr_merge.py <PR>`, which refuses unless `static-qa` and `runtime-qa` are green, the base is `main` and there are no conflicts. Never use the web merge button or `gh pr merge` directly.
- **Drive mirror stays duplicate-free (P170):** `tools/sync_drive.py` runs `tools/drive_dup_check.py` after copying and exits 1 if Drive holds conflict/duplicate copies; clean them up (see guardrails §4) before reporting done.
- **Drive = GitHub (P172, strict):** the Drive SimIDE folder holds exactly the files of `main` with identical bytes, plus only the local data in `tools/drive_mirror_check.py` `LOCAL_DATA` (`logs_sim_archive/`, `projects/logs_sim/`, `projects/exports_pdf/`, `projects/.simide/`, `projects/**/*.bak`, the real `projects/server_workspace/dashboard_config.json`). `tools/sync_drive.py --apply` ends with this check and fails on any EXTRA / MISSING / DIFFERENT file. Nothing is created in Drive by hand: a new file goes through git (PR) first; a file that must stay local-only needs a `.gitignore` entry **and** a `LOCAL_DATA` entry (both in one PR). Files deleted or moved in git are archived (`_prev_<tag>_…`) and removed from Drive by the same sync (e.g. `server_workspace/` → `projects/server_workspace/`). `projects/` is user data edited in Drive: changes there are only a warning — commit them via PR.
