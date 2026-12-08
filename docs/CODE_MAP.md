# SimIDE — Code Map

> A navigation map for humans and AI agents: **where** to change something and **which contract** must be preserved.
> This document deliberately names **symbols, not line numbers** (line numbers change in every revision).
> Always-accurate line numbers are in [`CODE_INDEX.md`](CODE_INDEX.md) (generated automatically, checked by QA S5.4).
> Architecture overview & design decisions: [`ARCHITECTURE.md`](ARCHITECTURE.md) · history & anti-regression: `docs/SIMIDE_CONVERSATION_AND_CONTEXT_LOG.md`.

---

## 1. How to find code (3 steps — MANDATORY for all agents)

> **src/05 (P143 MOD-4):** the `DOMContentLoaded` bootstrap, Project Folder Manager, HW catalog & Settings stay in `src/05`; Project Tree / `loadNodeIntoWorkspace` → `src/05b`; the Server tab & Python dashboard → `src/05c`. Local helpers are shared via `window.simide05Shared`. A "src/05" row may mean any of them — check `docs/CODE_INDEX.md`.

> **ES modules (P147 CLEAN-4, P148 CLEAN-4b):** the pure core lives in `src/modules/*.mjs` (`trace_bus`, `design_export`, `schematic_pages`, `schematic_tree`, `title_block_template`, `sheets_viewports`, `firmware_pin_usage`, `scenario_runner`, `nets`); imported by `src/00b_esm_core.js` and bundled by esbuild (FND-A2 M3, QA S5.23; Node tests link them with `tests_js/link_esm_for_tests.py`). Legacy files call `simideEsmPublish("<nama>")` at their original position; only `SIMIDE_GLOBALS` goes into `window`. **Edit pure functions in `.mjs`, not in the old src files.** New `window.X` globals are forbidden (lint `simide/window-global`).

> **P147 CLEAN-3 modules:** `src/02f` example data (`SIMIDE_EXAMPLE_SCHEMATICS`), `src/03d2` per-part popover sections. (`03c2`/`06b` were returned to 03c/06 in P149: mechanical splitting.) P149 clean code rules: cognitive complexity ≤ 15, nesting ≤ 4, parameters ≤ 5 (lint ratchet); > 80 lines is only a warning; see `docs/WORKING_METHOD.md` §4.8.
> **Lint & types (P147 CLEAN-1/2):** `node tools/lint.js` and `node tools/typecheck.js` must be green (QA S5.21/S5.22). The core data shapes (`SimidePart`, `SimideSchematic`, `SimidePartRenderer`, `SimidePartKeyRule`) are in `types/simide_types.d.ts`; use them via JSDoc.
> **Part renderer (P144 MOD-5):** adding/changing a part drawing = an entry in `SIMIDE_PART_RENDERERS` (`src/03b5` or `src/03b6`, matching family), not a new `if` branch in `buildPartVisualInner`. Which part goes to which renderer is a data rule in `SIMIDE_PART_KEY_RULES` (src/03b3, P146 MOD-8); `simidePartKeys(part)` gives the matching keys, `simidePartRendererFor(part)` the key that actually draws.

> **src/03b (P142 MOD-3):** offline parts & the Wokwi element engine stay in `src/03b`; board/catalog SVG & `renderIecSchematicSymbolSvg` → `src/03b2`; `buildPartVisualInner` → `src/03b3`; the single part renderer (`simideRenderPartElementHtml`, `simideGetPartPdfSource`), `renderSchematicCanvas`, `simideRenderLiveCanvas` → `src/03b4`. A "src/03b" row in this table may mean any of them — check `docs/CODE_INDEX.md`.

> **src/02 (P141 MOD-2):** Wokwi pins/layout → `src/02c`, schematic pages & `PART_CATALOG_SPECS` → `src/02d`, browser .ino parser & wire roles → `src/02e`; a "src/02" row in this table may mean any of them — check `docs/CODE_INDEX.md`.

> **Bridge (P140, real modules since P144 MOD-7):** `simide_bridge.py` is only the entry point; the content is in the modules `bridge_parts/b00…b80` (core constants → b00, runner/`main` → b80, project/files → b05, offline/state/QA → b10, board & compiler → b20, firmware twin → b30, node state & library → b40, GPIO matrix/cluster → b50, `/sim/*` API → b60, Flask shim & dashboard hook → b70). A "simide_bridge.py" row in this table means one of those parts; `grep -n <simbol> docs/CODE_INDEX.md` gives the exact file.

> **MANDATORY RULE BEFORE OPENING CODE OR PROPOSING A FEATURE:** Before opening a full source file (`src/*.js`, `simide_bridge.py`, `simide_desktop.py`) **or proposing a new feature**, every agent **MUST** check the §4 table below and then verify its existence in `docs/CODE_INDEX.md` (`grep -n <simbol> docs/CODE_INDEX.md`) so as not to waste tokens and not to propose a feature that already exists.

1. **Find the task** in the §4 table below → get the module + function/global name.
2. **Find the exact line** in the index: `grep -n "computeLiveErcSummary" docs/CODE_INDEX.md` → `src/03e_canvas_erc_crossprobe.js:812`.
3. **Read only that function** (e.g. `sed -n 812,870p src/03e_canvas_erc_crossprobe.js`), not the whole module — the largest modules are 6,000+ lines.

Other useful searches:

| Want to know | Command |
| :--- | :--- |
| Who calls function X | `grep -n "X(" src/*.js` |
| All globals exported by a module | `grep -n "window\." docs/CODE_INDEX.md \| grep 03e` |
| All bridge endpoints | `grep -n " route " docs/CODE_INDEX.md` |
| All Check run message codes | `grep -n -o "ERC-[A-Z0-9]*-[0-9]*" src/*.js \| sort -u` |
| DOM element by id | `grep -n 'id="xyz"' simide_studio_modular.html` then `grep -n "getElementById(\"xyz\")" src/*.js` |

---

## 2. Core data shapes

