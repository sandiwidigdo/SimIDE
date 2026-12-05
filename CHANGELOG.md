# Changelog

All notable changes to SimIDE are recorded here. Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/);
versions follow [Semantic Versioning](https://semver.org/) (`0.y.z` while the project format is not final, see ADR-0004).
History before 0.1.0 (Requests 1–163) lives in `docs/SIMIDE_CONVERSATION_AND_CONTEXT_LOG.md`.

## [Unreleased]

### Added
- Open-core licensing like Wokwi: `LICENSE` (proprietary, paid), MIT for `assets/hostsim/` and `src/modules/`, `NOTICE`, `docs/LICENSING.md` (FND-11).

## [0.1.0] - 2026-12-05

### Added
- App version in `VERSION`, this changelog and git tags `vX.Y.Z` (FND-12).
- `?v=` cache-buster derived from the content of `src/` (`<semver>-<hash8>`, `tools/version.py`, QA S5.29); no more hand-typed values.
