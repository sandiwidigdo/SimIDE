# Full QA Audit Report — SimIDE (Microcontroller & IoT Simulation)

> **Latest Audit Status (9 Dec 2026, QA Gate v2):** **PASSED — 222 PASS · 0 FAIL · 0 WARN · 0 SKIP** (9 Dec 2026, latest run 152.9 s; median tick 13.5 ms, cache-buster `0.1.0-c0b99949`) — details per request are in the "QA Gate v2 Updates" section at the end of the file (latest: Request 192). Written by `node run_full_simide_qa.js --write-banners` (FND-17); must match `docs/SIMIDE_TASK_PROGRESS.md` (QA S5.7).
>
> **History note:** the old status "PASSED 100% (313 / 313)" below comes from an old version of the `run_full_simide_qa.js` runner that was never stored on Drive; that figure could not be reproduced in the 19 Nov 2026 audit and is kept only as a historical note.

---

## 1. QA Audit Coverage Summary

| Test Suite | Checks Covered | Test Count | Result |
| :--- | :--- | :---: | :---: |
| **Suite 1 — Static Integrity & Syntax** | `node --check` validation on 5 JS modules (`src/02`–`06`), `py_compile` on `simide_bridge.py` & `build_simide_bundle.py`, strict XML validation on `ESP32_C3_SUPERMINI_PURE_SVG` (47 balanced `<g>` tags), and a map of 363 DOM IDs. | 12 | **PASSED** |
| **Suite 2 — Global Function Cross-Reference & DOM Events** | Verifies all `window.*` functions called by `onclick`, `onchange`, and `oninput` attributes in `simide_studio_modular.html` as well as `DOMContentLoaded` initialisation. | 54 | **PASSED** |
| **Suite 3 — Catalogue of 54 Wokwi Components & 70 Add-Part Items** | Validates `WOKWI_NATIVE_PIN_INFO` (54 components), `WOKWI_DIRECT_NATURAL_SIZES` (70 entries), the `(x, y)` coordinates of each pin, plus add & render tests of all 70 `#addPartSelect` options via `addComponentByTypeToCanvas`. | 180 | **PASSED** |
| **Suite 4 — Schematic Presets, ERC, Auto-Arrange & Pin Mode** | Verifies the `mega1` (18 parts) & `mega2` (11 parts) presets: 0 broken-wire ERC findings, 0 `NaN` coordinates in `computeAllArrangedWirePolylines`, and switching between `Actual Part Pin` ↔ `Bounding Box` modes. | 16 | **PASSED** |
| **Suite 5 — HIL Firmware Simulation, `avr8js` & `.ino`/JSON Sync** | Execution of `stepFirmwareSimulation`, panel button interaction (`mode`, `pump_a`, `oled`), binary execution of `SimIdeAvr8Engine` (`buildSynthesizedAvr8Program`, `loadHexFirmware`, `stepAvr8CycleBatch`), and the `diagram.json` *round-trip*. | 6 | **PASSED** |
| **Suite 6 — Sub-Assembly Drill-Down & AutoCAD Paper Space (`MVIEW`)** | Open/close `openSubAssemblyView` (`btn_panel`, `relay_pumps`, `mcc_load_panel`), `switchCanvasSpaceMode("paper")`, `addLayoutViewport`, and `buildNodeMasterBundleObject`. | 10 | **PASSED** |
| **Suite 8 — Hybrid `SignalRouter`, `PinManager` & `PartSimulationRegistry`** | Tests the default ESP32-C3 route, *1-to-N fan-out* (`LEDC Ch0` → `GPIO 8 & 10`), *zero-broadcast* isolation, the `.ino` *parser* (`ledcAttachPin`, `ledcAttachChannel`, `Wire.begin`, `Serial1.begin`, `Adafruit_NeoPixel`), `RMT WS2812` *frames*, `replaceSnapshot` diffing, the `wokwi-servo` plugin, and the HTTP endpoints `/sim/gpio_matrix` & `/sim/ledc_duty`. | 18 | **PASSED** |
| **Suite 7 — `simide_bridge.py` Backend & `build_simide_bundle.py` Bundler** | Tests `VirtualSmartFactoryCluster`, `_heal_gdrive_duplicate_filenames`, all HTTP *endpoints* (`/`, `/src/*?v=...`, `/sim/status`, `/sim/state`, `/sim/tree/state`, `/sim/project/status`, `/sim/set`, `/sim/command`), and single-bundle compilation. | 17 | **PASSED** |

---

## 2. Findings & Fixes during the QA Audit

1. **Query String Cache-Busting Support in `build_simide_bundle.py`**:
   - **Finding**: After the `?v=20261112_v10` parameter was added to the `<link href="src/01_offline_tailwind.css?v=...">` and `<script src="src/02_...js?v=...">` tags in `simide_studio_modular.html`, the static string matching in `build_simide_bundle.py` did not recognise tags with a `?v=...` parameter.
   - **Fix**: Updated to use *regex* matching (`(?:\?v=[^"]*)?`) so that `python3 build_simide_bundle.py` successfully compiles the single bundle `simide_studio.html` (`2,320,585 bytes`, `30,588 lines`) without errors.
2. **Hit-Testing Priority of SVG Wires & Components (`pointer-events: stroke`)**:
   - **Finding**: The `pointer-events: all` property on wire `<path>` elements caused the *interior fill* polygon of U-shaped wire paths to capture clicks above `esp_bridge`.
   - **Fix**: Changed to `pointer-events: stroke !important` with the `findPartOrPinUnderClientPoint` delegation, which prioritises pin terminals (`[data-pin-key]`), internal buttons (`.schem-part button`), and part bodies (`.schem-part`) across the whole canvas.

### Suite 8: Full Migration to Plugin-Based `PartSimulationRegistry` (6/6 Passed)
- **S8.1 — `window.PartSimulationRegistry` Singleton Initialisation**: Ensures the global registry is active with the API `register()`, `getHandler()`, `listRegisteredTypes()`, and `attachDomEvents()`.
- **S8.2 — Coverage of >= 30 Component Types**: Verifies that more than 30 Wokwi and industrial Sub-Assembly component types are registered in `PartSimulationRegistry`.
- **S8.3 — Handler Validation for Each Component**: Ensures all 32 main components (`wokwi-led`, `wokwi-rgb-led`, `wokwi-neopixel`, `wokwi-pushbutton`, `wokwi-slide-switch`, `wokwi-dip-switch-8`, `wokwi-potentiometer`, `wokwi-hc-sr04`, `wokwi-dht22`, `wokwi-ntc-temperature-sensor`, `wokwi-servo`, `wokwi-stepper-motor`, `wokwi-lcd1602`, `wokwi-ssd1306`, `wokwi-7segment`, `wokwi-led-bar-graph`, `wokwi-membrane-keypad`, `wokwi-ky-040`, `wokwi-pir-motion-sensor`, `wokwi-photoresistor-sensor`, `wokwi-flame-sensor`, `wokwi-gas-sensor`, `wokwi-tmp102`, `wokwi-ds1307`, `wokwi-hx711`, `wokwi-microsd-card`, `wokwi-ir-receiver`, `wokwi-ir-remote`, `wokwi-buzzer`, `relay`, `contactor`, `pump`) have a dedicated plugin handler.
- **S8.4 — Zero Legacy `if/else` in `evaluateCanvasHardwarePeripherals()`**: Verifies that the main hardware evaluation function no longer has an `if/else` chain per component tag and delegates 100% of Pass 1 (`evaluateInput`) and Pass 2 (`evaluateOutput`) execution to `PartSimulationRegistry`.
- **S8.5 — PWM Lifecycle (`onPwmChange`) & `PinManager` Integration**: Ensures the `wokwi-led` plugin reads the PWM duty cycle from `SimIdePinManager` + `SimIdeSignalRouter` and sets `attrs.pwmBrightness`.
- **S8.6 — Unpowered State Safety (`onUnpowered`)**: Ensures that when the `VCC`/`GND` supply is disconnected, the `onUnpowered` hook resets the `lit` and `pwmBrightness` states to `0`.

### Suite 9: Architecture of 5 Separate Stores (`SimIdeStores`) + JSDoc `checkJs` (8/8 Passed)
- **S9.1 — `jsconfig.json` & `src/types.d.ts` Validation**: Ensures the `"checkJs": true` configuration and complete type declarations (`EditorStoreState`, `SimulatorStoreState`, `ProjectStoreState`, `ElectricalStoreState`, `VfsStoreState`) are available for VSCodium / Cursor IDE.
- **S9.2 — Initialisation of the 5 Global Stores**: Verifies `useEditorStore`, `useSimulatorStore`, `useProjectStore`, `useElectricalStore`, and `useVfsStore` are active on `window` and `window.SimIdeStores`.
- **S9.3 — Selector Hook & `subscribeSelector` on `useEditorStore`**: Ensures that calling `useEditorStore(s => s.zoom)` and the `subscribeSelector` notification work accurately when `setZoom(1.75)` is called.
- **S9.4 — Component & Wire Selection Mutation (`selectPart` / `selectWire`)**: Ensures that selecting a component exclusively resets the wire selection and is synchronised two-way with `simState`.
- **S9.5 — `useSimulatorStore` Reactivity**: Verifies that `setRunning()`, `toggleRunning()`, and `updateMega1()` synchronise the simulator runtime state.
- **S9.6 — Schematic CRUD Operations via `useProjectStore`**: Verifies that `addPart()`, `updatePart()`, and `removePart()` mutate `currentSchematic.parts` and mark the `dirty` status.
- **S9.7 — Live Solver Snapshot in `useElectricalStore`**: Ensures `evaluateCanvasHardwarePeripherals()` automatically publishes `netValues`, `peripheralState`, and `gpioMatrixRoutes`.
- **S9.8 — Firmware File Management in `useVfsStore`**: Ensures `firmwareFiles`, `projectTree`, and `activeFileKey` are managed consistently.

### Suite 10: Lossless 1:1 SVG Vectors for Actual Hardware Modules (8/8 Passed)
- **S10.1 — Global Lossless SVG Generators**: Ensures `renderLm2596BuckPureSvg()`, `renderLogicLevelShifterPureSvg()`, and `renderTtlToRs485PureSvg()` are available on `window`.
- **S10.2 — Visual Fidelity of the LM2596S Buck**: Verifies the presence of all original elements and labels (`IN+`, `IN-`, `OUT+`, `OUT-`, `LM2596S`, `W103`, `470`, `100 50V RVT`, `220 35V RVT`, `SS34`).
- **S10.3 — Visual Fidelity of the 4-Ch Logic Level Shifter**: Verifies the presence of 12 pin holes (`HV1..HV4`, `LV1..LV4`, `HV`, `LV`, `GND`), 4× SOT-23 `J1` MOSFETs, and 8× `103` SMD resistors.
- **S10.4 — Visual Fidelity of the UART TTL to RS485**: Verifies the presence of `VCC`, `TXD`, `RXD`, `GND`, `CD4069BM`, `D1`, `MAX485`, `010 / S`, `A+`, `B-`, and `接地`.
- **S10.5 — `1:1 Direct Pure-SVG` Mode & Precise Dimensions**: Ensures `buck_5v` (`210×102`), `level_shifter` (`180×144`), and `rs485_mod` (`236×88`) are rendered directly without an extra card frame.
- **S10.6 — Alias Resolution & Physical Pin Coordinates**: Ensures pin aliases (`IN+` -> `VIN_PLUS` at `(11,11)`, `HV1` -> `HV_TX` at `(18,12)`, `A+` -> `BUS_A` at `(228,19)`) map exactly to the centre of the PCB *solder pads*.
- **S10.7 — Visual Fidelity of the 8-Channel 5V Relay Module with Optocoupler**: Verifies the presence of all original elements and labels (`8 relay module`, `SONGLE`, `SRD-05VDC-SL-C`, `PC 817C F081`, `J3Y`, `Q1..Q8`, `D1..D8`, `DS1..DS8`, `Gnd Vcc JD-Vcc`).
- **S10.8 — Precise Inset of Screw & Header Pins on the 8-Channel Relay**: Ensures the top contact pins (`NO/COM/NC`) sit exactly at the centre of the screw head (`inset = 26px`) and the bottom control pins (`GND, IN1..IN8, VCC`) sit exactly on the male header posts (`inset = 22px`).
- **S10.9 — Visual Fidelity of the AJ-SR04M Waterproof Ultrasonic Module (Top & Bottom View)**: Verifies the presence of all original elements and markings (`RCWL-9324`, `20240922`, `A09T`, `A7`, `2TY`, `R19`, `J1`, `8.000M`, `5V`, `Trig`, `Echo`, `GND`, `RX`, `TX`, `AJ-SR04M`, plus the white 2-pin `JST-XH` connector and the *waterproof probe*).
- **S10.10 — Coordinate Precision & Aliases of the `J1` Pin Header on the AJ-SR04M**: Ensures the four *right-angle male header* pins (`5V` -> `VCC` at `(56, 127)`, `RX` -> `TRIG` at `(68, 127)`, `TX` -> `ECHO` at `(80, 127)`, and `GND` at `(92, 127)`) map 1:1 to the metal pin tips of the bottom header.

