# Technical Architecture — SimIDE (Microcontroller & IoT Simulation)

> **Document Maintenance Rule:** Every change to the module architecture, HTTP endpoints, project data schema, simulation engine, or UI behaviour **must** be followed by an update to the related documentation file in the `docs/` folder (`ARCHITECTURE.md`, `ESP32_EMULATION.md`, `COMPONENTS_AND_WIRING.md`, or `CAD_LAYOUT_AND_SUBASSEMBLY.md`, or `QA_AUDIT_REPORT.md`).

---

## 1. System Overview

**SimIDE - Microcontroller Studio** is a microcontroller simulation environment, CAD/electronics schematic editor, firmware (`.ino`) compiler, and multi-node *Hardware-in-the-Loop* (HIL) bridge that runs **100% offline** with no CDN dependency or Node/Vite *build* process.

```
+-----------------------------------------------------------------------------+
|  DESKTOP SHELL / BROWSER                                                    |
|  - Native Desktop: simide_desktop.py (PyWebView + OS Icon/AppUserModelID)   |
|  - Web Client: http://localhost:5055 (served by simide_bridge.py)           |
+--------------------------------------+--------------------------------------+
                                       | HTTP REST + Polling
                                       v
+-----------------------------------------------------------------------------+
|  MODULAR FRONTEND (simide_studio_modular.html + src/00..06, 03b..03j)       |
|  load order: 00>01>02>02b>03>03b-03j>04>04b>04c>05>06                      |
|                                                                             |
|  00_simide_core_utils.js                : Escape, safe path, token fetch    |
|  00b_esm_core.js                        : imports src/modules/*.mjs (FND-A2)|
|  01_offline_tailwind.css                : Offline CSS utilities & CAD style |
|  02_boards_and_subassembly_presets.js   : Board catalog, pinInfo, presets   |
|  02f_example_schematics_data.js         : Example schematic data (P147)     |
|  02c_wokwi_pin_catalog_and_layout.js    : Wokwi pins & layout (P141)        |
|  02d_schematic_pages_and_part_specs.js  : Schematic pages, PART_CATALOG     |
|  02e_ino_parser_and_wire_roles.js       : Browser .ino parser, wire roles   |
|  02b_wokwi_offline_svgs.js              : Offline part images (Wokwi MIT)   |
|  02b_wokwi_svg_data.js                  : Part drawing data (ignored, P185) |
|  03_canvas_svg_and_wiring.js            : Canvas contract, cache, net graph |
|  03b_canvas_part_renderers.js           : Offline parts, Wokwi element engine|
|  03b_part_svg_data.js                   : 4 board drawings (ignored, P185)  |
|  03b2_board_svgs_and_iec_symbols.js     : Board SVGs, IEC symbols (P142)    |
|  03b3_part_visual_builder.js            : SIMIDE_PART_RENDERERS dispatcher  |
|  03b5_part_renderers_boards_io.js       : Renderers: MCU, sensor, I/O (P144)|
|  03b6_part_renderers_power_panels.js    : Renderers: power, panel, actuator |
|  03b4_part_render_api_and_live_canvas.js: Single renderer + live canvas     |
|  03c_canvas_wire_router.js              : Conductor router, auto-arrange    |
|  03d_canvas_component_popovers.js       : Drag, wiring, component popovers  |
|  03d2_component_popover_sections.js     : Per-part popover sections (P147)  |
|  03e_canvas_erc_crossprobe.js           : Check run (ERC), cross-probe      |
|  03f_design_export_and_checks.js        : BOM/netlist, ERC CON/PWR/DRC/TAG  |
|  03g_schematic_pages_eplan.js           : EPLAN pages: frame, /page.col     |
|  03h_schematic_tree.js                  : Project Schematic Tree, export    |
|  03i_title_block_editor.js              : title block template + editor     |
|  03j_sheets_and_viewports.js            : page = sheet, viewport, migration |
|  03k_iec_annotations.js                 : IEC annotations, contact mirrors, ToC |
|  04_json_sync_and_firmware_sim.js       : JSON sync, avr8js, HIL, OLED      |
|  04b_signal_trace_and_bus_timing.js     : Trace, logic analyzer, RS485      |
|  04c_scenario_runner.js                 : Scenario runner vs firmware FSM   |
|  04d_ble_virtual.js                     : Virtual BLE + Web Bluetooth shim  |
|  04e_live_circuit_fx.js                 : Firmware twin client + live FX    |
|  04f_avr_emulator.js                    : Real AVR binary in avr8js (Worker)|
|  05_project_tree_and_node_bundle.js     : Bootstrap, Project Folder, Settings|
|  05b_project_tree_sidebar.js            : Project tree, node loading (P143) |
|  05c_server_workspace_dashboard.js      : Server tab, Python dashboard      |
|  06_cad_paper_layout_and_custom_parts.js: Paper Space MVIEW, PDF, macros    |
+--------------------------------------+--------------------------------------+
                                       | HTTP JSON (/sim/*)
                                       v
+-----------------------------------------------------------------------------+
|  BACKEND & COMPILER BRIDGE (simide_bridge.py — Python 3, 127.0.0.1:5055)   |
|  - HTTP Server + Static Assets (per-launch token, no CORS, safe_join)       |
|  - Auto-Heal Google Drive "(1)" files (_heal_gdrive_duplicate_filenames)    |
|  - Compiler Bridge: arduino-cli (.hex AVR / .bin ESP32)                     |
|  - QEMU Locator & RFC2217 Bridge (qemu-system-riscv32 / xtensa)             |
|  - Multi-Node Virtual Cluster -> Dashboard .py chosen by 🎯 Set Main (5050) |
|  - Simulation Log Isolation (logs_sim/) & Telegram Anti-Spam Protection     |
+-----------------------------------------------------------------------------+
```

---

## 2. File & Module Structure

| File / Folder | Main Role | Size (20 Nov 2026) |
| :--- | :--- | :--- |
| `simide_studio_modular.html` | Main DOM shell, modals, code panel, and `src/` module loader (single `?v=` cache-buster for all tags). | ~3,700 lines |
| `src/00_simide_core_utils.js` | **Loaded first.** HTML/attribute escaping, safe relative paths, per-instance SVG ID scoping, bridge URL detection, token-bearing `fetch`, `__simideErrorLog`. | 179 lines |
| `src/00b_esm_core.js` | **ES module** (FND-A2 M3, P178) that imports and esbuild bundles the native ES modules `src/modules/*.mjs`: `trace_bus`, `design_export`, `schematic_pages`, `schematic_tree`, `title_block_template`, `sheets_viewports`, `firmware_pin_usage`, `scenario_runner`. Loaded second (after src/00) and only *defines* modules (strict IIFE, frozen exports); each module's `SIMIDE_GLOBALS` is attached to `window` when the legacy file calls `simideEsmPublish("<name>")` at its original position (load order unchanged). Do not edit; QA S5.23. |
| `src/01_offline_tailwind.css` | Offline CSS utilities, theme variables, `--simide-*` variables from `SIMIDE_WIRE_STYLE`, PDF print styles. | 1,384 lines |
| `src/02_boards_and_subassembly_presets.js` | `WOKWI_NATIVE_PIN_INFO` (the single source of pins), board catalog, sub-assembly presets, neutral default firmware, `simideLoadExampleAsset`. | 6,842 lines (371 KB, down from 906 KB) |
| `src/02b_wokwi_offline_svgs.js` | `SIMIDE_WOKWI_OFFLINE_SVG` (41 static part images: 38 captures of `@wokwi/elements` 1.9.2 MIT + SimIDE-made Pi Pico, ATtiny85, MAX7219), `simideOfflinePartSvg(tag)` — used automatically by `renderWokwiElementPure1To1` / `renderWokwiElementScaled` (src/03b) |
| `src/02b_wokwi_svg_data.js` | `WOKWI_OFFLINE_SVG_LIB` — the 41 part drawings used by `src/02b`, one part per line; a data file listed in `.ignore` so code searches stay short (P185, QA S5.35). | data |
| `src/03_canvas_svg_and_wiring.js` | Canvas contract (`SIMIDE_WIRE_STYLE`, `simideNotifySchematicChanged`, `SIMIDE_ERC_RULES`), render cache, connectivity (cached net graph & expected list), canvas geometry, `getIecDesignatorForPart`. | 1,056 lines |
| `src/03b_canvas_part_renderers.js` | Offline part library, Wokwi/IEC symbols, **one part renderer** (canvas/Paper/PDF), `renderSchematicCanvas`, `simideRenderLiveCanvas`. | 4,232 lines |
| `src/03b_part_svg_data.js` | `ESP32_C3_SUPERMINI_PURE_SVG`, `LM2596_BUCK_PURE_SVG_TEMPLATE`, `LOGIC_LEVEL_SHIFTER_4CH_PURE_SVG`, `TTL_TO_RS485_PURE_SVG_TEMPLATE` — imported and re-exported by `src/03b`; listed in `.ignore` (P185). | data |
| `src/03c_canvas_wire_router.js` | Auto-arrange, cached `computeAllArrangedWirePolylines`, `renderSchematicWires`. | 2,536 lines |
| `src/02f_example_schematics_data.js` | `window.SIMIDE_EXAMPLE_SCHEMATICS`: built-in example schematic data (Mega 1/Mega 2 + sub-assembly), each entry returns a new object; loaded BEFORE src/02 because the initial schematic is created when src/02 loads (P147 CLEAN-3). | new |
| `src/03d2_component_popover_sections.js` | `window.SIMIDE_POPOVER_SECTIONS`: per-part-kind popover content (ultrasonic … generic), called by the `openComponentPopover` dispatcher with `{ partId, part, titleEl, bodyEl, isMega2, activeNode, maxTank }` (P147 CLEAN-3). | new |
| `src/03d_canvas_component_popovers.js` | Drag & wiring, component/conductor popovers (sliders throttled with rAF), auto-generate `.ino`. | 3,309 lines |
| `src/03e_canvas_erc_crossprobe.js` | Check run table, view/page toolbar, cross-probe, `computeLiveErcSummary` + rule registry, **ERC Focus Highlight** (`simideFocusErcMessage`) & **Connection Highlight** (`simideGetActiveVisualFocus`). | ~1,390 lines |
| `src/03f_design_export_and_checks.js` | Design netlist (static topology), **BOM CSV / KiCad netlist (.net) / SPICE (.cir)** export, design Check run rules ERC-CON/PWR/DRC/TAG, duplicate Device tag renumbering. The pure block `@@SIMIDE_DESIGN_EXPORT` is tested in Node. | 744 lines |
| `src/03g_schematic_pages_eplan.js` | EPLAN-style schematic pages (Phase 1): column/row sheet frame, `/page.column` cross-references, jump to counterpart (double-click interruption point), PageUp/PageDown, page navigator operations (sort, duplicate, description, Check run counts), page overrides for Paper viewports, multi-page PDF assembler + bookmarks. Pure block `@@SIMIDE_PAGES`. Also the **single-source title block** (cells + SVG) for the page frame, the Paper Layout screen, and PDF (Request 30). | 648 lines |
| `src/03h_schematic_tree.js` | Project **Schematic Tree** (project > group > node > page / sub-assembly): non-mutating schematic index, expand/collapse tree + search + Check run badges, groups + drag & drop, project-wide page numbering, PDF export (nested bookmarks) and BOM per page/node/group/project. Pure block `@@SIMIDE_SCHEM_TREE`. | 650 lines |
| `src/03i_title_block_editor.js` | **Title block template** (mm, one per project: rectangle, plain text, attribute text with alignment) and **dialog editor** (draw/move/resize with 1 mm snap, property panel, undo, own attributes + their values, Pick filter, global library) and the **Title block properties** popup (Attribute | Value). The template drawer is used by the page frame, the Paper Layout screen, and PDF. Pure block `@@SIMIDE_TB_TEMPLATE`. | 746 lines |
| `src/03j_sheets_and_viewports.js` | **Page = sheet** (P35): paper size per page + project default, frame from paper size, **viewports** on a page (Wiring/Schematic: entire view, selected device, named view), named views, `diagram.json` v1→v2 migration (Paper Layout → pages). Pure block `@@SIMIDE_SHEETS`. | 703 lines |
| `src/04_json_sync_and_firmware_sim.js` | `diagram.json` sync, firmware parser/simulator, `simideExtractFirmwarePinUsage`, firmware-based model, ERC-FW rules, serial command table, PinManager/SignalRouter/PartSimulationRegistry. | 5,860 lines |
| `src/04b_signal_trace_and_bus_timing.js` | Signal recorder (MCU pins from `SimIdePinManager`, model fields, live part attributes, Serial lines, `name:value` plot lines), CSV/VCD export, UART/RS485 analysis from firmware (baud, format, DE/RE + `flush()`, frame size), ERC-BUS-001..003, logic analyzer / serial plotter / bus timing views. Pure block `@@SIMIDE_TRACE_BUS`. | 717 lines |
| `src/04c_scenario_runner.js` | Scenario test runner: scheduled actions (open/restore conductor, part attribute, model field, Serial command), expectations (eventually/always/never/end, Serial, transition), transition comparison against the firmware state machine (enum + switch/case + setter function), golden trace, generic scenarios & drafts from firmware, project scenario library. Pure block `@@SIMIDE_SCENARIO`. | 839 lines |
| `src/04d_ble_virtual.js` | BLE-1 (P119): virtual BLE device from the node's main firmware (`simideBleProfileFromIno`: name, service/characteristic UUIDs + properties, `snprintf` JSON format, `strcmp` commands), `navigator.bluetooth` replacement injected into the HTML dashboard (sandboxed srcdoc, `postMessage`), 📡 BLE Dashboard dialog (field panel, auto-ack, heartbeat, log). Behavioral: firmware logic is not executed. |
| `src/04e_live_circuit_fx.js` | P133: `window.simideTwin` (shared firmware twin client, owned by canvas/ble; ▶ Start Simulation runs the twin), part state from firmware GPIO outputs (relay/MOSFET/fan/LED/generic operator panel, restored on stop), `#simideLiveFx` overlay (voltage colours, animated current dots, pin labels) in Wiring + Schematic. |
| `src/04f_avr_emulator.js` | P136: real AVR binary (.hex from `/sim/avr/hex`) run by avr8js (vendor MIT) in a Web Worker — ATmega2560/328P configuration, USART0–3, TWI RTC, pull-ups, echo sensor; used by src/04e as AVR emulator mode / twin fallback. |
| `src/05_project_tree_and_node_bundle.js` | Bootstrap, Project Explorer, Server tab (Universal Link & Match, Entry Route, 🎯 Set Main, sandboxed preview). | 5,416 lines |
| `src/06_cad_paper_layout_and_custom_parts.js` | Paper Space (`MVIEW`), vector PDF export, per-page undo/redo, custom part library, 1-second simulation loop. | 4,778 lines |
| `simide_bridge.py` | Local server 127.0.0.1:5055 (token, no CORS, `safe_join`), `/sim/*`, `arduino-cli` compiler, virtual cluster, dashboard runner (5050) + offline CDN rewriter, QA hooks. | 5,932 lines |
| `simide_desktop.py` | Desktop launcher (PyWebView) — no longer deletes the bundle; liveness check via `/sim/health`. | 976 lines |
| `build_simide_bundle.py` | Generic bundler + hash stamp; `--check` for detecting a stale bundle. | ~150 lines |
| `simide_studio.html` | Single-file (offline) **release artifact**. Do not edit directly; do not delete. | rebuilt on every revision |
| `run_full_simide_qa.js`, `qa/`, `tests/`, `tests_js/` | QA Gate v2 (static, unit, browser runtime) — must exit 0. | — |
| `tools/build_code_index.js` → `docs/CODE_INDEX.md`; `docs/CODE_MAP.md` | Code navigation: auto-generated symbol index + line numbers (QA S5.4) and the "I want to change X, see Y" task map (QA S5.5 ensures its symbol names exist). | 182 lines (generator) |
| `assets/vendor/`, `assets/examples/` | Offline libraries (Chart.js 4.4.1) and sanitised examples (not built-in defaults). | — |
| `.claude/skills/simide-engineering-guardrails/SKILL.md` | Project guardrail skill (loaded automatically by Claude Code). | — |

--- | :--- | :--- |
| `simide_studio_modular.html` | Main DOM shell, modals, code panel, and `src/` module loader with *cache-busting* (`?v=...`). | ~3,612 lines |
| `src/01_offline_tailwind.css` | *Offline* CSS utilities, theme variables, grid canvas style, `.wire-hit` (`pointer-events: stroke`), and PDF print styles. | ~1,383 lines |
| `src/02_boards_and_subassembly_presets.js` | `WOKWI_NATIVE_PIN_INFO` (54 components), `WOKWI_DIRECT_NATURAL_SIZES` (70 entries), `getEffectivePartLayout`, and cluster *presets* (`mega1`, `mega2`, etc.). | ~5,075 lines |
| `src/02b_wokwi_offline_svgs.js` | `SIMIDE_WOKWI_OFFLINE_SVG` (41 static part images: 38 captures of `@wokwi/elements` 1.9.2 MIT + SimIDE-made Pi Pico, ATtiny85, MAX7219), `simideOfflinePartSvg(tag)` — used automatically by `renderWokwiElementPure1To1` / `renderWokwiElementScaled` (src/03b) |
| `src/03_canvas_svg_and_wiring.js` | `renderSchematicCanvas`, `renderSchematicWires`, `ESP32_C3_SUPERMINI_PURE_SVG`, *Auto-Arrange*, *Jump Bridges*, `openComponentPopover`, and `findPartOrPinUnderClientPoint`. | ~8,197 lines |
| `src/04_json_sync_and_firmware_sim.js` | `avrInstruction` / `stepAvr8CycleBatch`, `evaluateCanvasHardwarePeripherals`, `checkPartPowerContinuity`, `stepFirmwareSimulation`, `drawOledScreen`, and `diagram.json` ↔ `.ino` synchronisation. | ~3,285 lines |
| `src/05_project_tree_and_node_bundle.js` | `DOMContentLoaded` bootstrap, *Project Explorer Tree*, `loadNodeIntoWorkspace`, *theme/engine switcher*, and `persistNodeStateToBackend`. | ~4,361 lines |
| `src/06_cad_paper_layout_and_custom_parts.js` | *Paper Space Layout* (`MVIEW`), PDF export, *master bundle* (`node_project.simide.json`), and the EPLAN macro library (`custom_parts_library.json`). | ~4,671 lines |
| `simide_bridge.py` | Main HTTP server (port `5055`), `arduino-cli` compiler, multi-node cluster, and Flask dashboard bridge (port `5050`). | ~4,250 lines |
| `simide_desktop.py` | *Native* desktop window *launcher* (PyWebView) with SimIDE icon *branding* for the macOS Dock & Windows Taskbar. | ~173 KB |
| `build_simide_bundle.py` | Optional *bundler* to merge `simide_studio_modular.html` + `src/*` into a single `simide_studio.html` file. | ~3.2 KB |

---

## 3. Data Flow & Execution Cycle

