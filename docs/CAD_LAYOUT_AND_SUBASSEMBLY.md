# CAD Paper Space Layout, Sub-Assembly & Persistence Documentation — SimIDE

> **Document Maintenance Rule:** Update this document whenever the *Hierarchical Sub-Assembly* system, *Paper Space Layout* (`MVIEW`), *Cursor-Centered Zoom*, or the project file storage format (`.simide.json`, `diagram.json`, `layouts.json`) changes.

---

## 1. Hierarchical Sub-Assembly (Drill-Down EPLAN Style)

Complex components on the main canvas (such as the operator panel `btn_panel`, the 8-channel relay module `relay_pumps`, and the MCC load panel `mcc_load_panel`) can store an internal schematic inside the `part.sub_schematic` property:

- **Navigation**: Double-click the part or click the **`Sub ↗`** button to enter the internal schematic via `openSubAssemblyView(partId)`.
- **Automatic Pin Synchronization**: `syncTerminalBlockPinsToParentSubAssembly` (`src/04_json_sync_and_firmware_sim.js`) automatically synchronizes the internal terminal blocks (`tb_*`) with the pin list of the parent component on the main canvas.
- **Breadcrumb**: The navigation bar above the canvas allows quick switching between the *Main Schematic (`diagram.json`)* and *Sub-Assembly*, as well as between nodes in the cluster.

---

## 2. AutoCAD-Style Paper Space Layout (`src/06_cad_paper_layout_and_custom_parts.js`)

SimIDE provides two AutoCAD-like workspaces:
- **Model (Canvas)**: The workspace for schematic design and interactive simulation at 1:1 scale.
- **Layout 1, Layout 2, ... (Paper Space)**: Print-ready technical drawing sheets (technical *Title Block*, **A3 / A2** paper size in *Landscape/Portrait*, margin borders, and project metadata).

### 2.1 Multi-Viewport (`MVIEW`)
- Each *Layout* sheet can hold one or more **Viewports** (`addLayoutViewport`), and each viewport can choose its view source independently (the `Main Schematic` or any `Sub-Assembly`) via `resolveSchematicBySourceKey`.
- Supports viewport scale settings, *pan/zoom* of the viewport contents, per-viewport *grid toggle* (`toggleViewportGrid`), and cloning/adding/removing layout tabs from both the bottom bar and the sidebar.

### 2.2 PDF Export & Print
- The PDF export function sends the rendered layout sheet to the `POST /sim/layout/save_pdf` endpoint in `simide_bridge.py`, which saves it to the `exports_pdf/` folder.

---

## 3. Cursor-Centered Canvas Zoom

Both **Model Space** and **Paper Space** use the **Sizer + Transform Plane** architecture (`applyZoom` / `applyPaperZoomTransform`), so both *pinch-to-zoom* and *scroll-wheel zoom* always lock the coordinate point exactly under the cursor position without drift (*zero-drift*).

---

## 4. Custom Parts & Macro Library (`custom_parts_library.json`)

- Supports definitions of industrial components and custom EPLAN-style *sub-assembly* macros (for example `macro-pump-contactor-module` for a 3-phase contactor + overload + motor).
- Users can create, edit, and save *custom parts* directly from the canvas into `custom_parts_library.json`.

---

## 5. Multi-Node Project Storage Structure

Each node in the *Project Explorer* (for example `projects/mega1_groundtank_v22_8/`) stores the following structured files:

| File | Contents & Function |
| :--- | :--- |
| `diagram.json` | List of components (`parts`), properties/positions, wire connections (`connections`), and the embedded `sub_schematic`. |
| `layouts.json` | List of *Paper Space Layout* sheets, paper sizes, *Title Block* configuration, and the list of `MVIEW` viewports. |
| `node_project.simide.json` | Portable per-node *Master Bundle* combining node metadata, `diagram.json`, `layouts.json`, and the active `.ino` file. |
| `*.ino` | C++/Arduino firmware source code, synchronized two-way with the schematic. |

On the *browser* side, the project tree state is also backed up to `localStorage` and synchronized to disk via the `/sim/tree/save_state` endpoint in `simide_bridge.py`.


---

## 7. Synchronized IEC 60617 / EPLAN Schematic View & Reference Designators

