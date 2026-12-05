# SimIDE — Roadmap Resume (Map of Plans & Ideas Not Yet Implemented)

> **MANDATORY MULTI-AGENT RULES (ROADMAP RESUME PROTOCOL):**
> 1. This file is the **single-entry summary** of all SimIDE development plans, concepts, and ideas that are **not yet implemented** (both those already planned and those still awaiting the project owner's approval).
> 2. **Whenever there is a new idea, a concept change, a priority shift, a cancellation, or the completion of a plan item**, the AI agent on duty (Gemini, Claude Code, Codex, Cursor, or another agent) **MUST update this `SIMIDE_ROADMAP_RESUME.md` file** in the same session and sync it to the SimIDE Google Drive (move the old version to `logs_sim_archive/_prev_*` first).
> 3. **It is forbidden to execute items with status `PENDING APPROVAL`** without explicit approval from the project owner (Sandi Widigdo).
> 4. This file merges and replaces `SIMIDE_FUTURE_IDEAS_AND_UI_BACKLOG.md` (already archived to `logs_sim_archive`) so that all AI agents refer to a **single source** for plans, ideas, and the UI/UX backlog. The history of completed features is in `docs/SIMIDE_TASK_PROGRESS.md` and `docs/SIMIDE_CONVERSATION_AND_CONTEXT_LOG.md`.
> 5. **Check the overlap of the §2 table & sync §1 at the end of every request:** After completing any request (including ad-hoc requests that touch only part of an ID's content), the agent **MUST scan the §2 table** to update the status of affected items to `PARTIAL` (write what is done and what remains) or `DONE`, align the `?v=` baseline in §1, and add the latest entry at the very top of §5.
6. **Reading view for the user/developer:** every time this file changes, run `python3 tools/build_roadmap_html.py` — `SIMIDE_ROADMAP_RESUME.html` is regenerated (do not edit manually). QA S5.10 fails if the .html is out of sync with the .md.

## 1. Active Baseline

* **Last Updated:** 5 Dec 2026
* **Implementation Baseline:** Request 155 / Batch 158 (`?v=20261205q_coretypes`)
* **QA Gate v2 Status:** **197 PASS · 0 FAIL · 0 WARN · 0 SKIP — ALL GREEN** (`node run_full_simide_qa.js` exit 0, 117 Python tests, verified 5 Dec 2026)

## 1A. Phase Map (Proposed Order — Awaiting User Approval)

This order is a **proposal** to keep the work directed; no phase has been approved for execution except items whose status is not `PENDING APPROVAL`.

| Phase | Focus | Items | Estimate | Phase status |
| :--- | :--- | :--- | :---: | :--- |
| **F1** | Desktop verification & reliability (already built but not yet tested by the user) | §2-A (VER-*) | ~1–2 hours | Awaiting user test |
| **F2** | IEC documentation completeness (EPLAN/ELCAD benchmark) | §2-B: BENCH-3, BENCH-11, BENCH-1, BENCH-12, BENCH-6, BENCH-8, BENCH-9, BENCH-10 | ~2–3 days | `PENDING APPROVAL` |
| **F3** | Remaining UX tidy-up | §2-C: UX-5, UX-6, P49-FIT, P49-ANIM, small FU-* follow-ups | ~2–3 days | `PLANNED` |
| **F4** | Package B — persistent nets & cross-system | §2-E: B1–B4 (prerequisite for E1) | ~2 days | `PLANNED` |
| **F5** | Advanced EPLAN | §2-F: E1–E4 | ~2–4 days | `PLANNED` |
| **F6** | Package C — architecture consolidation & regression guards | §2-G: C1–C5 | ~3–5 days | mixed (`APPROVED (concept)` / `PENDING APPROVAL`) |
| **F7** | Simulation & tooling | §2-H: S1–S3, A-EXT | ~2–3 days | `PLANNED` |
| **F8** | UI/UX design system standard | §2-D: UI-1..UI-3 | ~5–8 hours | `PENDING APPROVAL` (deferred) |
| **F9** | Code foundation (FOUNDATION) — recommended before the remaining CLEAN | §2-N: FND-0, FND-A1..A4, FND-1..17 | ~6–10 sessions | `PENDING APPROVAL` |

## 2. List of Plans & Ideas Not Yet Implemented

*(**Difficulty (1–10)** scale: **1–3** = low (manual test / local change in 1–2 files); **4–6** = medium (across several modules, UI/generator, or moderate layout/ERC logic); **7–10** = high (data schema changes, cross-page/node architecture, large state refactor, or a new engine). **Estimates** assume collaborative work with an AI agent + QA Gate verification, or the duration of manual testing for `VER-*`/`REL-*`.)*

### A. Desktop Verification & Reliability (built, not yet verified by the user)

| ID | Plan / Idea | Priority | Difficulty (1–10) | Estimate | Status | Prerequisites / Technical Notes |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| **VER-1** | "Select all" effect when moving components on the canvas (P66) — test in SimIDE.app macOS (WebKit). | P0 | 1 | 5–10 min | `NEEDS USER TEST` | Fixed with `-webkit-user-select` + a JS guard; the agent's test browser = Chromium. |
| **VER-2** | Windows window ✕ button (WM_CLOSE) — P60. | P1 | 1 | 5–10 min | `NEEDS USER TEST` | Parallels VM "Windows". |
| **VER-3** | Python auto-install on a Mac without Python (P60). | P1 | 2 | 15–30 min | `NEEDS USER TEST` | No clean Mac available for testing yet. |
| **VER-4** | Drag & double-click of the native macOS window via Row 1 (P59). | P1 | 1 | 5–10 min | `NEEDS USER TEST` | Manual test. |
| **VER-5** | Menu bar button size/gap (P62), Rotate label button (P67), label drag (P65) in the desktop app. | P2 | 1 | 10–15 min | `NEEDS USER TEST` | Tested by the agent in the browser. |
| **REL-1** | Root cause of the intermittent pywebview failure on Windows (P61) — now logged to `%TEMP%\simide_desktop.log` + retry. | P1 | 5 | 1–2 hours | `MONITOR` | Check the log if the browser fallback appears again. |
| **REL-2** | QA-R0: intermittent runtime timeout (P54) — probably resolved after the bridge backlog of 128 (P55). | P2 | 2 | 10–15 min | `MONITOR` | Close if it does not recur. |

### B. IEC Standards & EPLAN/ELCAD Benchmark (schematic documentation)
*(P67 benchmark: EPLAN Bühler SYRUS 1100 / ELCAD Satisloh 1500-X. Already `DONE`: BENCH-2 table of contents (page + PDF, whole project), BENCH-4 contact mirror, BENCH-5 conductor annotations + built-in notes, BENCH-7 inline terminals, IEC-SA1..SA5, rotation/move/shape of interruption point labels, document term "System (=)".)*

| ID | Plan / Idea | Priority | Difficulty (1–10) | Estimate | Status | Prerequisites / Technical Notes |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| **BENCH-3** | Function (=) / location (+) structure per page & in the title block (Anlage / Ort), page numbering per function. | P2 | 5 | 2–3 hours | `PENDING APPROVAL` | P67 benchmark (EPLAN Bühler SYRUS 1100 / ELCAD Satisloh 1500-X). |
| **BENCH-11** | Revision block in the title block + a change list page. | P2 | 5 | 2–3 hours | `PENDING APPROVAL` | P67 benchmark (EPLAN Bühler SYRUS 1100 / ELCAD Satisloh 1500-X). |
| **BENCH-1** | Automatic cover page: nominal electrical data, conductor colour code. **Done (P103):** Cover sheet (page 1, locked) + ⚙ Settings › Cover page; P104: the standards list was removed, filled via double-click. | P2 | 3 | — | `DONE` | Approved by the user 28 Nov 2026. |
| **BENCH-12** | Reports inside the PDF. **Done:** Parts list & Terminal diagram (P96), Cable list (P97) — pages in Pages, continuation pages, 📋 Reports button. **Remaining:** fuse table (needs fuse/protection data), panel layout / mounting plate (E4); the number of continuation pages adjusts automatically when devices change. | P2 | 9 | remaining ~1 day | `PARTIAL` | Approved by the user 28 Nov 2026. |
| **BENCH-6** | -W cables with core numbers, cable type, shield symbol spanning several conductors. **Done (P97):** Cables dialog, Cable/Core fields in the conductor popover, cable definition line + shield, ERC-CBL-001..003, Cable list. **Small remainder:** cable line as an Auto-Arrange obstacle; cable diagram per core. | P2 | 5 | — | `DONE` | Approved by the user 28 Nov 2026. |
| **BENCH-8** | Potential rails (L1/L2/L3/N/PE/24V) spanning pages with arrows and a list of branch references. | P2 | 6 | 2–4 hours | `PENDING APPROVAL` | P67 benchmark (EPLAN Bühler SYRUS 1100 / ELCAD Satisloh 1500-X). |
| **BENCH-9** | Distributed PLC I/O points (DI/DO address box + reference to the PLC overview page). **Done (P101):** I/O type + symbol from firmware on the break-point label, PLC I/O overview page. | P2 | 5 | — | `DONE` | Approved by the user 28 Nov 2026. |
| **BENCH-10** | Dashed mechanical lines between device elements and function text above the device. **Done (P101):** Function / Mech. link fields in the popover + Generate from firmware (preview). | P3 | 3 | — | `DONE` | Approved by the user 28 Nov 2026. |
| **IEC-TERM** | The term "Sub-assembly" vs EPLAN (Assembly / Black box / Structure box). | P3 | 2 | 30–45 min | `DEFERRED (user)` | P63: the user chose to keep "Sub-assembly" for now. Proposal if changed: "Assembly" + parent symbol "Black box"; the `sub_schematic`/`sub_*.json` data stays. |

### C. UX Tidy-up & Canvas Interaction (Remaining UX Wave)
*(Note: UX-4 initial stage, UX-1, UX-1b, UX-4b are already `DONE`; UX-2 & UX-3 were partly completed and their remaining parts were cancelled by the user in §4.)*

| ID | Plan / Idea | Priority | Difficulty (1–10) | Estimate | Status | Prerequisites / Technical Notes |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| **P49-FIT** | Layout assistance for larger IEC symbols: automatically move symbols that fall outside the frame / overlap, or split onto a new page. | P1 | 6 | 2–3 hours | `PARTIAL` | P51: schematic Auto-Arrange widens corridors + automatic frame Fit (`simideWidenSchematicCorridors`, R30.1). Remaining: split onto a new page when print scale < ~70 %, assistance during manual moves (still a `⚠ N` warning). |
| **P49-ANIM** | Live state for 38 part images from Wokwi (servo angle, LCD text, LED/NeoPixel lit, potentiometer value) — currently static images. | P2 | 6 | 3–5 hours | `PLANNED` | `src/02b` + renderer `src/03b`; added in P49. |
| **FU-1** | PAGES-INACTIVE: systems that have not been opened are counted from the raw diagram (the total page count changes after opening & saving) — run the same migration when counting inactive systems. | P2 | 3 | 30–45 min | `PROPOSED` | Finding from P56 (Rev 15). |
| **FU-2** | "Lock all routes on page" / lock many conductors at once (per net). | P3 | 2 | 30–45 min | `PROPOSED` | Follow-up to P53 (Rev 12). |
| **FU-3** | A Wire-to-Wire Spacing option "follow the 4 mm grid" in the Auto-Arrange popover. | P3 | 2 | 30–45 min | `PROPOSED` | Follow-up to P52 (Rev 11). IEC 60757 colour labels are already satisfied by BENCH-5. |
| **FU-4** | Remainder of P54-RES: 1 SCL conductor crosses the -G1 label (needs a dogleg on a long vertical lane). | P3 | 3 | 30–60 min | `PROPOSED` | Rev 14; re-check after the P70 tidy-up (pages already split per function). |
| **FU-5** | Live simulation status that is still tied to example IDs in `src/03b` (`us1`, `sw_flow_a`, … → node state) — turn into a generic descriptor. | P2 | 5 | 1.5–2.5 hours | `PROPOSED` | Finding from P63 (not a symbol rule); related to S1. |
| **FU-6** | Conductor annotations should also become obstacles for other conductors (currently they only leave room with respect to devices). | P3 | 5 | 1.5–2 hours | `PROPOSED` | P69. |
| **FU-7** | Page frame per ISO 5457: 20 mm left binding margin, 10 mm on the other sides (currently a 5 mm zone on all sides). | P3 | 5 | 2–3 hours | `PROPOSED` | P74; affects the title block strip width & all pages — needs approval. |
| **FU-8** | Dynamic QA per scope: an `--only R30,R31` option / changed-file mapping → related suites in `run_full_simide_qa.js`, full QA still before release. | P2 | 3 | 45–60 min | `PROPOSED` | User request P75 (time & token efficiency). |
| **FU-9** | In-app "Tidy labels" command: automatically move interruption point labels that overlap conductors (the algorithm the agent used in P75). | P2 | 4 | 1–2 hours | `PROPOSED` | P75 was done through an agent script; there is no button for the user yet. |
| **UX-5** | Page navigation in 3 places (Schematic Tree, the "Page Navigator" tab, the bottom page bar with "Pages (P.6/11)" + "Pages" + dropdown) → bottom bar: ◀ dropdown ▶ only; Page Navigator merged into the tree. | P2 | 2 | 2 hours | `PENDING APPROVAL` | |
| **UX-6** | Undo/Redo in the menubar **and** in the canvas ⋮ menu; "Verify (ERC)" in the ⋮ menu is now also in the menubar → remove the duplicate in the ⋮ menu (shortcut stays). | P2 | 1 | 30 min | `PENDING APPROVAL` | |

### D. CAD UI/UX Standard & Design System (100% Offline — Deferred, Needs Approval)

The character of SimIDE is a dense 100% offline desktop ECAD/CAD *workbench* (not a marketing *landing page* or a consumer mobile app).

| ID | Plan / Idea | Priority | Difficulty (1–10) | Estimate | Status | Prerequisites / Technical Notes |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| **UI-1** | Adopt the design tokens & CAD interface patterns in `.interface-design/system.md` (**Precision & Density** + **Utility & Function** profiles à la `Dammyjay93/interface-design`, MIT, 100% offline) + periodic `design-review` & `design-deslop` reviews to prevent *UI drift* between sessions. | P2 | 5 | 2–4 hours | `PENDING APPROVAL` | Deferred per the user's direction until the core features & UX-1..UX-5 are stable. |
| **UI-2** | *On-demand* audit of accessibility, keyboard focus, modals, forms, and *dead controls* in `file:line` format based on `vercel-labs/agent-skills` (`web-design-guidelines`, offline via `references/command.md`). | P2 | 3 | 1–1.5 hours | `PENDING APPROVAL` | Invoked only during UI audits to keep it light. |
| **UI-3** | Selective adoption of UI/code cleanliness principles from `addyosmani/agent-skills` (`frontend-ui-engineering`, `accessibility-engineering`, `code-simplification`; do not install all 26 skills) & `miqdadbadjuber/anti-slop` (`antislop-code`, `antislop-human`; exclude the *landing page*/touch 44px rules). | P2 | 5 | 2–3 hours | `PENDING APPROVAL` | 100% offline; avoid overlap with SimIDE's QA/checkpoint flow. |

### E. Package B — Persistent Nets & Cross-System Foundation (`schema_version` v3)

| ID | Plan / Idea | Priority | Difficulty (1–10) | Estimate | Status | Prerequisites / Technical Notes |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| **B1** | First-class Net model: `nets[]` (`id`, `name`, `nameSource`, `wireNo`, `class`) on top of the runtime Union-Find + `diagram.json` v2→v3 migration + bridge sanitizer. | P1 | 8 | 4–6 hours | `PLANNED` | Recommended after `A5`; prerequisite for B2–B4 and EPLAN Phase 2. |
| **B2** | Wire numbers & net naming (edit in the conductor popover & the `Nets` panel), *Renumber wires* (+ undo), a wire number label toggle on the canvas/PDF, and Check run `ERC-NET-001..003`. | P1 | 6 | 3–4 hours | `PLANNED` | Depends on `B1`. |
| **B3** | Cross-node links: `links[]` (`uart`, `rs485`, `power`, `signal`) in `workspace_tree.json`, shown in the Schematic Tree & page xref, plus `ERC-LNK-001/002`. | P2 | 8 | 4–6 hours | `PLANNED` | Depends on `B1`. |
| **B4** | `potential` attribute on Nets, a Potential/Net Navigator (*cross-probe*), and **Wire List (CSV)** export. | P2 | 5 | 2–4 hours | `PLANNED` | Depends on `B1`–`B2`. |

### F. Advanced EPLAN Features (Medium–Long Term)

| ID | Plan / Idea | Priority | Difficulty (1–10) | Estimate | Status | Prerequisites / Technical Notes |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| **E1** | **EPLAN Phase 2**: multi-page device representation (option A — concept already approved in P28) and *contact image* (relay coil ↔ contacts across pages). | P2 | 9 | 6–10 hours | `PARTIAL` | Contact mirror (BENCH-4, P68) already exists for contacts drawn in the same symbol. Remaining: contacts/coils drawn on other pages (multi-page devices) — requires `B1`. |
| **E2** | **EPLAN Phase 3**: automatic report page generator (*Terminal plan* & *MCU I/O overview* from firmware). **Done:** Terminal diagram (P96), PLC I/O overview from firmware (P101). | P3 | 8 | — | `DONE` | Via BENCH-12 / BENCH-9. |
| **E3** | **EPLAN Phase 4**: `=Function+Location` identification structure, page types, and the drawing revision table. | P3 | 5 | 2–3 hours | `PLANNED` | Merged with BENCH-3 (=/+) and BENCH-11 (revision) — do it through the BENCH items. |
| **E4** | mm-scaled Panel Layout (à la EPLAN Pro Panel) as a source of physical viewports scaled to real dimensions. | P3 | 9 | 1–2 days | `PLANNED` | In line with BENCH-12 (panel layout / mounting plate). |

### G. Package C — Architecture Consolidation & Regression Guards (Refactor Without Changing User Behaviour)

| ID | Plan / Idea | Priority | Difficulty (1–10) | Estimate | Status | Prerequisites / Technical Notes |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| **C1** | One behaviour engine: align the simulation logic between the `.ino` firmware, JS (`src/04`), and `VirtualSmartFactoryCluster.step_simulation` in the Python bridge. | P2 | 9 | 1–2 days | `APPROVED (concept)` | The user chose C1 ("I want option C1", 22 Nov 2026). Implementation awaits the `O3` decision and the `C1-INV` step. |
| **C1-INV** | C1 inventory (which behaviour lives in the firmware / `src/04` / Python, which is automatic from `.ino`) + rename the schematic view toggle label to **📄 Pages (IEC)** so the IEC view is easy to find. | P2 | 2 | 30–45 min | `PENDING APPROVAL` | Offered by Claude 22 Nov 2026, not yet answered by the user. |
| **C2** | Modularise `simide_bridge.py` into a `simide_bridge/` package (`security`, `storage`, `compiler`, `offline`, `cluster`, `dashboard`, `server` with a declarative route table) + an entrypoint shim. | P2 | 6 | 3–5 hours | `PLANNED` | No change to the `/sim/*` endpoint contract. |
| **C3** | Split the large client modules (`src/06`, `src/05`, `src/02`, `src/03b`) & clean up the old Paper Space code in `src/06`. | P2 | 6 | 3–5 hours | `PLANNED` | Pure move without behaviour change. |
| **C4** | Unify the state system from `simState`/`currentSchematic` into `SimIdeStores` and gradually remove `syncFromLegacy`. | P3 | 9 | 1–2 days | `PENDING APPROVAL` | Requires a design decision before starting. |
| **C5** | Further regression guards: *golden round-trip tests* for each `diagram.json` schema version, per-part render snapshots, automatic QA benchmarks, and `jsconfig.json` (`checkJs`). | P2 | 6 | 3–5 hours | `PLANNED` | `tests_js/`, `run_full_simide_qa.js`. |

### H. Simulation, Tooling & Sheet Export
*(A5 and A-PROJ are already `DONE`.)*

| ID | Plan / Idea | Priority | Difficulty (1–10) | Estimate | Status | Prerequisites / Technical Notes |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| **S1** | AVR emulation (`avr8js`) or explicit labelling *"Behavioral Simulation"* + refactor the `relay_pumps`/`relay_failover`/`sw_toren_radar` popovers into generic part descriptors. | P2 | 10 | 1–2 days | `DONE` (P136: real AVR emulation via EMU-AVR8JS; the engine label is now honest) | The explicit label *"Behavioral C++ (JS)"* & the `avr8js + QEMU ESP32` selector button already exist in the UI (`simide_studio_modular.html`). Remaining: full `avr8js` emulation and refactoring the `relay_pumps`/`relay_failover`/`sw_toren_radar` popovers into generic part descriptors. |
| **TWIN-ALL** | Firmware twin for **every node / MCU** (not only the main MCU): one process per MCU (e.g. Mega + companion ESP32-C3), UART between twins connected according to the Canvas wiring, WiFi / WebServer / HTTPClient / ESPmDNS / ArduinoJson shims (virtual local network) for ESP32. Prior art: EpoxyDuino, Velxio (see `docs/OPEN_SOURCE_PRIOR_ART.md`). | P1 | 8 | 1–2 days | `DONE` (P135, within one node) | Follow-up: inter-node network (Mega1 ↔ Mega2 via ESP/HTTP) — each twin's web server port must be mapped to the LAN address used by the other firmware. |
| **EMU-AVR8JS** | AVR binary emulation mode (Uno/Mega) with `avr8js` (MIT, vendored offline): runs the `.hex` produced by arduino-cli in the browser — all AVR libraries run without shims, accurate timing. The twin remains for ESP32. | P2 | 8 | 1–2 days | `DONE` (P136) | Follow-up: Timer3/4/5 PWM & Mega pin interrupts, I2C display model (OLED text from the binary), ESP32 via QEMU. |
| **S2** | Custom visual part editor (Idea 7 from Request 24) & undo history panel + `/sim/health` inspector (Idea 8 from Request 24). | P3 | 8 | 6–10 hours | `PLANNED` | Not yet scheduled. |
| **S3** | Advanced schematic tree management: ordering pages of inactive nodes via the tree, moving pages between nodes, and a netlist per group. | P3 | 6 | 2–4 hours | `PLANNED` | Follow-up to Request 29. |
| **A-EXT** | Viewport scales other than `Fit`, Check run for viewports overlapping parts, master bundle migration, and print tests in the desktop app (`pywebview`) & Windows. | P2 | 6 | 2–4 hours | `PLANNED` | Follow-up to Request 35. |

### I. Proposal P112 — Standards Enforcement & CAD Interaction (derived from the user's request patterns P1–P111)
*(**Status:** all items approved by the user 30 Nov 2026 — `PLANNED`, work awaits user confirmation. Pattern: the standard as judge, enforce rather than recommend, EPLAN/AutoCAD benchmark, consistent & symmetric, no dead ends, options in Settings with safe defaults, data from the source — see `docs/WORKING_METHOD.md` §1 (4 core principles). Recommended order: IEC-G1 → SEL-1 → NAV-2.)*

| ID | Plan / Idea | Priority | Difficulty (1–10) | Estimate | Status | Prerequisites / Technical Notes |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| **IEC-G1** | **Report pages must not contain devices:** Move to page shows only circuit pages; a device without a page (new from Wiring / its page deleted) falls back to the first circuit page, not Cover/ToC; Check run `ERC-PAGE-001` when a device is on a report page. | P1 | 2 | 1–2 hours | `PLANNED` | **Approved by the user 30 Nov 2026; to be done after user confirmation.** P112 finding: `getPartSchemPageId` (src/02) uses `pages[0]` as the fallback = Cover/ToC since P102/P103; the Move to page dropdown (src/03d) and `movePartToSchematicPage` accept report pages. P102 "make it the standard" pattern. |
| **IEC-G2** | **IEC 60445 conductor colors enforced:** GNYE only for PE and PE must be GNYE (`ERC-COL-001`, error); BU used for something other than neutral although a neutral exists (info). | P2 | 3 | 1–2 hours | `PLANNED` | **Approved by the user 30 Nov 2026; to be done after user confirmation.** The cover (P103) already shows the IEC 60445 meaning, but there is no Check run rule yet. |
| **IEC-G3** | **Release check before Export PDF (warning, non-blocking):** on Export, if there are Check run errors or incomplete data (Approved/Revision in the title block, cover rated data, report pages not up to date), SimIDE shows a **warning** listing the findings (each item clickable to its source); the user can still **Continue export** or cancel to fix. | P2 | 4 | 2–3 hours | `PLANNED` | **Approved by the user 30 Nov 2026; to be done after user confirmation.** Does not fill in any data automatically. Aligned with BENCH-11 (revision). |
| **SEL-1** | **Multi-selection properties (AutoCAD *VARIES*):** change Function text, Location (+), Manufacturer/part no., Lock for all selected devices at once, one undo. | P1 | 5 | 3–4 hours | `PLANNED` | **Approved by the user 30 Nov 2026; to be done after user confirmation.** Completes P107 ("a group is treated like a single device"): the group popover fields currently only change the primary device. |
| **SEL-2** | **Select similar / Quick Select (AutoCAD):** select all devices with the same type, IEC 81346 code letter, page, or net. | P2 | 3 | 2 hours | `PLANNED` | **Approved by the user 30 Nov 2026; to be done after user confirmation.** Shortcut configured in Settings › Shortcuts (P109). |
| **SEL-3** | **Copy/Paste group (Cmd/Ctrl+C, V) between pages & systems:** conductors between the copied devices come along, device tags are renumbered automatically (unique IEC 81346). | P2 | 6 | 4–6 hours | `PLANNED` | **Approved by the user 30 Nov 2026; to be done after user confirmation.** Duplicate (D) currently copies only devices, without the conductors between them. Related to S3 (move between nodes). |
| **SEL-4** | **Conductors & labels follow rectangle selection / Cmd+click:** change color, cable (-W), lock route for many conductors at once. | P2 | 5 | 3–4 hours | `PLANNED` | **Approved by the user 30 Nov 2026; to be done after user confirmation.** Absorbs FU-2 (lock many conductors). |
| **SEL-5** | **Align / Distribute (AutoCAD ALIGN, EPLAN Align):** align selected devices on a line, equal spacing, to grid. | P3 | 3 | 2–3 hours | `PLANNED` | **Approved by the user 30 Nov 2026; to be done after user confirmation.** Aligned with FU-3 (4 mm grid) and tidy IEC 61082 layout. |
| **NAV-1** | **Zoom Window** as a third tool next to Select/Pan + Zoom to selection; Fit also adapts to the report page frame. | P2 | 3 | 2 hours | `PLANNED` | **Approved by the user 30 Nov 2026; to be done after user confirmation.** Closes the old limitation: Fit does not zoom to the report page frame (P102/P103). |
| **NAV-2** | **Go to from every report row (double-click):** Parts list → device, Terminal diagram → terminal, Cable list → cable, PLC I/O → pin, ToC → page, Abbreviations → Settings; the device is selected immediately as in P106. | P1 | 4 | 3 hours | `PLANNED` | **Approved by the user 30 Nov 2026; to be done after user confirmation.** Consistent with double-click on the title block/cover (P104) and EPLAN "Go to (graphical)". |
| **SC-1** | **All canvas shortcuts configurable** (R, D, Del, F, P, +/−, PageUp/Down) with conflict detection + a summary sheet in Help. | P3 | 3 | 2–3 hours | `PLANNED` | **Approved by the user 30 Nov 2026; to be done after user confirmation.** Extension of P109. |

### J. Wireless Connectivity Simulation

| ID | Plan / Idea | Priority | Difficulty (1–10) | Estimate | Status | Prerequisites / Technical Notes |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| **BLE-1** | **BLE simulation (ESP32 GATT + Web Bluetooth dashboard):** the simulator reads BLE from the firmware (name, service/characteristic UUIDs, properties, `setValue`/`notify`, `onWrite`); an HTML dashboard is opened in SimIDE with an offline replacement for `navigator.bluetooth` (Connect → virtual ESP32); BLE panel in the Analyzer (connect, notify, write, ack); test scenarios. | P1 | 6 | ~1 day | `DONE` | **Completed (P119):** `src/04d`, 📡 BLE button (behavioral; firmware logic is not executed). P118 proposal (option A) for the Swan Project (dashboard without a PC). Option B (Mac as a real BLE device) may follow. |
| **LIB-1** | **Firmware library dependencies:** (A) diagnosis at compile time — original arduino-cli error, blocked library folder (macOS Full Disk Access), failed compile is not cached; (B) read `#include`, match against installed libraries & core headers, find the header owner via `arduino-cli lib search`, dialog "Required: … → [Install]", `lib install` after the user clicks, recompile, record `lib_deps` in platformio.ini. | P2 | 5 | B: 4–6 hours | `DONE` (A: P122, B: P123) | Install needs internet (simulation remains offline); ambiguous header → the user chooses the library; no automatic install without confirmation (option C rejected as the default). |
| **TOOL-1** | **arduino-cli as the only compiler:** g++ fallback removed; all catalog boards have a real FQBN; arduino-cli (official release, SHA-256) and board cores are installed with one click with progress, then recompile. | P1 | 6 | — | `DONE` (P124) | Needs internet & disk space (stops if < 2 GB). ESP32-S31 is not yet supported by the esp32 core → compile is rejected with a clear reason, simulation keeps running. |
| **LIB-2** | **Library Manager:** list of installed libraries (version, headers, used by firmware / dependency / unused), select unused ones, delete with a second confirmation, check for missing ones. | P2 | 4 | — | `DONE` (P125) | Only libraries in the user folder (shared with the Arduino IDE); libraries bundled with the core cannot be deleted. |
| **LANG-1** | **Single UI language: English, EPLAN/ELCAD register** (UI, bridge messages, Help) + glossary + QA guard S2.12. | P1 | 5 | — | `DONE` (P126) | Text matched against sample firmware output stays (marker `simide-allow-id`). Agent docs in `docs/` remain in Indonesian. |
| **PROJ-FILE-1** | **Single project file `<Name>.sim`** (like Inventor's `.ipj`): project index at the folder root; Open Project picks the file (OS `.sim` file dialog); Recent stores the file; old projects get a file when opened; macOS + Windows file association (double-click opens SimIDE / switches project). | P2 | 5 | — | `DONE` (P129) | Real double-click not yet tested in Finder/Windows. |
| **UI-CSS-1** | **Arbitrary Tailwind classes missing from the offline CSS** added (49 classes; EPLAN type scale) + QA S2.13 for all arbitrary classes + `docs/UI_UX_RULES.md` rules. | P3 | 3 | — | `DONE` (P127) | `tools/css_class_audit.js`. |

### M. Core Module Modularization (P140, approved by the user: "Okay implement A+B")

| ID | Plan / Idea | Priority | Difficulty (1–10) | Estimate | Status | Prerequisites / Technical Notes |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| **MOD-0** | Source size limit of 300 KB per `src/` module & bridge part (QA S5.17); old files are bounded by a cap. | P1 | 2 | 1 hour | `DONE` (P140) | Cap: 04 = 328 KB. Lower the cap every time a file is split. |
| **MOD-1** | `simide_bridge.py` (407 KB) → 33 KB loader + `bridge_parts/b05…b70`. | P1 | 4 | 1 session | `DONE` (P140) | One namespace (`exec` per part); code identical line by line. Optional later: a real Python package once the boundaries between parts are clean. |
| **MOD-2** | `src/02` (393 KB): board/part catalog (`WOKWI_BOARDS`, `WOKWI_NATIVE_PIN_INFO`, `PART_CATALOG_SPECS`) into a separate data module, sub-assembly presets stay. | P1 | 4 | 1 session | `DONE` (P141) | 02 157 KB + 02c 74 KB + 02d 80 KB + 02e 73 KB; the 02 cap removed. |
| **MOD-3** | `src/03b` (379 KB): part SVG renderers split per family (MCU/board, sensor, actuator, display). | P2 | 5 | 1 session | `DONE` (P142) | Split by part (03b 143 + 03b2 63 + 03b3 121 + 03b4 53 KB), not by family: `buildPartVisualInner` is a single 121 KB function; splitting by family = changing code, not yet planned. |
| **MOD-4** | `src/05` (416 KB): project tree, node bundle, settings/dialogs split. | P2 | 6 | 1–2 sessions | `DONE` (P143) | 05 179 KB + 05b 124 KB + 05c 115 KB; tree & server wrapped in init functions called at the original location, 10 locals via `window.simide05Shared`. |
| **MOD-5** | `buildPartVisualInner` → `SIMIDE_PART_RENDERERS` table per part family (03b5/03b6). | P2 | 5 | 1 session | `DONE` (P144) | Matching moved to a data table by MOD-8; QA S5.19. |
| **MOD-8** | Renderer selection as data: `SIMIDE_PART_KEY_RULES` (old id, type, "type contains") + index; renderer entries without `match`. | P2 | 3 | ½ day | `DONE` (P146, 5 Dec 2026) | Equivalent to the old `match()` across 25,380 combinations; `tests_js/test_part_renderer_keys.js` in QA S5.19. |
| **CLEAN-1** | Linter: ESLint (JS) + ruff (Python) with a "ratchet" baseline (the number of findings must not go up), real findings fixed; tools outside the Drive folder (`tools/setup_devtools.py`). | P1 | 3 | 1 session | `DONE` (P147) | `tools/lint.js`, QA S5.21; 5 real bugs fixed; baseline 46. |
| **CLEAN-2** | JS type check without moving to TypeScript: `tsc --checkJs` + JSDoc core types (part, diagram, simState), ratchet baseline. | P1 | 4 | 1 session | `DONE` (P147) | `tools/typecheck.js` + `types/`, QA S5.22; baseline 812 (mostly DOM types). |
| **CLEAN-3** | Split giant functions (popover, cable router, signalNameFromId, createDefaultSchematic, …) into small functions + Node unit tests. | P2 | 7 | several sessions | `DONE` stage 1 (P147) | openComponentPopover 1.792→244, router 1.309→615, createDefaultSchematic/SubAssembly → data `src/02f`, PDF writer 848→338; all proven identical. Lint `max-lines-per-function` 300 (ratchet, 19 remaining). Remainder → CLEAN-3b. |
| **CLEAN-3b** | Remaining functions > 300 lines: `doExtract`, `generateSchematicFromActiveIno`, `generic` popover, `simideRouteOneConnection`, `renderSchematicWires`, PDF writer, etc. | P3 | 5 | 1 session | `DONE` (P148) | All targets split (`tools/refactor/split.js`), output proven identical (two bridges). Remaining in the lint baseline: template renderers 03b/03b2/03b6/05c, data 02f, file wrappers, `computeAllArrangedWirePolylines` 422, `stepFirmwareSimulation` (tick). |
| **CLEAN-4** | ES modules (`import`/`export`) with the single-file offline bundle retained; `window.X` only for the public API. | P2 | 8 | several sessions | `DONE` pilot (P147) | Linker `tools/build_esm_modules.py`, `src/modules/trace_bus.mjs` → `src/04a_esm_modules.gen.js`, QA S5.23, lint/typecheck isolation. Remainder → CLEAN-4b. |
| **CLEAN-4b** | Move other pure modules to `src/modules/*.mjs` and install a ratchet on the `window.X` count. | P3 | 6 | 1 session | `DONE` (P148) | 7 pure blocks → ES modules (identical tokens), published at the old location via `simideEsmPublish`, generates `src/00b_esm_modules.gen.js`; lint `simide/window-global` (734, may only go down). |
| **CLEAN-5** | Replace source-text-based QA checks with behavior tests where possible. | P3 | 5 | 1 session | `DONE` stage 1 (P148) | Ratchet `tools/qa_text_pins.js` (QA S5.24): 139 → 121 text pins, may only go down. Pins already covered by behavior tests were removed (tests/test_project_file, compile_status, native_folder_picker, host_firmware_twin, avr_hex; tests_js/test_ble_initial_values, test_avr_emulator; runtime R23.1/R29.2); new runtime test R33.1 (current dot speed). Remainder → CLEAN-5b. |
| **CLEAN-6** | Clean-code rules as a top-tier team reference: measure readability (cognitive complexity ≤ 15, nesting ≤ 4, parameters ≤ 5; > 80 lines is only a warning), split by concept, layers pure core → UI → I/O; revert the mechanical splitting of CLEAN-3/3b. | P2 | 6 | 1 session | `DONE` (P149) | Local ESLint rule `simide/cognitive-complexity` + `max-depth`/`max-params` (ratchet), `src/modules` layer without DOM/storage/fetch (zero tolerance), `split.js` rejects helpers with > 5 locals. Router 03c2 → 03c, PDF 06b → 06, `genSchemFromIno*`/`popGeneric*`/`fwExtract*` restored to the original code. Concept example: `trace_bus` (162 identical cases). Docs: WORKING_METHOD §4.8. |
| **CLEAN-6b** | Gradually tidy functions above the complexity limit (lint baseline) by splitting per concept with tests/comparators, starting from the pure core and then router/popover/PDF when files are touched. | P3 | 6 | ongoing | `PARTIAL` (stage 1 P150, stage 2 P151) | Stage 2: the entire pure core `src/modules/*.mjs` is free of findings (firmware_pin_usage, trace_bus, design_export, schematic_pages, scenario_runner; identical across ±150,000 cases). Remainder (gap 1, P152): 392 functions above complexity 15, 77 nesting > 4, 25 parameters > 5, 18 functions > 300 lines; most in `06` (70), `03k` (68), `04`/`05` (48) — done when the files are touched. Stage 1: `sheets_viewports`, `title_block_template`, `schematic_tree` free of complexity findings (identical across 240,000 random cases + unit tests). Remainder in `src/modules`: `firmware_pin_usage` (9), `scenario_runner` (7), `schematic_pages` (5), `design_export` (4), `trace_bus` (2); then legacy UI files. Tool: `tools/refactor/fuzz_equiv.mjs`. |
| **CLEAN-5b** | Replace the 121 remaining text pins with behavior tests: runtime UI (tree loading status, hidden Server buttons, Start Simulation progress), live FX 04e (supply rail, KCL current, dot animation), desktop/launcher (Info.plist, Windows file association, Python install) via Python tests. | P3 | 5 | several sessions | `PENDING APPROVAL` | Proposed 5 Dec 2026 after CLEAN-5 stage 1; re-recorded as gap 4 of the P152 clean-code audit. |
| **CLEAN-7** | Gap 2 (P152 audit): reduce 691 cross-file `window.X` global uses → explicit ES module imports / `simide05Shared` contract; the `simide/window-global` ratchet may only go down. | P2 | 7 | several sessions | `PENDING APPROVAL` | Continuation of CLEAN-4b; per file when touched. |
| **CLEAN-8** | Gap 3 (P152 audit): reduce 810 `tsc --checkJs` errors (mostly DOM types) with JSDoc types + `types/` incrementally; target pure core zero errors. | P3 | 5 | ongoing | `PARTIAL` (P155: pure core `DONE`) | Pure core `src/modules/*.mjs` 32 → 0 errors and now zero tolerance in `tools/typecheck.js` (QA S5.22): JSDoc typedef `TemplateItem`, title block cell tuple type, viewport content type, boolean subtraction → `Number()`. Total 810 → 779. Remainder (legacy UI files, mostly TS2339 DOM types) → CLEAN-8b when files are touched. |
| **CLEAN-8b** | Remainder of CLEAN-8: 779 `tsc --checkJs` errors in legacy UI files (`src/05` 121, `src/06` 79, `03d2` 79, `04` 68, `03j` 56, `03k` 61 …; mostly TS2339 DOM element types) — JSDoc types when files are touched, S5.22 ratchet. | P3 | 5 | ongoing | `PENDING APPROVAL` | Proposed P155. |
| **CLEAN-9** | Gap 5 (P152 audit): measure offline test coverage (`c8`/`node --test --experimental-test-coverage` for `tests_js`, `coverage.py --branch` for `tests/`), per-module baseline that must not go down, new core code ≥ 80 % branches; new QA gate. | P2 | 4 | 1 session | `DONE` (P154) | `tools/coverage.js` (QA S5.25, 0 npm packages): Node's built-in V8 block coverage for 8 core modules (mapped from `src/00b_esm_modules.gen.js` via module headers) + coverage.py `--branch` (devtools venv) for `bridge_parts/` + `tools/`; baseline `tools/coverage_baseline.json` (a drop > 0.1 points = fail; new core modules ≥ 80 % branches). Initial: core 92–100 % lines, 60–82 % branches; bridge 2–81 % lines. Raising coverage → item CLEAN-9b. |
| **CLEAN-10** | Gap 6 (P152 audit): remove 46 unused variables (`no-unused-vars`), then move the rule to the zero-tolerance list. | P3 | 1 | 1 hour | `DONE` (P154) | 46 → 0 unused variables (side effects retained, e.g. `dev.fw = …`; AVR register constants turned into comments); `no-unused-vars` + ruff F841/F401 now zero tolerance; lint baseline 1249 → 1203. |
| **CLEAN-9b** | Raise test coverage incrementally: core modules to ≥ 80 % branches (trace_bus 59.9 %, scenario_runner 65.3 %, schematic_pages 65.6 %, firmware_pin_usage 66.4 %, design_export 67.3 %, schematic_tree 77.8 %), then the untested bridge parts (`b50`–`b80` < 6 % lines). The S5.25 ratchet protects the result. | P3 | 4 | several sessions | `PENDING APPROVAL` | Proposed P154 after CLEAN-9. |
| **SKILL-SYNC** | Shared skills follow to Claude chat / Project / Cowork: A = queue of ready-to-upload zips per changed skill (`build_skills_bundle.py`, QA S5.14, `--upload-status`/`--mark-uploaded`); C = the agent sends the queued zips, the user uploads them via Chrome with Replace all (P154). Option B (organization skill register in Notion) not chosen. | P2 | 3 | 1 session | `PARTIAL` (P153: A `DONE`; first run 5 Dec 2026: 29 skills in claude.ai, queue empty) | Procedure in `Skills/README.md`; test `tests/test_skills_bundle.py`. To check on the first run: account skills appear in Cowork. |
| **MOD-6** | `simide05Shared.provide/uses` contract + `verify()` + QA. | P2 | 2 | 1 hour | `DONE` (P144) | QA S5.18. |
| **MOD-7** | `bridge_parts` become Python modules with explicit imports (b00_core, b80_runner). | P2 | 7 | 1 session | `DONE` (P144) | Owner patch tests via `owner_module`; QA S5.20. |
| **BUG-BASED** | `base_d` undefined in `b70` (dashboard reload with `open_terminal`) → NameError. Found during MOD-7. | P2 | 1 | 15 min | `DONE` (P145, 5 Dec 2026) | Fixed: both calls use `b00.SIMIDE_BASE_DIR` (parameter unused in the function); test `tests/test_bridge_undefined_names.py`. |
### N. Code Foundation (FOUNDATION, P156) — done once, before the rest of CLEAN

Order: Phase 0 (FND-0, FND-A1..A4) → Phase 1 (FND-1, 2, 4, 5) → Phase 2 (FND-3, 6, 7, 8) → Phase 3 (FND-9..17). Not recommended now: CODEOWNERS, auto-update, telemetry; code signing/notarization only if SimIDE is distributed.

| ID | Plan / Idea | Priority | Difficulty (1–10) | Estimate | Status | Prerequisites / Technical Notes |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| **FND-0** | Phase 0: write ADRs for decisions A1–A4 (`docs/adr/`) + a "Foundation complete" checklist (foundation Definition of Done). The user decides A1–A4 once at the start. | P0 | 3 | 1 session | `DONE` (P160) | `docs/adr/` ADR-0001..0004 (Accepted) + `docs/FOUNDATION_CHECKLIST.md` (foundation Definition of Done per phase, referenced from `CLAUDE.md`/`AGENTS.md`). Finding: the data migration owner = the JS core `migrateDiagram` (`src/modules/sheets_viewports.mjs`); the bridge only rejects newer versions. |
| **FND-A1** | Decision: location of the git repo (outside Drive + Drive as a release mirror, vs git in Drive, vs staying without git). | P0 | 2 | discussion | `DECIDED` (P157: GitHub) | User: "Use GitHub" (private repo). Steps: GitHub access on this machine (no GitHub connector yet in the Claude Code session; `gh` not installed), a permanent local repo outside Drive, a **new** history without secrets (the working copy history contains the real Telegram bot token in `projects/server_workspace/dashboard_config.json`), then push. Drive remains the release mirror. |
| **FND-A2** | Decision: final module system (custom ESM linker vs a standard offline bundler e.g. esbuild vs hybrid). | P0 | 3 | discussion | `DECIDED` (P157: esbuild, all code at once) | The user chose migrating everything at once (not the recommended hybrid). Mitigation: done on a dedicated branch after FND-1, 36 global-script files → ES modules with explicit imports (which also completes CLEAN-7), a single cutover after full QA + a behavior comparator; the per-OS esbuild binary is installed offline in devtools. |
| **FND-A3** | Decision: final type level (`tsc` is currently `strict: false`): strict for the core / gradual / stay loose / move to TypeScript. | P0 | 2 | discussion | `DECIDED` (P157: strict across all code) | The user chose strict across all code. Measured P157: `strict: true` = 10,523 errors (TS7006 implicit any 4,495, TS2339 2,015, TS7053 587, TS7005 445, TS18047 354; most in `04` 922, `06` 833, `03c` 722, `03k` 621, `05` 589, `firmware_pin_usage.mjs` 525). Execution: per-file strict ratchet (a file that is touched must be clean, the count only goes down); types written after A2 (esbuild opens up the `.ts` option). Replaces the CLEAN-8b target. |
| **FND-A4** | Decision: project data format — schema version rules, migration, validation (JSON Schema) and old-file compatibility tests. | P0 | 3 | discussion | `DECIDED` (P159: approved by the user) | Proposal: during pre-final, every feature that changes data **must** bump `schema_version` + a vN→vN+1 migration function in a single owner + a sample old-version file as a test fixture + an automatic backup before migration; versions newer than the app are rejected (not overwritten). When the format is finalized: JSON Schema "format 1.0", pre-1.0 migrations merged into a single converter, then semver-style compatibility rules. |
| **FND-1** | A real git repo per FND-A1 (branch per agent/task, release tags, permanent history). | P1 | 4 | 1 session | `DONE` (P161) | Private repo `github.com/sandiwidigdo/SimIDE`, working copy `~/Developer/SimIDE`, Drive = mirror. P161: branch rule `<agent>/<roadmap-id>-<short>` + PR (`docs/GIT_WORKFLOW.md`); `main` is protected (CI `static-qa` green required, no force-push/delete). Release tags follow FND-12. |
| **FND-2** | CI: static QA + automatic Node/Python tests on every commit (locally via hook and/or remote). | P1 | 5 | 1 session | `DONE` (P161) | `.github/workflows/ci.yml`: secret scan, `tests/`, `tests_js/`, static QA on every push/PR; merge is blocked on failure. Two Linux-specific findings fixed: the `unix` macro in the RTClib shim, Python coverage is only ratcheted on the baseline platform (`@py_platform`). |
| **FND-3** | Headless runtime QA (a browser without the agent navigating manually), offline. | P1 | 6 | 1–2 sessions | `PENDING APPROVAL` | Currently the agent has to open the `qa_run` URL in a browser. |
| **FND-4** | Formatter (JS + Python) + `.editorconfig` + pre-commit hook. | P2 | 3 | ½ session | `DONE` (P161) | Prettier + ruff format (`tools/format.js`, S5.26, the path list only grows), `.editorconfig`, pre-commit hook `tools/git-hooks` (secret scan + format + lint). |
| **FND-5** | Tool version pinning: devtools lockfile in the repo, `.nvmrc`/`engines`, `pyproject.toml`, Python version. | P1 | 2 | ½ session | `DONE` (P161) | `tools/devtools/package.json` + lock, `requirements.txt`, `.nvmrc`, `.python-version`, `pyproject.toml`; `setup_devtools.py` installs the locked versions. The esbuild version follows FND-A2. |
| **FND-6** | Python gate equal to JS: broader ruff rules (C901 complexity, B, UP), format, type check (mypy/pyright) with a ratchet. | P2 | 4 | 1 session | `PENDING APPROVAL` | Currently ruff only has the `F` rules. |
| **FND-7** | Integration tests for HTTP bridge endpoints (`b50`–`b80`). | P2 | 5 | 1–2 sessions | `PENDING APPROVAL` | Line coverage of `b50`–`b80` < 6% (S5.25). |
| **FND-8** | Stable performance tests: R11.1 relative to a baseline/repeated, separated from the main gate; bundle size budget (3.7 MB) and startup time. | P1 | 4 | ½–1 session | `PENDING APPROVAL` | R11.1 fails when the machine is busy (P155: 17–19 ms, old 28.1 vs new 18.3 ms). |
| **FND-9** | Dead code detection (unused exports/files) and duplicate code, with a ratchet. | P3 | 3 | ½ session | `PENDING APPROVAL` |  |
| **FND-10** | Security: secret scanning, dependency audit (npm devtools, vendor JS, `vendor_packages`), SAST, localhost bridge threat model. | P1 | 4 | 1 session | `PENDING APPROVAL` | Related to §3: the real Telegram bot token in `dashboard_config.json` (not yet rotated). |
| **FND-11** | License: project `LICENSE` file + third-party NOTICE/SBOM. | P2 | 2 | ½ session | `PENDING APPROVAL` | No `LICENSE` yet (checked P156); the avr8js vendor license is already recorded. |
| **FND-12** | App semver version + `CHANGELOG` + release tags; `?v=` automatic from the content hash. | P2 | 3 | ½ session | `PENDING APPROVAL` | Currently only a manual `?v=` + Drive sync tags. |
| **FND-13** | Cross-platform QA: Windows (WebView2, paths) alongside macOS. | P2 | 5 | 1 session | `PENDING APPROVAL` | A Parallels Windows VM is available (see VER-2). |
| **FND-14** | Local structured logging standard + crash handling in the bridge/desktop. | P3 | 4 | 1 session | `PENDING APPROVAL` | Not yet audited in depth. |
| **FND-15** | A single source of agent rules: `AGENTS.md` is the source, `CLAUDE.md`/`GEMINI.md` only reference it; current rules separated from history (P1–P139 → ADR/CHANGELOG). | P1 | 4 | 1 session | `PENDING APPROVAL` | Reduces onboarding burden and duplication. |
| **FND-16** | Documents for humans: `CONTRIBUTING`, a concise architecture diagram (C4), Definition of Done in one place; the large log/ARCHITECTURE trimmed. | P2 | 3 | 1 session | `PENDING APPROVAL` |  |
| **FND-17** | QA reports & banners generated automatically from QA results (not retyped in 3–4 files). | P1 | 3 | ½ session | `PENDING APPROVAL` | Currently the first run always fails S5.7/S5.15 until the banner is edited manually. |
| **DOC-EN** | The entire repo content to English in a developer style: all markdown (±1.36 MB including history ±0.75 MB), code comments, QA/tool messages; Indonesian QA keywords ("LULUS", "Permintaan", "Batch", "Hasil") replaced with English equivalents along with their checkers; new entries from then on are written in English. Conversation with the user remains in Indonesian. | P1 | 6 | several sessions | `DONE` (P162) | All Markdown (≈880 KB across 29 files, history included) translated to developer English via 62 chunks; QA keywords switched (PASSED, Result, Request N, Last Updated, Chapter, In progress / History) together with their checks; `Permintaan N` → `Request N` in code comments/test names. Left as is: end-user UI text of the example dashboard (`assets/examples/groundtank/dashboard`) and project data under `projects/`. |

## 3. Open Decisions (Awaiting User Approval)

- [ ] **Proposal P112 (§2-I)**: all approved (30 Nov 2026); awaiting user confirmation to start (recommended order: IEC-G1 → SEL-1 → NAV-2).
- [ ] **Phase order (§1A)**: approve/change the order of F1–F8; which phase to do next (proposal: F1 user testing, then F2 BENCH-3 =/+).
- [ ] **UI standard (`UI-1`..`UI-3`)**: When to start applying `.interface-design/system.md` and the `web-design-guidelines` audit?
- [ ] **Decisions `O2` & `O3`**: Retention period of `layouts.json.migrated.bak` (proposal: 2 releases) and the status of the Python `step_simulation` (`C1`: *test harness* / remove from the UI path / leave as is).
- [ ] **User security action**: Rotate the real Telegram bot token in `dashboard_config.json` via BotFather (noted since P21).
- [ ] **BENCH-3 =/+ values**: function (=) and location (+) codes for each system/page (e.g. mega1 `=GT`, panel `+CP1`) — only the user can decide.
- [ ] **Foundation decisions (§2-N)**: A1 GitHub, A2 esbuild all at once, A3 strict across all code are decided (P157); A4 approved (P159). GitHub setup is awaiting: account/owner, repo name, local location, access method (`gh`).
- [ ] **Python ARM64 in the Windows VM** (P60): remove the unused installation or leave it?

## 4. Cancelled / Rejected Ideas (Do Not Propose Again)

* **Part of `UX-2` (distinguishing the Viewport handle color cyan `#38bdf8` vs Frame amber `#f59e0b`, and a mini `×` button in the Viewport header)**: **CANCELLED (27 Nov 2026)** — at the user's request (the Title Block hover/tooltip part and the `⠿ Frame · Drawing N%` tab label were already implemented in Request 85).
* **Remainder of `UX-3` (change the label `Views` → `Saved Views` + close with `Esc`/outside click & the sub-assembly toggle label `📐 Schematic | 🔌 Wiring`)**: **CANCELLED (27 Nov 2026)** — the part moving the Save button to Row 1 was finished in P57; the remaining label changes were cancelled at the user's request.
* **Button / feature to regenerate the schematic**: **CANCELLED (P40)** — not needed because pages containing components derived from Wiring are now protected from deletion (`canDeleteSchematicPage`), so the schematic always stays automatically in sync with Wiring.
* **`uxuiprinciples/agent-skills`**: **REJECTED (23 Nov 2026)** — depends on a paid/online `UXUI_API_KEY`, contradicting SimIDE's 100% offline principle.
* **`morluto/rea`**: **REJECTED (23 Nov 2026)** — not adopted as SimIDE's main UI standard.
* **Landing page style rules & 44px touch targets from `miqdadbadjuber/anti-slop`**: **EXCLUDED (23 Nov 2026)** — conflicts with the density of SimIDE's desktop CAD toolbar.

## 5. Roadmap Update History

* **5 Dec 2026 (Rev 114)** — Request 150: CLEAN-6b stage 1 (3 pure core modules free of complexity findings) → `PARTIAL`.
* **5 Dec 2026 (Rev 115)** — Request 151: CLEAN-6b stage 2 (the remaining 5 pure core modules) — stays `PARTIAL` (remainder: old `src/` files); the personal skill is synced automatically too.
* **5 Dec 2026 (Rev 116)** — Request 152: clean code audit → 6 gaps recorded (CLEAN-6b remainder detailed, CLEAN-7/8/9/10 new `PENDING APPROVAL`, CLEAN-5b stays `PENDING APPROVAL`); shared skill `clean-code` created.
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