| Object | Location | Shape |
| :--- | :--- | :--- |
| `simState` | src/02 | Global application state: `activePreset`, `bridgeUrl`, `projectTree`, `running`, `serverRunning`, `mega1`/`mega2` (per-node sim state), `firmwareFiles`. |
| `currentSchematic` | src/02 | The schematic page currently shown (root **or** a sub-assembly page). The root is always `getRootMainSchematic()`. |
| Part | `schematic.parts[]` | `{ id, type, x, y, w, h, rotate, label, attrs: {…}, pins: [{ name, side, offset, desc }], sub_schematic? }`. Important `attrs`: `deviceTag` (manual IEC 81346-2), `abbr`/`abbrMeaning`, `funcText`, `mechLink`. |
| Conductor | `schematic.connections[]` | Tuple `[from, to, color, points[], meta]`, `from/to` = `"<partId>:<pin>"`, `meta = { id, label, role, cut, locked, xsec, ctype, ccode, terminal, cable, core }`. `cut:true` = opened; `locked:true` = manual route locked. |
| Cables (-W) | `schematic.cables[]` | `[{ tag: "-W1", type, cores, shield, length }]` (P97); linked to conductors via `conn[4].cable` & `conn[4].core`. |
| Sub-assembly | `part.sub_schematic` | `{ parts, connections }` — its own page; undo, Check run, and BOM honor this page. |
| Project tree | `simState.projectTree` | `{ nodes: [{ id, name, folder, ino_files, ino_content, layouts, … }], active_node_id, server_workspace, schematic_tree, toc_mode, abbreviations, cover, title_block, title_block_template, sheet_format }`; stored by the bridge in `projects/`. The Server tab state is read via `getServerWs()`. |
| Net graph | `buildSchematicNetGraph(schem)` (src/03) | Cached Union-Find: `isConnected(a,b)`, `getRoot(key)`, `getConnectedPeers(key)`, `aliasDeviceIds`. Static design variant: `simideBuildDesignNetGraph(schem)`. |
| Board pins | `WOKWI_NATIVE_PIN_INFO` (src/02) | The only source of physical board/part pins for Wokwi. GPIO validation per MCU family: `SIMIDE_BOARD_PIN_FAMILIES` (src/04). |

---

## 3. Main flows (who calls whom)

```
Edit model (drag, kabel, popover, Check run fix)
  └─ window.simideNotifySchematicChanged(reason, {canvas, sync})        [src/03]
       ├─ renderSchematicCanvas() / simideRenderLiveCanvas()             [src/03b]
       ├─ syncDiagramJsonTextFromSchematic()  (diagram.json)            [src/04]
       └─ window.simideRequestPaperRefresh()  → Paper Layout            [src/06]

Tick simulasi 1 dtk (setInterval "Main 1-second simulation loop")     [src/06]
  └─ stepFirmwareSimulation(1.0)                                         [src/04]
       └─ simideRenderLiveCanvas("tick")  — patch atribut live saja     [src/03b]   (QA R11.1: < 16 ms)

Check run (tab Verify / badge toolbar)
  └─ evaluateCircuitVerification() / computeLiveErcSummary()             [src/03e]
       └─ runRegisteredErcRules(schem, netGraph) → window.SIMIDE_ERC_RULES[]
            ├─ simideFirmwarePinErcRule      ERC-FW-001..003             [src/04]
            └─ simideDesignCheckRule         ERC-CON/PWR/DRC/TAG         [src/03f]

Bridge (127.0.0.1:5055): SimControlHandler.do_GET / do_POST            [bridge_parts/b60_control_api.py]
  └─ front-end memanggil lewat fetch (token otomatis dari src/00)
```

---

## 4. "Want to change X? See Y"