Besides the separation of **Model Space** and **Paper Space**, the main canvas now supports instant switching between the **Physical Wiring View (1:1 SVG)** and the **Schematic Symbol View (IEC 60617 / EPLAN)** via the `#btnViewModePhysical` and `#btnViewModeSchematic` buttons in the top bar of the canvas:

| SimIDE Part ID | IEC / EPLAN Designator | IEC 60617 Symbol Category | Schematic Symbol Representation |
| :--- | :--- | :--- | :--- |
| `mcu1` | **`-U1`** | `PLC / MCU` | `ATmega2560-16AU` controller block with precise I/O pin *leaders* |
| `esp_bridge` | **`-U2`** | `IOT BRIDGE` | `ESP32-C3 WiFi/UART Bridge` block |
| `pwr_adapter` | **`-G1`** | `SMPS PSU` | Multi-rail DC power supply (`24V / 12V / 5V`) |
| `buck_5v` | **`-G2`** | `DC/DC BUCK` | Diagonal DC/DC converter symbol (`= / =`) + inductor `L1 47μH` & Schottky diode |
| `level_shifter` | **`-U3`** | `LVL TRANS` | 4× bidirectional `BSS138` MOSFET level converters (`5.0V TTL ⇄ 3.3V CMOS`) |
| `rs485_mod` | **`-U4`** | `RS-485 TX/RX` | `MAX485` *differential driver/receiver* triangle + TVS/PTC protection |
| `us1`, `us2` | **`-B1`, `-B2`** | `ULTRASONIC` | Piezoelectric transducer `[||]` + acoustic wave `)))` + `Δt` amplifier + level/distance telemetry |
| `relay_pumps` | **`-K1`** | `OPTO RELAY 8CH` | 8× IEC relay coil channels (`-K1.1..-K1.8`), `PC817C` optocouplers, & active `COM/NC/NO` SPDT contacts |
| `sw_flow_a..c`, `sw_toren_radar`, `sw_press` | **`-S1..-S5`** | `SWITCH` | Mechanical NO switch contacts (`OPEN` / `CLOSED`) |
| `tb_pwr_dist` | **`-X1`** | `TERMINAL STRIP` | DIN-rail power distribution terminal block |
| `oled1` | **`-P1`** | `HMI DISPLAY` | I2C `0x3C` HMI Display symbol with a live `#oledCanvas` screen |

## 8. Deterministic Mathematical + Pure-JS SVG-AST Vector PDF Plotter (Mode Wiring & Mode Schematic)

- **Root-Cause Resolution for Physical Wiring Mode PDF Export**:
  - Previously, exporting to PDF while in Model Space temporarily hid `#layoutPaperDeskViewport` with `visibility: hidden`, which inherited to child elements and caused DOM-walking routines to skip viewport contents. Additionally, `<wokwi-*>` custom elements in browser Shadow DOM hid light-DOM fallback SVGs, and custom 1:1 hardware SVGs (`LM2596S`, `4-Ch Logic Level Shifter`, `UART TTL to RS485`, `8-Channel 5V Relay Module with Optocoupler`, `AJ-SR04M`, `ESP32-C3 SuperMini`, and `Vertical Red Door Pilot & Pushbutton Station`) utilized `<linearGradient>`/`<radialGradient>` `url(#id)` fills, `<use href="#id">` templates, and 2D `rotate(...)` transforms.
  - `buildTrueVectorPdfBytesFromLayoutDom(layout)` in `src/06_cad_paper_layout_and_custom_parts.js` now implements a **100% Deterministic Mathematical + Pure-JS SVG-AST Vector PDF Plotter** (`_parseSvgXmlToAst` + `renderSvgXmlStringToSheetBox`) that computes viewport bounding boxes directly from the active schematic data model and parses every component SVG and wire overlay AST directly into native PDF 1.4 vector operators (`m`, `l`, `c`, `re`, `h`, `B`, `f`, `S`, `BT..ET`) with full 2D affine matrix composition (`translate`, `rotate`, `scale`), gradient stop resolution, and `<use>` expansion.