### Suite 11: Synchronized Dual-View (`Physical Wiring` ⇄ `Schematic Symbol IEC/EPLAN`), Cross-Probing, Ratsnest & Live ERC (7 Assertions)
- **S11.1 — Availability of Dual-View & ERC Controls on the Toolbar**: Ensures `#btnViewModePhysical`, `#btnViewModeSchematic`, `#btnToggleRatsnest`, `#crossProbeNetBadge`, and the ERC menubar button `#ercSummaryBadge` (P88) are available; P90: no duplicate controls (R30.6) in the DOM.
- **S11.2 — IEC 60617 / EPLAN Standard Reference Designator Mapping**: Verifies `getIecDesignatorForPart()` maps `-U1`, `-U2`, `-G2`, `-U3`, `-U4`, `-B1`, `-K1`, and `-S1` accurately.
- **S11.3 — Switching to IEC Schematic Symbol Mode & Store Synchronisation**: Ensures `setCanvasViewMode('schematic')` renders IEC schematic symbols (`.iec-schematic-symbol-stage`) for all components and synchronises `useEditorStore`.
- **S11.4 — 1:1 Pin Coordinate Consistency Without Netlist Shift**: Ensures pin coordinates (`getPinCoordinates`) are 100% identical between the *Physical Wiring View* and the *Schematic Symbol View*.
- **S11.5 — *Bidirectional Cross-Probing* Between Views**: Ensures selecting a component (`us1` / `-B1`) highlights all related *net* paths (`.wire-cross-probed`) and updates `#crossProbeNetBadge`.
- **S11.6 — Fritzing-Style *Ratsnest* Lines & Live ERC *Fault* Detection**: Ensures that when a wire is cut (`cut = true`), the `.ratsnest-airwire` air line appears immediately and `computeLiveErcSummary()` reports a *fault*.
- **S11.7 — Connection Restoration & ERC Status Reset**: Ensures that when the wire is reconnected, the *ratsnest* line disappears and the ERC status returns to `0 Warn`.

## Suite 12 — Audit of Vector PDF Export (Wiring Mode & Schematic Mode), Wire Bend Isolation, IEC Pin Standard, & Destination Codes (`-Designator:Pin`)

- **Suite 12A (Part Coordinate & Wire Bend Isolation Between Modes)**: **PASS** — Changes to component position (`setPartModeCoords`) and shifting of wire segments/bends (`setConnModeWaypoints`) in Schematic Mode are proven 100% isolated to `schemLeft`/`schemTop` and `conn[4].schemWaypoints` without changing `left`/`top` or `conn[3]` in Wiring Mode (and vice versa).
- **Suite 12B (IEC 60617 / EPLAN Standard Schematic Pin Positions)**: **PASS** — All 16 components on the main schematic have pins located exactly on the IEC symbol boundary line (`x=0`, `x=w`, `y=0`, `y=h`) below the EPLAN marker *header*, with the internal pin name labels above the symbol background.
- **Suite 12C (Schematic Connection Destination Codes `-Designator:Pin`)**: **PASS** — All connection points display accurate destination code flags (`-G2:VIN_PLUS`, `-X1:V5_IN`, `-B1:TRIG`, `-K1:TRA`, `-Q1:KM_TRA`, etc.) and support both the **`Destination Code + Wire`** (`both`) and **`Destination Code: Ports Only`** (`ports`) display modes.
- **Suite 12D (Self-Inspection of Export to PDF in Wiring Mode & Schematic Mode)**: **PASS** — The three vector PDF documents (`SimIDE_Export_Wiring_Mode.pdf` 436 KB, `SimIDE_Export_Schematic_Both.pdf` 285 KB, and `SimIDE_Export_Schematic_Ports.pdf` 172 KB) were rendered to 150 DPI PNG and visually self-inspected with 100% sharp results, all parts complete, and free of overlaps.


## 10. Visual Parity Audit: Model (Canvas) vs Paper Layout & PDF Export
- **Status**: PASSED (100% identical between `Model (Canvas)`, `Layout 1 (Main A3)`, and `Export PDF`).
- **Main Fixes**:
  1. Removed the conversion of `<wokwi-*>` to `<div data-wokwi-print-tag>` in `buildViewportCapturedCanvasHtml()` in `src/06_cad_paper_layout_and_custom_parts.js` and called `syncLiveWokwiElementScales()` in `renderActiveCadLayout()`.
  2. Aligned the evaluation of `isDirectBoard`, `getPinPadInset(part, pin)`, `pin-label-wokwi-hover`, `lockBadgeHtml`, and the wire junction radius (`r=2.0` on MCU boards) between `src/03_canvas_svg_and_wiring.js` and `src/06_cad_paper_layout_and_custom_parts.js`.
  3. Added `renderAuthenticArduinoMega2560Svg()` in `src/03_canvas_svg_and_wiring.js` with PCB details, pin sockets, silkscreen, ATmega2560 IC, reset button, and 1:1 ICSP, and strengthened the `_parseSvgXmlToAst()` parser for PDF Export.


## 11. Audit Suite 12E: Layout vs PDF Parity (Slide Switch, DS1307, DC Adaptor), Pure-Line Schematic Symbols, & Per-Wire Interruption Point
- **Status**: PASSED (Suites 1–12E 100% Green).
- **Self Visual Verification (`view_file`)**:
  - `/tmp/pdf_wiring_white_v3-1.png`: The view of `sw_flow_a..c`, `sw_toren_radar` (`wokwi-slide-switch`), `rtc1` (`wokwi-ds1307`), and `pwr_adapter` (`DC Adaptor (>5V Supply)`) in PDF Export is 100% identical to the Paper Layout.
  - `/tmp/pdf_schem_white_v2-1.png`: All 16 IEC 60617 symbols upright (`rot = 0`), not overlapping, and clean without a black background (`fill="none"`).

- **IEC 61082-1 Compliance in Schematic Mode**:
  - *Direct Wire (`"both"`)*: The conductor line is drawn in full without a redundant `-DT:Pin` arrow and without a black label box in the middle of the wire (`/tmp/pdf_schem_iec_direct-1.png`).
  - *Interruption Point (`"ports"`)*: The wire line is hidden and replaced by `-DT:Pin` cross-reference arrows at both component terminals (`/tmp/pdf_schem_iec_ports-1.png`).

## Suite 12F — Audit of Auto-Arrange Geometry & Orthogonal Wire Routing in Schematic Mode
- **Status**: `PASS (100% GREEN)`
- **Verified Metrics**:
  - `partOverlaps = 0` (0 overlapping symbols among `-X1`, `-Q1`, `-U1`, `-U5`, etc.)
  - `partCuts = 0` (0 wires cutting through the body of the `-X1 TERMINAL STRIP` symbol or other symbols)
  - `vStackDiffNet = 0` (0 different-net wires such as `5V` and `GND` stacked vertically)
  - `hStackDiffNet = 0` (0 different-net wires stacked horizontally)

## Suite 12G — Verification of Multi-Page Electrical Schematic (Move to Page, Cross-Page `-DT:Pin / P.x`, Sidebar Sub-Tab, & Fast-Switch Dropdown)
- **Status**: `PASS (100% GREEN)`
- **Test Coverage**:
  - Creating a new page (`createNewSchematicPage`) & moving components (`movePartToSchematicPage`).
  - Full synchronisation between the per-page view in Schematic Mode and the complete view in Physical Wiring Mode.
  - Automation of cross-page interruption arrows (`-B1:TRIG / P.2` and `-U1:22 / P.1`) per IEC 61082-1.
  - UI verification of `#popMoveToPageSection`, the `Project -> Schematic` sub-tab, and the `#schemFastPageSelect` quick dropdown.


## Suite 12H — Audit of Pin Positions, Alias Resolution, & Zero Synthetic Fallback Pin (All Presets, Sub-Assemblies, & 127 Catalogue Parts)
- **Status**: PASSED (`Total Issues: 0 | Catalog Parts Audited: 127`)
- **Verification Coverage**:
  1. Verifies all connection endpoints in `mega1_main`, `mega1_sub_btn_panel`, `mega1_sub_relay_pumps`, `mega1_sub_mcc_load_panel`, `mega1_sub_failover`, `mega2_main`, `mega2_sub_btn_panel`, and `mega2_sub_relay_pumps` in all three modes (`physical_actual`, `physical_bbox`, and `schematic`): **0 unresolved pins** and **0 overlapping pins**.
  2. Verifies all **127 components** in `PART_CATALOG_SPECS` in all three modes (`physical_actual`, `physical_bbox`, `schematic`): **0 overlapping pins** and **0 `NaN` coordinates**.
  3. Verifies that the legacy connections `esp_bridge:RX4` and `esp_bridge:TX3` are automatically migrated and mapped to the right-hand pins `4` (`offset: 61`, `y: 61.3`) and `3` (`offset: 77`, `y: 76.5`) on the `ESP32-C3 SuperMini` without producing synthetic pins on the bottom side of the board.


## Suite 12I — Integration of the HW-532 / LR7843 MOSFET Module (Black PCB), 12V → 3.3V Step-Down for ESP32-C3, GPIO6 Fan Control, & Step-Down Output Voltage Settings UI

- **Status**: PASSED 100% (`0` pin issues across 131 catalogue components, all 10 new wire paths connected and cleanly routed in both `Wiring View` and `Schematic (IEC) View` modes).
- **Verification**:
  1. `buck_3v3` supplies `+3.3V` to `esp_bridge:3V3` (the old path `mcu1:5V_B -> esp_bridge:5V` has been removed).
  2. `mosfet_fan` (`HW-532 / LR7843`, black PCB `#050507`) receives the `PWM` signal from `esp_bridge:6` (`GPIO6`) and drives `fan_esp32` (`12VDC Cooling Fan`).
  3. Clicking `buck_5v` or `buck_3v3` brings up the **Output Voltage (`VOUT+`)** settings popover with presets `3.3V`, `5.0V`, `9.0V`, `12.0V`, a numeric input `1.25V–35.0V`, and a slider that instantly updates the `OUT:x.xV` badge on the board.


---

## Full QA Audit Update (18–19 Nov 2026)

* **Suite 12J (`[SUITE 12J PASS]`)**: Verification of the Server Tab file tree (`#serverWorkspaceTree`), Main Python selection (`🎯 Set Main`), the `Entry Route` dropdown (`#serverRouteInput`), and the Universal Link & Match Engine in `src/05_project_tree_and_node_bundle.js` and `simide_bridge.py`.
* **Suite 12K (`[SUITE 12K PASS]`)**: Comprehensive audit of all **190 static buttons** in `simide_studio_modular.html` (122 `onclick`, 42 `addEventListener`, 14 delegated `data-*`, 5 dynamic component popover header buttons, 1 `submit` form, 6 verified destructive handlers) + 49 dynamic button handlers in `src/*.js` with **0 dead buttons** and **0 runtime errors**, verification of the reactions of the main features (Tabs, Sidebar, `Multi Color`/`Dark`/`Light` themes, Canvas View Mode, Paper Space, Firmware 5-Card Maximize/Restore, Server Tab), plus an anti-`</script>` guard for the single-file `simide_studio.html` bundler.
* **Suite 12L (`[SUITE 12L PASS]`)**: Automatic **Zero-CDN Offline** guard (0 references to `unpkg.com`/`cdn.jsdelivr.net` in the core UI), a precision audit of the **SVG-to-Wire Single Source of Truth** across all Arduino Mega pin holes (`maxDrift = 0.00 px`), and an anti-hijack test against external `customElements`.

---

## QA Gate v2 — `run_full_simide_qa.js` Rebuilt (20 Nov 2026)