### 3.1 Application Initialisation
1. `simide_bridge.py` starts the control server at `http://127.0.0.1:5055` and runs `_heal_gdrive_duplicate_filenames` so that Google Drive sync duplicate files (`name (1).js`) are automatically restored to their canonical names.
2. `simide_studio_modular.html` loads all files in `src/` in order (`01` → `06`) with a `?v=...` *query string* parameter and a `Cache-Control: no-store` header.
3. `05_project_tree_and_node_bundle.js` triggers `DOMContentLoaded`, fetches `/sim/tree/state`, calls `upgradeSchematicWithPowerAndRs485Chain`, renders the canvas (`renderSchematicCanvas`), and synchronises the code/JSON editor.

### 3.2 Simulation Cycle (*Dual-Engine*)
SimIDE supports two simulation engine modes via `setSimIdeSimulationEngine`:
- **Behavioral Deterministic HIL (`stepFirmwareSimulation`)**: Evaluates power continuity (`checkPartPowerContinuity`), reads the connected MCU pins (`findConnectedMcuPinsForPart`), updates actuators & the OLED display (`evaluateCanvasHardwarePeripherals` + `drawOledScreen`), then sends telemetry to `http://localhost:5050/api/data` (or the active dashboard port).
- **True Binary Execution (`avr8js` + QEMU)**:
  - **AVR (`ATmega2560` / `ATmega328P` / `ATtiny85`)**: Compiles the `.ino` via `/sim/compile` (`arduino-cli`) into Intel HEX, loads it into flash memory via `loadHexFirmware`, and executes CPU opcodes cycle by cycle via `stepAvr8CycleBatch`.
  - **ESP32 / ESP32-C3**: Compiles the `.ino` into `.bin` via `arduino-cli` and forwards it to the QEMU engine (`qemu-system-riscv32` / `qemu-system-xtensa`) if available on the host.

### 3.3 `simide_bridge.py` HTTP Endpoint List (Port `5055`)

| Category | Endpoint | Function |
| :--- | :--- | :--- |
| **UI & Assets** | `GET /`, `/index.html`, `/studio`, `/src/*`, `/assets/*` | Serves the studio HTML (injecting the active `dashboardUrl`) and static assets with `no-store`. |
| **Status & Control** | `GET /sim/status`, `/sim/ping`, `/sim/state`, `POST /sim/set`, `/sim/command` | Bridge server status, reading/changing simulation parameters, and panel button commands. |
| **Compile & Emulation** | `POST /sim/compile`, `/sim/rfc2217` | Sketch compilation via `arduino-cli` and the RFC2217 serial bridge. |
| **Project Tree & Files** | `GET /sim/tree/state`, `POST /sim/tree/save_state`, `/add_node`, `/rename_node`, `/delete_node`, `/set_active_ino`, `/delete_ino`, `/select_file` | Persistence of the multi-node project structure and the `.ino` / `diagram.json` / `layouts.json` files. |
| **Project & Dashboard** | `GET /sim/project/status`, `POST /sim/project/load`, `/sim/dashboard/start`, `/sim/dashboard/stop` | Loads Python dashboard files (`Dashboard_V13_*.py`) and manages an isolated Flask instance (port `5050`). |
| **CAD & Workspace** | `POST /sim/layout/save_pdf`, `/sim/save_disk_file`, `/sim/server/workspace`, `/sim/open_browser` | Saves layout PDF exports, project files to disk, and manages the server workspace. |
| **Node Telemetry** | `POST /api/data`, `GET /download-log` | Receives simulated sensor data and exports the simulation CSV log from `logs_sim/`. |
| **Health (no token)** | `GET /sim/health`, `/sim/status`, `/sim/ping` | Bridge liveness (used by `simide_desktop.py`). |
| **Server Tab (token)** | `GET/POST /sim/server/workspace`, `POST /sim/server/set_main_py`, `/sim/server/delete_file`, `/sim/server/delete_folder`, `/sim/server/offline_rewrite` | Universal dashboard workspace: `main_py` only via 🎯 Set Main (persisted in `server_workspace/.simide/server_state.json`), templates are never overwritten, CDN → local asset rewriting. |
| **QA (token)** | `GET /qa/*` (static), `/?simide_qa=1`, `POST/GET /sim/qa/report` | QA Gate v2 hook: injects `qa/simide_runtime_suites.js` and stores the runtime report. |

> All `/sim/*` and `/api/*` endpoints (except health/status/ping) require the `X-SimIDE-Token` header. The host must be `127.0.0.1|localhost|[::1]:<port>`; POST must be `application/json` (≤64 MiB); there are no CORS headers.

---

## 4. Development Conventions

1. **Zero External CDN**: All CSS, SVG icons, and `@wokwi/elements` definitions must be embedded locally.
2. **Cache-Busting Required**: Whenever a file in `src/` is modified, update the `?v=...` parameter on the `<link>` and `<script>` tags in `simide_studio_modular.html`.
3. **Validate Before Upload**: All `.js` files must pass `node --check`, `.py` files must pass `python3 -m py_compile`, and every custom SVG is validated with an XML parser (`xml.etree.ElementTree`).
4. **Documentation Update**: Every added feature, component, or flow change must be recorded in `docs/` in the same turn.
5. **Bundle = release artifact**: `python3 build_simide_bundle.py` builds `simide_studio.html` with the stamp `<meta name="simide-bundle" content="v=…;sha256=…">`; `--check` rejects a missing/stale bundle. The launcher no longer deletes the bundle.
6. **QA gate required**: `node run_full_simide_qa.js` must exit 0 (exit 2 = runtime suites not yet run → not done).
7. **Universal**: no example project names (mega1/mega2, Dashboard_V13_*, Groundtank) as defaults in core code; examples live only in `assets/examples/`.
8. **Security**: every path from a request goes through `safe_join` / `simideSafeRelPath`; user/file text into HTML goes through `simideEscapeHtml/Attr`; no secrets (token, password, WiFi) in code or examples.
9. **1:1 parity**: one part renderer (`simideRenderPartElementHtml`), one `SIMIDE_WIRE_STYLE`, per-instance SVG IDs (`simideScopeSvgIds`); every model edit calls `simideNotifySchematicChanged(reason)`.
10. **Terminology**: new UI terms follow EPLAN (Device tag, Page, Cross-reference, Connection point, Check run, Message).

## 5. Latest QA Audit Status

- **Audit note 19 Nov 2026**: the old claim "313 / 313 PASSED" cannot be reproduced because `run_full_simide_qa.js` was never stored on Drive. The runner was rebuilt on 20 Nov 2026 (QA Gate v2).
- **QA Gate v2 (20 Nov 2026)**: see §11.8 and `docs/QA_AUDIT_REPORT.md` section "QA Gate v2". Latest result: **PASSED — 45 PASS · 0 FAIL · 0 WARN · 0 SKIP** (20 Nov 2026, latest run 40.9 s, cache-buster `20261120c_fw_display`).
- **`build_simide_bundle.py`**: generic (*inlines* all `<link>`/`<script src="src/…">` in HTML order), checks for a raw `</script>` and `node --check`, and stamps the source hash.

---

## 9. `PartSimulationRegistry` Plugin Architecture (Full Migration of 30+ Components)

All hardware behavior evaluation of components on the canvas (`evaluateCanvasHardwarePeripherals()` in `src/04_json_sync_and_firmware_sim.js`) is now fully separated from the canvas renderer (`src/03_canvas_svg_and_wiring.js`) through the plugin-based **`window.PartSimulationRegistry`** architecture:

- **Central Registry (`PartSimulationRegistry`)**:
  - Stores `Map<type, PartSimulationHandler>` for more than **30 component families** (including `wokwi-led`, `wokwi-rgb-led`, `wokwi-neopixel`, `wokwi-pushbutton`, `wokwi-slide-switch`, `wokwi-dip-switch-8`, `wokwi-potentiometer`, `wokwi-hc-sr04`, `wokwi-dht22`, `wokwi-ntc-temperature-sensor`, `wokwi-servo`, `wokwi-stepper-motor`, `wokwi-lcd1602`/`lcd2004`, `wokwi-ssd1306`, `wokwi-7segment`, `wokwi-led-bar-graph`, `wokwi-membrane-keypad`, `wokwi-ky-040`, `wokwi-pir-motion-sensor`, `wokwi-photoresistor-sensor`, `wokwi-flame-sensor`, `wokwi-gas-sensor`, `wokwi-TMP102`, `wokwi-ds1307`, `wokwi-hx711`, `wokwi-microsd-card`, `wokwi-ir-receiver`/`ir-remote`, `wokwi-buzzer`, and industrial Sub-Assembly modules such as `relay`, `contactor`, and `pump`).
- **Deterministic 2-Pass Plugin Lifecycle**:
  - **Pass 1 (`evaluateInput(part, ctx)`)**: Executes all sensors and input switches first, pushing logic voltage values (`ctx.driveNet`) and ADC values (`ctx.driveAnalogNet`) onto the wire nets (`netValues`), and updating the global simulation variables (`simUltrasonicDist`, `simTempC`, `simHumidity`, `simGasPpm`).
  - **Pass 2 (`evaluateOutput(part, ctx)`)**: Evaluates all actuators, LED indicators, displays, and motors based on the `netValues` and `analogNetValues` from Pass 1, and reads the PWM duty (`pinManager.getPinPwmDuty(pin)`) as well as RMT frames (`pinManager.getPinRmtFrames(pin)`).
  - **Unpowered State (`onUnpowered(part, ctx)`)**: Ensures the component is immediately reset to a safe state (`lit = false`, `pwmBrightness = 0`, motor angle stopped) when the power supply (`VCC`/`GND`) is cut.
  - **DOM Event Binding (`attachDomEvents(part, el)`)**: Idempotently binds the interactive events of custom Wokwi elements (`button-press`, `button-release`, `input`) (`data-simide-plugin-bound="1"`) from `syncLiveWokwiElementProps()`.

---

## 10. State Management with 5 Separate Stores (`SimIdeStores`) + JSDoc `checkJs`