| Task | Module | Start from | Notes / contract |
| :--- | :--- | :--- | :--- |
| Add a board / physical pin | src/02 | `WOKWI_NATIVE_PIN_INFO`, board catalog | Top-view preview + user approval first. GPIO validation: `SIMIDE_BOARD_PIN_FAMILIES` (src/04). |
| Part appearance on canvas/Paper/PDF | src/03b | `simideRenderPartElementHtml`, `simideGetPartPdfSource` | One renderer for all three; SVG ids via `simideScopeSvgIds`. Test R5.1. |
| Conductor / pin style | src/03 | `window.SIMIDE_WIRE_STYLE` | One table for canvas, Paper, PDF. |
| Conductor routing, auto-arrange, **dragging a conductor segment** | src/03c | `computeAllArrangedWirePolylines` (router closure: `buildPinEscapeAndBypass`, lane candidates), `autoArrangeSchematicParts`, `startWireSegmentDrag` | The cache is keyed by `simideSchematicGeometryKey`. Dragging an orthogonal conductor segment uses a purple handle (`●`) + an automatic *bridge point* at the end pin. |
| Built-in example schematics (Groundtank Mega 1/Mega 2, sub-assembly) | src/02f (used by src/02) | `SIMIDE_EXAMPLE_SCHEMATICS[key](ctx)`, `createDefaultSchematic`, `createDefaultSubAssemblySchematic` | Data only; each entry returns a new object (P147). |
| Part / conductor popover | src/03d (+ per-part sections in src/03d2) | `openComponentPopover` (dispatcher), `SIMIDE_POPOVER_SECTIONS.<part>(ctx)`, `openWirePopover` | Pin numbers in UI text come from the firmware (`simideFirmwarePinForSymbols`), do not hardcode (P22). |
| Device tag (designator) | src/03 | `getIecDesignatorForPart(part, page?)`, `simideAutoDesignatorForPart`, `simideComputeDeviceTagMap`, `simideIecLetterForType` | Order: manual (`attrs.deviceTag`) → automatic unique numbering → free number per IEC 81346-2 letter. The example root page must not change (Node test). |
| Device tag field in the popover | src/03d + HTML `#popDeviceTagRow` | `simideSyncPopoverDeviceTag`, `simideCommitPopoverDeviceTag`, `simideSetPartDeviceTag` | Enter/blur saves, Esc cancels, Auto clears manual; undo is recorded. Duplicating a part & macros does not copy manual tags. |
| New Check run rule | src/03f (design) / src/04 (firmware) | `buildDesignCheckMessages` / `buildFirmwarePinErcMessages` | Contract in the `SIMIDE_ERC_RULES` comment (src/03). Cheap & side-effect free; tests in `tests_js/`. |
| Supply voltage limits | src/03f | `SIMIDE_SUPPLY_PIN_LIMITS` | Add an entry `{ family, pin, max, min }`. |
| BOM / netlist export | src/03f | `simideExportDesign(kind)`, `simideDesignBomCsv`, `simideDesignKicadNetlist`, `simideDesignSpiceNetlist` | Saved to `projects/<node>/exports/` via `/sim/save_disk_file`, browser download as fallback. |
| Firmware parser / pins from `.ino` | src/04 | `extractFirmwarePinUsage` (block `@@SIMIDE_FW_PIN_USAGE`) | Test: `tests_js/test_firmware_pin_usage.js`. |
| Per-tick simulation behavior | src/04 | `stepFirmwareSimulation`, `SimIdePinManager`, `SimIdeSignalRouter` | Tick < 16 ms; do not call `renderSchematicCanvas()` from the tick. Model fields that change every tick without being drawn must go into `SIMIDE_RENDER_UNUSED_NODE_KEYS` (src/03b, QA R11.3). |
| Model state machine (flow / override) | src/04 | `stepFlowMachine`, the `updateOverrideStateMachine` block ("Mirrors" comment), `simideModelParams` | State name = the name published by the firmware (`overrideStateName()`, `flowStateName()`); time from firmware constants. Verified by scenarios + `simideCompareTransitions`. |
| OLED / simulator status panel | src/04 | `simideFirmwareDisplayProfile`, `syncFirmwareDrivenStatusPanel` | Profile from the loaded firmware. |
| Serial Monitor commands | src/04 | `window.SIMIDE_SERIAL_COMMANDS`, `executeSerialCommand` | One table for HELP and dispatch. |
| Signal / trace recorder | src/04b | `simideAfterSimStep` (called from `stepFirmwareSimulation`), `simideSampleTrace`, `simideCreateTrace` | Only changes are recorded; 1 s resolution. Lanes: `pin:`, `mega1.`, `part:`, `plot:`. |
| Logic analyzer / serial plotter | src/04b | `simideRenderLogicAnalyzer`, `simideRenderSerialPlotter`, `simideTraceToVcd`, `simideParsePlotLine` | Offline SVG; live source or `simideAnalyzerState.scenarioTrace`. |
| UART / RS485 timing, ERC-BUS | src/04b | `simideExtractSerialConfigs`, `simideExtractRs485Control`, `simideUartTiming`, `simideRs485FrameTimeline`, `simideBusTimingMessages` | Read from the MCU firmware + the active node's bridge. |
| Scenario test runner | src/04c | `simideRunScenario`, `simideEvaluateScenario`, `simideExtractStateMachines`, `simideCompareTransitions`, `simideCompareGolden` | Snapshot + restore the model; an `at=k` action applies from step k+1. Project scenarios in `projects/<node>/scenarios/`, examples in `assets/examples/<ex>/scenarios/`. |
| Compile library diagnosis (LIB-1 A, P122) | simide_bridge.py | `analyze_and_compile_ino`, `_library_dir_access_report`, `_missing_headers_from_output`, `_find_arduino15_and_user_dirs`; results `library_access_blocked` / `missing_headers` / `native_cli_output` |
| AVR binary emulator avr8js (EMU-AVR8JS, P136) | src/04f + assets/vendor/avr8js + simide_bridge.py + src/04e | `simideAvrRuntime`, `SimideAvrTwin`, `simideAvrWorkerSource`, `simideAvrBoardSpec`, `build_avr_hex`, `/sim/avr/hex`, JS `startEmulator`, `routeUart`, `avrEngine`; QA S2.22 |
| Offline board SVG (Mega 2560, catalog parts), SVG fragment measuring, IEC 60617 symbols (MOD-3, P142) | src/03b2 | `renderAuthenticArduinoMega2560Svg`, `renderOfflineBoardSvg`, `renderOfflineGenericCatalogPartInner`, `simideMeasureSvgFragment`, `renderIecSchematicSymbolSvg` |
| Per-part visual markup: dispatcher + view entries (MOD-5, P144) | src/03b3 | `buildPartVisualInner`, `SIMIDE_PART_RENDERERS`, `SIMIDE_PART_KEY_RULES`, `simidePartKeys`, `simidePartRenderers`, `simidePartRendererFor` |
| Renderer entries per part family (MOD-5, P144) | src/03b5 + src/03b6 | `SIMIDE_PART_RENDERERS.push({ order, key, family, render })` + rules in `SIMIDE_PART_KEY_RULES`; QA S5.19 |
| Single part renderer canvas/Paper/PDF + live canvas tick path (MOD-3, P142) | src/03b4 | `simideRenderPartVisual`, `simideRenderPartElementHtml`, `simideGetPartPdfSource`, `renderSchematicCanvas`, `simideRenderLiveCanvas` |
| Wokwi physical pins, pin aliases, part layout/coordinates per mode (MOD-2, P141) | src/02c | `WOKWI_NATIVE_PIN_INFO`, `WOKWI_DIRECT_NATURAL_SIZES`, `WOKWI_PIN_NAME_ALIASES`, `resolveCanonicalPinForPart`, `getWokwiDirectEffectiveLayout`, `getPartModeLeft/Top`, `DEFAULT_EPLAN_SCHEM_COORDS` |
| Multi-page schematic pages, IEC part layout, part spec catalog (MOD-2, P141) | src/02d | `ensureSchematicPagesInitialized`, `createNewSchematicPage`, `deleteSchematicPage`, `getIecSchematicEffectiveLayout`, `getEffectivePartLayout`, `PART_CATALOG_SPECS` |
| Browser .ino parser/compiler, live firmware meta, wire role impact (MOD-2, P141) | src/02e | `parseAndCompileInoInBrowser`, `extractLiveInoAndDashboardMeta`, `buildRoleDynamicImpact`, `analyzeUniversalInoAndPyForWire`, `WIRE_ROLE_IMPACT` |
| TWIN-ALL: twin per MCU, UART link, virtual network, real software library (P135) | simide_bridge.py + assets/hostsim + src/04e | `_HOSTFW_TWINS`, `_HOSTFW_LINKS`, `link_host_firmware`, `_hostfw_find_library`, `host_firmware_events(tid='*')`, `/sim/hostfw/link`; JS `twins`, `startTwin`, `stopTwin`, `nodeTwinPlan`, `autoLink`, `simideTwin.list()`, `simideTwin.links()`; QA S2.21 |
| Universal twin: AVR/I2C/OLED/RTC/EEPROM library, A pins per board, fallback level source (P134) | assets/hostsim + simide_bridge.py + src/04e | `_hostfw_generated_header`, `_hostfw_board_define`, `_hostsim_signature`, `mcuPinNum`, `levelSource`, `switchLevel`, `window.simideSwitchLevel`, `LEGACY_BTN_PIN`, `window.simideLiveFxState`; prior art: `docs/OPEN_SOURCE_PRIOR_ART.md`; QA S2.20 |
| Live simulation effects on the Canvas (P133) | src/04e + src/03b + src/04 + src/01 | `window.simideTwin`, `computePartStates`, `simideTwinApplyPartAttrs`, `wireModel`, `simideLiveFxModel`, `simideLiveFxRefresh`, `simideGenericPanelHtml`, `#simideLiveFx`, `.simide-fx-*`; QA S2.19 |
| Firmware twin for the BLE dashboard (BLE-FW-1, P132) | simide_bridge.py + assets/hostsim + src/04d | `build_host_firmware`, `start_host_firmware`, `send_host_firmware`, `host_firmware_events`, `stop_host_firmware`, `_hostfw_lines`, `/sim/hostfw/*`; JS `twinStart`, `twinOnEvent`, `window.simideBleTwinState` (client: src/04e `window.simideTwin`); QA S2.18 |
| Per-project compile status & Start progress (P131) | simide_bridge.py + src/05 + src/01 | `_compile_cache_file`, `_compile_cache_key`, `_compile_cache_get`, `_compile_cache_put`, `_compile_cache_clear`, `analyze_and_compile_ino`, `simStartProgressBegin`, `#simideSimStartProgress`; QA S2.17 |
| Default BLE payload from firmware (P130) | src/04d + src/05 | `firmwareInitialValues`, `initialValueOf`, `simideBleInitialValueOf`, `simideBleStatusChanged` (hides `#serverFloatingControls`); QA S2.16 |
| .sim project file & file association (P129) | simide_bridge.py + simide_desktop.py + src/05 | `ensure_project_file`, `read_project_file`, `resolve_project_target`, `find_project_file`, `pick_native_file`, `take_open_request`, `queue_open_project_request`, `register_windows_file_association`, `simidePmPickProjectFile`, `simidePollOpenRequest`; QA S2.15 |
| OS folder dialog & open project (P128) | simide_bridge.py + src/05 + src/06 | `pick_native_folder`, `/sim/fs/pick_folder`, `simidePmPickFolder`, `simidePmOpenFolder`, class `simide-tree-loading`; QA S2.14 |
| Arbitrary offline CSS classes (P127) | tools/css_class_audit.js + run_full_simide_qa.js | `scan()`, `used()`; QA S2.13; the UI-CSS-1 block in `src/01_offline_tailwind.css`; rules `docs/UI_UX_RULES.md` |
| English UI language (P126) | tools/ui_language_scan.js + run_full_simide_qa.js | `scan()`, QA S2.12; rules & glossary `docs/UI_STYLE_RULES.md` §5; marker `simide-allow-id` for firmware text |
| Library Manager: view & remove libraries (LIB-2, P125) | simide_bridge.py + src/05 | `list_installed_libraries`, `uninstall_libraries`, `_library_depends`, `_LIB_REMOVABLE`; UI `window.simideOpenLibraryManager`, `#simideLibManager`, `#btnCheckInoLibraries`; QA R32.5 |
| One-click compile toolchain (P124) | simide_bridge.py + src/05 | `BOARD_MEMORY_LIMITS` (FQBN of all boards), `CORE_INDEX_URLS`, `toolchain_status`, `start_toolchain_setup`, `_toolchain_setup_worker`, `_install_arduino_cli`, `_installed_cores`; UI `window.simideOfferToolchainSetup`, `#simideToolchainDialog`; QA R32.4 |
| Install firmware libraries after confirmation (LIB-1 B, P123) | simide_bridge.py + src/05 | `resolve_missing_libraries`, `install_libraries`, `_detect_missing_library_headers`, `_available_headers`, `_rank_library_candidates`, `_LIB_OFFERED`, `library_header_map.json`; UI `window.simideOfferMissingLibraries`, `#simideLibDialog`, `#btnCheckInoLibraries`; QA R32.3 |
| Virtual BLE + Web Bluetooth dashboard (BLE-1, P119) | src/04d + src/05 | `simideBleProfileFromIno`, `simideBleFormatFields`, `simideBleRenderFormat`, `simideBleShimHtml`, `simideOpenBleDashboard`, `simideCloseBleDashboard`, `serverOpenBleDashboard` | GATT profile + JSON format from the main firmware; `navigator.bluetooth` shim via `postMessage`; firmware logic is not executed (behavioral). |
| 🎯 Main firmware (P119) | src/05 + bridge | `handleTreeSetMainIno`, `main_ino_user` | The user's choice wins over the ESP32/bridge classifier. |
| Generic / draft scenarios | src/04c | `simideBuildGenericScenarios`, `simideGenerateGenericScenarios`, `simideDraftScenarios` | Universal: from wired firmware inputs, -B sensors, UART links, -G sources. |
| diagram.json ⇄ canvas | src/04 | `syncDiagramJsonTextFromSchematic`, `applyDiagramJsonStringToSchematic` | |
| Split parts of the DOMContentLoaded handler, shared local bridge (MOD-4, P143) | src/05 + src/05b + src/05c | `window.simide05Shared`, `window.simide05InitProjectTree`, `window.simide05InitServerWorkspace` |
| Project Explorer / node | src/05b | `renderProjectTreeSidebar`, `loadNodeIntoWorkspace` | |
| Server tab (Python dashboard) | src/05 | `window.serverSetMainPy`, `serverBridgeRequest`, `startPythonDashboardNow` | `main_py` ONLY via 🎯 Set Main (P20). Preserve Universal Link & Match + Entry Route. |
| ES modules (CLEAN-4/4b) | src/00b (`00b_esm_core.js`) ← src/modules/*.mjs | `trace_bus.mjs`: `createTrace`, `uartTiming`, `extractSerialConfigs`, `busTimingMessages`, `SIMIDE_GLOBALS`; test linker `tests_js/link_esm_for_tests.py` | Edit `.mjs` (esbuild bundles it); lint/typecheck check `.mjs` as modules. |
| Paper Layout / PDF | src/06 | `exportActiveLayoutToPdf`, `buildTrueVectorPdfBytesFromLayoutDom`, `simideSavePdfBytes` | 1:1 parity with the canvas. A viewport can be locked to a page (`handleViewportPageChange`, option `pageId`). |
| Schematic pages (EPLAN): frame, `/page.col` references, navigation | src/03g (+ page data in src/02) | `simidePageFrameOf`, `simideRenderPageFrameSvg`, `simideXrefForPin`, `simideGotoXref`, `simideGotoDevice`, `simideWithSchemPage` | Pages only in the Schematic (IEC) view; Wiring = physical layout. The frame is drawn by one function for canvas, Paper and PDF. |
| Single-source title block (page frame, Paper Layout screen, PDF) | src/03g (pure block + glue) + src/06 | `simideTitleBlockCells`, `simideTitleBlockSvg`, `simideGetProjectTitleBlock`, `simideSetProjectTitleBlock`, `simideEditTitleBlock`, `simideLayoutTitleBlockCells` | Project data `projectTree.title_block` validated by the bridge (`_sanitize_title_block`). |
| Title block editor + template (rectangle, text, attribute, alignment) | src/03i | `simideOpenTitleBlockEditor`, `simideGetTitleBlockTemplate`, `simideSetTitleBlockTemplate`, `simideRenderTitleBlockTemplate`, `simideNormalizeTitleBlockTemplate`, `simideTitleBlockValuesFromCells` | Template in `projectTree.title_block_template`, validated by the bridge (`_sanitize_title_block_template`). |
| Nets (Package B1, P181, schema v3) | src/modules/nets.mjs (published in src/03f) | `simideResolveNets`, `simideNetOf`, `simideSetNetData`, `simideNormalizeNets`, `SIMIDE_NET_CLASSES` | Only nets with user data are stored (`diagram.nets`, bound by `anchor` = one connection point of the net); the rest are derived from the conductors. Bridge guard: `_sanitize_nets` (b05). B2/B4: `simideNetMessages` (ERC-NET), `simideRenumberWires`, `simideConductorWireNumbers`, `simideDeleteNet`, `simidePotentialGroups`, `simideWireListRows` / `simideWireListCsv`. |
| Multi-selection properties + Select similar (SEL-1/SEL-2, P181) | src/modules/selection.mjs (published in src/03f) + src/03d (popover rows, Settings › Shortcuts, key handler) | `simideCommonField`, `simideSetFieldOnParts`, `simideNormalizeLocation`, `simideGroupLockTarget`, `simideSimilarPartIds`, `SIMIDE_VARIES`, `SIMIDE_SELECTION_FIELDS`; module-local `simidePopoverParts`, `simideSetPopoverField`, `simideSyncPopoverProps`, `simideSelectSimilar` | Rows `popLocation` / `popManufacturer` / `popPartNumber` / `#popSimilarRow [data-similar]`; one undo step per field change; group Lock = one state; shortcut keys `similar` / `similarBy` in `simide.shortcuts`; Parts list tag gets `attrs.location`, BOM CSV Manufacturer / Part no.; QA R31.20. |
| Nets & wire numbers UI (B2/B4, P181) | src/03k (section "P181 B2/B4") + src/03c (Conductor style) | `simideEditNet`, `simideRenumberProjectWires`, `simideProbeNet`, `simideExportWireList`, `simideOpenNetsDialog` (module-local, opened from Reports ▾), `placeWireNumbers` | Popover fields `popWireNetName` / `popWireNetNo` / `popWireNetPotential`; labels `data-iec-wireno` in `simideRenderIecAnnotationsSvg`, Auto-Arrange rects `kind: "wireno"`; `conductorStyle.wireNumbers: false` hides them; Check run rule `simide-nets`. |
| diagram.json schema gate (FND-A4, ADR-0004) | src/modules/sheets_viewports.mjs + bridge b05 + tools | `simideMigrateDiagram`, `SIMIDE_DIAGRAM_SCHEMA`, `_keep_pre_upgrade_copy`, `KNOWN_ROOT` | Shape change = bump `SCHEMA` (JS + bridge) + migration + fixture `tests_js/fixtures/diagram_schema/v<N>_*.json`, then `node tools/diagram_schema.js --update` (QA S5.34). |
| Page = sheet: paper per page, viewports, named views, v1→v2 migration | src/03j + frame src/03g + PDF/print src/06 | `simideMigrateDiagram`, `simideFrameForSheet`, `simideSetPageSheetFormat`, `simideSaveViewport`, `simideRenderPageViewports`, `simideSaveNamedView`, `simideAddViewport` | Viewports in `schemPages[i].viewports`, paper in `schemPages[i].sheet` / `projectTree.sheet_format`. |
| Safe diagram save (rev, conflict, .bak) + Save button / Ctrl+S | src/04 + src/03j + bridge | `simidePostDiagramSave`, `simideShowSaveProblem`, `simideSaveNow`, `simideMarkDiagramDirty`, `_prepare_diagram_save`, `_write_text_safely` | 409 conflict/suspicious/newer_schema, 400 invalid. |
| Move / resize page frame + annotative text (P38) | src/03g + src/03j + src/06 (+ hooks 03b/03c) | `simideNormalizeFrameAdjust`, `simidePageFrameOf` (`frameAdjust`, `mmScale`), `simideSetFrameAdjust`, `simideResetFrame`, `simideFitFrameToContent`, `simideScaleSvgText`, `simideApplyTextScale`, `simideCanvasTextScale` |
| Viewport properties, page background color, frame/title block color (P48) | src/03j + src/03g + src/03i + src/03c + src/06 + src/05 | `simideOpenViewportProperties`, `simideOpenViewportDialog(id, geom, draft)`, `simideNormalizePageBackground`, `simidePageBackgroundOf`, `simidePageBackgroundHtml`, `simideSetPageBackground`, `simideOpenPageBackgroundDialog`, `simidePageBackgroundIsDark` |
| Active project folder for bridge writes (P48/P51) | simide_bridge.py | `get_active_project_dir`, `resolve_project_rel`, `project_nodes_dir`, `project_data_dir`, `is_simide_project_folder`, `switch_active_project`, `/sim/save_disk_file`, `/sim/project/scenarios` | A project = only the user's file folder (default `<SimIDE>/projects`, flat; old nested ones still work). Never `os.path.join(SIMIDE_BASE_DIR, "server_workspace" / "logs_sim" / "exports_pdf" / "projects")`. |
| Schematic Auto-Arrange: corridor width + Fit frame (P51) | src/03c + src/03j | `simideWidenSchematicCorridors`, `arrangeSchematicWiresAndParts`, `simideFitFrameToContent(pageId, opts)` | QA R30.1: no wire passes through a part, no part outside the frame. |
| IEC conductor routing (P52) | src/03c (+ grid in src/02) | `simideChannelRoutePass`, `simideFanInTrackPass`, `simideStraightenRouteJogs`, `simideRepairSpacingViolations`, `simideAvoidFourWayJunctions`, `simideGapCongestionNeeds`, `simideRouteSpacingViolations`, `simideRouteSegments` | Rules in `docs/CAD_LAYOUT_AND_SUBASSEMBLY.md` "IEC CONDUCTOR ROUTING RULES"; QA R30.2. |
| Interruption point label as a router obstacle (P54/P55) | src/03e + src/03c | `simideInterruptionFlagRects`, `simideIsLabelPinPoint`, `simideRepairSpacingViolations` (flag hits), `simideGapCongestionNeeds` (`cfg.flags`) | QA R30.4. |
| Windows desktop title bar + launcher auto-install (P60) | simide_desktop.py (C# hook) + start_simide.bat/.command + src/05 | `_install_windows_titlebar_hook`, `SimideTitlebarHook`, `window_start_drag`, `PY_OK_CODE`, `find_python` | Never use a Python WNDPROC; QA S2.8. |
| macOS desktop title bar, Universal Binary & auto-`clang` (P59/P80/P81/P88) | simide_desktop.py + start_simide.command + Start SimIDE.app + src/05 | `build_and_launch_macos_simide_app_bundle`, `_has_working_clang`, `pushTitlebarMetrics`, `window.simideNativeTitlebar` | Universal Binary compilation (`arm64`+`x86_64`, fallback to the older native SDK), auto-install of CLT `clang` & Python; `Start SimIDE.app` handles the loss of `+x` on Drive; QA S2.7. |
| Sub-assembly page = page (P56) | src/03h + 03j + 02 + 06 | `simideDisplayPageInfo` (key `<node>|sub:<id>|<page>`), `simideNameSubAssemblyPages`, `simidePlotPageSheets(ids, { schematic })` | QA R30.5. |
| Conductor route lock + manual route persistence (P53) | src/03c + 03d + 04 | `isConductorLocked`, `setConductorLocked`, `toggleSelectedConductorLock`, `simideSerializeConnMeta` | End parts are pinned during Auto-Arrange (`simState._arrangePinnedParts`); QA R30.3. |
| Conductor Style + canvas = print (P52) | src/03c + 03b + 04 + 06 | `simideConductorStyle`, `simideSetConductorStyle`, `simideOpenConductorStyleDialog`, `simideCanvasPlotStyle`, `simideConductorStroke` | One color function for canvas and PDF; `conductorStyle` is stored in `diagram.json`. |
| IEC text / 4 mm symbol grid / page fit check (P49) | src/02 + src/03b + src/03e + src/03g + src/03i + src/03j + src/06 | `SIMIDE_IEC_SYMBOL`, `buildBoundarySpec`, `renderIecSchematicSymbolSvg`, `renderSchematicTargetPortFlagsSvg`, `simidePageFitIssues` |
| Symbol text rules: box from text, pictogram measured & fitted (P50) | src/02 + src/03b | `buildBoundarySpec`, `SIMIDE_IEC_SYMBOL.centerMinW/H`, `simideMeasureSvgFragment`, `renderIecSchematicSymbolSvg` (`data-iec-pictogram`) |
| Offline part images + Help from the part library (P49) | src/02b + src/03b + src/05 | `SIMIDE_WOKWI_OFFLINE_SVG`, `simideOfflinePartSvg`, `renderWokwiElementPure1To1`, `simideHardwareCatalogKeys`, `simideHwPartSource`, `buildFallbackCodeExample` |
| Title block properties popup (Attribute \| Value) | src/03i | `simideOpenTitleBlockProperties`, `simideCloseTitleBlockProperties` | Also opened by double-clicking the title block (canvas, Paper Layout) and the Properties button in the page navigator. |
| Global title block template library + Pick filter | src/03i + bridge | `simideTitleBlockLibrary`, `simideTitleBlockHitTestAll`, `_title_block_lib_list`, `_title_block_lib_read` | Folder `assets/title_blocks/`; endpoint `/sim/title_blocks` (list/get/save/delete). |
| Page sheet: PDF / print / layout from a page (no layout) | src/06 | `simidePlotPageSheets`, `simideExportPagePdf`, `simidePrintPages`, `simideClearPrintSheets`, `simideCreateLayoutFromPage` | Fixed scale via the `fitFrame` option; 5 mm margin; print CSS in src/01. |
| Schematic Tree (project > group > node > page) | src/03h + panel in src/05 `renderProjectSchematicSubTab` | `simideSchematicIndex`, `simideGetTreeModel`, `simideRenderSchematicTree`, `simideTreeDrop`, `simideNormalizeTreeConfig`, `simideDisplayPageNumber` | The `projectTree.schematic_tree` configuration is validated by the bridge (`_sanitize_schematic_tree`). Project-wide page numbering. The page `⋮` menu contains the `+ Add viewport` option. |
| Deletion protection for Wiring-derived pages (P40) | src/02 + src/03h + src/05 | `isWiringDerivedSchematicPart`, `getWiringDerivedPartsOnPage`, `canDeleteSchematicPage`, `deleteSchematicPage` | A page that still contains schematic components derived from Wiring cannot be deleted (the `🗑️` button is disabled); a page containing a Viewport/empty may be deleted (except the last page). |
| Export per scope (project/group/node) | src/03h + src/06 | `simideExportTreePdf`, `simideExportTreeBom`, `simidePlotActiveNodePages`, `simideSavePdfBytes`, `simideSaveTextExport` | PDF with `group > node > page` bookmarks; the node is loaded temporarily then restored. |
| Page navigator | src/05 `renderProjectSchematicSubTab` + src/03g | `simideMovePage`, `simideReorderPage`, `simideDuplicatePage`, `simideEditPageDescription`, `simidePageCheckCounts`, `simideSetPageFrameVisible` | All operations via undo + sync diagram.json. |
| PDF of all pages | src/06 + src/03g | `simideExportAllPagesPdf`, `simidePdfAssemble` | One bookmark per page; `lay.__plotPageId` is cleaned up after plotting. |
| Undo / redo | src/06 | `window.pushSchematicHistory(label)` **before** mutation, `undoSchematicAction` | Per page (`<node>::<main|subId>`). |
| Custom part library | src/06 | `initCustomPartsLibrary`, `saveComponentToCustomPartLibrary` | |
| New bridge endpoint | simide_bridge.py | `SimControlHandler.do_GET` / `do_POST` | Path via `safe_join`, token required, no CORS; tests in `tests/test_bridge.py`. |
| Rewrite user dashboard CDN | simide_bridge.py | `OFFLINE_VENDOR_MAP`, `rewrite_html_offline` | Local vendor in `assets/vendor/<lib>/` + `VENDOR.json`. |
| Escape text to HTML | src/00 | `simideEscapeHtml/Attr` (aliases `simideH/simideA` in src/03) | All user/file text. |
| Release bundle | build_simide_bundle.py | `build_bundle`, `check_bundle` | Never delete `simide_studio.html`. |
| Interactive interruption point label: shape, drag, rotate, T-branch (P64–P67, P78) | src/03e + src/03d + src/03c | `simideIpLabelLayout`, `simideInterruptionFlagRects`, `renderSchematicTargetPortFlagsSvg` | Flag/arrow/text shape, per-label drag, 0°/90° rotation, T-branch when a labelled pin also has a conductor on the same page; rules in `docs/IEC_SCHEMATIC_RULES.md`. |
| IEC annotations: conductor data, inline terminals, contact mirrors (P68–P69) | src/03k | `simideRenderIecAnnotationsSvg`, `simideSetConductorData`, `simideNormalizeTerminalRef`, `simideContactMirrorRows`, `simideContactMirrorRects`, `simideConductorAnnotRects` | `BENCH-4/5/7`; one renderer for canvas, Paper, PDF; conductor annotations become Auto-Arrange obstacles; `ERC-TRM-001`. |
| Multi-scope table of contents (ToC) & paired numbering (P68–P77, P105) | src/03k + src/03h | `simideTocRows`, `simideTocPageSvg`, `simideTocPdfPages`, `simideApplyTocMode`, `simideSetPageNumbering` | Mode `system` vs `project` (`projectTree.toc_mode`); the project ToC uses the `Structure (=)` column (without the non-IEC Sub-assembly column). |
| EPLAN report pages + automatic continuation: Parts list, Terminal, Cable, Abbrev, PLC I/O (P96–P101) | src/03k + src/03b + src/03g | `SIMIDE_REPORT_KINDS`, `simideSyncReportPages`, `simideReportPageSvg`, `simidePartsListRows`, `simideTerminalRows`, `simideCableListRows`, `simideAbbreviationRows`, `simideIoListRows`, `simideReportsButton` | `kind`: `partslist`, `terminals`, `cables`, `abbrev`, `iolist`; continuation pages `(1/2)` automatic; DOCUMENT TYPE automatic. |
| Multi-core `-W` cables, shield & cable ERC (P97) | src/03k + src/04 | `simideCablesOf`, `simideSetCable`, `simideSetConductorCable`, `simideCableAnnotSvg`, `simideOpenCablesDialog` | Dashed cable definition line + shield; `ERC-CBL-001..003`. |
| Project/device abbreviation registry & `ERC-ABR-001` (P98) | src/03k + src/03d + src/05 + bridge | `SIMIDE_COMMON_ABBREVIATIONS`, `simideProjectAbbreviations`, `simideSaveProjectAbbreviations`, `simideSetPartAbbreviation`, `simideRenderAbbrSettings`, `_sanitize_abbreviations` | Managed in the component popover & ⚙ Settings › Project › Abbreviations. |
| Live firmware PLC I/O, function text, mechanical lines & Generate from firmware (P101) | src/03k + src/03e + src/03d | `simideMcuPinIo`, `simideMechLinks`, `simideDeviceAnnotSvg`, `simideSetPartFunctionAndLink`, `simideFirmwareDeviceProposals`, `simideOpenFirmwareGenerator` | `BENCH-9/10`; non-destructive preview; `funcText` & `mechLink` become Auto-Arrange obstacles. |
| Locked IEC 61355 report page order & Cover sheet (P102–P104) | src/03k + src/02 + src/03g + src/03h + bridge | `SIMIDE_REPORT_PAGE_ORDER`, `simideOrderReportPages`, `simideCoverPageSvg`, `simideOpenCoverProperties`, `simideRenderCoverSettings`, `_sanitize_cover` | Front (`cover`→`toc`→`abbrev`) → middle (schematic + sub-assembly) → back (`iolist`→`terminals`→`cables`→`partslist`); the cover is edited via double-click or ⚙ Settings › Cover page. |
| Unified `Export ▾` popover & EPLAN numbering label (P82/P86) | src/03h + src/05 | `simideOpenExportPopover`, `simideCloseExportPopover`, `simideDisplayPageNumber` | One export entry point (This Page / Active System / Whole Project); button `#schemTreeNumbering` = `No.: Continuous` / `No.: Per System`. |
| EPLAN UI governance: uniform menubar, single ERC, ⚙ Settings dialog, modal MutationObserver & `.simide-pop` popover (P88–P94) | src/00 + src/01 + src/03d + src/03e + src/05 + HTML | `simideUpdateErcMenuButton`, `simideOpenErcVerify`, `simideOpenSettings`, `simideShowSettingsCategory`, `simideCloseSettings` | Mandatory rules in `docs/UI_STYLE_RULES.md`; do not use arbitrary Tailwind classes in offline CSS; QA `R30.6`. |
| Wiring ↔ Pages toggle follows selection + AutoCAD Multiselect, Select/Pan, Shortcut & group Rotate (P106–P111) | src/03d + src/03e + src/03b + src/05 + src/06 | `toggleCanvasViewMode`, `simideCenterOnPartDom`, `simideSelectedPartIds`, `simideIsPartSelected`, `simideSetSelection`, `simideSelectInRect`, `simideToggleCanvasSelectMode`, `simideShortcuts`, `simideRenderShortcutSettings` | Closing a popover with `×` does not unselect; Window (blue) vs Crossing (green); Select & Pan buttons in menubar Row 1; `Esc` returns to Pan; group rotation *in-place* vs *group center*; QA `R31.12–R31.14`. |
| Roadmap HTML generator (P95) | tools/build_roadmap_html.py | `build_roadmap_html.py` | Generates `SIMIDE_ROADMAP_RESUME.html` + `<meta name="simide-source-sha256">`; must be run on every roadmap edit (QA S5.10). |
| Firmware profile: ESP32 role, automatic platformio.ini/simide.toml (P118) | simide_bridge.py, src/05 | `_classify_ino_role_and_board`, `_write_node_build_configs`, `classifyInoRoleAndBoard`, `simideNodeHasRealAvrMain` | ESP32 = bridge only when there is a non-ESP main firmware; the config is written when the main firmware is active, user-edited files are preserved. |
| Skills shared by all agents (P117) | Skills/, tools/build_skills_bundle.py | `build_skills_bundle.py` | Validation + `Skills/README.md` index + `SimIDE_Skills_Bundle.zip` zip; `--check` = QA S5.14; build and `--check` automatically sync changed skills to the personal Claude skills (P151; `--no-install` to skip) and update the claude.ai upload queue (P153; `--upload-status`, `--mark-uploaded`). |
| Version rollback guard (P116) | tools/release_manifest.py, run_full_simide_qa.js | `release_manifest.py` | `--write` after green QA before sync (manifest in the project + a local copy outside Drive with sha256 history); `--check` = QA S5.13: fails if the folder/files roll back to an old release. |
| QA & Dynamic QA `--only=` (P93) | run_full_simide_qa.js, qa/ | `staticSuites`, `unitSuites`, `qa/simide_runtime_suites.js` | Supports `--only=R30.6,R26` for quick view iteration (`SCOPED GREEN`); full QA is mandatory before the final Drive sync. |

---

## 5. Registry & global contracts

| Global | Owner | Used by |
| :--- | :--- | :--- |
| `window.SIMIDE_ERC_RULES` | src/03 (contract) | src/04 (ERC-FW), src/03f (ERC-CON/PWR/DRC/TAG), run by `runRegisteredErcRules` (src/03e) |
| `window.SIMIDE_WIRE_STYLE` | src/03 | src/03b, src/03c, src/06 |
| `window.SIMIDE_SERIAL_COMMANDS` | src/04 | Serial Monitor |
| `SIMIDE_SUPPLY_PIN_LIMITS` | src/03f | ERC-PWR-001 |
| `SIMIDE_BOARD_PIN_FAMILIES` | src/04 | ERC-FW-003, ERC-DRC-001, popover |
| `WOKWI_NATIVE_PIN_INFO` | src/02 | renderer, net graph, netlist export |
| `OFFLINE_VENDOR_MAP` | simide_bridge.py | dashboard rewriter |
| `window.simideTrace` | src/04b | Analyzer, scenario runner (separate trace per run) |
| `window.simideScenarioLibrary` | src/04c | Analyzer tab (`project`, `examples`, `generic`, `drafts`) |

### Check run message codes

| Code | Meaning | Module |
| :--- | :--- | :--- |
| ERC-FW-001 / 002 / 003 | Pin in the schematic not declared by the firmware / declared but not wired / firmware pin invalid or flash | src/04 |
| ERC-CON-001 | Device is wired but not a single 0 V/GND point is connected | src/03f |
| ERC-CON-002 | Device is wired but not a single supply point is connected (MCU boards skipped: may be USB-powered) | src/03f |
| ERC-CON-003 (info) | Device with no conductor at all | src/03f |
| ERC-CON-004 | Conductor end points to a device that does not exist on this page | src/03f |
| ERC-PWR-001 | Supply voltage outside the pin limits (e.g. > 3.6 V into the ESP32 3V3) | src/03f |
| ERC-PWR-002 | Two different voltage sources on one net | src/03f |
| ERC-DRC-001 | Conductor on an SPI flash GPIO (ESP32-C3 GPIO12–17, ESP32 GPIO6–11, …) | src/03f |
| ERC-TAG-001 | Duplicate device tag on one page | src/03f |
| ERC-TAG-002 | Manual tag does not match the IEC 81346-2 class of the device type | src/03f |
| ERC-SUB-001 | Sub-assembly parent pin ≠ the interface terminal inside it | src/03f |
| ERC-PAGE-001 | Device assigned to a report page (cover, ToC, lists) — devices belong on circuit pages (IEC-G1, P181) | src/03f + modules/design_export |
| ERC-COL-001 | GNYE on a conductor that is not PE, or a coded PE conductor that is not GNYE (IEC 60445, IEC-G2) | src/03f + modules/design_export |
| ERC-COL-002 (info) | BU on a conductor that is not the neutral although the design has a neutral (IEC 60445) | src/03f + modules/design_export |
| ERC-TRM-001 | Inline terminal number used by two conductors | src/03k |
| ERC-NET-001 | Two net definitions on one conductor network (first is used) | src/03k + modules/nets |
| ERC-NET-002 (warning) | Net definition whose anchor point is on no conductor (data not shown) | src/03k + modules/nets |
| ERC-NET-003 | One wire number or user net name on two nets that are not connected | src/03k + modules/nets |
| ERC-CBL-001 | -W cable: more conductors than cores | src/03k |
| ERC-CBL-002 | -W cable: one core used by two conductors | src/03k |
| ERC-CBL-003 | Conductor uses a -W cable that has not been defined | src/03k |
| ERC-ABR-001 | Uppercase abbreviation in a device label is not explained yet (Abbreviation popover / ⚙ Settings › Abbreviations) | src/03k |
| ERC-BUS-001 | RS485 DE/RE released without `flush()` after the last write (last byte lost) | src/04b |
| ERC-BUS-002 | MCU ↔ bridge UART baud / format differ | src/04b |
| ERC-BUS-003 | Write to the RS485 port outside the DE HIGH…LOW window | src/04b |
| ERC-RULE-FAILED (info) | A rule threw an error (Check run keeps going) | src/03e |

---

## 6. Pure blocks tested in Node

Blocks between the following markers must not touch the DOM so that they can be loaded by `vm` in Node:

| Marker | Module | Test |
| :--- | :--- | :--- |
| `@@SIMIDE_FW_PIN_USAGE_BEGIN/END` | src/04 | `tests_js/test_firmware_pin_usage.js` |
| `@@SIMIDE_DESIGN_EXPORT_BEGIN/END` | src/03f | `tests_js/test_design_export.js` |
| `@@SIMIDE_PAGES_BEGIN/END` | src/03g | `tests_js/test_schematic_pages.js` |
| `@@SIMIDE_SCHEM_TREE_BEGIN/END` | src/03h | `tests_js/test_schematic_tree.js` |
| `@@SIMIDE_TB_TEMPLATE_BEGIN/END` | src/03i | `tests_js/test_title_block_template.js` |
| `@@SIMIDE_SHEETS_BEGIN/END` | src/03j | `tests_js/test_sheets_viewports.js` |
| `@@SIMIDE_TRACE_BUS_BEGIN/END` | src/04b | `tests_js/test_trace_scenarios.js` |
| `@@SIMIDE_SCENARIO_BEGIN/END` | src/04c | `tests_js/test_trace_scenarios.js` |

---

## 7. Checklist after changing code

```bash
node --check src/<modul>.js                 # setiap .js yang diubah
python3 build_simide_bundle.py              # setelah menaikkan ?v= di SEMUA tag src/
node tools/build_code_index.js              # perbarui docs/CODE_INDEX.md (QA S5.4)
python3 tools/build_roadmap_html.py         # bila SIMIDE_ROADMAP_RESUME.md berubah (QA S5.10)
node run_full_simide_qa.js                  # wajib exit 0 (atau --only=... saat iterasi CSS saja)
```

Then: a "Request N" entry at the end of Chapter 2 of the log, update the related `docs/*.md` (including the §4 table in this file if there is a new main module/function), and sync to Drive with a `_prev_` archive.