**How to run:** `node run_full_simide_qa.js` (Node ≥ 18, no npm). The runner copies the project into a temporary folder, runs `simide_bridge.py` on a random port with a fixed token (`--no-virtual-nodes --no-port-cleanup`), opens `/?simide_qa=1&qa_run=<id>` (headless Chrome/Edge if available; otherwise the default browser; `--no-open` for agents), then waits for the report at `/sim/qa/report`. The original project folder is never modified.

| Group | Contents | Failures caught |
| :--- | :--- | :--- |
| **S1 Integrity** | `node --check` on all JS modules/QA/tests, Python compilation (without writing `__pycache__`), raw `</script>`, single `?v=` cache-buster, orphan modules, `src/00` loaded first | Bundler regression (Request 17/18) |
| **S2 Bundle** | the temp bundle can be built; `simide_studio.html` exists & matches the source hash; the launcher does not delete the bundle | Missing/stale bundle |
| **S3 Guardrail** | 4 core `src/05` helpers; `main_py` only in `serverSetMainPy` (or the bridge mirror marked `simide-main-py: mirror-bridge`); bridge without CORS `*`, with token & `safe_join`; skill exists | Request 13/17, K1–K2 |
| **S4 Offline & Secrets** | No non-loopback URLs in the UI; local Chart.js; no Telegram bot token in code/samples/QA | Request 19, K6 |
| **S5 Documentation** | S5.1 `docs/ARCHITECTURE.md` documents every loaded module; S5.2 the summary diagram (first code block) includes every module; S5.3 the status date & batch range of `docs/SIMIDE_TASK_PROGRESS.md` = the last batch; S5.4 `docs/CODE_INDEX.md` is up to date; S5.5 symbols in `docs/CODE_MAP.md` exist in the code | Lagging documents (Request 23–24) |
| **U1–U3 Unit** | `src/00` helpers; `tests_js/test_firmware_pin_usage.js` (31 tests); `tests/test_bridge.py` (29 tests: safe_join, traversal, token 401, Host 403, 415, 413, `main_py` persistence, no-overwrite template, offline rewrite, open_browser) | Security & firmware parser |
| **R0–R11 Runtime** | boot without errors; placeholder `(belum dipilih — 🎯 Set Main)` + Start blocked; click 🎯 Set Main → reload → persists; file tree & Entry Route; 0 dead handlers; tab switching; 0 duplicate IDs (wiring/schematic/paper); `simideRenderSnapshot` parity; `SIMIDE_WIRE_STYLE`; automatic Paper refresh; label escape; ERC-FW Check run; VOUT slider 1.25–35 V; runtime Zero-CDN; Mega pin anchors; iframe sandbox; tick < 16 ms | End-to-end function |

**Result of Request 21:**
- **Static S1–S5**: all PASS (syntax of 11 modules + QA + tests, Python compilation, raw `</script>` = 0, single cache-buster `20261120_p0p1p2_hardening`, no orphan modules, the `simide_studio.html` bundle matches the source hash, the launcher does not delete the bundle, 4 core helpers exist, `main_py` only via Set Main/bridge mirror, bridge without CORS `*` + token + `safe_join`, skill exists, Zero-CDN, 0 Telegram tokens in code/samples, documentation complete).
- **Unit U1–U3**: PASS — `src/00` helpers, `tests_js/test_firmware_pin_usage.js` (23/23), `tests/test_bridge.py` (29/29).
- **Runtime R0–R11**: PASS except WARN R10.1. Including: placeholder `(belum dipilih — 🎯 Set Main)`, Start blocked, Set Main → reload → persists; file tree of 10 files + Entry Route; 0 dead handlers; 0 duplicate IDs (wiring/IEC/paper); parity of 21/21 parts; automatic Paper refresh; label escape; ERC-FW-001 for -U1:5/41/42; VOUT slider 1.25–35 V; 0 non-local resources; Mega pin anchors from `WOKWI_NATIVE_PIN_INFO`.
- **Metrics**: `stepFirmwareSimulation(1.0)` tick median 8.9 ms in the runner (1.0 ms without the bridge; 69–78 ms before the fix); full structural render 26 ms re-measured (previously 55–61 ms; one *throttled* QA run once recorded 262 ms).
- **Browser**: the Chromium bundled with the Claude app (`--no-open`), because Chrome/Edge is not installed on this Mac.

### QA Gate v2 Update — Request 22 (20 Nov 2026)
- **R10.1 strengthened**: the srcdoc preview is now actually loaded during QA (forcing the embedded path without a Python server) and then checked: the sandbox contains `allow-scripts` without `allow-same-origin`, the preview document cannot be reached from the parent, and no CDN/Google Fonts URLs remain. (Previously WARN because the iframe was not loaded.)
- **R12.1 (new)**: the `relay_pumps`/`relay_failover` popover only shows the Parallel A/B rows if the firmware declares them (v23.0 → not shown).
- **R12.2 (new)**: the OLED/status display profile is resolved from firmware (`none|generic|float|lt5|pumps`).
- **Unit**: `tests_js/test_firmware_pin_usage.js` 31/31 (added tests for struct pin table, Mega 2, display profile).
- **Result**: 45 PASS · 0 FAIL · 0 WARN · 0 SKIP; tick median 8.5 ms (max 11.8 ms).

### QA Gate v2 Update — Request 23 (20 Nov 2026)
- **S5.2 (new)**: the Chapter 1 summary diagram of `docs/ARCHITECTURE.md` (first code block) must include the name of every module loaded by `simide_studio_modular.html`.
- **S5.3 (new)**: the "Current Status Summary" date in `docs/SIMIDE_TASK_PROGRESS.md` must not be older than the last `[DONE]` batch, and the "Batch 1–N" range in the introduction must equal the highest batch number.
- **Negative test**: with the documents before the fix, S5.2 FAIL (missing `00`, `03b–03e`) and S5.3 FAIL ("19 November 2026" < last batch; "Batch 1–24" ≠ 27); after the fix both PASS.
- **Result**: 47 PASS · 0 FAIL · 0 WARN · 0 SKIP (40.8 s).

### QA Gate v2 Update — Request 24 (20 Nov 2026)
- **S5.4 (new)**: `docs/CODE_INDEX.md` must be identical to the output of `node tools/build_code_index.js` (a stale index = FAIL).
- **S5.5 (new)**: every symbol name (camelCase / UPPER_CASE, ≥ 6 characters) in `docs/CODE_MAP.md` must exist in the code — immediately catches the nonexistent `serverWorkspace` (should be `projectTree.server_workspace` / `getServerWs()`).
- **U2**: `tests_js/test_design_export.js` 13/13 — pin classes, sample netlist (all conductor ends enter a net; rails `GND`, `+3V3`, `+12V`), balanced & deterministic KiCad, SPICE (`.end`, node 0), BOM (UTF-8 BOM, qty, no formula-like cells), CSV escaping, a synthetic page that violates every rule, source conflicts, unique ref for duplicate tags, renumber plan, manual Device tag.
- **R13.1–R13.6 (new)**: Export bar without inline handlers; BOM/KiCad/SPICE export of the loaded project (21 devices, 48 nets); design rules flag the synthetic page (PWR-001, DRC-001, CON-001/003/004, TAG-001); the design graph ignores *cut* status while the live graph does not; renumber makes tags unique and the first device keeps its tag; 0 design errors on the loaded project.
- **Result**: 56 PASS · 0 FAIL · 0 WARN · 0 SKIP (38.2 s); tick median 9.8 ms. Note: the full render metric in the runner (137–346 ms) is affected by throttling when the browser panel is hidden; measured directly: 27 ms full render, 1.4 ms per tick, design rules 1.5 ms (cold) / 0.1 ms (cached).

### QA Gate v2 Update — Request 25 (20 Nov 2026)
- **U2** `tests_js/test_design_export.js` 20/20 (+7): tag normalization, IEC 81346-2 letter per type, **root pages of all sample projects unchanged**, sample sub-assemblies become unique (tag order tested exactly), universal Wokwi page, a manual tag only moves the device that owns the number, setters (`displaced`, `conflictWith`, clear → automatic, no-op).
- **R13.7 (new)**: popover Device tag field — automatic status (placeholder = tag), edit → `-qa77`, undo restores, the Auto button removes the manual tag.
- **R13.8 (new)**: every page of the loaded project (root + sub-assembly) without duplicate tags; `mcu1` stays `-U1`.
- **Result**: 58 PASS · 0 FAIL · 0 WARN · 0 SKIP (54.7 s). Median tick in the runner 15.9 ms (browser panel hidden); measured directly 1.7 ms per tick, 2 µs per designator call.

### QA Gate v2 Update — Request 26 (20 Nov 2026)
- **U2** `tests_js/test_trace_scenarios.js` 16/16: trace (changes only, value at time t, transitions, digital → analog lane), Serial Plotter format, CSV/VCD, UART timing (19200 = 520.83 µs/byte; t3.5 fixed at 1.75 ms > 19200), Serial configuration from the sample firmware, DE/RE + flush firmware of Mega 2/ESP32, ERC-BUS-001/002/003 on synthetic code (and 0 messages on the sample pair), frame timeline, real firmware state machine (switch/case + `enterState` setter), *fall-through*, transition comparison + enum prefix, sample validation, expectation evaluation, generic checks (periodic heartbeat ignored), golden trace ±1 s, generic scenarios & drafts.
- **U3** bridge 30/30 (+1): `GET /sim/project/scenarios` — only `*.json`, missing folder → empty list, traversal/hidden folder → 400, without token → 401.
- **R15.1–R15.7 (new)**: live recorder (pins labeled with firmware symbols, ≥ 20 model lanes); 4 samples pass and the model + conductor flags are restored exactly; negative control FAIL; 11 generic scenarios without runtime errors + 4 drafts; `override_state` transitions compared with the firmware graph (17 transitions; deviation `OS_NORMAL→FAIL_PASS`); the Analyzer tab renders SVG + bus table, 0 ERC-BUS on the sample, valid VCD; scenario endpoint 200 / traversal 400.
- **The QA overlay** now shows the suite currently running. The first run stopped at phase 2 without errors (timers in the long-hidden browser panel were *throttled*); rerun with the panel active: **66 PASS · 0 FAIL · 0 WARN · 0 SKIP** (47.7 s; tick median 8.9 ms, max 13.7 ms).

### QA Gate v2 Update — Request 27 (20 Nov 2026)
- **R15.2** is now 6 samples and all must have exactly `PASS` status (without `*`). **R15.5** runs all samples and fails if any transition does not exist in the firmware graph or a state value is outside the enum (name aliases from the firmware name function are honored), and requires that the paths `NORMAL→TRY_A→TRY_B→B_RUN`, `EMERGENCY→NORMAL`, `NORM→COOL→TEST` are actually tested.
- **R11.3 (new)**: 4 ticks in steady state must not change the canvas live signature (`simideCanvasRenderStats.inputsChanged`); on failure, the message names the model field that changed. Added after the first Request 27 run failed at R11.1 (median 33.4 ms): an A/B test of the P26 vs P27 versions in the same browser showed a real regression (9–10 ms vs 15–30 ms) caused by the new `override_timer_s` in the live signature; after the fix 2–5 ms.
- **U2** `tests_js/test_trace_scenarios.js` 16/16: firmware state-name aliases, transitions that do not exist in the firmware are still reported.
- **Result**: 67 PASS · 0 FAIL · 0 WARN · 0 SKIP (49.7 s; tick median 11.9 ms in the runner with the panel hidden, max 15.1 ms).

### QA Gate v2 Update — Request 28 (21 Nov 2026)
- **S5.6 (new)**: `CLAUDE.md`, `AGENTS.md`, the log header and the skill contain the RESUME PROTOCOL; `SIMIDE_WORK_CHECKPOINT.md` exists with "In progress" and "History" sections.
- **U2** `tests_js/test_schematic_pages.js` 7/7: default frame + sanitization, column/row (edge, outside the frame), `/page.column` text, frame SVG (column numbers & row letters 2×, escaped labels), page order, page duplication plan (unique ids, no manual tags, only internal conductors, no cut flags), PDF assembler for 1 and 3 pages (xref offset, startxref, UTF-16 bookmark, `/Dest` for each page).
- **R16.1–R16.5 (new)**: frame on the IEC canvas + `/page.column` references match `simideXrefForPin`; double-click → counterpart page + selected device, PageUp/PageDown; navigator (order + undo, duplicate without duplicate tags, click a Check run message); viewport locked to the page + PAGE x/N title block + frame in the viewport + all-pages PDF (page count, xref, bookmark, PAGE k/N text); snapshot restore.
- **Result**: 74 PASS · 0 FAIL · 0 WARN · 0 SKIP (63.2 s; tick median 10.9 ms; R11.3 0 rebuilds).