Adopting the tidy state separation of [Velxio (`ARCHITECTURE.md`)](https://github.com/davidmonterocrespo24/velxio/blob/master/docs/ARCHITECTURE.md) without sacrificing SimIDE's **Zero-Build Offline** architecture, state management is now split into **5 Separate Reactive Stores** (`window.SimIdeStores`) with full type definitions in `src/types.d.ts` and a `jsconfig.json` configuration (`"checkJs": true`):

| Store Name | Main State Responsibility | Actions (`Actions`) & Synchronization |
| :--- | :--- | :--- |
| **`useEditorStore`** | `zoom`, `panX`, `panY`, `selectedPartId`, `selectedWireIdx`, `wiringFromPin`, `activeSubAssemblyId`, `ercMode`, `showAllBoardPins`, `cadTheme`, `wireSpacingPx`, `wireClearancePx` | `setZoom()`, `selectPart()`, `selectWire()`, `startWiring()`, `cancelWiring()`, `setErcMode()`, `setCadTheme()`, `setWireRoutingParams()` — reactively synchronized both ways with `simState`. |
| **`useSimulatorStore`** | `running`, `speed`, `physics`, `autoFlow`, `autoPushHttp`, `activePreset`, `activeBoardId`, `uptimeSec`, `bridgeConnected`, `mega1`, `mega2`, `extraNodes` | `setRunning()`, `toggleRunning()`, `setSpeed()`, `setPhysics()`, `setActivePreset()`, `updateMega1()`, `updateMega2()`, `setBridgeConnected()`. |
| **`useProjectStore`** | `projectName`, `parts`, `connections`, `sheets`, `activeSheetIdx`, `dirty`, `undoDepth`, `redoDepth`, `lastModifiedAt` | `setSchematic()`, `addPart()`, `updatePart()`, `removePart()`, `addConnection()`, `removeConnection()`, `markDirty()` — synchronized with `currentSchematic` and `renderSchematicCanvas()`. |
| **`useElectricalStore`** | `netValues`, `analogNetValues`, `pinToNet`, `peripheralState`, `gpioMatrixRoutes`, `ledcChannels`, `shortCircuitDetected`, `unpoweredPartIds`, `lastEvaluatedAt` | `publishSolverSnapshot()` & `syncFromLegacy()` — updated automatically at the end of every 2-pass cycle of `evaluateCanvasHardwarePeripherals()`. |
| **`useVfsStore`** | `firmwareFiles` (`.ino`), `projectTree` (multi-node bundle), `activeFileKey`, `activeNodeId`, `dirtyFiles`, `treeCollapsed` | `upsertFirmwareFile()`, `updateFileCode()`, `setActiveFileKey()`, `setProjectTree()`, `setActiveNodeId()`, `setTreeCollapsed()`. |

### Store API Contract (`createSimIdeStore`)
Every store supports:
- **Zustand-style Selector Calls**: `const zoom = useEditorStore(s => s.zoom);`
- **State Reads & Mutations**: `useEditorStore.getState()` and `useEditorStore.setState(partialOrUpdater, actionLabel)`
- **Focused Reactive Subscriptions**: `useEditorStore.subscribe(listener)` and `useEditorStore.subscribeSelector(selector, listener, equalityFn)`
- **Mutation History Audit**: `useEditorStore.getHistory()` keeps a ring buffer of the last 50 mutations with `timestamp`, `action`, and `patch`.



---

## 9. Synchronized Dual-View (`Physical Wiring` ⇄ `Schematic Symbol IEC/EPLAN`), Cross-Probing, Ratsnest & Live ERC

Inspired by the architecture comparison of **Fritzing**, **Tinkercad Circuits**, **Cirkit Designer**, **EasyEDA Pro**, and **Flux AI**, SimIDE implements a **fully two-way synchronized Dual-View** on a single source of truth (*Single Source of Truth*) `diagram.json` + `window.SimIdeStores`:

1. **Dual-View Switcher (`🔌 Wiring View` ⇄ `⚡ Schematic (IEC)`)**:
   - Stores the state `canvasViewMode: 'physical' | 'schematic'` in `window.useEditorStore` (`simState.canvasViewMode`).
   - In **Physical Wiring (`physical`)** mode, every part is rendered as a 1:1 hardware SVG vector (*lossless zoom*).
   - In **Schematic Symbol (`schematic`)** mode, the function `window.renderIecSchematicSymbolSvg(part, activeNode, maxTank)` renders standard **IEC 60617 / EPLAN** engineering schematic symbols complete with *Reference Designators* (`-U1`, `-U2`, `-G1`, `-G2`, `-U3`, `-U4`, `-B1`, `-B2`, `-K1`, `-K2`, `-Q1`, `-X1`, `-S1..-S5`, `-P1`, `-U5`, `-A1`), internal component symbols (relay coil `A1/A2` + SPDT contact `11/12/14`, ultrasonic piezoelectric crystal `)))`, DC/DC converter block `= / =`, BSS138 MOSFET gate, RS-485 *differential transceiver* triangle), and terminal *leader* lines that connect exactly to the 1:1 pin coordinates.
2. **Bidirectional Cross-Probing (`window.getCrossProbedNetInfo()`)**:
   - Clicking a part or wire in either *Wiring View* or *Schematic View* immediately highlights the entire transitively connected electrical *net* (`buildSchematicNetGraph()`) with a cyan *glow* effect (`.wire-cross-probed`), a *net callout* label (`NET: US1_TRIG`, etc.), and the `#crossProbeNetBadge` badge.
3. **Fritzing-Style Ratsnest Air-Wires (`window.toggleRatsnestOverlay()`)**:
   - Every broken connection (`cut: true`) or functional *role* not yet connected is automatically shown as a gold dashed air line (`.ratsnest-airwire`) with the label `RATSNEST:<Net>` between the two target pins.
4. **Cirkit / EasyEDA-Style Live ERC (`window.computeLiveErcSummary()`)**:
   - Checks in *real time* for broken wires (*open conductor*), sensor/actuator functions that lost their connection, and `5V TTL` vs `3.3V CMOS` voltage-domain violations without a *level shifter* (`-U3`), and shows the status on the menubar button `#ercSummaryBadge` (P88).

## 9. Isolated Dual-View Architecture (Physical Wiring vs IEC Schematic) & Deterministic Vector PDF Plotter

- **Dual-Mode Coordinate & Waypoint Isolation**: `02_boards_and_subassembly_presets.js` and `03_canvas_svg_and_wiring.js` separate component layout coordinates (`left`/`top` vs `schemLeft`/`schemTop`) and wire bend *waypoints* (`conn[3]` vs `conn[4].schemWaypoints`) while still sharing a single *netlist*, GPIO matrix, and *Live ERC* engine.
- **Target Pin Code Cross-Reference Engine**: `buildSchematicTargetCodeMap` and `renderSchematicTargetPortFlagsSvg` map every active connection to the standard IEC marker (`-U1`, `-K1`, `-Q1`, `-G1`, `-G2`, `-X1`, `-B1`, `-B2`, `-S1..-S5`, `-A1`, `-U3`, `-U4`, `-U5`, `-P1`) with horizontal flag orientation (left/right pins) and vertical `-90°` (top/bottom pins) without overlap.


---

## Latest Architecture Updates (18–19 Nov 2026)

### 1. Universal Link & Match Engine (Server Tab & `simide_bridge.py`)
* **Dynamic Entry Route Dropdown (`#serverRouteInput`)**: Uses a `<select>` element that is automatically refilled when the user clicks the `🎯 Set Main` button (`window.serverSetMainPy`) on the selected `.py` file, without unilaterally auto-switching the `.py` version.
* **Auto-Discovery & Multi-Directory Fallback**: `discover_and_generate_html_for_py()` and `resolve_workspace_file_link()` in `simide_bridge.py` (and `resolveWorkspaceFileLinkInBrowser()` in `src/05_project_tree_and_node_bundle.js`) scan Flask routes (`@app.route`), `render_template(...)`, `send_from_directory(...)`, `send_file(...)`, and local `<link>`/`<script>` across the entire folder structure uploaded by the user.
* **Offline Boot Hardening**: The external `@wokwi/elements` tag in `simide_studio_modular.html` uses the `defer` attribute so the app still opens instantly on an offline PC, and all `src/*.js` modules are free of a literal `</script>` so `build_simide_bundle.py` produces a valid `simide_studio.html`.

---

## 11. Architecture Update 20 Nov 2026 — Hardening, Universal, 1:1 Parity & QA Gate v2

### 11.1 Core utilities (`src/00_simide_core_utils.js`, loaded first)
- `simideEscapeHtml/Attr`, `simideSafeRelPath`, `simideScopeSvgIds(svg, scope, {keep})`, `simideIsBridgeUrl`.
- A `fetch()` wrapper adds `X-SimIDE-Token` (from the `window.SIMIDE_BRIDGE_TOKEN` injected by the bridge) and `Content-Type: application/json` for requests to the loopback bridge.
- `window.__simideErrorLog` records errors since the first module loaded (read by QA).
- `simState.bridgeUrl` defaults to the page origin (bridge on any port via `--control-port`); `file://` falls back to `http://127.0.0.1:5055`.

### 11.2 Bridge security (`simide_bridge.py`)
- Binds 127.0.0.1; Host validation (anti DNS-rebinding); no CORS; per-launch token (`--token` > env `SIMIDE_BRIDGE_TOKEN` > random) with `hmac.compare_digest`.
- `safe_join()` for EVERY path from a request (static `/src` `/assets` `/qa`, workspace, delete, save_disk_file, save_pdf, Link & Match resolver, `send_from_directory`). The resolver no longer searches outside the workspace (cwd/My Drive/PumpDashboard removed).
- Body limit 64 MiB (413), invalid `Content-Length` (400), non-JSON (415), error handler → 500 JSON.
- The user dashboard binds 127.0.0.1, auto-login only for loopback; `/sim/open_browser` only http(s) loopback; PowerShell/AppleScript receive arguments via argv/env.
- Port cleanup only stops LISTEN processes owned by SimIDE; `dashboard/stop` only ports started by SimIDE.
- Project tree: lock + atomic write + `.bak`; a corrupt file is not overwritten with defaults. The Drive duplicate healer runs only once at start, only on app files, and losing files are moved to `.simide_trash/`.
- New flags: `--token`, `--no-virtual-nodes`, `--no-port-cleanup`. Tests: `python3 -m unittest discover -s tests` (29 tests).

### 11.3 Universal Server tab (`src/05` + bridge)
- `main_py` changes only via 🎯 Set Main (`POST /sim/server/set_main_py`, bridge confirmation). No auto-pick at startup/import/upload/delete/start. `#serverMainPySelect` becomes a read-only indicator with the placeholder `(belum dipilih — 🎯 Set Main)`; Start is blocked (409) without a main file. Deleting the main file/folder → main is cleared.
- Hydrate `GET /sim/server/workspace` *merges* (newest mtime wins, local files are kept, `.simide/` is ignored).
- Link & Match never overwrites templates; a missing template → an offline placeholder page; an inline template (`render_template_string`) is only previewed. Example templates are in `assets/examples/server_templates/` (not used automatically).
- Preview iframe: live URL → sandbox `allow-scripts allow-forms allow-same-origin allow-popups allow-modals allow-downloads`; srcdoc → `allow-scripts allow-forms allow-modals` + a `postMessage` channel (`simide:state`). HTML preview goes through `/sim/server/offline_rewrite`.
- The file tree uses `data-srv-action` + a single delegated listener; all text is escaped; deleting a file/folder asks for confirmation; all bridge calls check `resp.ok`.

### 11.4 Fully offline (`OFFLINE_VENDOR_MAP`)
- Chart.js 4.4.1 (MIT) in `assets/vendor/chartjs/chart.umd.js` (+ `VENDOR.json`, tarball sha1 `ac5dc0e6…`).
- The bridge rewrites dashboard HTML when serving it (Flask via WSGI middleware and `_MiniFlask`): Chart.js CDN URL → `/__simide_vendor__/chartjs/chart.umd.js`, Google Fonts removed + local font fallback, other online URLs reported as "Online dependency detected". User files on disk are not changed.

### 11.5 1:1 Rendering (`src/03` ↔ `src/06`)
- One part renderer: `simideRenderPartElementHtml(part,{view,interactive})` for Model (`view:"canvas"`) and Paper (`view:"paper-<vpId>"`); PDF uses `simideGetPartPdfSource` (same markup, vectorized into pure SVG, including HTML cards).
- SVG IDs are scoped per instance `<view>-<partId>__id`; only `oledCanvas`, `activeModePill`, `lblBuzzerState`, `oledPageBadge` stay global (Model only). Duplicate DOM IDs = 0.
- One style table: `window.SIMIDE_WIRE_STYLE` (CSS reads it via `--simide-*`). PDF layers are tagged `data-simide-layer="wires|parts|pins|labels"`; the Paper root is `[data-simide-paper-root]`.
- `simideNotifySchematicChanged(reason, {canvas, sync})` = the single entry point for re-rendering Model + Paper (rAF-coalesced). QA: `simideRenderSnapshot(partId).equal` must be `true` for all parts.
- Undo/redo per page (`<node>::<main|subId>`), in-place restore; VOUT/VIN edits go into undo; VOUT slider 1.25–35 V.

### 11.6 Firmware-based simulator (`src/04`)
- `simideExtractFirmwarePinUsage(code, boardId)` → `{pins, defines, constants, globals, declared, warnings}` (strips comments/strings, skips inactive `#if`, resolves `#define`/const/A0/bus pins; cached per hash+board). The board pin catalog goes through `simideResolveBoardPinSpec` (valid GPIOs, flash, input-only); the `gpioCount`/`validGpios`/`flashPins` fields in `WOKWI_BOARDS` override it.
- The behavior model is driven by firmware (`SIMIDE_MODEL_SIGNAL_BINDINGS`): pins not used by the firmware are never read/driven; the old literals are used only when the MCU has no firmware.
- Check run `simide-firmware-pin-usage` in `window.SIMIDE_ERC_RULES`: ERC-FW-001 (warning: connected in the schematic but not declared by the firmware — example mega1: -U1:5, -U1:41, -U1:42), ERC-FW-002 (info: declared but not connected), ERC-FW-003 (error: invalid/flash pin).
- **Struct-based pin tables** (since Request 22): `struct` definitions + array instances (positional/designated/default initialization), `ch[i].pin` access in `for` loops (index range respected), struct reference parameters, and local references → symbols such as `ch[0].pumpPin` (+ `#define` aliases) participate in ERC-FW-001/002 and model binding. Mega 2 example: pumps 26/27, solenoids 28/29, flow 2/3, tower lamps 32–39, ground lamps 40–47, RS485 DE/RE 4.
- **Firmware-based display**: `simideFirmwareDisplayProfile(target)` → `none | generic | float | lt5 | pumps`. The OLED pages, status panel, and connection point labels in the popover (`sw_*`, `relay_pumps`, `relay_failover`) show only the rows declared by the firmware; v23.0 shows the Roof Tank L5 level / timeout-hold, other firmware gets a universal OUTPUTS/INPUTS display; without firmware: "NO FIRMWARE LOADED". The OLED footer is now neutral (`I²C: SDA / SCL`).
- Serial console: a single `SIMIDE_SERIAL_COMMANDS` table for HELP and dispatch (`SET FAN`, `SET TORENLOW/HIGH`, range validation). Test: `node tests_js/test_firmware_pin_usage.js` (23 tests).
- ERC registry (`src/03`): every function in `window.SIMIDE_ERC_RULES(ctx)` returns `[{severity, code, text, deviceTag?, pin?}]`, merged into the badge and the "Check run messages" list.

### 11.7 Example assets (not built-in defaults)
- `src/02` dropped from 906 KB to ±370 KB: example firmware, the `.py` dashboard, and config were moved to `assets/examples/groundtank/` with secrets replaced by placeholders (`<TELEGRAM_BOT_TOKEN>`, `<TELEGRAM_CHAT_ID>`, `<SET_ME>`). The default `simState.firmwareFiles` = 4 empty sketch slots. Load examples explicitly: `simideLoadExampleAsset("groundtank/firmware/X.ino")`.

### 11.8 QA Gate v2
- `node run_full_simide_qa.js` (no npm): static suites S1–S5 (syntax, `</script>`, single cache-buster, orphan modules, fresh bundle, `main_py` guardrail, bridge security, skills, Zero-CDN, secrets, documentation), units U1–U3 (`src/00`, `tests_js/`, `tests/`), and runtime R0–R11 in a real browser on a TEMPORARY COPY of the project (random bridge port + token). Two-phase runtime: placeholder check, click 🎯 Set Main, reload, verify persistence.
- Browser: headless Chrome/Edge automatically; if none is available, the default browser is opened; `--no-open` for agents that use their own browser. Exit 0 = green, 1 = failed, 2 = runtime not run.

### 11.9 Performance & modularization
- **Revision-based rendering**: the simulation tick calls `simideRenderLiveCanvas`. If the structure *signature* (parts, positions, rotation, geometry attributes, conductors & waypoints, view/pin mode, pages, sub-assemblies, nodes, theme) changes → full render; otherwise → only parts whose markup changed are *patched* in place (no rebuild at all if the live inputs did not change).
- **Content-based caches**: the conductor router (per sheet geometry + configuration), the net graph (per connectivity signature), the expected-connections list (no longer rebuilding `createDefaultSchematic` every tick), the conductor layer markup, and the toolbar ERC badge (recomputed at most every 2 s; an explicit Check run is never cached). Popover sliders are *coalesced* per frame. The global icon observer skips the canvas/Paper roots.
- **Measured results** (sample project: 21 parts, 80 conductors): `stepFirmwareSimulation(1.0)` 69–78 ms → 3.7–6.2 ms (interactive) / median 9.2 ms in the QA runner (target < 16 ms); full structural render 55–61 ms → 24–29 ms.
- **Splitting `src/03`** into 5 modules (03 → 03b → 03c → 03d → 03e, classic scripts sharing globals; each file has a purpose/globals/dependencies header). Debug: `simideCanvasRenderStats`, `simideSchematicRevision()`, `simideRouterCacheStats`.
- **Known risks**: two step counters (`cnt`, `rotation_timer_s`) are not part of the live signature (currently not drawn by any renderer); ERC rules that depend on live values can lag ≤2 s in the badge; QA R11.1 is sensitive to host CPU throttling.

---

## 12. Architecture Update 20 Nov 2026 (Request 24) — Design Export, Design Check Run & Code Map

### 12.1 New module `src/03f_design_export_and_checks.js` (loaded after 03e, before 04)
- **Pure block** `@@SIMIDE_DESIGN_EXPORT_BEGIN/END` (no DOM): `simideBuildDesignNetlist`, `simideBuildDesignCheckMessages`, `simideDesignBomCsv`, `simideDesignKicadNetlist`, `simideDesignSpiceNetlist`, `simidePlanDeviceTagRenumber`, `SIMIDE_SUPPLY_PIN_LIMITS`. Tested in Node by `tests_js/test_design_export.js` (13 tests).
- **Browser glue**: `simideCollectDesign` (root + sub-assembly pages), `simideExportDesign(kind)`, `simideRenumberDuplicateDeviceTags`, the `simideDesignCheckRule` rule (ruleId `simide-design-checks`) registered in `window.SIMIDE_ERC_RULES` and cached per `simideSchematicGeometryKey` (does not burden the tick).
- **Design topology**: `simideBuildDesignNetGraph(schem)` (src/03) = the same net graph with board rails/aliases, but cut conductors are still counted and switch/pushbutton/relay contacts are left open, so export and design Check run do not depend on simulation state. The graph now also reports `aliasDeviceIds` (e.g. `relay_failover` on the unified 8-channel relay).

### 12.2 Export (Verify tab → "Export" bar)
| Button | Content | Notes |
| :--- | :--- | :--- |
| BOM (CSV) | Item, Qty, Device tags, Designation, Family, Part type, Rating, Assembly | Root + every sub-assembly page (Assembly column). UTF-8 BOM, RFC 4180. Device tags are written without the `-` prefix (e.g. `U1 U2`) so spreadsheets do not read them as formulas; other cells starting with `= + - @` get an apostrophe. |
| KiCad (.net) | S-expression version "E" (`components`, `libparts`, `nets`) | Root page. Ref = Device tag without `-`; duplicate tags are exported as `U1_2` + a warning. Properties `SimIDE_DeviceTag`, `SimIDE_PartId`, `SimIDE_Rating`. Empty footprint (filled in KiCad). |
| SPICE (.cir) | pin-only `.subckt` per part type + `X…` instances | **Structural**: no electrical model. GND = node `0`, unconnected pins = `NC_<ref>_<pin>`. |

Net names: conductor `meta.netName` → `GND` (0 V point) → supply rail (`+5V`, `+3V3`, `+12V` from `attrs.vout`/`attrs.dcOut`) → conductor `role` → `Net-(<ref>-<pin>)`. The file is saved by the bridge to `projects/<node>/exports/` via `/sim/save_disk_file`; without the bridge, the browser downloads it.

### 12.3 Design Check run rules (in addition to ERC-FW-001..003)
ERC-CON-001 (no 0 V), ERC-CON-002 (no supply; MCU boards are skipped because they can be USB-powered), ERC-CON-003 (info: device without conductors), ERC-CON-004 (conductor end to a non-existent device), ERC-PWR-001 (voltage outside `SIMIDE_SUPPLY_PIN_LIMITS`: ESP32 3V3 3.0–3.6 V; Arduino 5V 4.5–5.5 V; Arduino VIN 6–20 V, recommended 7–12 V), ERC-PWR-002 (two different sources on one net), ERC-DRC-001 (conductor on a flash GPIO from `SIMIDE_BOARD_PIN_FAMILIES`: ESP32-C3 GPIO12–17, ESP32 GPIO6–11, S2/S3 GPIO26–32, …), ERC-TAG-001 (duplicate Device tag per page). Sample projects: 0 design messages (no *false positives*).

### 12.4 Manual device tag (expanded in §13)
`getIecDesignatorForPart(part)` now wraps `simideAutoDesignatorForPart`; `part.attrs.deviceTag` (characters `A–Z 0–9 _ . + = -`) wins over the automatic tag. The **Renumber duplicate device tags** button gives the second device onward the next free number with the same letter (undo available, active page only). Old automatic tags that still use sample ids (mcu1, esp_bridge, …) are kept so the sample project display does not change.

### 12.5 Code navigation system
- `docs/CODE_MAP.md` — map of task → module → symbol, core data shapes, call flows, global registries, list of Check run message codes, pure blocks, checklist. Mentions symbol names, not line numbers.
- `docs/CODE_INDEX.md` — generated by `node tools/build_code_index.js` (deterministic): each module's header + functions, classes, `window.*` exports, constants, section banners, `@@` markers, bridge routes, with `file:line`.
- QA **S5.4** fails if the index is stale; **S5.5** fails if CODE_MAP mentions a symbol that does not exist in the code.

---

## 13. Update 20 Nov 2026 (Request 25) — Automatic Device Tag Numbering & Edit Field in the Popover

### 13.1 Per-page numbering rules (`simideComputeDeviceTagMap`, src/03)
1. **Manual tags** (`part.attrs.deviceTag`) are reserved first and always win. Two identical manual tags are still reported by ERC-TAG-001.
2. **Numbered automatic tags** are kept as long as they are unique on the page (the first device in page order wins): fixed tags of sample devices (`-U1` Mega, `-G2` buck, …) or the number from the id (`led1` → `-P1`, `r_10` → `-R10`, number = last group of digits).
3. **The rest** (ids without a number or colliding tags) get the **smallest free number** of their code letter, in page order.

IEC 81346-2 letters for devices without a specific mapping (`simideIecLetterForType`): P indicator/LED/display/buzzer, R resistor/potentiometer, C capacitor, L inductor, V diode, F fuse, B sensor, S switch/button/keypad, K relay, Q contactor/transistor, M motor/servo/pump/fan, G source/regulator/adapter, X terminal/connector, U other modules. Parts outside any page (library preview) are displayed as `-P?`.

**Impact on sample projects:** the root pages of the three projects (`mega1`, `mega2`, `test2`) **do not change at all**. Sub-assembly pages that previously had duplicate tags are now unique: `relay_pumps` → -X1, -K1…K3, -Q1…Q3, -M1…M3; `btn_panel` → -X1, -S1…S5, -R1…R5, -P1…P6 (previously -K1/-Q1/-U9/-S6 repeated).

Cache: the per-page map is *cached* per `parts` array + signature (id, type, `deviceTag`), so the renderer stays fast. `getIecDesignatorForPart(part, page?)` finds its own page when `page` is not given (displayed page, root, every `sub_schematic` / `failover_sub_schematic`).

**Stability note:** automatic tags resulting from step 3 can shift if another device with the same letter is deleted. Fill in a manual tag in the popover to freeze the tags used in released documents/PDFs.

### 13.2 "Device tag" field in the part popover (src/03d + HTML)
- The `#popDeviceTagRow` row below the popover title: empty field = automatic (the placeholder shows the current automatic tag), type a tag then **Enter** / leave the field = save as a manual tag, **Esc** = cancel, the **Auto** button = remove the manual tag.
- `simideNormalizeDeviceTag` normalization: characters `A–Z 0–9 _ . + = -`, max. 24, a `-` prefix is added when missing (`k5` → `-k5`; `=A1+B2-K3` stays).
- `simideSetPartDeviceTag(part, raw)` records undo ("Device tag"), triggers `simideNotifySchematicChanged`, and reports devices that were renumbered (`displaced`) and manual-tag twins (`conflictWith`), which are shown in `#popDeviceTagHint` and a toast.
- Part duplication (D) and placement of custom part macros do **not** copy the manual tag — the copy immediately gets the next automatic tag.
- The input field uses `user-select:text` because the popover is `select-none` (WebKit/PyWebView).

---

## 14. Update 20 Nov 2026 (Request 26) — Scenario Test Runner, Logic Analyzer, Serial Plotter & RS485 Timing

### 14.1 Signal recorder (`src/04b`)
- `stepFirmwareSimulation` (src/04) calls `window.simideAfterSimStep(dt)` at the end of every step. This step records into `window.simideTrace` (max. 3,600 points per lane, changes only): MCU pins from `SimIdePinManager` (model outputs + part-driven inputs; label = firmware symbol, e.g. `PUMP_TRA (mcu1:26)`), all primitive fields of `simState.mega1/mega2`, live part attributes (`lit`, `running`, `coilEnergized`, `busActive`, …).
- `appendSerialLog` is wrapped: every Serial Monitor line enters the trace; lines in Arduino Serial Plotter format (`a:1,b:2`, `a=1 b=2`, `1 2 3`) become a `plot:<name>` lane.
- Time resolution = model step (1 s). Measured cost < 0.1 ms per step. CSV and **VCD** export (GTKWave / PulseView).

### 14.2 UART / RS485 timing (`src/04b`, idea 6)
- From the MCU firmware and the active node bridge: `SerialX.begin(baud, SERIAL_8N1, rx, tx)` (including `#define BAUD …` constants and SoftwareSerial), DE/RE pins (`#define RS485_DE_RE 4`, `DE_PIN`, `TX_EN`, …), the `digitalWrite(DE, HIGH) … LOW` window, `flush()` after the last write, `delayMicroseconds` around it, and the largest frame size (string literal / `char buf[N]` buffer).
- Calculations: bit/byte time (start + data + parity + stop), Modbus t1.5/t3.5 (fixed 750/1750 µs above 19200 baud), frame duration, and a µs DE/TX timeline per byte — without `flush()` truncated bytes are marked red.
- Check run: **ERC-BUS-001** (DE released without `flush()` after the last write → the last byte is lost), **ERC-BUS-002** (UART baud/format MCU ↔ bridge differ; only when each has exactly one non-USB UART), **ERC-BUS-003** (write to the RS485 port outside the DE window). Sample projects: mega1 Serial2 19200 ↔ ESP32-C3 Serial1 19200 (auto-direction module), mega2 Serial2 115200 ↔ ESP32 Serial2 115200 with DE/RE pin 4 + `flush()` → 0 messages.

### 14.3 Scenario test runner (`src/04c`, idea 1)
- **Format** (`projects/<node>/scenarios/<id>.json`): `{ id, name, target, duration, steps: [{ at, action: cut|restore|set|state|sim|serial, … }], expect: [{ within: [a,b], when: eventually|always|never|end, lane | all | any | serial | transition, op, value, severity }], golden? }`. Lanes: `mega1.<field>`, `pin:mcu1:26`, `signal:<FIRMWARE_SYMBOL>`, `part:<id>.<attr>`, `plot:<name>`.
- **Execution**: the simulation is paused, the model is *snapshotted*, 1 s steps are run quickly (the UI is not rendered during the scenario), then everything is restored (model, conductor flags, part attributes, `autoFlow`, `uptimeSec`, running status). Actions at `at = k` take effect from step k+1. Example: 30 s of simulation ≈ 20–35 ms.
- **Comparison with firmware**: `simideExtractStateMachines` reads `enum`, enum-typed variables, `switch/case` (including *fall-through*) and setter functions (`enterState(OverrideState s) { override_state = s; }`) into a transition graph. Every transition observed on a model field with the same name is compared; names with a shared enum prefix (`NORMAL` ≙ `OS_NORMAL`) are recognized. Results: `PASS`, `PASS*` (expectation passed but there are transitions not present in the firmware), `FAIL`, `GOLDEN-DIFF`, `ERROR`.
- **Scenario levels (universal)**: *generic* — generated for any project from wired firmware inputs, sensors (-B), UART links and sources (-G): open for 5–20 s, check no runtime errors, no *chattering* outputs (periodic outputs such as heartbeat are ignored), recovery (warning if latching); *draft* — one per firmware state machine + timeout constants/thresholds, reviewed and approved by the user; *approved* — saved in the project folder, can be given a **golden trace** (±1 s comparison).
- **Groundtank examples** (`assets/examples/groundtank/scenarios/`, index `assets/examples/index_scenarios.json`, active only when the required parts/symbols exist): sensor failure (US1), Mega-2 timeout (UART), flow collision (EMERGENCY), overheat (panel fan + ESP32 alarm). All pass; Mega-2 timeout has status `PASS*` because the model uses `FAIL_PASS` while the firmware uses `OS_FAIL_PASSIVE` (a real model deviation, deliberately shown).
- **Bridge**: `GET /sim/project/scenarios?folder=<node>` (only `projects/<folder>/scenarios/*.json`, single folder segment, `safe_join`, max. 200 files × 1 MiB). Saving goes through `/sim/save_disk_file`.

### 14.4 Analyzer tab
A new main tab, **Analyzer**: scenario list (project, example, generic, draft) + results (expectations, transitions vs firmware, golden trace, save / approve golden buttons), logic analyzer (live source or last scenario, 60–900 s window, lane selection, CSV/VCD), serial plotter, UART/RS485 timing table + frame timeline.

### 14.5 Limitations
The behavior model steps per 1 s and most of its logic represents the sample projects; for other firmware only the pins mapped by the model, part attributes, and Serial lines move. *Generic* scenarios still run for any project, but the depth of behavior testing depends on the model (see idea 5: real AVR emulation / "behavioral" label).

---

## 15. Update 20 Nov 2026 (Request 27) — Model State Machine Aligned with Firmware

### 15.1 Findings
- **The names `FAIL_PASS`, `A_RUN`, `B_RUN` were actually correct**: the firmware publishes state names via `overrideStateName()` (`OS_FAIL_PASSIVE` → "FAIL_PASS", `OS_A_RUNNING` → "A_RUN", …) and those names are what is sent to the dashboard. The "deviation" report in Request 26 for these names was a comparator *false positive*.
- **Behavior that really deviates** (model vs the firmware v22.12 `updateOverrideStateMachine()` / `handleFlowErrorTransferA/B()`): the model jumps `NORMAL → A_RUN` without the `TRY_A` phase; `EMERGENCY` and `FAIL_ALARM` never return to `NORMAL`; tank full during override → `NORMAL` (firmware: `FORCE_OFF`); pump state `FAIL` and the flow `NORM → TEST → FAIL` (firmware: `NORM → COOL → TEST → NORM/COOL`, permanent failure = `perm` + `NORM`).

### 15.2 Changes
- **Comparator (`src/04c`)**: `simideExtractStateMachines` reads name functions (`const char* xName(Enum s) { switch (s) { case X: return "name"; } }`) as aliases. Firmware-published names are mapped to enum values before transitions are compared.
- **Model (`src/04`)**: the per-pump flow machine follows `handleFlowErrorTransferA/B` (COOL for `PUMP_RETRY_COOLDOWN_MS`, TEST for `PUMP_TEST_DURATION_MS`, `PUMP_MAX_RETRY_COUNT`, no `FAIL` value). The override machine follows `updateOverrideStateMachine` (TRY_A/TRY_B: series relay one cycle, interlock, `VERIFY_FLOW_DELAY_MS` verification, `RETRY_COOLDOWN_MS` cooldown; A_RUN/B_RUN: flow lost `PUMP_RUNNING_LOST_MS`; full during override → FORCE_OFF; `EMERGENCY_CLEAR_MS`; `FAIL_ALARM_RETURN_MS`; FAIL_PASS does not override EMERGENCY/FAIL_ALARM). All times are read from the firmware via `simideModelParams` (`verifyFlowDelayS`, `retryCooldownS`, `flowCooldownS`, `pumpTestS`, `runningLostS`, `emergencyClearS`, `failAlarmReturnS`).
- **Performance (`src/03b`)**: new internal timers (`override_timer_s`, `fo_verify_s`, `fo_cooldown_s`, `flow_lost_s`, `emergency_clear_s`, `test_timer_*_s`, …) are added to `SIMIDE_RENDER_UNUSED_NODE_KEYS`. Without this the live signature changes every tick and the markup of all parts is rebuilt (A/B measured: 15–30 ms vs 9–10 ms; after the fix 2–5 ms). `simideCanvasRenderStats.inputsChanged` + QA R11.3 guard this.
- **Example scenarios**: 6 Groundtank examples — added *no flow pump A* (NORM→COOL 23 s → TEST 52 s → NORM+perm 72 s, pump B takes over) and *failover TRY_A→TRY_B→B_RUN* (100 s / 142 s / 153 s); *flow collision* now also checks EMERGENCY → NORMAL after 30 s. All `PASS` with no deviations from the firmware graph.

---
## 16. Update 21 Nov 2026 (Request 28) — EPLAN-style Schematic Pages, Phase 1 + Resume Protocol

### 16.1 Design decisions
- **Multi-page device representation = option A** (for Phase 2): each part will get `representations` (main/additional) with its own page, position and pin subset; device tag, simulation, BOM and netlist remain one device.
- **Page = a concept of the Schematic (IEC) view**. The Wiring view is the physical / panel layout (similar to EPLAN Pro Panel) containing all devices, so the simulation is not split per page.

### 16.2 Sheet frame and cross-references
- `schem.pageFrame` (per schematic, default A3 landscape 3360 × 2376 px = 8 px/mm, 10 columns × 6 rows A–F, origin −120/−120, zone 40 px, `show: true`). The frame is drawn by **one function** (`simideRenderPageFrameSvg`) on the canvas (SVG layer, behind the conductors), in the Paper viewport and in the PDF (1:1 parity). The viewport bounding box contains the frame, so the columns are printed in the same place.
- Cross-page interruption points now write **`-P1:SDA /2.6`** (device:pin + page.column of the counterpart), computed from the counterpart pin's coordinates (`simideXrefForPin`). Devices outside the frame use the nearest column.

### 16.3 Navigation
- **Double-click an interruption point** → the counterpart page is opened, its device is selected (cross-probe highlights the net), and the view is centered on the pin. **PageUp / PageDown** switch pages (only in the Schematic view, not while typing).
- **Check run messages** that have a device (partId or device tag) are clickable → the page + device are opened. Message normalization now preserves `partId`.
- **Page navigator** (Project → Schematic): ▲/▼ and drag to reorder, ⧉ duplicate a page (new devices without a manual tag → automatic tag; only conductors whose both ends are on that page are included), ≡ page description, Check run E/W badge per page, **Frame ON/OFF** and **PDF: all pages** buttons. All operations are recorded in undo and synchronized to `diagram.json` (`schemPages[].desc`, `pageFrame`).

### 16.4 Paper Layout and PDF
- Each viewport has a **page** dropdown (`vp.pageId`; empty = follows the active page). `buildViewportCapturedCanvasHtml(..., { pageId })` wraps the old builder with `simideWithSchemPage` (the routing cache is safe because the geometry key contains `activeSchemPageId`).
- The title block shows **PAGE x / N** in the Schematic view (HTML and PDF).
- **PDF: all pages** (`simideExportAllPagesPdf`): each root page is plotted through the active layout (`lay.__plotPageId`, the Schematic view mode is set temporarily without re-rendering the screen), then `simidePdfAssemble` assembles them into one PDF with one bookmark per page (UTF-16 title). Saving uses `simideSavePdfBytes` (bridge → browser save dialog → download), also used by the single-page export.

### 16.5 Resume protocol (applies to all agents)
`CLAUDE.md` (loaded automatically by Claude Code), `AGENTS.md` (other agents), the skills and the log header contain the **RESUME PROTOCOL**: after an interruption (usage limit, dropped session, summarized context, "continue"), the agent reads `SIMIDE_WORK_CHECKPOINT.md`, re-verifies the real state of the last task (files, tests, bundle/index, Drive, write-back), finishes it first, and only then continues. QA S5.6 guards the presence of this rule. This protocol was already used when the Request 28 session was interrupted: re-verifying task 6 found that two "failures" were bugs in the test script, not in the feature.

### 16.6 Not yet included (next phases)
Device representation + contact image (Phase 2), named potentials, device/potential navigator, automatic report pages including the MCU I/O overview (Phase 3), the `=Function+Location` structure, page types, revisions (Phase 4). Per-page frames (a different format per page) do not exist yet: `pageFrame` applies to one schematic.

---

## 17. Update 21 Nov 2026 (Request 29) — Schematic Tree (T1–T3)

### 17.1 Problem and principle
One canvas may have many pages, but a project consists of several nodes (each one canvas) and the Schematic panel only shows the pages of the open canvas. The tree is a **view** on top of existing data (`workspace_tree.json`, `diagram.json`, `sub_*.json`); only the user's choices are stored. The simulation is not split; pages remain a concept of the Schematic (IEC) view.

### 17.2 Model and configuration
- Nodes: **Group** (organization only) → **Node** → **Page** and **Sub-assembly** (a branch under the node, clicking opens the sub-assembly view).
- The `projectTree.schematic_tree` configuration (stored in `projects/workspace_tree.json` via `/sim/tree/save_state`, returned by `/sim/tree/state`): `{ version: 1, page_numbering: "project"|"node", groups: [{ id: "grp_N", name, expanded, children: [nodeId…] }], root: [groupId|nodeId…], open: { nodeId: bool, "nodeId/subId": bool } }`. `simideNormalizeTreeConfig` guarantees every node appears exactly once, unknown ids are dropped, groups are unique; without a configuration the tree is built automatically (all nodes at the root, current order), so old projects show immediately.
- The **bridge** validates (`_sanitize_schematic_tree`): max. 100 groups, 500 children per group, 700 root entries, 2000 `open` keys, names ≤ 60 characters without `<>`/control characters, ids matching the pattern, other shapes dropped; non-object → 400.
- The **index** (`simideIndexNode`, pure): pages from `schemPages` (without it, one implicit page), device count per page (parts with an unknown page go to the first page), device tags for search, sub-assemblies. The active node is read from the live schematic; other nodes from `diagram_content` + `sub_files_content` (parsed once per content, without changing the data).
- **Check run badges**: active node = full Check run per page; other nodes = only the *design check* (ERC-CON/PWR/DRC/TAG, `simideDesignCheckRule`) — the tooltip says so.

### 17.3 Project-wide page numbering
Numbers are computed sequentially following the tree order (groups first according to their position, then nodes, then pages); the `node` mode restarts per node. `simideDisplayPageNumber` / `simideDisplayPageInfo` are used by the `/page.column` cross-references, frame labels, title block and PDF titles (`PAGE x/N`, N = project total). Only the root schematic of the active node uses the project number; sub-assembly canvases stay local.
**Honest note:** conductors never cross nodes (each node = one schematic), so "cross-node cross-references" means project-wide numbering; logical links between nodes (UART / RS485 Mega ↔ ESP32) are not modelled yet.

### 17.4 Export per scope (project / group / node)
- **PDF** (`simideExportTreePdf(scope)`): each node in the scope is loaded temporarily, its pages are plotted through that node's active layout (`simidePlotActiveNodePages`), then assembled into one PDF with **nested bookmarks** `group > node > page` (`simidePdfAssemble` accepts `page.path`; a group title jumps to its first page). The node, active page, view mode and canvas space are restored.
- **BOM** (`simideExportTreeBom(scope)`): BOM of all pages + sub-assemblies of each node; the Assembly column = `node name` or `node name / sub-assembly tag`.
- Buttons in the tree: group/node rows (PDF, BOM) and the toolbar (PDF all, BOM all). KiCad/SPICE netlists remain per active node.

### 17.5 UI
Project → Schematic: a "Schematic Tree — project" card above the active canvas's page card. Toolbar: search (name, page title/description, device tag), + Group, Expand, Collapse, Pages: project|node, PDF all, BOM all. Rows: expand/collapse chevron, type badge (GRP/NODE/P./SUB), page/device count, E/W. Clicking a page = open node + page; clicking a node = open node; drag a node into a group / before another node / into the root area; drag a group to reorder.

### 17.6 Not yet included
Reordering pages of an inactive node via the tree (use ▲▼ in the page card after opening the node); moving pages between nodes; per-group netlist; Phase 1B (print/PDF directly from a page) and Phase 2 (multi-page device representation).

---

## 18. Update 21 Nov 2026 (Request 30) — Phase 1B: Page = Sheet

### 18.1 Problem
Printing one schematic page had to go through Paper Layout + viewport: an extra step, the viewport scale adapted to the content (`fitScale` with margin and a limit of 1.3), the title block had two implementations (screen HTML and PDF text) that could differ, and "PDF: all pages" failed when no layout existed yet. The default title block in the core code also contained sample project data (project name, drafter name, revision), violating the universal rule.

### 18.2 Single-source title block
- Project data `projectTree.title_block = { project, drawn_by, revision }` (stored via `/sim/tree/save_state`, validated by the bridge `_sanitize_title_block`: only 3 keys, no control characters/`<>`, ≤ 80 characters; returned by `/sim/tree/state`). Before it was ever saved, values are taken from the first layout that still carries `projectTitle/drawnBy/revision` (old projects look unchanged). `simideEditTitleBlock` ("Title block" button in the page navigator and ✏️ in Paper Layout) saves the project data and removes the per-layout copies, so all sheets are the same.
- The pure cells `simideTitleBlockCells(ctx)` (grid of 4 columns × 3 rows: PROJECT, DATE / PAGE TITLE or DRAWING, NODE / DRAWN BY, REV, FORMAT, PAGE or SHEET) and a single drawer `simideTitleBlockGroup/Svg`. Used by: the page frame on the canvas (`simideRenderPageFrameSvg`, replacing the single-line label), the Paper Layout on-screen title block (`#layoutIsoTitleBlock`, SVG + ✏️ button), and the PDF (the same SVG vectorized by `renderSvgXmlStringToSheetBox`). Long values shrink first (down to 62 %) before being truncated with "...".
- One title block per sheet: a viewport in a layout that has its own title block draws the frame **without** a title block (`frameTitleBlock: false`); a layout without a title block shows the page title block.
- The sample defaults were removed from `getDefaultCadLayouts`, `addNewCadLayout`, `getDefaultProjectTreeState`, the prompt and the PDF fallback (QA S2.4). The texts "STATUS: VERIFIED 100% VECTOR PLOT" and "SIMIDE ECAD ENGINE" were removed from the title block (not sheet information; "verified" could be read as an approval).

### 18.3 Page sheet (without a layout)
- `buildViewportCapturedCanvasHtml(..., { fitFrame: true })`: page frame box = bbox, scale = min(boxWidth/frameWidth, boxHeight/frameHeight), without margin and without the 1.3 limit → **fixed scale** frame→paper.
- The synthetic `__sheet` layout (`pageSheetLayout`): paper = frame format (A3 landscape), white plot style, no dashed frame/viewport/layout title block; content = the page frame at a 5 mm safe print margin (A3: frame 405.9 mm wide). The same PDF writer (`buildTrueVectorPdfBytesFromLayoutDom`), the viewport content is split into `plotCaptureInto` and shared.
- API: `simidePlotPageSheets(pageIds)`, `simideExportPagePdf(pageId | [ids] | "all")`, `simidePrintPages(pageIds)` (DOM printing like "Print layout sheet": one `<section>` per page, `@page` = paper size, print CSS `body.simide-printing-sheets`, cleaned up on `afterprint` / `simideClearPrintSheets`), `simideCreateLayoutFromPage(pageId)` (new layout: one viewport locked to the page, `fitFrame`, no layout title block; switches to the Schematic view).
- "PDF: all pages" (navigator) and the project/group/node tree PDF (src/03h) now use page sheets; the old path remains available via `{ via: "layout" }` (the "PDF via layout" button).
- Page navigator UI: a "Sheet: PDF · Print · → Layout" row on each page card; toolbar: Frame, Title block, PDF: all pages, Print all, PDF via layout.

### 18.4 Limitations
Printing uses the browser / desktop print dialog (`window.print()`, same as the existing layout printing); not yet tested in the desktop app (pywebview). The 5 mm margin is fixed (cannot be configured yet). Page sheets are always the white plot style. Layout viewports still follow the canvas view mode (Wiring/Schematic).

---

## 19. Update 21 Nov 2026 (Request 31) — Title block editor

### 19.1 Request
The user wants to change the title block in a simple way: create rectangles of various sizes, then place plain text and attribute text (whose values are editable) inside them with a given alignment. User decisions: a dialog editor; mouse + property panel; built-in + self-made attributes; one template per project.

### 19.2 Model
- `projectTree.title_block_template = { version: 1, w, h (mm), items, attributes }`, items `rect` (x, y, w, h, lw), `text` (fixed text), `attr` (attribute key); text: `size` (height in mm), `align` left|center|right, `valign` top|middle|bottom, `bold`, `color` normal|muted|accent. `attributes` = user-made attributes `{ key, label }`; their values are in `projectTree.title_block.extra`.
- Built-in attributes (automatic per sheet): project, drawing (page/drawing title + description), description, node, drawn_by, revision, date, format, page (x / N or sheet). Values are taken from the src/03g cells (`simideTitleBlockValuesFromCells`), so there is one context for all sheets.
- The built-in template = the Request 30 title block (180 × 30 mm, 4 × 3 cells), so projects without a template look unchanged on the canvas and in the sheet PDF.
- The bridge `_sanitize_title_block_template` (same rules as `simideNormalizeTitleBlockTemplate`): size 20–400 × 5–280 mm, ≤ 200 items, position/size clamped to the block, enums checked, unique ids, ≤ 20 custom attributes (key `^[a-z][a-z0-9_]{0,31}$`, not a built-in name); `extra` ≤ 20 values, 80 characters.

### 19.3 Renderer
`simideRenderTitleBlockTemplate(tpl, values, { x, y, w, h, plotStyle })` → `<g data-simide-layer="title-block">`; attribute text carries `data-tb-key`. Text position: anchor start/middle/end inside the box (padding ≤ 1.2 mm), baseline top/middle/bottom; long values shrink down to 62 % and are then truncated with "...". Page frame: size = template mm × 8 units/mm (`simideTitleBlockRect(frame, pad, pad, tpl)`), bottom right inside the zone. Paper Layout (screen + PDF): the template at its real mm size on that paper (A3: 180 × 30 mm = 600 × 100 px; previously 450 × 108 px).

### 19.4 Editor (`simideOpenTitleBlockEditor`)
Opened from the "Title block" button (page navigator) and the ✏️ Paper Layout title block. Select (V) / Rectangle (R) / Text (T) / Attribute (A) tools; drag = draw a new box (1 mm snap, Alt = 0.1 mm); clicking Text/Attribute inside a rectangle = the item fills that rectangle; drag an item = move, drag a corner = resize; arrows = nudge 1 mm (Shift 5 mm); Delete; Duplicate; Undo (Ctrl/Cmd+Z, the editor's own history); Reset to default; block size W × H mm. Right panel: item properties (X/Y/W/H, text or attribute, letter height, alignment, style) and attribute values (Project, Drawn by, Revision, layout drawing title when opened from a layout, custom attributes + add/delete). The preview uses the active sheet's values. Save → the template + values are stored once (bridge) and all sheets are redrawn; Cancel/Esc changes nothing. While the editor is open, keyboard keys are not forwarded to the canvas.

---

## 20. Update 21 Nov 2026 (Request 32) — Title block template library + Pick filter

### 20.1 Global library
- Folder `assets/title_blocks/` in the SimIDE folder (synced with Drive), one `<nama>.json` file = `{ version, name, template }`, shared by all projects.
- Bridge: `GET /sim/title_blocks` (list: file, name, w, h, items, attributes, modified), `GET /sim/title_blocks/get?file=`, `POST /sim/title_blocks/save { name, template, overwrite }` (name → safe file `[A-Za-z0-9_-]`, template validated by `_sanitize_title_block_template`, atomic write + `.bak`, an existing name → 409 unless `overwrite`), `POST /sim/title_blocks/delete { file }`. The file must match `^[A-Za-z0-9][A-Za-z0-9_-]{0,59}\.json$` + `safe_join`; max. 512 KB per file. All via token.
- Editor: **Save as…** (name; confirmation when overwriting), **Load…** (list with Load / Delete; Load fills the editor, only takes effect for the project after Save; Delete asks for confirmation because it applies to all projects). The template only carries the shape and the custom attribute definitions; attribute values remain the project's.

### 20.2 Pick filter and stacked items
- Toolbar **Pick: All · Rect · Text · Attr**: with Rect, a click only selects a rectangle even if covered by text/attributes (the built-in cell lines can now be changed); Text/Attr only select their own type. Changing the filter cancels a selection that is not of that type.
- Clicking again on the selected item without moving = select the next item beneath it (`simideTitleBlockHitTestAll`, order: text/attribute, smallest box, topmost), so the outer title block line can be selected. Drag still moves.

---

## 21. Update 21 Nov 2026 (Request 33) — Title block properties popup

User: filling in custom attribute values like iProperties in Autodesk Inventor (a two-column popup: attribute name | value).
- `simideOpenTitleBlockProperties({ layout?, attributes?, onSaved? })` (src/03i): a two-column **Attribute | Value** table. Editable: Project, Drawn by, Revision, layout drawing title (when opened from Paper Layout) and all custom attributes. Read-only (gray): page/drawing title, node, date, paper format, page x / N. **OK** / Enter saves once (`simideSetProjectTitleBlock`, bridge) and redraws all sheets; **Cancel** / Esc changes nothing. Keyboard keys are captured on `window` (capture phase) so they do not reach the editor or the canvas.
- Entry points: the **Properties** button in the page navigator; **double-click the title block** in the canvas page frame (the click point is computed from `#schematicPlane`, not over a part) and in Paper Layout; the **Fill values… (Properties)** button in the title block editor.
- The title block editor now only manages the shape + attribute definitions (label, add, delete); values are only filled in the popup (one place). When the editor is saved, attribute values whose definition was deleted are dropped too.

---

## 22. Update 22 Nov 2026 (Request 35, Package A) — Page = sheet, safe persistence

Basis: `logs_sim_archive/_prev_20261128h_Request__Request-Sheet Terpadu, Persistensi Aman, Net Persisten, Konsolidasi Arsitektur.md` (Package A) with user corrections: **a Schematic page is a sheet** (no separate Sheet mode), a **Pages | Wiring** toggle (option A), the canvas stays with a paper-view option, Paper Layout is removed and **all layouts are converted into pages**.

### 22.1 Safe persistence (A1)
- Bridge: `diagram.json`, `sub_*.json` and the `/sim/save_disk_file` target are written **atomically** (`_write_text_safely`: temp + fsync + `os.replace`) with **rotating `.bak`, `.bak2`, `.bak3`** (only when the old file is valid JSON). `.ino`/`.ini`/`.toml` are atomic without backup.
- `_prepare_diagram_save`: **400** if not an object with `parts`+`connections` or > 32 MiB; **409 newer_schema** if the file on disk has a newer schema than `SIMIDE_DIAGRAM_SCHEMA` (2) — also with `force`; **409 conflict** if `base_rev` ≠ the `rev` on disk (without `force`); **409 suspicious** if parts drop by > 50 % from ≥ 5 (without `force`). Successful save: `rev` = disk rev + 1, returned as `saved_rev`; `/sim/tree/state` gives `diagram_rev` per node. Requests without `base_rev` (old clients) are accepted. Stale temp files (> 1 hour) are removed at start. The Drive duplicate healer still does not touch `projects/` and `server_workspace/`.
- Client (`simidePostDiagramSave`, src/04): sends `base_rev` from `simState.diagramRevs[nodeId]` — **outside the schematic**, because an undo snapshot would restore an old rev (a false-conflict bug found during testing). The `simideShowSaveProblem` dialog: conflict → **Reload from disk / Overwrite with mine / Save mine as a copy** (`diagram.conflict-<time>.json`); suspicious → Cancel / Save anyway; newer_schema → the node opens **read-only** (banner/toast, save rejected on the client).
- The serializer stores `schema_version`, `pageFrame` (previously **lost after reload**, bug P28), `namedViews`, `legacy_layouts` and **all unknown root keys** (`__extraRoot`), so the file loses no data when passing through this build. Layout is no longer written.

### 22.2 Page model v2 + migration (A2)
- `diagram.json` `schema_version: 2`. `schemPages[i].sheet` (optional; A4–A0 or custom 100–5000 mm, orientation), `schemPages[i].viewports[]` (mm relative to the frame), `namedViews[]`, `legacy_layouts`. The project's default paper is `projectTree.sheet_format` (bridge `_sanitize_sheet_format`).
- The page frame is computed from the effective paper at 8 units/mm: **A3 landscape fixed at 10 × 6** (3360 × 2376), other sizes: columns ≈ width/42 mm, rows ≈ height/50 mm (min. 4 × 3). Priority: page paper > explicit `pageFrame` > project default > A3. Everything that uses `simidePageFrameOf` (frame, `/page.column` xref, title block, PDF, print) follows the active/plotted page.
- `simideMigrateDiagram` (pure, chained, idempotent, does not delete unknown data): v1 → v2 turns **every Paper Layout into a `lay_<n>` page** (title = the layout's drawing title, paper = the layout size; Letter/Tabloid as custom mm), layout viewports → page viewports (position px → mm, main/sub source, `content: all`, Wiring mode; a viewport locked to a page → Schematic mode with `pageId`), the old layouts are kept in `legacy_layouts` (unused, for two releases). Layouts that exist only in the browser are also converted when the node loads. The old title block stays readable from `legacy_layouts`.

### 22.3 Viewports on the page (A3/A4)
- The `#schematicViewportLayer` layer sits below the parts in the **Pages** view (root schematic only), rebuilt only on structural renders (wrapper around `renderSchematicCanvas`, cached per content) — never per tick (R22.7).
- Content: **Whole view**, **Selected devices** (only those devices + the conductors between them, `onlyPartIds`), **Named view**; Wiring or Schematic model; main or sub-assembly source. A static drawing, contains no devices (does not affect device tags, BOM, netlist, Check run).
- Editing: **+ Viewport** (drag a box on the page → dialog), click to select, drag the title to move (1 mm snap), orange corner to resize, Delete, properties dialog (double-click in Pages opens the source in Wiring and centres it), undo/redo via `pushSchematicHistory`.
- **Named views** (the **Views** button beside the toggle): Save view (visible area), Save view from selection (selected devices), Go / Rename / Delete.
- PDF (`simideExportPagePdf`, "PDF: all pages", PDF tree) uses each page's paper (A3 + A2 in one PDF) and draws viewports with the same part renderer; printing uses a named `@page` per size (`page: simide_<w>x<h>`). Not yet tested in PyWebView.

### 22.4 UI
Toggle **📄 Pages | 🔌 Wiring**; a **Wiring (physical layout)** row per node in the Schematic Tree; page navigator: Title block, Properties, PDF: all pages, Print all, **+ Viewport**, **Views**, **Sheet: <default>**, **Paper look ON/OFF**; each page card: paper choice (Default / A4–A0 / ⟂ portrait / Custom…), PDF, Print. The Layout tab, bottom layout bar and paper space are hidden / redirected (`switchCanvasSpaceMode("paper")` stays in the model). The old Paper Space code in src/06 has not been removed yet (to be cleaned up in Package C3).

### 22.5 Not included
A5 (Groundtank cluster profile from the bridge), viewport scales other than Fit (the Wiring scale ≈ 3.8 units/mm is only an estimate), Check run for viewports that overwrite parts, migration of the `node_project.simide.json` master bundle, print tests in PyWebView.

## 23. Update 22 November 2026 (Request 36) — Manual Save button
The old autosave keeps running (the `saveAllNodeJsonFiles` function is called after edits). As a complement: a **Save** button beside **Views** (top right of the canvas) and the **Ctrl/Cmd+S** shortcut (`simideSaveNow`, prevents the browser's "save page"). Indicator: **Saved** (green) / **Save •** (yellow, there are changes not yet in `diagram.json`) / **Read-only**. Per-node status in `simState.diagramDirty`: set by every `pushSchematicHistory` (wrapper in src/03j), cleared only by a successful save (`simidePostDiagramSave`); a failed save (bridge not connected, conflict, rejected) leaves it set. Viewport/page edits that do not trigger autosave are now visible as **Save •**.

## 24. Update 22 November 2026 (Request 37) — Missing parts in Wiring mode (sub-assembly)
**Symptom:** in the "Operator Station" sub-assembly (and Pump Contactors) in Wiring mode, pushbuttons, pilot lamps (LED), resistors and buzzers appear only as pins; relay modules have no relay drawing. **Not a P35 regression** (same in version P34). **Root cause:** in 1:1 pin mode (`isWokwiDirectPart`) the src/03b renderer calls `renderWokwiElementPure1To1(tag, …, "")` without a fallback drawing, so only a `<wokwi-*>` web element is produced; the Wokwi library is never loaded (SimIDE is 100 % offline), so that element is empty. 38 parts affected (10 pushbuttons, 10 LEDs, 10 resistors, 2 buzzers, 6 relays in mega1 + mega2).
**Fix:** offline SVG drawings `renderOfflinePushbuttonSvg` (including 6 mm), `renderOfflineLedSvg` (on/off, colour), `renderOfflineBuzzerSvg` (sounding), `renderOfflineResistorSvg` (colour bands from the value), `renderOfflineRelayKs2eSvg`, sized exactly to `WOKWI_DIRECT_NATURAL_SIZES` with the leg tips at the `WOKWI_NATIVE_PIN_INFO` coordinates (wires stay exactly on the pin); used in 1:1 pin mode and card mode. Guarded by QA S2.5 (no empty fallback) and R23.1 (all parts of all nodes + sub-assemblies are drawn in Wiring). Remaining: the RTC DS1307 card in the "bbox" pin placement mode has no fallback drawing yet.

## 25. Update 22 November 2026 (Request 38) — Move + resize page frame, annotative text
- **Model:** `schemPages[i].frameAdjust {dx, dy, scale}` (absent = identity). `simidePageFrameOf` → `originX/Y + dx/dy`, `width/height/zone × scale`, `scale`, `mmScale` (8 units/mm × scale). Normalisation `simideNormalizeFrameAdjust` (dx/dy ±50000, scale 0.2–5, 4 decimals).
- **Principle:** the frame ALWAYS fills the paper. Changing the frame actually changes the drawing scale on paper (1/scale). The frame, zones and title block (fixed mm via `mmScale`) are uniform on every page.
- **Annotative text:** drawing text = size × scale on the canvas plane → same size on paper. SVG strings: `simideScaleSvgText` (03j, pure; used by the `opts.textScale` capture and PDF part/pin in src/06). DOM: `simideApplyTextScale(root, k)` + `simideCanvasTextScale()` (called after a full render, conductor render 03c and part patch 03b); the original size is in `data-fs0`; frame, title block, viewports and handles are skipped.
- **UI (03j):** `#schematicFrameHandleLayer` layer (z 27): drag tab "⠿ Frame · print N%", Fit, Reset, proportional resize box. API: `simideSetFrameAdjust`, `simideResetFrame`, `simideFitFrameToContent`. Undo history on the first movement.
- **Output:** viewport `simideViewportPlaneRect(fr, vp, scale)`; page PDF and print (`data-text-scale` per sheet) use the page scale. QA: Node `test_sheets_viewports.js` (+2), runtime R24.1.

## 26. Update 25 November 2026 (Request 48) — Audit: external project saving, viewport Properties, page background colour
- **Bridge:** `save_disk_file` (targets `projects/…`, `server_workspace/…`, `exports_pdf/…`) and `/sim/project/scenarios` are rooted at `get_active_project_dir()`; top-level `*.json` (library) stays in `SIMIDE_BASE_DIR`; `/sim/project/load` searches the active project and then the installation. `is_simide_project_folder()` guards `switch_active_project` (Open) — a folder without the marker is rejected with 400 and no side effects.
- **Viewport (03j):** `simideOpenViewportProperties(id)` from ⚙ (`data-vp-props`) or `contextmenu`; `simideOpenViewportDialog(id, geom, draft)` — `draft` is used when Source is changed (UX-1); an empty device choice is blocked (`[data-vp-msg]`). Viewport `background: "white"|"page"`.
- **Page background (03j, pure):** `simideNormalizePageBackground`, `simidePageBackgroundRgb`, `simidePageBackgroundIsDark`, `SIMIDE_PAGE_BG_PRESETS`; DOM: `simidePageBackgroundOf/Html`, `simideSetPageBackground(pageId, color, {allPages})`, `simideOpenPageBackgroundDialog`. Canvas: `[data-page-bg]` div in `#schematicViewportLayer`; PDF: `emitSheetBox` the size of the frame before `plotCaptureInto`; print: the same div in the `page-viewports` layer.
- **Frame/title block colour (03g/03i/03c):** `simideRenderPageFrameSvg(schem, style, {canvas:true})` chooses the style from the background (light → `white`, dark → `blueprint`) or Paper look (canvas), and passes `fill` to `simideRenderTitleBlockTemplate`.
- **QA:** bridge +1 (49), Node +1, runtime R29.1.

## 27. Update 25 November 2026 (Request 49) — IEC standard text, drawings for all parts, automatic Help sync
- **IEC 61082 / ISO 3098 text:** text height = capital letter height (~0.72 em). `window.SIMIDE_IEC_SYMBOL` (src/02): 4 mm grid (32 units), 2 mm lead, header 56, `textPin` 28 (2.5 mm), `textTag` 39 (3.5 mm), `textName` 28, `textMin` 20 (1.8 mm). `buildBoundarySpec` computes the symbol box from the pin count, label length and tag + function name (`getIecDesignatorForPart`); top/bottom pin labels are rotated. `renderIecSchematicSymbolSvg` (03b): the pictogram is lines only (no runtime status text), generic blocks are not scaled. The interruption point flag (03e) is 2.5 mm, its box follows the frame scale. Frame zone labels are 2.5 mm (03g). Title block: minimum em 2.6 mm (capitals ≥ 1.8 mm after the print margin). Page PDF/print: text scale = frame scale ÷ 5 mm fit margin (06); interruption point flags now also follow the annotative scale in PDF.
- **Page fit check:** `simidePageFitIssues(pageId)` (03j) → symbols outside the drawing area / overlapping the title block / overlapping each other; the frame tab shows `⚠ N`.
- **Part drawings:** 39 parts previously had only pins (empty `<wokwi-*>` element) + Uno/Nano/Pico used the Mega drawing. Now `src/02b` (see the module table); the `WOKWI_NATIVE_PIN_INFO` / `WOKWI_DIRECT_NATURAL_SIZES` tables for 38 parts = original Wokwi pinInfo/size (0 difference). KS2E keeps the P37 drawing. Licence: `assets/vendor/wokwi-elements/` (VENDOR.json + LICENSE). The IEC symbol no longer crashes without node state (`activeNode || {}`).
- **Help:** the catalogue = the entire part library (`simideHardwareCatalogKeys` from `PART_CATALOG_SPECS` + pin table, `simide-x` aliases merged), `simideHwPartSource(key)` single source for size/pins, cards use the real part markup (including status cards), the Mega label hack removed, code examples generated from the part pins when there is no curated example.
- **QA:** R28.2 tightened (automatic sync: a new test part appears in Help immediately), new R29.2 (drawing + symbol for every part, IEC constants, no PDF text below 1.8 mm), Node title block (+minimum).

## 28. Update 25 November 2026 (Request 50) — Schematic symbol text rules
- **Rules (see `docs/CAD_LAYOUT_AND_SUBASSEMBLY.md` "SCHEMATIC SYMBOL TEXT RULES" and skill rule 13):** no text overlaps other text / a part drawing; everything inside the box; the box is computed from the text.
- **Implementation:** `buildBoundarySpec` (02) adds a minimum centre area `SIMIDE_IEC_SYMBOL.centerMinW` (160 = 20 mm) × `centerMinH` (96 = 12 mm), `centerGap` 160; `simideMeasureSvgFragment` (03b, hidden SVG + cache per markup) measures the pictogram, then `renderIecSchematicSymbolSvg` scales it (0.25–2.6) and centres it in the free area (`data-iec-pictogram`). Without a DOM (Node tests) the old scale is used. The ultrasonic symbol no longer crashes without live data.
- **QA:** R29.3 measures each text's glyph box (the text box minus 18 % of the font size on each side) against other text, the pictogram and the symbol box — 48 instances + 131 library types: 0 violations (the earlier code: 6 symbols with text over the drawing + 2 crashes).

## 29. Update 25 November 2026 (Request 51) — Project folder holds user files only; schematic Auto-Arrange
- **Project folder (EPLAN style):** a project = any folder that holds only user files. Default `<SimIDE>/projects` (`default_project_dir()`); the installation folder is never a project (`_normalize_project_root`). Flat structure: `workspace_tree.json`, `cluster_profile.json`, `simide.project.json`, node folders, `server_workspace/`, `exports_pdf/`, `logs_sim/`. Old projects `<P>/projects/workspace_tree.json` still open (`project_is_nested`).
- **Paths:** the UI still uses logical paths (`projects/<node>/…`, `server_workspace/…`, `exports_pdf/…`, `logs_sim/…`); the bridge maps them via `resolve_project_rel()`, `project_nodes_dir()`, `project_data_dir(sub)`. The dashboard runner, dashboard static files, PDF saving, simulation logs (+ `logs_sim/archive`), node file selection and temporary file cleanup follow the active project. Node names in `SIMIDE_RESERVED_NODE_NAMES` are reserved (`_safe_node_dir` → `<name>_node`).
- **Recent Projects:** only folders that still exist; the default project is always offered first. Bridge tests and QA use a temporary `SIMIDE_USER_CONFIG_DIR` (do not touch the user's `~/.simide`).
- **Schematic Auto-Arrange (03c):** `simideWidenSchematicCorridors(schem, cfg)` widens every clean column/row gap on the active page until it fits the conductors crossing it (2 × partClearance + (n + 1) × wireSpacing, 4 mm grid; locked parts are not moved), then if any part is outside the frame `simideFitFrameToContent(null, { noHistory: true })` (03j). Cause: the larger IEC symbols of P49/P50, old placement spacing → emergency routes cut through parts.
- **QA:** R30.1 (runtime) + `test_project_folder_holds_user_files_only` (bridge).

## 30. Update 25 November 2026 (Request 52) — IEC conductor routing, Conductor Style, canvas = print
- **Rules:** `docs/CAD_LAYOUT_AND_SUBASSEMBLY.md` "IEC CONDUCTOR ROUTING RULES" (skill rule 15).
- **Schematic Auto-Arrange pipeline (03c `arrangeSchematicWiresAndParts`):** initial position → overlap solver (02, grid step) → 4 mm grid snap → `simideWidenSchematicCorridors` → router → space needs (`channelNeeds` from channels, fan-in and `simideGapCongestionNeeds`) → insert space + re-route (≤ 12×) → Fit frame.
- **Router passes (end of `computeAllArrangedWirePolylines`, schematic mode):** de-stack (full spacing) → `simideChannelRoutePass` → `simideFanInTrackPass` → `simideStraightenRouteJogs` → `simideRepairSpacingViolations` → `simideAvoidFourWayJunctions` (when the style does not allow 4-way). The router cache key includes the 4-way rule.
- **Conductor Style:** `SIMIDE_CONDUCTOR_STYLE_IEC`, `simideConductorStyle()`, `simideSetConductorStyle()`, `simideOpenConductorStyleDialog()` (⋮ menu `#menuBtnConductorStyle`), root `conductorStyle` in `diagram.json` (04). The old "Jump bridges" box follows the style (changing it → Custom).
- **Canvas = print:** `simideCanvasPlotStyle()` ("white" when Paper look / light background) is used for symbols (03b), conductors + junction dots (`simideConductorStroke`, 03c and PDF 06), frame and flags; the canvas structure signature includes the style + palette.
- **QA:** R30.2.

## 31. Update 25 November 2026 (Request 53) — Conductor route lock
- **Model:** `conn[4].schemLocked` (schematic) / `conn[4].locked` (wiring); `isConductorLocked`, `setConductorLocked(idx, on)` (freezes the displayed polyline as a custom route), `toggleSelectedConductorLock`, `syncWirePopoverLockUi` (03c); button `#btnToggleWireLock` in the conductor popup (03d); icon `[data-wire-locked]` on the canvas.
- **Auto-Arrange:** locked routes are not deleted / rewritten; parts at their ends are pinned via `simState._arrangePinnedParts` (read by `isSchematicPartLocked`, only during Auto-Arrange); the P52 router passes receive `cfg.fixed` (indices of conductors with a custom route) and those routes are restored after the pass.
- **Persistence (04):** `simideSerializeConnMeta` saves `schemCustomRoute` + `schemWaypoints`, `customRoute`, `schemLocked`, `locked`, `schemDisplay` (previously only id/label/role/cut).
- **QA:** R30.3.

## 32. Update 25 November 2026 (Request 54) — Interruption point labels free of conductors
- `simideInterruptionFlagRects(schem)` (03e): the box of every label (connecting line + flag) on the active page, same geometry as `renderSchematicTargetPortFlagsSvg`.
- Router (03c): label boxes go into `partBoxes` with `flag: true` (2-unit pad in collision checks and passes), `deviceBoxes` (without labels) for space needs; the repair pass counts segments under a label (except a straight leg from that label's own pin) and tries exact positions past the label end; `simideGapCongestionNeeds` includes the label length; a label hitting a device → space need. Router cache key: 4-way rule, conductor display mode, frame scale.
- Auto-Arrange: space needs are all applied per iteration (largest per device+axis, from the far side); `fitFrame` → route → give space repeated ≤ 3× (annotative labels grow after Fit); position reset + grid snap only for active-page parts.
- QA: R30.4.
## 33. Update 25 Nov 2026 (Request 55) — Labeled pins + bridge backlog
- A conductor from a pin that also has an interruption point label exits in line through the label (pin → label → conductor) and turns after the end of the label: `simideIsLabelPinPoint(p, flagRect)` (03c) is used by the repair pass; a label can be a gap side in `simideGapCongestionNeeds`.
- Bridge: `ThreadingHTTPServer.request_queue_size = 128` (all SimIDE servers) — a page loads ±25 scripts in parallel; a backlog of 5 caused connections to be reset and the app to load half-way.

## 34. Update 25 Nov 2026 (Request 56) — Sub-assembly page = page
- 03j `rootSchem()` = the displayed page (a sub-assembly is open when it has `schemPages`); page layers (Paper look, background, viewport, frame handles, annotative scale) are no longer switched off in a sub-assembly.
- 03h: the sub-assembly index carries `pages`; `buildModel` numbers `<node>|sub:<id>|<page>` after the node pages (`subs[].num`, `subs[].pages`); `simideDisplayPageNumber/Info` recognize a sub-assembly schematic through its parent part; the SUB row shows P.n; `simideExportTreePdf` adds sub-assembly pages.
- 02 `simideNameSubAssemblyPages(host)`: default title → sub-assembly name. 06 `simidePlotPageSheets(ids, { schematic })`. 03e Pages bar uses `simideDisplayPageInfo`.
- QA: R30.5.

## 35. Update 25 Nov 2026 (Request 59) — Native macOS title bar (SimIDE.app)
- On macOS the desktop window is an Objective-C/WKWebView app built by `simide_desktop.py` (`build_and_launch_macos_simide_app_bundle`), not PyWebView. Window: `NSWindowStyleMaskFullSizeContentView`, `titlebarAppearsTransparent`, `NSWindowTitleHidden`; `pushTitlebarMetrics` → `window.simideNativeTitlebar({ traffic_lights_width_px, titlebar_height_px, fullscreen })` (on load finish, resize, fullscreen); `WKScriptMessageHandler` `simideWindow`: `drag` (`performWindowDragWithEvent`), `zoom` (follows `AppleActionOnDoubleClick`), `minimize`, `close`.
- Page (05): `simideNativeTitlebar`, drag/zoom from the empty area of Row 1 (`#simideMenuBarRow1`, controls excluded), spacer hidden in fullscreen. The PyWebView path (Windows / fallback) still uses `simideInitDesktopTitlebar`.
- QA: S2.7.

## 36. Update 26 Nov 2026 (Request 60) — Windows title bar + automatic dependency installation
- **Launcher:** `start_simide.bat` (CRLF) looks for Python ≥ 3.8 that is not `win-arm64` (`PY_OK_CODE`), installs Python 3.12 x64 per-user if needed (winget on x64, python.org amd64 on ARM64), `:refresh_user_path`, then `simide_desktop.py` installs the pip packages; Edge fallback only on failure. `start_simide.command`: `find_python` (a Python that actually runs), Homebrew → python.org pkg → apt.
- **Windows window (pywebview/WinForms):** `_install_windows_titlebar_hook` compiles `SimideTitlebarHook : NativeWindow` (C#, CodeDom .NET Framework) and installs it via `form.Invoke`. `WM_NCCALCSIZE`: only the caption is removed; `WM_NCHITTEST`: resize border (normal), HTMAXBUTTON (Snap Layouts), the rest HTCLIENT; `WM_NCLBUTTONDOWN` HTMAXBUTTON = toggle; `WM_WINDOWPOSCHANGED`: the normal size is restored after restore. `_start_windows_maximize_watch` syncs the icon from a background thread. `window_start_drag` (SC_DRAGMOVE), `window_toggle_maximize`, `window_minimize`, `window_close` use Win32 `PostMessage`.
- **Page (05):** `windows-pywebview` shell: drag after movement ≥ 4 px, double click (mousedown `detail ≥ 2`) = maximize/restore.
- **Prohibition:** a Python WNDPROC (ctypes) on the UI thread → deadlock (Not Responding). QA S2.8.

## 37. Update 26 Nov 2026 (Request 61) — Desktop fallback is not silent
- `main()` (`simide_desktop.py`): if opening the pywebview window fails → traceback to `%TEMP%/simide_desktop.log`, relaunch itself once with `SIMIDE_WEBVIEW_RETRY=1`; only if that also fails is a browser window opened (`launch_chromeless_app_window`) with a message.


## 38. Update 26 Nov 2026 (Request 62) — Menu bar button size
Row 1 `#simideQuickAccessBar`: buttons 32×28 px, 18 px SVG icons, `gap-2`; Row 1 `h-[38px]`; on macOS the Row 1 height = `max(38, titlebar_height_px)`. Guarded by QA S2.9 and R30.7.

## 39. Update 26 Nov 2026 (Request 63) — IEC-compliant sub-assembly
- Tag: `getIecDesignatorForPart` = local tag (`simideLocalDesignatorForPart`) + parent prefix (`simideSubAssemblyParentTag`, IEC 81346-1). Manual tags are validated by `simideEnforceIecDeviceTag` (IEC 81346-2 class per type; rejected if wrong).
- Reference: `simideSubAssemblyXrefText` (→ /N on the parent, ↑ -K1 /M on the interface terminal) + the `data-iec-structure-box` structure box in `renderIecSchematicSymbolSvg`.
- Check run: rule `simide-subassembly-iec` (src/03f) → `ERC-SUB-001`, `ERC-TAG-002`.
- Contactor: pictogram `data-iec-contactor`; terminal names are displayed via `simideIecPinDisplayName` (`14_NO` → `14`).
- Symbol & automatic tag rules are based on type/attribute (no sample IDs). QA: R30.8, tests_js design export.

## 40. Update 26 Nov 2026 (Request 64) — Interruption point label style
`conductorStyle.ipShape` (`flag`|`arrow`|`text`) and `ipLead` (0–8 grid steps) are normalized by `simideNormalizeInterruptionStyle` (src/03c) for both presets. `simideInterruptionLeaderLength` is shared by `simideInterruptionFlagRects` (router obstacles) and `renderSchematicTargetPortFlagsSvg` (canvas + PDF). QA R30.9.

## 41. Update 26 Nov 2026 (Request 65) — Draggable interruption point labels
`simideIpLabelOffset` / `simideIpLeaderPoints` (src/03e): label position relative to the pin in `part.attrs["ip:<pin>"]`; the renderer draws the conductor polyline + label at that position; `simideInterruptionFlagRects` uses the same position. Drag: pointer listener (capture) in src/03e. QA R30.10.

## 42. Update 26 Nov 2026 (Request 66) — No native selection on the canvas
CSS: every `user-select:none` is paired with `-webkit-user-select:none`; `#schematicViewport *` cannot be natively selected / dragged. JS (src/03d): `selectstart`/`dragstart` blocked on the canvas, `simideClearCanvasSelection` on mousedown/mouseup and Esc. QA S2.10.

## 43. Update 26 Nov 2026 (Request 67) — Interruption point label rotation
`simideIpLabelLayout(part, pin, pt, leadL)` (src/03e) → `{ A, dir, pts }` used by the renderer and `simideInterruptionFlagRects`; `attrs["ipr:<pin>"]="90"` rotates the label (horizontal ↔ vertical, read from the right). `window.simideRotateIpLabel` + the `#btnRotateIpLabel` button in the wire popover header. QA R30.10.

## 44. Update 27 Nov 2026 (Request 68) — IEC annotations (src/03k)
`src/03k_iec_annotations.js` (loaded after 03j): `simideRenderIecAnnotationsSvg` is called by the canvas (03c) and Paper/PDF (06) after the interruption point labels. Data: `conn[4].xsec/ctype/ccode/terminal`, `conductorStyle.defaultNote`, pages `schemPages[i].kind = "toc"`. Obstacles: `simideContactMirrorRects` is added to `simideInterruptionFlagRects` (kind "mirror"). Project PDF: `simideTocPdfPages` at the front when there is no ToC page. Check run `ERC-TRM-001`. QA R31.1.

## 45. Update 27 Nov 2026 (Request 69) — Project ToC, annotations = obstacles, System (=) term
`simideTocRows` uses the Schematic Tree index (all systems + sub-assemblies, project numbering). `simideConductorAnnotRects(schem, polylines)` → space requirements for Auto-Arrange when `arrangeConfig.annotSpace`. Document label "System (=)" (title block, tree, ToC); "node" remains for IoT simulation. QA R31.2.

## 46. Update 27 Nov 2026 (Request 70) — Fit with uniform scale
`simideFitFrameToContent(pageId, { scale, silent, noHistory })`: content box = devices + interruption point labels + contact mirrors; `scale` = shared minimum scale for several pages; result `{ scale, needed }`. QA R31.3.

## 47. Update 27 Nov 2026 (Request 71) — Table of contents scope
`schemPages[i].tocScope` ("project" or empty = "system"); `simideTocScopeOf`, `simideTocRows({scope,nodeId})`, `simideSetTocScope`, `simideTocButton` (src/03k). QA R31.2.

## 48. Update 27 Nov 2026 (Request 72) — Project-level pages
`indexNode` marks ToC pages `tocScope:"project"` (`project:true`); `buildModel` numbers those pages first and puts them under a root `kind:"project-docs"` (PROJECT row in the Schematic Tree). `simidePageTitleBlockCells` writes the project name in the SYSTEM (=) field. QA R31.2, tests_js schematic tree.

## 49. Update 27 Nov 2026 (Request 73) — ISO 7200 / EPLAN title block
`simideDefaultTitleBlockTemplate()` = 180 × 32 mm, 14 columns; project attributes `owner`, `doc_no`, `location`, `approved`, `lang`; the default attribute `doc_type` from the hidden cell `simidePageTitleBlockCells`. Project-level pages: SYSTEM (=) empty.

## 50. Update 27 Nov 2026 (Request 74) — A4 strip title block
`simideStripTitleBlockTemplate()` (287 × 20 mm), template property `fit:"width"` → `titleBlockRect` uses the inner frame width, uniform scale. The `assets/title_blocks/` library contains the compact & strip templates.

## 51. Update 27 Nov 2026 (Request 76) — Project table of contents mode
`projectTree.toc_mode` + `simideApplyTocMode(mode)` / `simideTocMode()` (src/03k); bridge `save_state` accepts `toc_mode`. `numberingModel` (src/03h) recognizes project-level pages; the sub-assembly index carries page titles.

## 52. Update 27 Nov 2026 (Request 77) — Numbering follows the ToC mode
`simideApplyTocMode` calls `simideSetPageNumbering` ("node" for per-system ToC, "project" for project ToC).

## 53. Update 27 Nov 2026 (Request 78) — Branch labels + IEC rules document
`simideIpPinHasDirectConductor` + `simideIpLabelLayout` (src/03e): a label on a pin that also has a conductor on the same page is drawn as a branch (T dot). Complete IEC schematic rules: `docs/IEC_SCHEMATIC_RULES.md`.

## 54. Update 27 Nov 2026 (Request 80–86) — Universal Binary, Export menu, IEC-SA2, review
`simide_desktop.py`: `SimIDE.app` is compiled with `-arch arm64 -arch x86_64 -mmacosx-version-min=11.0` (native fallback, marker `simide_mac_app_v3.arch`, `lipo -archs` check); without clang it uses the compatible `./SimIDE.app`. `start_simide.command`: auto-install Xcode CLT. `src/03h`: `Export ▾` menu (`#schemTreeExportBtn`, `simideOpenExportPopover`). `src/02`: sub-assembly interface terminals 1:1 with the parent pins.

## 55. Update 27 Nov 2026 (Request 87) — Lock during overlap resolve, QA fixture
`resolveSchematicModePartOverlaps` (src/02) never moves a locked device (part lock or locked conductor end); `simideTocRows` sorts per system; the symbol header measures family text at scale 1. Runtime QA uses `projects/` = the user's tidied project (helpers `firstDevicePage`, `tbPageText`).

## 56. Update 27 Nov 2026 (Request 88) — Single ERC button
ERC status only in the menubar: `#ercSummaryBadge` (button) updated by `simideUpdateErcMenuButton()` from the netlist check and synced with the toolbar; click `simideOpenErcVerify()`. `#btnLiveErcCheck` removed (QA R30.6).

## 57. Update 27 Nov 2026 (Request 89–90) — UX audit, one control per action
The left panel is only a vertical rail (`data-sidetab-v`); the canvas ⋮ menu has no Undo/Redo/Verify/View; the page bar `#schemBottomFloatingBar` only in the Pages view with `#btnSchemPagePrev/Next` (`simideStepSchemPage`); `#crossProbeNetBadge` only while a probe is active; `#btnPushDashboardNow` in `#serverThreeDotMenu`; return from a sub-assembly via `#crumbMainSchematicBtn` ("⬅ Main sheet"); the Verify panel (`#netlistHealthPill`, `#circuitDiagnosisBox`) uses the same rule verdict as `#ercSummaryBadge`.

## 58. Update 27 Nov 2026 (Request 91) — Settings dialog & dialog style
`#simideSettingsDialog` (static HTML) + src/05 API `simideOpenSettings(cat)`, `simideShowSettingsCategory`, `simideRenderPageSettings`, `simideCloseSettings`. src/00 attaches `.simide-dlg*` to every modal overlay (static & runtime). Style rules: `docs/UI_STYLE_RULES.md`.

## 59. Update 27 Nov 2026 (Request 94) — Compact component popover
`#componentPopover` uses `.simide-pop`; `#popMoveToPageSection` is emptied & hidden when not in the Pages view (src/03d).

## 60. Update 28 Nov 2026 (Request 96) — Report pages (BENCH-12)
src/03k: `SIMIDE_REPORT_KINDS`, `simideIsReportPage`, `simideReportDocType`, `simidePartsListRows`, `simideTerminalRows`, `simideAddReportPage`, `simideSyncReportPages` (continuation pages, `reportIndex`), `simideReportsButton`, `simideReportPageSvg` (called from `simideRenderIecAnnotationsSvg`). src/03b uses `simideIsReportPage` for pages without devices; src/03g DOCUMENT TYPE via `simideReportDocType`.

## 61. Update 28 Nov 2026 (Request 97) — -W cable (BENCH-6)
src/03k: `schematic.cables` + `conn[4].cable/core`; API `simideSetCable`, `simideDeleteCable`, `simideSetConductorCable`, `simideCableUsage`, `simideNextCableTag`, `simideNormalizeCableTag`, `simideCableAnnotSvg` (called from `simideRenderIecAnnotationsSvg`), `simideOpenCablesDialog`, `simideCableListRows`, Check run rule `simide-cables`. src/04 saves/loads `cables`.

## 62. Update 28 Nov 2026 (Request 98) — Abbreviations
src/03k: `SIMIDE_COMMON_ABBREVIATIONS`, `simideProjectAbbreviations`, `simideSaveProjectAbbreviations` (→ `/sim/tree/save_state` `abbreviations`), `simideSetPartAbbreviation` (`part.attrs.abbr/abbrMeaning`), `simideAbbreviationRows`, `simideRenderAbbrSettings`, Check run rule `simide-abbreviations`, report page `kind "abbrev"`. src/03d: the `#popAbbrRow` row. Bridge: `_sanitize_abbreviations`; the tree response now carries `toc_mode` and `abbreviations`.

## 63. Update 28 Nov 2026 (Request 101) — BENCH-9/10 + Generate from firmware
src/03k: `simideMcuPinIo`, `simideIoListRows` (report `iolist`), `simideDeviceAnnotSvg`, `simideMechLinks`, `simideSetPartFunctionAndLink`, `simideFirmwareDeviceProposals`, `simideOpenFirmwareGenerator`; `simideContactMirrorRects` is wrapped so function text + mechanical link lines become obstacles. src/03e `buildSchematicTargetCodeMap` adds the I/O type to the label code. src/03d: the `#popFuncRow`, `#popMechRow` rows.

## 64. Update 28 Nov 2026 (Request 102–103) — Report order & Cover sheet
`SIMIDE_REPORT_PAGE_ORDER` (src/03k) is applied in `ensureSchematicPagesInitialized` (src/02, in place); `simideReorderPage` (src/03g) locks report pages. Cover: `simideCoverPageSvg`, `simideCoverData`/`simideSaveCoverData` (`projectTree.cover`, bridge `_sanitize_cover`), `simideCoverColourRows`, `simideRenderCoverSettings`.

## 65. Update 28 Nov 2026 (Request 104) — Cover dialog & sub-assembly page numbers
`simideOpenCoverProperties` / `simideCoverPropertiesOk` / `simideCloseCoverProperties` (src/03k): "Cover sheet properties" dialog, opened by a double-click (bubble phase) on `#schematicPlane` when the active page is `kind "cover"`; a double-click on the title block is still handled by src/03i (capture phase). Project data → `simideSetProjectTitleBlock`, rated data → `simideSaveCoverData`. `SIMIDE_APPLIED_STANDARDS` removed. `numberingModel` (src/03h): pages with `back` (iolist/terminals/cables/partslist) are numbered after that system's sub-assembly pages.

## 66. Update 28 Nov 2026 (Request 105) — Table of contents columns
`simideTocPageSvg` (src/03k): the third column only on ToC scope "project" ("Structure (=)", value `=` + the first part of `where`); scope "system" only Page + Description.

## 67. Update 28 Nov 2026 (Request 106) — Toggle follows the selected device
`toggleCanvasViewMode` (src/03e): to Pages → `activeSchemPageId` = `getPartSchemPageId(device)` before render; after the toggle `selectedPartId` is kept and `simideCenterOnPartDom(id)` centers `#schematicViewport`.

## 68. Update 28 Nov 2026 (Request 107) — Multi-selection
End of src/03d: `simideSelectedPartIds`, `simideIsPartSelected`, `simideSetSelection`, `simideClearSelection`, `simidePartClick` (device click from 03d mouseup & 03c hit-test), `simideSelectInRect` (window/crossing rectangle), group wrappers `rotate/duplicate/delete/toggleSchematicPartLock/movePartToSchematicPage` (a single `pushSchematicHistory`, a single toast). Group drag in the 03d mousemove (`dragContext.group`). The 03b/03c cache signature carries `selectedPartIds`.

## 69. Update 28 Nov 2026 (Request 108–109) — Select mode & shortcuts
`simideToggleCanvasSelectMode` (src/03d) + `#btnCanvasSelectMode`; the src/06 pan handler stops for the left button when `simState.canvasSelectMode`; Esc (src/06) turns it off. Shortcuts: `simideShortcuts` / `simideSaveShortcuts` / `simideShortcutMod(e, "add"|"selmode")`, letter key `key`; UI `simideRenderShortcutSettings` in `#settingsShortcutTools` (Settings › User › Shortcuts).

## 70. Update 28 Nov 2026 (Request 110) — Select/Pan in the menubar
`#btnCanvasSelectMode` + `#btnCanvasPanMode` in Row 1 after `#btnHeaderRedo`; `simideToggleCanvasSelectMode` highlights the active button (called on load for the initial Pan state).

## 71. Update 28 Nov 2026 (Request 111) — Popover & group rotate
`simideSelectInRect` opens `openComponentPopover(primary)`. `simideShortcuts().rotate` ("each" | "group"); group mode: the center of each device (DOM, layer scale) is rotated 90° CW around the average of the selection centers, then `setPartModeCoords` (snap 5), in a single undo snapshot.

## 72. Update 30 Nov 2026 (Request 116) — Version rollback guard
`tools/release_manifest.py`: `--write` writes `release_manifest.json` (latest Request N from the log + sha256 of code/doc files; `projects/`, logs, archives, vendor, app bundles, `custom_parts_library.json` excluded) to the project and to `~/Library/Application Support/SimIDE/release_manifest_SimIDE.json` (Windows `%APPDATA%\SimIDE`, Linux `~/.config/simide`, override `SIMIDE_MANIFEST_HOME`) with a history of 30 releases per file. `--check` (QA S5.13): ROLLBACK if the local copy records a higher Request than the project manifest, the project manifest is missing, the log ends below the manifest, or a file's content equals an older release; SKIP on a computer that has never written a manifest. Tests: `tests/test_release_manifest.py`.
Group rotate (P111) now computes device centers in model coordinates, not from the DOM (P116; the DOM may not have been re-rendered yet).
## 73. Update 30 Nov 2026 (Request 117) — Skills shared by all agents
`Skills/<name>/SKILL.md` (generic knowledge from SimIDE development, for all agents) + `Skills/README.md` (mandatory rules + index between the `skills-index` markers). `tools/build_skills_bundle.py`: validation (name = folder, description ≤ 1024, no email/absolute path/token), index, deterministic zip `SimIDE_Skills_Bundle.zip` (fixed dates, sorted), `--check` (QA S5.14), automatic sync of changed skills → `~/.claude/skills` on build and `--check` (P151). The project guardrails skill stays in `.claude/skills/`.

## 74. Update 1 Dec 2026 (Request 118) — Firmware profile: role, build config, diagram
Bridge: `_ino_target`, `_classify_ino_role_and_board(…, other_main_is_avr)`, `_node_has_real_avr_main`, `_write_node_build_configs` (called in `/sim/tree/select_file` for the main firmware; `simide:generated` marker). JS `src/05`: `classifyInoRoleAndBoard(filename, code, board, node)` + `simideNodeHasRealAvrMain`. `src/03d` `generateSchematicFromActiveIno`: board from `classifyInoRoleAndBoard`, `PIN_` prefix, DS18B20 (`OneWire`), MOSFET fan, ESP32 I2C, evidence-based extras.

## 75. Update 1 Dec 2026 (Request 119) — 🎯 Main firmware & BLE-1
🎯 Main in the firmware tree (`handleTreeSetMainIno` src/05 → `/sim/tree/set_active_ino` `main:true` → `node.main_ino_user`, wins over the classifier in the UI and bridge; build config is rewritten). BLE-1: `src/04d_ble_virtual.js`; 📡 BLE button in the Server tab for `.html` files that use `navigator.bluetooth` (`serverOpenBleDashboard`). iframe↔parent protocol: `simide:ble` (op request/connect/service/char/start/write/read/disconnect) → `simide:ble-reply`, `simide:ble-notify`, `simide:ble-disconnect`.

## 76. Update 2 Dec 2026 (Request 120) — BLE in the Server tab
`#serverBleDashboardView` (state C of the Server tab) is populated by `simideOpenBleDashboard` (src/04d `serverViews`); `window.updateServerFloatingAndHeaderUi` (src/05) respects the BLE session; `window.simideBleStatusChanged` colors the Server status dot; `startPythonServerWorkspace` closes BLE.

## 77. Update 2 Dec 2026 (Request 121) — Clean generator & Canvas → BLE
`generateSchematicFromActiveIno` (src/03d): ids `relay_mod1`/`op_panel1`, DS18B20 VDD/0 V/pull-up, MOSFET → `part-dc-cooling-fan` + supply `part-terminal-block`. `simideComputeExpectedConnectionsForPreset` (src/03): `[]` when the root contains a part with `attrs.generatedFromIno`. src/04d: `field.expr`/`field.link` (`linkOf`, `topLevelArgs`), `simideBleCanvasValue(link)`, `simideBlePollCanvas` (400 ms), panel option "follow the Canvas". Bridge `_is_managed_build_file`: the starter `simide.toml` is recognized from its pattern (firmware = sketch.ino), not from the project name.

## 78. Update 2 Dec 2026 (Request 122) — Library compile diagnosis (LIB-1 A)
`analyze_and_compile_ino` (simide_bridge.py): g++ syntax-checker fallback only when the core/platform is not yet installed (`missing_env_dep`); missing headers are reported from arduino-cli. `_library_dir_access_report(home)` (listdir Documents → Arduino → libraries, PermissionError = blocked by TCC) and `_missing_headers_from_output(text)` fill `library_access_blocked`, `missing_headers`, `native_cli_output` + the log section "Library Diagnosis (LIB-1)". `_COMPILE_CACHE` only stores successful results.

## 79. Update 2 Dec 2026 (Request 123) — Firmware library dependencies (LIB-1 B)
Bridge: `resolve_missing_libraries(code, reported)` (`POST /sim/lib/resolve`) = `_sketch_includes` − `_available_headers(lib_dirs, arduino15)` (heuristic `_detect_missing_library_headers`) → candidates `_search_library_candidates` (`arduino-cli lib search --format json`, cached per name) ranked by `_rank_library_candidates`; offered names go into `_LIB_OFFERED`. `install_libraries(selections)` (`POST /sim/lib/install`) only for names in `_LIB_OFFERED` + `_LIB_NAME_RE`, runs `arduino-cli lib install`, saves `library_header_map.json` in `_simide_local_store()` (used by `_write_node_build_configs` for `lib_deps`), then `_COMPILE_CACHE.clear()`. UI (src/05): `window.simideOfferMissingLibraries(code, reportedHeaders, {manual})` called from the failure branch of `verifyActiveInoCode` and the `#btnCheckInoLibraries` button; dialog `#simideLibDialog` (automatic EPLAN style).

## 80. Update 2 Dec 2026 (Request 124) — Toolchain-A (arduino-cli as the only compiler)
`BOARD_MEMORY_LIMITS` maps all catalog boards to an FQBN (or `unsupported`). `CORE_INDEX_URLS`/`CORE_TITLES`; `toolchain_status(board_id)` (`find_arduino_cli_binary` + `_installed_cores` via `core list --format json`, 30 s cache) is called in `analyze_and_compile_ino` before compiling → `toolchain_block` → `TOOLCHAIN` error + `report.toolchain`. There is no g++ path anymore. Setup: `start_toolchain_setup` → thread `_toolchain_setup_worker` (`_install_arduino_cli`: GitHub release + `<ver>-checksums.txt` SHA-256 → `_simide_local_store()/bin`; `_run_cli_streaming` `core update-index` + `core install --additional-urls`; disk guard < 2 GB) → `_TOOLCHAIN_JOBS`; routes `/sim/toolchain/status|setup|job`. UI src/05: `window.simideOfferToolchainSetup(tc)` → `#simideToolchainDialog`, called from the failure branch of `verifyActiveInoCode` (precedes the library dialog).

## 81. Update 2 Dec 2026 (Request 125) — Library Manager (LIB-2)
Bridge: `list_installed_libraries(firmware)` (`POST /sim/lib/list`; `arduino-cli lib list --format json`, only `location == "user"`; `used_by` = `provides_includes` ∩ `_sketch_includes` per firmware; `required_by`/`used_via` from `_library_depends` (library.properties `depends=`); fills `_LIB_REMOVABLE`). `uninstall_libraries(names)` (`POST /sim/lib/uninstall`) only for names in `_LIB_REMOVABLE` + `_LIB_NAME_RE`, then `_COMPILE_CACHE.clear()` and the name goes into `_LIB_OFFERED` (can be reinstalled). UI src/05: `window.simideOpenLibraryManager()` → `#simideLibManager` from `#btnCheckInoLibraries`.

## 82. Update 2 Dec 2026 (Request 126) — English UI language & dialog stacking
All UI text (HTML, `src/*`, bridge messages shown in the app, Help) is in English in the EPLAN register (`docs/UI_STYLE_RULES.md` §5). Guard: `tools/ui_language_scan.js` (`scan()`, used by QA S2.12; `simide-allow-id` line exception for text matched against firmware output). Dialogs created by JS use an explicit `style.zIndex`, not arbitrary Tailwind classes (S2.13).

## 83. Update 2 Dec 2026 (Request 127) — UI-CSS-1 & UI/UX rules
Every arbitrary Tailwind class used by the UI must be defined in `src/01_offline_tailwind.css` (UI-CSS-1 block). Guard: `tools/css_class_audit.js` (`scan()`, QA S2.13). Complete UI/UX rules (EPLAN/ELCAD reference): `docs/UI_UX_RULES.md`; concrete component values remain in `docs/UI_STYLE_RULES.md`.

## 84. Update 2 Dec 2026 (Request 128) — Open project
`#projectTreeSidebar.simide-tree-loading` is hidden until the active project's `/sim/tree/state` is loaded (`src/06` initPersistentProjectTree). `POST /sim/fs/pick_folder` → `pick_native_folder()` opens the OS folder dialog from the local bridge; `simidePmPickFolder` (src/05) uses pywebview → bridge → in-app browser. `/sim/project/open` reads the tree once before replying (`read_seconds`).

## 85. Update 2 Dec 2026 (Request 129) — `.sim` project file (PROJ-FILE-1)
The file `<Name>.sim` (JSON `simide-project` v1) at the root of the project folder is the project index and the entry point of Open Project. Bridge: `ensure_project_file`, `read_project_file`, `resolve_project_target`, `find_project_file`, `pick_native_file` (`/sim/fs/pick_project_file`), `take_open_request` (`/sim/project/open_request`). Desktop: Info.plist document type + `openURLs` (macOS), `register_windows_file_association` + `--open-project` (Windows), `queue_open_project_request` → `~/.simide/open_request.json`; the page (src/05 `simidePollOpenRequest`) fetches it every 2 s.

## 86. Update 2 Dec 2026 (Request 130) — BLE payload defaults from firmware
`src/04d` `firmwareInitialValues` + `initialValueOf` give each payload field a `dflt` from the firmware's initial value (a safe constant-expression evaluator); `dev.values` starts from there. `#serverFloatingControls` is hidden during the BLE dashboard (src/05 `simideBleStatusChanged`).

## 87. Update 2 Dec 2026 (Request 131) — Per-project compile status
`_compile_cache_file()` = `<project>/.simide/compile_status.json`; `_compile_cache_key/get/put/clear` (sha256 of board+file+code, memory + disk). `/sim/compile` uses the status unless `force`. src/05: `simStartProgressBegin` (▶ progress panel), Verify = `force: true`.

## 88. Update 2 Dec 2026 (Request 132) — BLE-FW-1 firmware twin
The node firmware is compiled for the host (`build_host_firmware`: `arduino-cli --preprocess` + clang++/g++ with `-I assets/hostsim`) and run as a subprocess (`start_host_firmware`, reader thread → `_HOSTFW.events` with seq). Endpoints `/sim/hostfw/start|send|events|stop`. Protocol: see `assets/hostsim/simide_host_main.cpp`. src/04d `twinStart/twinOnEvent` (via the shared client in src/04e since P133) replace auto-ack while the twin is running. Not an ESP32 emulator: time = wall clock, peripherals are modeled.

## 89. Update 2 Dec 2026 (Request 133) — Live simulation effects (src/04e)
`window.simideTwin` (shared twin client, owner canvas/ble, 150 ms poll, Canvas input 300 ms) → `computePartStates` → part attributes (restored on stop) → `simideRenderLiveCanvas('twin')`; `wireModel(currentSchematic)` classifies each conductor (supply/GND/GPIO/data/switched load) and draws the `#simideLiveFx` overlay (color, CSS-animated `.simide-fx-flow` dash, label). Re-renders only when the status changes or the wire layer is redrawn (MutationObserver) — does not touch the tick.

## 90. Update 2 Dec 2026 (Request 134) — Universal twin
The `assets/hostsim/` shim covers Wire, U8g2/U8x8, RTClib, EEPROM, avr/wdt, avr/pgmspace; the bridge creates `simide_gen.h` per sketch (`_hostfw_generated_header`) and `-DSIMIDE_BOARD_*` (`_hostfw_board_define`), `-include`d together with `Arduino.h`. src/04e `levelSource()`: the twin if running, otherwise `simState.mcuPinStates` (Canvas effects for all firmware). Prior art survey: `docs/OPEN_SOURCE_PRIOR_ART.md`.

## 91. Update 2 Dec 2026 (Request 135) — TWIN-ALL
Bridge: `_HOSTFW_TWINS[id]` (process, events with seq, outputs/modes/uarts/http_port), `_HOSTFW_LINKS` (id_a, port_a, id_b, port_b) — `uart` bytes from one twin are written directly as `R port hex` to its paired twin. Endpoints `/sim/hostfw/start|send|events|stop` accept `id`; `/sim/hostfw/link`. src/04e: one twin per MCU node (`nodeTwinPlan`), combined poll `id:"*"`, `autoLink` (port ≠ 0 with the same baud within one node). The twin network never leaves the computer (LAN → 127.0.0.1, public rejected).

## 92. Update 2 Dec 2026 (Request 136) — EMU-AVR8JS
`src/04f_avr_emulator.js`: `simideAvrRuntime(avr8js, post)` (ATmega2560/328P configuration), `SimideAvrTwin` (Web Worker from `simideAvr8jsFactory.toString()` + runtime). Bridge `/sim/avr/hex`. src/04e chooses the engine per MCU: host twin (default) or avr8js (Settings › Simulation "AVR emulator", or as a fallback if the host twin fails); emulator ↔ bridge twin UART is routed in the page (`routeUart`), bridge ↔ bridge in the bridge.

## Update 4 Dec 2026 (Request 140) — bridge split into `bridge_parts/`
`simide_bridge.py` (header, imports, security core, loader, main runner) runs `bridge_parts/b05_project_files.py`, `b10_offline_server_state_qa.py`, `b20_boards_and_compiler.py`, `b30_host_firmware_twin.py`, `b40_node_state_and_libraries.py`, `b50_gpio_matrix_and_cluster.py`, `b60_control_api.py`, `b70_flask_shim_and_dashboard_hook.py` in order in the same module namespace (`SIMIDE_BRIDGE_PARTS`). A new bridge feature = a new part; QA S5.17 limits each file to 300 KB.

## Update 4 Dec 2026 (Request 141) — MOD-2
`src/02` split: `02c_wokwi_pin_catalog_and_layout.js` (`WOKWI_DIRECT_NATURAL_SIZES`, `WOKWI_NATIVE_PIN_INFO`, `WOKWI_PIN_NAME_ALIASES`, mode layout/coordinate helpers), `02d_schematic_pages_and_part_specs.js` (schematic page engine, `getEffectivePartLayout`, `PART_CATALOG_SPECS`), `02e_ino_parser_and_wire_roles.js` (`parseAndCompileInoInBrowser`, `extractLiveInoAndDashboardMeta`, `WIRE_ROLE_IMPACT`). Load order: 02 → 02c → 02d → 02e → 02b.

## Update 4 Dec 2026 (Request 142) — MOD-3
`src/03b` split: `03b2_board_svgs_and_iec_symbols.js` (`renderAuthenticArduinoMega2560Svg`, `renderOfflineGenericCatalogPartInner`, `renderIecSchematicSymbolSvg`), `03b3_part_visual_builder.js` (`buildPartVisualInner`), `03b4_part_render_api_and_live_canvas.js` (`simideRenderPartElementHtml`, `simideGetPartPdfSource`, `renderSchematicCanvas`, `simideRenderLiveCanvas`). Load order: 03b → 03b2 → 03b3 → 03b4 → 03c.

## Update 4 Dec 2026 (Request 143) — MOD-4
The `DOMContentLoaded` handler in `src/05` (325 KB) is split: the Project Tree section → `05b_project_tree_sidebar.js` (`window.simide05InitProjectTree`), the Server workspace + dashboard section → `05c_server_workspace_dashboard.js` (`window.simide05InitServerWorkspace`). src/05 calls both at their original points, so the execution order is the same. 10 locals used across sections (`escH`, `escA`, `jsArgA`, `startPythonDashboardNow`, `applySidebarVisibility`, `loadNodeIntoWorkspace`, `renderProjectTreeSidebar`, `saveTreeToLocalStorage`, `syncPresetSelectDropdownFromTree`, `getServerWs`) go through `window.simide05Shared`; `startPythonDashboardNow`, which src/05c overrides (the old redirect), is propagated via `simide05.setStartPythonDashboardNow`, and src/05b calls it through a forwarding function. Apart from that bridge the code is unchanged. Load order: 05 → 05b → 05c → 06.

## Update 4 Dec 2026 (Request 144) — MOD-5, MOD-6, MOD-7
* **MOD-5 part renderer table:** `buildPartVisualInner` (src/03b3) is now only a dispatcher over `window.SIMIDE_PART_RENDERERS`. The 28 old `if` branches became entries `{ order, key, family, match(part, plotStyleOverride, isMega2, activeNode, maxTank), render(...) }` with unchanged branch bodies; they run by `order` (the original branch order), and a `render` that returns `undefined` continues to the next entry as before. View entries (schematic symbol, Wokwi-direct) are in 03b3; the MCU/sensor/input/display/output/passive families are in `03b5_part_renderers_boards_io.js`; power/interface/actuator/panel in `03b6_part_renderers_power_panels.js`. Debug: `simidePartRendererFor(part)` → entry key. Matching remains predicates (old id, `type`, `includes`), not a pure `type` map, because some parts are recognized by id/substring.
* **MOD-6 src/05 contract:** `window.simide05Shared.provide(file, {...})` / `.uses(file, [...])` in 05/05b/05c; `verify()` at load writes `console.error` if any name is used but not provided (QA R1.1), QA S5.18 checks the list against the code.
* **MOD-7 bridge as real Python modules:** `bridge_parts/` is a package (`__init__.py`); `b00_core.py` (SIMIDE_BASE_DIR, SIMIDE_BRIDGE_FILE) and `b80_runner.py` (project search dir, workspace link, dashboard HTML discovery, `run_bridge_server`, `main`) were moved out of simide_bridge.py. Each part imports its own stdlib and the other parts explicitly (`from bridge_parts import b20_boards_and_compiler as b20`; later parts are imported at the end of the file so the b00→b80 load order is kept). Names owned by another part are written `bNN.<name>`, so global changes (e.g. `b05.SIMIDE_ACTIVE_PROJECT_DIR`, `b20.NODE_PORT_MAP` written by `switch_active_project`) and test patches are visible in all parts. `simide_bridge.py` = a thin entry point: set the process, import the parts in order, `owner_module(name)`, read-only `__getattr__`, `bridge_source_text()`. Tests patch the owner: `mock.patch.object(b.owner_module("x"), "x", ...)`. QA S5.20.

## Update 5 Dec 2026 (Request 146) — MOD-8 renderer selection as data
* The per-entry `match()` of the renderers was replaced by a single rule table `window.SIMIDE_PART_KEY_RULES` in src/03b3 (renderer key → `ids`, `idPrefix`, `idUnlessTypeIncludes`, `types`, `typeIncludes`, `notIds`, `when`). `simidePartKeys(part)` uses an index (exact type & exact id directly; only prefix/"contains" rules are scanned), then the dispatcher tries the matching entries by `order` — fall-through stays the same (e.g. `part-logic-level-shifter` matches `level-shifter` then `level-shifter-catalog`). Only two view entries (schematic mode, Wokwi direct) and add-ons still have their own `match`.
* Equivalence proof: 25,380 combinations (235 types × 18 ids × attrs/helper-panel variations) give the same set of entries as the old `match()`; the test `tests_js/test_part_renderer_keys.js` is run by QA S5.19. A small intentional difference: a part without `type` with id `mcu1` no longer throws an error.

## Update 5 Dec 2026 (Request 147) — CLEAN-1/2 lint & type check
* `tools/lint.js`: ESLint (core bug-finding rules) over `src/*.js` with cross-file globals from ESLint's own scope analysis, + ruff (F rules) over bridge/tools/tests. `tools/typecheck.js`: TypeScript `checkJs` without conversion; `window.X` globals and top-level block functions are generated into `types/simide_globals.d.ts`; core shapes in `types/simide_types.d.ts`.
* Ratchet: `tools/lint_baseline.json` (46, only no-unused-vars) and `tools/typecheck_baseline.json` (812, mostly DOM types) — the per-file count must not rise; undefined names are never accepted. QA S5.21/S5.22. The tools are installed outside the Drive folder by `tools/setup_devtools.py`.
* Real bugs found & fixed: `toast(...)` (does not exist; the correct one is `showToast`) in 03e ×3 (one without a guard → ReferenceError on cross-probe, one hidden by a `typeof toast` guard) and 03k; undefined `pinNames` in the relay success message of 03d (ReferenceError); calls to `syncCodeEditorDropdownFromTree` that never existed (05b, 05c); 8 dead local variables removed; ruff: duplicate/unused imports and 3 dead variables in bridge/tests.
* **CLEAN-3 (in progress):** giant functions split without changing the code: branches/blocks that only *read* the caller's local variables (without return/this/arguments) were moved into named functions in new files (`src/03d2`, `src/03c2`) with a context object. Verified by comparing the output of the old vs new version in the browser.
* CLEAN-3 continued: sample data `createDefaultSchematic`/`createDefaultSubAssemblySchematic` (817/700 lines) → `src/02f`; PDF helpers → `src/06b`. Evidence: two bridges (old commit version vs new) — the 12-page PDF has the same hash, all sample schematics & sub-assemblies are the same. Guard: ESLint `max-lines-per-function` 300 in the lint ratchet (19 old functions in the baseline, including file wrappers handled by CLEAN-4; `stepFirmwareSimulation` is deliberately not split because it is on the tick path).


### Update 7 Dec 2026 (Request 179 — FND-13 Windows portability)
* `assets/hostsim/simide_host.h` holds the only OS-specific time helpers (`simide_localtime/gmtime/timegm/utc_offset`); `simide_net.h` the only socket layer (winsock2 vs POSIX). Other shims must not call POSIX-only APIs (guard in `tests/test_hostsim_portable_time.py`).
* `bridge_parts/b30_host_firmware_twin.py`: `find_host_cxx_all()` orders compilers (g++ first on Windows) and the build falls through on `compile_error`; `-lws2_32` on Windows.
* `.github/workflows/windows-qa.yml`: full gate on `windows-latest`, `workflow_dispatch` only.

### Update 5 Dec 2026 (Request 147 — CLEAN-4, ES modules pilot)

* New code may be written as native ES modules in `src/modules/*.mjs` (subset: `import {a as b} from "./x.mjs"`, `export function/class/const/let`, `export {…}`). `src/00b_esm_core.js` imports them and esbuild bundles them (FND-A2 M3; the former linker survives only as the test-time `tests_js/link_esm_for_tests.py``, so file:// WKWebView and the single-file bundle keep working offline.
* Isolation is enforced by tooling: ESLint checks `.mjs` with `sourceType: module` and browser globals only (legacy globals = `no-undef`), TypeScript checks real imports. The only door into legacy code: the `SIMIDE_GLOBALS` export object.
* Pilot: the pure core of src/04b (block `@@SIMIDE_TRACE_BUS_BEGIN/_END`) moved to `src/modules/trace_bus.mjs`; src/04b is now only browser glue. Evidence: 16/16 Node tests via the generated file; native ESM (`import()`) == link result.

### Update 5 Dec 2026 (Request 148 — CLEAN-3b and CLEAN-4b)

* **CLEAN-3b:** `doExtract` 678→~205 lines (`fwExtract*`), `generateSchematicFromActiveIno` 653→<300 (`genSchemFromIno*`), `generic` popover 600→<300 (`popGenericControlsHtml`/`More`, `popGenericWireControls`), `simideRouteOneConnection` 507→<300 (`simideRouterBuildDefaultPath`, `simideRouterDeflectObstacles`), `renderSchematicWires` 372→<300 (`simideWireLayerBindEvents`), PDF writer (`simidePdf_walkSvgAst`, `simidePdf_drawSvgPath`), `computeAllArrangedWirePolylines` 551→422 and `autoArrangeSchematicParts` (`simideRouterDeStackPasses`, `simideAutoArrangeGenericGrid`). Tools: `tools/refactor/split.js` (cuts a run of statements → helper with explicit input/inout/output; rejects return/this/arguments/closures that could go stale/TDZ; does not touch template literal contents), `stmts.js`, `strings_same.js`. Evidence: 279 firmware extractor cases, router/auto-arrange on 6 schematics, 69 popovers, canvas, 12-page PDF (41 paths), generator on 9 .ino files — all hashes identical (two bridges, old vs new commit).
* **CLEAN-4b:** 7 more pure blocks moved to ES modules (`tools/refactor/to_esm.js`): `trace_bus`, `design_export`, `schematic_pages`, `schematic_tree`, `title_block_template`, `sheets_viewports`, `firmware_pin_usage`, `scenario_runner`. The generated file moved to `src/00b_esm_modules.gen.js`; global publication stays at the old position via `simideEsmPublish`. Evidence: the token sequence of each module is identical to the old block (`tools/refactor/esm_tokens_same.js`), Node tests pass. New `simide/window-global` ratchet in lint (734 `window.X` globals per file, may only go down).
* Remaining functions >300 lines (in the lint baseline, may only shrink): template-based SVG/HTML renderers (03b, 03b2, 03b6, 05c), 02f data, file wrappers 05/05b/05c/06, `computeAllArrangedWirePolylines` (422; the two free-path finders share a counter), and `stepFirmwareSimulation` (tick path, deliberately left untouched).
* **CLEAN-5 stage 1:** `tools/qa_text_pins.js` counts "text pins" in QA static checks (code fragments searched for in source files) and QA S5.24 holds the count (139 → 121, may only go down). Pins already proven by behaviour tests were removed and that check now ensures the replacement test file exists; S2.5 is replaced by runtime R23.1/R29.2; R33.1 tests the current-dot speed. Remaining pins → CLEAN-5b (`PENDING APPROVAL`).

### Update 5 Dec 2026 (Request 163 — FOUNDATION Phase 2a: FND-3, FND-8, FND-17)
- **QA runner (`run_full_simide_qa.js`)** has three modes: the main gate (static + unit + runtime, headless), `--perf` (FND-8: R11.1 only, 3 rounds, `tickRatio`/`startupRatio` = timing ÷ a fixed JS calibration measured in the same browser, compared with `tools/perf_baseline.json` × tolerance) and `--write-banners --request=N` (FND-17: after a full run whose only failures are S5.7/S5.15/S5.10 it writes the QA report banner + Result entry, the progress status line and roadmap §1, rebuilds the roadmap HTML and re-runs those checks through `STATIC_FILTER`).
- **Browser discovery (FND-3):** PATH Chrome/Edge/Chromium → Playwright Chromium → `SIMIDE_QA_BROWSER`/`--browser`; Linux adds `--disable-dev-shm-usage` and, as root, `--no-sandbox`; with `CI` set and no browser R0 fails at once. CI job `runtime-qa` runs the full gate and keeps `qa_report.json` as an artifact. In-page: a scoped run first opens the Canvas tab (`scopedRunPrelude`), failure stacks are one line.
- **Timing in the main gate:** R11.1 over 16 ms is `WARN` (never FAIL); S5.28 keeps `simide_studio.html` ≤ `bundleMaxBytes`.
- **Saves:** `simidePostDiagramSave` (src/04) queues saves per node (`simideDiagramSaveChains`) so a save always reads the `base_rev` the previous one returned (R22.5 two-parallel-saves check).

### Update 5 Dec 2026 (Request 149 — CLEAN-6: clean code rules)

* The clean-code gate was changed from "max 300 lines" to readability measures: `simide/cognitive-complexity` ≤ 15 (local ESLint rule `tools/eslint_rules/cognitive_complexity.js`, tested by `tests_js/test_cognitive_complexity.js` with the SonarSource white paper examples), `max-depth` 4, `max-params` 5; 300 lines remains a hard limit; > 80 lines is only a warning. `tools/lint_baseline.json` ratchet.
* The pure core layer `src/modules/*.mjs` is lint-checked: no DOM/`window`/storage/`fetch` (`no-restricted-globals`, zero tolerance).
* The mechanical CLEAN-3/3b splits were reverted to the original intact code (identical to the pre-split version, which had previously been proven equivalent): router `src/03c2` → `src/03c`, PDF steps `src/06b` → `src/06`, `genSchemFromIno*`/`popGeneric*` → `src/03d`, `fwExtract*` → `doExtract` in `firmware_pin_usage.mjs`. Kept because they are concept-based: the per-part-kind popover table (`src/03d2`, context of 7 read-only fields) and the example data `src/02f`.
* Example of a concept-based split: `trace_bus.mjs` — `extractRs485Control` (28→<15) became `findDePins`, `findDeWrites`, `describeDeWindow`, `findBypassWrites`; `busTimingMessages` (26→<15) became `missingFlushMessage`, `bypassMessage`, `baudMismatchMessage`. Identical on 162 cases (example + synthetic .ino).
* Remainder: ±420 functions above the complexity limit are recorded in the baseline; to be tidied gradually per concept as files are touched (CLEAN-6b).

### Update 5 Dec 2026 (Request 153 — claude.ai skill upload queue)

* `tools/build_skills_bundle.py`: `upload_dir()` (SimIDE app data / `$SIMIDE_SKILL_UPLOAD_DIR`), `skill_digest`, `pending_uploads`, `skill_zip_bytes` (deterministic zip `<name>/SKILL.md`), `refresh_upload_queue`, `mark_uploaded`, `queue_note`; commands `--upload-status` and `--mark-uploaded`. Build and `--check` refresh the queue. Tests in `tests/test_skills_bundle.py`.

### Update 5 Dec 2026 (Request 151 — CLEAN-6b stage 2 + automatic personal skill sync)

* `firmware_pin_usage.mjs`: `doExtract` (±680 lines) became named passes — `preprocess` (`createPpEvaluator`, `createCondStack`, `readDirective`, `applyDirective`), `scanStructure`, `buildSymbols`, `parseStructs` — which build a single MODEL `m`; pin resolution `resolvePinExpr(m, …)` = an ordered list of resolvers (`PIN_RESOLVERS`); recording via `createUsageTracker` (`addUse`/`use`/`defer`); calls via the `PIN_FUNCTIONS` table (Map) and `recordMethodCall`; then `recordConstructors`, `recordImplicitBuses`, `propagateParameters`, `validatePins`, `publicDefines`/`numericSymbols`. Also `resolveBoardPinSpec`, `mapPinNameToGpio`, `stripCommentsAndStrings`, `evalExpr`, `resolvePartFirmware`, `buildFirmwarePinErcMessages` were split per concept.
* `trace_bus.mjs` (`record`, VCD), `design_export.mjs` (netlist, SPICE, ERC `createConnectivity`, renumber), `schematic_pages.mjs` (frame, title block, page copy, outline), `scenario_runner.mjs` (state machine, per-kind evaluator `GENERIC_EVALUATORS`, golden trace).
* Evidence: unit tests of all modules + old-vs-new comparators: firmware 66,000+ cases (39 real firmware files × 15 boards + random mutations + synthetic firmware ERC/resolution), other modules ±82,000 cases; 0 differences. All `src/modules/*.mjs` are now free of complexity findings; lint baseline 1279 → 1249.
* `tools/build_skills_bundle.py`: build and `--check` (QA S5.14) automatically copy new/changed shared skills to `~/.claude/skills` (`--no-install` / `SIMIDE_NO_PERSONAL_SKILLS=1` to skip).

### Update 5 Dec 2026 (Request 150 — CLEAN-6b stage 1)

* `sheets_viewports.mjs`: `normalizeSourceRef` (shared by viewport + named view), `normalizeViewportContent`, `partsContent`/`paddedBounds`, legacy layout conversion `uniquePageId`/`legacySheet`/`legacyPxPerMm`/`legacyViewport`, `convertLegacyLayouts`.
* `title_block_template.mjs`: `normalizeAttributes`, `claimItemId`, `itemBox`, `applyTextStyle`, `normalizeItem`; render `plotPalette`, `itemText`, `renderItem`.
* `schematic_tree.mjs`: page numberer `createPageNumberer` (counter state became one named object, not shared variables in a closure), `projectDocPages`, `buildNodeEntry`, `groupCounts`; placement `createPlacement`/`normalizeGroups`/`orderRoot`; search `createMatcher`/`filterNode`/`filterGroup`/`filterRoot`; `indexNode` with `subSchematicOf`/`subEntry`/`pageEntry`.
* Evidence: module unit tests (30/30) + targeted random old-vs-new comparators (`tools/refactor/fuzz_equiv.mjs` and a dedicated project-tree generator): 240,000 cases, 0 differences. Lint baseline 1289 → 1279.
