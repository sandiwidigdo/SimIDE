# SimIDE — Working Method (How Agents Think & Work)

> Required reading for every agent (Claude Code, Codex, Cursor, Gemini, …) after `AGENTS.md` (the single rule source; `CLAUDE.md` / `GEMINI.md` only point to it).
> This document does **not** repeat technical rules: code rules → skill `simide-engineering-guardrails`; drawing rules →
> `docs/IEC_SCHEMATIC_RULES.md`; UI rules → `docs/UI_STYLE_RULES.md`; resuming work → Resume Protocol in `AGENTS.md` §2;
> plans → `SIMIDE_ROADMAP_RESUME.md`.
> §1 = **what** is built (core principles from the user, P113). §2–§7 = **how** agents work (distilled from Request 51–113).
> When the way of working changes, update this file in the same session. Each thing is written in one place; other sections refer to it.

---

## 1. The Four Core SimIDE Principles (from the user — the compass for every feature)

Every request, design, and proposal is tested against these four questions. If a feature fails any of them, adjust it or do not build it.

### 1.1 Real industry standards, zero gimmicks — "If it isn't IEC/EPLAN, throw it out"
- The benchmark = real factory schematics (Bühler/EPLAN and Satisloh/ELCAD benchmarks, P67), not taste.
- Not required by a standard → remove it (Applied standards on the P104 Cover, the Sub-assembly column in the P105 ToC).
  Required by a standard → enforce it and **lock** it if the user must not change it (IEC 61355 order P102); the rest goes through Check run.
- **Strict ban on invented data:** part number, rated data, abbreviations, cable cross-section, terminal number, =/+ codes, owner, approved.
  Anything unknown is written as "—"; only the user fills it in.
- If a user request does not match the standard: adjust it and explain why. Say so when a standard reference is a working interpretation not yet matched against the official text.
- *Test:* "Does this element exist in a real IEC/EPLAN factory schematic? Is there any data that does not come from the user or from a real source?"

### 1.2 Professional CAD muscle memory (AutoCAD + EPLAN)
- Interaction must feel natural to a panel engineer: cursor-centered zoom, Window marquee (left→right) vs Crossing (right→left),
  the popover `×` does not clear the selection, `Esc` returns to Pan, in-place vs center-point group rotation (P107–P111), double-click to edit in place (title block, cover P104).
- Objects of the same kind are treated the same (group = one device P107; Wiring ↔ Pages two-way P106; Select ↔ Pan P110).
- No dead ends: every gesture leaves an action surface (group popover after a rectangle P111); a group action = one undo.
- Existing features the user knows must not disappear; if one disappears, restore it (P106).
- *Test:* "Would an AutoCAD/EPLAN engineer guess how to use this without reading Help?"

### 1.3 One entry point & non-destructive automation
- One place per function: one ERC button (P88), one `Export ▾` menu (P82), one `⚙ Settings` (P91), one renderer (Canvas = Paper = PDF).
  A setting may be reachable directly in place **and** in Settings, but the data is single (cover P104).
- Debatable behavior becomes a Settings option with a safe default (shortcut P109, group rotation P111).
- Automation pulls real facts (firmware, title block) with a **preview** and **does not overwrite manual edits** (Generate from firmware P101).
- *Test:* "Is there already another place for this function? Could this automation overwrite the user's work without a preview?"

### 1.4 High density, 100% offline, quality discipline
- Dense, uniform UI: menubar 28 px / gap 8 px, icon-only buttons (`docs/UI_STYLE_RULES.md`); controls appear only in the mode where they apply (mode-scoped popover, Move to page only in Pages P94).
- 100% offline and easy to install: no CDN; Universal Binary, auto-install of `clang` / Python (P80–P81, P60).
- Quality without slowing iteration: QA matched to scope, including `--only` (§2.5).
- *Test:* "Does this add space/clicks unnecessarily? Does it need the internet? Is there a test that guards it?"

## 2. Agent Working Principles