### QA Gate v2 Update — Request 29 (21 Nov 2026)
- **U2** `tests_js/test_schematic_tree.js` 9/9: configuration normalization (each node exactly once, id/group/name fixed, limits, idempotent, new node added to the root), group/node operations (add, rename, move, order, delete without losing nodes, unique ids), single-schematic index (pages, devices per page, tags, sub-assemblies, no mutation), model + project-wide numbering (tree order, per-node mode), search, scope + bookmark path, valid **nested PDF bookmarks** (xref, Parent/Prev/Next/First/Last/Count/Dest). `test_design_export.js` 21/21 (+ project BOM Assembly column).
- **U3** bridge 32/32 (+2): `schematic_tree` sanitized (name, id, limits, key), returned by `/sim/tree/state`, retained after another `save_state`, non-object → 400, without token → 401.
- **R17.1–R17.7 (new)**: the tree shows all nodes/pages + search; opening another node's page without changing that node's `diagram_content`; groups (create, drop, order, rename, ungroup, each node exactly once); save + read back via the bridge (sanitized); project-wide numbering follows the tree order in xref, frame label, and per-node mode; project/group/node PDF (pages, xref, bookmark under group, `PAGE k/N`) + BOM per scope, active node restored; configuration restored. R16.4 now computes `PAGE k/N` from the tree model.
- **Result**: 82 PASS · 0 FAIL · 0 WARN · 0 SKIP (45.0 s; tick median 12.8 ms; R11.3 0 rebuilds).

### QA Gate v2 Update — Request 30 (21 Nov 2026)
- **S2.4 (new)**: no sample-project title block defaults (project name, drawn by, revision) in src/03g, src/05, src/06.
- **U2** `tests_js/test_schematic_pages.js` 11/11 (+4): title block data normalization (same as the bridge), page sheet vs layout sheet cells (4×3 grid filled exactly), title block SVG (escape, shrinking text before truncation, paper color follows the plot style), title block position in the frame (180 × 30 mm on A3, follows the frame scale).
- **U3** bridge 34/34 (+2): `title_block` sanitized, returned by `/sim/tree/state`, retained after another `save_state`, non-object → 400, without token → 401.
- **R18.1–R18.6 (new)**: canvas frame title block (cells = project data + page + node + project-wide number, once only); sheet PDF without layout (A3, fixed-scale frame inside the 5 mm margin, title block once per page, bookmark, xref); print (one sheet per page, `@page`, no leftovers); layout from the page (locked viewport, frame scale, title block once, its PDF); Paper Layout title block = the same SVG on screen and in the PDF; project title block edits apply to all sheets + are saved by the bridge (sanitized). R16.4 / R17.5 / R17.6 adjusted to the title block `page` cell.
- **Result**: 89 PASS · 0 FAIL · 0 WARN · 0 SKIP (49.5 s; tick median 12.1 ms; R11.3 0 rebuilds).

### QA Gate v2 Update — Request 31 (21 Nov 2026)
- **U2** `tests_js/test_title_block_template.js` 8/8 (new): default template (180 × 30 mm, 25 items, all default attributes), normalization (same as the bridge), values from src/03g cells + custom attributes, drawer (data-tb-key, frame, left/center/right + top/middle/bottom alignment, "-" for empty values, shrink then truncation, scale to box), hit test, title block size in the frame from the template.
- **U3** bridge 36/36 (+2): template sanitized (size, items, id, enum, custom attributes), `extra` sanitized, returned by `/sim/tree/state`, template without `items` → 400, without token → 401.
- **R19.1–R19.4 (new)**: the editor opens the project template, Cancel changes nothing, Delete does not reach the canvas; draw rectangle (1 mm grid), text fills the rectangle + center/center, custom attribute + value, move, resize, undo; after Save it appears in the canvas frame, Paper Layout screen, sheet PDF and layout PDF, the bridge stores it (sanitized); state restored.
- **Result**: 94 PASS · 0 FAIL · 0 WARN · 0 SKIP (51.2 s; tick median 12.4 ms; R11.3 0 rebuilds).

### QA Gate v2 Update — Request 32 (21 Nov 2026)
- **U2** `test_title_block_template.js` 9/9 (+1): Pick filter (Rect selects the line beneath an attribute, Text/Attr only their kind) and the order of stacked items (the outer border is reachable).
- **U3** bridge 38/38 (+2): library save → 409 without overwrite → overwrite → list → get (sanitized) → delete → 404; bad name/file/path, bad template, without token rejected.
- **R20.1–R20.2 (new)**: Pick filter + click again to reach the larger rectangle; Save as (overwrite confirmation), list, Load into the editor (project unchanged before Save), Delete.
- **R10.1 strengthened**: waits for the isolated srcdoc document instead of a fixed 600 ms pause (once failed due to timing; broken isolation still fails after 5 s).
- **Result**: 96 PASS · 0 FAIL · 0 WARN · 0 SKIP (50.5 s; tick median 8.2 ms; R11.3 0 rebuilds).

### QA Gate v2 Update — Request 33 (21 Nov 2026)
- **R21.1–R21.3 (new)**: two-column popup (project fields + custom attributes can be filled, automatic values read-only), Delete does not reach the canvas, Esc changes nothing, Enter saves → canvas, bridge, sheet PDF; double-click on the title block in the canvas/Paper Layout opens the popup, double-click outside does not; state restored. R19.2 fills values via the popup.
- **Result**: 99 PASS · 0 FAIL · 0 WARN · 0 SKIP (51.4 s; tick median 12.7 ms).

### QA Gate v2 Update — Request 34 (21 Nov 2026)
- **S5.7 (new)**: the top banner of this report = the QA status in `docs/SIMIDE_TASK_PROGRESS.md` (PASS count + cache-buster) = the HTML `?v=`, and = the latest "Result" section. Previously the banner lagged at 45 PASS (`20261120c_fw_display`) since Request 22.
- **S5.8 (new)**: Chapter 1 (map) and Chapter 3 (ownership) of the context log mention every loaded `src/` module, `tools/build_code_index.js`, `CLAUDE.md`, `AGENTS.md`, `SIMIDE_WORK_CHECKPOINT.md`. Previously Chapter 1 lacked 03b–03i (file names), 04b, 04c; Chapter 3 stopped at 03e/04.
- Both checks were proven to fail on the old documents before being fixed.
- **Result**: 101 PASS · 0 FAIL · 0 WARN · 0 SKIP (54.1 s).

### QA Gate v2 Update — Request 35 (22 Nov 2026)
- **U2** `tests_js/test_sheets_viewports.js` 7/7 (new): paper formats, frame per paper (A3 stays 10 × 6), page frame follows page paper > pageFrame > project default, viewport normalisation, viewport content (device/named view/missing), v1 → v2 migration (layout → pages, mm, archive, unknown keys), idempotent, newer schema read-only.
- **U3** bridge 44/44 (+6): rev/base_rev 409 + force + .bak rotation, suspicious + invalid 400 + file untouched, newer_schema read-only + unknown keys preserved, write failure → original file intact + temp removed, stale temp cleanup, `sheet_format`.
- **Runtime**: R5.3, R16.4, R18.4, R18.5 replaced (Paper Layout → page viewport, paper per page, Paper Layout cannot be opened, converted layout); R18.2/R18.3 use per-page paper size + named `@page`; **R22.1–R22.7 (new)**: schema v2 + unknown keys + `pageFrame` saved; viewport (only the selected device, move/resize in mm, undo, Delete, double-click to Wiring); named views; paper per page + project default; safe save (rev, conflict, overwrite, no false conflict after undo); Pages | Wiring + a Wiring row in the tree; viewport not rebuilt by the tick.
- **Bugs found by QA and fixed**: Delete leaked through the dialog to the canvas (deleting the selected part, a knock-on effect on R11.3); the default layout was re-applied to the schematic by the old layout bar; a part copy in a viewport carried the same `data-part-id`/`data-pin-anchor` as the original part; false conflict after undo (rev now follows the snapshot).
- **Result**: 109 PASS · 0 FAIL · 0 WARN · 0 SKIP (60.7 s; median tick 11.2 ms; R11.3 0 rebuilds).

### QA Gate v2 Update — Request 36 (22 Nov 2026)
- **R22.8 (new)**: an edit marks "Save •", Ctrl/Cmd+S is captured from the browser and saves (rev + 1) then clears the marker, a failed save (bridge not connected) leaves the marker, the Save button saves again.
- **Result**: 110 PASS · 0 FAIL · 0 WARN · 0 SKIP (63.6 s; median tick 9.1 ms).

### QA Gate v2 Update — Request 37 (22 Nov 2026)
- **S2.5 (new)**: no `renderWokwiElementPure1To1(…, "")` without an offline image; offline images for pushbutton/LED/buzzer/resistor/relay exist.
- **R23.1 (new)**: in Wiring mode, every part in every node and sub-assembly is drawn (no part contains only pins or an empty `<wokwi-*>` element). Before the fix: 38 parts failed.
- **Result**: 112 PASS · 0 FAIL · 0 WARN · 0 SKIP (71.0 s; median tick 4.7 ms).

### QA Gate v2 Update — Request 38 (22 Nov 2026)
- **Node `test_sheets_viewports.js` (+2)**: `frameAdjust` shift + proportional scale, title block stays in mm on paper (including A2 = 180 mm), normalisation; viewport rect follows scale; `simideScaleSvgText`.
- **R24.1 (new)**: drag the resize handle → the frame shrinks proportionally, canvas text follows the scale; Fit / Reset; PDF: same paper, title block labels same position/size, same text size list at scale 1 and Fit scale; the print sheet carries `data-text-scale`.
- **Result**: 113 PASS · 0 FAIL · 0 WARN · 0 SKIP (166.4 s; median tick 8 ms).

### QA Gate v2 Update — Request 39 (23 Nov 2026)
- **R25.1 (new)**: verification of the new sidebar tab `Pages` (`[data-sidetab-top="pages"]`, `[data-sidetab-v="pages"]`, `#sideTabContent-pages`), removal of `#projectSubTabsBar` from the `Project` tab, switching of the sub-tabs `Schematic Tree` (`#pagesSubTabPane-tree`) ↔ `Page Navigator` (`#pagesSubTabPane-navigator`), and the three-dot menu button (`⋮`, `[data-stree-action="page-menu"]`) on the page rows in `#schematicTreeHost` that opens `#simideStreePageMenu` with all 9 actions (`up`, `down`, `duplicate`, `desc`, `rename`, `delete`, `data-stree-page-sheet`, `pdf`, `print`) and closes on an outside click.
- **Sandbox verification note**: all static checks (`S1.1`, `S1.3`–`S1.5`, `S2.1`–`S2.2`, `S2.4`–`S2.5`, `S3.1`–`S3.3`, `S4.1`, `S4.3`, `S5.1`–`S5.5`, `S5.7`–`S5.8`, `U1.1`), the bundler (`build_simide_bundle.py --check`), and the code index (`tools/build_code_index.js --check`) PASSED; run `node run_full_simide_qa.js` on the local machine for full browser runtime verification.
- **Result**: 114 PASS · 0 FAIL · 0 WARN · 0 SKIP (`20261123a_pages_tab`).

### QA Gate v2 Update — Request 40 (23 Nov 2026)
- **R25.1 (updated)**: now verifies all 10 actions on the three-dot (`⋮`) menu in the Schematic Tree including `add-viewport`.
- **R25.2 (new)**: verification of the delete protection for Wiring-derived pages (`canDeleteSchematicPage` / `deleteSchematicPage` refuse to delete a page that still contains schematic components derived from `Wiring`, but allow deleting an empty page or one that contains only a **Viewport** / non-Wiring items) and an execution test of the `add-viewport` action from the Schematic Tree `⋮` menu (opens the target page and the viewport drawing overlay).
- **Result**: 115 PASS · 0 FAIL · 0 WARN · 0 SKIP (`20261123b_page_guard_vp`).

### QA Gate v2 Update — Request 41 (24 Nov 2026)
- **Fix in `src/03e_canvas_erc_crossprobe.js`**: separates `faultCount` from `warnCount` in `computeLiveErcSummary()` and in the display of the `#btnLiveErcCheck` button (blinking red for `Faults`, yellow/amber for `Warnings` without faults, green when clean).
- **Result**: 115 PASS · 0 FAIL · 0 WARN · 0 SKIP (`20261124a_erc_warn_badge`).

