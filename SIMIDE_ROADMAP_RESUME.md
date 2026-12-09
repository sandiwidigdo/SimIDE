# SimIDE — Roadmap Resume (Map of Plans & Ideas Not Yet Implemented)

> **MANDATORY MULTI-AGENT RULES (ROADMAP RESUME PROTOCOL):**
> 1. This file is the **single-entry summary** of all SimIDE development plans, concepts, and ideas that are **not yet implemented** (both those already planned and those still awaiting the project owner's approval).
> 2. **Whenever there is a new idea, a concept change, a priority shift, a cancellation, or the completion of a plan item**, the AI agent on duty (Gemini, Claude Code, Codex, Cursor, or another agent) **MUST update this `SIMIDE_ROADMAP_RESUME.md` file** in the same session and sync it to the SimIDE Google Drive (move the old version to `logs_sim_archive/_prev_*` first).
> 3. **It is forbidden to execute items with status `PENDING APPROVAL`** without explicit approval from the project owner (Sandi Widigdo).
> 4. This file merges and replaces `SIMIDE_FUTURE_IDEAS_AND_UI_BACKLOG.md` (already archived to `logs_sim_archive`) so that all AI agents refer to a **single source** for plans, ideas, and the UI/UX backlog. The history of completed features is in `docs/SIMIDE_TASK_PROGRESS.md` and `docs/SIMIDE_CONVERSATION_AND_CONTEXT_LOG.md`.
> 5. **Check the overlap of the §2 table & sync §1 at the end of every request:** After completing any request (including ad-hoc requests that touch only part of an ID's content), the agent **MUST scan the §2 table** to update the status of affected items to `PARTIAL` (write what is done and what remains) or `DONE`, align the `?v=` baseline in §1, and add the latest entry at the very top of §5.
> 6. **Reading view for the user/developer:** every time this file changes, run `python3 tools/build_roadmap_html.py` — `SIMIDE_ROADMAP_RESUME.html` is regenerated (do not edit manually). QA S5.10 fails if the .html is out of sync with the .md.
> 7. **Status discipline & specifications (P182):** `DONE` only when every part of the row's text exists in the code with evidence (file, test or QA check); an open remainder = `PARTIAL` with the remainder named; a result later reverted = `SUPERSEDED`; an item absorbed by another = `MERGED`. **§6 holds one specification per open item** (`#### <ID> — title`: goal, source, scope, acceptance, touches, dependencies, tests, open questions). §1–§5 are the onboarding part; read the §6 spec of an item before working on it (`grep -n "#### <ID> —"`) and update it when the scope changes.

## 1. Active Baseline

* **Last Updated:** 9 Dec 2026
* **Implementation Baseline:** Request 192 / Batch 165 (`?v=0.1.0-c0b99949`)
* **QA Gate v2 Status:** **222 PASS · 0 FAIL · 0 WARN · 0 SKIP — ALL GREEN** (`node run_full_simide_qa.js --write-banners` exit 0, verified 9 Dec 2026)

## 1A. Priority Order (P180 — approved by the user, 9 Dec 2026)

All former `PENDING APPROVAL` items were approved by the user in P180 ("Semua pending approval saya approve"); tier 1 reordered by the user in P181. Work top-down; within a tier, left to right. Items in tier 7 run continuously in small slices alongside the others.

| Tier | Focus | Items (in order) | Estimate | Why here |
| :---: | :--- | :--- | :---: | :--- |
| **0** | User checks (parallel, needs the user) | VER-1..VER-6; FND-13 remainder (WebView2 desktop check, also closes the FND-A2 desktop condition); GitHub-side protection decision (§3); revoke the old Telegram bot tokens in BotFather; SKILL-SYNC upload + Cowork check; watch REL-1 / REL-2 | ~1–2 hours | Only the user can do these |
| **1** | User order P181 (done 9 Dec 2026) | ~~FND-A4~~ → ~~IEC-G1 + IEC-G2~~ → ~~B1~~ → ~~B2~~ → ~~B4~~ → ~~SEL-1~~ → ~~SEL-2~~ | ~5–7 days | User decision 9 Dec 2026: data safety first, then the quick IEC rules, nets, selection |
| **2** | Safety net for bridge & agents | ~~FND-15~~ (done P186), FND-7 bridge integration tests, FND-10 security audit, IEC-G3 | ~2–3 sessions | Remaining safety items |
| **3** | Rest of Package B, selection & navigation | B5, B3, SEL-3, SEL-4 (absorbs FU-2), SEL-5, NAV-1, NAV-2, SC-1 | ~3–4 days | Builds on tier 1 |
| **4** | IEC documentation (EPLAN) | BENCH-11, BENCH-12 remainder, BENCH-8, BENCH-3 + E3 (need the user's =/+ codes), BENCH-9 remainder, BENCH-6 remainder, then E1 remainder → E4 | ~4–6 days | Completes the document set |
| **5** | UX tidy-up | UX-5 remainder, P49-FIT remainder, FU-1, FU-3, FU-4, FU-5, FU-6, FU-7, FU-8 remainder, FU-9 | ~2–3 days | One control per action |
| **6** | UI design system | UI-1 → UI-2 → UI-3 | ~5–8 hours | After the UX tidy-up settles the controls |
| **7** | Code quality (continuous) | FND-A3 strict (with CLEAN-8 / CLEAN-8b), CLEAN-9b, FND-9, FND-6, FND-4 remainder, DOC-EN remainder, LANG-1 remainder, TOOL-1 remainder, CLEAN-5b, CLEAN-6b, CLEAN-7 remainder, FND-A2 remainder, C1-INV → C1, C2 remainder, C3 remainder, C5 remainder, C4, FND-14, FND-16 | ongoing | Ratchets only go down; one slice per session |
| **8** | Simulation & tooling | S1 remainder, S2, S3, A-EXT, P49-ANIM, BLE-1 remainder, TWIN-ALL follow-up, EMU-AVR8JS follow-ups | ~3–5 days | Features after the foundation |
| — | Not scheduled | IEC-TERM (`DEFERRED`, user), LIC-OSS (`DEFERRED`, user) | — | Waiting for the user |

Every open item has a specification in §6. Tiers renumbered in P182 (the gap at 4 closed; done items S1 AVR part, E2 and the §2-J items removed from the tiers).

Former phase map F1–F9 is superseded by this table (F1 = tier 0, F2 = tier 4, F3 = tier 5, F4 = tier 3, F5 = tier 4, F6/F9 = tiers 2 and 7, F7 = tier 8, F8 = tier 6).

## 2. List of Plans & Ideas Not Yet Implemented

*(Every open item has a specification card in **§6** (`#### <ID> — title`); in the HTML view the **spec ↓** link in a row jumps to it.)*

*(**Difficulty (1–10)** scale: **1–3** = low (manual test / local change in 1–2 files); **4–6** = medium (across several modules, UI/generator, or moderate layout/ERC logic); **7–10** = high (data schema changes, cross-page/node architecture, large state refactor, or a new engine). **Estimates** assume collaborative work with an AI agent + QA Gate verification, or the duration of manual testing for `VER-*`/`REL-*`.)*

### A. Desktop Verification & Reliability (built, not yet verified by the user)

| ID | Plan / Idea | Priority | Difficulty (1–10) | Estimate | Status | Prerequisites / Technical Notes |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| **VER-1** | "Select all" effect when moving components on the canvas (P66) — test in SimIDE.app macOS (WebKit). | P0 | 1 | 5–10 min | `NEEDS USER TEST` | Fixed with `-webkit-user-select` + a JS guard; the agent's test browser = Chromium. |
| **VER-2** | Windows window ✕ button (WM_CLOSE) — P60. | P1 | 1 | 5–10 min | `NEEDS USER TEST` | Parallels VM "Windows". |
| **VER-3** | Python auto-install on a Mac without Python (P60). | P1 | 2 | 15–30 min | `NEEDS USER TEST` | No clean Mac available for testing yet. |
| **VER-4** | Drag & double-click of the native macOS window via Row 1 (P59). | P1 | 1 | 5–10 min | `NEEDS USER TEST` | Manual test. |
| **VER-5** | Menu bar button size/gap (P62), Rotate label button (P67), label drag (P65) in the desktop app. | P2 | 1 | 10–15 min | `NEEDS USER TEST` | Tested by the agent in the browser. |
| **VER-6** | Double-click a `<Name>.sim` project file in Finder (macOS) and Explorer (Windows): SimIDE opens, or the running app switches to that project (PROJ-FILE-1, P129). | P2 | 1 | 15 min | `NEEDS USER TEST` | Added in P182 from the PROJ-FILE-1 note "real double-click not yet tested". |
| **REL-1** | Root cause of the intermittent pywebview failure on Windows (P61) — now logged to `%TEMP%\simide_desktop.log` + retry. | P1 | 5 | 1–2 hours | `MONITOR` | Check the log if the browser fallback appears again. |
| **REL-2** | QA-R0: intermittent runtime timeout (P54) — not resolved (recurred in Request 120, 2 Dec 2026) after the bridge backlog of 128 (P55). | P2 | 2 | 10–15 min | `MONITOR` | Backlog fix in P55, but R0 timed out again in Request 120; the headless runner (FND-3, P163) changed how R0 runs. Record every R0 timeout (date, request, first run after a version change) before closing. |

### B. IEC Standards & EPLAN/ELCAD Benchmark (schematic documentation)
*(P67 benchmark: EPLAN Bühler SYRUS 1100 / ELCAD Satisloh 1500-X. Already `DONE`: BENCH-2 table of contents (page + PDF, whole project), BENCH-4 contact mirror, BENCH-5 conductor annotations + built-in notes, BENCH-7 inline terminals, IEC-SA1..SA5, rotation/move/shape of interruption point labels, document term "System (=)".)*

| ID | Plan / Idea | Priority | Difficulty (1–10) | Estimate | Status | Prerequisites / Technical Notes |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| **BENCH-3** | Function (=) / location (+) structure per page & in the title block (Anlage / Ort), page numbering per function. | P2 | 5 | 2–3 hours | `APPROVED` (P180) | P67 benchmark (EPLAN Bühler SYRUS 1100 / ELCAD Satisloh 1500-X). **Audit P182 (9 Dec 2026):** partly exists — title block SYSTEM (=) and LOCATION (+) fields (one value per project), page numbering per system, device Location (+) (SEL-1). Missing: =/+ per page, numbering per function. Blocked on the user's =/+ codes (§3). |
| **BENCH-11** | Revision block in the title block + a change list page. | P2 | 5 | 2–3 hours | `APPROVED` (P180) | P67 benchmark (EPLAN Bühler SYRUS 1100 / ELCAD Satisloh 1500-X). **Audit P182 (9 Dec 2026):** only one REV field exists in the title block; no revision list, no change-list page. |
| **BENCH-1** | Automatic cover page: nominal electrical data, conductor colour code. **Done (P103):** Cover sheet (page 1, locked) + ⚙ Settings › Cover page; P104: the standards list was removed, filled via double-click. | P2 | 3 | — | `DONE` | Approved by the user 28 Nov 2026. |
| **BENCH-12** | Reports inside the PDF. **Done:** Parts list & Terminal diagram (P96), Cable list (P97) — pages in Pages, continuation pages, 📋 Reports button. **Remaining:** fuse table (needs fuse/protection data), panel layout / mounting plate (E4); the number of continuation pages adjusts automatically when devices change. | P2 | 9 | remaining ~1 day | `PARTIAL` | Approved by the user 28 Nov 2026. **Audit P182 (9 Dec 2026):** continuation pages are only re-synced by Reports › Add (`simideSyncReportPages` is called only from `simideAddReportPage`), so rows past the last page are not drawn until then. |
| **BENCH-6** | -W cables with core numbers, cable type, shield symbol spanning several conductors. **Done (P97):** Cables dialog, Cable/Core fields in the conductor popover, cable definition line + shield, ERC-CBL-001..003, Cable list. **Small remainder:** cable line as an Auto-Arrange obstacle; cable diagram per core. | P2 | 5 | — | `PARTIAL` (P97) | Approved by the user 28 Nov 2026. **Audit P182 (9 Dec 2026):** the "small remainder" is open and was tracked nowhere — the cable line is not an Auto-Arrange obstacle and there is no per-core cable diagram, so the item is `PARTIAL`. |
| **BENCH-8** | Potential rails (L1/L2/L3/N/PE/24V) spanning pages with arrows and a list of branch references. | P2 | 6 | 2–4 hours | `APPROVED` (P180) | P67 benchmark (EPLAN Bühler SYRUS 1100 / ELCAD Satisloh 1500-X). **Audit P182 (9 Dec 2026):** foundation exists (net `potential`, Nets dialog "By potential", B4); no rail drawing, continuation arrows or branch list yet. |
| **BENCH-9** | Distributed PLC I/O points (DI/DO address box + reference to the PLC overview page). **Done (P101):** I/O type + symbol from firmware on the break-point label, PLC I/O overview page. | P2 | 5 | — | `PARTIAL` (P101) | Approved by the user 28 Nov 2026. **Audit P182 (9 Dec 2026):** false `DONE` corrected — the interruption point label shows only the I/O kind (`<tag>:<pin> DO`); the firmware symbol is only on the PLC I/O overview page and the label has no reference to that page. |
| **BENCH-10** | Dashed mechanical lines between device elements and function text above the device. **Done (P101):** Function / Mech. link fields in the popover + Generate from firmware (preview). | P3 | 3 | — | `DONE` | Approved by the user 28 Nov 2026. |
| **IEC-TERM** | The term "Sub-assembly" vs EPLAN (Assembly / Black box / Structure box). | P3 | 2 | 30–45 min | `DEFERRED (user)` | P63 asked, P64 decided: the user chose to keep "Sub-assembly" for now. Proposal if changed: "Assembly" + parent symbol "Black box"; the `sub_schematic`/`sub_*.json` data stays. |

### C. UX Tidy-up & Canvas Interaction (Remaining UX Wave)
*(Note: UX-4 initial stage, UX-1, UX-1b, UX-4b are already `DONE`; UX-2 & UX-3 were partly completed and their remaining parts were cancelled by the user in §4.)*

| ID | Plan / Idea | Priority | Difficulty (1–10) | Estimate | Status | Prerequisites / Technical Notes |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| **P49-FIT** | Layout assistance for larger IEC symbols: automatically move symbols that fall outside the frame / overlap, or split onto a new page. | P1 | 6 | 2–3 hours | `PARTIAL` | P51: schematic Auto-Arrange widens corridors + automatic frame Fit (`simideWidenSchematicCorridors`, R30.1). Remaining: split onto a new page when print scale < ~70 %, assistance during manual moves (still a `⚠ N` warning). |
| **P49-ANIM** | Live state for 38 part images from Wokwi (servo angle, LCD text, LED/NeoPixel lit, potentiometer value) — currently static images. | P2 | 6 | 3–5 hours | `PLANNED` | `src/02b` + renderer `src/03b`; added in P49. |
| **FU-1** | PAGES-INACTIVE: systems that have not been opened are counted from the raw diagram (the total page count changes after opening & saving) — run the same migration when counting inactive systems. | P2 | 3 | 30–45 min | `APPROVED` (P180: `PROPOSED` items counted as pending approval) | Finding from P56 (Rev 15). |
| **FU-2** | "Lock all routes on page" / lock many conductors at once (per net). | P3 | 2 | 30–45 min | `MERGED` into SEL-4 | Follow-up to P53 (Rev 12). Absorbed by SEL-4 (approved by the user 30 Nov 2026), so it is not scheduled on its own. |
| **FU-3** | A Wire-to-Wire Spacing option "follow the 4 mm grid" in the Auto-Arrange popover. | P3 | 2 | 30–45 min | `APPROVED` (P180: `PROPOSED` items counted as pending approval) | Follow-up to P52 (Rev 11). IEC 60757 colour labels are already satisfied by BENCH-5. |
| **FU-4** | Remainder of P54-RES: 1 SCL conductor crosses the -G1 label (needs a dogleg on a long vertical lane). | P3 | 3 | 30–60 min | `APPROVED` (P180: `PROPOSED` items counted as pending approval) | Rev 14; re-check after the P70 tidy-up (pages already split per function). **Audit P182 (9 Dec 2026):** P75 tidied the labels in the project data (agent script); the router cause is untouched — R30.4 still allows ≤ 2 conductors under labels per page. |
| **FU-5** | Live simulation status that is still tied to example IDs in `src/03b` (`us1`, `sw_flow_a`, … → node state) — turn into a generic descriptor. | P2 | 5 | 1.5–2.5 hours | `APPROVED` (P180: `PROPOSED` items counted as pending approval) | Finding from P63 (not a symbol rule). S1 (P136) did not cover these renderers. |
| **FU-6** | Conductor annotations should also become obstacles for other conductors (currently they only leave room with respect to devices). | P3 | 5 | 1.5–2 hours | `APPROVED` (P180: `PROPOSED` items counted as pending approval) | P69. |
| **FU-7** | Page frame per ISO 5457: 20 mm left binding margin, 10 mm on the other sides (currently a 5 mm zone on all sides). | P3 | 5 | 2–3 hours | `APPROVED` (P180: `PROPOSED` items counted as pending approval) | P74; affects the title block strip width and every page — confirm the migration of existing projects with the user before starting. |
| **FU-8** | Dynamic QA per scope: an `--only R30,R31` option / changed-file mapping → related suites in `run_full_simide_qa.js`, full QA still before release. | P2 | 3 | 45–60 min | `PARTIAL` (P93: `--only`; P184: `--docs-only`) | User request P75 (time & token efficiency). Done in Request 93: `--only=` in `run_full_simide_qa.js` + `qa/simide_runtime_suites.js` (WORKING_METHOD principle 5). Done in Request 184: `--docs-only` — guard D1 (`tools/docs_only.js`) derives "documentation only" from the files changed against `origin/main`; static + unit checks locally, runtime suites in CI before the merge. Remaining: map changed code files to suites. |
| **FU-9** | In-app "Tidy labels" command: automatically move interruption point labels that overlap conductors (the algorithm the agent used in P75). | P2 | 4 | 1–2 hours | `APPROVED` (P180: `PROPOSED` items counted as pending approval) | P75 was done through an agent script; there is no button for the user yet. |
| **UX-5** | Page navigation in 3 places (Schematic Tree, the "Page Navigator" tab, the bottom page bar with "Pages (P.6/11)" + "Pages" + dropdown) → bottom bar: ◀ dropdown ▶ only; Page Navigator merged into the tree. | P2 | 2 | 2 hours | `PARTIAL` (P90) | Done in Request 90: the bottom bar is ◀ dropdown ▶ (R30.6). Remaining: the "⚡ Page Navigator" sub-tab, which P90 kept on purpose — remove it only with the user's OK (all its actions are in the tree ⋮ menu). |
| **UX-6** | Undo/Redo in the menubar **and** in the canvas ⋮ menu; "Verify (ERC)" in the ⋮ menu is now also in the menubar → remove the duplicate in the ⋮ menu (shortcut stays). | P2 | 1 | 30 min | `DONE` (P90) | Request 90: the canvas ⋮ menu has no Undo / Redo / Verify any more; R30.6 asserts it. The row stayed in the table by mistake (found in P182). |

### D. CAD UI/UX Standard & Design System (100% Offline — approved P180, tier 6)

The character of SimIDE is a dense 100% offline desktop ECAD/CAD *workbench* (not a marketing *landing page* or a consumer mobile app).

| ID | Plan / Idea | Priority | Difficulty (1–10) | Estimate | Status | Prerequisites / Technical Notes |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| **UI-1** | Adopt the design tokens & CAD interface patterns in `.interface-design/system.md` (**Precision & Density** + **Utility & Function** profiles à la `Dammyjay93/interface-design`, MIT, 100% offline) + periodic `design-review` & `design-deslop` reviews to prevent *UI drift* between sessions. | P2 | 5 | 2–4 hours | `APPROVED` (P180) | Approved P180, scheduled after the UX tidy-up (§1A). **Audit P182 (9 Dec 2026):** tokens, CAD patterns and a review checklist already exist in `docs/UI_UX_RULES.md` (P127) and `docs/UI_STYLE_RULES.md`; a new root file `.interface-design/system.md` would break P99 (markdown lives in `docs/`). |
| **UI-2** | *On-demand* audit of accessibility, keyboard focus, modals, forms, and *dead controls* in `file:line` format based on `vercel-labs/agent-skills` (`web-design-guidelines`, offline via `references/command.md`). | P2 | 3 | 1–1.5 hours | `APPROVED` (P180) | Invoked only during UI audits to keep it light. **Audit P182 (9 Dec 2026):** dead controls are already checked by R3.1; rules 9.1 (aria-label) and 9.2 (visible focus) are not checked. |
| **UI-3** | Selective adoption of UI/code cleanliness principles from `addyosmani/agent-skills` (`frontend-ui-engineering`, `accessibility-engineering`, `code-simplification`; do not install all 26 skills) & `miqdadbadjuber/anti-slop` (`antislop-code`, `antislop-human`; exclude the *landing page*/touch 44px rules). | P2 | 5 | 2–3 hours | `APPROVED` (P180) | 100% offline; avoid overlap with SimIDE's QA/checkpoint flow. **Audit P182 (9 Dec 2026):** `Skills/clean-code` already holds the code-simplification limits; no record of which named rules were adopted. |

### E. Package B — Persistent Nets & Cross-System Foundation (`schema_version` v3)

| ID | Plan / Idea | Priority | Difficulty (1–10) | Estimate | Status | Prerequisites / Technical Notes |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| **B1** | First-class Net model: `nets[]` (`id`, `name`, `nameSource`, `wireNo`, `class`) on top of the runtime Union-Find + `diagram.json` v2→v3 migration + bridge sanitizer. | P1 | 8 | 4–6 hours | `DONE` (P181: `src/modules/nets.mjs`, schema v3, bridge `_sanitize_nets`, R31.18) | Recommended after `A5`; prerequisite for B2–B4 and EPLAN Phase 2. |
| **B2** | Wire numbers & net naming (edit in the conductor popover & the `Nets` panel), *Renumber wires* (+ undo), a wire number label toggle on the canvas/PDF, and Check run `ERC-NET-001..003`. | P1 | 6 | 3–4 hours | `DONE` (P181: popover Net / Wire no. / Potential, Reports › Nets & wire numbers, Renumber with one undo, labels canvas = PDF with greedy placement, `ERC-NET-001..003`, R31.19) | Depends on `B1`. |
| **B3** | Cross-node links: `links[]` (`uart`, `rs485`, `power`, `signal`) in `workspace_tree.json`, shown in the Schematic Tree & page xref, plus `ERC-LNK-001/002`. | P2 | 8 | 4–6 hours | `PLANNED` | Depends on `B1`. |
| **B4** | `potential` attribute on Nets, a Potential/Net Navigator (*cross-probe*), and **Wire List (CSV)** export. | P2 | 5 | 2–4 hours | `DONE` (P181: `potential` in the popover & dialog, "By potential" navigator with cross-probe, Wire list CSV) | Depends on `B1`–`B2`. |
| **B5** | Stored net names in the netlist exports (KiCad / SPICE / design JSON) and the net `potential` in the power checks (ERC-PWR) — two parts of the Package B design (22 Nov 2026) that B2/B4 did not cover. | P2 | 4 | 2–3 hours | `PLANNED` | Found by the P182 audit: `design_export.mjs` names nets without `diagram.nets`; ERC-PWR ignores `potential`. Part of the approved Package B. |

### F. Advanced EPLAN Features (Medium–Long Term)

| ID | Plan / Idea | Priority | Difficulty (1–10) | Estimate | Status | Prerequisites / Technical Notes |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| **E1** | **EPLAN Phase 2**: multi-page device representation (option A — concept already approved in P28) and *contact image* (relay coil ↔ contacts across pages). | P2 | 9 | 6–10 hours | `PARTIAL` | Contact mirror (BENCH-4, P68) already exists for contacts drawn in the same symbol. Remaining: contacts/coils drawn on other pages (multi-page devices) — B1 is done (P181), so this is unblocked; it needs a schema bump (FND-A4). |
| **E2** | **EPLAN Phase 3**: automatic report page generator (*Terminal plan* & *MCU I/O overview* from firmware). **Done:** Terminal diagram (P96), PLC I/O overview from firmware (P101). | P3 | 8 | — | `DONE` | Via BENCH-12 / BENCH-9. |
| **E3** | **EPLAN Phase 4**: `=Function+Location` identification structure, page types, and the drawing revision table. | P3 | 5 | 2–3 hours | `PLANNED` | Merged with BENCH-3 (=/+) and BENCH-11 (revision) — do it through the BENCH items. **Audit P182 (9 Dec 2026):** partly exists — title block SYSTEM (=), LOCATION (+), REV and DOCUMENT TYPE fields, device Location (+) (SEL-1), report page kinds. Missing: =/+ per page, numbering per function, revision table / change list. |
| **E4** | mm-scaled Panel Layout (à la EPLAN Pro Panel) as a source of physical viewports scaled to real dimensions. | P3 | 9 | 1–2 days | `PLANNED` | In line with BENCH-12 (panel layout / mounting plate). |

### G. Package C — Architecture Consolidation & Regression Guards (Refactor Without Changing User Behaviour)

| ID | Plan / Idea | Priority | Difficulty (1–10) | Estimate | Status | Prerequisites / Technical Notes |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| **C1** | One behaviour engine: align the simulation logic between the `.ino` firmware, JS (`src/04`), and `VirtualSmartFactoryCluster.step_simulation` in the Python bridge. | P2 | 9 | 1–2 days | `APPROVED (concept)` | The user chose C1 ("I want option C1", 22 Nov 2026). Implementation awaits the `O3` decision and the `C1-INV` step. (The quoted choice is recorded in roadmap Rev 7, Request 48.) |
| **C1-INV** | C1 inventory (which behaviour lives in the firmware / `src/04` / Python, which is automatic from `.ino`) + rename the schematic view toggle label to **📄 Pages (IEC)** so the IEC view is easy to find. | P2 | 2 | 30–45 min | `APPROVED` (P180) | Offered by Claude 22 Nov 2026 (Rev 7); approved by the user in P180. Not started: the toggle still reads "📄 Pages" and there is no inventory document. |
| **C2** | Modularise `simide_bridge.py` into a `simide_bridge/` package (`security`, `storage`, `compiler`, `offline`, `cluster`, `dashboard`, `server` with a declarative route table) + an entrypoint shim. | P2 | 6 | 3–5 hours | `PARTIAL` (MOD-1/MOD-7) | No change to the `/sim/*` endpoint contract. **Audit P182 (9 Dec 2026):** MOD-1/MOD-7 (P140/P144) already made `simide_bridge.py` a shim over real modules `bridge_parts/b00…b80`. Remaining: a declarative route table instead of the `if route ==` chain in `b60`; the concern names (security / storage / …) were not used. |
| **C3** | Split the large client modules (`src/06`, `src/05`, `src/02`, `src/03b`) & clean up the old Paper Space code in `src/06`. | P2 | 6 | 3–5 hours | `PARTIAL` (MOD-2..MOD-4) | Pure move without behaviour change. **Audit P182 (9 Dec 2026):** 02, 03b and 05 were split by MOD-2..MOD-4. Remaining: `src/06` (~304 KB, at the 300 KB S5.17 limit) and the old Paper Space code still in 06. |
| **C4** | Unify the state system from `simState`/`currentSchematic` into `SimIdeStores` and gradually remove `syncFromLegacy`. | P3 | 9 | 1–2 days | `APPROVED` (P180) | Requires a design decision before starting. |
| **C5** | Further regression guards: *golden round-trip tests* for each `diagram.json` schema version, per-part render snapshots, automatic QA benchmarks, and `jsconfig.json` (`checkJs`). | P2 | 6 | 3–5 hours | `PARTIAL` (via FND-A4, CLEAN-2, FND-8) | **Audit P182 (9 Dec 2026):** three of four parts exist under other IDs — golden round-trip per schema version (FND-A4: fixtures v1–v3, S5.34), `checkJs` (`jsconfig.json` + `tools/typecheck.js`, S5.22), benchmarks (`--perf`, S5.28, FND-8). Remaining: stored per-part render snapshots (only the live parity check R5.1 exists). |

### H. Simulation, Tooling & Sheet Export
*(A5 and A-PROJ are already `DONE`.)*

| ID | Plan / Idea | Priority | Difficulty (1–10) | Estimate | Status | Prerequisites / Technical Notes |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| **S1** | AVR emulation (`avr8js`) or explicit labelling *"Behavioral Simulation"* + refactor the `relay_pumps`/`relay_failover`/`sw_toren_radar` popovers into generic part descriptors. | P2 | 10 | 1–2 days | `PARTIAL` (P136: AVR emulation `DONE`) | Done (P136): real AVR emulation via EMU-AVR8JS. Remaining: the `relay_pumps` / `relay_failover` / `sw_toren_radar` popovers are still special-cased by part id (`src/03d2`), and two engine tooltips in `simide_studio_modular.html` are wrong (the firmware twin is called a "Behavioral C++ parser"; an "Espressif QEMU Co-Emulator" is claimed that does not exist). |
| **TWIN-ALL** | Firmware twin for **every node / MCU** (not only the main MCU): one process per MCU (e.g. Mega + companion ESP32-C3), UART between twins connected according to the Canvas wiring, WiFi / WebServer / HTTPClient / ESPmDNS / ArduinoJson shims (virtual local network) for ESP32. Prior art: EpoxyDuino, Velxio (see `docs/OPEN_SOURCE_PRIOR_ART.md`). | P1 | 8 | 1–2 days | `DONE` (P135, within one node) | Follow-up (`PROPOSED`, spec in §6): inter-node network (Mega1 ↔ Mega2 via ESP/HTTP) — each twin's web server port must be mapped to the LAN address used by the other firmware. |
| **EMU-AVR8JS** | AVR binary emulation mode (Uno/Mega) with `avr8js` (MIT, vendored offline): runs the `.hex` produced by arduino-cli in the browser — all AVR libraries run without shims, accurate timing. The twin remains for ESP32. | P2 | 8 | 1–2 days | `DONE` (P136) | Follow-ups (`PROPOSED`, spec in §6): Timer3/4/5 PWM & Mega pin interrupts, I2C display model (OLED text from the binary), ESP32 via QEMU. |
| **S2** | Custom visual part editor (Idea 7 from Request 24) & undo history panel + `/sim/health` inspector (Idea 8 from Request 24). | P3 | 8 | 6–10 hours | `PLANNED` | Not yet scheduled. **Audit P182 (9 Dec 2026):** save device / sheet as custom part or macro exists (`src/06`); `/sim/health` exists in the bridge but no UI calls it; no visual part editor, no undo history panel. |
| **S3** | Advanced schematic tree management: ordering pages of inactive nodes via the tree, moving pages between nodes, and a netlist per group. | P3 | 6 | 2–4 hours | `PLANNED` | Follow-up to Request 29. **Audit P182 (9 Dec 2026):** page reorder of inactive nodes via the tree ⋮ menu and BOM / PDF per group already exist. Missing: moving pages between nodes, KiCad / SPICE netlist per group. |
| **A-EXT** | Viewport scales other than `Fit`, Check run for viewports overlapping parts, master bundle migration, and print tests in the desktop app (`pywebview`) & Windows. | P2 | 6 | 2–4 hours | `PLANNED` | Follow-up to Request 35. **Audit P182 (9 Dec 2026):** `vp.scale` accepts numbers in the data model, but the UI shows only "Fit" and the renderer ignores other values; no overlap check; the node bundle still writes legacy `layouts`. |

### I. Proposal P112 — Standards Enforcement & CAD Interaction (derived from the user's request patterns P1–P111)
*(**Status:** all items approved by the user 30 Nov 2026; order per §1A (P180/P181); IEC-G1, IEC-G2, SEL-1, SEL-2 done in P181. Pattern: the standard as judge, enforce rather than recommend, EPLAN/AutoCAD benchmark, consistent & symmetric, no dead ends, options in Settings with safe defaults, data from the source — see `docs/WORKING_METHOD.md` §1 (4 core principles).)*

| ID | Plan / Idea | Priority | Difficulty (1–10) | Estimate | Status | Prerequisites / Technical Notes |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| **IEC-G1** | **Report pages must not contain devices:** Move to page shows only circuit pages; a device without a page (new from Wiring / its page deleted) falls back to the first circuit page, not Cover/ToC; Check run `ERC-PAGE-001` when a device is on a report page. | P1 | 2 | 1–2 hours | `DONE` (P181: fallback + page init skip report pages, Move to… refuses them, ERC-PAGE-001, R31.17) | Approved by the user 30 Nov 2026. Fixed in P181 — real cause: `ensureSchematicPagesInitialized` put devices without a page on `pages[0]` (Cover / ToC); now the first circuit page. Tests `tests_js/test_iec_page_colour.js`, R31.17. |
| **IEC-G2** | **IEC 60445 conductor colors enforced:** GNYE only for PE and PE must be GNYE (`ERC-COL-001`, error); BU used for something other than neutral although a neutral exists (info). | P2 | 3 | 1–2 hours | `DONE` (P181: ERC-COL-001 error GNYE ⇔ PE over the whole net, ERC-COL-002 info BU ≠ N) | Approved by the user 30 Nov 2026. Check run rule `simide-iec-page-colour` (P181); the unit test covers both codes, R31.17 covers ERC-COL-001. |
| **IEC-G3** | **Release check before Export PDF (warning, non-blocking):** on Export, if there are Check run errors or incomplete data (Approved/Revision in the title block, cover rated data, report pages not up to date), SimIDE shows a **warning** listing the findings (each item clickable to its source); the user can still **Continue export** or cancel to fix. | P2 | 4 | 2–3 hours | `PLANNED` | **Approved by the user 30 Nov 2026; scheduled in §1A (P180).** Does not fill in any data automatically. Aligned with BENCH-11 (revision). |
| **SEL-1** | **Multi-selection properties (AutoCAD *VARIES*):** change Function text, Location (+), Manufacturer/part no., Lock for all selected devices at once, one undo. | P1 | 5 | 3–4 hours | `DONE` (9 Dec 2026, P181) | Popover rows Function, Location (+), Manufacturer, Part no. set every selected device in one undo step; differing values show *VARIES*; group Lock sets one state for all (lock all when any is unlocked). Location appears in front of the tag in the Parts list (`+S1-K1`); Manufacturer / Part no. are new BOM CSV columns. Pure rules `src/modules/selection.mjs`; QA R31.20. |
| **SEL-2** | **Select similar / Quick Select (AutoCAD):** select all devices with the same type, IEC 81346 code letter, page, or net. | P2 | 3 | 2 hours | `DONE` (9 Dec 2026, P181) | Popover row "Similar": Type / Class letter / Page / Net, among the devices shown on the canvas; optional key + criterion in Settings › Shortcuts (keys of canvas commands F P R D G and digits refused). QA R31.20. |
| **SEL-3** | **Copy/Paste group (Cmd/Ctrl+C, V) between pages & systems:** conductors between the copied devices come along, device tags are renumbered automatically (unique IEC 81346). | P2 | 6 | 4–6 hours | `PLANNED` | **Approved by the user 30 Nov 2026; scheduled in §1A (P180).** Duplicate (D) currently copies only devices, without the conductors between them. Related to S3 (move between nodes). **Audit P182 (9 Dec 2026):** group Duplicate (D) copies devices only and drops manual tags; no clipboard. |
| **SEL-4** | **Conductors & labels follow rectangle selection / Cmd+click:** change color, cable (-W), lock route for many conductors at once. | P2 | 5 | 3–4 hours | `PLANNED` | **Approved by the user 30 Nov 2026; scheduled in §1A (P180).** Absorbs FU-2 (lock many conductors). |
| **SEL-5** | **Align / Distribute (AutoCAD ALIGN, EPLAN Align):** align selected devices on a line, equal spacing, to grid. | P3 | 3 | 2–3 hours | `PLANNED` | **Approved by the user 30 Nov 2026; scheduled in §1A (P180).** Aligned with FU-3 (4 mm grid) and tidy IEC 61082 layout. |
| **NAV-1** | **Zoom Window** as a third tool next to Select/Pan + Zoom to selection; Fit also adapts to the report page frame. | P2 | 3 | 2 hours | `PLANNED` | **Approved by the user 30 Nov 2026; scheduled in §1A (P180).** Closes the old limitation: Fit does not zoom to the report page frame (P102/P103). |
| **NAV-2** | **Go to from every report row (double-click):** Parts list → device, Terminal diagram → terminal, Cable list → cable, PLC I/O → pin, ToC → page, Abbreviations → Settings; the device is selected immediately as in P106. | P1 | 4 | 3 hours | `PLANNED` | **Approved by the user 30 Nov 2026; scheduled in §1A (P180).** Consistent with double-click on the title block/cover (P104) and EPLAN "Go to (graphical)". |
| **SC-1** | **All canvas shortcuts configurable** (R, D, Del, F, P, +/−, PageUp/Down) with conflict detection + a summary sheet in Help. | P3 | 3 | 2–3 hours | `PLANNED` | **Approved by the user 30 Nov 2026; scheduled in §1A (P180).** Extension of P109. **Audit P182 (9 Dec 2026):** P109/P181 made the selection keys configurable (incl. Select similar with a reserved-key check); R / D / F / P (`src/06`) and PageUp / PageDown (`src/03g`) are still hard-coded; the Help list is static. |

### J. BLE, Firmware Toolchain & App Infrastructure

| ID | Plan / Idea | Priority | Difficulty (1–10) | Estimate | Status | Prerequisites / Technical Notes |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| **BLE-1** | **BLE simulation (ESP32 GATT + Web Bluetooth dashboard):** the simulator reads BLE from the firmware (name, service/characteristic UUIDs, properties, `setValue`/`notify`, `onWrite`); an HTML dashboard is opened in SimIDE with an offline replacement for `navigator.bluetooth` (Connect → virtual ESP32); BLE panel in the Analyzer (connect, notify, write, ack); test scenarios. | P1 | 6 | ~1 day | `PARTIAL` (P119) | **Completed (P119/P120):** `src/04d`, 📡 BLE button, BLE Dashboard dialog in the Server tab (R32.1/R32.2); real firmware logic runs since BLE-FW-1 (P132, firmware twin). **Audit P182 (9 Dec 2026):** not delivered — the BLE panel in the Analyzer and BLE steps in the scenario runner named in this row. P118 proposal (option A) for the Swan Project (dashboard without a PC). Option B (Mac as a real BLE device) is not an item. |
| **LIB-1** | **Firmware library dependencies:** (A) diagnosis at compile time — original arduino-cli error, blocked library folder (macOS Full Disk Access), failed compile is not cached; (B) read `#include`, match against installed libraries & core headers, find the header owner via `arduino-cli lib search`, dialog "Required: … → [Install]", `lib install` after the user clicks, recompile, record `lib_deps` in platformio.ini. | P2 | 5 | B: 4–6 hours | `DONE` (A: P122, B: P123; lookup + update check fixed P187) | Install needs internet (simulation remains offline); ambiguous header → the user chooses the library; no automatic install without confirmation (option C rejected as the default). |
| **TOOL-1** | **arduino-cli as the only compiler:** g++ fallback removed; all catalog boards have a real FQBN; arduino-cli (official release, SHA-256) and board cores are installed with one click with progress, then recompile. | P1 | 6 | — | `PARTIAL` (P124) | Needs internet & disk space (stops if < 2 GB). ESP32-S31 is not yet supported by the esp32 core → compile is rejected with a clear reason, simulation keeps running. **Audit P182 (9 Dec 2026):** a failed compile still logs "fell back to syntax check … → g++" (`bridge_parts/b30`), although that fallback no longer exists. |
| **LIB-2** | **Library Manager:** list of installed libraries (version, headers, used by firmware / dependency / unused), select unused ones, delete with a second confirmation, check for missing ones. | P2 | 4 | — | `DONE` (P125) | Only libraries in the user folder (shared with the Arduino IDE); libraries bundled with the core cannot be deleted. |
| **LANG-1** | **Single UI language: English, EPLAN/ELCAD register** (UI, bridge messages, Help) + glossary + QA guard S2.12. | P1 | 5 | — | `PARTIAL` (P126) | Text matched against sample firmware output stays (marker `simide-allow-id`). **Audit P182 (9 Dec 2026):** four Indonesian UI strings slipped past the S2.12 scanner (two compile diagnostics in `bridge_parts/b30`, two texts in `src/05`) because their words are not in its list. (The old note "agent docs stay Indonesian" is obsolete since DOC-EN, P162.) |
| **PROJ-FILE-1** | **Single project file `<Name>.sim`** (like Inventor's `.ipj`): project index at the folder root; Open Project picks the file (OS `.sim` file dialog); Recent stores the file; old projects get a file when opened; macOS + Windows file association (double-click opens SimIDE / switches project). | P2 | 5 | — | `DONE` (P129) | Real double-click in Finder / Explorer is tracked as VER-6 (§2-A). |
| **UI-CSS-1** | **Arbitrary Tailwind classes missing from the offline CSS** added (49 classes; EPLAN type scale) + QA S2.13 for all arbitrary classes + `docs/UI_UX_RULES.md` rules. | P3 | 3 | — | `DONE` (P127) | `tools/css_class_audit.js`. |

### M. Core Module Modularization (P140, approved by the user: "Okay implement A+B")

| ID | Plan / Idea | Priority | Difficulty (1–10) | Estimate | Status | Prerequisites / Technical Notes |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| **MOD-0** | Source size limit of 300 KB per `src/` module & bridge part (QA S5.17); old files are bounded by a cap. | P1 | 2 | 1 hour | `DONE` (P140) | Lower the cap every time a file is split. **Audit P182 (9 Dec 2026):** the 04 cap (328 KB) is dead — 04 is ~254 KB; `src/06` is ~297–304 KB, at the limit (C3). |
| **MOD-1** | `simide_bridge.py` (407 KB) → 33 KB loader + `bridge_parts/b05…b70`. | P1 | 4 | 1 session | `DONE` (P140) | Code identical line by line at the time. Since MOD-7 (P144) the parts are real Python modules and `simide_bridge.py` is a small shim. |
| **MOD-2** | `src/02` (393 KB): board/part catalog (`WOKWI_BOARDS`, `WOKWI_NATIVE_PIN_INFO`, `PART_CATALOG_SPECS`) into a separate data module, sub-assembly presets stay. | P1 | 4 | 1 session | `DONE` (P141) | 02 157 KB + 02c 74 KB + 02d 80 KB + 02e 73 KB; the 02 cap removed. |
| **MOD-3** | `src/03b` (379 KB): part SVG renderers split per family (MCU/board, sensor, actuator, display). | P2 | 5 | 1 session | `DONE` (P142) | Split by part (sizes at P142: 03b 143 + 03b2 63 + 03b3 121 + 03b4 53 KB). The single 121 KB `buildPartVisualInner` was later split per family by MOD-5 (P144). |
| **MOD-4** | `src/05` (416 KB): project tree, node bundle, settings/dialogs split. | P2 | 6 | 1–2 sessions | `DONE` (P143) | 05 179 KB + 05b 124 KB + 05c 115 KB; tree & server wrapped in init functions called at the original location, 10 locals via `window.simide05Shared`. |
| **MOD-5** | `buildPartVisualInner` → `SIMIDE_PART_RENDERERS` table per part family (03b5/03b6). | P2 | 5 | 1 session | `DONE` (P144) | Matching moved to a data table by MOD-8; QA S5.19. |
| **MOD-8** | Renderer selection as data: `SIMIDE_PART_KEY_RULES` (old id, type, "type contains") + index; renderer entries without `match`. | P2 | 3 | ½ day | `DONE` (P146, 5 Dec 2026) | Equivalent to the old `match()` across 25,380 combinations; `tests_js/test_part_renderer_keys.js` in QA S5.19. |
| **CLEAN-1** | Linter: ESLint (JS) + ruff (Python) with a "ratchet" baseline (the number of findings must not go up), real findings fixed; tools outside the Drive folder (`tools/setup_devtools.py`). | P1 | 3 | 1 session | `DONE` (P147) | `tools/lint.js`, QA S5.21; 5 real bugs fixed; baseline 46. |
| **CLEAN-2** | JS type check without moving to TypeScript: `tsc --checkJs` + JSDoc core types (part, diagram, simState), ratchet baseline. | P1 | 4 | 1 session | `DONE` (P147) | `tools/typecheck.js` + `types/`, QA S5.22; baseline 812 (mostly DOM types). |
| **CLEAN-3** | Split giant functions (popover, cable router, signalNameFromId, createDefaultSchematic, …) into small functions + Node unit tests. | P2 | 7 | several sessions | `SUPERSEDED` (P149: CLEAN-6 reverted the router / PDF splits) | openComponentPopover 1.792→244, router 1.309→615, createDefaultSchematic/SubAssembly → data `src/02f`, PDF writer 848→338; all proven identical. Lint `max-lines-per-function` 300 (ratchet, 19 remaining). Remainder → CLEAN-3b. **Audit P182 (9 Dec 2026):** CLEAN-6 (P149) judged the mechanical splits harmful and merged 03c2 → 03c and 06b → 06 again; `computeAllArrangedWirePolylines` and the PDF writer are long again. The popover split and the `src/02f` data stay. Remaining long functions: CLEAN-6b. |
| **CLEAN-3b** | Remaining functions > 300 lines: `doExtract`, `generateSchematicFromActiveIno`, `generic` popover, `simideRouteOneConnection`, `renderSchematicWires`, PDF writer, etc. | P3 | 5 | 1 session | `SUPERSEDED` (P149: reverted by CLEAN-6) | All targets split (`tools/refactor/split.js`), output proven identical (two bridges). Remaining in the lint baseline: template renderers 03b/03b2/03b6/05c, data 02f, file wrappers, `computeAllArrangedWirePolylines` 422, `stepFirmwareSimulation` (tick). **Audit P182 (9 Dec 2026):** reverted by CLEAN-6 (P149, "reduced line counts but added no clarity"); the long functions are back and belong to CLEAN-6b. |
| **CLEAN-4** | ES modules (`import`/`export`) with the single-file offline bundle retained; `window.X` only for the public API. | P2 | 8 | several sessions | `DONE` pilot (P147) | Linker `tools/build_esm_modules.py`, `src/modules/trace_bus.mjs` → `src/04a_esm_modules.gen.js`, QA S5.23, lint/typecheck isolation. Remainder → CLEAN-4b. **Audit P182 (9 Dec 2026):** the linker and `src/04a_esm_modules.gen.js` were removed by FND-A2 M3 (P178); esbuild bundles `src/modules/*.mjs` now. |
| **CLEAN-4b** | Move other pure modules to `src/modules/*.mjs` and install a ratchet on the `window.X` count. | P3 | 6 | 1 session | `DONE` (P148) | 7 pure blocks → ES modules (identical tokens), published at the old location via `simideEsmPublish`, generates `src/00b_esm_modules.gen.js`; lint `simide/window-global` (734, may only go down). **Audit P182 (9 Dec 2026):** `src/00b_esm_modules.gen.js` was removed by FND-A2 (P178); `simideEsmPublish` lives in `src/00b_esm_core.js`; 10 modules today; `simide/window-global` is 679. |
| **CLEAN-5** | Replace source-text-based QA checks with behavior tests where possible. | P3 | 5 | 1 session | `DONE` stage 1 (P148) | Ratchet `tools/qa_text_pins.js` (QA S5.24): 139 → 121 text pins, may only go down. Pins already covered by behavior tests were removed (tests/test_project_file, compile_status, native_folder_picker, host_firmware_twin, avr_hex; tests_js/test_ble_initial_values, test_avr_emulator; runtime R23.1/R29.2); new runtime test R33.1 (current dot speed). Remainder → CLEAN-5b. |
| **CLEAN-6** | Clean-code rules as a top-tier team reference: measure readability (cognitive complexity ≤ 15, nesting ≤ 4, parameters ≤ 5; > 80 lines is only a warning), split by concept, layers pure core → UI → I/O; revert the mechanical splitting of CLEAN-3/3b. | P2 | 6 | 1 session | `DONE` (P149) | Local ESLint rule `simide/cognitive-complexity` + `max-depth`/`max-params` (ratchet), `src/modules` layer without DOM/storage/fetch (zero tolerance), `split.js` rejects helpers with > 5 locals. Router 03c2 → 03c, PDF 06b → 06, `genSchemFromIno*`/`popGeneric*`/`fwExtract*` restored to the original code. Concept example: `trace_bus` (162 identical cases). Docs: WORKING_METHOD §4.8. |
| **CLEAN-6b** | Gradually tidy functions above the complexity limit (lint baseline) by splitting per concept with tests/comparators, starting from the pure core and then router/popover/PDF when files are touched. | P3 | 6 | ongoing | `PARTIAL` (stage 1 P150, stage 2 P151) | Stage 2: the entire pure core `src/modules/*.mjs` is free of findings (firmware_pin_usage, trace_bus, design_export, schematic_pages, scenario_runner; identical across ±150,000 cases). Remainder on 9 Dec 2026 (P182 audit; 392 at P152): 299 functions above complexity 15, 77 nesting > 4, 25 parameters > 5, 18 functions > 300 lines; most in `03c` (93), `04` (38), `06` (37) — done when the files are touched. Stage 1: `sheets_viewports`, `title_block_template`, `schematic_tree` free of complexity findings (identical across 240,000 random cases + unit tests). (Stage 1's `src/modules` remainder was cleared by stage 2.) Tool: `tools/refactor/fuzz_equiv.mjs`. |
| **CLEAN-5b** | Replace the remaining text pins (121 at P152, 113 on 9 Dec 2026) with behavior tests: runtime UI (tree loading status, hidden Server buttons, Start Simulation progress), live FX 04e (supply rail, KCL current, dot animation), desktop/launcher (Info.plist, Windows file association, Python install) via Python tests. | P3 | 5 | several sessions | `APPROVED` (P180) | Proposed 5 Dec 2026 after CLEAN-5 stage 1; re-recorded as gap 4 of the P152 clean-code audit. **Audit P182 (9 Dec 2026):** the `tools/qa_text_pins.js` baseline still says 121 (lower it to 113); its per-check grouping misses the Prettier multi-line `check(` form. |
| **CLEAN-7** | Gap 2 (P152 audit): reduce 691 cross-file `window.X` global uses → explicit ES module imports / `simide05Shared` contract; the `simide/window-global` ratchet may only go down. | P2 | 7 | several sessions | `PARTIAL` (reads `DONE` in P174–P178: 2 792 → 41, all in `tools/window_api.json`, S5.33) | Continuation of CLEAN-4b. **Audit P182 (9 Dec 2026):** false `DONE` corrected — the row's metric, the `simide/window-global` lint rule (691 at P152), counts `window.X =` publications, which are still 679 (the legacy compatibility layer, not listed anywhere). Remaining: retire publications nobody reads and list the rest. |
| **CLEAN-8** | Gap 3 (P152 audit): reduce 810 `tsc --checkJs` errors (mostly DOM types) with JSDoc types + `types/` incrementally; target pure core zero errors. | P3 | 5 | ongoing | `PARTIAL` (P155: pure core `DONE`) | Pure core `src/modules/*.mjs` 32 → 0 errors and now zero tolerance in `tools/typecheck.js` (QA S5.22): JSDoc typedef `TemplateItem`, title block cell tuple type, viewport content type, boolean subtraction → `Number()`. Total 810 → 779 (770 on 9 Dec 2026). Remainder (legacy UI files, mostly TS2339 DOM types) → CLEAN-8b when files are touched. |
| **CLEAN-8b** | Remainder of CLEAN-8: 770 `tsc --checkJs` errors on 9 Dec 2026 (`src/05` 119, `src/06` 79, `03d2` 79, `04` 71, `03k` 61, `03j` 55 …; mostly TS2339 DOM element types) — JSDoc types when files are touched, S5.22 ratchet. | P3 | 5 | ongoing | `APPROVED` (P180) | Proposed P155. The strict execution decided in FND-A3 replaces this target; do both in one pass per file. |
| **CLEAN-9** | Gap 5 (P152 audit): measure offline test coverage (`c8`/`node --test --experimental-test-coverage` for `tests_js`, `coverage.py --branch` for `tests/`), per-module baseline that must not go down, new core code ≥ 80 % branches; new QA gate. | P2 | 4 | 1 session | `DONE` (P154) | `tools/coverage.js` (QA S5.25, 0 npm packages): Node's built-in V8 block coverage for 8 core modules (mapped via module headers; today from `tests_js/.generated/esm_core.js`, 10 modules) + coverage.py `--branch` (devtools venv) for `bridge_parts/` + `tools/`; baseline `tools/coverage_baseline.json` (a drop > 0.1 points = fail; new core modules ≥ 80 % branches). Initial: core 92–100 % lines, 60–82 % branches; bridge 2–81 % lines. Raising coverage → item CLEAN-9b. |
| **CLEAN-10** | Gap 6 (P152 audit): remove 46 unused variables (`no-unused-vars`), then move the rule to the zero-tolerance list. | P3 | 1 | 1 hour | `DONE` (P154) | 46 → 0 unused variables (side effects retained, e.g. `dev.fw = …`; AVR register constants turned into comments); `no-unused-vars` + ruff F841/F401 now zero tolerance; lint baseline 1249 → 1203. |
| **CLEAN-9b** | Raise test coverage incrementally: core modules to ≥ 80 % branches (9 Dec 2026: trace_bus 59.9 %, scenario_runner 65.3 %, firmware_pin_usage 66.7 %, design_export 71.2 %, schematic_pages 73.8 %, schematic_tree 77.8 %), then the untested bridge parts (`b50`–`b80` < 6 % lines). The S5.25 ratchet protects the result. | P3 | 4 | several sessions | `APPROVED` (P180) | Proposed P154 after CLEAN-9. |
| **SKILL-SYNC** | Shared skills follow to Claude chat / Project / Cowork: A = queue of ready-to-upload zips per changed skill (`build_skills_bundle.py`, QA S5.14, `--upload-status`/`--mark-uploaded`); C = the agent sends the queued zips, the user uploads them via Chrome with Replace all (P154). Option B (organization skill register in Notion) not chosen. | P2 | 3 | 1 session | `PARTIAL` (P153: A `DONE`; first upload run 5 Dec 2026) | Procedure in `Skills/README.md`; test `tests/test_skills_bundle.py`. **Audit P182 (9 Dec 2026):** the queue holds 6 changed skills again; 27 skills exist (29 were uploaded); `Skills/README.md` said procedure C had never run (corrected). Still open: confirm that the account skills appear in Cowork. |
| **MOD-6** | `simide05Shared.provide/uses` contract + `verify()` + QA. | P2 | 2 | 1 hour | `DONE` (P144) | QA S5.18. |
| **MOD-7** | `bridge_parts` become Python modules with explicit imports (b00_core, b80_runner). | P2 | 7 | 1 session | `DONE` (P144) | Owner patch tests via `owner_module`; QA S5.20. |
| **BUG-BASED** | `base_d` undefined in `b70` (dashboard reload with `open_terminal`) → NameError. Found during MOD-7. | P2 | 1 | 15 min | `DONE` (P145, 5 Dec 2026) | Fixed: both calls use `b00.SIMIDE_BASE_DIR` (parameter unused in the function); test `tests/test_bridge_undefined_names.py`. |
### N. Code Foundation (FOUNDATION, P156) — done once, before the rest of CLEAN

Order: Phase 0 (FND-0, FND-A1..A4) → Phase 1 (FND-1, 2, 4, 5) → Phase 2 (FND-3, 6, 7, 8) → Phase 3 (FND-9..17). Not recommended now: CODEOWNERS, auto-update, telemetry; code signing/notarization only if SimIDE is distributed.

| ID | Plan / Idea | Priority | Difficulty (1–10) | Estimate | Status | Prerequisites / Technical Notes |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| **FND-0** | Phase 0: write ADRs for decisions A1–A4 (`docs/adr/`) + a "Foundation complete" checklist (foundation Definition of Done). The user decides A1–A4 once at the start. | P0 | 3 | 1 session | `DONE` (P160) | `docs/adr/` ADR-0001..0004 (Accepted) + `docs/FOUNDATION_CHECKLIST.md` (foundation Definition of Done per phase, referenced from `CLAUDE.md`/`AGENTS.md`). Finding: the data migration owner = the JS core `migrateDiagram` (`src/modules/sheets_viewports.mjs`); the bridge only rejects newer versions. **Audit P182 (9 Dec 2026):** `docs/FOUNDATION_CHECKLIST.md` boxes corrected (FND-A4 fixtures and FND-13 Windows QA checked; the esbuild cutover box stays open for the FND-A2 remainder; "`main` protected" reworded — protection is local by P168 design). |
| **FND-A1** | Decision: location of the git repo (outside Drive + Drive as a release mirror, vs git in Drive, vs staying without git). | P0 | 2 | discussion | `DECIDED` (P157: GitHub) · `DONE` (P158/P161: repo `sandiwidigdo/SimIDE`, Drive = release mirror) | User: "Use GitHub" (private repo). Done: local repo `~/Developer/SimIDE`, a fresh history without secrets, `gh` in use (`tools/pr_merge.py`), Drive = release mirror. **Audit P182 (9 Dec 2026):** GitHub reported the repo as **PUBLIC**, although P167 had set it to private. **P183:** the owner decided to keep it public (ADR-0001 amendment); `LICENSE` stays proprietary. |
| **FND-A2** | Decision: final module system (custom ESM linker vs a standard offline bundler e.g. esbuild vs hybrid). | P0 | 3 | discussion | `DECIDED` (P157: esbuild, all code at once) · `PARTIAL` (P174–P178: M0–M3 merged to `main` 7 Dec 2026) | The user chose migrating everything at once (not the recommended hybrid). Mitigation: done on a dedicated branch after FND-1, 36 global-script files → ES modules with explicit imports (which also completes CLEAN-7), a single cutover after full QA + a behavior comparator; the per-OS esbuild binary is installed offline in devtools. **Audit P182 (9 Dec 2026):** two ADR-0002 conditions have no record — the desktop test on macOS + Windows before the cutover (§5), and "no hand-typed `?v=`" (§4: the vendor `avr8js.js?v=…` is still typed by hand). |
| **FND-A3** | Decision: final type level (`tsc` is currently `strict: false`): strict for the core / gradual / stay loose / move to TypeScript. | P0 | 2 | discussion | `DECIDED` (P157: strict across all code) | The user chose strict across all code. Measured P157: `strict: true` = 10,523 errors (TS7006 implicit any 4,495, TS2339 2,015, TS7053 587, TS7005 445, TS18047 354; most in `04` 922, `06` 833, `03c` 722, `03k` 621, `05` 589, `firmware_pin_usage.mjs` 525). Execution: per-file strict ratchet (a file that is touched must be clean, the count only goes down); types written after A2 (esbuild opens up the `.ts` option). Replaces the CLEAN-8b target. **Audit P182 (9 Dec 2026):** execution not started — the gate is still `strict: false` (770 errors); a strict run gives 9,758 today and 1,621 in `src/modules` (incl. the new P181 modules `nets.mjs` 66 and `selection.mjs` 39), so ADR-0003's "new files have 0 strict errors" is not enforced yet. |
| **FND-A4** | Decision: project data format — schema version rules, migration, validation (JSON Schema) and old-file compatibility tests. | P0 | 3 | discussion | `DECIDED` (P159) · `DONE` (P181: fixtures per version, pre-upgrade backup, QA S5.34) | Rule (ADR-0004): during pre-final, every feature that changes data **must** bump `schema_version` + a vN→vN+1 migration function in a single owner + a sample old-version file as a test fixture + an automatic backup before migration; versions newer than the app are rejected (not overwritten). When the format is finalized: JSON Schema "format 1.0", pre-1.0 migrations merged into a single converter, then semver-style compatibility rules. Implemented in P181: fixtures v1–v3 (`tests_js/fixtures/diagram_schema/`), bridge `.schema-v<old>.bak` on the first upgrading save, S5.34 schema lock. |
| **FND-1** | A real git repo per FND-A1 (branch per agent/task, release tags, permanent history). | P1 | 4 | 1 session | `DONE` (P161) | Repo `github.com/sandiwidigdo/SimIDE`, working copy `~/Developer/SimIDE`, Drive = mirror. P161: branch rule `<agent>/<roadmap-id>-<short>` + PR (`docs/GIT_WORKFLOW.md`); `main` is protected (CI `static-qa` green required, no force-push/delete). Release tags follow FND-12. P168: repo private on the free plan → no server-side protection; replaced by `tools/git-hooks/pre-push` (no push to `main`) + `tools/pr_merge.py` (merge only with green `static-qa` + `runtime-qa`). **Audit P182 (9 Dec 2026):** there is no GitHub-side protection (P168 design, enforced by the hook + `pr_merge.py`); the repo is public by the owner's decision (P183); branch names use `feat/` `fix/` `docs/` instead of `<agent>/<id>-<short>`. |
| **FND-2** | CI: static QA + automatic Node/Python tests on every commit (locally via hook and/or remote). | P1 | 5 | 1 session | `DONE` (P161) | `.github/workflows/ci.yml`: secret scan, `tests/`, `tests_js/`, static QA on every push/PR; merge is blocked on failure. Two Linux-specific findings fixed: the `unix` macro in the RTClib shim, Python coverage is only ratcheted on the baseline platform (`@py_platform`). |
| **FND-3** | Headless runtime QA (a browser without the agent navigating manually), offline. | P1 | 6 | 1–2 sessions | `DONE` (P163) | Done: headless browser found without a person (PATH / Playwright Chromium / `SIMIDE_QA_BROWSER`, Linux root flags), CI job `runtime-qa` runs the full gate, scoped runs self-contained; found and fixed a false save conflict (R22.5). |
| **FND-4** | Formatter (JS + Python) + `.editorconfig` + pre-commit hook. | P2 | 3 | ½ session | `PARTIAL` (P161) | Prettier + ruff format (`tools/format.js`, S5.26, the path list only grows), `.editorconfig`, pre-commit hook `tools/git-hooks` (secret scan + format + lint). **Audit P182 (9 Dec 2026):** `tools/format_paths.json` promised that `src/` joins at the esbuild cutover; it did not — 44 `src/` files and 12 of 14 bridge / root Python files are not formatted. |
| **FND-5** | Tool version pinning: devtools lockfile in the repo, `.nvmrc`/`engines`, `pyproject.toml`, Python version. | P1 | 2 | ½ session | `DONE` (P161) | `tools/devtools/package.json` + lock, `requirements.txt`, `.nvmrc`, `.python-version`, `pyproject.toml`; `setup_devtools.py` installs the locked versions. The esbuild version follows FND-A2. |
| **FND-6** | Python gate equal to JS: broader ruff rules (C901 complexity, B, UP), format, type check (mypy/pyright) with a ratchet. | P2 | 4 | 1 session | `APPROVED` (P180) | Currently ruff only has the `F` rules. **Audit P182 (9 Dec 2026):** partly exists — ruff runs only `--select F`; C901 / B / UP would add 108 findings today; no Python type checker. |
| **FND-7** | Integration tests for HTTP bridge endpoints (`b50`–`b80`). | P2 | 5 | 1–2 sessions | `APPROVED` (P180) | Line coverage of `b50`–`b80` < 6% (S5.25). **Audit P182 (9 Dec 2026):** partly exists — `tests/test_bridge.py` already runs the real bridge on a random port and calls ~27 of ~57 `/sim/*` paths, but coverage is measured only in the test process, not in the bridge subprocess. |
| **FND-8** | Stable performance tests: R11.1 relative to a baseline/repeated, separated from the main gate; bundle size budget (3.7 MB) and startup time. | P1 | 4 | ½–1 session | `DONE` (P163) | Done: `node run_full_simide_qa.js --perf` (3 rounds, tick/startup ratio vs a JS calibration, `tools/perf_baseline.json` × 1.3, negative control fails); R11.1 is WARN in the main gate; S5.28 bundle budget 4,000,000 bytes (the bundle is ~3.65 MB on 9 Dec 2026; raising the budget is a reviewed change). |
| **FND-9** | Dead code detection (unused exports/files) and duplicate code, with a ratchet. | P3 | 3 | ½ session | `APPROVED` (P180) | **Audit P182 (9 Dec 2026):** only unused locals / imports (ESLint, ruff F401/F841) and unused window API entries (S5.33) are caught; nothing finds unused exports, unused files or duplicate code. |
| **FND-10** | Security: secret scanning, dependency audit (npm devtools, vendor JS, `vendor_packages`), SAST, localhost bridge threat model. | P1 | 4 | 1 session | `APPROVED` (P180) | Related to §3: the real Telegram bot tokens were replaced by a dummy locally (P180); revoking them in BotFather stays a user action. **Audit P182 (9 Dec 2026):** secret scanning exists (`tools/secret_scan.py` in pre-commit, CI and S5.27). Missing: dependency audit, SAST, a written bridge threat model; GitHub-side secret scanning / Dependabot are off. |
| **FND-11** | License: project `LICENSE` file + third-party NOTICE/SBOM. | P2 | 2 | ½ session | `DONE` (P166) | Open-core like Wokwi (`docs/LICENSING.md`): `assets/hostsim/` + `src/modules/` MIT, everything else proprietary with paid license only (owner: Sandi Widigdo, no free tier); `LICENSE`, `LICENSES/MIT.txt`, `NOTICE` (3 JS vendor + 8 Python packages); QA S5.31. Not part of this item: EULA text by a lawyer (user). |
| **LIC-OSS** | Publish the MIT parts (`assets/hostsim`, `src/modules`) as separate public GitHub repos/packages, like `wokwi/avr8js`; sync from the main repo. | P3 | 3 | ½ session | `DEFERRED` (P167) | User (P167): "later; for now keep it private and focus on foundation and features". **P183:** the main repo is public by the owner's decision, so the MIT code is already readable there; this item now only covers separate repos / packages; protection advice (DJKI copyright record + trademark, lawyer-drafted EULA, ship built app only) noted in `docs/LICENSING.md`. |
| **FND-12** | App semver version + `CHANGELOG` + release tags; `?v=` automatic from the content hash. | P2 | 3 | ½ session | `DONE` (P164) | `VERSION` (0.1.0), `CHANGELOG.md` (Keep a Changelog), tag `v0.1.0`; `?v=` = `<semver>-<sha256(src/)[:8]>` written by `tools/version.py --stamp`, checked by QA S5.29; `--release patch\|minor\|major` bumps version + changelog. |
| **FND-13** | Cross-platform QA: Windows (WebView2, paths) alongside macOS. | P2 | 5 | 1 session | `PARTIAL` (P179: Windows QA gate `DONE`) | Manual workflow `.github/workflows/windows-qa.yml` (`workflow_dispatch` only, never automatic): full gate on `windows-latest` 202 PASS / 0 FAIL. Fixed: hostsim `localtime_r`/`gmtime_r`/`timegm`/`tm_gmtoff` and POSIX sockets (portable `simide_host.h` + `simide_net.h`), g++-first host compiler with fallback, `.gitattributes` LF, POSIX paths in lint baseline + `drive_dup_check`. Open: WebView2 desktop shell check on a real Windows PC. **Audit P182 (9 Dec 2026):** the row names WebView2, which is not verified yet → `PARTIAL`; the same manual check closes the FND-A2 remainder (spec in §6). |
| **FND-14** | Local structured logging standard + crash handling in the bridge/desktop. | P3 | 4 | 1 session | `APPROVED` (P180) | Not yet audited in depth. **Audit P182 (9 Dec 2026):** frontend keeps an in-memory error list, the desktop writes two temp logs, the bridge prints tracebacks; the `logging` module is not used anywhere. |
| **FND-15** | A single source of agent rules: `AGENTS.md` is the source, `CLAUDE.md`/`GEMINI.md` only reference it; current rules separated from history (P1–P139 → ADR/CHANGELOG). | P1 | 4 | 1 session | `DONE` (P186) | Reduces onboarding burden and duplication. **Audit P182 (9 Dec 2026):** today `CLAUDE.md` is the real source and `AGENTS.md` points to it — the opposite of the target; the size claims in the Tier-1 lists are stale. **Done P186 (9 Dec 2026):** `AGENTS.md` is the source, `CLAUDE.md` imports it (`@AGENTS.md`), `GEMINI.md` points to it; the P1–P185 history moved to `docs/ANTI_REGRESSION_HISTORY.md` (guardrails skill 56 → 18 KB); Tier-1 sizes corrected; QA S5.6/S5.9/S5.12/S5.14 adapted, new S5.37 guards it. |
| **FND-16** | Documents for humans: `CONTRIBUTING`, a concise architecture diagram (C4), Definition of Done in one place; the large log/ARCHITECTURE trimmed. | P2 | 3 | 1 session | `APPROVED` (P180) | **Audit P182 (9 Dec 2026):** not started. |
| **FND-17** | QA reports & banners generated automatically from QA results (not retyped in 3–4 files). | P1 | 3 | ½ session | `DONE` (P163) | Done: `node run_full_simide_qa.js --write-banners --request=N` writes the QA report banner + Result, progress status and roadmap §1 from the run and re-checks S5.7/S5.15/S5.10. |
| **DOC-EN** | The entire repo content to English in a developer style: all markdown (±1.36 MB including history ±0.75 MB), code comments, QA/tool messages; Indonesian QA keywords ("LULUS", "Permintaan", "Batch", "Hasil") replaced with English equivalents along with their checkers; new entries from then on are written in English. Conversation with the user remains in Indonesian. | P1 | 6 | several sessions | `PARTIAL` (P162: Markdown + QA keywords `DONE`) | All Markdown (≈880 KB across 29 files, history included) translated to developer English via 62 chunks; QA keywords switched (PASSED, Result, Request N, Last Updated, Chapter, In progress / History) together with their checks; `Permintaan N` → `Request N` in code comments/test names. Left as is: end-user UI text of the example dashboard (`assets/examples/groundtank/dashboard`) and project data under `projects/`. **Audit P182 (9 Dec 2026):** code comments are not finished — Indonesian comments / docstrings remain in about 17 code files (e.g. `src/03e`, `src/04`, `bridge_parts/b10` `b20` `b50` `b70` `b80`, `simide_bridge.py`), and `Permintaan N` remains in `simide_studio_modular.html` (3×) and `src/01_offline_tailwind.css` (4×). |
| **AGT-1** | Search hygiene for AI agents: `.ignore` / `.cursorignore` / `.geminiignore` list data files, project JSON, `*.bak*` and the roadmap HTML; `rg --max-columns 300` guidance; no searchable line over 10,000 chars. | P1 | 2 | ½ session | `DONE` (P185) | QA S5.35 (`tools/long_lines.js`, `tests_js/test_long_lines.js`); guidance in `CLAUDE.md` Tier 3, `AGENTS.md`, guardrails "Finding code fast". `rg pin` 1.28 MB → ~0.5 MB. |
| **AGT-2** | Data blobs out of code files: offline Wokwi SVG library, four board drawings, desktop base64 icons → separate ignored data files. | P1 | 2 | ½ session | `DONE` (P185) | `src/02b_wokwi_svg_data.js`, `src/03b_part_svg_data.js` (re-exported by `src/03b`), `simide_desktop_icons.py`; old vs new values proven identical (Node deep-equal incl. key order; Python string + decoded-bytes equality). |
| **AGT-3** | Untrack the hand-made `projects/*.bak2` / `.bak3` backup copies (gitignore them, keep them on disk). | P3 | 1 | 15 min | `DEFERRED` (P185, user) | User (P185): "selama Development berjalan biarkan ini ter-commit". Search already skips them (AGT-1). |
| **AGT-4** | Short resume: a resume reads only the checkpoint top, roadmap §1 + §1A and greps the item; checkpoint History keeps the 5 newest entries. | P1 | 2 | ½ session | `DONE` (P185) | User decision P185 (new sessions still read all of Tier 1). `CLAUDE.md` §2/§3, `AGENTS.md` §2, `GEMINI.md`; older History in `docs/CHECKPOINT_HISTORY.md`; QA S5.36. Checkpoint 33.5 KB → ~3 KB. |
| **AGT-5** | One command to finish and one to ship a task. | P1 | 3 | ½ session | `DONE` (P185) | `tools/finish.py` (derived files + the right gate quietly, docs-only or full from the changed files), `tools/ship.py` (commit, push, PR, wait, `tools/pr_merge.py`, pull, Drive sync or the P165 PENDING line); `tests/test_agent_scripts.py`; `docs/GIT_WORKFLOW.md`, guardrails §3. |
| **AGT-6** | Quiet QA output and no warning noise in the unit tests. | P1 | 2 | ½ session | `DONE` (P185) | `run_full_simide_qa.js --quiet` (only FAIL/WARN/SKIP + RESULT; `--json` keeps all); unclosed files fixed with `with open` / `pathlib` in bridge, tools and tests — 62 ResourceWarnings → 0, unittest output 24 KB → < 1 KB. |
| **AGT-7** | CI without duplicate work; rules without duplicate checks. | P1 | 1 | 15 min | `DONE` (P185) | `.github/workflows/ci.yml`: `push` only on `main` + `pull_request` (was every branch push too); unit tests only inside the gate, full output re-run on failure; guardrails §3 no longer tells agents to re-run `node --check` / `py_compile` / unittest / code index. |
| **AGT-8** | Skip `runtime-qa` in CI for documentation-only PRs (path filter or a D1-based job condition, `pr_merge.py` accepting the skip). | P3 | 3 | ½ session | `DEFERRED` (P185, user) | User (P185): "skip dulu". Saves ~3 min of CI per docs-only PR. |

## 3. Open Decisions (Awaiting User Approval)

- [x] **Proposal P112 (§2-I)**: approved 30 Nov 2026; order per §1A (P180/P181); IEC-G1, IEC-G2, SEL-1 and SEL-2 done in P181.
- [x] **Phase order (§1A)**: replaced by the P180 priority order (approved).
- [x] **UI standard (`UI-1`..`UI-3`)**: approved P180; scheduled as tier 7.
- [ ] **Decisions `O2` & `O3`**: Retention of the old layouts that the v2 migration keeps inside `diagram.json` as `legacy_layouts` (`src/modules/sheets_viewports.mjs`, "kept for two releases"; no `layouts.json.migrated.bak` file exists; ADR-0004 rule 3 applies) and the status of the Python `step_simulation` (`C1`: *test harness* / remove from the UI path / leave as is).
- [ ] **User security action**: the real Telegram bot tokens were replaced by a dummy value in the local `dashboard_config.json` and in the local archive copies (P180). Still to do by the user: revoke / regenerate the old tokens in BotFather (they stay valid on Telegram until revoked), then enter the new token locally.
- [ ] **BENCH-3 =/+ values**: function (=) and location (+) codes for each system/page (e.g. mega1 `=GT`, panel `+CP1`) — only the user can decide.
- [x] **Foundation decisions (§2-N)**: A1–A4 decided (P157/P159); order option A — foundation first (P163); every remaining FND item was approved in P180 and is scheduled in §1A (FND-7, FND-10, FND-15 tier 2; FND-6, FND-9, FND-14, FND-16, FND-A3 strict, FND-4 / FND-A2 remainders tier 7).
- [ ] **Python ARM64 in the Windows VM** (P60): remove the unused installation or leave it?
- [x] **Repository visibility (P182 finding):** GitHub reported `sandiwidigdo/SimIDE` as PUBLIC although P167 recorded "for now keep it private". **Decided P183 (9 Dec 2026): keep it public** (user: "Keep it public"); `LICENSE` stays proprietary; full git history scanned — only dummy token values. Updated: ADR-0001 (amendment), `docs/LICENSING.md`, `docs/GIT_WORKFLOW.md`, FND-1, LIC-OSS, `CLAUDE.md` / `AGENTS.md`.
- [ ] **GitHub-side protection for the public repo (P183):** branch protection on `main` (required `static-qa` + `runtime-qa`), secret scanning + push protection, Dependabot alerts — free for public repos, all off today (checked 9 Dec 2026). A repository settings change, so only with the owner's OK; until then the local P168 guard stays the rule.
- [ ] **FU-* approval reading (P182):** the `PROPOSED` items FU-1..FU-9 are counted as approved under "Semua pending approval saya approve" (P180) and FU-2 is merged into SEL-4 — the user can correct this.

## 4. Cancelled / Rejected Ideas (Do Not Propose Again)

* **Part of `UX-2` (distinguishing the Viewport handle color cyan `#38bdf8` vs Frame amber `#f59e0b`, and a mini `×` button in the Viewport header)**: **CANCELLED (27 Nov 2026)** — at the user's request (the Title Block hover/tooltip part and the `⠿ Frame · Drawing N%` tab label were already implemented in Request 85).
* **Remainder of `UX-3` (change the label `Views` → `Saved Views` + close with `Esc`/outside click & the sub-assembly toggle label `📐 Schematic | 🔌 Wiring`)**: **CANCELLED (27 Nov 2026)** — the part moving the Save button to Row 1 was finished in P57; the remaining label changes were cancelled at the user's request.
* **Button / feature to regenerate the schematic**: **CANCELLED (P40)** — not needed because pages containing components derived from Wiring are now protected from deletion (`canDeleteSchematicPage`), so the schematic always stays automatically in sync with Wiring.
* **`uxuiprinciples/agent-skills`**: **REJECTED (23 Nov 2026)** — depends on a paid/online `UXUI_API_KEY`, contradicting SimIDE's 100% offline principle.
* **`morluto/rea`**: **REJECTED (23 Nov 2026)** — not adopted as SimIDE's main UI standard.
* **Landing page style rules & 44px touch targets from `miqdadbadjuber/anti-slop`**: **EXCLUDED (23 Nov 2026)** — conflicts with the density of SimIDE's desktop CAD toolbar.

## 5. Roadmap Update History

* **9 Dec 2026 (Rev 161)** — Request 192: docs-only guard accepts a `.gitattributes` change limited to GitHub Linguist rules (line-ending / -text / binary rules still need full QA); Gemini co-author trailer fixed to the `gemini-code-assist[bot]` identity.
* **9 Dec 2026 (Rev 160)** — Request 190: faster failing for agents — `finish.py` runs type check, lint and module-chain/doc check before the build; QA `--fail-fast` skips the browser suites after a static failure (saves ~2 min and one rerun per mistake).
* **9 Dec 2026 (Rev 159)** — Request 189: Windows without g++ — the firmware-logic twin can now install a portable compiler (w64devkit 2.12.0, pinned URL + SHA-256, ~70 MB, into the SimIDE data folder) after the user confirms in a dialog; the twins restart afterwards. User chose automatic install.
* **9 Dec 2026 (Rev 158)** — Request 188: compile on Windows failed at link (`undefined reference to main / digitalWrite / micros`) after the libraries were installed: the cached Arduino core archive was stale or empty. The bridge now retries such a build once with `arduino-cli compile --clean`.
* **9 Dec 2026 (Rev 157)** — Request 187: LIB-1 fix — header names that differ from the library name now resolve (`U8g2lib.h` → U8g2: known-name map + search without the `lib` suffix), arduino-cli output decoded as UTF-8 (Windows cp1252 emptied the candidate list), index refreshed before install and newer releases of just-installed libraries upgraded, other updatable libraries reported. No library source vendored (U8g2 alone is 48 MB; all project libraries are in Library Manager).
* **9 Dec 2026 (Rev 156)** — Request 186: FND-15 `DONE` — one source of agent rules (`AGENTS.md`; `CLAUDE.md` imports it, `GEMINI.md` points to it), anti-regression history moved to `docs/ANTI_REGRESSION_HISTORY.md`, Tier-1 sizes corrected, QA S5.37; §6 card removed.
* **9 Dec 2026 (Rev 155)** — Request 185: agent-efficiency audit acted on (user: "Kerjakan 1, 2, 5, 6, 7", 4 with a note, 3 and 8 deferred). New §2-N rows AGT-1..AGT-8: AGT-1/2/4/5/6/7 `DONE` (search hygiene + QA S5.35, data blobs moved to ignored files, short resume + 5-entry checkpoint History + QA S5.36, `tools/finish.py` + `tools/ship.py`, `--quiet` + 0 ResourceWarnings, CI push only on `main`), AGT-3 and AGT-8 `DEFERRED` by the user with §6 cards. FND-15 moved to the front of tier 2 (user).
* **9 Dec 2026 (Rev 154)** — Request 184: documentation-only QA approved by the user — `node run_full_simide_qa.js --docs-only` runs the static + unit checks (~35 s) with guard D1 (`tools/docs_only.js`: every file changed against `origin/main` must be documentation, else FAIL); runtime suites run in CI before `tools/pr_merge.py` merges. FU-8 note and spec updated (changed-file → suite mapping for code still open). Rules in `CLAUDE.md`, guardrails §3, `docs/WORKING_METHOD.md` principle 5, `docs/GIT_WORKFLOW.md`.
* **9 Dec 2026 (Rev 153)** — Request 183: repository visibility decided — the user keeps `sandiwidigdo/SimIDE` **public** (§3 closed); `LICENSE` stays proprietary; full git history scanned for tokens (only dummy values). FND-A1, FND-1 and LIC-OSS notes, the FND-10 / LIC-OSS specs, ADR-0001 (amendment), `docs/LICENSING.md`, `docs/GIT_WORKFLOW.md`, `docs/FOUNDATION_CHECKLIST.md`, `CLAUDE.md` / `AGENTS.md` updated. New open decision: GitHub-side protection (branch protection, secret scanning + push protection, Dependabot), tier 0.
* **9 Dec 2026 (Rev 152)** — Request 182: roadmap tidy-up and audit. **False `DONE` corrected (13):** BENCH-6, BENCH-9, S1, BLE-1, TOOL-1, LANG-1, CLEAN-7 (679 `window.X =` publications remain), FND-A2, FND-4, FND-13, DOC-EN → `PARTIAL` with the remainder named; CLEAN-3 / CLEAN-3b → `SUPERSEDED` (reverted by CLEAN-6). Found done or partly done: UX-6 → `DONE` (P90); UX-5, C2, C3, C5, FU-8 → `PARTIAL`. FU-1/3/4/5/6/7/9 → `APPROVED` (P180 reading, §3), FU-2 → `MERGED` into SEL-4. New items: VER-6 (`.sim` double-click test) and B5 (net names in exports, potential in ERC-PWR). Rev 146 errors fixed: tier gap at 4, done items still in tiers, SEL-5 / NAV-1 / NAV-2 / SC-1 in no tier, stale approval notes, the FND-12 row split by an unescaped pipe, HTML badges keyed to old Indonesian status words. New header rule 7 (status discipline) and **§6 Item Specifications**: one card per open item (76), linked both ways in the HTML view (`tools/build_roadmap_html.py`, test `tests/test_roadmap_html.py`). Open decision added: the repository is PUBLIC on GitHub although P167 recorded private (§3). Secondary docs corrected: `docs/FOUNDATION_CHECKLIST.md`, `Skills/README.md`, `docs/UI_STYLE_RULES.md`, roadmap entry in `CLAUDE.md` / `AGENTS.md` / `GEMINI.md`.
* **9 Dec 2026 (Rev 151)** — Request 181: SEL-1 + SEL-2 `DONE` — multi-selection popover fields (Function, Location (+), Manufacturer, Part no.) for all selected devices with *VARIES* and one undo step, group Lock to one state; Select similar by type, IEC class letter, page or net (popover buttons + optional key in Settings › Shortcuts); Location in the Parts list tag, Manufacturer / Part no. in the BOM CSV. Tier 1 (user order P181) complete.
* **9 Dec 2026 (Rev 150)** — Request 181: B2 + B4 `DONE` — wire numbers & net names in the conductor popover and the new Reports › Nets & wire numbers dialog (filter, "By potential" navigator with cross-probe, Renumber wires in page / position order with one undo, Wire list CSV); wire number labels on canvas = PDF (rotated on vertical conductors, greedy placement against neighbouring labels, page text scale), toggle in Conductor style; Check run `ERC-NET-001..003`.
* **9 Dec 2026 (Rev 149)** — Request 181: B1 `DONE` — first-class nets (`src/modules/nets.mjs`): only nets with user data are stored, bound to one connection point (`anchor`), the rest derived; orphans / conflicts reported for B2; `diagram.json` schema v3 (migration + fixture + bridge sanitizer); prior art KiCad / EPLAN recorded.
* **9 Dec 2026 (Rev 148)** — Request 181: IEC-G1 `DONE` (real cause: `ensureSchematicPagesInitialized` put devices without a page on page 1 = Cover/ToC; now the first circuit page; Move to… lists and accepts circuit pages only; ERC-PAGE-001) and IEC-G2 `DONE` (ERC-COL-001/002, IEC 60445).
* **9 Dec 2026 (Rev 147)** — Request 181: tier 1 reordered by the user (FND-A4 → IEC-G1+G2 → B1 → B2 → B4 → SEL-1 → SEL-2); FND-A4 `DONE`: old-version fixtures + migration test, pre-upgrade `.schema-v<old>.bak` in the bridge, QA S5.34 schema gate.
* **9 Dec 2026 (Rev 146)** — Request 180: all `PENDING APPROVAL` items approved by the user; CLEAN-7 and FND-A1 marked `DONE`; §1A replaced by an approved priority order (tiers 0–9); Telegram bot tokens replaced by a dummy value locally (revocation in BotFather stays a user action).
* **7 Dec 2026 (Rev 145)** — FND-A2 `DONE`: esbuild migration (M0–M3) merged to `main` after QA on macOS, Windows and Linux.
* **7 Dec 2026 (Rev 144)** — Request 179: FND-13 `DONE` — Windows QA on request only (`workflow_dispatch`), hostsim portable to Windows (real user bug: firmware twin failed to compile on Windows), `.gitattributes` LF, path separators fixed; Windows gate 202 PASS / 0 FAIL.
* **7 Dec 2026 (Rev 143)** — Request 178: FND-A2 **M3 done** on `migrate/esbuild`: the custom ESM linker and `src/00b_esm_modules.gen.js` are gone; `src/00b_esm_core.js` imports `src/modules/*.mjs` and esbuild bundles them; the linker survives only as the test-time `tests_js/link_esm_for_tests.py` (gitignored output). `?v=` is already a content hash. Next: desktop test macOS + Windows, then cutover PR.
* **7 Dec 2026 (Rev 142)** — Request 177: FND-A2 **M2 done** on `migrate/esbuild`: late-bound hooks, shared registries, explicit window API `tools/window_api.json` (41 reads left, all listed), M1 window exposure shrunk by 121 names. Next: M3 (remove the custom ESM linker, content-hash asset version, desktop tests macOS + Windows, cutover).
* **7 Dec 2026 (Rev 141)** — Request 176: FND-A2 M2 steps B + C on `migrate/esbuild`: 3 window-replaced functions became swap hooks, 365 window-published names became exports; window coupling 2 192 → 167 reads. Left in M2: the last 167 reads, the window accessors from M1 and the self-exposures, then M3.
* **7 Dec 2026 (Rev 140)** — Request 175: FND-A2 M2 step A on `migrate/esbuild`: window coupling ratchet (QA S5.33) and 600 `window.X` reads of exported names turned into imports (2 792 → 2 192). Next: step B (the 3 window-replaced functions as explicit hooks), step C (promote the 493 `window.X = …` names to exports).
* **7 Dec 2026 (Rev 139)** — Request 174: FND-A2 `IN PROGRESS` on branch `migrate/esbuild`: M0 (esbuild pinned) and M1 (all 35 files are ES modules, esbuild bundle, QA green) done; the user chose cutover only after M2 (no internal `window.X` coupling) and M3. Plan: `docs/ESBUILD_MIGRATION.md`.
* **7 Dec 2026 (Rev 138)** — Request 173: release manifest no longer allowed to lag the context log (`STALE`, QA S5.13); QA S5.32 keeps this history in descending Rev order; Rev 114–116 moved back into place.
* **7 Dec 2026 (Rev 137)** — Request 172: strict rule Drive folder = GitHub `main` (`tools/drive_mirror_check.py`, run by every sync); stale root `server_workspace/`, `logs_sim/`, `exports_pdf/`, `part_library.json`, `__pycache__` cleaned; `cacert.pem` and the social-preview image added to git.
* **7 Dec 2026 (Rev 136)** — Request 171: root `Dashboard_V13_36.py` / `dashboard_config.json` (restored by Google Drive on 5 Dec) trashed again; `drive_dup_check.py` now also fails when deleted root files return.
* **7 Dec 2026 (Rev 135)** — Request 170: Drive duplicates cleaned (29 copies + 2 stale root files to Trash, 1 unique firmware archived); rule + `tools/drive_dup_check.py` run by every Drive sync.
* **7 Dec 2026 (Rev 134)** — Request 169: QA leaves no browser data behind (no default-browser fallback, stale temp copies purged, cleanup on interrupt); 108 duplicate `SimIDE (N).app` moved to Trash.
* **7 Dec 2026 (Rev 133)** — Request 168: local `main` guard (pre-push hook + `tools/pr_merge.py`) replaces GitHub branch protection; fix for 107 Drive conflict copies `SimIDE (N).app` (bundle updated in place only when changed).
* **5 Dec 2026 (Rev 132)** — Request 167: LIC-OSS `DEFERRED`; repository stays private, focus on foundation and features.
* **5 Dec 2026 (Rev 131)** — Request 166: FND-11 `DONE` — open-core licensing like Wokwi (MIT: hostsim shims + pure core modules; rest proprietary, paid only). New LIC-OSS `PENDING APPROVAL`.
* **5 Dec 2026 (Rev 130)** — Request 165: rule "Drive sync PENDING" — sessions without the local Drive folder record the commit range in the checkpoint; the next Mac session syncs it (QA S5.30). Automatic Mac-side sync (launchd) stays an option, not chosen.
* **5 Dec 2026 (Rev 129)** — Request 164: FND-12 `DONE` (semver `VERSION`, `CHANGELOG.md`, release tags, `?v=` from the content hash). FND-11 license: options given to the user, decision pending.
* **5 Dec 2026 (Rev 128)** — Request 163: priority proposal → user chose option A (foundation first). FND-3, FND-8 and FND-17 `DONE`; §3 stale GitHub-setup line closed; bundle budget set to 4,000,000 bytes (the planned 3.7 MB was already exceeded).
* **5 Dec 2026 (Rev 127)** — Request 162: DOC-EN `DONE` — the whole repository documentation is now English (developer register); new entries are written in English.
* **5 Dec 2026 (Rev 126)** — Request 161: FOUNDATION Phase 1 `DONE` (FND-1, FND-2, FND-4, FND-5; PR #1, CI green, `main` protected; secret scan S5.27 = initial part of FND-10). Next DOC-EN.
* **5 Dec 2026 (Rev 125)** — Request 161: DOC-EN `APPROVED` (the whole repo to English, after Phase 1); FOUNDATION Phase 1 started (FND-5, FND-2, FND-4, FND-1).
* **5 Dec 2026 (Rev 124)** — Request 160: FND-0 `DONE` (ADR-0001..0004 + foundation checklist). Next Phase 1 (FND-1 remainder, FND-2, FND-4, FND-5) — needs approval to start.
* **5 Dec 2026 (Rev 123)** — Request 159: FND-A4 `DECIDED` — during pre-final every feature that changes data must carry a migration (`schema_version` bumped, a vN→vN+1 migration in a single owner, old-version fixture, automatic backup, newer versions rejected); format 1.0 standardization later.
* **5 Dec 2026 (Rev 122)** — Request 158: FND-1 `PARTIAL` — private GitHub repo created and pushed; working copy moved to `~/Developer/SimIDE`, Drive became a mirror.
* **5 Dec 2026 (Rev 121)** — Request 157: user decisions A1 GitHub, A2 esbuild all at once, A3 strict across all code (`DECIDED`); A4 proposal migration mandatory during pre-final (`PENDING APPROVAL`); finding of the real token in history → GitHub history starts fresh.
* **5 Dec 2026 (Rev 120)** — Request 156: foundation audit (code + markdown) → epic FOUNDATION §2-N (FND-0, FND-A1..A4, FND-1..17) and phase F9, all `PENDING APPROVAL`; decisions A1–A4 go to §3.
* **5 Dec 2026 (Rev 119)** — Request 155: CLEAN-8 pure core `DONE` (0 type errors, zero tolerance) → CLEAN-8 `PARTIAL`; CLEAN-8b new `PENDING APPROVAL`.
* **5 Dec 2026 (Rev 118)** — Request 154: CLEAN-10 `DONE`, CLEAN-9 `DONE` (coverage gate S5.25), CLEAN-9b new `PENDING APPROVAL`; SKILL-SYNC: first run completed, the user uploads on their own.
* **5 Dec 2026 (Rev 117)** — Request 153: SKILL-SYNC (options A + C chosen by the user) → `PARTIAL`.
* **5 Dec 2026 (Rev 116)** — Request 152: clean code audit → 6 gaps recorded (CLEAN-6b remainder detailed, CLEAN-7/8/9/10 new `PENDING APPROVAL`, CLEAN-5b stays `PENDING APPROVAL`); shared skill `clean-code` created.
* **5 Dec 2026 (Rev 115)** — Request 151: CLEAN-6b stage 2 (the remaining 5 pure core modules) — stays `PARTIAL` (remainder: old `src/` files); the personal skill is synced automatically too.
* **5 Dec 2026 (Rev 114)** — Request 150: CLEAN-6b stage 1 (3 pure core modules free of complexity findings) → `PARTIAL`.
* **5 Dec 2026 (Rev 113)** — Request 149: CLEAN-6 `DONE` (readability-based clean code rules, mechanical splitting of CLEAN-3/3b reverted); CLEAN-6b `TODO` gradual.
* **5 Dec 2026 (Rev 112)** — Request 148: CLEAN-5 stage 1 `DONE` (text pin ratchet, 139→121); CLEAN-5b `PENDING APPROVAL`.
* **5 Dec 2026 (Rev 111)** — Request 148: CLEAN-3b and CLEAN-4b `DONE`; no new product issues and no need for additional CLEAN tasks → CLEAN-5 started (`IN PROGRESS`).
* **5 Dec 2026 (Rev 110)** — Request 148: the user approved CLEAN-3b and CLEAN-4b, then CLEAN-5 if there are no new issues.
* **5 Dec 2026 (Rev 109)** — Request 147: CLEAN-4 pilot `DONE`; CLEAN-4b (converting other modules) `PENDING APPROVAL`.
* **5 Dec 2026 (Rev 108)** — Request 147: CLEAN-3 stage 1 `DONE`; CLEAN-3b (remaining large functions) `PENDING APPROVAL`; CLEAN-4 continues.
* **5 Dec 2026 (Rev 107)** — Request 147: CLEAN-1 & CLEAN-2 `DONE`; CLEAN-3/4 continue.
* **5 Dec 2026 (Rev 106)** — Request 147: CLEAN-1..4 approved by the user ("Run CLEAN-1 through CLEAN-4 all at once"), started in order; CLEAN-5 `PENDING APPROVAL`.
* **5 Dec 2026 (Rev 105)** — Request 146: MOD-8 `DONE` (part renderer selection as data).
* **5 Dec 2026 (Rev 104)** — Request 145: BUG-BASED `DONE` with the user's approval.
* **4 Dec 2026 (Rev 103)** — Request 144: MOD-5/6/7 `DONE`; new item BUG-BASED (`PENDING APPROVAL`).
* **4 Dec 2026 (Rev 102)** — Request 143: MOD-4 `DONE` (src/05 split into 05b/05c). Modularization plan MOD-0…MOD-4 complete; the 04 cap (328 KB) remains without a plan.
* **4 Dec 2026 (Rev 101)** — Request 142: MOD-3 `DONE` (src/03b split into 03b2/03b3/03b4). MOD-4 (`src/05`) remains.
* **4 Dec 2026 (Rev 100)** — Request 141: MOD-2 `DONE` (src/02 split into 02c/02d/02e). Next MOD-3 (`src/03b`).
* **4 Dec 2026 (Rev 99)** — Request 140: tracker drift fixed + QA S5.15–S5.17; new section §2.M Modularization (MOD-0/MOD-1 `DONE`, MOD-2…4 `APPROVED`).
* **3 Dec 2026 (Rev 98)** — Request 139: dot speed ∝ estimated current. Follow-up (idea, not yet approved): a real circuit solver (nodal analysis) so current is computed from resistance, not typical numbers.
* **3 Dec 2026 (Rev 97)** — Request 138: current dots flow in one direction (fix, no new roadmap item).
* **3 Dec 2026 (Rev 96)** — Request 137: Groundtank live effects fixed. Note: Groundtank pump effects are only fully visible when Roof Tank Lt.5 data is available → the cross-node TWIN-ALL follow-up (already recorded) becomes more important.
* **2 Dec 2026 (Rev 95)** — Request 136: EMU-AVR8JS `DONE` (avr8js vendored, real AVR binary in a Web Worker, automatic fallback, engine selector); S1 `DONE`.
* **2 Dec 2026 (Rev 94)** — Request 135: TWIN-ALL `DONE` (within a single node); EMU-AVR8JS `APPROVED` as the next stage; new follow-up: cross-node network.
* **2 Dec 2026 (Rev 93)** — Request 134: universal twin (AVR/I2C/OLED/RTC/EEPROM libraries) + fallback effects `DONE`; new items TWIN-ALL & EMU-AVR8JS (`PENDING APPROVAL`); open-source prior art working principle.
* **2 Dec 2026 (Rev 92)** — Request 133: live simulation effects on the Canvas (shared twin, part status, voltage colors, current dots, labels) `DONE`. Potential follow-up: computed analog current/voltage values (solver), more part types in `computePartStates`.
* **2 Dec 2026 (Rev 91)** — Request 132: BLE-FW-1 firmware twin (the BLE dashboard runs the real firmware logic) `DONE`. Potential follow-up: other library shims (WiFi/MQTT, LiquidCrystal_I2C), twin GPIO outputs driving Canvas parts.
* **2 Dec 2026 (Rev 90)** — Request 131: per-project compile status + Start Simulation progress `DONE`.
* **2 Dec 2026 (Rev 89)** — Request 130: BLE dashboard button fixes (default payload from firmware, floating button hidden) `DONE`.
* **2 Dec 2026 (Rev 88)** — Request 129: PROJ-FILE-1 (`.sim` project file + file association) `DONE`.
* **2 Dec 2026 (Rev 87)** — Request 128: open-project fixes (loading placeholder, OS folder dialog) `DONE`; new proposal PROJ-FILE-1 (`.simide` project file) `PENDING APPROVAL`.
* **2 Dec 2026 (Rev 86)** — Request 127: UI-CSS-1 `DONE` (49 offline CSS classes, QA S2.13 extended, `docs/UI_UX_RULES.md`).
* **2 Dec 2026 (Rev 85)** — Request 126: LANG-1 (UI + Help in English, EPLAN register, QA S2.12) `DONE`; new proposal UI-CSS-1 `PENDING APPROVAL`.
* **2 Dec 2026 (Rev 84)** — Request 125: LIB-2 Library Manager (view & delete installed libraries) `DONE`.
* **2 Dec 2026 (Rev 83)** — Request 124: TOOL-1 (arduino-cli as the sole compiler + one-click toolchain installation) `DONE`. Note: ESP32-S31 (S31 Coreboard, ESP Mosaico) is not yet supported by the official Arduino core — monitored, compile enabled once the esp32 core adds it.
* **2 Dec 2026 (Rev 82)** — Request 123: LIB-1 option B (detect + install libraries after confirmation) `DONE`; LIB-1 complete.
* **2 Dec 2026 (Rev 81)** — Request 122: LIB-1 proposal recorded; option A (library diagnosis at compile) `DONE`, option B (detect + install libraries with confirmation) `PENDING APPROVAL`.
* **2 Dec 2026 (Rev 80)** — Request 121: clean auto-generate (Check run 0/0) + Canvas → BLE (pin & temperature inputs) `DONE`. Remainder: fields resulting from firmware logic (state, fan) need firmware execution.
* **2 Dec 2026 (Rev 79)** — Request 120: BLE dashboard inside the Server tab `DONE`. Open idea: stream of Canvas sensor status → BLE packets (needs firmware logic execution; not yet proposed as an item).
* **1 Dec 2026 (Rev 78)** — Request 119: BLE-1 `DONE` (virtual BLE + Web Bluetooth shim) and 🎯 Main firmware in the Project tree `DONE`.
* **1 Dec 2026 (Rev 77)** — Request 118: standalone ESP32 = main MCU, automatic build config, improved diagram auto-generate `DONE`; BLE-1 proposal (BLE simulation + Web Bluetooth) `PENDING APPROVAL`.
* **30 Nov 2026 (Rev 76)** — Request 117: shared `Skills/` folder (24 skills) + mandatory skill rule after a successful feature/new fix `DONE`.
* **30 Nov 2026 (Rev 75)** — Request 116: version rollback guard (release manifest + QA S5.13) `DONE`; the follow-up option "rollback warning in the app + project data" has not been requested.
* **30 Nov 2026 (Rev 74)** — Request 115: the 11 proposals of §2-I (IEC-G1..SC-1) approved by the user → `PLANNED`, start after user confirmation; IEC-G3 = warning, export can still proceed.
* **29 Nov 2026 (Rev 73)** — Request 114: another agent's changes reviewed (mandatory CODE_MAP rule, QA S5.12) and completed; no roadmap items changed.
* **29 Nov 2026 (Rev 72)** — Request 113: the 4 core SimIDE principles from the user became §1 of `docs/WORKING_METHOD.md` (the compass for all features); document overlap tidied up.
* **29 Nov 2026 (Rev 71)** — Request 112: user request patterns analyzed; 11 new proposals §2-I (IEC-G1..G3, SEL-1..5, NAV-1..2, SC-1) `PENDING APPROVAL`; IEC-G1 finding (a device can enter a report page).
* **28 Nov 2026 (Rev 70)** — Request 111: group popover after rectangle + group rotate option `DONE`.
* **28 Nov 2026 (Rev 69)** — Request 110: Select & Pan buttons in the menubar `DONE`.
* **28 Nov 2026 (Rev 68)** — Request 108–109: Select mode button (cursor) + selection shortcuts in Settings `DONE`.
* **28 Nov 2026 (Rev 67)** — Request 107: AutoCAD-like multiselect + popover × does not clear the selection `DONE`.
* **28 Nov 2026 (Rev 66)** — Request 106: Wiring/Pages toggle follows the selected device (old feature restored).
* **28 Nov 2026 (Rev 65)** — Request 105: Sub-assembly column in the table of contents removed (project ToC: Structure (=)).
* **28 Nov 2026 (Rev 64)** — Request 104: cover without Applied standards, double-click dialog; sub-assembly pages numbered before the back reports.
* **28 Nov 2026 (Rev 63)** — Request 103: BENCH-1 Cover sheet `DONE`.
* **28 Nov 2026 (Rev 62)** — Request 102: IEC report page order (front/middle/back) automatic & locked `DONE`.
* **28 Nov 2026 (Rev 61)** — Request 101: BENCH-9, BENCH-10, E2 `DONE`; Generate from firmware (function text + mechanical link lines, preview). Drive re-synced (P99–P101, tag 20261128h) after the local Drive folder reverted to P98.
* **28 Nov 2026 (Rev 60)** — Request 100: folder structure audit `DONE`; user decisions: onboarding history stays intact, launchers left alone, test projects deleted by the user themselves; `part_library.json` (not used by code) archived with the user's approval.
* **28 Nov 2026 (Rev 59)** — Request 99: Request-Sheet Packages A/B/C declared represented in the roadmap (§E B1–B4, §G C1–C5, §F E1–E4, §3 O2/O3) and archived; log & progress moved to `docs/`.
* **28 Nov 2026 (Rev 58)** — Request 98: List of abbreviations (popover + ⚙ Settings + report page + ERC-ABR-001) `DONE`; Parts list Type/description fixed; bug where toc_mode was not reloaded fixed.
* **28 Nov 2026 (Rev 57)** — Request 97: BENCH-6 `DONE` (-W cable); BENCH-12 + Cable list (remainder: fuse table, panel layout).
* **28 Nov 2026 (Rev 56)** — Request 96: BENCH-12 `PARTIAL` (Parts list & Terminal diagram done; cable list, fuses, panel layout remain).
* **27 Nov 2026 (Rev 55)** — Request 95: `SIMIDE_ROADMAP_RESUME.html` (read view for user/developer, generated from the .md by `tools/build_roadmap_html.py`, guarded by QA S5.10) `DONE`.
* **27 Nov 2026 (Rev 54)** — Request 94: compact component popover `DONE`.
* **27 Nov 2026 (Rev 53)** — Request 93: dynamic QA `--only` `DONE`.
* **27 Nov 2026 (Rev 52)** — Request 92: Help without a frame `DONE`.
* **27 Nov 2026 (Rev 51)** — Request 91: ⚙ Settings dialog + EPLAN dialog/popover style + uniform menubar `DONE`.
* **27 Nov 2026 (Rev 50)** — Request 90: UX-1…UX-10 `DONE` (removed from the table). Correction: UX-8 Uptime = simulation time (unchanged); UX-9 the duplicate Layout control exists in a hidden UI (not changed).
* **27 Nov 2026 (Rev 49)** — Request 89: UI/UX audit → UX-1…UX-10 added (`PENDING APPROVAL`).
* **27 Nov 2026 (Rev 48)** — Request 88: single ERC button in the menubar `DONE`.
* **27 Nov 2026 (Rev 47)** — Request 87: FU-10 replaced by a user decision (QA = tidied project; project-based QA removed when SimIDE is final) `DONE`; FU-11 `DONE` (L/N back to -X2-MCC + parent pin); decision on old root files closed (deleted by the user).
* **27 Nov 2026 (Rev 46)** — Request 86: code review of P80–P85; new FU-10 (frozen QA fixture), FU-11 (sub-assembly L/N supply as interface terminals?); §3 decision on old root files: the files no longer exist in Drive — user confirmation.
* **27 Nov 2026 (Rev 45)** — Request 85 (`?v=20261127m_ux2_partial`): **UX-2** closed — Title Block hover/tooltip (`Double-click to edit Title Block properties`) & the `⠿ Frame · Drawing N%` tab label `DONE`; distinguishing Viewport vs Frame handle colors & the mini `×` Viewport button **CANCELLED** by the user (recorded in §4).
* **27 Nov 2026 (Rev 44)** — Request 84 (`?v=20261127l_iec_sa2`): **IEC-SA2** `DONE` — the parent pin ↔ `-X` terminal interface (`tb_door` `-X1-DOOR` & `tb_mcc` `-X2-MCC`) on `btn_panel` and `relay_pumps` aligned 1:1 in the `src/02` preset and the `mega1` & `mega2` project files (`0` `ERC-SUB-001` warnings).
* **27 Nov 2026 (Rev 43)** — The remainder of **UX-3** (label `Views` → `Saved Views` & sub-assembly toggle label) **CANCELLED** at the user's request and moved to §4 (the Save button part in Row 1 stays `DONE` since P57).
* **27 Nov 2026 (Rev 42)** — Request 82 (`?v=20261127k_ux4b_export_menu`): **UX-4b** `DONE` — sidebar numbering buttons aligned to EPLAN terms (`No.: Continuous` / `No.: Per System`), `PDF all` + `BOM all` + `PDF: all pages` merged into a single popover menu **`Export ▾`** (`This Page`, `Active System`, `Whole Project`).
* **27 Nov 2026 (Rev 41)** — Changed the **Difficulty** column scale to a **1–10** number (`Difficulty (1–10)`) in all §2A–§2H tables.
* **27 Nov 2026 (Rev 40)** — Added an **Estimate** column (working time) to all §1A (per phase) and §2A–§2H (per item) tables.
* **27 Nov 2026 (Rev 39)** — Added a **Difficulty** column (`Low` / `Medium` / `High`) to all §2A–§2H tables; baseline synced to Request 80–81 (macOS Universal Binary `arm64`+`x86_64` in `simide_desktop.py` & `clang` auto-install in `start_simide.command`).
* **27 Nov 2026 (Rev 38)** — Request 79: `docs/WORKING_METHOD.md` (agent working methodology) `DONE`.
* **27 Nov 2026 (Rev 37)** — Request 78: branch labels (not overlapping wires) `DONE`; IEC schematic rules standardized in `docs/IEC_SCHEMATIC_RULES.md`.
* **27 Nov 2026 (Rev 36)** — Request 77: page numbering paired with the ToC mode (IEC 61355) `DONE`.
* **27 Nov 2026 (Rev 35)** — Request 76: whole-project table of contents mode (per system / project) `DONE`.
* **27 Nov 2026 (Rev 34)** — Request 75: user project A4 landscape + conductor-free labels `DONE`. New: FU-8 (QA per scope), FU-9 (in-app "tidy labels" tool).
* **27 Nov 2026 (Rev 33)** — Request 74: A4 landscape strip title block (ISO 7200 / ISO 3098) `DONE`. Note: the SimIDE frame uses 5 mm zones on all sides, ISO 5457 recommends a 20 mm left binding margin — `PROPOSED` (FU-7).
* **27 Nov 2026 (Rev 32)** — Request 73: ISO 7200 / EPLAN title block `DONE` (the `+` LOCATION column is ready for BENCH-3); IEC-TB complete (user project template replaced).
* **27 Nov 2026 (Rev 31)** — Request 72: "Whole project" ToC as a project-level page `DONE`. Related to BENCH-1 (cover) and BENCH-3 (=/+) — other project-level documents can use the same mechanism.
* **27 Nov 2026 (Rev 30)** — Request 71: table of contents scope (per system default / whole project) `DONE`.
* **27 Nov 2026 (Rev 29)** — Restructuring at the user's request: §1A Phase Map (proposal F1–F8); §2 regrouped (A verification, B IEC/benchmark, C UX, D UI, E Package B, F EPLAN, G Package C, H simulation); `PROPOSED` items that were only in the history moved into the table (FU-1..FU-6); new items VER-1..5, REL-1..2, IEC-TERM, IEC-TB; E1 → `PARTIAL`, E2/E3/E4 linked to BENCH; the truncated Rev 16 fixed; new open decisions in §3.
* **27 Nov 2026 (Rev 28)** — Request 70: sample/user projects split per function + tidied; uniform-scale Fit `DONE`.
* **27 Nov 2026 (Rev 27)** — Request 69: BENCH-2 `DONE` (whole-project ToC); conductor annotations = Auto-Arrange obstacles `DONE`; document term "System (=)" `DONE`.
* **27 Nov 2026 (Rev 26)** — Request 68: BENCH-4, BENCH-5, BENCH-7 `DONE`; BENCH-2 `PARTIAL` (ToC per node). `PROPOSED`: conductor annotations as Auto-Arrange obstacles; whole-project ToC.
* **26 Nov 2026 (Rev 25)** — Request 67: interruption point label rotation `DONE`; EPLAN/ELCAD benchmark → BENCH-1..12 `PENDING APPROVAL`.
* **26 Nov 2026 (Rev 24)** — Request 66: select-all effect bug on the canvas `DONE` (needs user confirmation in SimIDE.app).
* **26 Nov 2026 (Rev 23)** — Request 65: interruption point labels draggable per label (replaces the "per-label lead-out" proposal) `DONE`.
* **26 Nov 2026 (Rev 22)** — Request 64: interruption point label shape (flag/arrow/text) + global lead-out `DONE`. `PROPOSED`: per-label lead-out (drag a single label). Term "sub-assembly": the user chose to keep it for now.
* **26 Nov 2026 (Rev 21)** — Request 63: IEC-SA1, SA3, SA4, SA5 `DONE`, SA2 `PARTIAL` (sample data interface); addition: IEC 81346-2 mandatory tags. `PENDING APPROVAL`: aligning the term "sub-assembly" to the EPLAN/IEC term (awaiting user choice).
* **26 Nov 2026 (Rev 20)** — IEC sub-assembly audit (runtime, sample mega1_groundtank): proposals IEC-SA1..SA5 `PENDING APPROVAL`. QA of Request 62 confirmed 136 PASS.
* **26 Nov 2026 (Rev 19)** — Roadmap status audit & baseline sync to Request 62 (`?v=20261126d`, macOS menu bar button size/gap adjustments, QA `S2.9`): `UX-3` and `S1` updated from `PLANNED` → `PARTIAL`, and the chronological order of §5 (Request 57–58) tidied.
* **26 Nov 2026 (Rev 18)** — Request 61: the browser fallback on Windows is no longer silent (log + retry) `DONE`. Open: the root cause of the intermittent pywebview failure — check `%TEMP%\simide_desktop.log` if it recurs.
* **26 Nov 2026 (Rev 17)** — Request 60: Windows menu bar = title bar + Python auto-install `DONE`. Not yet verified: the Windows ✕ button (WM_CLOSE), macOS auto-install on a Mac without Python (not yet tested). `PROPOSED`: remove the unused ARM64 Python in the VM (user decision).
* **25 Nov 2026 (Rev 15c)** — Request 58 / Batch 63 (`?v=20261125m_os_native_titlebar`, `R30.7`, 133 PASS): OS-adaptive native titlebar — macOS AppKit live traffic-lights geometry + Windows Win32/DWM (`WM_NCCALCSIZE`, `HTMAXBUTTON` Snap Layouts, Rounded Corners, DPI metrics, `Segoe Fluent Icons` / `Segoe MDL2 Assets`, Maximize/Restore glyph sync).
* **25 Nov 2026 (Rev 15b)** — Request 57 / Batch 62 (`?v=20261125l_menubar_2row`, `R30.6`, 132 PASS): 2-Row ECAD Menu Bar — Open Project & Save (ECAD vector icons) and ERC..Help (`?`) moved to Row 1 integrated with the macOS/Windows window controls; the SimIDE logo stays in Row 2 beside Canvas (`UX-3` Save button in the header part finished → `PARTIAL`).
* **25 Nov 2026 (Rev 16)** — Request 59: menu bar merged into the title bar in the native macOS window `DONE` (audit P57/P58). Not yet tested: window drag/double click (manual), the Windows path (needs a Windows machine).
* **25 Nov 2026 (Rev 15)** — Request 56: sub-assembly page = regular page `DONE`. `PROPOSED` finding: **PAGES-INACTIVE** — a node that has not been opened is counted from the raw diagram (mega2: 1 page before opening, 3 after the old layout migration), the total page count changes until the node is opened & saved; proposal: run the same migration when counting inactive nodes.
* **25 Nov 2026 (Rev 14)** — Request 55: **P54-RES** `DONE` (conductors of labeled pins in line through the label, 0 under the label); **QA-R0** most likely resolved (bridge backlog 128) — monitor. Remaining `PROPOSED`: 1 SCL conductor crossing the -G1 label (needs a dogleg on a long vertical lane).
* **25 Nov 2026 (Rev 13)** — Request 54: wire-free interruption point labels `DONE` (partially). Remaining `PROPOSED`: **P54-RES** a pin that has both a label and a wire on the same page (5V_B, VIN_PLUS/GND) — proposal: a T branch from the conductor then the label at the end of the branch; 1 SCL wire still crosses the -G1 label. **QA-R0**: intermittent runtime timeout (2/6 runs) — investigate.
* **25 Nov 2026 (Rev 12)** — Request 53: conductor route Lock + manual routes saved in diagram.json `DONE`. Follow-up idea (`PROPOSED`, not requested): lock many conductors at once (select net / all on the page), a "Lock all routes on page" command.
* **25 Nov 2026 (Rev 11)** — Request 52: IEC conductor routing + Conductor Style + canvas = print `DONE`. Follow-up ideas (not requested, `PROPOSED`): Wire-to-Wire Spacing "snap to grid" option (4 mm) in the Auto-Arrange popover; conductor color / number labels (IEC 60757) when the IEC preset hides colors.
* **25 Nov 2026 (Rev 10)** — Request 51: the project folder contains only user files (default `SimIDE/projects`, flat structure, working data inside the project) `DONE`; schematic Auto-Arrange no longer cuts through parts (P49-FIT → `PARTIAL`); new open decision: old user files in the installation root.
* **25 Nov 2026 (Rev 9)** — Request 50: schematic symbol text rules (box from text, pictogram fitted, no stacking) `DONE`, embedded in skill rule 13 and `docs/CAD_LAYOUT_AND_SUBASSEMBLY.md`.
* **25 Nov 2026 (Rev 8)** — Request 49: IEC/ISO 3098 text + 4 mm symbol grid, 41 offline part images (38 `@wokwi/elements` MIT + 3 made by SimIDE), Help = part library (automatic sync) `DONE` (Drive sync after the user approved the image preview). New items: `P49-ANIM`, `P49-FIT`.
* **25 Nov 2026 (Rev 7)** — Request 48 (audit): `UX-1` and `UX-1b` (viewport Properties + page background color + title block follow Paper look) `DONE`; external project saving bug (`A-PROJ`) fixed; `C1` status corrected to `APPROVED (concept)` per the user's choice, `C1-INV` added; the misplaced Batch 52 block moved to this history; QA baseline corrected (the audit found 122/1 behind the 123 banner).
* **25 Nov 2026 (Rev 6)** — Batch 52 (Request 47): Supported Hardware catalog 59/59 parts + Wokwi-style Part Reference Docs in Help, `?` button in the component popover, QA `R28.2`.
* **24 Nov 2026 (Rev 5)** — Marked **`A-PROJ` (External Project Folder, EPLAN style)** complete (`DONE`, Request 46 / Batch 51) along with the **Wokwi-style Help Docs** page (including full `.json`, `.ini`, and `.toml` references); baseline updated to **123 PASS** (`?v=20261125b_hw_docs_full59`, 48 `tests/test_bridge.py` tests).
* **24 Nov 2026 (Rev 4)** — Added the **`A-PROJ` (External Project Folder, EPLAN style)** plan at the user's suggestion so that a standalone project folder (including `cluster_profile.json`, `workspace_tree.json`, nodes, and PDF exports) can be created/opened outside the SimIDE installation folder.
* **24 Nov 2026 (Rev 3)** — Marked **A5** complete (`DONE`, Request 45 / Batch 50): all Groundtank profile constants moved from `simide_bridge.py` to `assets/examples/groundtank/cluster_profile.json` with the universal loader `load_cluster_profile()`, strict check `S2.6`, 3 new unit tests in `tests/test_bridge.py` (47/47 OK), plus hardening of `S5.9` and `R27.1`–`R27.3`; baseline updated to 121 PASS.
* **24 Nov 2026 (Rev 2)** — Merged all UI/skill backlog notes from `SIMIDE_FUTURE_IDEAS_AND_UI_BACKLOG.md` (archived to `logs_sim_archive`) so that `SIMIDE_ROADMAP_RESUME.md` becomes the single source of roadmap & ideas for all agents; the 3-Tier onboarding Master Index installed in `CLAUDE.md`, `AGENTS.md`, `GEMINI.md`, and `SKILL.md`.
* **24 Nov 2026 (Rev 1)** — The `SIMIDE_ROADMAP_RESUME.md` document was created as a single-entry multi-agent roadmap.

## 6. Item Specifications (open items and remainders)

One card per item that is `PARTIAL` or not yet started, and per `PROPOSED` follow-up of a `DONE` item; `DONE`, `SUPERSEDED`, `MERGED` and `CANCELLED` items have none (written in P182 from the roadmap rows, the context log, the ADRs and the code; facts only — anything not known is an open question). Fields: **Goal**, **Source** (request / date), **Scope**, **Acceptance**, **Touches** (real paths / symbols), **Depends on**, **Tests**, **Open questions**. Update a card when the scope changes; delete it when the item becomes `DONE`.

### 6-A. Desktop verification & reliability

#### VER-1 — WebKit "select all" on canvas drag
- **Goal:** confirm the P66 guard in SimIDE.app (WKWebView); agent QA runs in Chromium only.
- **Source:** Request 66 (26 Nov 2026), Rev 24.
- **Scope:** drag devices and labels, rectangle-select, double-click — Pages and Wiring views. **Out of scope:** Chromium (S2.10 covers it).
- **Acceptance:** no whole-canvas blue highlight after repeated drags; popover inputs can still select text; Esc clears a stray selection.
- **Touches:** `src/01_offline_tailwind.css` (selection guard), `src/03d_canvas_component_popovers.js` (selectstart block, `removeAllRanges`).
- **Depends on:** the user on a Mac. · **Tests:** manual; on failure add a regression to the skill `webkit-canvas-selection-guard`.
- **Open questions:** none.

#### VER-2 — Windows ✕ (WM_CLOSE)
- **Goal:** ✕ on the C# NativeWindow caption has never been verified.
- **Source:** Request 60 (26 Nov 2026).
- **Scope:** Windows 11 VM "Windows", pywebview window.
- **Acceptance:** ✕ closes the form and pywebview shuts down; no "Not Responding"; no error in `%TEMP%\simide_desktop.log`.
- **Touches:** `simide_desktop.py` (`window_close` → WM_CLOSE), Row 1 caption buttons (`src/05`).
- **Depends on:** the VM. · **Tests:** manual; S2.8.
- **Open questions:** should ✕ also stop the bridge and the virtual-node processes?

#### VER-3 — Python auto-install on a Mac without Python
- **Goal:** the launcher's install path is untested on a clean machine.
- **Source:** Request 60 (26 Nov 2026).
- **Scope:** a Mac with only the `/usr/bin/python3` stub; Homebrew path and python.org pkg path.
- **Acceptance:** the launcher ends with a working Python, the pip packages install, the desktop app opens, no browser fallback.
- **Touches:** `start_simide.command`, dependency install in `simide_desktop.py`.
- **Depends on:** a clean Mac or VM (none available yet). · **Tests:** manual; S2.8.
- **Open questions:** does a VM count as a clean Mac? Which macOS versions (the pkg targets macOS 11+)?

#### VER-4 — Native macOS window drag / double-click via Row 1
- **Goal:** drag and double-click were marked "manual test" in P59.
- **Source:** Request 59 (25 Nov 2026).
- **Scope:** SimIDE.app.
- **Acceptance:** dragging empty Row 1 or the project title moves the window; Row 1 buttons stay clickable; double-click follows the system setting (Zoom / Minimize); fullscreen hides the spacer.
- **Touches:** `simide_desktop.py` (window drag, `AppleActionOnDoubleClick`), `src/05`.
- **Depends on:** the user. · **Tests:** manual; S2.7, R30.7.
- **Open questions:** none.

#### VER-5 — Menubar size, label rotate, label drag in the desktop app
- **Goal:** these were only checked in a browser.
- **Source:** Requests 62, 65, 67 (26 Nov 2026); sizes enforced in P91.
- **Scope:** macOS and Windows desktop apps.
- **Acceptance:** Row 1 buttons 32×28 px, 18 px icon, 8 px gap, 38 px row (UI_STYLE_RULES 1.1–1.8); Rotate toggles a label 0° / 90°; a dragged label moves with its conductor and snaps home within 12 units; undo works.
- **Touches:** Row 1 in `simide_studio_modular.html`, `simideApplyOsTitlebarMetrics` (`src/05`), label drag / rotate in `src/03e`.
- **Depends on:** the user. · **Tests:** manual; S2.9, R30.6, R30.7, R30.10.
- **Open questions:** include the Select / Pan buttons (P108–P110) in this check?

#### VER-6 — Double-click a `.sim` project file
- **Goal:** opening a project by double-click was never tested (PROJ-FILE-1 note).
- **Source:** Request 129 (2 Dec 2026).
- **Scope:** macOS Finder (SimIDE.app document type) and Windows Explorer (HKCU association).
- **Acceptance:** double-clicking `<Name>.sim` starts SimIDE on that project, or switches a running SimIDE to it, on both systems.
- **Touches:** `simide_desktop.py` (document types, Windows association, open-file handling).
- **Depends on:** the user; the Windows VM (VER-2). · **Tests:** manual; `tests/test_project_file.py`, S2.15.
- **Open questions:** none.

#### REL-1 — Intermittent pywebview start failure on Windows
- **Goal:** find the root cause; the Edge fallback appeared once.
- **Source:** Request 61 (26 Nov 2026).
- **Scope:** collect `%TEMP%\simide_desktop.log` at the next occurrence and analyse it.
- **Acceptance:** root cause fixed with a check, or the closure rule is met.
- **Touches:** `simide_desktop.py` (start-up logging and retry).
- **Depends on:** a recurrence. · **Tests:** S2.8; manual VM.
- **Open questions:** what closes the item (number of clean starts or a time span)?

#### REL-2 — Intermittent QA R0 runtime timeout
- **Goal:** "no report within 240 s" recurred in Request 120 after the P55 backlog fix.
- **Source:** Requests 53–55 (25 Nov 2026); Request 120 (2 Dec 2026).
- **Scope:** for each R0 timeout log the date, the request and whether it was the first run after a version change; keep the temp copy (`--keep-temp`).
- **Acceptance:** cause fixed, or the closure rule is met.
- **Touches:** `run_full_simide_qa.js` (headless runner, R0), `bridge_parts/b20_boards_and_compiler.py` (backlog fix).
- **Depends on:** FND-3 (P163, headless runner). · **Tests:** full QA runs.
- **Open questions:** any R0 timeout since P163? Closure rule?

### 6-B. IEC standards & EPLAN / ELCAD benchmark

#### BENCH-3 — Function (=) / location (+) per page, title block and numbering
- **Goal:** EPLAN-style =/+ structure per page in the title block (Anlage / Ort) and ToC, with page numbering per function.
- **Source:** Request 67 benchmark (26 Nov 2026); P70 ("=/+ per page needs user data"); P73; approved P180; §3 decision.
- **Scope:** = and + per page with fallback to system / project; title block; ToC structure column; numbering per =. **Out of scope:** cross-system labels (B3).
- **Acceptance:** a page with codes shows them identically on canvas, Paper and PDF; numbering per function restarts per = code; empty values stay blank, never invented.
- **Touches:** `src/modules/title_block_template.mjs`, `src/modules/schematic_pages.mjs`, `src/03g`, `src/03h` + `src/modules/schematic_tree.mjs` (numbering), `simideTocRows` (`src/03k`), bridge sanitizer (`bridge_parts/b05`), schema lock (ADR-0004).
- **Depends on:** the user's =/+ codes (§3); E3; device Location (+) from SEL-1. · **Tests:** `test_title_block_template.js`, `test_schematic_tree.js`, a new R31 suite, S5.34.
- **Open questions:** is = the system, or can one system hold several functions? How does a page's + relate to the device `attrs.location`?

#### BENCH-11 — Revision block and change-list page
- **Goal:** a revision history; today only one REV value exists.
- **Source:** Request 67 (26 Nov 2026); merged with E3; approved P180.
- **Scope:** a revision list stored in the project, shown as a block in the title block and as a report page kind.
- **Acceptance:** adding a revision updates REV on every page and adds a row to the change list; the page follows `SIMIDE_REPORT_PAGE_ORDER`; PDF = canvas; the bridge stores and returns the list (P98 lesson).
- **Touches:** `src/modules/title_block_template.mjs`, `src/03i`, report kinds in `src/03k`, bridge sanitizer `bridge_parts/b05`.
- **Depends on:** the BENCH-3 / E3 title block layout. · **Tests:** `test_title_block_template.js`, `tests/test_bridge.py`, a new R31 suite.
- **Open questions:** which revision fields? Per project or per page? Position in the IEC 61355 order? Room in the 287×20 mm strip?

#### BENCH-12 — Report pages: automatic continuation pages, fuse table (remainder)
- **Goal:** report rows past the last page are dropped until the user runs Reports › Add; there is no fuse table.
- **Source:** Requests 96–97 (28 Nov 2026).
- **Scope:** re-sync existing report kinds whenever devices or conductors change; a fuse table kind. **Out of scope:** panel layout (E4).
- **Acceptance:** adding devices past the capacity creates a continuation page without opening Reports, removing them drops it; no row is lost; fuse rows use only user-entered data.
- **Touches:** `simideSyncReportPages` / `simideAddReportPage` (`src/03k`), `simideNotifySchematicChanged` (`src/03`), the part catalog (`src/02`).
- **Depends on:** a fuse / protection device model. · **Tests:** extend R31.4 / R31.5; a new suite.
- **Open questions:** which device types and attributes feed the fuse table (no fuse part exists)? One undo step for auto-created pages? Should Fit support report pages?

#### BENCH-6 — Cable line as an obstacle; per-core cable diagram (remainder)
- **Goal:** Auto-Arrange ignores the cable definition line; there is no cable diagram.
- **Source:** Request 97 (28 Nov 2026).
- **Scope:** cable line + tag as an Auto-Arrange obstacle; a cable diagram per core.
- **Acceptance:** after Auto-Arrange no device or label overlaps a cable line or its text; the cable diagram lists every core with from / to.
- **Touches:** `cableGeometry` and the cable line renderer (`src/03k`), obstacle collection in `src/03c` (same pattern as the annotation flags).
- **Depends on:** none. · **Tests:** extend R31.5.
- **Open questions:** one page per cable or one list?

#### BENCH-8 — Potential rails across pages
- **Goal:** rails for L1 / L2 / L3 / N / PE / 24V spanning pages with continuation arrows and a branch reference list.
- **Source:** Request 67 (26 Nov 2026); approved P180.
- **Scope:** rail drawing, arrows naming /page.column of the neighbouring pages, list of taps.
- **Acceptance:** a potential used on several pages draws a rail on each with correct arrows and tap list; canvas = PDF; rails are router obstacles.
- **Touches:** `src/modules/nets.mjs` (`potential`, `potentialGroups`), `simideRenderIecAnnotationsSvg` (`src/03k`), cross-references (`src/03e`), `src/03c`.
- **Depends on:** B1 / B2 / B4 (done); IEC-G2. · **Tests:** `tests_js/test_nets.js` (pure model) + a new runtime suite.
- **Open questions:** derived from the net potential or placed by the user? Where on the page? Which potentials qualify?

#### BENCH-9 — Firmware symbol / overview reference on the I/O label (remainder)
- **Goal:** the row claims the firmware symbol on the interruption point label and a reference to the PLC overview page; the label shows only the I/O kind.
- **Source:** Request 101 (28 Nov 2026); plan from Request 67.
- **Scope:** add the symbol and / or the overview reference to MCU interruption point labels — or the user decides to keep the short label and the row text is reduced.
- **Acceptance:** label text identical on canvas and PDF; the label obstacle box grows with the text (P54); R31.7 asserts the chosen content.
- **Touches:** label text in `src/03e`, `simideMcuPinIo` / `simideIoListRows` (`src/03k`).
- **Depends on:** a user decision. · **Tests:** R31.7, R30.4.
- **Open questions:** longer labels, or a corrected row?

#### IEC-TERM — "Sub-assembly" vs the EPLAN term
- **Goal:** optional rename to the EPLAN term.
- **Source:** Request 63 (asked), Request 64 (kept; 26 Nov 2026).
- **Scope:** UI and document labels only. **Out of scope:** `sub_schematic` / `sub_*.json` data.
- **Acceptance:** no old term left in UI or PDF; glossary (`docs/UI_STYLE_RULES.md` §5) updated; R31.11 adapted.
- **Touches:** strings in `src/02`, `src/03h`, `src/03f`, `src/06`; `tools/ui_language_scan.js`.
- **Depends on:** the user (`DEFERRED`). · **Tests:** R31.11, UI language scan.
- **Open questions:** "Assembly" + "Black box" / "Structure box", or keep?

### 6-C. UX tidy-up & canvas interaction

#### P49-FIT — Page split and help while moving devices (remainder)
- **Goal:** large IEC symbols still overflow; today there is only the ⚠ N badge.
- **Source:** Requests 49 / 51 (25 Nov 2026); P75 (a page printed at 41 %).
- **Scope:** propose a page split when the print scale falls below ~70 %; flag outside / overlap while dragging.
- **Acceptance:** below the threshold the user gets a non-destructive split proposal; moved conductors become interruption points; one undo step.
- **Touches:** `simidePageFitIssues`, `simideFitFrameToContent` (`src/03j`), the group `movePartToSchematicPage` wrapper (`src/03d`), `src/03c`.
- **Depends on:** none. · **Tests:** R30.1, R31.3, a new suite.
- **Open questions:** exact threshold? Which devices move (by function, as in P70)? Automatic or proposal only?

#### P49-ANIM — Live state on the Wokwi part images
- **Goal:** servo / LED / potentiometer images are static captures, so live state is invisible.
- **Source:** Request 49 (25 Nov 2026).
- **Scope:** servo angle, LCD text, LED / NeoPixel lit, potentiometer value on the canvas; Paper / PDF stay static. Overlays already exist for LCD, 7-segment, bar graph and NeoPixel.
- **Acceptance:** the image follows the state during simulation; tick < 16 ms (R11.1); 100 % offline.
- **Touches:** `src/02b` (captures), `syncLiveWokwiElementProps` and overlays (`src/03b`), `src/04e`.
- **Depends on:** a decision how to animate. · **Tests:** a new runtime suite; R11.1.
- **Open questions:** vendor the MIT `@wokwi/elements` runtime (only LICENSE / VENDOR.json are vendored today) or edit the SVG captures? Which of the 38 parts?

#### FU-1 — Page count of systems not yet opened
- **Goal:** the total page count changes after a system is opened and saved.
- **Source:** Request 56 (25 Nov 2026), Rev 15.
- **Scope:** run the same migration when the tree indexes a node.
- **Acceptance:** page count before opening = after opening; counting never writes to disk.
- **Touches:** `parseNodeSchem` (`src/03h`), `simideMigrateDiagram` (`src/modules/sheets_viewports.mjs`), `ensureSchematicPagesInitialized` (`src/02d`), `indexNode` (`src/modules/schematic_tree.mjs`).
- **Depends on:** none. · **Tests:** `test_schematic_tree.js` with the `tests_js/fixtures/diagram_schema` fixtures; R30.5.
- **Open questions:** is it still reproducible?

#### FU-3 — Conductor spacing on the 4 mm grid
- **Goal:** an option to place conductor lanes on the 4 mm grid.
- **Source:** Request 52 follow-up (Rev 11, agent idea).
- **Scope:** a toggle in the Auto-Arrange popover.
- **Acceptance:** when on, lanes sit on the 4 mm grid; saved in `arrangeConfig`; R30.2 green.
- **Touches:** spacing clamp in `src/03c`; Auto-Arrange inputs in `simide_studio_modular.html` (two spacing inputs exist).
- **Depends on:** none. · **Tests:** R30.2.
- **Open questions:** default on for the IEC preset? Merge the two spacing inputs (one control per action)?

#### FU-4 — Dogleg on long vertical lanes past labels
- **Goal:** the router can still leave a conductor under an interruption point label.
- **Source:** Request 55 (25 Nov 2026), Rev 14.
- **Scope:** router fix pass.
- **Acceptance:** R30.4 tolerance drops from ≤ 2 to 0 conductors under labels after Auto-Arrange.
- **Touches:** router fix pass in `src/03c`; label boxes in `src/03e`.
- **Depends on:** none. · **Tests:** R30.4.
- **Open questions:** reproducible after the P75 data tidy?

#### FU-5 — Generic live-state descriptors
- **Goal:** live state is selected by sample part ids (`us1`, `sw_flow_a` …).
- **Source:** Request 63 (26 Nov 2026).
- **Scope:** renderers in `src/03b*`.
- **Acceptance:** no `part.id === "<sample>"` left in `src/03b*`; state comes from type / attributes; the sample project looks the same.
- **Touches:** `src/03b2`, `src/03b3`, `src/03b4`, `src/03b5`.
- **Depends on:** C1-INV. · **Tests:** `test_part_renderer_keys.js`, a runtime visual check, a static grep check.
- **Open questions:** state mapping from firmware symbols or from part attributes?

#### FU-6 — Annotations as obstacles for conductors
- **Goal:** annotations only reserve space next to devices; conductors may still cross them.
- **Source:** Request 69 (27 Nov 2026).
- **Scope:** router fix pass, behind the `annotSpace` option.
- **Acceptance:** after Auto-Arrange no foreign conductor crosses an annotation box.
- **Touches:** annotation flags in `src/03c`, `simideConductorAnnotRects` (`src/03k`).
- **Depends on:** none. · **Tests:** an R30.4-style check.
- **Open questions:** should wire-number labels (B2) count too?

#### FU-7 — ISO 5457 frame margins
- **Goal:** the frame uses 5 mm on all sides; ISO 5457 asks 20 mm left (binding) and 10 mm elsewhere.
- **Source:** Request 74 (27 Nov 2026), Rev 33.
- **Scope:** a margin per side; the strip title block width follows.
- **Acceptance:** all formats get the ISO margins; title block, canvas and PDF agree.
- **Touches:** `src/modules/schematic_pages.mjs` (zone), `src/modules/title_block_template.mjs` (strip width), `assets/title_blocks/*`, PDF in `src/06`, bridge sanitizer.
- **Depends on:** the user's OK (changes every page). · **Tests:** `test_title_block_template.js`, `test_sheets_viewports.js`, R31.3.
- **Open questions:** migrate existing projects (ADR-0004)? Where do the zone strips sit?

#### FU-8 — Scope QA from changed files (remainder)
- **Goal:** `--only` exists (Request 93) and `--docs-only` skips the browser suites when every changed file is documentation (Request 184); choosing runtime suites from changed **code** files does not exist yet.
- **Source:** Request 75 (user); `--only` in Request 93 (27 Nov 2026).
- **Scope:** a mapping file → suites.
- **Acceptance:** an unmapped file triggers full QA; the output says "SCOPED, not a final gate"; full QA is still required before release / Drive sync.
- **Touches:** `run_full_simide_qa.js` (arguments), a new data file in `tools/`; reuse `changedFiles` from `tools/docs_only.js`.
- **Depends on:** none. · **Tests:** a `tests_js` unit test for the mapping (pattern: `tests_js/test_docs_only.js`).
- **Open questions:** option name? Hand-kept mapping or derived from `docs/CODE_MAP.md`?

#### FU-9 — In-app "Tidy labels"
- **Goal:** the P75 label tidy exists only as an agent script.
- **Source:** Request 75 (27 Nov 2026), Rev 34.
- **Scope:** a command that moves overlapping interruption point labels to free grid spots (`attrs["ip:<pin>"]`).
- **Acceptance:** label vs all conductors = 0 (WORKING_METHOD §4.2); one undo step.
- **Touches:** label placement in `src/03e`, `handleCanvasMenuAction` (`src/06`), the canvas ⋮ menu.
- **Depends on:** none. · **Tests:** R30.4, R30.10, a new suite.
- **Open questions:** in the ⋮ menu or part of Auto-Arrange? Per page or whole project?

#### UX-5 — Page Navigator sub-tab (remainder)
- **Goal:** page navigation still exists twice in the Pages panel.
- **Source:** Requests 89 / 90 (27 Nov 2026).
- **Scope:** remove the "⚡ Page Navigator" sub-tab after confirming every action is in the tree ⋮ menu.
- **Acceptance:** only the Schematic Tree remains; R3.1 finds 0 dead buttons; R30.6 asserts the sub-tab is gone.
- **Touches:** Page Navigator markup in `simide_studio_modular.html`, `switchPagesSubTab` (`src/05b`).
- **Depends on:** the user's OK (P90 kept it on purpose). · **Tests:** R30.6, R3.1.
- **Open questions:** remove it, or keep it and close UX-5?

### 6-D. CAD UI/UX standard & design system

#### UI-1 — Design tokens and drift reviews
- **Goal:** one token / pattern source plus periodic reviews against UI drift.
- **Source:** roadmap (23 Nov 2026); approved P180.
- **Scope:** decide where tokens live — `docs/UI_UX_RULES.md` (exists since P127) or a new file in `docs/` (P99).
- **Acceptance:** every token used in `src/01_offline_tailwind.css` is documented; the §11 review checklist runs on each UI change.
- **Touches:** `docs/UI_UX_RULES.md`, `docs/UI_STYLE_RULES.md`, `src/01_offline_tailwind.css`, skill `ecad-ui-style-governance`.
- **Depends on:** UX-5 remainder. · **Tests:** S2.13 (`css_class_audit`), R30.6.
- **Open questions:** still want `.interface-design/system.md`? What do "design-review" / "design-deslop" mean offline, and under which licence?

#### UI-2 — On-demand accessibility / dead-control audit
- **Goal:** an audit with `file:line` output.
- **Source:** roadmap (23 Nov 2026); approved P180.
- **Scope:** rules 9.1–9.2 (aria-label, visible focus), modals, forms, dead controls (R3.1 already checks dead controls).
- **Acceptance:** a report listing each violation with `file:line`.
- **Touches:** `simide_studio_modular.html`, dialogs in `src/`, R3.1.
- **Depends on:** UI-1. · **Tests:** R3.1; optional aria-label ratchet.
- **Open questions:** manual audit only, or a QA ratchet? Licence of the guideline text?

#### UI-3 — Selective adoption of clean-UI / clean-code principles
- **Goal:** take a few rules from the named repos without duplicating the QA / checkpoint flow.
- **Source:** roadmap; exclusions in §4 (23 Nov 2026); approved P180.
- **Scope:** merge the chosen rules into `Skills/clean-code` and `docs/UI_UX_RULES.md`.
- **Acceptance:** a mapped list of adopted rules; licences recorded in `docs/OPEN_SOURCE_PRIOR_ART.md` / `docs/LICENSING.md`.
- **Touches:** those docs and skills.
- **Depends on:** UI-1. · **Tests:** none (docs only).
- **Open questions:** which rules exactly? Licences of the addyosmani and anti-slop repos?

### 6-E. Package B — persistent nets & cross-system

#### B3 — Links between nodes
- **Goal:** conductors never cross nodes, so UART / RS485 links between nodes are not modelled.
- **Source:** Package B design (22 Nov 2026, archived in P99); Request 29 (21 Nov 2026).
- **Scope:** project-level `links: [{id, kind: uart|rs485|power|signal, from: {node, part, pin}, to: {…}, label}]` in `workspace_tree.json`, bridge sanitizer with count / length limits, shown in the Schematic Tree and as a cross-reference on the pages at both ends. **Out of scope:** effect on simulation.
- **Acceptance:** a saved link survives reload; bad records are dropped by the bridge; ERC-LNK-001 when an end points to a missing part / node; ERC-LNK-002 reuses ERC-BUS-002 (baud mismatch) for uart / rs485.
- **Touches:** `/sim/tree/save_state` (`bridge_parts/b60`) next to `_sanitize_schematic_tree` (`b05`), `src/03h_schematic_tree.js`, cross-references (`src/03g`), `src/modules/trace_bus.mjs`, a new pure module.
- **Depends on:** B1 (done). · **Tests:** pure unit test, `tests/test_bridge.py`, a new R31 suite.
- **Open questions:** offer the firmware twin `autoLink` UART links (`src/04e`) as proposals? How are links edited in the UI?

#### B5 — Net names in netlist exports; potential in ERC-PWR
- **Goal:** user net names and wire numbers (B1/B2) do not reach the KiCad / SPICE / design JSON exports, and the power checks ignore the net `potential` (B4).
- **Source:** Package B design (22 Nov 2026); found by the P182 audit.
- **Scope:** the export net name comes from `diagram.nets` when the net has a stored name; ERC-PWR reads `potential` when present.
- **Acceptance:** a named net carries its name in the KiCad and SPICE netlist; unnamed nets keep the derived name; an ERC-PWR test case uses `potential`.
- **Touches:** `netName` and the netlist builders in `src/modules/design_export.mjs`, `resolveNets` (`src/modules/nets.mjs`), the ERC-PWR rule.
- **Depends on:** B1, B2, B4 (done). · **Tests:** `tests_js/test_design_export.js`, `tests_js/test_nets.js`.
- **Open questions:** what exactly should ERC-PWR report with a potential (e.g. two potentials meeting on one net)? Wire number or user name first in exports?

### 6-F. Advanced EPLAN

#### E1 — Multi-page device representation (remainder)
- **Goal:** a device is one symbol on one page; EPLAN places the coil and its contacts on different pages with a contact image.
- **Source:** Request 28 (21 Nov 2026, option A approved); ARCHITECTURE §16.1.
- **Scope:** per-part `representations` (main / additional) with their own page, position and pin subset; tag, simulation, BOM and netlist stay one device; contact image across pages.
- **Acceptance:** a relay with its coil on page 2 and contacts on page 5 is one BOM line and one netlist device; the contact image lists each contact with /page.column; canvas = Paper = PDF.
- **Touches:** contact mirror (`simideContactMirrorRows`, `src/03k`), page assignment (`getPartSchemPageId`, `src/02d`), BOM / netlist (`src/modules/design_export.mjs`), cross-references (`src/03g`).
- **Depends on:** B1 (done); a schema bump per FND-A4 (fixture v4, S5.34). · **Tests:** a unit test (representations → BOM / netlist unchanged); a runtime parity suite.
- **Open questions:** how does a user create an additional representation? How are pin subsets defined per part type?

#### E3 — `=Function+Location` per page, page types, revision table
- **Goal:** =/+ and REV exist only as project-wide title block fields; no per-page structure, no change list.
- **Source:** Request 28 phase 4; merged into BENCH-3 / BENCH-11 (Request 67).
- **Scope:** done through BENCH-3 (=/+ per page, numbering per function) and BENCH-11 (revision block + change-list page).
- **Acceptance:** as BENCH-3 and BENCH-11.
- **Touches:** `src/modules/title_block_template.mjs`, `src/03g`, report pages (`src/03k`), `src/modules/schematic_pages.mjs`.
- **Depends on:** BENCH-3 (user codes), BENCH-11. · **Tests:** as BENCH-3 / BENCH-11.
- **Open questions:** see BENCH-3 and BENCH-11.

#### E4 — Panel layout in mm
- **Goal:** a mounting plate drawn at real size as a source for viewports (EPLAN Pro Panel style).
- **Source:** Package B design, backlog item 3 (22 Nov 2026); BENCH-12 remainder.
- **Scope:** a panel layout in mm placed on pages through viewports at a real scale.
- **Acceptance:** a panel viewport at 1:n prints at the right mm size in the PDF.
- **Touches:** `src/03j_sheets_and_viewports.js`, `src/modules/sheets_viewports.mjs`, the part catalog (`src/02*`).
- **Depends on:** A-EXT (viewport scales); BENCH-12. · **Tests:** a unit test for the scale maths; a runtime PDF suite.
- **Open questions:** where do real part dimensions come from (the catalog has none)? A new view or a page kind?

### 6-G. Package C — architecture consolidation

#### C1 — One behaviour engine
- **Goal:** pump / failover logic lives in three places: the `.ino` firmware, the JS model (`src/04`) and Python `VirtualSmartFactoryCluster.step_simulation` (`bridge_parts/b50`).
- **Source:** Package C design (22 Nov 2026); roadmap Rev 7 (Request 48).
- **Scope:** (1) inventory every user of `step_simulation` and the virtual node servers (dashboard, muted Telegram flow); (2) present options — Python only as a test harness, removed from the UI path, or left as is — and stop for the user before deleting anything; (3) for the first two, one `state_schema.json` used by JS and Python.
- **Acceptance:** the Groundtank scenarios (`simideCompareTransitions`) still PASS; the dashboard / HIL flow still works.
- **Touches:** `bridge_parts/b50`, `b70`, `b80_runner.py`, `src/04`, `src/04c`.
- **Depends on:** C1-INV, decision O3 (§3). · **Tests:** `tests_js/test_trace_scenarios.js`, `tests/test_bridge.py`, R15.x.
- **Open questions:** O3. Does the real-firmware twin and avr8js (P135/P136) make the JS behaviour model only a fallback, and so change C1's goal?

#### C1-INV — Behaviour inventory + "📄 Pages (IEC)" label
- **Goal:** the C1 decision needs facts first, and the IEC view is hard to find.
- **Source:** roadmap Rev 7 (Request 48, 25 Nov 2026); approved P180.
- **Scope:** a table of which behaviour lives in the firmware, in `src/04` or in Python, and which is derived from `.ino`; rename the view toggle to "📄 Pages (IEC)".
- **Acceptance:** the toggle reads "📄 Pages (IEC)" in both states and in the collapsed bar; the inventory names every behaviour with its file and function.
- **Touches:** the view toggle (`src/03e`, `simide_studio_modular.html`), a new file in `docs/`.
- **Depends on:** none. · **Tests:** QA text pins (`tools/qa_text_pins.js`), R31.12 if they check the label.
- **Open questions:** which `docs/` file holds the inventory?

#### C2 — Bridge route table (remainder)
- **Goal:** routing is a chain of about 60 `if route ==` checks.
- **Source:** Package C design; mostly done by MOD-1 / MOD-7 (P140 / P144).
- **Scope:** a declarative route table replaces the chain in `do_GET` / `do_POST`. **Out of scope:** any change to the `/sim/*` contract.
- **Acceptance:** every route responds exactly as before; `tests/test_bridge.py` passes unchanged; S5.17 / S5.20 green.
- **Touches:** `bridge_parts/b60_control_api.py`, the `simide_bridge.py` shim.
- **Depends on:** FND-7 (integration tests as a safety net). · **Tests:** `tests/test_bridge.py`; a test that every route is in the table.
- **Open questions:** are the concern names (security / storage / compiler / …) still wanted, or are b00–b80 final?

#### C3 — Split src/06, remove old Paper Space code (remainder)
- **Goal:** `src/06` is at the 300 KB limit and still carries Paper Space code that can no longer be reached.
- **Source:** Package C design; Request 35 (22 Nov 2026).
- **Scope:** a pure move into e.g. `06a_sheet_viewports`, `06b_pdf_plotter`, `06c_custom_parts`, `06d_sim_loop` (names from the Package C design), one split per request; dead Paper Space paths removed separately.
- **Acceptance:** QA green; `simideRenderSnapshot(partId).equal === true` (R5.1); CODE_INDEX / CODE_MAP and the bundle updated; the S5.17 cap lowered.
- **Touches:** `src/06_cad_paper_layout_and_custom_parts.js`, `tools/refactor/split.js`.
- **Depends on:** the A-EXT bundle migration (the bundle still writes `layouts`). · **Tests:** R5.1, R16 / R22 suites, the `tools/refactor` comparator.
- **Open questions:** is removing dead code a behaviour change that needs its own approval?

#### C4 — One state system
- **Goal:** `simState` / `currentSchematic` live next to `SimIdeStores` (`syncFromLegacy` in 4 stores).
- **Source:** Package C design (22 Nov 2026); approved P180.
- **Scope:** (1) inventory direct reads / writes; (2) reads through store getters; (3) writes: `parts` / `connections` / `sheets` / `nets` owned by `useProjectStore`, `simideNotifySchematicChanged` as the one entry point; (4) remove `syncFromLegacy` per store.
- **Acceptance:** R11 (performance) and R5 (render parity) do not get worse — stop if they do.
- **Touches:** stores in `src/02_boards_and_subassembly_presets.js`, `src/04`, `src/03b4`.
- **Depends on:** a user design decision before the write phase. · **Tests:** R11.1, R5.1, `--perf`.
- **Open questions:** the design decision itself.

#### C5 — Per-part render snapshots (remainder)
- **Goal:** only live parity between canvas, Paper and PDF exists; no stored snapshot per part.
- **Source:** Package C design; the other three parts were done by FND-A4, CLEAN-2 and FND-8.
- **Scope:** a golden render snapshot per part type with a deliberate update flag, like the other baselines.
- **Acceptance:** changing one renderer fails only that part's snapshot until it is updated on purpose.
- **Touches:** `simideRenderSnapshot` (`src/03b4`), `run_full_simide_qa.js`, `qa/`.
- **Depends on:** none. · **Tests:** a new S- or R-check.
- **Open questions:** snapshot format and storage place?

### 6-H. Simulation, tooling & sheet export

#### S1 — Generic part descriptors + honest engine tooltips (remainder)
- **Goal:** three popovers are hard-coded by sample part id, and two engine tooltips claim the wrong engines.
- **Source:** Request 24 (20 Nov 2026) idea 5; P136; related to FU-5.
- **Scope:** replace the `part.id === …` branches for `relay_pumps` / `relay_failover` / `sw_toren_radar` with data descriptors; correct the tooltips (firmware twin ≠ "Behavioral C++ parser"; no "Espressif QEMU Co-Emulator" exists).
- **Acceptance:** no popover branch depends on a sample part id; tooltips name only engines that exist.
- **Touches:** `src/03d2_component_popover_sections.js`, the engine selector in `simide_studio_modular.html`.
- **Depends on:** none. · **Tests:** existing popover suites; S2.12.
- **Open questions:** none.

#### TWIN-ALL — Network between nodes (follow-up, `PROPOSED`)
- **Goal:** firmware twins talk only inside one node; Mega1 ↔ Mega2 over ESP / HTTP does not work.
- **Source:** roadmap note (Request 135, 2 Dec 2026).
- **Scope:** map each twin's WebServer port to the LAN address the other firmware uses.
- **Acceptance:** an HTTP call from node A's firmware to node B's LAN IP reaches node B's twin; nothing leaves the machine.
- **Touches:** `bridge_parts/b30_host_firmware_twin.py` (WiFiClient private-LAN redirect), `nodeTwinPlan` (`src/04e`).
- **Depends on:** B3 may describe the topology; needs the user's approval. · **Tests:** `tests/test_host_firmware_twin.py`.
- **Open questions:** where do the node IPs come from? How are twins of inactive nodes started?

#### EMU-AVR8JS — Emulator follow-ups (`PROPOSED`)
- **Goal:** Timer3/4/5 PWM, Mega pin interrupts, an I2C display model and ESP32 via QEMU are missing.
- **Source:** Request 136 (2 Dec 2026).
- **Scope:** the four follow-ups above.
- **Acceptance:** the Mega self-test exercises Timer3–5 PWM and INT / PCINT; OLED text comes from the binary.
- **Touches:** `src/04f_avr_emulator.js`.
- **Depends on:** the user's approval. · **Tests:** `tests_js/test_avr_emulator.js` + fixture `avr_mega_selftest`.
- **Open questions:** is ESP32 via QEMU still wanted, given the firmware twin covers ESP32 (and QEMU's licence)?

#### S2 — Visual part editor, undo history panel, `/sim/health` inspector
- **Goal:** ideas 7 and 8 of Request 24; only save-as-custom-part / macro exists.
- **Source:** Request 24 (20 Nov 2026).
- **Scope:** a part editor, an undo history panel, an inspector UI for `/sim/health`.
- **Acceptance:** not defined in the sources — write it with the user before starting.
- **Touches:** custom part library (`src/06`), `_schemUndoStack`, `/sim/health` (`bridge_parts/b60`).
- **Depends on:** UI-1..UI-3. · **Tests:** a new runtime suite.
- **Open questions:** what can the editor change (pins, graphics, IEC symbol)? What does the inspector show? Can the history panel jump to any step?

#### S3 — Schematic tree management (remainder)
- **Goal:** pages cannot move between nodes; no netlist per group.
- **Source:** Request 29 (21 Nov 2026).
- **Scope:** "Move page to node"; KiCad / SPICE export per group next to the existing BOM and PDF per group.
- **Acceptance:** a moved page and its devices appear in the target node, with undo; the group netlist holds the devices of every node in the group.
- **Touches:** `runTreePageCmd` and the group exports (`src/03h_schematic_tree.js`), `src/modules/design_export.mjs`.
- **Depends on:** B3 (conductors to devices left behind). · **Tests:** `test_schematic_tree.js`, R17.x.
- **Open questions:** what happens to conductors that cross the move?

#### A-EXT — Viewport scales, overlap check, bundle migration, print tests
- **Goal:** Package A leftovers.
- **Source:** Request 35 (22 Nov 2026).
- **Scope:** a numeric viewport scale in UI and renderer; a Check run for viewports covering parts; migrate `node_project.simide.json` off legacy `layouts`; print tests in pywebview and on Windows.
- **Acceptance:** a 1:n viewport renders at that scale on canvas and PDF; the overlap check reports correctly; a bundle round trip leaves no `layouts`.
- **Touches:** `src/modules/sheets_viewports.mjs` (`vp.scale`), viewport properties (`src/03j`), bundle writer (`src/06`), `simide_desktop.py`.
- **Depends on:** FND-A4 rules for the bundle format. · **Tests:** `test_sheets_viewports.js`, R22.x; manual print checks.
- **Open questions:** the Wiring mm scale is unproven; who runs the Windows print test?

### 6-I. Standards enforcement & CAD interaction (P112)

#### IEC-G3 — Release check before PDF export
- **Goal:** PDFs can be exported with Check run errors or incomplete data.
- **Source:** Requests 112 / 115 (29–30 Nov 2026).
- **Scope:** a non-blocking warning on export listing Check run errors, empty Approved / Revision, empty cover rated data, out-of-date report pages; each finding links to its source; Continue / Cancel. **Out of scope:** filling in data automatically.
- **Acceptance:** a clean project exports without a dialog; each finding type appears and navigates; Continue gives the same PDF as before.
- **Touches:** `simideExportPagePdf`, `simideExportAllPagesPdf` (`src/06`), `simideExportTreePdf` (`src/03h`), `SIMIDE_ERC_RULES`, `simideCoverData`, `simideSyncReportPages`; a pure findings function in `src/modules/design_export.mjs`.
- **Depends on:** BENCH-11 (revision). · **Tests:** unit test for the findings function; a runtime suite.
- **Open questions:** how is "report pages not up to date" detected?

#### SEL-3 — Copy / paste a group between pages and systems
- **Goal:** Duplicate (D) copies devices without their conductors; there is no clipboard.
- **Source:** Requests 112 / 115.
- **Scope:** Cmd/Ctrl+C / V; conductors with both ends inside the copy come along; IEC 81346 tags renumbered to stay unique.
- **Acceptance:** pasting two devices + one conductor gives two new unique tags and one new conductor, as one undo step.
- **Touches:** `duplicateSchematicPartById` and the group wrapper (`src/03d`), the keydown handler (`src/06`), `src/modules/selection.mjs`.
- **Depends on:** S3 (other nodes). · **Tests:** `test_selection.js` (pure copy rules), R31.x.
- **Open questions:** in-app or OS clipboard? Paste position? Copy stored net data / wire numbers?

#### SEL-4 — Conductors in the selection (absorbs FU-2)
- **Goal:** colour, cable (-W) and route lock can only be set one conductor at a time.
- **Source:** Requests 112 / 115.
- **Scope:** rectangle and Cmd+click selection include conductors and labels; colour, cable and lock apply to all of them in one undo step; "lock all routes on the page / net" (FU-2).
- **Acceptance:** three selected conductors get one colour, one undo restores them; one command locks every route of a net.
- **Touches:** `simideSelectInRect` (`src/03d`), the conductor popover / forms (`src/03k`), route lock (`src/03c`), `setFieldOnParts` / `groupLockTarget` patterns (`src/modules/selection.mjs`).
- **Depends on:** SEL-1 (done). · **Tests:** unit + R31.x, R30.3.
- **Open questions:** Window vs Crossing for conductors? Do "labels" mean interruption point labels?

#### SEL-5 — Align / Distribute
- **Goal:** no way to line up or evenly space selected devices.
- **Source:** Requests 112 / 115.
- **Scope:** align on a line, equal spacing, snap to grid.
- **Acceptance:** the selected devices end with the same x (or y), or equal gaps, in one undo step.
- **Touches:** the group wrappers in `src/03d`, `setPartModeCoords`.
- **Depends on:** FU-3 (4 mm grid). · **Tests:** a pure unit test + R31.x.
- **Open questions:** skip locked devices? Reference = first device or bounding box?

#### NAV-1 — Zoom Window, Zoom to selection, Fit to the page frame
- **Goal:** Fit zooms to the bounding box of all parts and ignores the report page frame (P102/P103).
- **Source:** Requests 112 / 115.
- **Scope:** Zoom Window as a third tool next to Select / Pan; Zoom to selection; Fit uses the active page frame.
- **Acceptance:** Fit on a report page shows the whole frame; Zoom Window zooms to the dragged rectangle.
- **Touches:** `centerViewportOnSchematic` / `fitSchematicToViewport` (`src/06`), the Select / Pan buttons (P110).
- **Depends on:** none. · **Tests:** an R31.14-style suite.
- **Open questions:** should Fit on circuit pages also use the frame?

#### NAV-2 — Go to from report rows (double-click)
- **Goal:** report rows are plain text with no way back to their source.
- **Source:** Requests 112 / 115.
- **Scope:** double-click a row → Parts list: device; Terminal diagram: terminal; Cable list: cable; PLC I/O: pin; ToC: page; Abbreviations: Settings — the device is selected at once (as in P106).
- **Acceptance:** double-clicking a Parts list row opens the device's page with the device selected.
- **Touches:** `simideReportPageSvg` (row data attributes), `simideTocPageSvg` (`src/03k`), `simideGotoXref` (`src/03g`), `simideRenderAbbrSettings`.
- **Depends on:** none. · **Tests:** R31.x.
- **Open questions:** for a PLC I/O pin: select the MCU or highlight the pin?

#### SC-1 — All canvas shortcuts configurable
- **Goal:** R, D, Del, F, P, +/− and PageUp/Down are hard-coded.
- **Source:** Requests 112 / 115; extends P109.
- **Scope:** a configurable key per command with conflict detection; a summary sheet in Help.
- **Acceptance:** a remapped key works; a duplicate key is refused with a message; Help shows the current keys.
- **Touches:** `simideShortcuts` / `simideSaveShortcuts` and `RESERVED_KEYS` (`src/03d`), the keydown handler (`src/06`), PageUp/Down (`src/03g`), the Help list (`simide_studio_modular.html`).
- **Depends on:** SEL-2 (done). · **Tests:** R31.14 / R31.20 style.
- **Open questions:** where are Del and +/− handled today? Stored per user in localStorage like P109?

### 6-J. BLE, firmware toolchain & app infrastructure

#### BLE-1 — BLE in the Analyzer and in scenarios (remainder)
- **Goal:** the row promised a BLE panel in the Analyzer and BLE test scenarios; what exists is the BLE Dashboard dialog and QA suites.
- **Source:** Request 118 proposal, Requests 119 / 120 (1–2 Dec 2026), BLE-FW-1 (P132).
- **Scope:** BLE connect / notify / write / ack in the Analyzer and BLE steps in the scenario runner — or the user drops them and the row is reduced. **Out of scope:** option B (Mac as a real BLE device) unless approved.
- **Acceptance:** a scenario can assert a notify payload and a write / ack; the row text matches the code.
- **Touches:** `src/04d_ble_virtual.js`, `src/04b_signal_trace_and_bus_timing.js`, `src/04c_scenario_runner.js`, `src/modules/scenario_runner.mjs`.
- **Depends on:** a user decision. · **Tests:** R32.x, `tests_js/test_trace_scenarios.js`.
- **Open questions:** still wanted? Should option B get its own ID?

#### TOOL-1 — Misleading g++ text in the compile log (remainder)
- **Goal:** a failed compile logs "fell back to syntax check … → g++", but no fallback exists since P124.
- **Source:** Request 124 (2 Dec 2026).
- **Scope:** replace or remove that header; keep the original arduino-cli output.
- **Acceptance:** a failed compile log contains no g++ fallback wording.
- **Touches:** `bridge_parts/b30_host_firmware_twin.py` (compile diagnostics).
- **Depends on:** none. · **Tests:** a behaviour test in `tests/test_toolchain_setup.py` or `tests/test_library_diagnosis.py`.
- **Open questions:** none.

#### LANG-1 — Leftover Indonesian UI text and scanner gap (remainder)
- **Goal:** four user-visible Indonesian strings passed S2.12 because their words are not in the scanner list.
- **Source:** Request 126 (2 Dec 2026); DOC-EN (P162).
- **Scope:** translate the two compile diagnostics in `bridge_parts/b30` and the two texts in `src/05`; add the missed words (e.g. terdeteksi, definisi, diagnostik, saat, gunakan) to `tools/ui_language_scan.js`.
- **Acceptance:** `node tools/ui_language_scan.js` finds 0 with the larger list; S2.12 green.
- **Touches:** those files.
- **Depends on:** none. · **Tests:** S2.12.
- **Open questions:** do sample-code comments in hardware docs count as UI text, or carry `simide-allow-id`?

### 6-M. Modularization & clean code

#### CLEAN-5b — Replace the remaining QA text pins
- **Goal:** 113 source-text pins remain (baseline file still 121).
- **Source:** Request 148 (5 Dec 2026); P152 gap 4; approved P180.
- **Scope:** behaviour tests in groups — runtime UI (S2.14, S2.16, S2.17), live FX (S2.19, S2.23, S2.24), desktop / launcher via Python (S2.7, S2.8, S2.15), twin / AVR (S2.18, S2.20–S2.22); fix the multi-line `check(` grouping in `tools/qa_text_pins.js`.
- **Acceptance:** the total goes down each slice and the baseline is lowered; each removed pin is covered by a named test; per-check output is correct.
- **Touches:** `run_full_simide_qa.js`, `tools/qa_text_pins.js` + baseline, `qa/simide_runtime_suites.js`, `tests/`, `tests_js/`.
- **Depends on:** none. · **Tests:** S5.24 + the new tests.
- **Open questions:** target 0, or "where possible"? Keep the S5.9 document-reference pins?

#### CLEAN-6b — Complexity findings in legacy UI files
- **Goal:** 299 functions over cognitive complexity 15, 77 nested deeper than 4, 25 with > 5 parameters, 18 longer than 300 lines (9 Dec 2026).
- **Source:** Requests 149–151, P152 gap 1 (5 Dec 2026); approved P180.
- **Scope:** split by concept when a file is touched, starting with `src/03c` (93), `src/04` (38), `src/06` (37). **Out of scope:** mechanical splits (CLEAN-6 rule); tick timing changes.
- **Acceptance:** per slice the touched file's counts in `tools/lint_baseline.json` go down; old vs new behaviour proven identical (`tools/refactor/fuzz_equiv.mjs` or a comparator).
- **Touches:** `src/03c`, `src/04`, `src/06`, `src/03e`, `src/03k`, `src/03b4`, `src/05b`.
- **Depends on:** CLEAN-9b (tests before refactor). · **Tests:** S5.21, full QA.
- **Open questions:** when is it `DONE` (zero, or a threshold)? Do the MOD-4 init wrappers count?

#### CLEAN-7 — `window.X =` publications (remainder)
- **Goal:** reads are down to 41 (all listed), but 679 `window.X =` publications remain — the metric the row named.
- **Source:** P152 gap 2 (5 Dec 2026); FND-A2 (P174–P178); found by the P182 audit.
- **Scope:** remove publications nobody reads (not in `tools/window_api.json`, not used by inline HTML handlers or QA suites); list the rest as the explicit external API.
- **Acceptance:** `simide/window-global` goes down each slice; every remaining publication is listed with its reader.
- **Touches:** `src/*.js`, `tools/window_api.json`, `tools/window_coupling.js`, `tools/lint.js`.
- **Depends on:** none. · **Tests:** S5.21, S5.33, full QA.
- **Open questions:** do QA runtime suites count as readers? Target zero or "listed"?

#### CLEAN-8 — Type check gate (remainder)
- **Goal:** the pure core is at 0 errors; the legacy UI remainder is tracked as CLEAN-8b, executed together with FND-A3.
- **Source:** P152 gap 3, P155 (5 Dec 2026).
- **Scope / acceptance / touches / tests:** see CLEAN-8b and FND-A3.
- **Open questions:** none of its own.

#### CLEAN-8b — Type errors in legacy UI files (also the CLEAN-8 remainder)
- **Goal:** 770 `tsc --checkJs` errors, 743 of them TS2339 (DOM types).
- **Source:** P152 gap 3, Request 155 (5 Dec 2026); FND-A3 (P157); approved P180.
- **Scope:** JSDoc types when a file is touched, together with the FND-A3 strict pass for that file.
- **Acceptance:** each touched file's count goes down (`node tools/typecheck.js --update`).
- **Touches:** `src/*.js`, `types/simide_types.d.ts`, `tools/typecheck.js`, `jsconfig.json`.
- **Depends on:** FND-A3. · **Tests:** S5.22.
- **Open questions:** see FND-A3.

#### CLEAN-9b — Raise test coverage
- **Goal:** core modules below 80 % branches (trace_bus 59.9, scenario_runner 65.3, firmware_pin_usage 66.7, design_export 71.2, schematic_pages 73.8, schematic_tree 77.8); bridge parts b50–b80 < 6 % lines.
- **Source:** Request 154 (5 Dec 2026); approved P180.
- **Scope:** unit tests for the core modules first, then the bridge parts (overlaps FND-7).
- **Acceptance:** `node tools/coverage.js` shows ≥ 80 % branches for every core module; baseline raised with `--update`.
- **Touches:** `tests_js/test_*.js`, `tests/`, `tools/coverage_baseline.json`.
- **Depends on:** FND-7 for b50–b80. · **Tests:** S5.25.
- **Open questions:** target for the bridge parts? Leave b50–b80 to FND-7?

#### SKILL-SYNC — Upload queue and Cowork check (remainder)
- **Goal:** the account skills were never confirmed in Cowork; the queue holds 6 changed skills.
- **Source:** Requests 152–154 (5 Dec 2026).
- **Scope:** send the queued zips to the user, the user uploads them (Replace all), `--mark-uploaded`, the user confirms Cowork; then turn the procedure into a skill (as `Skills/README.md` asks). **Out of scope:** option B (Notion register).
- **Acceptance:** `--upload-status` shows an empty queue; the user confirms Cowork.
- **Touches:** `tools/build_skills_bundle.py`, `Skills/README.md`.
- **Depends on:** the user (tier 0). · **Tests:** `tests/test_skills_bundle.py`, S5.14.
- **Open questions:** 29 skills were uploaded but 27 exist — remove the 2 extra from claude.ai?

### 6-N. Code foundation

#### FND-A2 — ADR-0002 cutover conditions (remainder)
- **Goal:** two ADR-0002 conditions have no record after merge #19: the desktop test and "no hand-typed `?v=`".
- **Source:** ADR-0002 §4–§5; Request 178 (7 Dec 2026: "remaining before cutover: desktop test macOS + Windows").
- **Scope:** run the bundle with the sample project in SimIDE.app (WKWebView) and the Windows WebView2 shell; derive the vendor `avr8js.js?v=` from content or record it as an exception; fix the guardrails §1 heading ("classic scripts sharing globals").
- **Acceptance:** a desktop result per OS recorded in the log / checkpoint; no hand-typed `?v=` in `simide_studio_modular.html` except a documented exception; checklist box checked.
- **Touches:** `tools/version.py`, `simide_studio_modular.html`, `simide_desktop.py`, `.claude/skills/simide-engineering-guardrails/SKILL.md`, `docs/FOUNDATION_CHECKLIST.md`.
- **Depends on:** a Windows PC / VM (user; VER-2). · **Tests:** S5.29; manual desktop checks.
- **Open questions:** who runs the WebView2 check? Content-hash vendor files?

#### FND-A3 — Strict type ratchet (execution)
- **Goal:** carry out ADR-0003: `strict: true` with a per-file ratchet; new / touched files have 0 strict errors.
- **Source:** Request 157 (5 Dec 2026), ADR-0003; tier 7 (P180).
- **Scope:** switch `tools/typecheck.js` and `jsconfig.json` to strict with a per-file baseline that only goes down; bring `src/modules` to 0 first (1,621 today: firmware_pin_usage 468, scenario_runner 235, design_export 209, … nets 66, selection 39), then the other files by count; `.ts` is allowed now that FND-A2 is done.
- **Acceptance:** the gate runs strict; a new file with a strict error fails S5.22; `src/modules` reaches 0 and becomes zero tolerance.
- **Touches:** `tools/typecheck.js`, `tools/typecheck_baseline.json`, `jsconfig.json`, `types/*.d.ts`, `src/modules/*.mjs`, `run_full_simide_qa.js` (S5.22).
- **Depends on:** FND-A2 (done). · **Tests:** S5.22, `tests_js`, S5.25.
- **Open questions:** how is "touched" detected (diff against the base)? JSDoc or `.ts` for the core?

#### FND-4 — Format coverage for src/ and the bridge (remainder)
- **Goal:** keep the `tools/format_paths.json` promise that `src/` joins at the esbuild cutover.
- **Source:** Request 161 (5 Dec 2026); cutover in Request 178.
- **Scope:** add `src/*.js`, `src/modules/*.mjs`, `bridge_parts/*.py`, `simide_*.py`, `build_simide_bundle.py`, in format-only commits.
- **Acceptance:** `node tools/format.js` covers these paths and passes; full QA green, no behaviour change.
- **Touches:** `tools/format_paths.json`, `src/`, `bridge_parts/`.
- **Depends on:** no open branch on the same files. · **Tests:** S5.26, full QA.
- **Open questions:** one formatting commit, or per file when next touched?

#### FND-6 — Python gate equal to JS
- **Goal:** ruff runs only the F rules; there is no Python type check.
- **Source:** P156 audit (5 Dec 2026); approved P180.
- **Scope:** ruff C901 / B / UP in the `tools/lint.js` ratchet (108 findings today, 49 C901); ruff format over all Python; a Python type checker with a ratchet; versions pinned in devtools.
- **Acceptance:** new findings fail S5.21; the type check runs in static QA with a baseline that only goes down; CI installs it via `setup_devtools.py`.
- **Touches:** `tools/lint.js`, `tools/lint_baseline.json`, `pyproject.toml`, `tools/devtools/requirements.txt`, `tools/setup_devtools.py`, `tools/format_paths.json`, `run_full_simide_qa.js`, the pre-commit hook.
- **Depends on:** FND-5 (done). · **Tests:** S5.21, S5.26, a new type-check gate.
- **Open questions:** mypy or pyright? C901 threshold (JS uses 15)? Exclude the example dashboards?

#### FND-7 — Bridge endpoint integration tests
- **Goal:** b50–b80 line coverage < 6 %, although HTTP tests exist.
- **Source:** P156; P154 coverage finding; approved P180.
- **Scope:** measure coverage inside the bridge subprocess `tests/test_bridge.py` starts (or test the handler in-process); add tests for the ~30 uncovered `/sim/*` paths incl. error paths (401, 403, 409, 413, 415).
- **Acceptance:** b50–b80 coverage rises and S5.25 guards it; tests stay offline, use a random port and never write to `~/.simide` (Request 51).
- **Touches:** `tests/test_bridge.py` (or new test files), `tools/coverage.js`, `tools/coverage_baseline.json`.
- **Depends on:** none; pairs with CLEAN-9b and FND-10. · **Tests:** `python3 -m unittest discover -s tests`, S5.25.
- **Open questions:** target per file? Mock or skip routes that start compilers, dashboards or terminals?

#### FND-9 — Dead and duplicate code detection
- **Goal:** nothing detects unused exports, unused files or duplicate code.
- **Source:** P156; approved P180.
- **Scope:** JS (`src/`, `src/modules`, `tools/`) and Python with a ratchet; the window API (`tools/window_api.json`), inline handlers and QA hooks count as used.
- **Acceptance:** a new QA check fails on a new unused export / file or duplicate block; baseline only goes down; the tool is pinned and offline.
- **Touches:** a new tool in `tools/`, devtools pins, `run_full_simide_qa.js`.
- **Depends on:** FND-A2 (done), FND-5. · **Tests:** the new check + a negative control.
- **Open questions:** which tool? Duplicate threshold?

#### FND-10 — Security audit
- **Goal:** only secret scanning exists.
- **Source:** P156; P161; P180 (token replaced by a dummy); approved P180.
- **Scope:** keep `tools/secret_scan.py`; add a dependency audit (devtools lockfile; vendor JS avr8js 0.21.1, @wokwi/elements 1.9.2, chart.js 4.4.1; `vendor_packages/` — 4 packages lack a version in NOTICE), SAST for JS and Python, a written bridge threat model, a CI step.
- **Acceptance:** CI fails on a new high-severity finding (with a baseline); the threat model sits in `docs/` and is linked from ARCHITECTURE §11.2; each control maps to a test.
- **Touches:** `.github/workflows/ci.yml`, `tools/setup_devtools.py`, `NOTICE`, `docs/`, `tests/test_bridge.py`.
- **Depends on:** FND-7; the §3 decision on GitHub-side protection (the repo is public since P183, so GitHub secret scanning / push protection and Dependabot are free). · **Tests:** a CI security job, S5.27, `tests/test_secret_scan.py`.
- **Open questions:** audits need the network — CI only? Which SAST tool? Severity threshold?

#### FND-13 — WebView2 desktop check on Windows (remainder)
- **Goal:** the Windows QA gate passes in CI (P179), but the WebView2 desktop shell named in the row was never checked on a real Windows PC.
- **Source:** Request 179 (7 Dec 2026).
- **Scope:** start SimIDE through `start_simide.bat` / `simide_desktop.py` on Windows 10/11 with WebView2, open the sample project, run a simulation, export a PDF. **Out of scope:** the CI gate (done).
- **Acceptance:** the result is recorded in the log / checkpoint; any defect gets its own item.
- **Touches:** `simide_desktop.py` (WebView2 path), `start_simide.bat`.
- **Depends on:** a Windows PC / VM (user); one run also closes the FND-A2 desktop condition and VER-2. · **Tests:** manual; `.github/workflows/windows-qa.yml` stays the automatic part.
- **Open questions:** does the Windows 11 VM "Windows" count as a real PC?

#### FND-14 — Structured logging and crash handling
- **Goal:** logging is ad hoc (print / traceback, two temp-file logs on the desktop, an in-memory list in the frontend).
- **Source:** P156; approved P180.
- **Scope:** bridge (`simide_bridge.py`, b60 handler, b80 runner), desktop (`simide_desktop.py`), optionally the frontend error list: one place and format, rotation, uncaught-exception hooks (main and other threads), no secrets in logs (guardrails rule 7).
- **Acceptance:** a forced exception in bridge or desktop writes one structured record to the agreed file; the token never appears (tested); the file size is bounded; works offline on macOS and Windows.
- **Touches:** `simide_bridge.py`, `bridge_parts/b00`, `b60`, `b80`, `simide_desktop.py`, `src/00_simide_core_utils.js`.
- **Depends on:** the FND-10 threat model. · **Tests:** new tests in `tests/` (forced exception, token redaction).
- **Open questions:** format (JSON lines?), location, retention? Send frontend errors to the bridge?

#### FND-16 — Documents for humans
- **Goal:** no CONTRIBUTING, no architecture diagram, a scattered Definition of Done; the log (~306 KB) and ARCHITECTURE (~141 KB) keep growing.
- **Source:** P156; approved P180.
- **Scope:** CONTRIBUTING, a concise C4 context + container diagram, one Definition of Done, a slimmer log and ARCHITECTURE with the history archived.
- **Acceptance:** CONTRIBUTING linked from README; the diagram works offline; `AGENTS.md` references the single Definition of Done; sizes drop and the history stays recoverable; doc gates green.
- **Touches:** `README.md`, `docs/ARCHITECTURE.md`, `docs/SIMIDE_CONVERSATION_AND_CONTEXT_LOG.md`, `docs/WORKING_METHOD.md`, `docs/FOUNDATION_CHECKLIST.md`, `tools/release_manifest.py` (parses `### Request N`).
- **Depends on:** FND-15. · **Tests:** S5.7, S5.15, S5.32, S5.12, `release_manifest.py --check`.
- **Open questions:** size targets? CONTRIBUTING in the root needs an exception to P99? Diagram format?

#### AGT-3 — Untrack hand-made project backups
- **Goal:** `projects/*.bak2` / `.bak3` are hand-made backup copies tracked in git; they add noise to diffs and searches.
- **Source:** P185 efficiency audit item 3; deferred by the user ("selama Development berjalan biarkan ini ter-commit").
- **Scope:** add the patterns to `.gitignore`, `git rm --cached` the copies (files stay on disk), keep `tools/drive_mirror_check.py` `LOCAL_DATA` in step.
- **Acceptance:** no `*.bak2` / `*.bak3` in `git ls-files`; the files still exist locally and in Drive; S5.13 and the mirror check green.
- **Touches:** `.gitignore`, `tools/drive_mirror_check.py`, `docs/GIT_WORKFLOW.md`.
- **Depends on:** the user un-deferring it (end of active development). · **Tests:** `tools/drive_mirror_check.py`, S5.13.
- **Open questions:** keep the newest copy per project in git as a fixture, or none?

#### AGT-8 — Skip runtime QA in CI for documentation-only PRs
- **Goal:** a docs-only PR still spends ~3 min on `runtime-qa` although the browser suites test nothing in it.
- **Source:** P185 efficiency audit item 8; deferred by the user ("skip dulu").
- **Scope:** decide docs-only in CI with `tools/docs_only.js` (D1) and skip the runtime job; let `tools/pr_merge.py` accept a skipped `runtime-qa` only when D1 says docs-only.
- **Acceptance:** a docs-only PR merges with `static-qa` green and `runtime-qa` skipped; any code file in the PR forces `runtime-qa`; tests for the `pr_merge.py` verdict.
- **Touches:** `.github/workflows/ci.yml`, `tools/pr_merge.py`, `tests/`, `docs/GIT_WORKFLOW.md`.
- **Depends on:** the user un-deferring it. · **Tests:** `pr_merge.verdict` unit tests, D1 tests.
- **Open questions:** GitHub `paths-ignore` (simple, but a required check that never starts blocks the merge) vs a job-level condition?

#### LIC-OSS — Publish the MIT parts
- **Goal:** publish `assets/hostsim/` and `src/modules/` as their own public repos / packages, synced from the main repo.
- **Source:** Requests 166 / 167 (5 Dec 2026); deferred by the user.
- **Scope:** the two MIT paths with their licence, plus a sync process.
- **Acceptance:** the public repos contain only MIT paths; the sync is reproducible; S5.31 green.
- **Touches:** `docs/LICENSING.md`, `LICENSE`, `LICENSES/MIT.txt`, a new sync tool.
- **Depends on:** the user un-deferring it. · **Tests:** S5.31; a check that no non-MIT path is exported.
- **Open questions:** still useful now that the main repo is public (P183) — e.g. for an npm package? Names and registry? Sync direction and frequency?

#### DOC-EN — English code comments (remainder)
- **Goal:** code comments are in the claimed scope but not finished.
- **Source:** Requests 161 / 162 (5 Dec 2026).
- **Scope:** translate the remaining Indonesian comments / docstrings (~17 files in `src/`, `bridge_parts/`, `simide_bridge.py`, `qa/`), change the 7 remaining `Permintaan N` to `Request N`, fix the ARCHITECTURE §11.3 placeholder. **Out of scope:** the example dashboard UI text and `projects/` data.
- **Acceptance:** the diff is comments only and QA is green; a grep with the agreed word list finds 0 outside the exclusions.
- **Touches:** those files; `docs/CODE_INDEX.md` (regenerated); `docs/ARCHITECTURE.md`.
- **Depends on:** FND-4 remainder (avoid touching the same files twice). · **Tests:** full QA; optionally extend `tools/ui_language_scan.js` to comments.
- **Open questions:** keep the `src/02e` string literals that copy the Groundtank firmware messages (`simide-allow-id`)? Add a gate for comment language?