1. **Evidence, not claims.** "Done" only after verification: file changed, tests pass, hash matches, display checked. State plainly what has not been tested (e.g. the WebKit desktop app, clean Windows/Mac machines).
2. **User data is safe.** Work on a copy; record the sha256 of Drive files before starting; before writing back make sure the hash has not changed; archive `logs_sim_archive/_prev_<tag>_…`. Data content: §1.1.
3. **Universal.** Rules, symbols, tags and behavior are chosen by part **type / attribute**, never by example project IDs (`mcu1`, `relay_pumps`, …).
4. **Root cause & no regressions.** Find the cause (not the symptom), fix it in the modular source code, add a regression test — for canvas interaction use **real mouse/keyboard events**, not just calling functions (P108) — and record it in the skill's anti-regression list. Manual cleanup of data is only a complement.
5. **QA matched to scope (P93).** Choose the QA level from what can break:
   | Type of change | Required QA |
   |---|---|
   | **Documentation only** — root `*.md`, `docs/`, `Skills/`, `.claude/skills/`, `LICENSE`/`NOTICE`, generated roadmap HTML / skills zip / release manifest (P184) | `node run_full_simide_qa.js --docs-only` (static + unit checks + guard D1; runtime suites run in CI before the merge) |
   | Data only (user project files) | check what is affected + `--static-only` |
   | **CSS / appearance only** — no JS, no HTML id / structure read by code | `node run_full_simide_qa.js --only=<suite>` (static + the runtime suites that touch that element, e.g. `--only=R30.6` for the menubar) |
   | JS, HTML structure, bridge, parser | full `node run_full_simide_qa.js` (exit 0) |
   | **Before the last Drive sync in a session** if code has changed since the last full QA | full QA once (safety net) |
   When in doubt which type it is → full QA. `--only` prints "SCOPED GREEN — not a final gate".
6. **Single source of truth.** Every idea, decision, finding, or cancellation is written immediately in the same session: log (Request N), progress (batch), checkpoint, roadmap (Rev N), docs, skill. Ideas not worked on go into the roadmap table (not only in the history).
7. **Prior art first (open-source), then build it yourself (P134, from the user).** Before designing a big feature or a new engine (emulator, solver, renderer, file format, protocol), **first look for open-source projects that have already achieved the same goal**, then choose one: (a) **use** it as an offline vendor library, (b) **adapt** its idea, or (c) **build it yourself**. The reason for the choice is recorded in the roadmap / log. Requirements:
   - **Compatible license:** MIT/BSD/Apache may be vendored. GPL/AGPL only as a design reference or separate process, unless the user decides otherwise.
   - **Can run 100% offline**, per §1.4.
   - **Still maintained.**
   - **License and feature claims checked against the original repository**, not third-party summaries.
   - **Survey results are saved** in `docs/OPEN_SOURCE_PRIOR_ART.md` (project, license, what was used/imitated, date checked).
   If nothing fits, record "searched, nothing suitable" and then build it yourself.
8. **Communication.** Indonesian; start with the answer; offer choices only for decisions that belong to the user (with a recommendation); report important things not asked for (e.g. rule conflicts, related bugs); every final report includes a Notion write-back block (Notion unavailable → draft, unknown fields left blank).

## 3. Standard Workflow per Request

1. **Orientation:** read the checkpoint; if resuming, re-verify the last task (file, tests, hash) before continuing.
2. **Drift check:** compare the working copy with Drive (other agents may edit). If different → merge, do not overwrite.
3. **Analysis:** test the request against §1; check the `Skills/README.md` index for proven approaches; related code (`docs/CODE_MAP.md`, grep symbols), sample data. Reproduce the problem in the browser if it concerns appearance.
4. **Design small & precise:** one geometry function shared by the drawing **and** the router obstacle / check (e.g. `simideIpLabelLayout`, `simideConductorAnnotRects`).
5. **Modular implementation:** edit `src/*` / `simide_studio_modular.html`, `python3 tools/version.py --stamp` (`?v=` from the content hash), `python3 build_simide_bundle.py`, `node tools/build_code_index.js`.
6. **Visual verification:** run the bridge on a copy (`--control-port`), check in the built-in browser with screenshot/zoom.
7. **Tests:** unit (`tests_js/`, `tests/`), new/updated runtime suite (§2.4); QA per §2.5.
8. **Write-back:** log, progress + QA banner (S5.7), ARCHITECTURE §, **CODE_MAP (§2 data shapes, §4 feature/symbol table, §5 Check run codes)**, CAD/IEC/UI docs, anti-regression skill, **shared skills `Skills/` (successful feature / new fix method — `Skills/README.md`, `tools/build_skills_bundle.py`)**, CLAUDE/AGENTS/GEMINI P range, roadmap (Rev) + `python3 tools/build_roadmap_html.py`, checkpoint.
9. **Drive sync:** QA green → `python3 tools/release_manifest.py --write` (rollback guard P116: record Request N + sha256 in the project **and** on this computer, outside Drive) → local commit → `sync_drive.py` with a new tag (check the archive tag is unused) → verify sha256.
10. **Report:** §7.

