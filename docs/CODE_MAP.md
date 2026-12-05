# SimIDE — Peta Kode (Code Map)

> Peta navigasi untuk manusia dan agen AI: **di mana** sesuatu diubah dan **kontrak apa** yang harus dijaga.
> Dokumen ini sengaja menyebut **nama simbol, bukan nomor baris** (nomor baris berubah di setiap revisi).
> Nomor baris yang selalu akurat ada di [`CODE_INDEX.md`](CODE_INDEX.md) (dibangkitkan otomatis, dicek QA S5.4).
> Gambaran arsitektur & keputusan desain: [`ARCHITECTURE.md`](ARCHITECTURE.md) · riwayat & anti-regresi: `docs/SIMIDE_CONVERSATION_AND_CONTEXT_LOG.md`.

---

## 1. Cara mencari kode (3 langkah — WAJIB untuk semua agen)

> **src/05 (P143 MOD-4):** bootstrap `DOMContentLoaded`, Project Folder Manager, katalog HW & Settings tetap di `src/05`; Project Tree / `loadNodeIntoWorkspace` → `src/05b`; tab Server & dashboard Python → `src/05c`. Lokal bersama lewat `window.simide05Shared`. Baris "src/05" bisa berarti salah satunya — cek `docs/CODE_INDEX.md`.

> **ES modules (P147 CLEAN-4, P148 CLEAN-4b):** inti murni ada di `src/modules/*.mjs` (`trace_bus`, `design_export`, `schematic_pages`, `schematic_tree`, `title_block_template`, `sheets_viewports`, `firmware_pin_usage`, `scenario_runner`); ditautkan oleh `python3 tools/build_esm_modules.py` ke `src/00b_esm_modules.gen.js` (jangan diedit, QA S5.23). File lama memanggil `simideEsmPublish("<nama>")` di posisi asalnya; hanya `SIMIDE_GLOBALS` yang masuk `window`. **Edit fungsi murni di `.mjs`, bukan di file src lama.** Global `window.X` baru dilarang (lint `simide/window-global`).

> **Modul P147 CLEAN-3:** `src/02f` data contoh (`SIMIDE_EXAMPLE_SCHEMATICS`), `src/03d2` bagian popover per part. (`03c2`/`06b` dikembalikan ke 03c/06 di P149: pemecahan mekanis.) Aturan clean code P149: cognitive complexity ≤ 15, nesting ≤ 4, parameter ≤ 5 (lint ratchet); > 80 baris hanya peringatan; lihat `docs/WORKING_METHOD.md` §4.8.
> **Lint & tipe (P147 CLEAN-1/2):** `node tools/lint.js` dan `node tools/typecheck.js` wajib hijau (QA S5.21/S5.22). Bentuk data inti (`SimidePart`, `SimideSchematic`, `SimidePartRenderer`, `SimidePartKeyRule`) ada di `types/simide_types.d.ts`; pakai lewat JSDoc.
> **Renderer part (P144 MOD-5):** tambah/ubah gambar part = entri di `SIMIDE_PART_RENDERERS` (`src/03b5` atau `src/03b6`, keluarga sesuai), bukan cabang `if` baru di `buildPartVisualInner`. Part mana ke renderer mana = aturan data di `SIMIDE_PART_KEY_RULES` (src/03b3, P146 MOD-8); `simidePartKeys(part)` memberi kunci yang cocok, `simidePartRendererFor(part)` kunci yang benar-benar menggambar.

> **src/03b (P142 MOD-3):** part offline & mesin elemen Wokwi tetap di `src/03b`; SVG board/katalog & `renderIecSchematicSymbolSvg` → `src/03b2`; `buildPartVisualInner` → `src/03b3`; satu renderer part (`simideRenderPartElementHtml`, `simideGetPartPdfSource`), `renderSchematicCanvas`, `simideRenderLiveCanvas` → `src/03b4`. Baris "src/03b" di tabel ini bisa berarti salah satunya — cek `docs/CODE_INDEX.md`.

> **src/02 (P141 MOD-2):** pin Wokwi/layout → `src/02c`, halaman skematik & `PART_CATALOG_SPECS` → `src/02d`, parser .ino browser & peran kabel → `src/02e`; baris "src/02" di tabel ini bisa berarti salah satunya — cek `docs/CODE_INDEX.md`.

> **Bridge (P140, modul sungguhan sejak P144 MOD-7):** `simide_bridge.py` hanya titik masuk; isi ada di modul `bridge_parts/b00…b80` (konstanta inti → b00, runner/`main` → b80, proyek/file → b05, offline/state/QA → b10, board & compiler → b20, firmware twin → b30, node state & library → b40, GPIO matrix/cluster → b50, API `/sim/*` → b60, Flask shim & hook dashboard → b70). Baris "simide_bridge.py" di tabel ini berarti salah satu bagian itu; `grep -n <simbol> docs/CODE_INDEX.md` memberi file pastinya.

> **ATURAN WAJIB SEBELUM BUKA KODE ATAU USULKAN FITUR:** Sebelum membuka file sumber penuh (`src/*.js`, `simide_bridge.py`, `simide_desktop.py`) **atau mengusulkan fitur baru**, setiap agen **WAJIB** mengecek tabel §4 di bawah lalu memverifikasi keberadaannya di `docs/CODE_INDEX.md` (`grep -n <simbol> docs/CODE_INDEX.md`) agar tidak boros token dan tidak mengusulkan fitur yang sebenarnya sudah ada.

1. **Cari tugasnya** di tabel §4 di bawah → dapat modul + nama fungsi/global.
2. **Cari baris pastinya** di indeks: `grep -n "computeLiveErcSummary" docs/CODE_INDEX.md` → `src/03e_canvas_erc_crossprobe.js:812`.
3. **Baca hanya fungsi itu** (mis. `sed -n 812,870p src/03e_canvas_erc_crossprobe.js`), bukan seluruh modul — modul terbesar 6.000+ baris.

Pencarian lain yang berguna:

