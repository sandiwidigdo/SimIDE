# SimIDE — IEC Schematic Engineering Rules (mandatory, applies to all agents)

> A single source for **all IEC schematic drawing rules already applied in SimIDE** (Request 49–78, 25–27 Nov 2026).
> Every change to schematic code, sample project data, or tidying of a user project **must** comply with this document.
> When a rule changes: update this file + `docs/CAD_LAYOUT_AND_SUBASSEMBLY.md` + the anti-regression skill in the same session.
> Note: the standard references below are the team's working interpretation (not yet matched clause-by-clause against the official standard texts).

Reference standards: IEC 61082-1 (electrical technical documents), IEC 60617 (symbols), IEC 81346-1/-2 (designation & letter codes),
IEC 61355-1 (document classification), ISO 7200 (title block), ISO 3098 (lettering), IEC 60445 / IEC 60947-4-1 (terminal marking),
IEC 60757 (colour code). Benchmark: EPLAN (Bühler SYRUS 1100) and ELCAD (Satisloh 1500-X), see P67.

---

## 1. Pages & Paper

| # | Rule | Code / QA |
|---|---|---|
| 1.1 | Default project paper is **A4 landscape** (`workspace_tree.json` `sheet_format`); per-page size only when needed. | P75, `src/03j` |
| 1.2 | **One page = one function** (benchmark style): e.g. Power supply, Controller, Sensors & switches, Pump outputs, Communication. Dense pages are split, not printed very small. | P70, P75 |
| 1.3 | **One drawing scale per system** for all its pages (same symbol size on every page). `simideFitFrameToContent(pageId, { scale })`; Fit accounts for devices + labels + contact mirrors. | P70, R31.3 |
| 1.4 | Print scale as low as possible below 100%; if < ~75% → split the page / tighten the devices. | P75 |
| 1.5 | Page frame with columns/rows (5 mm zones); location reference `/page.column`. (ISO 5457 20 mm binding margin = proposal FU-7.) | P35, `src/03g` |
| 1.6 | A sub-assembly page = a regular page (paper, frame, title block, number). | P56, R30.5 |

## 2. Table of Contents & Numbering

| # | Rule | Code / QA |
|---|---|---|
| 2.1 | The table of contents is a **report page** (`schemPages[i].kind = "toc"`), its table generated from the page list every time it is drawn. | P68 |
| 2.2 | The choice applies **to the whole project** (`projectTree.toc_mode`): **This system only** → every system has a ToC as its first page; **Whole project** → one ToC at the project level ("PROJECT documents", above all systems). | P76, `simideApplyTocMode` |
| 2.3 | The ToC title states its scope: `Table of contents — system =<name>` / `— project <name>` (IEC 61355: a document belongs to one object). | P71 |
| 2.4 | **Numbering follows the ToC mode** (IEC 61355: sheets are numbered per document): per system → starts at 1 in each system; project → 1..N. | P77 |
| 2.5 | Project-level pages (project ToC) are numbered first and are not counted under any system. | P72, tests_js tree |
| 2.6 | Sub-assembly page titles are shown as-is; the default title ("Page n — …") is replaced by the sub-assembly name. | P56, P76 |

| 2.7 | **Report pages** (BENCH-12, P96): Parts list, Terminal diagram & Cable list (P97) = pages with `kind` `partslist` / `terminals` / `cables`, tables generated from the system's devices (including sub-assembly contents, tags prefixed with the parent); continuation pages automatically "(n/m)"; manufacturer data/part numbers only from part attributes (not invented). | P96, R31.4 |

| 2.8 | **Abbreviations** (P98): uncommon abbreviations are explained in the document — a **List of abbreviations** page (from the device Abbreviation field + the project list in ⚙ Settings, filled in by the user); uppercase abbreviations in device labels that are not yet explained → ERC-ABR-001 (common electrical abbreviations are excluded). | P98, R31.6 |

| 2.9 | **PLC I/O overview** (BENCH-9, P101): `iolist` report page — MCU pins used by the firmware / wired: I/O type, firmware symbol, field device, page. | P101, R31.7 |

| 2.11 | **Cover sheet** (BENCH-1, P103): first page — project data (title block), rated data (filled in by the user, "—" when empty; double-click on the cover or ⚙ Settings › Cover page, P104), the IEC 60757 colour codes in use + their IEC 60445 meaning (GNYE = PE, BU = neutral). | P103, R31.9 |
| 2.12 | **ToC columns** (P105): Page, Description; the whole-project ToC adds **Structure (=)** (`=System`, IEC 81346). There is no "Sub-assembly" column (not an IEC 61355 column). | P105, R31.11 |
| 2.10 | **Fixed document order** (P102): front Cover sheet → ToC → List of abbreviations; middle schematic pages; back PLC I/O overview → Terminal diagram → Cable list → Parts list. Sub-assembly pages belong to the middle section (numbered before the back reports, P104). Report pages cannot be moved by the user; schematic pages stay between the front and the back. | P102, R31.8 |