## 8. 1:1 Visual Parity Between Model (Canvas), Paper Layout, and PDF Export
- **Preservation of `<wokwi-*>` Custom Elements in Paper Layout**: `buildViewportCapturedCanvasHtml()` keeps the `<wokwi-arduino-mega>`, `<wokwi-esp32-devkit-v1>`, `<wokwi-ssd1306>`, `<wokwi-hc-sr04>` tags, and other `<wokwi-*>` components intact without replacing them with `<div data-wokwi-print-tag>`, and calls `syncLiveWokwiElementScales()` and `syncLiveWokwiElementProps()` when rendering `#layoutPaperSheet`.
- **Consistency of `isDirectBoard`, `getPinPadInset`, `lockBadgeHtml`, and Wire Endpoints**: Paper Layout applies exactly the same `isDirectBoard` logic as `Model (Canvas)` (including `pin-label-wokwi-hover` to hide pin badges on actual MCU boards and relay modules, the wire junction point radius `r=2.0` on MCU boards, and the `🔒` lock badge).
- **1:1 SVG Vector Fallback (`renderAuthenticArduinoMega2560Svg`)**: All components have a precise 1:1 SVG vector representation with the `WOKWI_NATIVE_PIN_INFO` coordinates (including pin silkscreen, individual female header sockets, the ATmega2560 QFP-100 IC, reset button, ICSP header, USB-B connector, and DC barrel jack on the Arduino Mega 2560), so the appearance in Offline mode and in the **PDF Export** output is identical to the on-screen appearance.


## 9. 100% Alignment Between Paper Layout and PDF Export (Physical Wiring & Schematic)
- **Single Vector Source (`renderWokwiElementPure1To1`)**: The `<wokwi-slide-switch>`, `<wokwi-ds1307>`, `<wokwi-arduino-mega>`, `<wokwi-ssd1306>` components and `pwr_adapter` (`part-dc-power-adapter`) render exactly the same 1:1 vector SVG in **Model (Canvas)**, **Paper Layout**, and **PDF Export**.
- **XML Entity Decoding & Pin Badges in PDF**: `_sanitizePdfDisplayText()` decodes `&gt;`, `&lt;`, `&amp;`, and `&quot;` before writing PDF text, and renders the terminals and pin badges (`V_PLUS`, `GND_OUT`) on the `pwr_adapter` card.

## 14. Schematic Mode Lock Isolation (`schemLocked`) & Non-Overlap Solver (`resolveSchematicModePartOverlaps`)
- **Mode-Aware Component Lock (`schemLocked` vs `locked`)**: Locking a part's position in Physical Wiring Mode (`part.locked`) no longer freezes symbol arrangement when pressing **Auto-Arrange** in Schematic Mode (`part.schemLocked`).
- **Overlap-Free EPLAN Grid**: The `DEFAULT_EPLAN_SCHEM_COORDS` coordinates and the `resolveSchematicModePartOverlaps` solver ensure that `-X1 TERMINAL STRIP` (`tb_pwr_dist`) and `-Q1 MCC CONTACTOR` (`mcc_load_panel`) have generous wire corridor spacing (`partOverlaps = 0`).

## 15. Multi-Page Schematic Viewports & JSON Synchronization (`schemPages`)
- **Storage of `schemPages` & `part.schemPageId`**: The list of schematic pages is stored inside `diagram.json` (`schemPages` and `part.schemPageId`) without changing the physical-mode layout.
- **PDF Export Per Schematic Page**: In Schematic Mode, the Paper Space Layout and the Vector PDF Exporter automatically render the active schematic page including the page title (`[SCHEMATIC IEC 60617 — P.x: Title]`) and cross-page reference flags (`-DT:Pin / P.x`).

---

## Update 20 Nov 2026 — One Renderer, Automatic Paper Refresh & Per-Page Undo
- **One part renderer** for Model, Paper (`view:"paper-<vpId>"`) and PDF (`simideGetPartPdfSource`, HTML cards vectorized into pure SVG). The old renderer copy in `src/06` was removed.
- **Paper refresh**: all model edits call `simideNotifySchematicChanged(reason)`; when `simState.canvasSpaceMode === "paper"` the layout is re-rendered too (coalesced per frame). The Paper root is marked `[data-simide-paper-root]` (`#layoutPaperSheet`).
- **Explicit PDF layers**: `data-simide-layer="wires|parts|pins|labels"` (no longer relying on `width="24000"` or an `<svg>` regex).
- **Per-instance SVG IDs** (`<view>-<partId>__id`) → no duplicate IDs across viewports.
- **Per-page undo/redo** (`<node>::<main|subId>`), in-place restore, the `relay_failover` sub-sheet writes back to its parent; VOUT/VIN edits are recorded in undo.
- QA: `simideRenderSnapshot(partId).equal === true` for all parts (suite R5.1), Paper refresh (R5.3).

