# Git workflow — SimIDE (P161, FND-1; decision: ADR-0001)

- **Source of truth:** `~/Developer/SimIDE`, remote `github.com/sandiwidigdo/SimIDE` (private). The Google Drive folder is a
  release mirror only: `python3 -B tools/sync_drive.py . "<Drive folder>" <tag> <base> --apply` after merging to `main`. Sessions without the local Drive folder (cloud) record the range under `## Drive sync PENDING` in `SIMIDE_WORK_CHECKPOINT.md` instead; the next Mac session syncs it (see `CLAUDE.md` §2).
- **One task = one branch:** `<agent>/<roadmap-id>-<short-name>` (e.g. `claude/fnd-2-ci`, `codex/bench-3-location`).
  Never commit straight to `main`; open a pull request.
- **Merge rule:** `main` only takes pull requests whose CI checks `static-qa` and `runtime-qa` (full gate incl. the
  headless runtime suites, FND-3) are green (`.github/workflows/ci.yml`). Timing (R11.1) only WARNs there; run
  `node run_full_simide_qa.js --perf` when a change may affect speed and say so in the PR description.
- **Commits:** small, imperative subject (`Add coverage ratchet`), body says why; reference the roadmap id.
- **Hooks:** `python3 tools/setup_devtools.py` installs pinned tools and sets `core.hooksPath = tools/git-hooks`
  (pre-commit: secret scan, format check, lint). `--no-verify` only in an emergency, and CI still checks.
- **Secrets:** never commit real tokens; real config files are gitignored, commit `*.example.json` instead.
- **Releases (FND-12):** app version in `VERSION` (semver, `0.y.z` while the data format is not final). Record changes under `## [Unreleased]` in `CHANGELOG.md`; to release run `python3 tools/version.py --release patch|minor|major`, merge via PR, then tag `main`: `git tag -a vX.Y.Z -m "SimIDE X.Y.Z" && git push origin vX.Y.Z`. Drive sync tags stay as mirror labels.
- **`main` guard without GitHub branch protection (P168):** the repo is private on a free plan, so GitHub cannot enforce required checks. Locally `tools/git-hooks/pre-push` blocks any push to `main` (installed by `setup_devtools.py` via `core.hooksPath`); merge only with `python3 tools/pr_merge.py <PR>`, which refuses unless `static-qa` and `runtime-qa` are green, the base is `main` and there are no conflicts. Never use the web merge button or `gh pr merge` directly.
- **Drive mirror stays duplicate-free (P170):** `tools/sync_drive.py` runs `tools/drive_dup_check.py` after copying and exits 1 if Drive holds conflict/duplicate copies; clean them up (see guardrails §4) before reporting done.
