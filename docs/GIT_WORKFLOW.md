# Git workflow — SimIDE (P161, FND-1; decision: ADR-0001)

- **Source of truth:** `~/Developer/SimIDE`, remote `github.com/sandiwidigdo/SimIDE` (private). The Google Drive folder is a
  release mirror only: `python3 -B tools/sync_drive.py . "<Drive folder>" <tag> <base> --apply` after merging to `main`.
- **One task = one branch:** `<agent>/<roadmap-id>-<short-name>` (e.g. `claude/fnd-2-ci`, `codex/bench-3-location`).
  Never commit straight to `main`; open a pull request.
- **Merge rule:** `main` only takes pull requests whose CI checks `static-qa` and `runtime-qa` (full gate incl. the
  headless runtime suites, FND-3) are green (`.github/workflows/ci.yml`). Timing (R11.1) only WARNs there; run
  `node run_full_simide_qa.js --perf` when a change may affect speed and say so in the PR description.
- **Commits:** small, imperative subject (`Add coverage ratchet`), body says why; reference the roadmap id.
- **Hooks:** `python3 tools/setup_devtools.py` installs pinned tools and sets `core.hooksPath = tools/git-hooks`
  (pre-commit: secret scan, format check, lint). `--no-verify` only in an emergency, and CI still checks.
- **Secrets:** never commit real tokens; real config files are gitignored, commit `*.example.json` instead.
- **Release tags:** `vMAJOR.MINOR.PATCH` once FND-12 defines app versioning; until then the Drive sync tag
  (`YYYYMMDDx`) is noted in the PR.