## 3. Title Block (ISO 7200 / EPLAN)

| # | Rule | Code / QA |
|---|---|---|
| 3.1 | Required fields: OWNER/COMPANY, PROJECT, PROJECT/DOC. NO., TITLE (page description), DOCUMENT TYPE, SYSTEM (=), LOCATION (+), CREATED, APPROVED, DATE, REV, LANG, FORMAT, PAGE x/N. | P73 |
| 3.2 | **PROJECT ≠ SYSTEM (=)**: PROJECT = project description; SYSTEM (=) = object/system. Project-level pages: SYSTEM (=) **empty**. | P73 |
| 3.3 | **LOCATION (+)** = installation place of the page contents (IEC 81346 location aspect), e.g. `+CP1` (control panel 1), `+K1.B1` (cabinet K1 section B1), `+FIELD`, `+TANK`. Filled in by the user; the agent does not invent it. | P73/P78 |
| 3.4 | DOCUMENT TYPE is automatic: "Circuit diagram" / "Table of contents" / "Parts list" / "Terminal diagram" / "Cable list" / "List of abbreviations" / "PLC overview" / "Cover sheet". | P73 |
| 3.5 | **A4 landscape 287 × 20 mm** strip template (`simideStripTitleBlockTemplate`, `fit:"width"` = as wide as the bottom row of the frame); the compact 180 × 32 mm template remains available (library `assets/title_blocks/`). | P74 |
| 3.6 | ISO 3098 letter height: labels ≥ 1.8 mm, content ≥ 2.5 mm, document title & number 3.5 mm. | P74, tests_js |

## 4. Text & Symbols

| # | Rule | Code / QA |
|---|---|---|
| 4.1 | Symbols on a **4 mm grid**; device tag 3.5 mm, pin names / labels 2.5 mm, other text ≥ 1.8 mm. | P49 |
| 4.2 | Symbol text does not overlap other text / part drawings, all inside the symbol box; the header accounts for the page text scale (a long tag does not overlap the family, the family is shortened with "…"). | P50, P68, R29.3 |
| 4.3 | Text is read from the **bottom or right** only (0° / 90°), never upside down. | P67 |
| 4.4 | Runtime status is not drawn on IEC symbols. | P49 |
| 4.5 | Contactor (IEC 60617): coil A1/A2 + main contacts 1-2/3-4/5-6 + auxiliary 13-14 (NO) / 21-22 (NC) with mechanical link lines; terminal numbers displayed as `13/14/21/22` (IEC 60947-4-1). | P63 |
| 4.5b | **Function text** above the device (italic, ≥ 1.8 mm) and dashed **mechanical link lines** (IEC 60617) between devices on the same page — filled in by the user (popover) or proposed from firmware (Generate from firmware, with preview); Auto-Arrange obstacles (BENCH-10). | P101, R31.7 |
| 4.6 | Symbol & tag rules are chosen based on the **part type**, never based on sample IDs. | P63, IEC-SA5 |

## 5. Device Designation (IEC 81346)

| # | Rule | Code / QA |
|---|---|---|
| 5.1 | The letter code is **mandatory** per IEC 81346-2 device-type class (relay -K, contactor -Q, terminal -X, sensor -B, switch -S, indicator -P, power supply -G, motor -M, module -U, assembly -A …); a wrong tag is rejected, uppercase. | P63, ERC-TAG-002 |
| 5.2 | Devices inside a sub-assembly are **automatically** prefixed with the parent: `-K1-Q1`; `=` (function) / `+` (location) tags are absolute. Tags are stored locally. | P63, R30.8 |
| 5.3 | Sub-assembly parent symbol: dotted-dashed structure box + reference `→ /N`; interface terminals inside: `↑ <parent tag> /M`. | P63 |
| 5.4 | Parent pin = interface terminal inside; mismatches are reported by ERC-SUB-001. Strip number from `attrs.strip` (`X2-…` → `-X2`). | P63 |
| 5.5 | Document term: **System (=)** (not "Node"); "node" only for IoT simulation. | P69 |

## 6. Conductors (IEC 60617 / 61082)