| Ingin tahu | Perintah |
| :--- | :--- |
| Siapa memanggil fungsi X | `grep -n "X(" src/*.js` |
| Semua global yang diekspor modul | `grep -n "window\." docs/CODE_INDEX.md \| grep 03e` |
| Semua endpoint bridge | `grep -n " route " docs/CODE_INDEX.md` |
| Semua kode pesan Check run | `grep -n -o "ERC-[A-Z0-9]*-[0-9]*" src/*.js \| sort -u` |
| Elemen DOM by id | `grep -n 'id="xyz"' simide_studio_modular.html` lalu `grep -n "getElementById(\"xyz\")" src/*.js` |

---

## 2. Bentuk data inti

| Objek | Lokasi | Bentuk |
| :--- | :--- | :--- |
| `simState` | src/02 | State global aplikasi: `activePreset`, `bridgeUrl`, `projectTree`, `running`, `serverRunning`, `mega1`/`mega2` (state sim per node), `firmwareFiles`. |
| `currentSchematic` | src/02 | Halaman skematik yang sedang tampil (root **atau** halaman sub-assembly). Root selalu `getRootMainSchematic()`. |
| Part | `schematic.parts[]` | `{ id, type, x, y, w, h, rotate, label, attrs: {…}, pins: [{ name, side, offset, desc }], sub_schematic? }`. `attrs` penting: `deviceTag` (manual IEC 81346-2), `abbr`/`abbrMeaning`, `funcText`, `mechLink`. |
| Conductor | `schematic.connections[]` | Tuple `[from, to, color, points[], meta]`, `from/to` = `"<partId>:<pin>"`, `meta = { id, label, role, cut, locked, xsec, ctype, ccode, terminal, cable, core }`. `cut:true` = dibuka; `locked:true` = rute manual terkunci. |
| Cables (-W) | `schematic.cables[]` | `[{ tag: "-W1", type, cores, shield, length }]` (P97); dihubungkan ke konduktor via `conn[4].cable` & `conn[4].core`. |
| Sub-assembly | `part.sub_schematic` | `{ parts, connections }` — halaman sendiri; undo, Check run, dan BOM menghormati halaman ini. |
| Project tree | `simState.projectTree` | `{ nodes: [{ id, name, folder, ino_files, ino_content, layouts, … }], active_node_id, server_workspace, schematic_tree, toc_mode, abbreviations, cover, title_block, title_block_template, sheet_format }`; disimpan bridge di `projects/`. State tab Server dibaca lewat `getServerWs()`. |
| Net graph | `buildSchematicNetGraph(schem)` (src/03) | Union-Find ter-cache: `isConnected(a,b)`, `getRoot(key)`, `getConnectedPeers(key)`, `aliasDeviceIds`. Varian desain statis: `simideBuildDesignNetGraph(schem)`. |
| Pin board | `WOKWI_NATIVE_PIN_INFO` (src/02) | Satu-satunya sumber pin fisik board/part Wokwi. Validasi GPIO per keluarga MCU: `SIMIDE_BOARD_PIN_FAMILIES` (src/04). |

---

## 3. Alur utama (siapa memanggil siapa)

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

## 4. "Mau mengubah X? Lihat Y"