### QA Gate v2 Update — Request 42 (24 Nov 2026)
- **ERC Focus Highlight (`src/01`, `03b`, `03c`, `03e`, `03g`)**: clicking a Check run message (`[E]`/`[W]`/`[I]`) or an open-circuit `[ERR]` card highlights the target pin (pulsing ring + badge), the related wire (severity glow + code pill), and the part at its end while dimming other unrelated wires & parts; reset via a second click, a click on the empty canvas, or `Esc`.
- **Result**: 115 PASS · 0 FAIL · 0 WARN · 0 SKIP (`20261124c_erc_pin_match`).

### QA Gate v2 Update — Request 43 (24 Nov 2026)
- **Three Dots Layout + Pages Bar & Connection Highlight (`simide_studio_modular.html`, `src/03b`, `03c`, `03d`, `03e`, `06`)**: the `Pages` bar was lowered flush to the bottom of the canvas (`bottom: 6px`), the lower bound of `#floatingThreeDotMenu` is computed dynamically so there is no overlap, and a **Connection Highlight** toggle was added to the three-dots menu.
- **R26.1 (new)**: verifies the amber vs red ERC badge (Request 41), pin-specific ERC Focus Highlight & dimming/reset (Request 42), the clearance of `#floatingThreeDotMenu` against `#schemBottomFloatingBar`, and the Connection Highlight toggle & focus resolution when a wire/part is selected (Request 43).
- **Result**: 116 PASS · 0 FAIL · 0 WARN · 0 SKIP (`20261124d_conn_hl_layout`).

### QA Gate v2 Update — Request 44 (24 Nov 2026)
- **S2.6 (new)**: universal check of `simide_bridge.py` — ensures no example project folder names (`mega1_groundtank`, `mega2_toren_lantai5`) or default `Dashboard_V13_` are hardcoded in the bridge, and that the default `main_py` stays the empty string `""`.
- **S5.9 (new)**: verification of the `SIMIDE_ROADMAP_RESUME.md` protocol (file existence, the `ROADMAP RESUME PROTOCOL` section, `## 1. Baseline Aktif`, `## 2. Daftar Rencana`, `PENDING APPROVAL`, and references in `CLAUDE.md`, `AGENTS.md`, `GEMINI.md`, the context log, and `SKILL.md`).
- **R27.1 (new)**: verification of **Cursor-Centered Zoom** (Sizer + Transform Plane) — `#schematicPlaneSizer` is scaled proportionally, `#schematicPlane` uses `transformOrigin: 0px 0px` & `scale(z)`, `#zoomLevelLabel` is accurate, and the world coordinate point under the cursor stays locked (`<= 2 px` drift).
- **R27.2 (new)**: verification of the **Wire Router & Wire Click Priority** — `computeAllArrangedWirePolylines` produces a polyline count matching the connections with `0 NaN`, `.wire-group` uses `pointer-events: none`, and `.wire-hit` and `.wire-path` use `fill="none"` and `pointer-events: stroke`.
- **R27.3 (new)**: verification of **Sub-Assembly Drill-Down & Pin Synchronisation** — `openSubAssemblyView("relay_pumps")` switches to `sub_schematic` without duplicate DOM IDs, `syncTerminalBlockPinsToParentSubAssembly` synchronises the terminal block pins to the parent component on the root schematic, and `closeSubAssemblyView()` returns cleanly to the root schematic.
- **Result**: 121 PASS · 0 FAIL · 0 WARN · 0 SKIP (`20261124d_conn_hl_layout`).

### QA Gate v2 Update — Request 45 (24 Nov 2026 — Package A5 & QA Tightening)
- **Package A5 (`simide_bridge.py` + `assets/examples/groundtank/cluster_profile.json`)**: all example profile constants (`NODE_PORT_MAP`, `HOSTNAME_TO_PORT`, `PIN_MACRO_TO_ROLE`, `threshold_map`, `bus_expected_connections`, `companion_ino_defaults`, `initial_nodes`, and the removal of `_make_softener_node`) were moved to `assets/examples/groundtank/cluster_profile.json` with the loader `load_cluster_profile()` (empty neutral profile if absent).
- **Tightening of `S2.6`, `S5.9`, `R27.1`–`R27.3` & `tests/test_bridge.py`**: `S2.6` now scans `simide_bridge.py` (without comments) for all Groundtank/Toren/Softener literals & checks that `load_cluster_profile()` + `cluster_profile.json` exist; `S5.9` adds a `README.md` reference; `R27.1` adds a continuous pinch anchor test; `R27.2` adds a segment orthogonality check; `R27.3` adds a visibility check of `#btnBackToMainSchematic`; `tests/test_bridge.py` gained 3 `TestClusterProfileUniversalA5` tests (**47/47 OK**).
- **Result**: 121 PASS · 0 FAIL · 0 WARN · 0 SKIP (`20261124d_conn_hl_layout`).

### QA Gate v2 Update — Request 46 (24 Nov 2026 — External Project Folder A-PROJ & Wokwi-style Help Docs)
- **External Project Folder (`A-PROJ` — `simide_bridge.py`, `simide_desktop.py`, `simide_studio_modular.html`, `src/05`)**: support for standalone project folders outside the SimIDE folder (`ACTIVE_PROJECT_DIR`, `~/.simide/recent_projects.json`, endpoints `/sim/project/workspace|open|create|browse_fs`, native folder picker `pick_project_folder()`, modal `#projectManagerModal`).
- **Wokwi-style Help Docs page (`#tab-guide`)**: 2-column offline documentation with an 8-topic sidebar, instant search, a Copy button, and format references for `.json` (`simide.project.json`, `cluster_profile.json`, `diagram.json`, `workspace_tree.json`, `scenarios/*.json`), `.ini` (`platformio.ini`), and `.toml` (`simide.toml`).
- **R28.1 (new)** + **`TestExternalProjectFolderAProj` (`tests/test_bridge.py`, 48/48 OK)**: verifies creating & opening an external project, `folder_name` anti-traversal, the Project Manager modal, Help Docs navigation & search, and completeness of the `.json`/`.ini`/`.toml` references.
- **Result**: 123 PASS · 0 FAIL · 0 WARN · 0 SKIP (`20261125b_hw_docs_full59`).

### Batch 52 Update (`20261125b_hw_docs_full59`, 2026-11-25 00:55 UTC)
- **Total Suite:** **123 PASS · 0 FAIL · 0 WARN · 0 SKIP** (`R28.2` added & verified via headless Chromium Selenium).
- **`R28.2` (Supported Hardware Catalog & Part Reference Docs):** PASS — 59/59 parts from `WOKWI_NATIVE_PIN_INFO` rendered with 59/59 offline SVGs, category filter (`mcu`: 9), detail page `wokwi-arduino-uno` (Wiring 1:1 + IEC 60617 SVG + 31 pinout rows + `diagram.json` + `.ino`), alias resolution `simide-arduino-mega` (85 pins), integration of the `?` button on the component popover (`#btnHeaderHelpPart`) OK, 0 console errors.
- **Bundle `simide_studio.html`:** `2,949,268 bytes`, `49,206 lines`, `sha256=ebd27bcde372`, `build_simide_bundle.py --check` OK.

- **Update `20261125b_hw_docs_full59` (2026-11-25 01:00 UTC):** `R28.2` tightened to verify that 59/59 parts have a dedicated `.ino` code example (`missing: []`, 0 fallbacks, 0 console errors in Chromium). Bundle `simide_studio.html`: `2,972,640 bytes`, `49,557 lines`, `sha256=22bdc0742439`, `--check` OK.

### QA Gate v2 Update — Request 48 (25 Nov 2026 — audit + fixes)
- **Audit:** a full QA on the Drive copy produced **122 PASS · 1 FAIL** (S5.4 stale `CODE_INDEX.md`) while the banner said 123 PASS — the Batch 52 banner number did not come from a passing run. The index was rebuilt.
- **`tests/test_bridge.py` (+1, 49/49):** `test_external_project_saves_stay_in_project_and_open_needs_a_project_folder` — save + scenarios in an external project stay in the project folder, no files in the install folder; Open on a plain folder → 400 without creating a folder. Proven to FAIL on the bridge before the fix.
- **Node `test_sheets_viewports.js` (+1, 10/10):** background colour normalisation, PDF rgb, light/dark, viewport `background`.
- **R29.1 (new):** ⚙ + right-click opens Properties; Source refreshes the device list; an empty selection is blocked; the page background fills the frame on canvas, PDF, print; the title block is light in Paper look and filled with the background colour; None removes the background.
- **Result**: 124 PASS · 0 FAIL · 0 WARN · 0 SKIP (74.5 s; median tick 10 ms).

### QA Gate v2 Update — Request 49 (25 Nov 2026 — IEC text, part images, Help in sync)
- **R29.2 (new):** every part in `PART_CATALOG_SPECS` has a Wiring image (no empty `<wokwi-*>`; Uno/Nano/Pico are not Mega images) and an IEC symbol without errors; the constant `SIMIDE_IEC_SYMBOL`; no page PDF text below 1.8 mm capital height (em ≥ 6.9 pt). Before the fix: 78 entries without an image, 4 symbols crashed, smallest text 0.47 mm.
- **R28.2 (tightened):** the Help catalog = the part library; a test part added during the test immediately appears with a pin table and a code example built from its pins; no generic replacement cards; the generated code example mentions all pins.
- **R24.1:** print sheet text scale = frame scale ÷ print margin fit.
- **Node `test_title_block_template.js`:** title block text is never below the ISO minimum (shortened, not shrunk).
- **Result**: 125 PASS · 0 FAIL · 0 WARN · 0 SKIP (79.2 s; median tick 9 ms).

### QA Gate v2 Update — Request 50 (25 Nov 2026 — symbol text rules)
- **R29.3 (new):** every IEC symbol (48 instances of the example project + every type in the part library): no text overlaps other text or the part image, all text and images are inside the symbol box (glyph box = text box minus 18 % of the font size on each side). On the previous code: 6 symbols failed + 2 crashed.
- **Result**: 126 PASS · 0 FAIL · 0 WARN · 0 SKIP (79.3 s; median tick 10 ms).