## 4. Methods per Type of Work

### 4.1 IEC schematic features (P52–P78)
- Translate the request into a standard rule → write the rule in `docs/IEC_SCHEMATIC_RULES.md`.
- Every drawn element (label, annotation, contact mirror) also becomes an **obstacle** for the router/Auto-Arrange with the same geometry.
- Annotative text grows with the frame scale → text layout must account for scale (`simideSymbolTextScale`).
- Project-wide choices (ToC, numbering, paper, title block) are stored in `workspace_tree.json` and applied to **all** systems, not just the open one.

### 4.2 Tidying a user project (P70, P75, P78)
1. Copy `projects/` from Drive + record sha256.
2. Split pages by function (like the benchmark) → Auto-Arrange each page.
3. If Auto-Arrange spreads devices out (small print scale) → tighten positions & **lock** devices.
4. Fit with **one scale per system**; print target ≥ ~75 %, otherwise → split pages further.
5. Scan: stacked conductors = 0, devices outside the frame/overlapping = 0, **label vs ALL conductors** (including those of its own pin) = 0.
6. Overlapping labels → find the nearest empty grid position (shift, branch with a T-junction if the pin is also wired).
7. Save in the app, check file contents (rev, title, scale), check the Drive hash, archive, write, verify.

### 4.3 Desktop & OS (P59–P62, P66)
- The macOS app = WKWebView (WebKit), not Chromium: CSS/JS must be WebKit-compatible (e.g. `-webkit-user-select`).
- Windows: window hooks in C# (`NativeWindow`), not Python WNDPROC; window commands via `PostMessage`; Python x64 on Windows ARM64.
- Failures must not be silent: log + retry before fallback.
- Test in a VM (Parallels) if needed; close unused SimIDE windows while testing.

### 4.4 Benchmark analysis (P67)
- Download PDFs via the Drive connector → render pages to PNG (PDFKit/Swift if poppler is absent) → read representative pages (cover, table of contents, power circuit, control, PLC, reports).
- Compare features: "already exists" vs "does not exist yet" → `BENCH-n` items in the roadmap (`PENDING APPROVAL`), priority P1/P2/P3.

### 4.5 Terminology (P63, P69, P73)
- Check EPLAN/IEC terms; change only the **display label**, data/IDs stay (`node_*`, `sub_schematic`) so old projects remain safe.
- If one word has two meanings (IoT node vs document system), separate the contexts; do not replace blindly.

### 4.6 Document audit (P78 review, P113)
- Check the order (log Chapter 2), the "In progress" status in the checkpoint, batch completeness per Request, conflicts between anti-regression rules (e.g. P55 vs P78), and **overlap** between documents/sections (one thing in one place, the others refer to it).

### 4.7 Feature proposals (P112)
- Derive proposals from §1, check the roadmap so as not to duplicate existing or rejected items (roadmap §4), and check code via `docs/CODE_MAP.md` §4 → `docs/CODE_INDEX.md` (mandatory rule in `CODE_MAP.md` §1) for real gaps with `file:function` evidence, so as not to propose features that already exist.
- Write as a `PENDING APPROVAL` item with priority, estimate, and the §1 principles followed; give one recommended order.

### 4.8 Clean code (P149)
**Clean code rules (P149 CLEAN-6, reference of top-tier team practice):** the main measure is *how hard it is to understand*, not length.
- Lint gate (`node tools/lint.js`, ratchet: old findings in the baseline may only go down, new code must pass): *cognitive complexity* ≤ 15 per function (`tools/eslint_rules/cognitive_complexity.js`, SonarSource specification, offline), nesting depth ≤ 4, parameters ≤ 5, hard limit 300 lines. Functions > 80 lines are only a **warning** (`--warnings`).
- Split by **nameable concept** (`findDePins`, `missingFlushMessage`), not by line count. Explicit helper interfaces: few parameters, returning a result. A *parameter object* only when its contents are one concept that is only read (e.g. the 7-field popover context).
- **Forbidden** (mechanical-splitting anti-patterns, reverted in P149): a `ctx` object holding many of the caller's local variables mutated together (*data clump* + hidden ordering coupling), `a0…a10` wrappers, meaningless names (`…More`, `…Passes`, `…Part2`).
- **Layers:** pure core `src/modules/*.mjs` (data in → data out) → UI (`src/0x` DOM) → I/O (bridge, storage). The core must not touch DOM/`window`/storage/`fetch` (lint `no-restricted-globals`, never goes into the baseline). New pure code goes into `src/modules/`, with no new `window.X` globals.
- **Randomized comparator:** `tools/refactor/fuzz_equiv.mjs` (random nested input from a key list) or a targeted generator for special structures; at least tens of thousands of cases, 0 differing, plus module unit tests.
- **Large parsers/analysers:** split into named passes that return a result + one model object; for parsers add mutation fuzzing over real files (delete/duplicate/insert fragments); draw random values once and share them between the old and new code (P151).
- **Safety net first:** refactor a function only when there is a behavior test or an old-vs-new comparator (e.g. `trace_bus`: 162 identical cases). Move incrementally (*strangler fig*), not as one big rewrite.