| Tugas | Modul | Mulai dari | Catatan / kontrak |
| :--- | :--- | :--- | :--- |
| Tambah board / pin fisik | src/02 | `WOKWI_NATIVE_PIN_INFO`, katalog board | Preview tampak atas + persetujuan user dulu. Validasi GPIO: `SIMIDE_BOARD_PIN_FAMILIES` (src/04). |
| Tampilan part di canvas/Paper/PDF | src/03b | `simideRenderPartElementHtml`, `simideGetPartPdfSource` | Satu renderer untuk ketiganya; ID SVG lewat `simideScopeSvgIds`. Uji R5.1. |
| Gaya konduktor / pin | src/03 | `window.SIMIDE_WIRE_STYLE` | Satu tabel untuk canvas, Paper, PDF. |
| Routing konduktor, auto-arrange, **geser segmen konduktor** | src/03c | `computeAllArrangedWirePolylines` (closure router: `buildPinEscapeAndBypass`, kandidat lajur), `autoArrangeSchematicParts`, `startWireSegmentDrag` | Cache dikunci oleh `simideSchematicGeometryKey`. Geser segmen konduktor ortogonal memakai handle ungu (`●`) + *bridge point* otomatis di pin ujung. |
| Skematik contoh bawaan (Groundtank Mega 1/Mega 2, sub-assembly) | src/02f (dipakai src/02) | `SIMIDE_EXAMPLE_SCHEMATICS[key](ctx)`, `createDefaultSchematic`, `createDefaultSubAssemblySchematic` | Data saja; tiap entri mengembalikan objek baru (P147). |
| Popover part / konduktor | src/03d (+ bagian per part di src/03d2) | `openComponentPopover` (dispatcher), `SIMIDE_POPOVER_SECTIONS.<part>(ctx)`, `openWirePopover` | Nomor pin di teks UI dari firmware (`simideFirmwarePinForSymbols`), jangan hardcode (P22). |
| Device tag (designator) | src/03 | `getIecDesignatorForPart(part, page?)`, `simideAutoDesignatorForPart`, `simideComputeDeviceTagMap`, `simideIecLetterForType` | Urutan: manual (`attrs.deviceTag`) → otomatis bernomor unik → nomor bebas per huruf IEC 81346-2. Halaman root contoh tidak boleh berubah (uji Node). |
| Kolom Device tag di popover | src/03d + HTML `#popDeviceTagRow` | `simideSyncPopoverDeviceTag`, `simideCommitPopoverDeviceTag`, `simideSetPartDeviceTag` | Enter/blur simpan, Esc batal, Auto hapus manual; undo dicatat. Duplikasi part & makro tidak menyalin tag manual. |
| Aturan Check run baru | src/03f (desain) / src/04 (firmware) | `buildDesignCheckMessages` / `buildFirmwarePinErcMessages` | Kontrak di komentar `SIMIDE_ERC_RULES` (src/03). Murah & tanpa efek samping; tes di `tests_js/`. |
| Batas tegangan suplai | src/03f | `SIMIDE_SUPPLY_PIN_LIMITS` | Tambah entri `{ family, pin, max, min }`. |
| Ekspor BOM / netlist | src/03f | `simideExportDesign(kind)`, `simideDesignBomCsv`, `simideDesignKicadNetlist`, `simideDesignSpiceNetlist` | Disimpan ke `projects/<node>/exports/` via `/sim/save_disk_file`, fallback unduhan browser. |
| Parser firmware / pin dari `.ino` | src/04 | `extractFirmwarePinUsage` (blok `@@SIMIDE_FW_PIN_USAGE`) | Tes: `tests_js/test_firmware_pin_usage.js`. |
| Perilaku simulasi per tick | src/04 | `stepFirmwareSimulation`, `SimIdePinManager`, `SimIdeSignalRouter` | Tick < 16 ms; jangan panggil `renderSchematicCanvas()` dari tick. Field model yang berubah tiap tick tanpa digambar wajib masuk `SIMIDE_RENDER_UNUSED_NODE_KEYS` (src/03b, QA R11.3). |
| State machine model (flow / override) | src/04 | `stepFlowMachine`, blok `updateOverrideStateMachine` (komentar "Mirrors"), `simideModelParams` | Nama state = nama terbitan firmware (`overrideStateName()`, `flowStateName()`); waktu dari konstanta firmware. Diverifikasi skenario + `simideCompareTransitions`. |
| OLED / panel status simulator | src/04 | `simideFirmwareDisplayProfile`, `syncFirmwareDrivenStatusPanel` | Profil dari firmware yang dimuat. |
| Perintah Serial Monitor | src/04 | `window.SIMIDE_SERIAL_COMMANDS`, `executeSerialCommand` | Satu tabel untuk HELP dan dispatch. |
| Perekam sinyal / trace | src/04b | `simideAfterSimStep` (dipanggil dari `stepFirmwareSimulation`), `simideSampleTrace`, `simideCreateTrace` | Hanya perubahan dicatat; resolusi 1 s. Lane: `pin:`, `mega1.`, `part:`, `plot:`. |
| Logic analyzer / serial plotter | src/04b | `simideRenderLogicAnalyzer`, `simideRenderSerialPlotter`, `simideTraceToVcd`, `simideParsePlotLine` | SVG offline; sumber live atau `simideAnalyzerState.scenarioTrace`. |
| Timing UART / RS485, ERC-BUS | src/04b | `simideExtractSerialConfigs`, `simideExtractRs485Control`, `simideUartTiming`, `simideRs485FrameTimeline`, `simideBusTimingMessages` | Dibaca dari firmware MCU + bridge node aktif. |
| Scenario test runner | src/04c | `simideRunScenario`, `simideEvaluateScenario`, `simideExtractStateMachines`, `simideCompareTransitions`, `simideCompareGolden` | Snapshot + restore model; aksi `at=k` berlaku mulai langkah k+1. Skenario proyek di `projects/<node>/scenarios/`, contoh di `assets/examples/<ex>/scenarios/`. |
| Diagnosis library compile (LIB-1 A, P122) | simide_bridge.py | `analyze_and_compile_ino`, `_library_dir_access_report`, `_missing_headers_from_output`, `_find_arduino15_and_user_dirs`; hasil `library_access_blocked` / `missing_headers` / `native_cli_output` |
| Emulator biner AVR avr8js (EMU-AVR8JS, P136) | src/04f + assets/vendor/avr8js + simide_bridge.py + src/04e | `simideAvrRuntime`, `SimideAvrTwin`, `simideAvrWorkerSource`, `simideAvrBoardSpec`, `build_avr_hex`, `/sim/avr/hex`, JS `startEmulator`, `routeUart`, `avrEngine`; QA S2.22 |
| SVG board offline (Mega 2560, part katalog), ukur fragmen SVG, simbol IEC 60617 (MOD-3, P142) | src/03b2 | `renderAuthenticArduinoMega2560Svg`, `renderOfflineBoardSvg`, `renderOfflineGenericCatalogPartInner`, `simideMeasureSvgFragment`, `renderIecSchematicSymbolSvg` |
| Markup visual per part: dispatcher + entri tampilan (MOD-5, P144) | src/03b3 | `buildPartVisualInner`, `SIMIDE_PART_RENDERERS`, `SIMIDE_PART_KEY_RULES`, `simidePartKeys`, `simidePartRenderers`, `simidePartRendererFor` |
| Entri renderer per keluarga part (MOD-5, P144) | src/03b5 + src/03b6 | `SIMIDE_PART_RENDERERS.push({ order, key, family, render })` + aturan di `SIMIDE_PART_KEY_RULES`; QA S5.19 |
| Satu renderer part canvas/Paper/PDF + jalur tick kanvas live (MOD-3, P142) | src/03b4 | `simideRenderPartVisual`, `simideRenderPartElementHtml`, `simideGetPartPdfSource`, `renderSchematicCanvas`, `simideRenderLiveCanvas` |
| Pin fisik Wokwi, alias pin, layout/koordinat part per mode (MOD-2, P141) | src/02c | `WOKWI_NATIVE_PIN_INFO`, `WOKWI_DIRECT_NATURAL_SIZES`, `WOKWI_PIN_NAME_ALIASES`, `resolveCanonicalPinForPart`, `getWokwiDirectEffectiveLayout`, `getPartModeLeft/Top`, `DEFAULT_EPLAN_SCHEM_COORDS` |
| Halaman skematik multi-page, layout IEC part, katalog spesifikasi part (MOD-2, P141) | src/02d | `ensureSchematicPagesInitialized`, `createNewSchematicPage`, `deleteSchematicPage`, `getIecSchematicEffectiveLayout`, `getEffectivePartLayout`, `PART_CATALOG_SPECS` |
| Parser/compiler .ino di browser, meta firmware live, dampak peran kabel (MOD-2, P141) | src/02e | `parseAndCompileInoInBrowser`, `extractLiveInoAndDashboardMeta`, `buildRoleDynamicImpact`, `analyzeUniversalInoAndPyForWire`, `WIRE_ROLE_IMPACT` |
| TWIN-ALL: twin per MCU, link UART, jaringan virtual, library software asli (P135) | simide_bridge.py + assets/hostsim + src/04e | `_HOSTFW_TWINS`, `_HOSTFW_LINKS`, `link_host_firmware`, `_hostfw_find_library`, `host_firmware_events(tid='*')`, `/sim/hostfw/link`; JS `twins`, `startTwin`, `stopTwin`, `nodeTwinPlan`, `autoLink`, `simideTwin.list()`, `simideTwin.links()`; QA S2.21 |
| Twin universal: library AVR/I2C/OLED/RTC/EEPROM, pin A per board, sumber level cadangan (P134) | assets/hostsim + simide_bridge.py + src/04e | `_hostfw_generated_header`, `_hostfw_board_define`, `_hostsim_signature`, `mcuPinNum`, `levelSource`, `switchLevel`, `window.simideSwitchLevel`, `LEGACY_BTN_PIN`, `window.simideLiveFxState`; prior art: `docs/OPEN_SOURCE_PRIOR_ART.md`; QA S2.20 |
| Efek simulasi live di Canvas (P133) | src/04e + src/03b + src/04 + src/01 | `window.simideTwin`, `computePartStates`, `simideTwinApplyPartAttrs`, `wireModel`, `simideLiveFxModel`, `simideLiveFxRefresh`, `simideGenericPanelHtml`, `#simideLiveFx`, `.simide-fx-*`; QA S2.19 |
| Firmware twin untuk dashboard BLE (BLE-FW-1, P132) | simide_bridge.py + assets/hostsim + src/04d | `build_host_firmware`, `start_host_firmware`, `send_host_firmware`, `host_firmware_events`, `stop_host_firmware`, `_hostfw_lines`, `/sim/hostfw/*`; JS `twinStart`, `twinOnEvent`, `window.simideBleTwinState` (klien: src/04e `window.simideTwin`); QA S2.18 |
| Status compile per proyek & progres Start (P131) | simide_bridge.py + src/05 + src/01 | `_compile_cache_file`, `_compile_cache_key`, `_compile_cache_get`, `_compile_cache_put`, `_compile_cache_clear`, `analyze_and_compile_ino`, `simStartProgressBegin`, `#simideSimStartProgress`; QA S2.17 |
| Default payload BLE dari firmware (P130) | src/04d + src/05 | `firmwareInitialValues`, `initialValueOf`, `simideBleInitialValueOf`, `simideBleStatusChanged` (sembunyikan `#serverFloatingControls`); QA S2.16 |
| File proyek .sim & asosiasi file (P129) | simide_bridge.py + simide_desktop.py + src/05 | `ensure_project_file`, `read_project_file`, `resolve_project_target`, `find_project_file`, `pick_native_file`, `take_open_request`, `queue_open_project_request`, `register_windows_file_association`, `simidePmPickProjectFile`, `simidePollOpenRequest`; QA S2.15 |
| Dialog folder OS & buka proyek (P128) | simide_bridge.py + src/05 + src/06 | `pick_native_folder`, `/sim/fs/pick_folder`, `simidePmPickFolder`, `simidePmOpenFolder`, kelas `simide-tree-loading`; QA S2.14 |
| Kelas CSS arbitrer offline (P127) | tools/css_class_audit.js + run_full_simide_qa.js | `scan()`, `used()`; QA S2.13; blok UI-CSS-1 di `src/01_offline_tailwind.css`; aturan `docs/UI_UX_RULES.md` |
| Bahasa UI Inggris (P126) | tools/ui_language_scan.js + run_full_simide_qa.js | `scan()`, QA S2.12; aturan & glosarium `docs/UI_STYLE_RULES.md` §5; penanda `simide-allow-id` untuk teks firmware |
| Library Manager: lihat & hapus library (LIB-2, P125) | simide_bridge.py + src/05 | `list_installed_libraries`, `uninstall_libraries`, `_library_depends`, `_LIB_REMOVABLE`; UI `window.simideOpenLibraryManager`, `#simideLibManager`, `#btnCheckInoLibraries`; QA R32.5 |
| Toolchain compile satu klik (P124) | simide_bridge.py + src/05 | `BOARD_MEMORY_LIMITS` (FQBN semua board), `CORE_INDEX_URLS`, `toolchain_status`, `start_toolchain_setup`, `_toolchain_setup_worker`, `_install_arduino_cli`, `_installed_cores`; UI `window.simideOfferToolchainSetup`, `#simideToolchainDialog`; QA R32.4 |
| Instal library firmware setelah konfirmasi (LIB-1 B, P123) | simide_bridge.py + src/05 | `resolve_missing_libraries`, `install_libraries`, `_detect_missing_library_headers`, `_available_headers`, `_rank_library_candidates`, `_LIB_OFFERED`, `library_header_map.json`; UI `window.simideOfferMissingLibraries`, `#simideLibDialog`, `#btnCheckInoLibraries`; QA R32.3 |
| BLE virtual + dashboard Web Bluetooth (BLE-1, P119) | src/04d + src/05 | `simideBleProfileFromIno`, `simideBleFormatFields`, `simideBleRenderFormat`, `simideBleShimHtml`, `simideOpenBleDashboard`, `simideCloseBleDashboard`, `serverOpenBleDashboard` | Profil GATT + format JSON dari firmware utama; shim `navigator.bluetooth` via `postMessage`; logika firmware tidak dijalankan (behavioral). |
| 🎯 Main firmware (P119) | src/05 + bridge | `handleTreeSetMainIno`, `main_ino_user` | Pilihan user menang atas pengklasifikasi ESP32/bridge. |
| Skenario generik / draf | src/04c | `simideBuildGenericScenarios`, `simideGenerateGenericScenarios`, `simideDraftScenarios` | Universal: dari input firmware yang dikabel, sensor -B, link UART, sumber -G. |
| diagram.json ⇄ canvas | src/04 | `syncDiagramJsonTextFromSchematic`, `applyDiagramJsonStringToSchematic` | |
| Bagian penangan DOMContentLoaded yang dipecah, jembatan lokal bersama (MOD-4, P143) | src/05 + src/05b + src/05c | `window.simide05Shared`, `window.simide05InitProjectTree`, `window.simide05InitServerWorkspace` |
| Project Explorer / node | src/05b | `renderProjectTreeSidebar`, `loadNodeIntoWorkspace` | |
| Tab Server (dashboard Python) | src/05 | `window.serverSetMainPy`, `serverBridgeRequest`, `startPythonDashboardNow` | `main_py` HANYA via 🎯 Set Main (P20). Pertahankan Universal Link & Match + Entry Route. |
| ES modules (CLEAN-4/4b) | src/00b (generate) ← src/modules/*.mjs | `trace_bus.mjs`: `createTrace`, `uartTiming`, `extractSerialConfigs`, `busTimingMessages`, `SIMIDE_GLOBALS`; linker `tools/build_esm_modules.py` | Edit `.mjs`, lalu bangun ulang; lint/typecheck memeriksa `.mjs` sebagai modul. |
| Paper Layout / PDF | src/06 | `exportActiveLayoutToPdf`, `buildTrueVectorPdfBytesFromLayoutDom`, `simideSavePdfBytes` | Paritas 1:1 dengan canvas. Viewport bisa dikunci ke halaman (`handleViewportPageChange`, opsi `pageId`). |
| Halaman skematik (EPLAN): bingkai, referensi `/hal.kol`, navigasi | src/03g (+ data halaman di src/02) | `simidePageFrameOf`, `simideRenderPageFrameSvg`, `simideXrefForPin`, `simideGotoXref`, `simideGotoDevice`, `simideWithSchemPage` | Halaman hanya di tampilan Schematic (IEC); Wiring = tata letak fisik. Bingkai digambar satu fungsi untuk kanvas, Paper dan PDF. |
| Title block satu sumber (bingkai halaman, layar Paper Layout, PDF) | src/03g (blok murni + glue) + src/06 | `simideTitleBlockCells`, `simideTitleBlockSvg`, `simideGetProjectTitleBlock`, `simideSetProjectTitleBlock`, `simideEditTitleBlock`, `simideLayoutTitleBlockCells` | Data proyek `projectTree.title_block` divalidasi bridge (`_sanitize_title_block`). |
| Editor + template title block (rectangle, teks, atribut, alignment) | src/03i | `simideOpenTitleBlockEditor`, `simideGetTitleBlockTemplate`, `simideSetTitleBlockTemplate`, `simideRenderTitleBlockTemplate`, `simideNormalizeTitleBlockTemplate`, `simideTitleBlockValuesFromCells` | Template di `projectTree.title_block_template`, divalidasi bridge (`_sanitize_title_block_template`). |
| Halaman = sheet: kertas per halaman, viewport, named views, migrasi v1→v2 | src/03j + bingkai src/03g + PDF/cetak src/06 | `simideMigrateDiagram`, `simideFrameForSheet`, `simideSetPageSheetFormat`, `simideSaveViewport`, `simideRenderPageViewports`, `simideSaveNamedView`, `simideAddViewport` | Viewport di `schemPages[i].viewports`, kertas di `schemPages[i].sheet` / `projectTree.sheet_format`. |
| Simpan aman diagram (rev, konflik, .bak) + tombol Save / Ctrl+S | src/04 + src/03j + bridge | `simidePostDiagramSave`, `simideShowSaveProblem`, `simideSaveNow`, `simideMarkDiagramDirty`, `_prepare_diagram_save`, `_write_text_safely` | 409 conflict/suspicious/newer_schema, 400 invalid. |
| Geser / resize bingkai halaman + teks anotatif (P38) | src/03g + src/03j + src/06 (+ hook 03b/03c) | `simideNormalizeFrameAdjust`, `simidePageFrameOf` (`frameAdjust`, `mmScale`), `simideSetFrameAdjust`, `simideResetFrame`, `simideFitFrameToContent`, `simideScaleSvgText`, `simideApplyTextScale`, `simideCanvasTextScale` |
| Properties viewport, warna latar halaman, warna bingkai/title block (P48) | src/03j + src/03g + src/03i + src/03c + src/06 + src/05 | `simideOpenViewportProperties`, `simideOpenViewportDialog(id, geom, draft)`, `simideNormalizePageBackground`, `simidePageBackgroundOf`, `simidePageBackgroundHtml`, `simideSetPageBackground`, `simideOpenPageBackgroundDialog`, `simidePageBackgroundIsDark` |
| Folder proyek aktif untuk penulisan bridge (P48/P51) | simide_bridge.py | `get_active_project_dir`, `resolve_project_rel`, `project_nodes_dir`, `project_data_dir`, `is_simide_project_folder`, `switch_active_project`, `/sim/save_disk_file`, `/sim/project/scenarios` | Proyek = folder file user saja (default `<SimIDE>/projects`, datar; lama bersarang tetap jalan). Jangan pernah `os.path.join(SIMIDE_BASE_DIR, "server_workspace" / "logs_sim" / "exports_pdf" / "projects")`. |
| Auto-Arrange skematik: lebar koridor + Fit bingkai (P51) | src/03c + src/03j | `simideWidenSchematicCorridors`, `arrangeSchematicWiresAndParts`, `simideFitFrameToContent(pageId, opts)` | QA R30.1: tidak ada kabel menembus part, tidak ada part di luar bingkai. |
| Routing konduktor IEC (P52) | src/03c (+ grid di src/02) | `simideChannelRoutePass`, `simideFanInTrackPass`, `simideStraightenRouteJogs`, `simideRepairSpacingViolations`, `simideAvoidFourWayJunctions`, `simideGapCongestionNeeds`, `simideRouteSpacingViolations`, `simideRouteSegments` | Aturan di `docs/CAD_LAYOUT_AND_SUBASSEMBLY.md` "ATURAN ROUTING KONDUKTOR IEC"; QA R30.2. |
| Label interruption point sebagai penghalang router (P54/P55) | src/03e + src/03c | `simideInterruptionFlagRects`, `simideIsLabelPinPoint`, `simideRepairSpacingViolations` (flag hits), `simideGapCongestionNeeds` (`cfg.flags`) | QA R30.4. |
| Title bar desktop Windows + launcher auto-install (P60) | simide_desktop.py (C# hook) + start_simide.bat/.command + src/05 | `_install_windows_titlebar_hook`, `SimideTitlebarHook`, `window_start_drag`, `PY_OK_CODE`, `find_python` | Jangan pernah WNDPROC Python; QA S2.8. |
| Title bar desktop macOS, Universal Binary & auto-`clang` (P59/P80/P81/P88) | simide_desktop.py + start_simide.command + Start SimIDE.app + src/05 | `build_and_launch_macos_simide_app_bundle`, `_has_working_clang`, `pushTitlebarMetrics`, `window.simideNativeTitlebar` | Kompilasi Universal Binary (`arm64`+`x86_64`, fallback native SDK lama), auto-install CLT `clang` & Python; `Start SimIDE.app` mengatasi hilangnya `+x` di Drive; QA S2.7. |
| Halaman sub-assembly = halaman (P56) | src/03h + 03j + 02 + 06 | `simideDisplayPageInfo` (kunci `<node>|sub:<id>|<page>`), `simideNameSubAssemblyPages`, `simidePlotPageSheets(ids, { schematic })` | QA R30.5. |
| Lock route konduktor + persistensi rute manual (P53) | src/03c + 03d + 04 | `isConductorLocked`, `setConductorLocked`, `toggleSelectedConductorLock`, `simideSerializeConnMeta` | Part ujung dipin selama Auto-Arrange (`simState._arrangePinnedParts`); QA R30.3. |
| Conductor Style + kanvas = print (P52) | src/03c + 03b + 04 + 06 | `simideConductorStyle`, `simideSetConductorStyle`, `simideOpenConductorStyleDialog`, `simideCanvasPlotStyle`, `simideConductorStroke` | Satu fungsi warna untuk kanvas dan PDF; `conductorStyle` disimpan di `diagram.json`. |
| Teks IEC / grid simbol 4 mm / cek muat halaman (P49) | src/02 + src/03b + src/03e + src/03g + src/03i + src/03j + src/06 | `SIMIDE_IEC_SYMBOL`, `buildBoundarySpec`, `renderIecSchematicSymbolSvg`, `renderSchematicTargetPortFlagsSvg`, `simidePageFitIssues` |
| Aturan teks simbol: kotak dari teks, pictogram diukur & dipaskan (P50) | src/02 + src/03b | `buildBoundarySpec`, `SIMIDE_IEC_SYMBOL.centerMinW/H`, `simideMeasureSvgFragment`, `renderIecSchematicSymbolSvg` (`data-iec-pictogram`) |
| Gambar part offline + Help dari part library (P49) | src/02b + src/03b + src/05 | `SIMIDE_WOKWI_OFFLINE_SVG`, `simideOfflinePartSvg`, `renderWokwiElementPure1To1`, `simideHardwareCatalogKeys`, `simideHwPartSource`, `buildFallbackCodeExample` |
| Popup Title block properties (Attribute \| Value) | src/03i | `simideOpenTitleBlockProperties`, `simideCloseTitleBlockProperties` | Juga dibuka dengan klik ganda title block (canvas, Paper Layout) dan tombol Properties di navigator halaman. |
| Pustaka template title block global + filter Pick | src/03i + bridge | `simideTitleBlockLibrary`, `simideTitleBlockHitTestAll`, `_title_block_lib_list`, `_title_block_lib_read` | Folder `assets/title_blocks/`; endpoint `/sim/title_blocks` (list/get/save/delete). |
| Lembar halaman: PDF / cetak / layout dari halaman (tanpa layout) | src/06 | `simidePlotPageSheets`, `simideExportPagePdf`, `simidePrintPages`, `simideClearPrintSheets`, `simideCreateLayoutFromPage` | Skala tetap lewat opsi `fitFrame`; margin 5 mm; CSS cetak di src/01. |
| Schematic Tree (project > grup > node > halaman) | src/03h + panel di src/05 `renderProjectSchematicSubTab` | `simideSchematicIndex`, `simideGetTreeModel`, `simideRenderSchematicTree`, `simideTreeDrop`, `simideNormalizeTreeConfig`, `simideDisplayPageNumber` | Konfigurasi `projectTree.schematic_tree` divalidasi bridge (`_sanitize_schematic_tree`). Penomoran halaman se-project. Menu `⋮` halaman memuat opsi `+ Add viewport`. |
| Proteksi hapus halaman turunan Wiring (P40) | src/02 + src/03h + src/05 | `isWiringDerivedSchematicPart`, `getWiringDerivedPartsOnPage`, `canDeleteSchematicPage`, `deleteSchematicPage` | Halaman yang masih berisi komponen skematik turunan Wiring tidak bisa dihapus (tombol `🗑️` dinonaktifkan); halaman berisi Viewport/kosong boleh dihapus (kecuali halaman terakhir). |
| Ekspor per scope (project/grup/node) | src/03h + src/06 | `simideExportTreePdf`, `simideExportTreeBom`, `simidePlotActiveNodePages`, `simideSavePdfBytes`, `simideSaveTextExport` | PDF dengan bookmark `grup > node > halaman`; node dimuat sementara lalu dipulihkan. |
| Navigator halaman | src/05 `renderProjectSchematicSubTab` + src/03g | `simideMovePage`, `simideReorderPage`, `simideDuplicatePage`, `simideEditPageDescription`, `simidePageCheckCounts`, `simideSetPageFrameVisible` | Semua operasi lewat undo + sync diagram.json. |
| PDF semua halaman | src/06 + src/03g | `simideExportAllPagesPdf`, `simidePdfAssemble` | Satu bookmark per halaman; `lay.__plotPageId` dibersihkan setelah plot. |
| Undo / redo | src/06 | `window.pushSchematicHistory(label)` **sebelum** mutasi, `undoSchematicAction` | Per halaman (`<node>::<main|subId>`). |
| Custom part library | src/06 | `initCustomPartsLibrary`, `saveComponentToCustomPartLibrary` | |
| Endpoint bridge baru | simide_bridge.py | `SimControlHandler.do_GET` / `do_POST` | Path lewat `safe_join`, token wajib, tanpa CORS; tes di `tests/test_bridge.py`. |
| Rewrite CDN dashboard user | simide_bridge.py | `OFFLINE_VENDOR_MAP`, `rewrite_html_offline` | Vendor lokal di `assets/vendor/<lib>/` + `VENDOR.json`. |
| Escape teks ke HTML | src/00 | `simideEscapeHtml/Attr` (alias `simideH/simideA` di src/03) | Semua teks user/file. |
| Bundel rilis | build_simide_bundle.py | `build_bundle`, `check_bundle` | Jangan pernah menghapus `simide_studio.html`. |
| Label interruption point interaktif: bentuk, drag, rotate, cabang T (P64–P67, P78) | src/03e + src/03d + src/03c | `simideIpLabelLayout`, `simideInterruptionFlagRects`, `renderSchematicTargetPortFlagsSvg` | Bentuk flag/arrow/text, geser per label, rotasi 0°/90°, cabang T saat pin berlabel juga punya konduktor di halaman yang sama; aturan di `docs/IEC_SCHEMATIC_RULES.md`. |
| Anotasi IEC: data konduktor, terminal inline, cermin kontak (P68–P69) | src/03k | `simideRenderIecAnnotationsSvg`, `simideSetConductorData`, `simideNormalizeTerminalRef`, `simideContactMirrorRows`, `simideContactMirrorRects`, `simideConductorAnnotRects` | `BENCH-4/5/7`; satu renderer untuk kanvas, Paper, PDF; anotasi konduktor jadi penghalang Auto-Arrange; `ERC-TRM-001`. |
| Daftar isi (ToC) multi-scope & penomoran berpasangan (P68–P77, P105) | src/03k + src/03h | `simideTocRows`, `simideTocPageSvg`, `simideTocPdfPages`, `simideApplyTocMode`, `simideSetPageNumbering` | Mode `system` vs `project` (`projectTree.toc_mode`); ToC proyek pakai kolom `Structure (=)` (tanpa kolom Sub-assembly non-IEC). |
| Halaman laporan EPLAN + lanjutan otomatis: Parts list, Terminal, Cable, Abbrev, PLC I/O (P96–P101) | src/03k + src/03b + src/03g | `SIMIDE_REPORT_KINDS`, `simideSyncReportPages`, `simideReportPageSvg`, `simidePartsListRows`, `simideTerminalRows`, `simideCableListRows`, `simideAbbreviationRows`, `simideIoListRows`, `simideReportsButton` | `kind`: `partslist`, `terminals`, `cables`, `abbrev`, `iolist`; halaman lanjutan `(1/2)` otomatis; DOCUMENT TYPE otomatis. |
| Kabel multi-core `-W`, shield & ERC kabel (P97) | src/03k + src/04 | `simideCablesOf`, `simideSetCable`, `simideSetConductorCable`, `simideCableAnnotSvg`, `simideOpenCablesDialog` | Garis definisi kabel putus-putus + shield; `ERC-CBL-001..003`. |
| Registri singkatan proyek/device & `ERC-ABR-001` (P98) | src/03k + src/03d + src/05 + bridge | `SIMIDE_COMMON_ABBREVIATIONS`, `simideProjectAbbreviations`, `simideSaveProjectAbbreviations`, `simideSetPartAbbreviation`, `simideRenderAbbrSettings`, `_sanitize_abbreviations` | Diatur di popover komponen & ⚙ Settings › Project › Abbreviations. |
| PLC I/O firmware live, teks fungsi, garis mekanis & Generate from firmware (P101) | src/03k + src/03e + src/03d | `simideMcuPinIo`, `simideMechLinks`, `simideDeviceAnnotSvg`, `simideSetPartFunctionAndLink`, `simideFirmwareDeviceProposals`, `simideOpenFirmwareGenerator` | `BENCH-9/10`; pratinjau non-destruktif; `funcText` & `mechLink` jadi penghalang Auto-Arrange. |
| Urutan halaman laporan IEC 61355 terkunci & Cover sheet (P102–P104) | src/03k + src/02 + src/03g + src/03h + bridge | `SIMIDE_REPORT_PAGE_ORDER`, `simideOrderReportPages`, `simideCoverPageSvg`, `simideOpenCoverProperties`, `simideRenderCoverSettings`, `_sanitize_cover` | Depan (`cover`→`toc`→`abbrev`) → tengah (skematik + sub-assembly) → belakang (`iolist`→`terminals`→`cables`→`partslist`); cover diedit lewat double-click atau ⚙ Settings › Cover page. |
| Popover `Export ▾` terpadu & label penomoran EPLAN (P82/P86) | src/03h + src/05 | `simideOpenExportPopover`, `simideCloseExportPopover`, `simideDisplayPageNumber` | Satu pintu ekspor (This Page / Active System / Whole Project); tombol `#schemTreeNumbering` = `No.: Continuous` / `No.: Per System`. |
| Tata kelola UI EPLAN: menubar seragam, ERC tunggal, dialog ⚙ Settings, MutationObserver modal & popover `.simide-pop` (P88–P94) | src/00 + src/01 + src/03d + src/03e + src/05 + HTML | `simideUpdateErcMenuButton`, `simideOpenErcVerify`, `simideOpenSettings`, `simideShowSettingsCategory`, `simideCloseSettings` | Aturan wajib di `docs/UI_STYLE_RULES.md`; jangan pakai kelas Tailwind arbitrer di CSS offline; QA `R30.6`. |
| Toggle Wiring ↔ Pages ikuti seleksi + AutoCAD Multiselect, Select/Pan, Shortcut & Rotate grup (P106–P111) | src/03d + src/03e + src/03b + src/05 + src/06 | `toggleCanvasViewMode`, `simideCenterOnPartDom`, `simideSelectedPartIds`, `simideIsPartSelected`, `simideSetSelection`, `simideSelectInRect`, `simideToggleCanvasSelectMode`, `simideShortcuts`, `simideRenderShortcutSettings` | Tutup `×` popover tidak unselect; Window (biru) vs Crossing (hijau); tombol Select & Pan di menubar Row 1; `Esc` kembali ke Pan; rotasi grup *in-place* vs *group center*; QA `R31.12–R31.14`. |
| Generator HTML Roadmap (P95) | tools/build_roadmap_html.py | `build_roadmap_html.py` | Membangkitkan `SIMIDE_ROADMAP_RESUME.html` + `<meta name="simide-source-sha256">`; wajib dijalankan tiap edit roadmap (QA S5.10). |
| Profil firmware: peran ESP32, platformio.ini/simide.toml otomatis (P118) | simide_bridge.py, src/05 | `_classify_ino_role_and_board`, `_write_node_build_configs`, `classifyInoRoleAndBoard`, `simideNodeHasRealAvrMain` | ESP32 = bridge hanya bila ada firmware utama non-ESP; config ditulis saat firmware utama aktif, file editan user dipertahankan. |
| Skill bersama semua agen (P117) | Skills/, tools/build_skills_bundle.py | `build_skills_bundle.py` | Validasi + indeks `Skills/README.md` + zip `SimIDE_Skills_Bundle.zip`; `--check` = QA S5.14; build dan `--check` otomatis menyinkronkan skill yang berubah ke skill pribadi Claude (P151; `--no-install` untuk melewati) dan memperbarui antrean unggah claude.ai (P153; `--upload-status`, `--mark-uploaded`). |
| Penjaga rollback versi (P116) | tools/release_manifest.py, run_full_simide_qa.js | `release_manifest.py` | `--write` setelah QA hijau sebelum sinkron (manifest di proyek + salinan lokal di luar Drive dengan riwayat sha256); `--check` = QA S5.13: gagal bila folder/file mundur ke rilis lama. |
| QA & QA Dinamis `--only=` (P93) | run_full_simide_qa.js, qa/ | `staticSuites`, `unitSuites`, `qa/simide_runtime_suites.js` | Dukung `--only=R30.6,R26` untuk iterasi tampilan cepat (`SCOPED GREEN`); full QA wajib sebelum sinkron Drive terakhir. |

---

## 5. Registry & kontrak global

| Global | Pemilik | Dipakai oleh |
| :--- | :--- | :--- |
| `window.SIMIDE_ERC_RULES` | src/03 (kontrak) | src/04 (ERC-FW), src/03f (ERC-CON/PWR/DRC/TAG), dijalankan `runRegisteredErcRules` (src/03e) |
| `window.SIMIDE_WIRE_STYLE` | src/03 | src/03b, src/03c, src/06 |
| `window.SIMIDE_SERIAL_COMMANDS` | src/04 | Serial Monitor |
| `SIMIDE_SUPPLY_PIN_LIMITS` | src/03f | ERC-PWR-001 |
| `SIMIDE_BOARD_PIN_FAMILIES` | src/04 | ERC-FW-003, ERC-DRC-001, popover |
| `WOKWI_NATIVE_PIN_INFO` | src/02 | renderer, net graph, ekspor netlist |
| `OFFLINE_VENDOR_MAP` | simide_bridge.py | rewriter dashboard |
| `window.simideTrace` | src/04b | Analyzer, scenario runner (trace terpisah per run) |
| `window.simideScenarioLibrary` | src/04c | tab Analyzer (`project`, `examples`, `generic`, `drafts`) |

### Kode pesan Check run

| Kode | Arti | Modul |
| :--- | :--- | :--- |
| ERC-FW-001 / 002 / 003 | Pin di skematik tidak dideklarasikan firmware / dideklarasikan tapi tidak dikabel / pin firmware tidak valid atau flash | src/04 |
| ERC-CON-001 | Device dikabel tetapi tidak satu pun titik 0 V/GND terhubung | src/03f |
| ERC-CON-002 | Device dikabel tetapi tidak satu pun titik suplai terhubung (board MCU dilewati: bisa bertenaga USB) | src/03f |
| ERC-CON-003 (info) | Device tanpa konduktor sama sekali | src/03f |
| ERC-CON-004 | Ujung konduktor menunjuk device yang tidak ada di halaman ini | src/03f |
| ERC-PWR-001 | Tegangan suplai di luar batas pin (mis. > 3,6 V ke 3V3 ESP32) | src/03f |
| ERC-PWR-002 | Dua sumber tegangan berbeda pada satu net | src/03f |
| ERC-DRC-001 | Konduktor pada GPIO flash SPI (ESP32-C3 GPIO12–17, ESP32 GPIO6–11, …) | src/03f |
| ERC-TAG-001 | Device tag ganda di satu halaman | src/03f |
| ERC-TAG-002 | Tag manual tidak sesuai kelas IEC 81346-2 jenis device | src/03f |
| ERC-SUB-001 | Pin induk sub-assembly ≠ terminal antarmuka di dalamnya | src/03f |
| ERC-TRM-001 | Nomor terminal inline dipakai dua konduktor | src/03k |
| ERC-CBL-001 | Kabel -W: konduktor lebih banyak dari jumlah core | src/03k |
| ERC-CBL-002 | Kabel -W: satu core dipakai dua konduktor | src/03k |
| ERC-CBL-003 | Konduktor memakai kabel -W yang belum didefinisikan | src/03k |
| ERC-ABR-001 | Singkatan huruf besar di label device belum dijelaskan (popover Abbreviation / ⚙ Settings › Abbreviations) | src/03k |
| ERC-BUS-001 | DE/RE RS485 dilepas tanpa `flush()` setelah tulisan terakhir (byte terakhir hilang) | src/04b |
| ERC-BUS-002 | Baud / format UART MCU ↔ bridge berbeda | src/04b |
| ERC-BUS-003 | Tulisan ke port RS485 di luar jendela DE HIGH…LOW | src/04b |
| ERC-RULE-FAILED (info) | Sebuah aturan melempar error (Check run tetap jalan) | src/03e |

---

## 6. Blok murni yang dites di Node

Blok di antara penanda berikut tidak boleh menyentuh DOM agar bisa dimuat `vm` di Node:

| Penanda | Modul | Tes |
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

## 7. Checklist setelah mengubah kode

```bash
node --check src/<modul>.js                 # setiap .js yang diubah
python3 build_simide_bundle.py              # setelah menaikkan ?v= di SEMUA tag src/
node tools/build_code_index.js              # perbarui docs/CODE_INDEX.md (QA S5.4)
python3 tools/build_roadmap_html.py         # bila SIMIDE_ROADMAP_RESUME.md berubah (QA S5.10)
node run_full_simide_qa.js                  # wajib exit 0 (atau --only=... saat iterasi CSS saja)
```

Lalu: entri "Permintaan N" di akhir Bab 2 log, perbarui `docs/*.md` terkait (termasuk tabel §4 di file ini bila ada modul/fungsi utama baru), dan sinkronkan ke Drive dengan arsip `_prev_`.
