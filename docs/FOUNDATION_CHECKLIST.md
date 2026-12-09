# "Foundation done" checklist (Definition of Done for the foundation) — SimIDE

The foundation is considered **done** only when every item below is checked and proven (command/QA/hash), not by notes.
Binding decisions: [`docs/adr/`](adr/README.md). Roadmap items: `SIMIDE_ROADMAP_RESUME.md` §2-N.
Once everything is checked, the remaining CLEAN items (5b/6b/9b) are done on top of this foundation without redoing the foundation.

## Phase 0 — Decisions
- [x] ADR-0001..0004 written and `Accepted` (FND-0, FND-A1..A4).
- [x] This checklist exists and is referenced from `CLAUDE.md`/`AGENTS.md`.

## Phase 1 — Version control & basic automation
- [x] GitHub repo `sandiwidigdo/SimIDE` + working copy `~/Developer/SimIDE`; Drive is only a mirror via `tools/sync_drive.py` (FND-1). Visibility: public by the owner's decision (P183, 9 Dec 2026); `LICENSE` stays proprietary.
- [x] Per-task branch rule + release tags written down and in use; `main` guarded locally (P168: `tools/git-hooks/pre-push` blocks pushes to `main`, `tools/pr_merge.py` merges only with green `static-qa` + `runtime-qa`; no GitHub-side protection) (FND-1).
- [x] CI: static QA + `tests_js` + `tests/` run automatically on every pull request and on `main` after a merge (P185: no duplicate run per branch push); failure = merge blocked (FND-2).
- [x] JS + Python formatter, `.editorconfig`, pre-commit hook (format + lint + secret check) (FND-4).
- [x] Tool versions pinned in the repo: devtools lockfile, `.nvmrc`/`engines`, `pyproject.toml`, Python & esbuild versions (FND-5).

## Phase 2 — Tests that can be trusted
- [x] The runtime suite runs headless without manual navigation by the agent, locally and in CI (FND-3, P163).
- [ ] Python gate on par with JS: broad ruff rules (C901, B, UP) + format + type check, with a ratchet (FND-6).
- [ ] Integration tests for the `b50`–`b80` bridge endpoints; coverage goes up and is guarded by S5.25 (FND-7).
- [x] Stable performance tests (relative to a baseline / repeated) and separated from the main gate; bundle size + startup budget (FND-8, P163).
- [x] Project data fixtures per `schema_version` opened + upgraded in every QA run (ADR-0004; FND-A4, P181: `tests_js/fixtures/diagram_schema/` v1–v3, QA S5.34).

## Phase 3 — Architecture, security, release, documents
- [ ] esbuild cutover: all of `src` as ES modules, no homemade linker, no manual `?v=` (ADR-0002, FND-12). Merged in P178; still open: the desktop test on macOS + Windows and the hand-typed vendor `avr8js.js?v=` (FND-A2 remainder).
- [ ] Strict ratchet active for all code; `src/modules` has 0 strict errors (ADR-0003).
- [ ] Dead code + duplicate detection with a ratchet (FND-9).
- [ ] Secret scanning + dependency audit + SAST in CI; bridge threat model written; old token already rotated (FND-10).
- [x] `LICENSE` + third-party NOTICE/SBOM (FND-11).
- [x] Semver version + `CHANGELOG` + release tag; asset version = content hash (FND-12).
- [x] QA also runs on Windows (FND-13, P179: manual `windows-qa.yml` workflow; the WebView2 desktop check is still open).
- [ ] Local structured logs + bridge/desktop crash handling (FND-14).
- [ ] A single source of agent rules (`AGENTS.md`); current rules separated from history (ADR/CHANGELOG) (FND-15).
- [ ] `CONTRIBUTING`, a concise architecture diagram (C4), large documents slimmed down (FND-16).
- [x] QA reports & banners generated automatically from QA results (FND-17, P163).