| # | Rule | Code / QA |
|---|---|---|
| 6.1 | IEC preset: crossings without a connection are drawn plain (no hop), connections only as **T branches with a ● dot**, no 4-way connections, a single conductor colour (black on paper). | P52, R30.2 |
| 6.2 | Wires leave pins perpendicularly, spacing between nets ≥ Wire-to-Wire Spacing, distance to devices ≥ Wire-to-Part Clearance; two different nets **never** overlap. | P52, R30.2 |
| 6.3 | Locked routes (🔒) are preserved by Auto-Arrange. | P53, R30.3 |
| 6.4 | Conductor data (cross-section / type / IEC 60757 colour code) is stacked beside the longest segment; the default conductor note sits above the title block. | P68 |
| 6.5 | Inline terminal `-X10:47` = terminal circle + tag + number; duplicate numbers → ERC-TRM-001. | P68 |
| 6.7 | **-W cable** (IEC 81346-2 class W, EPLAN style): cable definition (tag, type, core count, shield, length) filled in by the user; a straight dashed definition line perpendicular to and crossing all the cable's conductors on that page, a dot at each crossing, cores beside the conductors, tag + type (+ "SH") at the line end, shield = dashed outline. More cores than the cable has / duplicate cores / undefined cable → ERC-CBL-001/002/003. | P97, R31.5 |
| 6.6 | Auto-Arrange makes room for conductor annotations (⋮ option "Reserve space for conductor annotations"). | P69 |
| 6.8 | **Wire numbers** (EPLAN connection designation): one number per net, shown on every conductor of the net, on the other side of the conductor data, rotated on vertical conductors (read from the right); placed clear of neighbouring wire numbers. *Renumber wires* = page → left to right → top to bottom; PE nets keep theirs. One number / net name on two unconnected nets → ERC-NET-003. | P181, R31.19 |

## 7. Interruption Point Labels (IEC 61082-1)

| # | Rule | Code / QA |
|---|---|---|
| 7.1 | Required content: **destination tag:terminal + /page.column** (e.g. `-G3:VIN_PLUS /6.4`). | P54 |
| 7.1b | Labels leading to an MCU pin show the I/O type from firmware (DI/DO/AI/AO/bus): `-U1:22 DO /3.4` (EPLAN-style distributed I/O address, BENCH-9). | P101 |
| 7.2 | Free form (Conductor Style): flag frame, arrow + text, or text only; lead-out 0–8 × 4 mm. | P64, R30.9 |
| 7.3 | Labels can be **dragged** (the conductor from the pin is routed orthogonally to the label) and **rotated 0°/90°**. | P65, P67, R30.10 |
| 7.4 | The **arrow** follows the direction of the conductor end, not the text direction. | P67 |
| 7.5 | **A label must not overlap any conductor** (including the pin's own conductor) and must not overlap devices / other labels. | P54, P75, P78 |
| 7.6 | A pin that has a label **and** a conductor on the same page → the label becomes a **branch**: a T junction dot (●) one step from the pin, up/down one grid, the label beside the conductor (EPLAN style). | P78 |
| 7.7 | Labels are obstacles for the router & Auto-Arrange (other conductors do not pass beneath them). | P54 |
| 7.8 | Tidying: after Auto-Arrange, scan labels against **all** conductors; a label that still overlaps is moved to the nearest empty grid position (algorithm P75/P78; a "Tidy labels" button = proposal FU-9). | P75, P78 |

## 8. Contact Mirror

| # | Rule | Code / QA |
|---|---|---|
| 8.1 | Below the relay/contactor (beside it when there are bottom pins): each NO/NC contact + terminal number + destination tag & /page.column; an Auto-Arrange obstacle. | P68, R31.1 |

## 9. IEC-Related Check Runs

`ERC-PAGE-001` device on a report page (devices only on circuit pages; the page fallback and "Move to…" skip report pages) · `ERC-COL-001` GNYE only for PE and a coded PE conductor must be GNYE (IEC 60445, error) · `ERC-COL-002` BU used for a non-neutral conductor when a neutral exists (info) · `ERC-TAG-001` duplicate tag · `ERC-TAG-002` wrong letter code · `ERC-SUB-001` sub-assembly interface · `ERC-TRM-001` duplicate inline terminal · `ERC-NET-001/002/003` net definitions (two on one net / on no conductor / duplicate wire number or name) · `ERC-CBL-001/002/003` -W cable (missing cores / duplicate core / undefined cable) · `ERC-ABR-001` abbreviation not yet explained.

## 10. User Project Tidying Procedure (mandatory)

1. Work on a **copy** of the `projects/` data; note the sha256 of the Drive files before starting.
2. Split pages per function → Auto-Arrange each page → tighten & lock devices when needed → Fit with a uniform scale per system.
3. Scan: overlapping conductors = 0, devices outside the frame/overlapping = 0, **labels overlapping conductors = 0** (rule 7.5).
4. Check that the Drive sha256 has not changed → archive `logs_sim_archive/_prev_<tag>_projects__*` → write → verify.
5. Do not invent data (cable cross-sections, terminal numbers, =/+ codes, owner, approved).

## 11. Not Yet Applied (see `SIMIDE_ROADMAP_RESUME.md`)

BENCH-3 =/+ structure per page · BENCH-11 revision block · BENCH-12 remainder: fuse table, panel layout · BENCH-8 potential rails · FU-7 ISO 5457 frame · FU-9 "Tidy labels" button.