## Update 21 Nov 2026 (Request 28) — EPLAN-Style Pages in Paper Layout

- **Sheet frame** (A3, 10 columns × 6 rows) appears on every page of the Schematic view and is also printed in the viewport / PDF; the viewport box contains the entire frame.
- **Viewport locked to a page**: a page dropdown in the viewport header (empty = active page).
- **Title block**: "PAGE P.x / N" column in the Schematic view (HTML + PDF).
- **PDF: all pages**: a button in the page navigator — every page is plotted through the active layout into a single vector PDF with a bookmark per page.
- Technical details: `docs/ARCHITECTURE.md` §16.

## Update 21 Nov 2026 (Request 30) — Page = Sheet, Single-Source Title Block
- **Print / PDF directly from the page** (Project → Schematic, page card: "Sheet: PDF · Print · → Layout"; toolbar: "PDF: all pages", "Print all"): the page frame fills the paper at a fixed scale (A3, 5 mm margin), and the page title block = the sheet title block. No Paper Layout is needed.
- **Single-source title block**: the canvas frame, the Paper Layout screen, and the PDF draw the same SVG from the same cells (`simideTitleBlockCells` / `simideTitleBlockSvg`, src/03g). Project data (project, drawn by, revision) is stored once in `projectTree.title_block`; the drawing title remains per layout.
- **One title block per sheet**: a viewport in a layout that has its own title block does not draw the frame title block; "→ Layout" creates a layout without its own title block (the page title block is shown in the viewport).
- Paper Layout remains for combined sheets, physical panels (Wiring), and sub-assemblies at a different scale; "PDF via layout" keeps the old path.

## Update 21 Nov 2026 (Request 31) — Title Block Editor
- The **Title block** button (page navigator) and ✏️ on the Paper Layout title block open the editor: draw rectangles, plain text, and attribute text with left/center/right + top/middle/bottom alignment; custom attributes (e.g. Approved by) along with their values.
- One template per project (mm) is used by the page frame, the Paper Layout screen, and the PDF. In Paper Layout the title block is now at its actual mm size (default A3 600 × 100 px; previously 450 × 108 px).

## Update 21 Nov 2026 (Request 32) — Template Library + Pick Filter
- Title block editor: **Save as…** saves the template to the global library `assets/title_blocks/` (used by all projects), **Load…** recalls it, Delete removes it (with confirmation).
- **Pick: All · Rect · Text · Attr**: select only rectangles (e.g. the default cell lines) without also selecting the text on top of them; clicking again = the item beneath (outer border).

## Update 21 Nov 2026 (Request 33) — Title Block Properties
- Title block values (Project, Drawn by, Revision, custom attributes, layout drawing title) are filled in a two-column **Attribute | Value** popup: the **Properties** button in the page navigator, double-clicking the title block (canvas or Paper Layout), or **Fill values…** in the editor. Automatic attributes are shown read-only.

## Update 22 Nov 2026 (Request 35) — Paper Layout REPLACED by page = sheet
- **Paper Layout / MVIEW is no longer used.** Each schematic page is a sheet with its own paper; Wiring appears on the page via a **viewport**. Old layouts are converted automatically into `lay_<n>` pages (viewports kept, in mm) and stored as-is in `legacy_layouts` (for two releases). The sections above about Paper Layout are history.
- Paper size: project default (navigator: **Sheet: …**) and per page (choice on the page card). The frame, title block, PDF, and print follow that size.
- Viewport: **+ Viewport**, content Whole view / Selected devices / Named view, Wiring or Schematic model, main or sub-assembly source; double-click opens its source in Wiring.

## Update 22 Nov 2026 (Request 38) — Move + Resize Frame
- In the Pages view: drag the **⠿ Frame** tab to move the frame, drag the box at the bottom-right corner to resize proportionally, **Fit** = frame fits all devices, **Reset** = original size. The tab label shows the drawing print scale (e.g. "print 119%").
- The paper, frame, and title block do not change in the printout; only the drawing size changes. Text size on paper is the same on all pages (annotative text).