## 5. Lessons from Issues Already Resolved

| Issue | Root cause | Lesson / working rule |
|---|---|---|
| Wire strikes through label text (P55 → P78) | The old rule made the wire of a labelled pin pass straight through the label | An old rule can be wrong against the standard — when the standard is re-checked, mark the old rule "superseded" |
| Label scan found no real cases (P75) | The scan excluded the conductors of the pin itself | The check must be as strict as the rule ("ALL conductors") |
| Tag `-K1-Q1` overwrote the header text (P68) | Text grew with annotative scale, position did not | Text layout accounts for scale; lower bound of scale 1 to be safe |
| A4 had to be printed at 41 % (P75) | Auto-Arrange spread relays vertically | Measure the needed scale per page; tighten + lock, or split the page |
| "Select all" effect while dragging (P66) | WebKit only knows `-webkit-user-select` | Test assumptions across browser engines; the agent's test browser ≠ the desktop app |
| Windows "Not Responding" (P60) | Python WNDPROC blocks | Window logic in native code (C#), communicate via `PostMessage` |
| Restore size grew by 31 px (P60) | Double non-client calculation | Test repeated cycles (maximize/restore several times) |
| Silent Edge fallback (P61) | Error swallowed | Always log + retry, report the cause |
| File names with spaces truncated during sync | `git diff` without `-z` | File scripts must always be safe for spaces/Unicode |
| Roadmap changed on Drive by another agent | Multiple agents in the same folder | Check drift before writing; merge, use a new archive tag |
| Tests failed after the template changed (P73/P74) | Tests used geometry constants (30 mm, point 140,25) | Tests refer to default values from the code, not fixed numbers |
| ToC did not move in the tree (P76) | Tree was not redrawn; the numbering model has its own index | Every page-structure change → redraw the tree; all indexes must recognize the new attribute |
| ToC only in one system (P76) | Choice was per page, not per project | Project-level document choices are stored & applied project-wide |
| Project name written in the SYSTEM column (P72 → P73) | Misinterpretation of a title block field | PROJECT ≠ SYSTEM (=); project pages: `=` empty |
| Symbol rule tied to example ID (P63) | Old code used `pid === "mcu1"` | Always type-based; test with a universal project |
| Save-conflict dialog (P75) | Several consecutive saves on a copy | After automation, reload from disk and then check the file contents |
| Rectangle also panned the canvas (P107 → P108) | The test called the selection function, not a mouse drag; the pan handler was not visible | Test interaction with real events (§2.4) |
| Selection test failed randomly (P111) | Canvas tab hidden → viewport 0 px | DOM-geometry-based tests open the Canvas tab first |
| Drive rolled back whole to P98 undetected by QA (28 Nov) | The old snapshot was self-consistent; QA had no comparator | Release manifest outside Drive + QA S5.13 (P116) |
| Device could fall onto Cover/ToC (P112) | Page fallback = `pages[0]`, since P102 report pages are at the front | Every change to page order/type → check all code that uses "first page" |

## 6. Anti-Patterns (Don't)

- Reporting "done" without tests, or without stating what was not tested.
- Writing to user data without a copy, hash check, and archive.
- Filling in technical data the user did not provide (§1.1).
- Adding elements/columns/text the standard does not demand, or a second entry point for an existing function (§1.1, §1.3).
- Running full QA for a data-only revision (wasteful of tokens) — or skipping full QA after changing code.
- Keeping ideas only in the history/conversation (they must go into the roadmap table).
- Changing data IDs/keys when changing display terminology.
- Letting two anti-regression rules contradict each other.

## 7. Final Report Checklist

- [ ] Answer/result in the first sentence.
- [ ] What changed (code / user data / documents) + archive location.
- [ ] QA status (full / scoped) and what has not been verified.
- [ ] Remaining decisions (one question with a recommendation).
- [ ] Notion write-back block (draft; unknown fields left blank).
