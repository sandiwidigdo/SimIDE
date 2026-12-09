# Changelog

All notable changes to SimIDE are recorded here. Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/);
versions follow [Semantic Versioning](https://semver.org/) (`0.y.z` while the project format is not final, see ADR-0004).
History before 0.1.0 (Requests 1–163) lives in `docs/SIMIDE_CONVERSATION_AND_CONTEXT_LOG.md`.

## [Unreleased]

### Changed
- One source of agent rules: `AGENTS.md`; `CLAUDE.md` imports it, `GEMINI.md` points to it; anti-regression history moved to `docs/ANTI_REGRESSION_HISTORY.md`; QA S5.37 (FND-15).

### Added
- Diagram schema v3 with first-class nets (`diagram.nets`); older SimIDE versions open v3 files read-only, and the bridge keeps `<file>.schema-v<old>.bak` on the first upgrading save (FND-A4, B1).
- Check run rules ERC-PAGE-001 (device on a report page), ERC-COL-001/002 (IEC 60445 conductor colours), ERC-NET-001..003 (net definitions) (IEC-G1, IEC-G2, B2).
- Reports › Nets & wire numbers: edit names / wire numbers / potentials, By-potential navigator, Renumber wires, Wire list CSV; wire number labels on canvas and PDF (B2, B4).
- Multi-selection popover fields (Function, Location (+), Manufacturer, Part no.) with *VARIES*, one undo step and group Lock to one state; Select similar by type, IEC class letter, page or net, with an optional key; Manufacturer / Part no. columns in the BOM CSV (SEL-1, SEL-2).
- Roadmap §6 Item Specifications: one specification card per open item, linked both ways with its table row in `SIMIDE_ROADMAP_RESUME.html`; status audit corrected 13 false `DONE` rows (P182).
- Open-core licensing like Wokwi: `LICENSE` (proprietary, paid), MIT for `assets/hostsim/` and `src/modules/`, `NOTICE`, `docs/LICENSING.md` (FND-11).

## [0.1.0] - 2026-12-05

### Added
- App version in `VERSION`, this changelog and git tags `vX.Y.Z` (FND-12).
- `?v=` cache-buster derived from the content of `src/` (`<semver>-<hash8>`, `tools/version.py`, QA S5.29); no more hand-typed values.