## Update 25 Nov 2026 (Request 48) — Viewport Properties & Page Background Color
- **Viewport properties:** click ⚙ in the viewport title bar, or right-click the viewport → the same window as "New viewport" (Model, Source, Content, Title bar/Border/Grid, Background). Changing Source → the device list follows the new source; "Selected devices" with nothing checked cannot be saved. Double-click still opens its source in Wiring.
- **Page background:** the **Background: …** button in the page tools → White / Cream paper / Light grey / Blueprint blue / free color / None, optionally "Apply to all pages". It fills the entire frame on canvas, PDF, and print; the frame and title block adapt (light background → dark lines, title block in the background color). Viewports stay white unless Background = "Page (transparent)".
- **Paper look** now also makes the frame and title block paper-styled (no longer black).

## Update 25 Nov 2026 (Request 49) — IEC Standard Text Sizes
- On paper: device tag 3.5 mm, pin name / break-point flag / zone label 2.5 mm, other text minimum 1.8 mm (capital letter height, ISO 3098 / IEC 61082). Symbol pins on a 4 mm grid; the symbol box adapts to the number of pins and label length.
- Because symbols are larger, dense pages can exceed the frame: the frame tab shows `⚠ N` (hover for the device list). Move devices, use **Fit**, choose larger paper, or move devices to a new page.
- Runtime status text (e.g. "STOPPED") is no longer drawn on IEC symbols; live status remains visible in the Wiring view.

## SCHEMATIC SYMBOL TEXT RULES (Request 50 — mandatory)
1. Text on an IEC symbol **must not overlap other text or the part drawing**, and all text + drawing must be **inside the symbol box**.
2. **Symbol size follows its text**, not the other way around: the box width and height are computed from the header (device tag 3.5 mm + function text 2.5 mm), the left/right pin label columns (2.5 mm), the top/bottom pin label bands (rotated), and a free center area of at least 20 × 12 mm for the pictogram. Pins stay on the 4 mm grid.
3. The pictogram (the symbol drawing in the center) is **measured, then scaled and centered into the free area** between the labels — never underneath text.
4. **Text must not be reduced below the ISO 3098 size** to resolve collisions — the symbol box is enlarged instead. If the page no longer fits, the frame tab flags `⚠ N`.
5. Runtime status text (e.g. "STOPPED", "OPEN") is not drawn on IEC symbols; live status is in the Wiring view.
6. Tested automatically by QA R29.3 (all instances of the sample project + all types in the part library) and R29.2 (text size).

