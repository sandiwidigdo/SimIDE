# SimIDE — Work Checkpoint (read first when resuming)

> Updated by the agent when **starting** each task and after **every verified step**.
> When resuming after an interruption: follow the **RESUME PROTOCOL** in `CLAUDE.md` §2 — re-verify the last task before continuing.
> Status: `TODO` · `IN PROGRESS` · `DONE` (verified) · `BLOCKED` (state the reason).

## In progress

(none — P184 DONE; next per roadmap: tier 0 user checks, then tier 2 FND-7, FND-10, FND-15, IEC-G3)

## Drive sync PENDING

(none)

format: `- <base commit>..<merged commit> <date> <task id>`; rule in `CLAUDE.md` §2. A session without access to the local Drive folder adds a line; the next session on the Mac syncs and removes it.

## History (summary)
- **9 Dec 2026 — P184 DONE:** `run_full_simide_qa.js --docs-only` + guard D1 `tools/docs_only.js` (test `tests_js/test_docs_only.js`, both directions proven); rules updated in CLAUDE / guardrails / WORKING_METHOD / GIT_WORKFLOW / skill. P183 merged as PR #30.
- **9 Dec 2026 — P183 DONE:** repository stays **public** (user decision); git history scanned — only dummy tokens; ADR-0001 amendment, LICENSING / GIT_WORKFLOW / checklist / CLAUDE / AGENTS / roadmap updated; GitHub-side protection is a new open owner decision (§3). Nothing changed on GitHub.
- **9 Dec 2026 — P182 DONE (roadmap tidy-up):** 13 false `DONE` corrected (11 `PARTIAL`, 2 `SUPERSEDED`), UX-6 `DONE`, new VER-6 + B5, Rev 146 tier/status errors fixed, §6 Item Specifications (76 cards) in Markdown + HTML with row ↔ card links, header rule 7, secondary docs corrected; public-repo finding left to the user (roadmap §3). Branch `docs/p182-roadmap-specs`.
- **9 Dec 2026 — P181 DONE (tier 1 in the user's order):** FND-A4 (PR #24: old-version fixtures, `.schema-v<old>.bak` on the first upgrading save, QA S5.34), IEC-G1 + IEC-G2 (PR #25: ERC-PAGE-001, ERC-COL-001/002), B1 (PR #26: first-class nets, schema v3), B2 + B4 (PR #27: Nets & wire numbers dialog, wire number labels, wire list CSV, ERC-NET-001..003), SEL-1 + SEL-2 (branch `feat/p181-sel-multiselect`: multi-selection fields with *VARIES* + one undo, group lock one state, Select similar, location in Parts list, Manufacturer / Part no. in BOM; `src/modules/selection.mjs`, R31.20). Each item merged via `tools/pr_merge.py` and Drive synced. User still revokes the old Telegram tokens in BotFather.
- **9 Dec 2026 — P180 DONE:** roadmap Rev 146 (all pending items approved, CLEAN-7/FND-A1 done, priority tiers 0–9); Telegram tokens replaced by a dummy value locally (user still revokes them in BotFather). Next: tier 1 (FND-7, FND-10, FND-15).
- **7 Dec 2026 — P174–P178 FND-A2 DONE:** esbuild migration M0–M3 (all src ES modules, esbuild IIFE bundle, window coupling 2 792 → 41 in `tools/window_api.json`, custom ESM linker retired, test-only `tests_js/link_esm_for_tests.py`); rebased on P179; QA macOS 207 PASS, Windows/Linux by cloud session; merged to `main` and Drive synced (incl. pending FND-13).
- **7 Dec 2026 — P179:** FND-13 Windows QA: manual workflow `windows-qa.yml` (workflow_dispatch only, per user); hostsim time + socket calls made portable (`simide_host.h`, `simide_net.h`), g++-first compiler fallback on Windows, `.gitattributes` (LF), POSIX paths in `lint.js` baseline keys and `drive_dup_check.py`; test `tests/test_hostsim_portable_time.py`. Windows gate 12 FAIL → 0 FAIL (202 PASS). Branch `claude/fnd-13-windows`.
- **7 Dec 2026 — P173:** three findings confirmed and fixed: `release_manifest.json` was stuck at P162 (`--write` missed since P163) → rewritten; `release_manifest.py --check` now fails `STALE` when the context log is ahead of the manifest (also in CI); checkpoint "In progress" said P163; roadmap Rev 114–116 moved to their place; new QA S5.32 (Rev order + checkpoint request). Telegram token rotation stays a user action.
- **7 Dec 2026 — P172:** Drive = git (strict). Removed from Drive: root `server_workspace/` (unique Dashboard_V13_28-claude/36/41 + its `dashboard_config.json` archived as `_prev_20261207mirror_server_workspace__*`), root `logs_sim/` (archived whole as `_prev_20261207mirror_logs_sim`), `exports_pdf/`, `part_library.json`, 12 `__pycache__` → `~/.Trash/SimIDE_mirror_20261207`; empty dirs removed. Git: `vendor_packages/certifi/cacert.pem` (was hidden by `*.pem`), `assets/simide_github_social_preview_1280x640.png` added; two `* 2.bak2` removed; `projects/.simide/` ignored.
- **7 Dec 2026 — P171:** root `Dashboard_V13_36.py` + `dashboard_config.json` came back (same Drive IDs, metadata changed 5 Dec 07:47 UTC = Drive restore, not SimIDE code) → Trash again; guard `FORBIDDEN_ROOT` in `tools/drive_dup_check.py`.
- **7 Dec 2026 — P170:** Drive duplicates: 29 copies (`* (1)`, `* 01.08.31`, `* 2.bak2`, old `__pycache__`) + stale root `SIMIDE_TASK_PROGRESS.md` / `SimIDE_Skills_Bundle_25.zip` → `~/.Trash/SimIDE_dups_20261207b`; unique `mega_1_Groundtank_v22_8.ino` archived as `logs_sim_archive/_prev_20261207dup_…`. `tools/drive_dup_check.py` runs at the end of every `sync_drive.py`.
- **7 Dec 2026 — P169:** QA runner: no silent fallback to Safari (one `127.0.0.1:<port>` site-data folder per run), purge of stale `simide_qa_*` temp folders (> 1 h), cleanup on SIGINT/SIGTERM/SIGHUP. Duplicate `SimIDE (N).app` moved to `~/.Trash/SimIDE_dup_apps_20261207`.
- **7 Dec 2026 — P168:** pre-push hook + `tools/pr_merge.py` (no GitHub protection on a private free repo); `simide_app_bundle.sync_app_bundle` stops Drive conflict copies of `SimIDE.app` (107 found). Cleanup of the copies waits for the user's OK.
- **5 Dec 2026 — P167:** LIC-OSS deferred; repo was PUBLIC since creation, switched to PRIVATE (0 forks/views/clones, history has no secrets); next: foundation + features (each FND item needs approval).
- **5 Dec 2026 — P166 FND-11 DONE:** `LICENSE` (proprietary, paid only, © Sandi Widigdo), MIT for `assets/hostsim/` + `src/modules/`, `NOTICE`, `docs/LICENSING.md`, QA S5.31. EULA text still needs a lawyer.
- **5 Dec 2026 — P165 DONE:** "Drive sync PENDING" rule (`CLAUDE.md` §2, `AGENTS.md`, guardrails §4, `docs/GIT_WORKFLOW.md`) + checkpoint section + QA S5.30.
- **5 Dec 2026 — P164 FND-12 DONE:** `VERSION` 0.1.0 + `CHANGELOG.md` + tag `v0.1.0`; `?v=` from the content hash (`tools/version.py`, S5.29). FND-11 license waits for the user's choice.
- **5 Dec 2026 — P163 FOUNDATION Phase 2a DONE:** FND-3 (headless runtime QA locally + CI job `runtime-qa`), FND-8 (`--perf` ratio check + S5.28 bundle budget; R11.1 WARN in the main gate), FND-17 (`--write-banners`); real bug fixed: false save conflict for two saves in flight (R22.5). Resume re-check: the stale "P147 IN PROGRESS" block was verified as done (P147–P162 in History, lint/typecheck/format green) and cleared. Branch `claude/fnd-phase2a`.
- **5 Dec 2026 — P162 DOC-EN DONE:** all Markdown translated to English; QA keywords and checks switched to English. Branch `claude/doc-en-1`.
- **5 Dec 2026 — P161 Phase 1 DONE:** FND-5 (tool versions pinned), FND-4 (format S5.26 + pre-commit), FND-2 (GitHub Actions CI), FND-1 (`main` protected, branch/PR rules); secret scan S5.27. PR #1 CI green. Next DOC-EN (`APPROVED`).
- **5 Dec 2026 — P160 DONE:** FND-0 — `docs/adr/` (0001 git/GitHub, 0002 esbuild all at once, 0003 strict across all code, 0004 data migration) + `docs/FOUNDATION_CHECKLIST.md`.
- **5 Dec 2026 — P159:** FND-A4 approved (mandatory migration during pre-final); all A1–A4 decisions final. Next FND-0 (ADR) then FND-1..17 — approval needed to start.
- **5 Dec 2026 — P158 DONE:** private GitHub repo `sandiwidigdo/SimIDE` (initial commit 619f665, new history without secrets), working copy `~/Developer/SimIDE`; static QA passes in the repo; Drive = mirror (tag 20261205u).
- **5 Dec 2026 — P157:** decisions A1–A3 recorded (roadmap Rev 121), A4 proposal awaiting; GitHub setup BLOCKED waiting for account/owner, repo name, local location and permission to install `gh`. The real Telegram token is in `projects/server_workspace/dashboard_config.json` — never push it; user advised to rotate it. Sync tag 20261205t.
- **5 Dec 2026 — P156 DONE:** foundation audit → roadmap §2-N FOUNDATION (FND-0, A1..A4, 1..17) + F9, `PENDING APPROVAL`; awaiting user decisions A1–A4. Documents only; sync tag 20261205s.
- **5 Dec 2026 — P155 DONE:** CLEAN-8 pure core (0 type errors, zero tolerance; total 810 → 779), `?v=20261205q_coretypes`; QA 197/197 (R11.1 15.0 ms after other apps were closed; 17–19 ms when the machine was busy, old-vs-new 28.1 vs 18.3 ms); sync tag 20261205r.
- **5 Dec 2026 — P154 DONE:** CLEAN-10 (unused vars 46 → 0, zero tolerance) + CLEAN-9 (`tools/coverage.js`, S5.25); QA 197/197; `?v=20261205o_cleancov`; sync tag 20261205p. First claude.ai skill upload run completed (29 skills).
- **P146 (5 Dec 2026) DONE** — MOD-8: part renderer selection became a data table `SIMIDE_PART_KEY_RULES` (src/03b3) + index; renderer entries without `match` (except display). Equivalent over 25,380 combinations; `tests_js/test_part_renderer_keys.js`; QA S5.19 extended; `?v=20261205b_mod8`; Drive tag 20261205b.
- **P145 (5 Dec 2026) DONE** — BUG-BASED: `b70` called `launch_dashboard_terminal_window(base_d, …)` with `base_d` undefined (NameError when the dashboard was opened with open_terminal); now `b00.SIMIDE_BASE_DIR`. New test `tests/test_bridge_undefined_names.py` (117 OK), full QA, Drive tag 20261205a.
- Request 144 (4 Dec 2026) — MOD-5 part renderer table, MOD-6 simide05Shared contract, MOD-7 bridge_parts Python modules; QA 188/188; sync tag 20261204e.
- Request 143 (4 Dec 2026) — MOD-4: src/05 split into 05b/05c (init called at the original location, locals via window.simide05Shared); sync tag 20261204d.
- Request 142 (4 Dec 2026) — MOD-3: src/03b split into 03b2/03b3/03b4 (no code change); sync tag 20261204c.
- Request 141 (4 Dec 2026) — MOD-2: src/02 split into 02c/02d/02e (no code change); sync tag 20261204b.
- Request 140 (4 Dec 2026) — tracker drift + QA S5.15–17, no __pycache__, bridge split into bridge_parts/; sync tag 20261204a.
- Request 139 (3 Dec 2026) — dot speed ∝ current; sync tag 20261203c.
- Request 138 (3 Dec 2026) — current dots flow in one direction; sync tag 20261203b.
- Request 137 (3 Dec 2026) — live effects in a real project (Groundtank 1 → 35 current paths); sync tag 20261203a.
- Request 136 (2 Dec 2026) — EMU-AVR8JS: real AVR binary in avr8js (Worker), automatic fallback, engine selector; sync tag 20261202q.
- Request 135 (2 Dec 2026) — TWIN-ALL: twin per MCU + UART link + virtual network; sync tag 20261202p.
- Request 134 (2 Dec 2026) — universal twin (Groundtank runs), fallback effects, prior art principle; sync tag 20261202o.
- Request 133 (2 Dec 2026) — live simulation effects on the Canvas from the firmware twin; sync tag 20261202n.
- Request 132 (2 Dec 2026) — BLE-FW-1 firmware twin: the BLE dashboard runs the real firmware logic; sync tag 20261202m.
- Request 131 (2 Dec 2026) — compile status in the project folder + Start Simulation progress panel; sync tag 20261202l.
- Request 130 (2 Dec 2026) — BLE dashboard buttons: default payload from firmware + ▶/⋮ buttons no longer cover; sync tag 20261202k.
- Request 129 (2 Dec 2026) — PROJ-FILE-1: `.sim` project file + macOS/Windows file association; sync tag 20261202j. Open: real double-click test in Finder/Windows.
- Request 128 (2 Dec 2026) — open project: Loading project placeholder, OS folder dialog (/sim/fs/pick_folder), no reload pause; sync tag 20261202i.
- Request 127 (2 Dec 2026) — UI-CSS-1 (49 offline CSS classes, QA S2.13 all arbitrary classes) + `docs/UI_UX_RULES.md`; sync tag 20261202h.
- Request 126 (2 Dec 2026) — Library Manager dialog covered (z-index) + English UI/Help in EPLAN style; sync tag 20261202g.
- Request 125 (2 Dec 2026) — LIB-2 Library Manager; sync tag 20261202f.
- Request 124 (2 Dec 2026) — TOOL-1: arduino-cli as the only compiler + one-click toolchain; sync tag 20261202e.
- Request 123 (2 Dec 2026) — LIB-1 option B: install libraries after confirmation; sync tag 20261202d.
- Request 122 (2 Dec 2026) — LIB-1 option A: library diagnosis on compile; sync tag 20261202c.
- Request 121 (2 Dec 2026) — clean auto-generate + Canvas → BLE; sync tag 20261202b.
- Request 120 (2 Dec 2026) — BLE dashboard in the Server tab; sync tag 20261202a.
- Request 119 (1 Dec 2026) — BLE-1 + 🎯 Main firmware; sync tag 20261201b.
- Request 118 (1 Dec 2026) — standalone ESP32 = main MCU, automatic build config, diagram generator; sync tag 20261201a.
- Request 117 (30 Nov 2026) — shared Skills/ + mandatory rules + S5.14; sync tag 20261130c; old zip archived.
- Request 116 (30 Nov 2026) — rollback guard (release_manifest.py, QA S5.13); sync tag 20261130b.
- Request 115 (30 Nov 2026) — 11 proposals approved → PLANNED (not yet worked on); sync tag 20261130a.
- Request 114 (29 Nov 2026) — review of another agent (CODE_MAP required, S5.12), CODE_INDEX rebuilt, write-back; sync tag 20261129c.
- Request 113 (29 Nov 2026) — 4 core principles in WORKING_METHOD §1, overlap tidied (documents only); sync tag 20261129b.
- Request 112 (29 Nov 2026) — user pattern analysis + 11 roadmap proposals §2-I (documents only); sync tag 20261129a.
- Request 111 (28 Nov 2026) — group popover after rectangle, group rotate option; QA 156/156; sync tag 20261128q.
- Request 108–110 (28 Nov 2026) — Select mode + shortcuts in Settings + Select/Pan buttons in the menubar; QA 156/156; sync tag 20261128p.
- Request 107 (28 Nov 2026) — multiselect + selection kept when the popover closes; QA 155/155; sync tag 20261128o.
- Request 106 (28 Nov 2026) — Wiring/Pages toggle follows the selected device; QA 154/154; sync tag 20261128n.
- Request 105 (28 Nov 2026) — Sub-assembly column in the ToC removed; QA 153/153; sync tag 20261128m.
- Request 104 (28 Nov 2026) — cover without Applied standards + double-click dialog; sub-assembly pages before back reports; QA 152/152; sync tag 20261128l.
- Request 103 (28 Nov 2026) — BENCH-1 Cover sheet; QA 151/151; sync tag 20261128k.
- Request 102 (28 Nov 2026) — IEC report page order + locked; QA 150/150; sync tag 20261128j.
- Request 101 (28 Nov 2026) — BENCH-9 + BENCH-10 + Generate from firmware; QA 149/149. **Re-synced 28 Nov 2026 (tag 20261128h):** the local Drive folder briefly reverted to P98 (device disk almost full, sync timeout); P99–P101 re-synced from the working copy, moved/obsolete files archived `_prev_20261128h_*` (tags e/f/g are not in the archive).
- Request 100 (28 Nov 2026) — folder structure audit, AI ignore files, Folder map; sync tag 20261128f.
- Request 99 (28 Nov 2026) — markdown tidied into docs/, Request/ archived; sync tag 20261128e.
- Request 98 (28 Nov 2026) — List of abbreviations + ERC-ABR-001 + Parts list fix + bridge toc_mode; QA 147/147; sync tag 20261128d.
- Request 97 (28 Nov 2026) — BENCH-6 -W cables + Cable list; QA 146/146; sync tag 20261128c.
- Request 96 (28 Nov 2026) — BENCH-12 partial (Parts list, Terminal diagram); QA 145/145; sync tag 20261128a.
- Request 95 (27 Nov 2026) — SIMIDE_ROADMAP_RESUME.html + generator + QA S5.8; sync tag 20261127ac.
- Request 94 (27 Nov 2026) — compact component popover; sync tag 20261127ab.
- Request 93 (27 Nov 2026) — dynamic QA --only + QA level rule; sync tag 20261127aa.
- Request 92 (27 Nov 2026) — Help without frame; sync tag 20261127z.
- Request 91 (27 Nov 2026) — Settings dialog, Help/gear, dialog/popover style, uniform menubar, docs/UI_STYLE_RULES.md; QA 143/143; sync tag 20261127x.
- Request 90 (27 Nov 2026) — UX-1…UX-10 applied, fix .hidden vs .pro-ico-lead; QA 143/143; sync tag 20261127w.
- Request 89 (27 Nov 2026) — UI/UX audit: UX-1…UX-10 in the roadmap (PENDING APPROVAL); sync tag 20261127v.
- Request 88 (27 Nov 2026) — single ERC button in the menubar; Start SimIDE.app launcher; sync tag 20261127t.
- Request 87 (27 Nov 2026) — QA uses the tidied project, 220 VAC back to -X2-MCC (user data archive _prev_20261127r_projects__*), 3 bugs fixed; sync tag 20261127s.
- Request 86 (27 Nov 2026) — code review of another agent P80–P85; Export menu fix; write-back completed; FU-10/FU-11; sync tag 20261127q.
- Request 80–85 (27 Nov 2026, another agent) — Universal Binary + auto clang, Export menu, UX-3 cancellation, IEC-SA2, UX-2 partial (reviewed in P86).
- Request 79 (27 Nov 2026) — docs/WORKING_METHOD.md created & indexed in Tier 1; skill P55 marked superseded by P78; sync tag 20261127p.
- Request 78 (27 Nov 2026) — branch labels, labels free of wires in the user project (archive _prev_20261127n_projects__*), docs/IEC_SCHEMATIC_RULES.md; sync tag 20261127n.
- Request 77 (27 Nov 2026) — numbering follows the ToC mode; user project per system; sync tag 20261127m.
- Request 76 (27 Nov 2026) — whole-project table of contents mode; user data in "system" mode (archive _prev_20261127l_projects__*); sync tag 20261127l.
- Request 75 (27 Nov 2026) — all pages A4 landscape, dense pages split, labels free of conductors; user data written to Drive (archive _prev_20261127j_projects__*); documents sync tag 20261127k.
- Request 74 (27 Nov 2026) — A4 landscape strip title block; user project replaced (archive _prev_20261127i_projects__workspace_tree.json); sync tag 20261127i.
- Request 73 (27 Nov 2026) — ISO 7200/EPLAN title block; user project template replaced (archive _prev_20261127h_projects__workspace_tree.json); sync tag 20261127h.
- Request 72 (27 Nov 2026) — project ToC at project level; QA R31.2; sync tag 20261127g.
- Request 71 (27 Nov 2026) — table of contents scope system/project; QA R31.2; sync tag 20261127f.
- 27 Nov 2026 — Roadmap restructured (Rev 29): Phase Map F1–F8, items hidden in the history moved to the table (FU-*, VER-*, REL-*, IEC-TERM, IEC-TB); documents only, static QA green; sync tag 20261127e.
- Request 70 (27 Nov 2026) — user project tidied + uniform scale Fit; data written to Drive projects/ (archive _prev_20261127c_projects__*); QA R31.3; sync tag 20261127d.
- Request 69 (27 Nov 2026) — project ToC + annotations as obstacles + System (=) terminology; QA R31.2; sync tag 20261127b. Next: Auto-Arrange & tidy the entire user project (P70).
- Request 68 (27 Nov 2026) — BENCH-2/4/5/7 applied (src/03k); QA R31.1; sync tag 20261127a. Open: multi-node ToC, annotations as obstacles.
- Request 67 (26 Nov 2026) — Rotate label + EPLAN/ELCAD benchmark (BENCH-1..12 PENDING APPROVAL); QA R30.10; sync tag 20261126l.
- Request 66 (26 Nov 2026) — select-all effect on the canvas fixed (WebKit prefix + JS guard); QA S2.10; sync tag 20261126k. Not yet tested in SimIDE.app.
- Request 65 (26 Nov 2026) — interruption point labels can be dragged; QA R30.10; sync tag 20261126j.
- Request 64 (26 Nov 2026) — Conductor Style: interruption point label shape + lead-out; QA R30.9; sync tag 20261126i. Open: lead-out per label.
- Request 63 (26 Nov 2026) — IEC-SA1..SA5 applied + mandatory IEC tag; QA R30.8; sync tag 20261126h. Open: the term "sub-assembly" vs EPLAN/IEC (awaiting user choice), example interfaces relay_pumps/btn_panel (ERC-SUB-001).
- Request 62 (26 Nov 2026) — menu bar button size/gap matched to other macOS apps (32×28, icon 18, gap 8, Row 1 ≥ 38 px); QA S2.9; sync tag 20261126d.
- Request 61 (26 Nov 2026) — Windows showed the Edge fallback (pywebview failing intermittently, no log); now logged + retried; Row 1 = title bar verified in a VM. QA 135 PASS · 0 FAIL · 0 WARN · 0 SKIP.
- Request 60 (26 Nov 2026) — launcher installs Python automatically (Win x64 / macOS); the Windows menu bar = title bar via a C# hook (no Not Responding), tested in a Windows ARM64 VM. QA 135 PASS · 0 FAIL · 0 WARN · 0 SKIP; S2.8.
- Request 59 (25 Nov 2026) — audit of P57/P58 by another agent: the menu bar now merges with the native macOS window title bar (transparent full-size title bar, traffic light metrics, drag/zoom); CODE_INDEX + banner fixed. QA 134 PASS · 0 FAIL · 0 WARN · 0 SKIP; S2.7.
- Request 57 (25 Nov 2026) — 2-Row ECAD Menu Bar: Open Project & Save (SVG folder/floppy icons + dirty dot) + Undo/Redo + ERC..Help (`?`) in Row 1 merged with the macOS/Windows window controls (`simide_desktop.py`); the SimIDE logo stays in Row 2 beside Canvas; `R30.6` PASS (**132 PASS**, `?v=20261125l_menubar_2row`, `docs/CODE_INDEX.md` rebuilt via `build_code_index.js`).
- Request 56 (25 Nov 2026) — sub-assembly pages = regular pages (paper, project number P.4/P.5 groundtank, title, PDF tree). QA 131 PASS · 0 FAIL · 0 WARN · 0 SKIP; R30.5.
- Request 55 (25 Nov 2026) — conductor of a labelled pin runs in line through the label (0 under the label); bridge backlog 128 (app not half-loaded). QA 130 PASS · 0 FAIL · 0 WARN · 0 SKIP; bridge 51/51.
- Request 54 (25 Nov 2026) — interruption point labels became router obstacles; labels do not overlap devices; Auto-Arrange only on the active page + stable after Fit. Remaining P54-RES in the roadmap. QA 130 PASS · 0 FAIL · 0 WARN · 0 SKIP; R30.4.
- Request 53 (25 Nov 2026) — conductor route Lock (conductor popup + padlock on the canvas), Auto-Arrange keeps routes + their end parts; manual routes & locks stored in diagram.json. QA 129 PASS · 0 FAIL · 0 WARN · 0 SKIP; R30.3.
- Request 52 (25 Nov 2026) — IEC conductor routing (4 mm grid, channels, fan-in, jog, spacing fixes, space per gap) + Conductor Style (IEC/Custom, ⋮ menu, `diagram.json`) + canvas = print palette. Main Circuit groundtank: 0 tight/stacked/4-way/crossing. QA 128 PASS · 0 FAIL · 0 WARN · 0 SKIP; R30.2.
- Request 51 (25 Nov 2026) — project folder contains only user files: default `SimIDE/projects` (flat), `server_workspace/` + `exports_pdf/` + `logs_sim/` inside the project (Drive: moved, archive `_prev_20261125f_*`), old projects still open, Recent without missing folders, tests do not touch `~/.simide`; schematic Auto-Arrange: corridors widened according to wire count + Fit frame (P49/P50 regression: wires crossing -B2). QA 127 PASS · 0 FAIL · 0 WARN · 0 SKIP; bridge 50/50; R30.1.
- Request 50 (25 Nov 2026) — schematic symbol text rules: box from text, part image measured & fitted, no overlapping text (0/179); rules in the skill (rule 13) + `docs/CAD_LAYOUT_AND_SUBASSEMBLY.md`; QA R29.3; QA 126/0/0/0. Drive `_prev_20261125d_*`.
- Request 49 (25 Nov 2026) — IEC/ISO 3098 text (3.5/2.5/min 1.8 mm) + 4 mm symbol grid + page fit check; 41 offline part images (38 `@wokwi/elements` MIT + 3 made by SimIDE, approved by the user: "Approve and sync"); pin table = Wokwi; Help = part library (77 parts, auto-synced). Drive `_prev_20261125d_*`.
- Request 48 (25 Nov 2026) — audit: actual QA 122/1 (stale CODE_INDEX) behind the banner of 123; external project bridge fix (save to the active project folder, Open only SimIDE project folders); viewport Properties (⚙ / right click) + UX-1; page background colour (canvas/PDF/print) + title block follow the Paper look. QA 124 PASS · 0 FAIL · 0 WARN · 0 SKIP (74.5 s; median tick 10 ms); bridge 49/49. Drive `_prev_20261125c_*`.
- Request 46 (24 Nov 2026) — **External Project Folder (`A-PROJ`)** & **Wokwi-style Help Page**: support for standalone project folders outside SimIDE (`simide_bridge.py`, `simide_desktop.py`, `#projectManagerModal`), offline 2-column Help page with 8 chapters + `.json`/`.ini`/`.toml` references, bundle `simide_studio.html` rebuilt (`?v=20261125b_hw_docs_full59`), `tests/test_bridge.py` 48/48 OK, +QA `R28.1` PASS in headless Chromium (**123 PASS · 0 FAIL · 0 WARN · 0 SKIP**).
- Request 45 (24 Nov 2026) — **Package A5 (Universal Bridge)** & QA tightening: all Groundtank constants moved from `simide_bridge.py` to `assets/examples/groundtank/cluster_profile.json` via `load_cluster_profile()` (empty neutral when absent), `S2.6` tightened, `S5.9` & `R27.1`–`R27.3` strengthened, `tests/test_bridge.py` gained `TestClusterProfileUniversalA5` (47/47 OK), and `SIMIDE_ROADMAP_RESUME.md` updated (`A5` DONE). QA Gate v2: **121 PASS · 0 FAIL · 0 WARN · 0 SKIP** (`20261124d_conn_hl_layout`).
- Request 44 (24 Nov 2026) — Added QA tests `S2.6` (Universal Bridge), `S5.9` (`SIMIDE_ROADMAP_RESUME.md` Protocol), `R27.1` (Cursor-Centered Zoom Sizer + Transform Plane), `R27.2` (Wire Router 0 NaN & `pointer-events: stroke`), and `R27.3` (Sub-Assembly Drill-Down & pin sync to the parent part) in `run_full_simide_qa.js` and `qa/simide_runtime_suites.js`. `R27.1`–`R27.3` verified PASS in headless Chromium; QA Gate v2 status: **121 PASS · 0 FAIL · 0 WARN · 0 SKIP** (`20261124d_conn_hl_layout`).
- Request 43 (24 Nov 2026) — Lowered `#schemBottomFloatingBar` flush to the canvas bottom (`bottom: 6px`), dynamic height limit for `#floatingThreeDotMenu` so it does not cut off the Pages bar, added the **Connection Highlight** toggle (`#menuBtnConnectionHighlight`, persistent in `localStorage`) to highlight related wires/parts and their endpoints when selected, plus runtime QA test `R26.1` (Request 41–43). Cache-buster `20261124d_conn_hl_layout`.
- Request 42 (24 Nov 2026) — **ERC Focus Highlight** (`src/01`, `03b`, `03c`, `03e`, `03g`): clicking a Check run message (`[E]`/`[W]`/`[I]`) or an `[ERR]` open-circuit card highlights the target pin (pulsing ring + badge), the related wire (severity glow + ERC code pill), and its end part while dimming unrelated wires & parts (including the `simideErcPinMatches` fix that extracts `.name` from the `resolveCanonicalPinForPart` object). Cache-buster `20261124c_erc_pin_match`.
- Request 41 (24 Nov 2026) — Fixed the toolbar ERC badge (`#btnLiveErcCheck`) in `src/03e_canvas_erc_crossprobe.js` separating `faultCount` vs `warnCount` so 0 faults + warnings show yellow/amber `⚠️ ERC: N Warnings`. Cache-buster `20261124a_erc_warn_badge`.
- Request 40 (23 Nov 2026) — Delete protection for Wiring-derived pages (`isWiringDerivedSchematicPart`, `getWiringDerivedPartsOnPage`, `canDeleteSchematicPage`, `deleteSchematicPage` in `src/02` + disabled `🗑️` button state in `03h` & `05`, without a regenerate button) and added the `🖼️ + Add viewport` action (`add-viewport`) to the `⋮` menu of every Schematic Tree page row (`src/03h`). Cache-buster `20261123b_page_guard_vp`, bundle + `CODE_INDEX.md` rebuilt, protection unit tests passed, +QA `R25.2` (and `R25.1` updated to 10 actions). Drive `_prev_20261123b_*`.
- Request 39 (23 Nov 2026) — UX revision in stages 1–3: new sidebar tab `Pages`, separation of sub-tabs `Schematic Tree` | `Page Navigator` (`switchPagesSubTab`), and a three-dot menu `⋮` on every Schematic Tree page row containing all 9 Page Navigator actions (`03h`). Cache-buster `20261123a_pages_tab`, bundle + `CODE_INDEX.md` rebuilt, +QA `R25.1`.
- Request 38 (22 Nov 2026) — page frame: move + proportional resize (`frameAdjust`), Fit / Reset; paper, frame, title block and text size uniform in print (annotative text), only the drawing changes size; A2 title block back to 180 mm. QA 113/0/0/0; Node +2; R24.1. Commit `906bb96`+; Drive `_prev_20261122d_*`.
- Request 37 (22 Nov 2026) — blank parts in Wiring mode (38 sub-assembly parts): offline SVG images of pushbutton/LED/buzzer/resistor/relay; preview approved by the user ("Agree, sync"); QA 112/0/0/0. Drive `_prev_20261122c_*`.
- Request 36 (22 Nov 2026) — Save button + Ctrl/Cmd+S + Saved / Save • / Read-only indicator; QA 110/0/0/0. Drive `_prev_20261122b_*`.
- Request 35 (22 Nov 2026) — Package A: page = sheet (src/03j), safe persistence (rev/.bak/409), layout → page migration, paper per page, Wiring viewport, Pages | Wiring, Paper Layout removed. A0–A4 + UI DONE (A5 not yet); QA 109/0/0/0; bridge 44; Node 7 new. Drive `_prev_20261122a_*`.
- Request 34 (21 Nov 2026) — QA report banner + Chapter 1/Chapter 3 of the log updated; static QA checks S5.7 + S5.8 (proven to catch old documents); skill rule §5.4. QA 101/0/0/0. Drive `_prev_20261121i_*`.
- Request 33 (21 Nov 2026) — two-column Title block properties popup (Attribute | Value); Properties button, double-click title block, from the editor; values only in the popup. 4 tasks DONE; QA 99/0/0/0. Drive `_prev_20261121h_*`.
- Request 32 (21 Nov 2026) — global title block template library (`assets/title_blocks`, `/sim/title_blocks`) + Pick All/Rect/Text/Attr filter + click again = item underneath; R10.1 strengthened. 5 tasks DONE; QA 96/0/0/0; bridge 38. Drive `_prev_20261121g_*`.
- Request 31 (21 Nov 2026) — title block editor (`src/03i`): project template in mm (rect/text/attribute + alignment, own attributes), one drawer for frame, Paper Layout and PDF, dialog editor; bridge `_sanitize_title_block_template`. 4 tasks DONE; QA 94/0/0/0; Node 8 new, bridge 36. Drive `_prev_20261121f_*`.
- Request 30 (21 Nov 2026) — Phase 1B Page = Sheet: title block single source (src/03g, bridge `_sanitize_title_block`), PDF / print / layout directly from the page without a layout (`fitFrame`, 5 mm margin), sample defaults removed (S2.4). 5 tasks DONE; QA 89/0/0/0; Node 11+9+21+16+31, bridge 34. Drive `_prev_20261121e_*`. P29 re-verified before starting.
- Request 29 (21 Nov 2026) — Schematic Tree T1–T3 (`src/03h`, bridge `_sanitize_schematic_tree`): tree project > group > node > page, groups + drag & drop, project-wide page numbers, PDF/BOM per scope with nested bookmarks. 6 tasks DONE; QA 82/0/0/0; Node 9+21+7+16+31, bridge 32. Drive `_prev_20261121d_*`. Note: there are no cross-node conductors, so "cross-node xref" = project-wide numbering.
- Request 28 (21 Nov 2026) — resume protocol (`CLAUDE.md`, `AGENTS.md`, this checkpoint, QA S5.6) + Phase 1 EPLAN-style pages (`src/03g`: frame, `/page.column`, jump to counterpart, PageUp/PageDown, page navigator, clickable Check run messages, viewport locked to page, PDF of all pages). 7 tasks DONE; QA 74/0/0/0; commits `68ac517` + `e3069dc`; Drive `_prev_20261121a_*` + `_prev_20261121b_*` (sha256 verified). When interrupted at task 6 (usage limit), task 6 was re-verified before continuing. Next (awaiting user): Phase 2 — device representation (option A) + contact image.
- Request 27 (20 Nov 2026) — model state machine aligned with the firmware; QA 67/0/0/0; commit `2ee2ef4`; Drive `_prev_20261120g_*`.

## Checkpoint Batch 52 (historical) (`20261125b_hw_docs_full59`, 2026-11-25 00:55 UTC)
- **Active Release Version:** `v=20261125b_hw_docs_full59` (`simide_studio.html`: `2,949,268 bytes`, `sha256=ebd27bcde372`).
- **QA Status:** **123 PASS · 0 FAIL · 0 WARN · 0 SKIP** (`R28.2` Supported Hardware Catalog & Part Reference Docs PASS in headless Chromium).
- **Files Updated & Synced to Drive:** `simide_studio_modular.html`, `simide_studio.html`, `src/03d_canvas_component_popovers.js`, `src/05_project_tree_and_node_bundle.js`, `qa/simide_runtime_suites.js`, `docs/CODE_INDEX.md`, `docs/QA_AUDIT_REPORT.md`, `SIMIDE_ROADMAP_RESUME.md`, `docs/SIMIDE_TASK_PROGRESS.md`, `docs/SIMIDE_CONVERSATION_AND_CONTEXT_LOG.md`, `SIMIDE_WORK_CHECKPOINT.md`.

- **Checkpoint Update (`20261125b_hw_docs_full59`, 2026-11-25 01:00 UTC):** `simide_studio.html` (`2,972,640 bytes`, `sha256=22bdc0742439`) with **59/59** Part Reference Docs coverage + dedicated `.ino` examples (0 fallbacks, **123 PASS · 0 FAIL · 0 WARN · 0 SKIP**).

## Checkpoint Batch 63 / Request 58 (`v=20261125m_os_native_titlebar`, 2026-11-25)
- **Status:** Completed & synced to Google Drive.
- **Bundle Version:** `v=20261125m_os_native_titlebar` (`sha256=8c0b4bc721eb`, 19 modules, 51,245 lines).
- **QA:** **133 PASS · 0 FAIL · 0 WARN · 0 SKIP** (`R30.7` passed on live Chromium, 0 severe errors).
- **Drive Archive:** 10 old files moved to `logs_sim_archive/_prev_20261125m_*`.

- **5 Dec 2026 — P147 CLEAN-4 pilot DONE:** `tools/build_esm_modules.py`, `src/modules/trace_bus.mjs` → `src/04a_esm_modules.gen.js`, QA S5.23, lint/typecheck for `.mjs`; QA 192/192 (`?v=20261205f_clean4`), Drive tag `20261205f`. Next: CLEAN-3b / CLEAN-4b / CLEAN-5 `PENDING APPROVAL`.

- **5 Dec 2026 — P148 IN PROGRESS:** CLEAN-3b (remaining functions >300 lines) → CLEAN-4b (other ESM + window.X ratchet) → CLEAN-5 conditional. Starting CLEAN-3b.
- **5 Dec 2026 — P148 CLEAN-3b + CLEAN-4b DONE:** QA 192/192 (`?v=20261205g_clean4b`), identical output (two bridges + token). Drive tag `20261205h`. Next: CLEAN-5 `IN PROGRESS`.
- **5 Dec 2026 — P150 DONE:** CLEAN-6b stage 1 (3 pure core modules), `?v=20261205k_clean6b`. Next: CLEAN-6b stage 2 (firmware_pin_usage, scenario_runner, schematic_pages, design_export, trace_bus).
- **5 Dec 2026 — P151 DONE:** CLEAN-6b stage 2 (5 pure core modules), automatic sync of the personal skill, `?v=20261205l_clean6b2`. Next: CLEAN-6b on legacy `src/` files when touched; CLEAN-5b still PENDING APPROVAL.
- **5 Dec 2026 — P152 DONE:** `clean-code` skill, 6 clean-code gaps in the roadmap (Rev 116), `?v=20261205m_cleancode`. No task IN PROGRESS; CLEAN-5b/7/8/9/10 await approval.
- **5 Dec 2026 — P153 DONE:** SKILL-SYNC option A + C (claude.ai upload queue, Chrome procedure), `?v=20261205n_skillsync`. First upload run C not yet done (27 skills in the queue, needs the user's "yes").
- **5 Dec 2026 — P149 DONE:** CLEAN-6 clean-code rules (readability), mechanical splitting reverted, `trace_bus` concept example; `?v=20261205j_clean6`. Next: CLEAN-6b incrementally, CLEAN-5b `PENDING APPROVAL`.
- **5 Dec 2026 — P148 DONE:** CLEAN-3b, CLEAN-4b, CLEAN-5 stage 1. QA 194/194 (`?v=20261205h_clean5`), Drive tag `20261205i`. Next proposal: CLEAN-5b `PENDING APPROVAL`. No task IN PROGRESS.
