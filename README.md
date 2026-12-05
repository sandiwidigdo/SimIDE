# SimIDE — Microcontroller & IoT Simulation

> **For All AI Agents & New Collaborators — Start Here:**
> Follow the **3-Tier** reading order in **`AGENTS.md`** (or **`CLAUDE.md`** / **`GEMINI.md`**) to understand the project rules right away without wasting tokens.

## Quick Start (Tier 1 — Required reading)
1. **`AGENTS.md`** / **`CLAUDE.md`** — 3-Tier master index of all `.md` files, Resume Protocol, and Roadmap Resume Protocol.
2. **`.claude/skills/simide-engineering-guardrails/SKILL.md`** — Hard engineering rules, QA gate (`node run_full_simide_qa.js`), anti-duplicate Drive protocol, and the anti-regression list.
3. **`SIMIDE_WORK_CHECKPOINT.md`** — Status of the work most recently in progress or just finished.
4. **`SIMIDE_ROADMAP_RESUME.md`** — **The single official reference** for all plans, concepts, and ideas not yet implemented (must be updated whenever an idea/concept/status changes; executing `PENDING APPROVAL` items without the user's approval is forbidden). Human-readable version: `SIMIDE_ROADMAP_RESUME.html`.
5. **`docs/WORKING_METHOD.md`** — mandatory working method for all agents.

## Finding Code & References (Tier 2 & 3)
* **Quick code lookup:** open `docs/CODE_MAP.md`, then `grep -n <symbol> docs/CODE_INDEX.md` (do not read `CODE_INDEX.md` in full, ±192 KB).
* **Drawing & UI rules (required before changing schematics / UI):** `docs/IEC_SCHEMATIC_RULES.md`, `docs/UI_STYLE_RULES.md`.
* **Domain documents (read per topic):** `docs/COMPONENTS_AND_WIRING.md`, `docs/CAD_LAYOUT_AND_SUBASSEMBLY.md`, `docs/ESP32_EMULATION.md`, `docs/QA_AUDIT_REPORT.md`.
* **Historical archive (*grep-only*, do not read in full up front):** `docs/SIMIDE_CONVERSATION_AND_CONTEXT_LOG.md`, `docs/ARCHITECTURE.md`, `docs/SIMIDE_TASK_PROGRESS.md`.

## Folder map

| Path | Contents | Notes |
| :--- | :--- | :--- |
| `simide_studio_modular.html` + `src/` | **UI source** (HTML shell + JS/CSS modules `00`…`06`) | Edit here. Module map → `docs/CODE_MAP.md` |
| `simide_studio.html` | Single-file bundle, **build output** (`python3 build_simide_bundle.py`) | Do not edit, do not read (ignored by `.ignore`) |
| `simide_bridge.py` | Local `/sim/*` server (token, project files, dashboard) | |
| `simide_desktop.py` | Desktop app (WKWebView macOS / WebView2 Windows), builds `SimIDE.app` | |
| `start_simide.command` / `.bat`, `SimIDE.app`, `Start SimIDE.app` | Ways to run SimIDE (all used by the user) | |
| `run_full_simide_qa.js` + `qa/` | QA gate; `qa/` = runtime suites in the browser (R…) | `tests/` = Python bridge tests, `tests_js/` = Node unit tests |
| `tools/` | `build_code_index.js` (→ `docs/CODE_INDEX.md`), `build_roadmap_html.py` (→ `SIMIDE_ROADMAP_RESUME.html`), `build_skills_bundle.py` (shared skills → index + zip), `release_manifest.py` (rollback guard, → `release_manifest.json`; `--write` before sync, QA S5.13) | |
| `docs/` | All non-onboarding documentation (IEC/UI rules, architecture, log, progress, QA) | |
| `assets/` | Icons, examples (`examples/`), title block templates, offline JS vendor libraries (`vendor/`) | |
| `vendor_packages/` | Offline Python packages for the dashboard | Ignored by search |
| `custom_parts_library.json` | User-made part/macro library | Built-in board/part catalogs live in `src/02` (`WOKWI_BOARDS`, `WOKWI_NATIVE_PIN_INFO`, `PART_CATALOG_SPECS`) |
| `Skills/` + `SimIDE_Skills_Bundle.zip` | **Shared skills for all agents** (P117): proven ways to build features / fix issues; index & rules in `Skills/README.md`; zip = build output | Must be created/updated after a successful feature or new fix (`tools/build_skills_bundle.py`) |
| `projects/` | **User data** (system, diagram.json, firmware, workspace_tree.json) | Do not change without a copy + hash + archive |
| `logs_sim_archive/` | `_prev_<tag>_*` archive of old versions (Drive protocol) | History, not a source of truth; ignored by search |

## License

Proprietary — a paid license is required (see `LICENSE`). Open source under MIT: `assets/hostsim/` and `src/modules/`. Third-party notices: `NOTICE`. Model: `docs/LICENSING.md`.