## IEC CONDUCTOR ROUTING RULES (Request 52 — mandatory)
Applies to schematic-mode Auto-Arrange (`src/03c`) and anything that draws conductors (canvas = PDF = print).
1. **Symbols on a 4 mm grid.** Symbol positions are always multiples of the grid (`SIMIDE_IEC_SYMBOL.grid` = 32 units); pin offsets are uniform (side ≡ 24, top/bottom ≡ 16 mod 32), so all connection points are on the grid and pins of different devices are collinear or spaced ≥ 4 mm apart.
2. **Wires straight to the pin.** Pin legs exit perpendicular to the pin and stay in the pin's column/row (wire spacing = pin spacing). Short bends (jogs) are removed when the straight path is free (`simideStraightenRouteJogs`).
3. **Beyond the pin legs:** the spacing of two parallel conductors from different nets ≥ the **Wire-to-Wire Spacing** setting; the distance from a conductor to other devices ≥ **Wire-to-Part Clearance**. Two different nets are **never** drawn overlapping (`simideRouteSpacingViolations` = 0, `simideRepairSpacingViolations`).
4. **Facing pin rows = channel** (bottom pins of the upper device ↔ top pins of the lower device, or right ↔ left): one track per conductor, track order follows the column constraints (left-edge + vertical constraint), channel depth = 2 × clearance + (tracks − 1) × spacing (`simideChannelRoutePass`). Wires entering a single pin row from outside are stacked in sequence, the shortest connection nearest the device (`simideFanInTrackPass`).
5. **Space follows need.** When a channel / gap between devices does not fit (computed per lane: `simideGapCongestionNeeds`), Auto-Arrange inserts space (multiples of the grid) and then re-routes; if the page becomes larger, the frame is Fit.
6. **Conductor Style** (canvas ⋮ menu, stored in `diagram.json` `conductorStyle`): the **IEC 60617 / 61082** preset = crossings without a junction are drawn plain (no hop), junctions are only T-branches with a dot (●), no 4-way junctions (split into two T's one step apart), a single conductor color (black on paper). **Custom** = hops, 4-way junctions, junction dots, and conductor colors can be set by the user.
7. **Canvas = print.** When the page has a paper color (Paper look or a light background), symbols, conductors, and flags use the print palette (`simideCanvasPlotStyle`, `simideConductorStroke`).
8. **Locked routes (P53):** a conductor with 🔒 Lock route is kept as-is by Auto-Arrange (along with the positions of both of its end parts) and becomes a fixed obstacle for other routes; manual routes and locks are stored in `diagram.json`.
9. **Interruption point labels (P54):** 2.5 mm text (same as the pin name), destination identity + location reference mandatory (IEC 61082-1); the label stays at the pin end and acts as an obstacle — conductors of other pins must not pass beneath it, and the label must not overlap a device (Auto-Arrange makes room). Auto-Arrange only arranges the active page. A pin that has both a label and a conductor on the same page: the conductor exits in line through the label (pin → label → conductor) and only bends after the end of the label (P55).
10. Tested automatically: QA R30.4 (labels) as well as R30.1 (no penetration of parts, inside the frame), R30.2 (spacing, 4-way, grid, palette, dialog + `diagram.json`) and R30.3 (locked routes).

## SUB-ASSEMBLY PAGES (Request 56 — mandatory)
Sub-assembly pages are treated the same as any other page: paper / Paper look / page background, frame + title block, project page number (directly after its parent node page, shown as P.n in the Schematic Tree, the Pages bar and the title block), title = the sub-assembly name while it is still the default title, and included in the project / group / node PDF. QA R30.5.

## SUB-ASSEMBLY IEC RULES (Request 63 — mandatory)
1. Device tags inside a sub-assembly = parent tag + local tag (`-K1-Q1`, IEC 81346-1), automatically; absolute `=`/`+` tags.
2. Tag code letters are forced to the IEC 81346-2 class of the device type; wrong tags are rejected (popover) and reported as `ERC-TAG-002`.
3. Interface: parent pin = terminal strip inside; any mismatch is reported as `ERC-SUB-001`. The strip number comes from `attrs.strip` (`X2-…` → `-X2`).
4. Parent symbol: strip-dot structure box + reference `→ /N`; interface terminal strip: `↑ <parent tag> /M` (IEC 61082-1).
5. Contactor: coil + main contacts + auxiliary contacts, terminals `13/14/21/22` (IEC 60947-4-1). QA R30.8.

11. **Interruption point label (P64):** free form per IEC 61082-1 — Conductor Style: flag frame (default), arrow + text, or text only; lead-out conductor 0–8 × 4 mm before the label. Required content stays: destination tag:terminal + /page.column. QA R30.9.

12. **Interruption point label can be dragged (P65):** drag the label like a device; the conductor from the pin is routed orthogonally to the label; releasing near the pin = back to the default place. QA R30.10.

13. **Label rotation (P67):** interruption point label horizontal or vertical (90°, read from the right — IEC 61082-1/ISO 3098); Rotate button in the cable popover when opened from the label. QA R30.10.

## IEC ANNOTATIONS (Request 68 — mandatory)
1. Conductor annotations (cross-section / type / IEC 60757 colour code) are stacked beside the longest segment; project default notes above the title block.
2. Inline terminal `-X10:47` = terminal circle + strip tag + number; duplicate number → ERC-TRM-001.
3. Contact mirror below the relay/contactor (beside it when there are bottom pins), each contact + destination tag/page.column; an Auto-Arrange obstacle.
4. Table of contents page (`kind:"toc"`, ☰ Contents button) = first page, table generated from the page list.
5. The symbol header accounts for the page's annotative text scale. QA R31.1.

## TITLE BLOCK (Request 73 — mandatory)
ISO 7200 / IEC 61082-1 + EPLAN: OWNER, PROJECT, DOC. NO., TITLE, DOCUMENT TYPE (automatic), SYSTEM (=), LOCATION (+), CREATED, APPROVED, DATE, REV, LANG, FORMAT, PAGE x/N. PROJECT ≠ SYSTEM; project-level pages have no `=`.