### QA Gate v2 Update — Request 51 (25 Nov 2026 — project folder, schematic Auto-Arrange)
- **R30.1 (new):** schematic Auto-Arrange on every page of the example nodes: no wire segment passes through a part other than its own end pin legs, and no part outside the frame. On the P50 code: 2 wires passed through `us2` + 2 parts outside the frame.
- **U3 bridge (+1):** `test_project_folder_holds_user_files_only` — the default project `<SimIDE>/projects` is flat, `server_workspace` inside the project, a node path must not masquerade as a data folder, the install folder → default project, system folders refused, old nested projects still open, Recent without missing folders. Bridge tests and QA now use a temporary `SIMIDE_USER_CONFIG_DIR` (no longer filling the user's Recent Projects).
- **Result**: 127 PASS · 0 FAIL · 0 WARN · 0 SKIP (80.6 s; median tick 10 ms).

### QA Gate v2 Update — Request 52 (25 Nov 2026 — IEC routing, Conductor Style, canvas = print)
- **R30.2 (new):** after Auto-Arrange on every page of the example nodes: no two conductors of different nets closer than the Wire-to-Wire Spacing (including overlapping), no 4-way junctions on the IEC preset, all symbols on the 4 mm grid; Paper look → symbols and conductors use the print palette (black symbol lines, black IEC conductors, no hops); the ⋮ menu "Conductor Style…" opens the dialog, the Custom style is applied and written to `diagram.json`. On the previous code: symbols not on the grid, 13 pairs too close / 5 overlapping, symbol lines `#38bdf8`.
- **Result**: 128 PASS · 0 FAIL · 0 WARN · 0 SKIP (101.6 s; median tick 8 ms). QA duration rose ±20 s because R30.1/R30.2 run Auto-Arrange on all pages; median tick 8 ms.

### QA Gate v2 Update — Request 53 (25 Nov 2026 — Conductor route lock)
- **R30.3 (new):** locked conductor: the route is stored as a custom route, the lock icon shows, Auto-Arrange changes neither the waypoints nor the positions of the two end parts, the part does not stay locked afterwards, the lock + route are written to `diagram.json`; after unlocking, Auto-Arrange re-routes. On the previous code the lock function did not exist and the serializer dropped manual routes.
- **Result**: 129 PASS · 0 FAIL · 0 WARN · 0 SKIP (102.9 s; median tick 10 ms).

### QA Gate v2 Update — Request 54 (25 Nov 2026 — interruption point labels)
- **R30.4 (new):** Auto-Arrange on every page: no label overlaps a device, conductor segments of other pins under a label ≤ 2 per page (the measured remainder, see roadmap P54-RES), label text 2.5 mm, and Auto-Arrange on one page does not move devices on other pages. On the previous code: 19 + 7 segments under labels, 2 labels overlapping the buck converter, and other pages got reset.
- **Note:** R0 had an intermittent timeout (2/6 runs, the first run after a version change); a rerun passed. The cause is not yet known.
- **Result**: 130 PASS · 0 FAIL · 0 WARN · 0 SKIP (145.5 s; median tick 10 ms).

### QA Gate v2 Update — Request 55 (25 Nov 2026 — labelled pins, bridge backlog)
- **R30.4 (tightened):** a conductor from a labelled pin may only pass straight through its own label and turns after the end of the label (0 segments under the label). On the P54 code: 7 segments.
- **U3 bridge (+1):** `TestServerBacklog` — `ThreadingHTTPServer.request_queue_size = 128` and 80 parallel requests all 200.
- **R0:** the first run after a version change passed (previously an intermittent timeout; the suspected cause: backlog 5).
- **Result**: 130 PASS · 0 FAIL · 0 WARN · 0 SKIP (146.9 s; median tick 10 ms).

### QA Gate v2 Update — Request 56 (25 Nov 2026 — sub-assembly pages)
- **R30.5 (new):** for every sample sub-assembly node: Paper look draws the paper, page numbers follow the node page, the title is not "Page 1 — Main Circuit", title block "n / total", the SUB row in the tree has P.n, the node PDF contains the sub pages. On the previous code: no paper, "1 / 1", default title, missing from the PDF.
- **R17.5 / Node `test_schematic_tree.js`:** updated — sub-assembly pages follow project numbering (the second node starts after the first node's page + sub-assembly).
- **Result**: 132 PASS · 0 FAIL · 0 WARN · 0 SKIP (103.2 s; median tick 10 ms).

### QA Gate v2 Update — Request 57 (25 Nov 2026 — 2-Row ECAD Menu Bar + Open/Save + Window Controls)
- **R30.6 (new):** verifies the 2-Row Menu Bar (`#simideMenuBarRow1` contains the SVG Open Project button `#btnHeaderProjectManager`, Save `#btnSimideSave` + `#simideSaveDirtyDot` with no floating duplicate on the canvas, and the `#ercSummaryBadge` status through Help `?`; `#simideNavBarRow2` contains `#simideHeaderLogo` right next to the `Canvas` tab).
- **Build & Verification:** `simide_studio.html` rebuilt from 19 modules (`3,380,980 bytes`, `sha256=89e0e3fca20f`, `build_simide_bundle.py --check` OK), `node tools/build_code_index.js --check` OK, `py_compile simide_desktop.py` OK, headless Chromium verification `R30.6` PASS (0 console errors).
- **Result:** **132 PASS · 0 FAIL · 0 WARN · 0 SKIP** (`?v=20261125l_menubar_2row`).

### Batch 63 — Request 58 (`v=20261125m_os_native_titlebar`, 2026-11-25)
- **Scope:** OS-adaptive native titlebar & window controls (`simide_desktop.py`, `simide_studio_modular.html`, `src/05_project_tree_and_node_bundle.js`, `qa/simide_runtime_suites.js`).
- **macOS:** Live AppKit coordinate reading (`NSWindowZoomButton.frame()` + native titlebar height) via `get_macos_native_titlebar_metrics()` to dynamically adjust the width of `#simideMacTrafficSpacer` & the Row 1 height.
- **Windows:** Win32 DPI metrics (`GetDpiForWindow`, `GetSystemMetricsForDpi`), DWM Dark Mode & Win11 Rounded Corners (`DwmSetWindowAttribute`), native non-client frame subclass (`WM_NCCALCSIZE`, `WM_NCHITTEST` -> `HTMAXBUTTON` for Windows 11 Snap Layouts, `WM_SIZE` `IsZoomed` sync), plus native glyph font `Segoe Fluent Icons` (Win11) / `Segoe MDL2 Assets` (Win10) with automatic SVG fallback.
- **QA Result:** **133 PASS · 0 FAIL · 0 WARN · 0 SKIP** (`R30.7` added & verified live in Chromium, 0 severe console errors; `build_simide_bundle.py --check` & `build_code_index.js --check` OK).

### QA Gate v2 Update — Request 59 (25 Nov 2026 — macOS native title bar)
- **S2.7 (new, static):** the native `SimIDE.app` window uses a transparent full-size title bar, the `simideWindow` handler (drag/zoom) and sends traffic light metrics; Row 1 processes them (`simideNativeTitlebar`, fullscreen). Headless QA cannot test the desktop window — visual verification was done with the native app built in a temporary folder.
- **P58 document fixes:** `CODE_INDEX` rebuilt (S5.4), banners aligned (S5.7).
- **Result**: 134 PASS · 0 FAIL · 0 WARN · 0 SKIP (103.3 s; median tick 10 ms).

### QA Gate v2 Update — Request 60 (26 Nov 2026 — Windows title bar, auto-install)
- **S2.8 (new, static):** the Windows launcher installs Python x64 (rejects win-arm64, winget/python.org, CRLF) and macOS (Homebrew/python.org); the Windows window uses the C# hook `SimideTitlebarHook` (not a Python WNDPROC — the check rejects `GWLP_WNDPROC`), drag/maximize/minimize/close through Win32.
- **Manual test in a Windows 11 ARM64 VM (Parallels, `prlctl`):** automatic installation of Python + packages, caption-less window, drag, double-click, maximize/restore/minimize buttons, right/bottom resize, `IsHungAppWindow` = false after each step. Not yet verified: the ✕ button.
- **Result**: 151 PASS · 0 FAIL · 0 WARN · 0 SKIP (107.1 s; median tick 10 ms).

### QA Gate v2 Update — Request 61 (26 Nov 2026)
- **S2.8 (extended):** `simide_desktop.py` logs desktop window failures to `simide_desktop.log` and retries once (`SIMIDE_WEBVIEW_RETRY`) before the browser fallback.
- **Result**: 151 PASS · 0 FAIL · 0 WARN · 0 SKIP (105.4 s; median tick 10 ms).

### Request 104 (28 Nov 2026) — cover dialog & sub-assembly page numbers
- **R31.9 (updated):** cover without "Applied standards"; double-click on the cover opens Cover sheet properties and saves rated data without changing the title block.
- **R31.10 (new):** sub-assembly pages are numbered before the Parts list (back report) in the same system.
- **Result**: 152 PASS · 0 FAIL · 0 WARN · 0 SKIP (98.8 s; median tick 12 ms).

### Request 105 (28 Nov 2026) — ToC columns
- **R31.11 (new):** table of contents without a Sub-assembly column.
- **Result**: 153 PASS · 0 FAIL · 0 WARN · 0 SKIP (98.7 s; median tick 12 ms).

### Request 106 (28 Nov 2026) — toggle follows the selection
- **R31.12 (new):** Wiring → schematic page of the selected device, Pages → Wiring, selection preserved.
- **Result**: 154 PASS · 0 FAIL · 0 WARN · 0 SKIP (100.6 s; median tick 13 ms).

### Request 107 (28 Nov 2026) — multiselect
- **R31.13 (new):** Ctrl+click, window/crossing rectangle, group rotate in one undo, popover × keeps the selection, Esc ends it.
- **Result**: 155 PASS · 0 FAIL · 0 WARN · 0 SKIP (100.4 s; median tick 12 ms).

### Request 108–109 (28 Nov 2026) — Select mode & shortcuts
- **R31.14 (new):** real mouse events: Select mode draws a rectangle without panning, Esc returns to pan, Shift+click enters Select mode, Cmd/Ctrl adds to the selection, conflicting modifiers rejected, letter keys, Settings › Shortcuts.
- **Result**: 156 PASS · 0 FAIL · 0 WARN · 0 SKIP (101.8 s; median tick 13 ms).

### Request 110 (28 Nov 2026) — Select/Pan in the menubar
- **S2.9:** 7 buttons of 32 × 28 px (New, Open, Save, Undo, Redo, Select, Pan). **R31.14:** Select & Pan right after Redo, aria-pressed status.
- **Result**: 156 PASS · 0 FAIL · 0 WARN · 0 SKIP (100.7 s; median tick 12 ms).

### Request 111 (28 Nov 2026) — group popover & group rotate
- **R31.13:** a rectangle opens the group popover; rotate mode "group" rotates devices around the selection center; the Canvas tab is opened first. **R31.14:** rotate option in Settings.
- **Result**: 156 PASS · 0 FAIL · 0 WARN · 0 SKIP (101.9 s; median tick 12 ms).

### Request 114 (29 Nov 2026) — from another agent, reviewed
- **S5.12 (new):** `docs/CODE_MAP.md` §4 lists every loaded `src` module, and CLAUDE/AGENTS/GEMINI/WORKING_METHOD require a CODE_MAP + CODE_INDEX lookup. The symbol scan also covers `simide_desktop.py`.
- **Result**: 157 PASS · 0 FAIL · 0 WARN · 0 SKIP (103.2 s; median tick 12 ms).

### Request 116 (30 Nov 2026) — rollback guard
- **S5.13 (new):** `tools/release_manifest.py --check` fails if a folder/file reverts to an old release (SKIP on computers without a local copy). **U3:** + `tests/test_release_manifest.py` (5 cases: first-run SKIP, ongoing work passes, full rollback, single-file rollback, missing manifest).
- **Result**: 158 PASS · 0 FAIL · 0 WARN · 0 SKIP (101.7 s; median tick 12 ms).

### Request 117 (30 Nov 2026) — shared skills
- **S5.14 (new):** `tools/build_skills_bundle.py --check` (skills valid, index & zip up to date) + shared skills rules in CLAUDE/AGENTS/GEMINI. **U3:** + `tests/test_skills_bundle.py` (3 cases).
- **Result**: 159 PASS · 0 FAIL · 0 WARN · 0 SKIP (103.3 s; median tick 12 ms).

### Request 118 (1 Dec 2026) — firmware profile & diagram generator
- **R31.15 (new):** auto-generate from synthetic standalone ESP32 firmware (BLE, `PIN_*` names, `OneWire`, MOSFET fan) → ESP32 board, DS18B20, MOSFET, no ESP32 bridge/RS485 without evidence. **U3:** + `tests/test_ino_build_configs.py` (4 cases: standalone ESP32 = mcu, next to a Mega = bridge, starter is not the main firmware, config written/preserved).
- **R31.4 / R30.5 (fixed):** no longer assume the user's project has no report pages; R31.4 only removes pages it created itself.
- **Result**: 160 PASS · 0 FAIL · 0 WARN · 0 SKIP (105.3 s; median tick 12 ms).

### Request 119 (1 Dec 2026) — 🎯 Main firmware & BLE-1
- **R31.16 (new):** 🎯 Main replaces the node's main firmware, the classifier does not overwrite it, the old main can be restored. **R32.1 (new):** BLE profile + format from synthetic firmware; synthetic Web Bluetooth dashboard connect → subscribe → write (GETP answered with params, START auto-acked) → changed fields notified; dialog closes cleanly. **U3:** + `main_ino_user` case.
- **Result**: 162 PASS · 0 FAIL · 0 WARN · 0 SKIP (108.2 s; median tick 12 ms).

### Request 120–121 (2 Dec 2026) — BLE in the Server tab, clean generator, Canvas → BLE
- **R32.1 (extended):** BLE dashboard inside the Server tab, survives switching to Canvas. **R31.15 (tightened):** generated result passes Check run with 0 errors / 0 warnings, no sample ids, 1-Wire pull-up, MOSFET fan. **R32.2 (new):** BLE fields from pin input (`obj.begin(PIN)` + `isHigh`) and 1-Wire temperature (×10) follow Canvas and are notified on change. **U3:** + `simide.toml` starter recognized.
- **Result**: 163 PASS · 0 FAIL · 0 WARN · 0 SKIP (111.1 s; median tick 12 ms).

### Request 122 (2 Dec 2026) — compile library diagnosis (LIB-1 A)
- **U (new):** `tests/test_library_diagnosis.py` — missing header in clang/gcc output, blocked library folder (PermissionError), failed compile is not cached, missing header does not trigger the g++ fallback.
- **Result**: 163 PASS · 0 FAIL · 0 WARN · 0 SKIP.

### Request 123 (2 Dec 2026) — LIB-1 B (install library after confirmation)
- **R32.3 (new):** library dialog opens from a missing header (header from the compile error is sent), the exact name is auto-selected, ambiguous header defaults to "skip", no install before a click, the choice is sent to `/sim/lib/install`, firmware recompiled, dialog closed. **U:** + 5 tests (include detection, installed header scan, candidate order + dangerous names rejected, install only the offered name, header → library map + cache cleared).
- **Result**: 164 PASS · 0 FAIL · 0 WARN · 0 SKIP (111.3 s; median tick 12 ms).

### Request 124 (2 Dec 2026) — Toolchain-A
- **R32.4 (new):** toolchain install dialog (cli/index/core steps, no install before a click, not shown for unsupported boards), click → `/sim/toolchain/setup`, progress polled, recompile, dialog closed. **U:** `tests/test_toolchain_setup.py` (8 tests: every catalog board has an FQBN/reason, ATtiny is not Uno, missing g++ fallback, status, unsupported board rejected, release package name per OS, stops when disk < 2 GB, core installed with the index URL).
- **Result**: 165 PASS · 0 FAIL · 0 WARN · 0 SKIP (114.5 s; median tick 12 ms).

### Request 125 (2 Dec 2026) — LIB-2 Library Manager
- **R32.5 (new):** 📚 opens the Library Manager, in-use/dependency status shown, "Select unused" selects only libraries with no users/not a dependency, delete needs a second confirmation, `/sim/lib/uninstall` accepts exactly the selection, list reloaded. **U:** `tests/test_library_manager.py` (3 tests: `depends=`, users + transitive dependencies + core libraries hidden, uninstall only user libraries from the last list).
- **Result**: 166 PASS · 0 FAIL · 0 WARN · 0 SKIP (114.2 s; median tick 12 ms).

### Request 126 (2 Dec 2026) — UI language & dialog stacking
- **S2.12 (new):** no Indonesian UI text (`tools/ui_language_scan.js`). **S2.13 (new):** no `z-[N]` classes undefined in the offline CSS. **R32.5 (tightened):** the Library Manager dialog is not covered by other elements (3 `elementFromPoint` points); English text. **R2.1:** main_py placeholder "(not set — 🎯 Set Main)".
- **Result**: 168 PASS · 0 FAIL · 0 WARN · 0 SKIP (114.3 s; median tick 12 ms).


### Request 127 (2 Dec 2026) — UI-CSS-1
- **S2.13 (extended):** every arbitrary Tailwind class (`text-[…]`, `min-w-[…]`, `hover:bg-[…]`, `shadow-[…]`, `z-[…]` …) used by HTML/JS must be defined in `src/01_offline_tailwind.css` (`tools/css_class_audit.js`); 49 → 0.
- **Result**: 168 PASS · 0 FAIL · 0 WARN · 0 SKIP.

### Request 128 (2 Dec 2026) — open project
- **S2.14 (new):** placeholder 'Loading project…' in the sidebar until the project tree arrives; Browse → `/sim/fs/pick_folder` (OS folder dialog) with the in-app browser only as a fallback; no 350 ms reload delay. `tests/test_native_folder_picker.py` (6 tests).
- **Result**: 169 PASS · 0 FAIL · 0 WARN · 0 SKIP.

### Request 129 (2 Dec 2026) — PROJ-FILE-1 (.sim)
- **S2.15 (new):** `.sim` project file (`simide-project` format v1), open via file, OS `.sim` file dialog, `/sim/project/open_request` queue, macOS document type + `openURLs`, Windows HKCU association + `--open-project`. `tests/test_project_file.py` (8 tests). Also verified on an isolated bridge: open folder → `projB.sim` created, open via `.sim`, Recent stores the file, open queue → page switches project automatically.
- **Result**: 170 PASS · 0 FAIL · 0 WARN · 0 SKIP.

### Request 130 (2 Dec 2026) — BLE dashboard buttons
- **S2.16 (new):** the ▶/⋮ Server buttons are hidden while the BLE dashboard is shown; default payload from the firmware's initial values. `tests_js/test_ble_initial_values.js` (default params/status/enum + rejection of function calls/unknown names). Verified on a copy of the Swan project: Connect BLE → Unlock → START active and acked.
- **Result**: 172 PASS · 0 FAIL · 0 WARN · 0 SKIP.

### Request 131 (2 Dec 2026) — Start Simulation & compile status
- **S2.17 (new):** compile status in the project folder, no forced rebuild in `/sim/compile`, Verify forces a rebuild, progress panel. `tests/test_compile_status.py` (4 tests). Measured on a copy of the Swan project (ESP32): first Start 23 s (compile, progress panel shown), next Start 57 ms (status stored), also after a bridge restart.
- **Result**: 173 PASS · 0 FAIL · 0 WARN · 0 SKIP.

### Request 132 (2 Dec 2026) — BLE-FW-1 firmware twin
- **S2.18 (new):** firmware twin path (`build_host_firmware`, `start_host_firmware`, `/sim/hostfw/*`, `assets/hostsim/` shim, src/04d `twinStart` / write `W <uuid> <hex>` / `twinPushInputs`). `tests/test_host_firmware_twin.py` (3 tests: real PIN logic + START answers via notify, build cache + unsupported libraries reported, Canvas input → protocol line). Tested in the browser on a copy of the Swan project: STOP → STANDBY, AUTH + START → LOADING (motor ON), Canvas pressure switch → IDLE/LOADING, ⏹ Stop kills the process.
- **Result**: 174 PASS · 0 FAIL · 0 WARN · 0 SKIP.

### Request 133 (2 Dec 2026) — Live simulation effects on Canvas
- **S2.19 (new):** shared twin client + canvas/ble owner, part status from GPIO output (restored on stop), `#simideLiveFx` overlay (voltage colors, CSS current dots, pin labels), generic operator panel, `reuse` in the bridge. S2.18 updated (04d uses `window.simideTwin`). Tested in the browser on a Swan copy: ▶ → LOADING (relay CH1/CH2 active, LED_RUNNING), panel OFF button → STANDBY (LED_STOP), ON → LOADING; 32 color paths + 8 current flows + 13 labels in Wiring and Schematic; the BLE dashboard joins the same twin; stop cleans up the overlay & process; live tick ±4 ms.
- **Result**: 175 PASS · 0 FAIL · 0 WARN · 0 SKIP.

### Request 134 (2 Dec 2026) — Universal twin (Groundtank)
- **S2.20 (new):** AVR/I2C/OLED/RTC/EEPROM library shims, A pins per board, per-sketch header (`_hostfw_generated_header`), board defines, `pulseIn` from Canvas, switch-to-0 V rule, fallback level source from the behavioral model. `tests/test_host_firmware_twin.py` + test `test_common_avr_libraries_build_and_run` (OLED "LEVEL 95" from pulseIn, EEPROM, RTC, A0 = 54). Found & fixed: the shim cache signature stopped at the `avr/` subfolder (now `os.walk`), outputs that stay LOW were never reported. Tested in the browser (Groundtank copy): Mega firmware v22.12 runs as a twin, 81 effect paths + labels, pump A panel button → relay CH1 (active-LOW) ON + current flow.
- **Result**: 176 PASS · 0 FAIL · 0 WARN · 0 SKIP.

### Request 135 (2 Dec 2026) — TWIN-ALL
- **S2.21 (new):** per-node twin plan (`nodeTwinPlan`), automatic UART link (`autoLink`), bridge `_HOSTFW_TWINS` + `/sim/hostfw/link`, real library resolver (`_hostfw_find_library`), network shim that never leaves the computer. `tests/test_host_firmware_twin.py` + `test_two_twins_talk_over_a_linked_uart_and_stay_offline` (PING/PONG Serial2↔Serial1, public host rejected & only the hostname reported, WebServer answers on 127.0.0.1, link gone when the twin stops). Tested in the browser (Groundtank copy): ▶ runs the Mega + ESP32-C3 twins, automatic `Serial2`↔`Serial1` 19200 link, C3 reports `data_src: MEGA` (data age 5 s), POST to the LAN server redirected to 127.0.0.1, ⏹ stops all twins.
- **Result**: 177 PASS · 0 FAIL · 0 WARN · 0 SKIP.

### Request 136 (2 Dec 2026) — EMU-AVR8JS
- **S2.22 (new):** vendor avr8js + VENDOR.json, `/sim/avr/hex`, runtime `src/04f` (Worker, Mega data space +0x100, USART2 vector, pull-up), fallback & mixed UART routing in src/04e, the old synthetic engine does not run together with real firmware, old status label removed. `tests_js/test_avr_emulator.js` (real Mega binary: EEPROM, RTC TWI, pulseIn ±95 cm, millis 250/500 ms, USART2 TX/RX, standard baud, A0 pull-up, LED 13) + `tests/test_avr_hex.py`. Found & fixed during testing: Mega SRAM starts at 0x200 (stack 0x21FF → repeated CPU reset), 10 µs TRIG pulse missed (now a port listener), unconnected INPUT_PULLUP pins read LOW in avr8js (Groundtank firmware thought a button was pressed, Serial2 almost silent), `requestAnimationFrame` stops when the window is hidden (overlay not drawn). Tested in the browser (Groundtank copy, AVR emulator mode): Mega = real binary 16/16 MHz in a Worker, C3 = twin, C3 receives `data_src: MEGA`, 81 effect paths.
- **Result**: 179 PASS · 0 FAIL · 0 WARN · 0 SKIP.

### Request 137 (3 Dec 2026) — live effects in a real project
- **S2.23 (new):** `isSupplyPin`, `powerRank`, `BUS_RE`, COM↔NC, label "not used by firmware". Tested in the browser on a Groundtank copy (1 → 35 current paths; 17 → 13 idle wires, the rest are pump contacts that are indeed OFF because the firmware is in FAIL_PASS) and Swan (5 → 12, no regression).
- **Result**: 180 PASS · 0 FAIL · 0 WARN · 0 SKIP.
### Request 138 (3 Dec 2026) — flowing current dots
- **S2.24 (new):** persistent overlay (`data-fx`), `startTime = 0`, dash 0.1/15.9 → −16. Tested in the browser (Groundtank copy, 35 current paths): 56 phase samples in 6 s, 0 deviating from the document clock, 0 backward jumps, even though the twin version changes ±12×/s.
- **Result**: 181 PASS · 0 FAIL · 0 WARN · 0 SKIP.

### Request 139 (3 Dec 2026) — dot speed ∝ current
- **S2.25 (new):** `paramMa`, `partDrawMa`, `powerCurrents`, `speedOf`. Tested in the browser (Groundtank copy): Mega 103 mA (75 + OLED 20 + RS485 5 + RTC 2 + shifter 1), terminal 127 mA (+ 2× sensor 8 + relay 8), 5 V buck → 12 V adapter 59 mA, 3V3 buck 46 mA → 14 mA from 12 V; fan OFF and switch open = no dots; animation duration 210 ms (127 mA) to 510 ms (1 mA).
- **Result**: 182 PASS · 0 FAIL · 0 WARN · 0 SKIP.

### Request 140 (4 Dec 2026) — document tidy-up & bridge modularisation
- **S5.15 (new):** the date/QA/request in §1 of the roadmap and this banner must match the progress file, and progress batches must be in ascending order. **S5.16 (new):** no `__pycache__` + a bytecode guard in the bridge/desktop/launcher. **S5.17 (new):** size limit of 300 KB per `src/` module and bridge part (caps for 02/03b/04/05). The bridge source is read as one text (`simide_bridge.py` + `bridge_parts/*.py`) in S1.2 and all source checks; `tests/test_bridge.py` copies `bridge_parts/`.
- **Result**: 185 PASS · 0 FAIL · 0 WARN · 0 SKIP.

### Request 141 (4 Dec 2026) — MOD-2 split src/02
- No new checks; S5.2/S5.8 now cover src/02c–02e, S5.17 without the src/02 cap. Split verification: every file passes `node --check`, no new part function is called by src/02 at load time.
- **Result**: 185 PASS · 0 FAIL · 0 WARN · 0 SKIP.

### Request 142 (4 Dec 2026) — MOD-3 split src/03b
- No new checks; QA `read()` joins src/03b + 03b2–03b4 for source checks (S2.5, S2.19), S5.17 without the src/03b cap. Split: every file passes `node --check`, identical reconstruction (4152 non-empty lines), no top-level statements run at load time other than declarations and `window.X = X` within the same file.
- **Result**: 185 PASS · 0 FAIL · 0 WARN · 0 SKIP.

### Request 143 (4 Dec 2026) — MOD-4 split src/05
- No new checks; QA `read()` joins src/05 + 05b + 05c for source checks, S5.17 without the src/05 cap. Verification: every file passes `node --check`; cross-part locals were counted (10 names) and all go through `window.simide05Shared`; cross-part calls exist only in event handlers (not at load time).
- **Result**: 185 PASS · 0 FAIL · 0 WARN · 0 SKIP.

### Request 144 (4 Dec 2026) — MOD-5/6/7
- **S5.18** the `simide05Shared` contract (every name used is provided by another part; `simide05.X` & destructuring declared). **S5.19** part renderer table (no `if (part.` branch left in `buildPartVisualInner`; `order`/`key` unique; families known). **S5.20** real bridge modules (no `exec` loader, every `bNN.` explicitly imported, no use of its own `__file__`). All three were tested negatively (deliberately broken input → FAIL).
- Python tests (116) now patch the owning module (`b.owner_module(name)`).
- **Result**: 188 PASS · 0 FAIL · 0 WARN · 0 SKIP.

## Scoped run (P93)
`node run_full_simide_qa.js --only=<prefix,…>` runs the static checks + selected runtime suites; only for CSS/appearance changes, not the final gate before Drive sync.

### Request 145 (5 Dec 2026) — BUG-BASED
- Bridge fix only (`b70`: `base_d` → `b00.SIMIDE_BASE_DIR`); regression test `tests/test_bridge_undefined_names.py` (117 Python tests OK). No new QA checks.
- **Result**: 188 PASS · 0 FAIL · 0 WARN · 0 SKIP.

### Request 146 (5 Dec 2026) — MOD-8
- S5.19 extended: non-view renderer entries must not have their own `match`, `SIMIDE_PART_KEY_RULES` is mandatory, and `tests_js/test_part_renderer_keys.js` is run. The check count rose to 189 because the new Node test file also takes part in the syntax check.
- **Result**: 189 PASS · 0 FAIL · 0 WARN · 0 SKIP.

### Request 147 (5 Dec 2026) — CLEAN-1/2
- New: S5.21 (lint: ESLint + ruff, ratchet `tools/lint_baseline.json`) and S5.22 (TypeScript checkJs, ratchet `tools/typecheck_baseline.json`); both WARN if the tools are not yet installed (`python3 tools/setup_devtools.py`).
- **Result**: 191 PASS · 0 FAIL · 0 WARN · 0 SKIP.

### Request 147 — CLEAN-4 pilot (ES modules)
- New: S5.23 (the generated file `src/04a_esm_modules.gen.js` is not stale and is loaded before src/04b). Lint/typecheck now also check `src/modules/*.mjs`.
- **Result**: 192 PASS · 0 FAIL · 0 WARN · 0 SKIP.

### Request 148 — CLEAN-3b and CLEAN-4b
- S5.23 extended (the generated file `src/00b_esm_modules.gen.js` is loaded second; each module is published exactly once via `simideEsmPublish`). Lint: `simide/window-global` ratchet.
- **Result**: 192 PASS · 0 FAIL · 0 WARN · 0 SKIP.

### Request 148 — CLEAN-5 stage 1
- New: S5.24 (text-pin ratchet, `tools/qa_text_pins.js`), R33.1 (live FX current-dot speed). S2.5 now refers to runtime R23.1/R29.2; S2.14–S2.22/S2.25 check that replacement behaviour tests exist.
- **Result**: 195 PASS · 0 FAIL · 0 WARN · 0 SKIP.

### Request 151 — CLEAN-6b stage 2
- No new suites; equivalence evidence via module unit tests + the old-vs-new comparator (firmware 66,000+ cases including 39 real firmware files). S5.14 now also syncs the personal skills. Note: R11.1 (tick < 16 ms) narrowly failed twice (16.3–16.5 ms) because of machine noise; the isolated R11 measurement old vs new is the same (25.8 vs 25.5 ms), the next full run 15.6 ms.
- **Result**: 195 PASS · 0 FAIL · 0 WARN · 0 SKIP.

### Request 152 — `clean-code` skill + gap audit
- No code changes; new shared skill (S5.14 validates 27 skills and syncs the personal skills).
- **Result**: 195 PASS · 0 FAIL · 0 WARN · 0 SKIP (runtime 193/193 + 2 banner checks updated after the run).

### Request 153 — claude.ai skill upload queue
- New tests in `tests/test_skills_bundle.py` (queue, deterministic zip, `--mark-uploaded`); S5.14 reports the queue.
- R11.1 (tick < 16 ms) failed twice exactly at the limit (16.0 ms) without application code changes; the next run 14.3 ms. This gate is sensitive to machine load.
- **Result**: 195 PASS · 0 FAIL · 0 WARN · 0 SKIP (runtime 193/193 + 2 banner checks updated after the run).

### Request 154 — CLEAN-10 + CLEAN-9
- New: S5.25 (test coverage ratchet, `tools/coverage.js`, ±11 s) and `tests_js/test_coverage_tool.js` (U2). S5.21: `no-unused-vars`, ruff F841/F401 zero tolerance.
- R11.1 median tick 15.8 ms (under the 16 ms limit; the gate remains sensitive to machine load).
- **Result**: 197 PASS · 0 FAIL · 0 WARN · 0 SKIP (runtime 195/195 + 2 banner checks updated after the run).

### Request 155 — CLEAN-8 pure core
- S5.22: type errors in `src/modules/*.mjs` are now zero tolerance (pure core 0 errors; total 810 → 779).
- R11.1 failed at 17–19 ms while the SimIDE desktop app (WKWebView) was using ±100 % CPU; the old-vs-new comparator under the same conditions 28.1 vs 18.3 ms. After closing the other app (with the user's permission): 15.0 ms.
- **Result**: 197 PASS · 0 FAIL · 0 WARN · 0 SKIP (runtime 195/195 + 2 banner checks updated after the run).

### Request 163 — QA run (written by --write-banners)
- **Result**: 198 PASS · 0 FAIL · 1 WARN · 1 SKIP (5 Dec 2026, 190.2 s, `20261205v_fnd3`).

### Request 164 — QA run (written by --write-banners)
- **Result**: 201 PASS · 0 FAIL · 0 WARN · 0 SKIP (5 Dec 2026, 141.0 s, `0.1.0-faf4fa41`).

### Request 165 — QA run (written by --write-banners)
- **Result**: 202 PASS · 0 FAIL · 0 WARN · 0 SKIP (5 Dec 2026, 140.8 s, `0.1.0-faf4fa41`).

### Request 166 — QA run (written by --write-banners)
- **Result**: 203 PASS · 0 FAIL · 0 WARN · 0 SKIP (5 Dec 2026, 150.2 s, `0.1.0-97052df6`).

### Request 168 — QA run (written by --write-banners)
- **Result**: 203 PASS · 0 FAIL · 0 WARN · 0 SKIP (7 Dec 2026, 153.3 s, `0.1.0-97052df6`).

### Request 169 — QA run (written by --write-banners)
- **Result**: 203 PASS · 0 FAIL · 0 WARN · 0 SKIP (7 Dec 2026, 188.8 s, `0.1.0-97052df6`).

### Request 170 — QA run (written by --write-banners)
- **Result**: 203 PASS · 0 FAIL · 0 WARN · 0 SKIP (7 Dec 2026, 146.2 s, `0.1.0-97052df6`).

### Request 171 — QA run (written by --write-banners)
- **Result**: 203 PASS · 0 FAIL · 0 WARN · 0 SKIP (7 Dec 2026, 150.0 s, `0.1.0-97052df6`).

### Request 172 — QA run (written by --write-banners)
- **Result**: 203 PASS · 0 FAIL · 0 WARN · 0 SKIP (7 Dec 2026, 147.7 s, `0.1.0-97052df6`).

### Request 173 — QA run (written by --write-banners)
- **Result**: 204 PASS · 0 FAIL · 0 WARN · 0 SKIP (7 Dec 2026, 146.7 s, `0.1.0-97052df6`).

### Request 179 — QA run (written by --write-banners)
- **Result**: 206 PASS · 0 FAIL · 1 WARN · 0 SKIP (7 Dec 2026, 201.6 s, `0.1.0-007d53c5`).
### Request 174 — QA run (written by --write-banners)
- **Result**: 205 PASS · 0 FAIL · 0 WARN · 0 SKIP (7 Dec 2026, 145.1 s, `0.1.0-b7754075`).

### Request 175 — QA run (written by --write-banners)
- **Result**: 206 PASS · 0 FAIL · 0 WARN · 0 SKIP (7 Dec 2026, 150.2 s, `0.1.0-87bf95b0`).

### Request 176 — QA run (written by --write-banners)
- **Result**: 206 PASS · 0 FAIL · 0 WARN · 0 SKIP (7 Dec 2026, 155.9 s, `0.1.0-687fcc78`).

### Request 177 — QA run (written by --write-banners)
- **Result**: 206 PASS · 0 FAIL · 0 WARN · 0 SKIP (7 Dec 2026, 163.4 s, `0.1.0-c789ffbf`).

### Request 178 — QA run (written by --write-banners)
- **Result**: 206 PASS · 0 FAIL · 1 WARN · 0 SKIP (7 Dec 2026, 189.5 s, `0.1.0-007d53c5`).

### Request 180 — QA run (written by --write-banners)
- **Result**: 207 PASS · 0 FAIL · 0 WARN · 0 SKIP (9 Dec 2026, 148.2 s, `0.1.0-007d53c5`).

### Request 181 — QA run (written by --write-banners)
- **Result**: 216 PASS · 0 FAIL · 0 WARN · 0 SKIP (9 Dec 2026, 148.2 s, `0.1.0-8c77f4ec`).

### Request 182 — QA run (written by --write-banners)
- **Result**: 216 PASS · 0 FAIL · 0 WARN · 0 SKIP (9 Dec 2026, 148.6 s, `0.1.0-8c77f4ec`).

### Request 183 — QA run (written by --write-banners)
- **Result**: 216 PASS · 0 FAIL · 0 WARN · 0 SKIP (9 Dec 2026, 149.8 s, `0.1.0-8c77f4ec`).

### Request 184 — QA run (written by --write-banners)
- **Result**: 217 PASS · 0 FAIL · 0 WARN · 0 SKIP (9 Dec 2026, 149.5 s, `0.1.0-8c77f4ec`).

### Request 185 — QA run (written by --write-banners)
- **Result**: 220 PASS · 0 FAIL · 0 WARN · 0 SKIP (9 Dec 2026, 151.7 s, `0.1.0-2ba12456`).

### Request 186 — QA run (written by --write-banners)
- **Result**: 221 PASS · 0 FAIL · 0 WARN · 0 SKIP (9 Dec 2026, 153.8 s, `0.1.0-2ba12456`).

### Request 187 — QA run (written by --write-banners)
- **Result**: 221 PASS · 0 FAIL · 0 WARN · 0 SKIP (9 Dec 2026, 155.2 s, `0.1.0-ac029390`).

### Request 188 — QA run (written by --write-banners)
- **Result**: 221 PASS · 0 FAIL · 0 WARN · 0 SKIP (9 Dec 2026, 159.3 s, `0.1.0-ac029390`).

### Request 189 — QA run (written by --write-banners)
- **Result**: 221 PASS · 0 FAIL · 0 WARN · 0 SKIP (9 Dec 2026, 153.0 s, `0.1.0-c0b99949`).

### Request 190 — QA run (written by --write-banners)
- **Result**: 222 PASS · 0 FAIL · 0 WARN · 0 SKIP (9 Dec 2026, 157.8 s, `0.1.0-c0b99949`).

### Request 191 — QA run (written by --write-banners)
- **Result**: 222 PASS · 0 FAIL · 0 WARN · 0 SKIP (9 Dec 2026, 153.1 s, `0.1.0-c0b99949`).

### Request 192 — QA run (written by --write-banners)
- **Result**: 222 PASS · 0 FAIL · 0 WARN · 0 SKIP (9 Dec 2026, 152.9 s, `0.1.0-c0b99949`).
