# Arsitektur Teknis — SimIDE (Microcontroller & IoT Simulation)

> **Aturan Pemeliharaan Dokumen:** Setiap perubahan pada arsitektur modul, endpoint HTTP, skema data proyek, mesin simulasi, atau perilaku UI **wajib** diikuti dengan pembaruan pada berkas dokumentasi terkait di folder `docs/` (`ARCHITECTURE.md`, `ESP32_EMULATION.md`, `COMPONENTS_AND_WIRING.md`, atau `CAD_LAYOUT_AND_SUBASSEMBLY.md`, atau `QA_AUDIT_REPORT.md`).

---

## 1. Ikhtisar Sistem

**SimIDE - Microcontroller Studio** adalah lingkungan simulasi mikrokontroler, editor skematik CAD/elektronik, kompiler firmware (`.ino`), dan jembatan *Hardware-in-the-Loop* (HIL) multi-node yang berjalan **100% offline** tanpa ketergantungan CDN atau proses *build* Node/Vite.

```
+-----------------------------------------------------------------------------+
|  DESKTOP SHELL / BROWSER                                                    |
|  - Native Desktop: simide_desktop.py (PyWebView + OS Icon/AppUserModelID)   |
|  - Web Client: http://localhost:5055 (disajikan oleh simide_bridge.py)      |
+--------------------------------------+--------------------------------------+
                                       | HTTP REST + Polling
                                       v
+-----------------------------------------------------------------------------+
|  FRONTEND MODULAR (simide_studio_modular.html + src/00..06, 03b..03j)       |
|  urutan muat: 00>01>02>02b>03>03b-03j>04>04b>04c>05>06                      |
|                                                                             |
|  00_simide_core_utils.js                : Escape, path aman, fetch token    |
|  00b_esm_modules.gen.js                 : ES modules terhubung (CLEAN-4/4b) |
|  01_offline_tailwind.css                : CSS utility offline & gaya CAD    |
|  02_boards_and_subassembly_presets.js   : Katalog board, pinInfo, preset    |
|  02f_example_schematics_data.js         : Data contoh skematik (P147)       |
|  02c_wokwi_pin_catalog_and_layout.js    : Pin Wokwi & layout (P141)        |
|  02d_schematic_pages_and_part_specs.js  : Halaman skematik, PART_CATALOG   |
|  02e_ino_parser_and_wire_roles.js       : Parser .ino browser, peran kabel |
|  02b_wokwi_offline_svgs.js              : Gambar part offline (Wokwi MIT)   |
|  03_canvas_svg_and_wiring.js            : Kontrak kanvas, cache, net graph  |
|  03b_canvas_part_renderers.js           : Part offline, mesin elemen Wokwi  |
|  03b2_board_svgs_and_iec_symbols.js     : SVG board, simbol IEC (P142)      |
|  03b3_part_visual_builder.js            : Dispatcher SIMIDE_PART_RENDERERS  |
|  03b5_part_renderers_boards_io.js       : Renderer: MCU, sensor, I/O (P144) |
|  03b6_part_renderers_power_panels.js    : Renderer: power, panel, aktuator  |
|  03b4_part_render_api_and_live_canvas.js: Renderer tunggal + kanvas live    |
|  03c_canvas_wire_router.js              : Router konduktor, auto-arrange    |
|  03d_canvas_component_popovers.js       : Drag, wiring, popover komponen    |
|  03d2_component_popover_sections.js     : Bagian popover per part (P147)    |
|  03e_canvas_erc_crossprobe.js           : Check run (ERC), cross-probe      |
|  03f_design_export_and_checks.js        : BOM/netlist, ERC CON/PWR/DRC/TAG  |
|  03g_schematic_pages_eplan.js           : Halaman EPLAN: bingkai, /hal.kol  |
|  03h_schematic_tree.js                  : Schematic Tree proyek, ekspor     |
|  03i_title_block_editor.js              : template + editor title block     |
|  03j_sheets_and_viewports.js            : halaman = sheet, viewport, migrasi|
|  03k_iec_annotations.js                 : anotasi IEC, cermin kontak, ToC  |
|  04_json_sync_and_firmware_sim.js       : Sync JSON, avr8js, HIL, OLED      |
|  04b_signal_trace_and_bus_timing.js     : Trace, logic analyzer, RS485      |
|  04c_scenario_runner.js                 : Scenario runner vs firmware FSM   |
|  04d_ble_virtual.js                     : Virtual BLE + Web Bluetooth shim  |
|  04e_live_circuit_fx.js                 : Firmware twin client + live FX    |
|  04f_avr_emulator.js                    : Real AVR binary in avr8js (Worker) |
|  05_project_tree_and_node_bundle.js     : Bootstrap, Project Folder, Settings|
|  05b_project_tree_sidebar.js            : Project tree, node loading (P143) |
|  05c_server_workspace_dashboard.js      : Tab Server, dashboard Python      |
|  06_cad_paper_layout_and_custom_parts.js: Paper Space MVIEW, PDF, makro     |
+--------------------------------------+--------------------------------------+
                                       | HTTP JSON (/sim/*)
                                       v
+-----------------------------------------------------------------------------+
|  BACKEND & COMPILER BRIDGE (simide_bridge.py — Python 3, 127.0.0.1:5055)   |
|  - HTTP Server + Static Assets (token per-launch, tanpa CORS, safe_join)    |
|  - Auto-Heal Google Drive "(1)" files (_heal_gdrive_duplicate_filenames)    |
|  - Compiler Bridge: arduino-cli (.hex AVR / .bin ESP32)                     |
|  - QEMU Locator & RFC2217 Bridge (qemu-system-riscv32 / xtensa)             |
|  - Multi-Node Virtual Cluster -> Dashboard .py pilihan 🎯 Set Main (5050)   |
|  - Isolasi Log Simulasi (logs_sim/) & Proteksi Anti-Spam Telegram           |
+-----------------------------------------------------------------------------+
```

---

## 2. Struktur Berkas & Modul

| Berkas / Folder | Peran Utama | Ukuran (20 Nov 2026) |
| :--- | :--- | :--- |
| `simide_studio_modular.html` | Kerangka DOM utama, modal, panel kode, dan pemuat modul `src/` (cache-buster `?v=` tunggal untuk semua tag). | ~3.700 baris |
| `src/00_simide_core_utils.js` | **Dimuat pertama.** Escape HTML/atribut, path relatif aman, scoping ID SVG per-instance, deteksi URL bridge, `fetch` ber-token, `__simideErrorLog`. | 179 baris |
| `src/00b_esm_modules.gen.js` | **Hasil generate** (`tools/build_esm_modules.py`, P147 CLEAN-4 / P148 CLEAN-4b) dari ES module asli `src/modules/*.mjs`: `trace_bus`, `design_export`, `schematic_pages`, `schematic_tree`, `title_block_template`, `sheets_viewports`, `firmware_pin_usage`, `scenario_runner`. Dimuat kedua (setelah src/00) dan hanya *mendefinisikan* modul (IIFE strict, ekspor beku); `SIMIDE_GLOBALS` tiap modul baru dipasang di `window` saat file lama memanggil `simideEsmPublish("<nama>")` di posisi asalnya (urutan muat tidak berubah). Jangan diedit; QA S5.23. |
| `src/01_offline_tailwind.css` | Utilitas CSS offline, variabel tema, variabel `--simide-*` dari `SIMIDE_WIRE_STYLE`, gaya cetak PDF. | 1.384 baris |
| `src/02_boards_and_subassembly_presets.js` | `WOKWI_NATIVE_PIN_INFO` (satu-satunya sumber pin), katalog board, preset sub-assembly, default firmware netral, `simideLoadExampleAsset`. | 6.842 baris (371 KB, turun dari 906 KB) |
| `src/02b_wokwi_offline_svgs.js` | `SIMIDE_WOKWI_OFFLINE_SVG` (41 gambar part statis: 38 tangkapan `@wokwi/elements` 1.9.2 MIT + Pi Pico, ATtiny85, MAX7219 buatan SimIDE), `simideOfflinePartSvg(tag)` — dipakai otomatis oleh `renderWokwiElementPure1To1` / `renderWokwiElementScaled` (src/03b) |
| `src/03_canvas_svg_and_wiring.js` | Kontrak kanvas (`SIMIDE_WIRE_STYLE`, `simideNotifySchematicChanged`, `SIMIDE_ERC_RULES`), cache render, konektivitas (net graph & expected list ter-cache), geometri kanvas, `getIecDesignatorForPart`. | 1.056 baris |
| `src/03b_canvas_part_renderers.js` | Pustaka part offline, simbol Wokwi/IEC, **satu renderer part** (canvas/Paper/PDF), `renderSchematicCanvas`, `simideRenderLiveCanvas`. | 4.232 baris |
| `src/03c_canvas_wire_router.js` | Auto-arrange, `computeAllArrangedWirePolylines` ter-cache, `renderSchematicWires`. | 2.536 baris |
| `src/02f_example_schematics_data.js` | `window.SIMIDE_EXAMPLE_SCHEMATICS`: data skematik contoh bawaan (Mega 1/Mega 2 + sub-assembly), tiap entri mengembalikan objek baru; dimuat SEBELUM src/02 karena skematik awal dibuat saat src/02 dimuat (P147 CLEAN-3). | baru |
| `src/03d2_component_popover_sections.js` | `window.SIMIDE_POPOVER_SECTIONS`: isi popover per jenis part (ultrasonic … generic), dipanggil dispatcher `openComponentPopover` dengan `{ partId, part, titleEl, bodyEl, isMega2, activeNode, maxTank }` (P147 CLEAN-3). | baru |
| `src/03d_canvas_component_popovers.js` | Drag & wiring, popover komponen/konduktor (slider di-throttle rAF), auto-generate `.ino`. | 3.309 baris |
| `src/03e_canvas_erc_crossprobe.js` | Tabel Check run, toolbar view/page, cross-probe, `computeLiveErcSummary` + registri aturan, **ERC Focus Highlight** (`simideFocusErcMessage`) & **Connection Highlight** (`simideGetActiveVisualFocus`). | ~1.390 baris |
| `src/03f_design_export_and_checks.js` | Netlist desain (topologi statis), ekspor **BOM CSV / netlist KiCad (.net) / SPICE (.cir)**, aturan Check run desain ERC-CON/PWR/DRC/TAG, renumber Device tag ganda. Blok murni `@@SIMIDE_DESIGN_EXPORT` dites di Node. | 744 baris |
| `src/03g_schematic_pages_eplan.js` | Halaman skematik ala EPLAN (Fase 1): bingkai lembar berkolom/berbaris, referensi silang `/halaman.kolom`, lompat ke pasangan (klik ganda interruption point), PageUp/PageDown, operasi navigator halaman (urut, gandakan, deskripsi, hitungan Check run), override halaman untuk viewport Paper, perakit PDF multi-halaman + bookmark. Blok murni `@@SIMIDE_PAGES`. Juga **title block satu sumber** (sel + SVG) untuk bingkai halaman, layar Paper Layout dan PDF (Permintaan 30). | 648 baris |
| `src/03h_schematic_tree.js` | **Schematic Tree** proyek (project > grup > node > halaman / sub-assembly): indeks skematik tanpa mutasi, tree expand/collapse + pencarian + lencana Check run, grup + drag & drop, penomoran halaman se-project, ekspor PDF (bookmark bertingkat) dan BOM per halaman/node/grup/project. Blok murni `@@SIMIDE_SCHEM_TREE`. | 650 baris |
| `src/03i_title_block_editor.js` | **Template title block** (mm, satu per project: rectangle, teks biasa, teks atribut dengan alignment) dan **editor dialog** (gambar/pindah/ubah ukuran dengan snap 1 mm, panel properti, undo, atribut sendiri + nilainya, filter Pick, pustaka global) dan popup **Title block properties** (Attribute | Value). Penggambar template dipakai bingkai halaman, layar Paper Layout dan PDF. Blok murni `@@SIMIDE_TB_TEMPLATE`. | 746 baris |
| `src/03j_sheets_and_viewports.js` | **Halaman = sheet** (P35): ukuran kertas per halaman + default project, bingkai dari ukuran kertas, **viewport** di halaman (Wiring/Schematic: seluruh tampilan, device terpilih, named view), named views, migrasi `diagram.json` v1→v2 (Paper Layout → halaman). Blok murni `@@SIMIDE_SHEETS`. | 703 baris |
| `src/04_json_sync_and_firmware_sim.js` | Sinkron `diagram.json`, parser/simulator firmware, `simideExtractFirmwarePinUsage`, model berbasis firmware, aturan ERC-FW, tabel perintah serial, PinManager/SignalRouter/PartSimulationRegistry. | 5.860 baris |
| `src/04b_signal_trace_and_bus_timing.js` | Perekam sinyal (pin MCU dari `SimIdePinManager`, field model, atribut live part, baris Serial, baris plot `nama:nilai`), ekspor CSV/VCD, analisis UART/RS485 dari firmware (baud, format, DE/RE + `flush()`, ukuran frame), ERC-BUS-001..003, tampilan logic analyzer / serial plotter / bus timing. Blok murni `@@SIMIDE_TRACE_BUS`. | 717 baris |
| `src/04c_scenario_runner.js` | Scenario test runner: aksi berjadwal (buka/pulihkan konduktor, atribut part, field model, perintah Serial), ekspektasi (eventually/always/never/end, Serial, transisi), perbandingan transisi dengan state machine firmware (enum + switch/case + fungsi setter), golden trace, skenario generik & draf dari firmware, pustaka skenario proyek. Blok murni `@@SIMIDE_SCENARIO`. | 839 baris |
| `src/04d_ble_virtual.js` | BLE-1 (P119): perangkat BLE virtual dari firmware utama node (`simideBleProfileFromIno`: nama, service/karakteristik UUID + properti, format JSON `snprintf`, perintah `strcmp`), pengganti `navigator.bluetooth` yang disisipkan ke dashboard HTML (srcdoc sandbox, `postMessage`), dialog 📡 BLE Dashboard (panel field, auto-ack, heartbeat, log). Behavioral: logika firmware tidak dijalankan. |
| `src/04e_live_circuit_fx.js` | P133: `window.simideTwin` (klien firmware twin bersama, owner canvas/ble; ▶ Start Simulation menjalankan twin), status part dari output GPIO firmware (relay/MOSFET/kipas/LED/panel operator generik, dipulihkan saat stop), overlay `#simideLiveFx` (warna tegangan, titik arus beranimasi, label pin) di Wiring + Schematic. |
| `src/04f_avr_emulator.js` | P136: biner AVR asli (.hex dari `/sim/avr/hex`) dijalankan avr8js (vendor MIT) di Web Worker — konfigurasi ATmega2560/328P, USART0–3, TWI RTC, pull-up, sensor echo; dipakai src/04e sebagai mode AVR emulator / cadangan twin. |
| `src/05_project_tree_and_node_bundle.js` | Bootstrap, Project Explorer, tab Server (Universal Link & Match, Entry Route, 🎯 Set Main, preview ber-sandbox). | 5.416 baris |
| `src/06_cad_paper_layout_and_custom_parts.js` | Paper Space (`MVIEW`), ekspor PDF vektor, undo/redo per halaman, pustaka custom part, loop simulasi 1 detik. | 4.778 baris |
| `simide_bridge.py` | Server lokal 127.0.0.1:5055 (token, tanpa CORS, `safe_join`), `/sim/*`, kompiler `arduino-cli`, klaster virtual, runner dashboard (5050) + rewriter CDN offline, hook QA. | 5.932 baris |
| `simide_desktop.py` | Launcher desktop (PyWebView) — tidak lagi menghapus bundel; cek hidup via `/sim/health`. | 976 baris |
| `build_simide_bundle.py` | Bundler generik + stempel hash; `--check` untuk deteksi bundel basi. | ~150 baris |
| `simide_studio.html` | **Artefak rilis** satu file (offline). Jangan diedit langsung; jangan dihapus. | dibangun ulang tiap revisi |
| `run_full_simide_qa.js`, `qa/`, `tests/`, `tests_js/` | QA Gate v2 (statis, unit, runtime browser) — wajib exit 0. | — |
| `tools/build_code_index.js` → `docs/CODE_INDEX.md`; `docs/CODE_MAP.md` | Navigasi kode: indeks simbol + nomor baris yang dibangkitkan otomatis (QA S5.4) dan peta tugas "mau mengubah X, lihat Y" (QA S5.5 memastikan nama simbolnya ada). | 182 baris (generator) |
| `assets/vendor/`, `assets/examples/` | Pustaka offline (Chart.js 4.4.1) dan contoh tersanitasi (bukan default bawaan). | — |
| `.claude/skills/simide-engineering-guardrails/SKILL.md` | Skill guardrail proyek (dimuat otomatis oleh Claude Code). | — |

--- | :--- | :--- |
| `simide_studio_modular.html` | Kerangka DOM utama, modal, panel kode, dan pemuat modul `src/` dengan *cache-busting* (`?v=...`). | ~3.612 baris |
| `src/01_offline_tailwind.css` | Utilitas CSS *offline*, variabel tema, gaya kanvas grid, `.wire-hit` (`pointer-events: stroke`), dan gaya cetak PDF. | ~1.383 baris |
| `src/02_boards_and_subassembly_presets.js` | `WOKWI_NATIVE_PIN_INFO` (54 komponen), `WOKWI_DIRECT_NATURAL_SIZES` (70 entri), `getEffectivePartLayout`, dan *preset* klaster (`mega1`, `mega2`, dll.). | ~5.075 baris |
| `src/02b_wokwi_offline_svgs.js` | `SIMIDE_WOKWI_OFFLINE_SVG` (41 gambar part statis: 38 tangkapan `@wokwi/elements` 1.9.2 MIT + Pi Pico, ATtiny85, MAX7219 buatan SimIDE), `simideOfflinePartSvg(tag)` — dipakai otomatis oleh `renderWokwiElementPure1To1` / `renderWokwiElementScaled` (src/03b) |
| `src/03_canvas_svg_and_wiring.js` | `renderSchematicCanvas`, `renderSchematicWires`, `ESP32_C3_SUPERMINI_PURE_SVG`, *Auto-Arrange*, *Jump Bridges*, `openComponentPopover`, dan `findPartOrPinUnderClientPoint`. | ~8.197 baris |
| `src/04_json_sync_and_firmware_sim.js` | `avrInstruction` / `stepAvr8CycleBatch`, `evaluateCanvasHardwarePeripherals`, `checkPartPowerContinuity`, `stepFirmwareSimulation`, `drawOledScreen`, dan sinkronisasi `diagram.json` ↔ `.ino`. | ~3.285 baris |
| `src/05_project_tree_and_node_bundle.js` | `DOMContentLoaded` bootstrap, *Project Explorer Tree*, `loadNodeIntoWorkspace`, *theme/engine switcher*, dan `persistNodeStateToBackend`. | ~4.361 baris |
| `src/06_cad_paper_layout_and_custom_parts.js` | *Paper Space Layout* (`MVIEW`), ekspor PDF, *master bundle* (`node_project.simide.json`), dan pustaka makro EPLAN (`custom_parts_library.json`). | ~4.671 baris |
| `simide_bridge.py` | Server HTTP utama (port `5055`), kompiler `arduino-cli`, klaster multi-node, dan jembatan dashboard Flask (port `5050`). | ~4.250 baris |
| `simide_desktop.py` | *Launcher* jendela desktop *native* (PyWebView) dengan *branding* ikon SimIDE untuk macOS Dock & Windows Taskbar. | ~173 KB |
| `build_simide_bundle.py` | *Bundler* opsional untuk menggabungkan `simide_studio_modular.html` + `src/*` menjadi satu berkas `simide_studio.html`. | ~3,2 KB |

---

## 3. Alur Data & Siklus Eksekusi

### 3.1 Inisialisasi Aplikasi
1. `simide_bridge.py` menjalankan server kontrol di `http://127.0.0.1:5055` dan mengeksekusi `_heal_gdrive_duplicate_filenames` agar berkas duplikat sinkronisasi Google Drive (`nama (1).js`) otomatis dipulihkan ke nama kanonik.
2. `simide_studio_modular.html` memuat seluruh berkas di `src/` secara berurutan (`01` → `06`) dengan parameter *query string* `?v=...` dan header `Cache-Control: no-store`.
3. `05_project_tree_and_node_bundle.js` memicu `DOMContentLoaded`, mengambil `/sim/tree/state`, memanggil `upgradeSchematicWithPowerAndRs485Chain`, merender kanvas (`renderSchematicCanvas`), dan menyinkronkan editor kode/JSON.

### 3.2 Siklus Simulasi (*Dual-Engine*)
SimIDE mendukung dua mode mesin simulasi melalui `setSimIdeSimulationEngine`:
- **Behavioral Deterministic HIL (`stepFirmwareSimulation`)**: Mengevaluasi kontinuitas daya (`checkPartPowerContinuity`), membaca pin MCU yang terhubung (`findConnectedMcuPinsForPart`), memperbarui aktuator & tampilan OLED (`evaluateCanvasHardwarePeripherals` + `drawOledScreen`), lalu mengirim telemetri ke `http://localhost:5050/api/data` (atau port dashboard aktif).
- **True Binary Execution (`avr8js` + QEMU)**:
  - **AVR (`ATmega2560` / `ATmega328P` / `ATtiny85`)**: Mengompilasi `.ino` via `/sim/compile` (`arduino-cli`) menjadi Intel HEX, memuat ke memori flash lewat `loadHexFirmware`, dan mengeksekusi opcode CPU secara siklus lewat `stepAvr8CycleBatch`.
  - **ESP32 / ESP32-C3**: Mengompilasi `.ino` menjadi `.bin` melalui `arduino-cli` dan meneruskannya ke mesin QEMU (`qemu-system-riscv32` / `qemu-system-xtensa`) bila tersedia di host.

### 3.3 Daftar Endpoint HTTP `simide_bridge.py` (Port `5055`)

| Kategori | Endpoint | Fungsi |
| :--- | :--- | :--- |
| **UI & Aset** | `GET /`, `/index.html`, `/studio`, `/src/*`, `/assets/*` | Menyajikan HTML studio (menyuntikkan `dashboardUrl` aktif) dan aset statis dengan `no-store`. |
| **Status & Kontrol** | `GET /sim/status`, `/sim/ping`, `/sim/state`, `POST /sim/set`, `/sim/command` | Status server bridge, pembacaan/pengubahan parameter simulasi, dan perintah tombol panel. |
| **Kompilasi & Emulasi** | `POST /sim/compile`, `/sim/rfc2217` | Kompilasi sketch via `arduino-cli` dan jembatan serial RFC2217. |
| **Project Tree & File** | `GET /sim/tree/state`, `POST /sim/tree/save_state`, `/add_node`, `/rename_node`, `/delete_node`, `/set_active_ino`, `/delete_ino`, `/select_file` | Persistensi struktur proyek multi-node dan berkas `.ino` / `diagram.json` / `layouts.json`. |
| **Proyek & Dashboard** | `GET /sim/project/status`, `POST /sim/project/load`, `/sim/dashboard/start`, `/sim/dashboard/stop` | Memuat berkas Python dashboard (`Dashboard_V13_*.py`) dan mengelola instance Flask terisolasi (port `5050`). |
| **CAD & Workspace** | `POST /sim/layout/save_pdf`, `/sim/save_disk_file`, `/sim/server/workspace`, `/sim/open_browser` | Menyimpan ekspor PDF layout, file proyek ke disk, dan manajemen workspace server. |
| **Telemetri Node** | `POST /api/data`, `GET /download-log` | Menerima data sensor simulasi dan mengekspor log CSV simulasi dari `logs_sim/`. |
| **Kesehatan (tanpa token)** | `GET /sim/health`, `/sim/status`, `/sim/ping` | Liveness bridge (dipakai `simide_desktop.py`). |
| **Server Tab (token)** | `GET/POST /sim/server/workspace`, `POST /sim/server/set_main_py`, `/sim/server/delete_file`, `/sim/server/delete_folder`, `/sim/server/offline_rewrite` | Workspace dashboard universal: `main_py` hanya via 🎯 Set Main (persisten di `server_workspace/.simide/server_state.json`), template tidak pernah ditimpa, penulisan ulang CDN → aset lokal. |
| **QA (token)** | `GET /qa/*` (statis), `/?simide_qa=1`, `POST/GET /sim/qa/report` | Hook QA Gate v2: menyuntik `qa/simide_runtime_suites.js` dan menyimpan laporan runtime. |

> Semua endpoint `/sim/*` dan `/api/*` (kecuali health/status/ping) wajib header `X-SimIDE-Token`. Host harus `127.0.0.1|localhost|[::1]:<port>`; POST wajib `application/json` (≤64 MiB); tidak ada header CORS.

---

## 4. Konvensi Pengembangan

1. **Zero External CDN**: Seluruh CSS, ikon SVG, dan definisi `@wokwi/elements` harus tertanam lokal.
2. **Cache-Busting Wajib**: Setiap kali memodifikasi berkas di `src/`, perbarui parameter `?v=...` pada tag `<link>` dan `<script>` di `simide_studio_modular.html`.
3. **Validasi Sebelum Upload**: Seluruh berkas `.js` wajib lolos `node --check`, berkas `.py` lolos `python3 -m py_compile`, dan setiap SVG khusus divalidasi dengan parser XML (`xml.etree.ElementTree`).
4. **Update Dokumentasi**: Setiap penambahan fitur, komponen, atau perubahan alur wajib dicatat di `docs/` pada turn yang sama.
5. **Bundel = artefak rilis**: `python3 build_simide_bundle.py` membangun `simide_studio.html` dengan stempel `<meta name="simide-bundle" content="v=…;sha256=…">`; `--check` menolak bundel hilang/basi. Launcher tidak lagi menghapus bundel.
6. **QA gate wajib**: `node run_full_simide_qa.js` harus exit 0 (exit 2 = suite runtime belum dijalankan → belum selesai).
7. **Universal**: tidak ada nama proyek contoh (mega1/mega2, Dashboard_V13_*, Groundtank) sebagai default di kode inti; contoh hanya di `assets/examples/`.
8. **Keamanan**: semua path dari request lewat `safe_join` / `simideSafeRelPath`; teks user/file ke HTML lewat `simideEscapeHtml/Attr`; tidak ada rahasia (token, password, WiFi) di kode atau contoh.
9. **Paritas 1:1**: satu renderer part (`simideRenderPartElementHtml`), satu `SIMIDE_WIRE_STYLE`, ID SVG per-instance (`simideScopeSvgIds`); setiap edit model memanggil `simideNotifySchematicChanged(reason)`.
10. **Terminologi**: istilah UI baru mengikuti EPLAN (Device tag, Page, Cross-reference, Connection point, Check run, Message).

## 5. Status Audit QA Terakhir

- **Catatan audit 19 Nov 2026**: klaim lama "313 / 313 LULUS" tidak dapat direproduksi karena `run_full_simide_qa.js` tidak pernah tersimpan di Drive. Runner dibangun ulang pada 20 Nov 2026 (QA Gate v2).
- **QA Gate v2 (20 Nov 2026)**: lihat §11.8 dan `docs/QA_AUDIT_REPORT.md` bagian "QA Gate v2". Hasil terakhir: **LULUS — 45 PASS · 0 FAIL · 0 WARN · 0 SKIP** (20 Nov 2026, run terakhir 40,9 dtk, cache-buster `20261120c_fw_display`).
- **`build_simide_bundle.py`**: generik (meng-*inline* semua `<link>`/`<script src="src/…">` sesuai urutan HTML), memeriksa `</script>` mentah dan `node --check`, serta memberi stempel hash sumber.

---

## 9. Arsitektur Plugin `PartSimulationRegistry` (Migrasi Penuh 30+ Komponen)

Seluruh evaluasi perilaku perangkat keras komponen di kanvas (`evaluateCanvasHardwarePeripherals()` di `src/04_json_sync_and_firmware_sim.js`) kini dipisahkan sepenuhnya dari perender kanvas (`src/03_canvas_svg_and_wiring.js`) melalui arsitektur berbasis plugin **`window.PartSimulationRegistry`**:

- **Registri Terpusat (`PartSimulationRegistry`)**:
  - Menyimpan `Map<type, PartSimulationHandler>` untuk lebih dari **30 keluarga komponen** (termasuk `wokwi-led`, `wokwi-rgb-led`, `wokwi-neopixel`, `wokwi-pushbutton`, `wokwi-slide-switch`, `wokwi-dip-switch-8`, `wokwi-potentiometer`, `wokwi-hc-sr04`, `wokwi-dht22`, `wokwi-ntc-temperature-sensor`, `wokwi-servo`, `wokwi-stepper-motor`, `wokwi-lcd1602`/`lcd2004`, `wokwi-ssd1306`, `wokwi-7segment`, `wokwi-led-bar-graph`, `wokwi-membrane-keypad`, `wokwi-ky-040`, `wokwi-pir-motion-sensor`, `wokwi-photoresistor-sensor`, `wokwi-flame-sensor`, `wokwi-gas-sensor`, `wokwi-TMP102`, `wokwi-ds1307`, `wokwi-hx711`, `wokwi-microsd-card`, `wokwi-ir-receiver`/`ir-remote`, `wokwi-buzzer`, serta modul Sub-Assembly industri seperti `relay`, `contactor`, dan `pump`).
- **Siklus Hidup Plugin 2-Pass Deterministik**:
  - **Pass 1 (`evaluateInput(part, ctx)`)**: Mengeksekusi seluruh sensor dan sakelar input terlebih dahulu, mendorong nilai tegangan logika (`ctx.driveNet`) dan nilai ADC (`ctx.driveAnalogNet`) ke jaring kabel (`netValues`), serta memperbarui variabel simulasi global (`simUltrasonicDist`, `simTempC`, `simHumidity`, `simGasPpm`).
  - **Pass 2 (`evaluateOutput(part, ctx)`)**: Mengevaluasi seluruh aktuator, indikator LED, layar, dan motor berdasarkan `netValues` dan `analogNetValues` hasil Pass 1, serta membaca duty PWM (`pinManager.getPinPwmDuty(pin)`) maupun frame RMT (`pinManager.getPinRmtFrames(pin)`).
  - **Status Tanpa Daya (`onUnpowered(part, ctx)`)**: Memastikan komponen langsung direset ke kondisi aman (`lit = false`, `pwmBrightness = 0`, sudut motor berhenti) saat suplai daya (`VCC`/`GND`) terputus.
  - **Pengikatan Event DOM (`attachDomEvents(part, el)`)**: Mengikat event interaktif elemen kustom Wokwi (`button-press`, `button-release`, `input`) secara idempoten (`data-simide-plugin-bound="1"`) dari `syncLiveWokwiElementProps()`.

---

## 10. Manajemen State 5 Store Terpisah (`SimIdeStores`) + JSDoc `checkJs`

Mengadopsi kerapian pemisahan state dari [Velxio (`ARCHITECTURE.md`)](https://github.com/davidmonterocrespo24/velxio/blob/master/docs/ARCHITECTURE.md) tanpa mengorbankan arsitektur **Zero-Build Offline** SimIDE, manajemen state kini dibagi menjadi **5 Store Reaktif Terpisah** (`window.SimIdeStores`) yang dilengkapi dengan definisi tipe penuh di `src/types.d.ts` dan konfigurasi `jsconfig.json` (`"checkJs": true`):

| Nama Store | Tanggung Jawab State Utama | Aksi (`Actions`) & Sinkronisasi |
| :--- | :--- | :--- |
| **`useEditorStore`** | `zoom`, `panX`, `panY`, `selectedPartId`, `selectedWireIdx`, `wiringFromPin`, `activeSubAssemblyId`, `ercMode`, `showAllBoardPins`, `cadTheme`, `wireSpacingPx`, `wireClearancePx` | `setZoom()`, `selectPart()`, `selectWire()`, `startWiring()`, `cancelWiring()`, `setErcMode()`, `setCadTheme()`, `setWireRoutingParams()` — tersinkronisasi 2 arah secara reaktif dengan `simState`. |
| **`useSimulatorStore`** | `running`, `speed`, `physics`, `autoFlow`, `autoPushHttp`, `activePreset`, `activeBoardId`, `uptimeSec`, `bridgeConnected`, `mega1`, `mega2`, `extraNodes` | `setRunning()`, `toggleRunning()`, `setSpeed()`, `setPhysics()`, `setActivePreset()`, `updateMega1()`, `updateMega2()`, `setBridgeConnected()`. |
| **`useProjectStore`** | `projectName`, `parts`, `connections`, `sheets`, `activeSheetIdx`, `dirty`, `undoDepth`, `redoDepth`, `lastModifiedAt` | `setSchematic()`, `addPart()`, `updatePart()`, `removePart()`, `addConnection()`, `removeConnection()`, `markDirty()` — tersinkronisasi dengan `currentSchematic` dan `renderSchematicCanvas()`. |
| **`useElectricalStore`** | `netValues`, `analogNetValues`, `pinToNet`, `peripheralState`, `gpioMatrixRoutes`, `ledcChannels`, `shortCircuitDetected`, `unpoweredPartIds`, `lastEvaluatedAt` | `publishSolverSnapshot()` & `syncFromLegacy()` — otomatis diperbarui di setiap akhir siklus 2-pass `evaluateCanvasHardwarePeripherals()`. |
| **`useVfsStore`** | `firmwareFiles` (`.ino`), `projectTree` (multi-node bundle), `activeFileKey`, `activeNodeId`, `dirtyFiles`, `treeCollapsed` | `upsertFirmwareFile()`, `updateFileCode()`, `setActiveFileKey()`, `setProjectTree()`, `setActiveNodeId()`, `setTreeCollapsed()`. |

### Kontrak API Store (`createSimIdeStore`)
Setiap store mendukung:
- **Pemanggilan Selector ala Zustand**: `const zoom = useEditorStore(s => s.zoom);`
- **Pembacaan & Mutasi State**: `useEditorStore.getState()` dan `useEditorStore.setState(partialOrUpdater, actionLabel)`
- **Langganan Reaktif Terfokus**: `useEditorStore.subscribe(listener)` dan `useEditorStore.subscribeSelector(selector, listener, equalityFn)`
- **Audit Riwayat Mutasi**: `useEditorStore.getHistory()` menyimpan ring-buffer 50 mutasi terakhir beserta `timestamp`, `action`, dan `patch`.



---

## 9. Synchronized Dual-View (`Physical Wiring` ⇄ `Schematic Symbol IEC/EPLAN`), Cross-Probing, Ratsnest & Live ERC

Terinspirasi dari perbandingan arsitektur **Fritzing**, **Tinkercad Circuits**, **Cirkit Designer**, **EasyEDA Pro**, dan **Flux AI**, SimIDE mengimplementasikan **Dual-View yang 100% Sinkron Dua Arah** di atas satu sumber kebenaran (*Single Source of Truth*) `diagram.json` + `window.SimIdeStores`:

1. **Dual-View Switcher (`🔌 Wiring View` ⇄ `⚡ Schematic (IEC)`)**:
   - Menyimpan state `canvasViewMode: 'physical' | 'schematic'` di dalam `window.useEditorStore` (`simState.canvasViewMode`).
   - Pada mode **Physical Wiring (`physical`)**, setiap part dirender sebagai vektor SVG perangkat keras 1:1 (*lossless zoom*).
   - Pada mode **Schematic Symbol (`schematic`)**, fungsi `window.renderIecSchematicSymbolSvg(part, activeNode, maxTank)` merender simbol skematik rekayasa standar **IEC 60617 / EPLAN** lengkap dengan *Reference Designator* (`-U1`, `-U2`, `-G1`, `-G2`, `-U3`, `-U4`, `-B1`, `-B2`, `-K1`, `-K2`, `-Q1`, `-X1`, `-S1..-S5`, `-P1`, `-U5`, `-A1`), simbol komponen internal (koil relay `A1/A2` + kontak SPDT `11/12/14`, kristal piezoelektrik ultrasonik `)))`, blok konverter DC/DC `= / =`, gerbang MOSFET BSS138, segitiga *differential transceiver* RS-485), serta garis *leader* terminal yang terhubung tepat ke koordinat pin 1:1.
2. **Bidirectional Cross-Probing (`window.getCrossProbedNetInfo()`)**:
   - Mengklik part atau jalur kabel di *Wiring View* maupun *Schematic View* langsung menyorot seluruh *net* kelistrikan yang terhubung secara transitif (`buildSchematicNetGraph()`) dengan efek *glow* cyan (`.wire-cross-probed`), label *net callout* (`NET: US1_TRIG`, dll.), serta lencana `#crossProbeNetBadge`.
3. **Fritzing-Style Ratsnest Air-Wires (`window.toggleRatsnestOverlay()`)**:
   - Setiap koneksi yang terputus (`cut: true`) atau *role* fungsional yang belum terhubung ditampilkan secara otomatis sebagai garis udara putus-putus berwarna emas (`.ratsnest-airwire`) dengan label `RATSNEST:<Net>` di antara kedua pin tujuan.
4. **Cirkit / EasyEDA-Style Live ERC (`window.computeLiveErcSummary()`)**:
   - Memeriksa secara *real-time* keberadaan kabel putus (*open conductor*), fungsi sensor/aktuator yang kehilangan koneksi, serta pelanggaran domain tegangan `5V TTL` vs `3.3V CMOS` tanpa *level shifter* (`-U3`), dan menampilkan statusnya pada tombol menubar `#ercSummaryBadge` (P88).

## 9. Arsitektur Dual-View Terisolasi (Physical Wiring vs IEC Schematic) & Plotter PDF Vektor Deterministik

- **Dual-Mode Coordinate & Waypoint Isolation**: `02_boards_and_subassembly_presets.js` dan `03_canvas_svg_and_wiring.js` memisahkan koordinat tata letak komponen (`left`/`top` vs `schemLeft`/`schemTop`) serta *waypoint* belokan kabel (`conn[3]` vs `conn[4].schemWaypoints`) sementara tetap berbagi *netlist* tunggal, matriks GPIO, dan mesin *Live ERC*.
- **Target Pin Code Cross-Reference Engine**: `buildSchematicTargetCodeMap` dan `renderSchematicTargetPortFlagsSvg` memetakan setiap sambungan aktif ke penanda standar IEC (`-U1`, `-K1`, `-Q1`, `-G1`, `-G2`, `-X1`, `-B1`, `-B2`, `-S1..-S5`, `-A1`, `-U3`, `-U4`, `-U5`, `-P1`) dengan orientasi bendera horizontal (pin kiri/kanan) dan vertikal `-90°` (pin atas/bawah) bebas tumpang-tindih.


---

## Pembaruan Arsitektur Terbaru (18–19 November 2026)

### 1. Universal Link & Match Engine (Tab Server & `simide_bridge.py`)
* **Dropdown Entry Route Dinamis (`#serverRouteInput`)**: Menggunakan elemen `<select>` yang otomatis terisi ulang saat pengguna mengklik tombol `🎯 Set Main` (`window.serverSetMainPy`) pada file `.py` terpilih, tanpa auto-switch versi `.py` secara sepihak.
* **Auto-Discovery & Multi-Directory Fallback**: `discover_and_generate_html_for_py()` dan `resolve_workspace_file_link()` di `simide_bridge.py` (serta `resolveWorkspaceFileLinkInBrowser()` di `src/05_project_tree_and_node_bundle.js`) memindai rute Flask (`@app.route`), `render_template(...)`, `send_from_directory(...)`, `send_file(...)`, dan `<link>`/`<script>` lokal dari seluruh struktur folder yang diunggah pengguna.
* **Offline Boot Hardening**: Tag eksternal `@wokwi/elements` pada `simide_studio_modular.html` menggunakan atribut `defer` agar aplikasi tetap terbuka instan pada PC offline, serta seluruh modul `src/*.js` bebas dari literal `</script>` agar `build_simide_bundle.py` menghasilkan `simide_studio.html` yang valid.

---

## 11. Pembaruan Arsitektur 20 November 2026 — Hardening, Universal, Paritas 1:1 & QA Gate v2

### 11.1 Core utilities (`src/00_simide_core_utils.js`, dimuat pertama)
- `simideEscapeHtml/Attr`, `simideSafeRelPath`, `simideScopeSvgIds(svg, scope, {keep})`, `simideIsBridgeUrl`.
- Pembungkus `fetch()` menambahkan `X-SimIDE-Token` (dari `window.SIMIDE_BRIDGE_TOKEN` yang disuntik bridge) dan `Content-Type: application/json` untuk request ke bridge loopback.
- `window.__simideErrorLog` merekam error sejak modul pertama dimuat (dibaca QA).
- `simState.bridgeUrl` default = origin halaman (bridge di port mana pun via `--control-port`); `file://` jatuh ke `http://127.0.0.1:5055`.

### 11.2 Keamanan bridge (`simide_bridge.py`)
- Bind 127.0.0.1; validasi Host (anti DNS-rebinding); tanpa CORS; token per-launch (`--token` > env `SIMIDE_BRIDGE_TOKEN` > acak) dengan `hmac.compare_digest`.
- `safe_join()` untuk SETIAP path dari request (statis `/src` `/assets` `/qa`, workspace, delete, save_disk_file, save_pdf, resolver Link & Match, `send_from_directory`). Resolver tidak lagi mencari di luar workspace (cwd/My Drive/PumpDashboard dihapus).
- Batas body 64 MiB (413), `Content-Length` invalid (400), non-JSON (415), error handler → 500 JSON.
- Dashboard user bind 127.0.0.1, auto-login hanya untuk loopback; `/sim/open_browser` hanya http(s) loopback; PowerShell/AppleScript menerima argumen via argv/env.
- Port cleanup hanya menghentikan proses LISTEN milik SimIDE; `dashboard/stop` hanya port yang dijalankan SimIDE.
- Project tree: lock + tulis atomik + `.bak`; file rusak tidak ditimpa default. Healer duplikat Drive hanya sekali saat start, hanya file aplikasi, file kalah dipindah ke `.simide_trash/`.
- Flag baru: `--token`, `--no-virtual-nodes`, `--no-port-cleanup`. Uji: `python3 -m unittest discover -s tests` (29 uji).

### 11.3 Tab Server universal (`src/05` + bridge)
- `main_py` hanya berubah lewat 🎯 Set Main (`POST /sim/server/set_main_py`, konfirmasi bridge). Tidak ada auto-pick saat startup/import/upload/delete/start. `#serverMainPySelect` menjadi indikator read-only dengan placeholder `(belum dipilih — 🎯 Set Main)`; Start diblokir (409) tanpa main file. Hapus file/folder main → main dikosongkan.
- Hydrate `GET /sim/server/workspace` me-*merge* (mtime terbaru menang, file lokal dipertahankan, `.simide/` diabaikan).
- Link & Match tidak pernah menimpa template; template hilang → halaman placeholder offline; template inline (`render_template_string`) hanya di-preview. Contoh template ada di `assets/examples/server_templates/` (tidak dipakai otomatis).
- Iframe preview: URL live → sandbox `allow-scripts allow-forms allow-same-origin allow-popups allow-modals allow-downloads`; srcdoc → `allow-scripts allow-forms allow-modals` + kanal `postMessage` (`simide:state`). HTML preview melewati `/sim/server/offline_rewrite`.
- Pohon file memakai `data-srv-action` + satu listener terdelegasi; semua teks di-escape; hapus file/folder minta konfirmasi; semua panggilan bridge memeriksa `resp.ok`.

### 11.4 Offline penuh (`OFFLINE_VENDOR_MAP`)
- Chart.js 4.4.1 (MIT) di `assets/vendor/chartjs/chart.umd.js` (+ `VENDOR.json`, sha1 tarball `ac5dc0e6…`).
- Bridge menulis ulang HTML dashboard saat disajikan (Flask via WSGI middleware dan `_MiniFlask`): URL CDN Chart.js → `/__simide_vendor__/chartjs/chart.umd.js`, Google Fonts dihapus + fallback font lokal, URL online lain dilaporkan "Online dependency detected". File user di disk tidak diubah.

### 11.5 Rendering 1:1 (`src/03` ↔ `src/06`)
- Satu renderer part: `simideRenderPartElementHtml(part,{view,interactive})` untuk Model (`view:"canvas"`) dan Paper (`view:"paper-<vpId>"`); PDF memakai `simideGetPartPdfSource` (markup sama, divektorkan ke SVG murni, termasuk kartu HTML).
- ID SVG di-scope per instance `<view>-<partId>__id`; hanya `oledCanvas`, `activeModePill`, `lblBuzzerState`, `oledPageBadge` tetap global (Model saja). Duplikat ID DOM = 0.
- Satu tabel gaya: `window.SIMIDE_WIRE_STYLE` (CSS membaca via `--simide-*`). Layer PDF ditandai `data-simide-layer="wires|parts|pins|labels"`; root Paper `[data-simide-paper-root]`.
- `simideNotifySchematicChanged(reason, {canvas, sync})` = satu pintu re-render Model + Paper (rAF-coalesced). QA: `simideRenderSnapshot(partId).equal` harus `true` untuk semua part.
- Undo/redo per halaman (`<node>::<main|subId>`), restore in-place; edit VOUT/VIN masuk undo; slider VOUT 1.25–35 V.

### 11.6 Simulator berbasis firmware (`src/04`)
- `simideExtractFirmwarePinUsage(code, boardId)` → `{pins, defines, constants, globals, declared, warnings}` (strip komentar/string, lewati `#if` nonaktif, resolve `#define`/const/A0/pin bus; cache per hash+board). Katalog pin board via `simideResolveBoardPinSpec` (GPIO valid, flash, input-only); field `gpioCount`/`validGpios`/`flashPins` di `WOKWI_BOARDS` menimpa.
- Model perilaku digerakkan firmware (`SIMIDE_MODEL_SIGNAL_BINDINGS`): pin yang tidak dipakai firmware tidak pernah dibaca/digerakkan; literal lama hanya dipakai bila MCU tanpa firmware.
- Check run `simide-firmware-pin-usage` di `window.SIMIDE_ERC_RULES`: ERC-FW-001 (warning: terhubung di skematik tapi tidak dideklarasikan firmware — contoh mega1: -U1:5, -U1:41, -U1:42), ERC-FW-002 (info: dideklarasikan tapi tidak terhubung), ERC-FW-003 (error: pin invalid/flash).
- **Tabel pin berbasis struct** (sejak Permintaan 22): definisi `struct` + instance array (inisialisasi posisional/designated/default), akses `ch[i].pin` di loop `for` (rentang indeks dihormati), parameter referensi struct, dan referensi lokal → simbol seperti `ch[0].pumpPin` (+ alias `#define`) ikut ERC-FW-001/002 dan binding model. Contoh Mega 2: pompa 26/27, solenoid 28/29, flow 2/3, lampu toren 32–39, lampu ground 40–47, RS485 DE/RE 4.
- **Tampilan berbasis firmware**: `simideFirmwareDisplayProfile(target)` → `none | generic | float | lt5 | pumps`. Halaman OLED, panel status, dan label connection point di popover (`sw_*`, `relay_pumps`, `relay_failover`) hanya menampilkan baris yang dideklarasikan firmware; v23.0 menampilkan level Roof Tank L5 / timeout-hold, firmware lain mendapat tampilan OUTPUTS/INPUTS universal; tanpa firmware: "NO FIRMWARE LOADED". Footer OLED kini netral (`I²C: SDA / SCL`).
- Konsol serial: satu tabel `SIMIDE_SERIAL_COMMANDS` untuk HELP dan dispatch (`SET FAN`, `SET TORENLOW/HIGH`, validasi rentang). Uji: `node tests_js/test_firmware_pin_usage.js` (23 uji).
- Registri ERC (`src/03`): setiap fungsi di `window.SIMIDE_ERC_RULES(ctx)` mengembalikan `[{severity, code, text, deviceTag?, pin?}]`, digabung ke badge dan daftar "Check run messages".

### 11.7 Aset contoh (bukan default bawaan)
- `src/02` turun dari 906 KB ke ±370 KB: firmware contoh, dashboard `.py`, dan config dipindah ke `assets/examples/groundtank/` dengan rahasia diganti placeholder (`<TELEGRAM_BOT_TOKEN>`, `<TELEGRAM_CHAT_ID>`, `<SET_ME>`). Default `simState.firmwareFiles` = 4 slot sketsa kosong. Muat contoh secara eksplisit: `simideLoadExampleAsset("groundtank/firmware/X.ino")`.

### 11.8 QA Gate v2
- `node run_full_simide_qa.js` (tanpa npm): suite statis S1–S5 (sintaks, `</script>`, cache-buster tunggal, modul yatim, bundel segar, guardrail `main_py`, keamanan bridge, skill, Zero-CDN, rahasia, dokumentasi), unit U1–U3 (`src/00`, `tests_js/`, `tests/`), dan runtime R0–R11 di browser sungguhan pada SALINAN SEMENTARA proyek (bridge port acak + token). Runtime dua fase: cek placeholder, klik 🎯 Set Main, reload, verifikasi persistensi.
- Browser: Chrome/Edge headless otomatis; jika tidak ada, browser default dibuka; `--no-open` untuk agen yang memakai browser sendiri. Exit 0 = hijau, 1 = gagal, 2 = runtime belum dijalankan.

### 11.9 Performa & modularisasi
- **Render berbasis revisi**: tick simulasi memanggil `simideRenderLiveCanvas`. Jika *signature* struktur (part, posisi, rotasi, atribut geometri, konduktor & waypoint, mode view/pin, halaman, sub-assembly, node, tema) berubah → render penuh; jika tidak → hanya part yang markup-nya berubah yang di-*patch* di tempat (tanpa rebuild sama sekali bila input live tidak berubah).
- **Cache berbasis konten**: router konduktor (per geometri sheet + konfigurasi), net graph (per signature konektivitas), daftar koneksi yang diharapkan (tidak lagi membangun ulang `createDefaultSchematic` tiap tick), markup lapisan konduktor, dan badge ERC toolbar (dihitung ulang paling lambat tiap 2 dtk; Check run eksplisit tidak pernah di-cache). Slider popover di-*coalesce* per frame. Observer ikon global melewati root kanvas/Paper.
- **Hasil ukur** (proyek contoh: 21 part, 80 konduktor): `stepFirmwareSimulation(1.0)` 69–78 ms → 3,7–6,2 ms (interaktif) / median 9,2 ms di runner QA (target < 16 ms); render struktural penuh 55–61 ms → 24–29 ms.
- **Pemecahan `src/03`** menjadi 5 modul (03 → 03b → 03c → 03d → 03e, skrip klasik berbagi global; setiap file punya header tujuan/global/dependensi). Debug: `simideCanvasRenderStats`, `simideSchematicRevision()`, `simideRouterCacheStats`.
- **Risiko yang diketahui**: dua penghitung step (`cnt`, `rotation_timer_s`) tidak masuk signature live (saat ini tidak digambar renderer mana pun); aturan ERC yang bergantung nilai live dapat tertinggal ≤2 dtk di badge; QA R11.1 sensitif terhadap throttling CPU host.

---

## 12. Pembaruan Arsitektur 20 November 2026 (Permintaan 24) — Ekspor Desain, Check Run Desain & Peta Kode

### 12.1 Modul baru `src/03f_design_export_and_checks.js` (dimuat setelah 03e, sebelum 04)
- **Blok murni** `@@SIMIDE_DESIGN_EXPORT_BEGIN/END` (tanpa DOM): `simideBuildDesignNetlist`, `simideBuildDesignCheckMessages`, `simideDesignBomCsv`, `simideDesignKicadNetlist`, `simideDesignSpiceNetlist`, `simidePlanDeviceTagRenumber`, `SIMIDE_SUPPLY_PIN_LIMITS`. Dites di Node oleh `tests_js/test_design_export.js` (13 uji).
- **Glue browser**: `simideCollectDesign` (root + halaman sub-assembly), `simideExportDesign(kind)`, `simideRenumberDuplicateDeviceTags`, aturan `simideDesignCheckRule` (ruleId `simide-design-checks`) yang didaftarkan ke `window.SIMIDE_ERC_RULES` dan di-cache per `simideSchematicGeometryKey` (tidak membebani tick).
- **Topologi desain**: `simideBuildDesignNetGraph(schem)` (src/03) = net graph yang sama dengan rail/alias board, tetapi konduktor yang dibuka (*cut*) tetap dihitung dan kontak switch/pushbutton/relay dibiarkan terbuka, sehingga ekspor dan Check run desain tidak bergantung pada state simulasi. Graph kini juga melaporkan `aliasDeviceIds` (mis. `relay_failover` pada relay 8 kanal terpadu).

### 12.2 Ekspor (tab Verify → bar "Export")
| Tombol | Isi | Catatan |
| :--- | :--- | :--- |
| BOM (CSV) | Item, Qty, Device tags, Designation, Family, Part type, Rating, Assembly | Root + setiap halaman sub-assembly (kolom Assembly). UTF-8 BOM, RFC 4180. Device tag ditulis tanpa awalan `-` (mis. `U1 U2`) agar spreadsheet tidak membacanya sebagai rumus; sel lain yang diawali `= + - @` diberi apostrof. |
| KiCad (.net) | S-expression versi "E" (`components`, `libparts`, `nets`) | Halaman root. Ref = Device tag tanpa `-`; tag ganda diekspor sebagai `U1_2` + peringatan. Properti `SimIDE_DeviceTag`, `SimIDE_PartId`, `SimIDE_Rating`. Footprint kosong (diisi di KiCad). |
| SPICE (.cir) | `.subckt` pin-only per tipe part + instance `X…` | **Struktural**: tanpa model listrik. GND = node `0`, pin tak terhubung = `NC_<ref>_<pin>`. |

Nama net: `meta.netName` konduktor → `GND` (titik 0 V) → rail sumber (`+5V`, `+3V3`, `+12V` dari `attrs.vout`/`attrs.dcOut`) → `role` konduktor → `Net-(<ref>-<pin>)`. File disimpan bridge ke `projects/<node>/exports/` lewat `/sim/save_disk_file`; tanpa bridge, browser mengunduhnya.

### 12.3 Aturan Check run desain (tambahan ERC-FW-001..003)
ERC-CON-001 (tidak ada 0 V), ERC-CON-002 (tidak ada suplai; board MCU dilewati karena bisa bertenaga USB), ERC-CON-003 (info: device tanpa konduktor), ERC-CON-004 (ujung konduktor ke device yang tidak ada), ERC-PWR-001 (tegangan di luar `SIMIDE_SUPPLY_PIN_LIMITS`: ESP32 3V3 3,0–3,6 V; Arduino 5V 4,5–5,5 V; Arduino VIN 6–20 V, rekomendasi 7–12 V), ERC-PWR-002 (dua sumber berbeda pada satu net), ERC-DRC-001 (konduktor pada GPIO flash dari `SIMIDE_BOARD_PIN_FAMILIES`: ESP32-C3 GPIO12–17, ESP32 GPIO6–11, S2/S3 GPIO26–32, …), ERC-TAG-001 (Device tag ganda per halaman). Proyek contoh: 0 pesan desain (tanpa *false positive*).

### 12.4 Device tag manual (diperluas di §13)
`getIecDesignatorForPart(part)` kini membungkus `simideAutoDesignatorForPart`; `part.attrs.deviceTag` (karakter `A–Z 0–9 _ . + = -`) menang atas tag otomatis. Tombol **Renumber duplicate device tags** memberi device kedua dst. nomor bebas berikutnya dengan huruf yang sama (undo tersedia, halaman aktif saja). Tag otomatis lama yang masih memakai id contoh (mcu1, esp_bridge, …) tetap dipertahankan agar tampilan proyek contoh tidak berubah.

### 12.5 Sistem navigasi kode
- `docs/CODE_MAP.md` — peta tugas → modul → simbol, bentuk data inti, alur panggilan, registry global, daftar kode pesan Check run, blok murni, checklist. Menyebut nama simbol, bukan nomor baris.
- `docs/CODE_INDEX.md` — dibangkitkan `node tools/build_code_index.js` (deterministik): header tiap modul + fungsi, kelas, ekspor `window.*`, konstanta, banner seksi, penanda `@@`, route bridge, dengan `file:line`.
- QA **S5.4** gagal bila indeks basi; **S5.5** gagal bila CODE_MAP menyebut simbol yang tidak ada di kode.

---

## 13. Pembaruan 20 November 2026 (Permintaan 25) — Penomoran Device Tag Otomatis & Kolom Edit di Popover

### 13.1 Aturan penomoran per halaman (`simideComputeDeviceTagMap`, src/03)
1. **Tag manual** (`part.attrs.deviceTag`) dicadangkan lebih dulu dan selalu menang. Dua tag manual yang sama tetap dilaporkan ERC-TAG-001.
2. **Tag otomatis bernomor** tetap dipakai selama unik di halaman (perangkat pertama dalam urutan halaman menang): tag tetap perangkat contoh (`-U1` Mega, `-G2` buck, …) atau nomor dari id (`led1` → `-P1`, `r_10` → `-R10`, nomor = kelompok digit terakhir).
3. **Sisanya** (id tanpa angka atau tag bentrok) mendapat **nomor bebas terkecil** dari huruf kodenya, sesuai urutan halaman.

Huruf IEC 81346-2 untuk perangkat tanpa pemetaan khusus (`simideIecLetterForType`): P indikator/LED/display/buzzer, R resistor/potensiometer, C kapasitor, L induktor, V dioda, F sekring, B sensor, S switch/tombol/keypad, K relay, Q kontaktor/transistor, M motor/servo/pompa/kipas, G sumber/regulator/adaptor, X terminal/konektor, U modul lainnya. Bagian di luar halaman mana pun (pratinjau pustaka) ditampilkan sebagai `-P?`.

**Dampak pada proyek contoh:** halaman root ketiga proyek (`mega1`, `mega2`, `test2`) **tidak berubah sama sekali**. Halaman sub-assembly yang sebelumnya bertag ganda kini unik: `relay_pumps` → -X1, -K1…K3, -Q1…Q3, -M1…M3; `btn_panel` → -X1, -S1…S5, -R1…R5, -P1…P6 (sebelumnya -K1/-Q1/-U9/-S6 berulang).

Cache: peta per halaman di-*cache* per array `parts` + signature (id, type, `deviceTag`), sehingga renderer tetap cepat. `getIecDesignatorForPart(part, page?)` mencari halamannya sendiri bila `page` tidak diberikan (halaman tampil, root, setiap `sub_schematic` / `failover_sub_schematic`).

**Catatan stabilitas:** tag otomatis hasil langkah 3 dapat bergeser bila perangkat lain dengan huruf yang sama dihapus. Isi tag manual di popover untuk membekukan tag yang dipakai di dokumen/PDF rilis.

### 13.2 Kolom "Device tag" di popover part (src/03d + HTML)
- Baris `#popDeviceTagRow` di bawah judul popover: kolom kosong = otomatis (placeholder menampilkan tag otomatis saat ini), isi tag lalu **Enter** / keluar kolom = simpan sebagai tag manual, **Esc** = batal, tombol **Auto** = hapus tag manual.
- Normalisasi `simideNormalizeDeviceTag`: karakter `A–Z 0–9 _ . + = -`, maks. 24, awalan `-` ditambahkan bila tidak ada (`k5` → `-k5`; `=A1+B2-K3` tetap).
- `simideSetPartDeviceTag(part, raw)` mencatat undo ("Device tag"), memicu `simideNotifySchematicChanged`, dan melaporkan perangkat yang ternomori ulang (`displaced`) serta kembaran tag manual (`conflictWith`), yang ditampilkan di `#popDeviceTagHint` dan toast.
- Duplikasi part (D) dan penempatan makro custom part **tidak** menyalin tag manual — salinan langsung mendapat tag otomatis berikutnya.
- Kolom input memakai `user-select:text` karena popover `select-none` (WebKit/PyWebView).

---

## 14. Pembaruan 20 November 2026 (Permintaan 26) — Scenario Test Runner, Logic Analyzer, Serial Plotter & Timing RS485

### 14.1 Perekam sinyal (`src/04b`)
- `stepFirmwareSimulation` (src/04) memanggil `window.simideAfterSimStep(dt)` di akhir setiap langkah. Langkah ini mencatat ke `window.simideTrace` (maks. 3.600 titik per lane, hanya perubahan): pin MCU dari `SimIdePinManager` (output model + input yang digerakkan part; label = simbol firmware, mis. `PUMP_TRA (mcu1:26)`), semua field primitif `simState.mega1/mega2`, atribut live part (`lit`, `running`, `coilEnergized`, `busActive`, …).
- `appendSerialLog` dibungkus: setiap baris Serial Monitor masuk ke trace; baris berformat Arduino Serial Plotter (`a:1,b:2`, `a=1 b=2`, `1 2 3`) menjadi lane `plot:<nama>`.
- Resolusi waktu = langkah model (1 s). Biaya terukur < 0,1 ms per langkah. Ekspor CSV dan **VCD** (GTKWave / PulseView).

### 14.2 Timing UART / RS485 (`src/04b`, ide 6)
- Dari firmware MCU dan bridge node aktif: `SerialX.begin(baud, SERIAL_8N1, rx, tx)` (termasuk konstanta `#define BAUD …` dan SoftwareSerial), pin DE/RE (`#define RS485_DE_RE 4`, `DE_PIN`, `TX_EN`, …), jendela `digitalWrite(DE, HIGH) … LOW`, `flush()` setelah tulisan terakhir, `delayMicroseconds` di sekitarnya, dan ukuran frame terbesar (literal string / buffer `char buf[N]`).
- Perhitungan: waktu bit/byte (start + data + parity + stop), t1.5/t3.5 Modbus (tetap 750/1750 µs di atas 19200 baud), durasi frame, dan timeline µs DE/TX per byte — tanpa `flush()` byte yang terpotong ditandai merah.
- Check run: **ERC-BUS-001** (DE dilepas tanpa `flush()` setelah tulisan terakhir → byte terakhir hilang), **ERC-BUS-002** (baud/format UART MCU ↔ bridge berbeda; hanya bila masing-masing punya tepat satu UART non-USB), **ERC-BUS-003** (tulisan ke port RS485 di luar jendela DE). Proyek contoh: mega1 Serial2 19200 ↔ ESP32-C3 Serial1 19200 (modul auto-direction), mega2 Serial2 115200 ↔ ESP32 Serial2 115200 dengan DE/RE pin 4 + `flush()` → 0 pesan.

### 14.3 Scenario test runner (`src/04c`, ide 1)
- **Format** (`projects/<node>/scenarios/<id>.json`): `{ id, name, target, duration, steps: [{ at, action: cut|restore|set|state|sim|serial, … }], expect: [{ within: [a,b], when: eventually|always|never|end, lane | all | any | serial | transition, op, value, severity }], golden? }`. Lane: `mega1.<field>`, `pin:mcu1:26`, `signal:<SIMBOL_FIRMWARE>`, `part:<id>.<attr>`, `plot:<nama>`.
- **Eksekusi**: simulasi dijeda, model di-*snapshot*, langkah 1 s dijalankan cepat (UI tidak dirender selama skenario), lalu semua dipulihkan (model, flag konduktor, atribut part, `autoFlow`, `uptimeSec`, status running). Aksi pada `at = k` berlaku mulai langkah k+1. Contoh: 30 s simulasi ≈ 20–35 ms.
- **Perbandingan dengan firmware**: `simideExtractStateMachines` membaca `enum`, variabel bertipe enum, `switch/case` (termasuk *fall-through*) dan fungsi setter (`enterState(OverrideState s) { override_state = s; }`) menjadi graf transisi. Setiap transisi yang teramati pada field model bernama sama dibandingkan; nama dengan awalan enum bersama (`NORMAL` ≙ `OS_NORMAL`) dikenali. Hasil: `PASS`, `PASS*` (ekspektasi lulus tetapi ada transisi yang tidak ada di firmware), `FAIL`, `GOLDEN-DIFF`, `ERROR`.
- **Tingkat skenario (universal)**: *generic* — dibangkitkan untuk proyek apa pun dari input firmware yang dikabel, sensor (-B), link UART dan sumber (-G): buka 5–20 s, cek tanpa error runtime, tanpa output *chattering* (output periodik seperti heartbeat diabaikan), pemulihan (warning bila latching); *draft* — satu per state machine firmware + konstanta timeout/ambang, ditinjau dan disetujui pengguna; *approved* — disimpan di folder proyek, bisa diberi **golden trace** (perbandingan ±1 s).
- **Contoh Groundtank** (`assets/examples/groundtank/scenarios/`, indeks `assets/examples/index_scenarios.json`, hanya aktif bila part/simbol yang dibutuhkan ada): sensor gagal (US1), Mega-2 timeout (UART), flow collision (EMERGENCY), overheat (kipas panel + alarm ESP32). Semua lulus; Mega-2 timeout berstatus `PASS*` karena model memakai `FAIL_PASS` sedangkan firmware `OS_FAIL_PASSIVE` (penyimpangan model yang nyata, sengaja ditampilkan).
- **Bridge**: `GET /sim/project/scenarios?folder=<node>` (hanya `projects/<folder>/scenarios/*.json`, satu segmen folder, `safe_join`, maks. 200 file × 1 MiB). Penyimpanan lewat `/sim/save_disk_file`.

### 14.4 Tab Analyzer
Tab utama baru **Analyzer**: daftar skenario (proyek, contoh, generik, draf) + hasil (ekspektasi, transisi vs firmware, golden trace, tombol simpan / setujui golden), logic analyzer (sumber live atau skenario terakhir, jendela 60–900 s, pilih lane, CSV/VCD), serial plotter, tabel timing UART/RS485 + timeline frame.

### 14.5 Batasan
Model perilaku melangkah per 1 s dan sebagian besar logikanya mewakili proyek contoh; untuk firmware lain hanya pin yang dipetakan model, atribut part, dan baris Serial yang bergerak. Skenario *generic* tetap berjalan untuk proyek apa pun, tetapi kedalaman pengujian perilaku bergantung pada model (lihat ide 5: emulasi AVR nyata / label "behavioral").

---

## 15. Pembaruan 20 November 2026 (Permintaan 27) — State Machine Model Diselaraskan dengan Firmware

### 15.1 Temuan
- **Nama `FAIL_PASS`, `A_RUN`, `B_RUN` sebenarnya sudah benar**: firmware menerbitkan nama state lewat `overrideStateName()` (`OS_FAIL_PASSIVE` → "FAIL_PASS", `OS_A_RUNNING` → "A_RUN", …) dan nama itulah yang dikirim ke dashboard. Laporan "penyimpangan" di Permintaan 26 untuk nama-nama ini adalah *false positive* pembanding.
- **Perilaku yang memang menyimpang** (model vs `updateOverrideStateMachine()` / `handleFlowErrorTransferA/B()` firmware v22.12): model melompat `NORMAL → A_RUN` tanpa fase `TRY_A`; `EMERGENCY` dan `FAIL_ALARM` tidak pernah kembali ke `NORMAL`; tangki penuh saat override → `NORMAL` (firmware: `FORCE_OFF`); state pompa `FAIL` dan alur `NORM → TEST → FAIL` (firmware: `NORM → COOL → TEST → NORM/COOL`, gagal permanen = `perm` + `NORM`).

### 15.2 Perubahan
- **Pembanding (`src/04c`)**: `simideExtractStateMachines` membaca fungsi nama (`const char* xName(Enum s) { switch (s) { case X: return "nama"; } }`) sebagai alias. Nama terbitan firmware dipetakan ke nilai enum sebelum transisi dibandingkan.
- **Model (`src/04`)**: mesin flow per pompa mengikuti `handleFlowErrorTransferA/B` (COOL selama `PUMP_RETRY_COOLDOWN_MS`, TEST selama `PUMP_TEST_DURATION_MS`, `PUMP_MAX_RETRY_COUNT`, tanpa nilai `FAIL`). Mesin override mengikuti `updateOverrideStateMachine` (TRY_A/TRY_B: relay seri satu siklus, interlock, verifikasi `VERIFY_FLOW_DELAY_MS`, cooldown `RETRY_COOLDOWN_MS`; A_RUN/B_RUN: aliran hilang `PUMP_RUNNING_LOST_MS`; penuh saat override → FORCE_OFF; `EMERGENCY_CLEAR_MS`; `FAIL_ALARM_RETURN_MS`; FAIL_PASS tidak menimpa EMERGENCY/FAIL_ALARM). Semua waktu dibaca dari firmware lewat `simideModelParams` (`verifyFlowDelayS`, `retryCooldownS`, `flowCooldownS`, `pumpTestS`, `runningLostS`, `emergencyClearS`, `failAlarmReturnS`).
- **Performa (`src/03b`)**: timer internal baru (`override_timer_s`, `fo_verify_s`, `fo_cooldown_s`, `flow_lost_s`, `emergency_clear_s`, `test_timer_*_s`, …) masuk `SIMIDE_RENDER_UNUSED_NODE_KEYS`. Tanpa itu signature live berubah setiap tick dan markup semua part dibangun ulang (A/B terukur: 15–30 ms vs 9–10 ms; setelah perbaikan 2–5 ms). `simideCanvasRenderStats.inputsChanged` + QA R11.3 menjaga hal ini.
- **Contoh skenario**: 6 contoh Groundtank — ditambah *no flow pump A* (NORM→COOL 23 s → TEST 52 s → NORM+perm 72 s, pompa B mengambil alih) dan *failover TRY_A→TRY_B→B_RUN* (100 s / 142 s / 153 s); *flow collision* kini juga memeriksa EMERGENCY → NORMAL setelah 30 s. Semua `PASS` tanpa penyimpangan dari graf firmware.

---

## 16. Pembaruan 21 November 2026 (Permintaan 28) — Halaman Skematik ala EPLAN, Fase 1 + Protokol Lanjut Kerja

### 16.1 Keputusan desain
- **Representasi device multi-halaman = opsi A** (untuk Fase 2): setiap part akan mendapat `representations` (utama/tambahan) dengan halaman, posisi dan subset pin sendiri; device tag, simulasi, BOM dan netlist tetap satu device.
- **Halaman = konsep tampilan Schematic (IEC)**. Tampilan Wiring adalah tata letak fisik / panel (mirip EPLAN Pro Panel) yang memuat semua device, sehingga simulasi tidak terpecah per halaman.

### 16.2 Bingkai lembar dan referensi silang
- `schem.pageFrame` (per skematik, default A3 lanskap 3360 × 2376 px = 8 px/mm, 10 kolom × 6 baris A–F, origin −120/−120, zona 40 px, `show: true`). Bingkai digambar oleh **satu fungsi** (`simideRenderPageFrameSvg`) di kanvas (layer SVG, di belakang konduktor), di viewport Paper dan di PDF (paritas 1:1). Kotak batas viewport memuat bingkai, sehingga kolom tercetak di tempat yang sama.
- Interruption point lintas halaman kini menulis **`-P1:SDA /2.6`** (device:pin + halaman.kolom pasangan), dihitung dari koordinat pin pasangan (`simideXrefForPin`). Perangkat di luar bingkai memakai kolom terdekat.

### 16.3 Navigasi
- **Klik ganda interruption point** → halaman pasangan dibuka, device-nya dipilih (cross-probe menyorot net), tampilan dipusatkan pada pin. **PageUp / PageDown** berpindah halaman (hanya di tampilan Schematic, bukan saat mengetik).
- **Pesan Check run** yang punya device (partId atau device tag) bisa diklik → halaman + device dibuka. Normalisasi pesan kini mempertahankan `partId`.
- **Navigator halaman** (Project → Schematic): ▲/▼ dan drag untuk mengurutkan, ⧉ gandakan halaman (device baru tanpa tag manual → tag otomatis; hanya konduktor yang kedua ujungnya di halaman itu yang ikut), ≡ deskripsi halaman, badge E/W Check run per halaman, tombol **Frame ON/OFF** dan **PDF: all pages**. Semua operasi tercatat di undo dan disinkronkan ke `diagram.json` (`schemPages[].desc`, `pageFrame`).

### 16.4 Paper Layout dan PDF
- Setiap viewport punya dropdown **halaman** (`vp.pageId`; kosong = mengikuti halaman aktif). `buildViewportCapturedCanvasHtml(..., { pageId })` membungkus pembangun lama dengan `simideWithSchemPage` (cache routing aman karena kunci geometri memuat `activeSchemPageId`).
- Title block menampilkan **PAGE x / N** di tampilan Schematic (HTML dan PDF).
- **PDF: all pages** (`simideExportAllPagesPdf`): setiap halaman root diplot lewat layout aktif (`lay.__plotPageId`, mode tampilan Schematic dipasang sementara tanpa render ulang layar), lalu dirakit `simidePdfAssemble` menjadi satu PDF dengan satu bookmark per halaman (judul UTF-16). Penyimpanan memakai `simideSavePdfBytes` (bridge → dialog simpan browser → unduhan), dipakai juga oleh ekspor satu halaman.

### 16.5 Protokol lanjut kerja (berlaku untuk semua agen)
`CLAUDE.md` (dimuat otomatis Claude Code), `AGENTS.md` (agen lain), skill dan header log memuat **PROTOKOL LANJUT KERJA**: setelah terputus (batas pemakaian, sesi putus, konteks diringkas, "lanjutkan"), agen membaca `SIMIDE_WORK_CHECKPOINT.md`, memeriksa ulang keadaan nyata task terakhir (file, uji, bundel/indeks, Drive, write-back), menyelesaikannya dulu, baru lanjut. QA S5.6 menjaga keberadaan aturan ini. Protokol ini sudah dipakai saat sesi Permintaan 28 terputus: pemeriksaan ulang task 6 menemukan bahwa dua "kegagalan" adalah bug pada skrip uji, bukan pada fitur.

### 16.6 Belum termasuk (fase berikutnya)
Representasi device + contact image (Fase 2), potensial bernama, navigator device/potensial, halaman laporan otomatis termasuk MCU I/O overview (Fase 3), struktur `=Fungsi+Lokasi`, jenis halaman, revisi (Fase 4). Bingkai per halaman (format berbeda per halaman) belum ada: `pageFrame` berlaku untuk satu skematik.

---

## 17. Pembaruan 21 November 2026 (Permintaan 29) — Schematic Tree (T1–T3)

### 17.1 Masalah dan prinsip
Satu canvas boleh punya banyak halaman, tetapi project terdiri dari beberapa node (masing-masing satu canvas) dan panel Schematic hanya menampilkan halaman canvas yang terbuka. Tree adalah **tampilan** di atas data yang sudah ada (`workspace_tree.json`, `diagram.json`, `sub_*.json`); yang disimpan hanya pilihan pengguna. Simulasi tidak terpecah; halaman tetap konsep tampilan Schematic (IEC).

### 17.2 Model dan konfigurasi
- Simpul: **Grup** (hanya organisasi) → **Node** → **Halaman** dan **Sub-assembly** (cabang di bawah node, klik membuka tampilan sub-assembly).
- Konfigurasi `projectTree.schematic_tree` (disimpan di `projects/workspace_tree.json` lewat `/sim/tree/save_state`, dikembalikan oleh `/sim/tree/state`): `{ version: 1, page_numbering: "project"|"node", groups: [{ id: "grp_N", name, expanded, children: [nodeId…] }], root: [groupId|nodeId…], open: { nodeId: bool, "nodeId/subId": bool } }`. `simideNormalizeTreeConfig` menjamin setiap node tepat sekali, id tak dikenal dibuang, grup unik; tanpa konfigurasi tree dibangun otomatis (semua node di akar, urutan sekarang), sehingga proyek lama langsung tampil.
- **Bridge** memvalidasi (`_sanitize_schematic_tree`): maks. 100 grup, 500 anak per grup, 700 entri root, 2000 kunci `open`, nama ≤ 60 karakter tanpa `<>`/kontrol, id sesuai pola, bentuk lain dibuang; non-objek → 400.
- **Indeks** (`simideIndexNode`, murni): halaman dari `schemPages` (tanpa itu satu halaman implisit), jumlah device per halaman (part dengan halaman tak dikenal masuk halaman pertama), device tag untuk pencarian, sub-assembly. Node aktif dibaca dari skematik hidup; node lain dari `diagram_content` + `sub_files_content` (di-parse sekali per isi, tanpa mengubah data).
- **Lencana Check run**: node aktif = Check run penuh per halaman; node lain = *design check* (ERC-CON/PWR/DRC/TAG, `simideDesignCheckRule`) saja — tooltip menyebutnya.

### 17.3 Penomoran halaman se-project
Nomor dihitung berurutan mengikuti urutan tree (grup dahulu sesuai posisinya, lalu node, lalu halaman); mode `node` memulai ulang per node. `simideDisplayPageNumber` / `simideDisplayPageInfo` dipakai oleh referensi silang `/halaman.kolom`, label bingkai, title block dan judul PDF (`PAGE x/N`, N = total project). Hanya skematik root node aktif yang memakai nomor project; kanvas sub-assembly tetap lokal.
**Catatan jujur:** konduktor tidak pernah melintasi node (tiap node = satu skematik), jadi "referensi silang lintas node" berarti penomoran se-project; tautan logis antar-node (UART / RS485 Mega ↔ ESP32) belum dimodelkan.

### 17.4 Ekspor per scope (project / grup / node)
- **PDF** (`simideExportTreePdf(scope)`): tiap node dalam scope dimuat sementara, halamannya diplot lewat layout aktif node itu (`simidePlotActiveNodePages`), lalu dirakit menjadi satu PDF dengan **bookmark bertingkat** `grup > node > halaman` (`simidePdfAssemble` menerima `page.path`; judul grup melompat ke halaman pertamanya). Node, halaman aktif, mode tampilan dan ruang kanvas dipulihkan.
- **BOM** (`simideExportTreeBom(scope)`): BOM semua halaman + sub-assembly tiap node; kolom Assembly = `nama node` atau `nama node / tag sub-assembly`.
- Tombol di tree: baris grup/node (PDF, BOM) dan toolbar (PDF all, BOM all). Netlist KiCad/SPICE tetap per node aktif.

### 17.5 UI
Project → Schematic: kartu "Schematic Tree — project" di atas kartu halaman canvas aktif. Toolbar: pencarian (nama, judul/deskripsi halaman, device tag), + Group, Expand, Collapse, Pages: project|node, PDF all, BOM all. Baris: chevron expand/collapse, lencana jenis (GRP/NODE/P./SUB), jumlah halaman/device, E/W. Klik halaman = buka node + halaman; klik node = buka node; drag node ke grup / sebelum node lain / ke area akar; drag grup untuk mengurutkan.

### 17.6 Belum termasuk
Mengurutkan halaman node tak aktif lewat tree (gunakan ▲▼ di kartu halaman setelah membuka node); pemindahan halaman antar node; netlist per grup; Fase 1B (cetak/PDF langsung dari halaman) dan Fase 2 (representasi device multi-halaman).

---

## 18. Pembaruan 21 November 2026 (Permintaan 30) — Fase 1B: Halaman = Lembar

### 18.1 Masalah
Mencetak satu halaman skematik harus lewat Paper Layout + viewport: langkah ekstra, skala viewport menyesuaikan isi (`fitScale` dengan margin dan batas 1,3), title block punya dua implementasi (HTML layar dan teks PDF) yang bisa berbeda, dan "PDF: all pages" gagal bila belum ada layout. Default title block di kode inti juga berisi data proyek sampel (nama proyek, nama penggambar, revisi), melanggar aturan universal.

### 18.2 Title block satu sumber
- Data proyek `projectTree.title_block = { project, drawn_by, revision }` (disimpan lewat `/sim/tree/save_state`, divalidasi bridge `_sanitize_title_block`: hanya 3 kunci, tanpa kontrol/`<>`, ≤ 80 karakter; dikembalikan `/sim/tree/state`). Sebelum pernah disimpan, nilai diambil dari layout pertama yang masih membawa `projectTitle/drawnBy/revision` (proyek lama tidak berubah tampilan). `simideEditTitleBlock` (tombol "Title block" di navigator halaman dan ✏️ di Paper Layout) menyimpan data proyek dan menghapus salinan per layout, sehingga semua lembar sama.
- Sel murni `simideTitleBlockCells(ctx)` (grid 4 kolom × 3 baris: PROJECT, DATE / PAGE TITLE atau DRAWING, NODE / DRAWN BY, REV, FORMAT, PAGE atau SHEET) dan satu penggambar `simideTitleBlockGroup/Svg`. Dipakai oleh: bingkai halaman di canvas (`simideRenderPageFrameSvg`, menggantikan label satu baris), title block layar Paper Layout (`#layoutIsoTitleBlock`, SVG + tombol ✏️), dan PDF (SVG yang sama divektorkan `renderSvgXmlStringToSheetBox`). Nilai panjang mengecil dulu (sampai 62 %) sebelum dipotong "...".
- Satu title block per lembar: viewport di layout yang punya title block sendiri menggambar bingkai **tanpa** title block (`frameTitleBlock: false`); layout tanpa title block menampilkan title block halaman.
- Default sampel dihapus dari `getDefaultCadLayouts`, `addNewCadLayout`, `getDefaultProjectTreeState`, prompt dan fallback PDF (QA S2.4). Teks "STATUS: VERIFIED 100% VECTOR PLOT" dan "SIMIDE ECAD ENGINE" dihapus dari title block (bukan informasi lembar; "verified" bisa terbaca sebagai persetujuan).

### 18.3 Lembar halaman (tanpa layout)
- `buildViewportCapturedCanvasHtml(..., { fitFrame: true })`: kotak bingkai halaman = bbox, skala = min(lebarKotak/lebarBingkai, tinggiKotak/tinggiBingkai), tanpa margin dan tanpa batas 1,3 → **skala tetap** bingkai→kertas.
- Layout sintetis `__sheet` (`pageSheetLayout`): kertas = format bingkai (A3 lanskap), gaya plot putih, tanpa bingkai putus-putus/viewport/title block layout; isi = bingkai halaman pada margin aman cetak 5 mm (A3: bingkai 405,9 mm lebar). Penulis PDF yang sama (`buildTrueVectorPdfBytesFromLayoutDom`), isi viewport dipisah menjadi `plotCaptureInto` dan dipakai bersama.
- API: `simidePlotPageSheets(pageIds)`, `simideExportPagePdf(pageId | [ids] | "all")`, `simidePrintPages(pageIds)` (cetak DOM seperti "Print layout sheet": satu `<section>` per halaman, `@page` = ukuran kertas, CSS cetak `body.simide-printing-sheets`, dibersihkan pada `afterprint` / `simideClearPrintSheets`), `simideCreateLayoutFromPage(pageId)` (layout baru: satu viewport terkunci ke halaman, `fitFrame`, tanpa title block layout; beralih ke tampilan Schematic).
- "PDF: all pages" (navigator) dan PDF tree project/grup/node (src/03h) kini memakai lembar halaman; jalur lama tetap ada lewat `{ via: "layout" }` (tombol "PDF via layout").
- UI navigator halaman: baris "Sheet: PDF · Print · → Layout" di tiap kartu halaman; toolbar: Frame, Title block, PDF: all pages, Print all, PDF via layout.

### 18.4 Batasan
Cetak memakai dialog cetak browser / desktop (`window.print()`, sama dengan cetak layout yang sudah ada); di aplikasi desktop (pywebview) belum diuji. Margin 5 mm tetap (belum bisa diatur). Lembar halaman selalu gaya plot putih. Viewport layout tetap mengikuti mode tampilan canvas (Wiring/Schematic).

---

## 19. Pembaruan 21 November 2026 (Permintaan 31) — Editor title block

### 19.1 Permintaan
User ingin bisa mengubah title block dengan cara sederhana: membuat rectangle berbagai ukuran, lalu menempatkan teks biasa dan teks atribut (nilainya bisa diedit) di dalamnya dengan alignment tertentu. Keputusan user: dialog editor; mouse + panel properti; atribut bawaan + buatan sendiri; satu template untuk project.

### 19.2 Model
- `projectTree.title_block_template = { version: 1, w, h (mm), items, attributes }`, item `rect` (x, y, w, h, lw), `text` (teks tetap), `attr` (key atribut); teks: `size` (tinggi mm), `align` left|center|right, `valign` top|middle|bottom, `bold`, `color` normal|muted|accent. `attributes` = atribut buatan user `{ key, label }`; nilainya di `projectTree.title_block.extra`.
- Atribut bawaan (otomatis per lembar): project, drawing (judul halaman/gambar + deskripsi), description, node, drawn_by, revision, date, format, page (x / N atau sheet). Nilai diambil dari sel src/03g (`simideTitleBlockValuesFromCells`), jadi satu konteks untuk semua lembar.
- Template bawaan = title block Permintaan 30 (180 × 30 mm, 4 × 3 sel), sehingga proyek tanpa template tidak berubah tampilan di canvas dan PDF lembar.
- Bridge `_sanitize_title_block_template` (aturan sama dengan `simideNormalizeTitleBlockTemplate`): ukuran 20–400 × 5–280 mm, ≤ 200 item, posisi/ukuran dijepit ke blok, enum dicek, id unik, ≤ 20 atribut sendiri (key `^[a-z][a-z0-9_]{0,31}$`, bukan nama bawaan); `extra` ≤ 20 nilai, 80 karakter.

### 19.3 Penggambar
`simideRenderTitleBlockTemplate(tpl, values, { x, y, w, h, plotStyle })` → `<g data-simide-layer="title-block">`; teks atribut membawa `data-tb-key`. Posisi teks: anchor start/middle/end di dalam kotak (padding ≤ 1,2 mm), baseline atas/tengah/bawah; nilai panjang mengecil sampai 62 % lalu dipotong "...". Bingkai halaman: ukuran = template mm × 8 unit/mm (`simideTitleBlockRect(frame, pad, pad, tpl)`), kanan bawah di dalam zona. Paper Layout (layar + PDF): template pada ukuran mm sebenarnya di kertas itu (A3: 180 × 30 mm = 600 × 100 px; sebelumnya 450 × 108 px).

### 19.4 Editor (`simideOpenTitleBlockEditor`)
Dibuka dari tombol "Title block" (navigator halaman) dan ✏️ title block Paper Layout. Alat Select (V) / Rectangle (R) / Text (T) / Attribute (A); drag = gambar kotak baru (snap 1 mm, Alt = 0,1 mm); klik Text/Attribute di dalam rectangle = item mengisi rectangle itu; drag item = pindah, drag sudut = ubah ukuran; panah = geser 1 mm (Shift 5 mm); Delete; Duplicate; Undo (Ctrl/Cmd+Z, riwayat editor sendiri); Reset to default; ukuran blok W × H mm. Panel kanan: properti item (X/Y/W/H, teks atau atribut, tinggi huruf, alignment, gaya) dan nilai atribut (Project, Drawn by, Revision, judul gambar layout bila dibuka dari layout, atribut sendiri + tambah/hapus). Pratinjau memakai nilai lembar aktif. Save → template + nilai disimpan sekali (bridge) dan semua lembar digambar ulang; Cancel/Esc tidak mengubah apa pun. Selama editor terbuka, tombol keyboard tidak diteruskan ke canvas.

---

## 20. Pembaruan 21 November 2026 (Permintaan 32) — Pustaka template title block + filter Pick

### 20.1 Pustaka global
- Folder `assets/title_blocks/` di folder SimIDE (ikut tersinkron Drive), satu file `<nama>.json` = `{ version, name, template }`, dipakai bersama semua project.
- Bridge: `GET /sim/title_blocks` (daftar: file, name, w, h, items, attributes, modified), `GET /sim/title_blocks/get?file=`, `POST /sim/title_blocks/save { name, template, overwrite }` (nama → file aman `[A-Za-z0-9_-]`, template divalidasi `_sanitize_title_block_template`, tulis atomik + `.bak`, nama yang sudah ada → 409 kecuali `overwrite`), `POST /sim/title_blocks/delete { file }`. File harus cocok `^[A-Za-z0-9][A-Za-z0-9_-]{0,59}\.json$` + `safe_join`; maks. 512 KB per file. Semua lewat token.
- Editor: **Save as…** (nama; konfirmasi bila menimpa), **Load…** (daftar dengan Load / Delete; Load mengisi editor, baru berlaku untuk project setelah Save; Delete minta konfirmasi karena berlaku untuk semua project). Template hanya membawa bentuk dan definisi atribut sendiri; nilai atribut tetap milik project.

### 20.2 Filter Pick dan item bertumpuk
- Toolbar **Pick: All · Rect · Text · Attr**: dengan Rect, klik hanya memilih rectangle walau tertutup teks/atribut (garis sel bawaan kini bisa diubah); Text/Attr hanya memilih jenisnya. Mengganti filter membatalkan pilihan yang bukan jenisnya.
- Klik lagi pada item terpilih tanpa menggeser = pilih item berikutnya di bawahnya (`simideTitleBlockHitTestAll`, urutan: teks/atribut, kotak terkecil, paling atas), sehingga garis luar title block bisa dipilih. Drag tetap memindah.

---

## 21. Pembaruan 21 November 2026 (Permintaan 33) — Popup Title block properties

User: mengisi nilai atribut buatan sendiri seperti iProperties di Autodesk Inventor (popup dua kolom: nama atribut | nilai).
- `simideOpenTitleBlockProperties({ layout?, attributes?, onSaved? })` (src/03i): tabel dua kolom **Attribute | Value**. Bisa diisi: Project, Drawn by, Revision, judul gambar layout (bila dibuka dari Paper Layout) dan semua atribut sendiri. Baca-saja (abu-abu): judul halaman/gambar, node, tanggal, format kertas, halaman x / N. **OK** / Enter menyimpan sekali (`simideSetProjectTitleBlock`, bridge) dan menggambar ulang semua lembar; **Cancel** / Esc tidak mengubah apa pun. Tombol keyboard ditangkap di `window` (fase capture) sehingga tidak sampai ke editor atau canvas.
- Pintu masuk: tombol **Properties** di navigator halaman; **klik ganda title block** di bingkai halaman canvas (titik klik dihitung dari `#schematicPlane`, tidak di atas part) dan di Paper Layout; tombol **Fill values… (Properties)** di editor title block.
- Editor title block kini hanya mengatur bentuk + definisi atribut (label, tambah, hapus); nilai hanya diisi di popup (satu tempat). Saat editor disimpan, nilai atribut yang definisinya dihapus ikut dibuang.

---

## 22. Pembaruan 22 November 2026 (Permintaan 35, Paket A) — Halaman = sheet, persistensi aman

Dasar: `logs_sim_archive/_prev_20261128h_Request__Request-Sheet Terpadu, Persistensi Aman, Net Persisten, Konsolidasi Arsitektur.md` (Paket A) dengan koreksi user: **halaman Schematic adalah sheet** (tidak ada mode Sheet terpisah), toggle **Pages | Wiring** (opsi A), canvas tetap + opsi tampilan kertas, Paper Layout dihapus dan **semua layout dikonversi menjadi halaman**.

### 22.1 Persistensi aman (A1)
- Bridge: `diagram.json`, `sub_*.json` dan target `/sim/save_disk_file` ditulis **atomik** (`_write_text_safely`: temp + fsync + `os.replace`) dengan **`.bak`, `.bak2`, `.bak3` berotasi** (hanya bila file lama JSON valid). `.ino`/`.ini`/`.toml` atomik tanpa backup.
- `_prepare_diagram_save`: **400** bila bukan objek dengan `parts`+`connections` atau > 32 MiB; **409 newer_schema** bila file di disk berskema lebih baru dari `SIMIDE_DIAGRAM_SCHEMA` (2) — juga dengan `force`; **409 conflict** bila `base_rev` ≠ `rev` di disk (tanpa `force`); **409 suspicious** bila part turun > 50 % dari ≥ 5 (tanpa `force`). Simpan sukses: `rev` = rev disk + 1, dikembalikan sebagai `saved_rev`; `/sim/tree/state` memberi `diagram_rev` per node. Permintaan tanpa `base_rev` (klien lama) diterima. File temp basi (> 1 jam) dihapus saat start. Healer duplikat Drive tetap tidak menyentuh `projects/` dan `server_workspace/`.
- Klien (`simidePostDiagramSave`, src/04): mengirim `base_rev` dari `simState.diagramRevs[nodeId]` — **di luar skematik**, karena snapshot undo akan mengembalikan rev lama (bug konflik palsu yang ditemukan saat uji). Dialog `simideShowSaveProblem`: konflik → **Reload from disk / Overwrite with mine / Save mine as a copy** (`diagram.conflict-<waktu>.json`); suspicious → Cancel / Save anyway; newer_schema → node dibuka **read-only** (banner/toast, simpan ditolak di klien).
- Serializer menyimpan `schema_version`, `pageFrame` (sebelumnya **hilang setelah dimuat ulang**, bug P28), `namedViews`, `legacy_layouts` dan **semua kunci akar yang tidak dikenal** (`__extraRoot`), sehingga file tidak kehilangan data saat melewati build ini. Layout tidak lagi ditulis.

### 22.2 Model halaman v2 + migrasi (A2)
- `diagram.json` `schema_version: 2`. `schemPages[i].sheet` (opsional; A4–A0 atau custom 100–5000 mm, orientasi), `schemPages[i].viewports[]` (mm relatif bingkai), `namedViews[]`, `legacy_layouts`. Default kertas project `projectTree.sheet_format` (bridge `_sanitize_sheet_format`).
- Bingkai halaman dihitung dari kertas efektif pada 8 unit/mm: **A3 lanskap tetap 10 × 6** (3360 × 2376), ukuran lain kolom ≈ lebar/42 mm, baris ≈ tinggi/50 mm (min. 4 × 3). Prioritas: kertas halaman > `pageFrame` eksplisit > default project > A3. Semua yang memakai `simidePageFrameOf` (bingkai, xref `/halaman.kolom`, title block, PDF, cetak) mengikuti halaman aktif/terplot.
- `simideMigrateDiagram` (murni, berantai, idempoten, tidak menghapus data tak dikenal): v1 → v2 mengubah **setiap Paper Layout menjadi halaman `lay_<n>`** (judul = judul gambar layout, kertas = ukuran layout; Letter/Tabloid sebagai custom mm), viewport layout → viewport halaman (posisi px → mm, sumber main/sub, `content: all`, mode Wiring; viewport terkunci ke halaman → mode Schematic dengan `pageId`), layout lama disimpan di `legacy_layouts` (tidak dipakai, untuk dua rilis). Layout yang hanya ada di browser ikut dikonversi saat node dimuat. Title block lama tetap terbaca dari `legacy_layouts`.

### 22.3 Viewport di halaman (A3/A4)
- Lapisan `#schematicViewportLayer` di bawah part pada tampilan **Pages** (hanya skematik root), dibangun ulang hanya saat render struktural (pembungkus `renderSchematicCanvas`, cache per isi) — tidak pernah per tick (R22.7).
- Isi: **Whole view**, **Selected devices** (hanya device itu + kabel di antara mereka, `onlyPartIds`), **Named view**; model Wiring atau Schematic; sumber main atau sub-assembly. Gambar statis, tidak berisi device (tidak memengaruhi device tag, BOM, netlist, Check run).
- Edit: **+ Viewport** (drag kotak di halaman → dialog), klik untuk memilih, drag judul untuk memindah (snap 1 mm), sudut oranye untuk ubah ukuran, Delete, dialog properti (klik ganda di Pages membuka sumber di Wiring dan memusatkan), undo/redo lewat `pushSchematicHistory`.
- **Named views** (tombol **Views** di samping toggle): Save view (area terlihat), Save view from selection (device terpilih), Go / Rename / Delete.
- PDF (`simideExportPagePdf`, "PDF: all pages", PDF tree) memakai kertas tiap halaman (A3 + A2 dalam satu PDF) dan menggambar viewport dengan renderer part yang sama; cetak memakai `@page` bernama per ukuran (`page: simide_<w>x<h>`). Belum diuji di PyWebView.

### 22.4 UI
Toggle **📄 Pages | 🔌 Wiring**; baris **Wiring (physical layout)** per node di Schematic Tree; navigator halaman: Title block, Properties, PDF: all pages, Print all, **+ Viewport**, **Views**, **Sheet: <default>**, **Paper look ON/OFF**; tiap kartu halaman: pilihan kertas (Default / A4–A0 / ⟂ portrait / Custom…), PDF, Print. Tab Layout, bar layout bawah dan paper space disembunyikan / dialihkan (`switchCanvasSpaceMode("paper")` tetap di model). Kode Paper Space lama di src/06 belum dihapus (dibersihkan di Paket C3).

### 22.5 Belum termasuk
A5 (profil cluster Groundtank dari bridge), skala viewport selain Fit (skala Wiring ≈ 3,8 unit/mm hanya perkiraan), Check run untuk viewport yang menimpa part, migrasi master bundle `node_project.simide.json`, uji cetak di PyWebView.

## 23. Pembaruan 22 November 2026 (Permintaan 36) — Tombol Save manual
Simpan otomatis lama tetap berjalan (fungsi `saveAllNodeJsonFiles` dipanggil setelah edit). Sebagai pelengkap: tombol **Save** di samping **Views** (kanan atas kanvas) dan pintasan **Ctrl/Cmd+S** (`simideSaveNow`, mencegah "save page" browser). Penanda: **Saved** (hijau) / **Save •** (kuning, ada perubahan yang belum masuk `diagram.json`) / **Read-only**. Status per node di `simState.diagramDirty`: diset oleh setiap `pushSchematicHistory` (pembungkus di src/03j), dibersihkan hanya oleh simpan yang sukses (`simidePostDiagramSave`); simpan gagal (bridge tidak terhubung, konflik, ditolak) membiarkannya. Edit viewport/halaman yang tidak memicu simpan otomatis kini terlihat sebagai **Save •**.

## 24. Pembaruan 22 November 2026 (Permintaan 37) — Part hilang di mode Wiring (sub-assembly)
**Gejala:** di sub-assembly "Operator Station" (dan Pump Contactors) mode Wiring, pushbutton, lampu pilot (LED), resistor dan buzzer hanya tampil sebagai pin; modul relay tanpa gambar relay. **Bukan regresi P35** (sama di versi P34). **Akar masalah:** pada mode pin 1:1 (`isWokwiDirectPart`) renderer src/03b memanggil `renderWokwiElementPure1To1(tag, …, "")` tanpa gambar cadangan, sehingga yang dihasilkan hanya elemen web `<wokwi-*>`; pustaka Wokwi tidak pernah dimuat (SimIDE 100 % offline), jadi elemen itu kosong. 38 part terdampak (10 pushbutton, 10 LED, 10 resistor, 2 buzzer, 6 relay di mega1 + mega2).
**Perbaikan:** gambar SVG offline `renderOfflinePushbuttonSvg` (termasuk 6 mm), `renderOfflineLedSvg` (menyala/padam, warna), `renderOfflineBuzzerSvg` (berbunyi), `renderOfflineResistorSvg` (gelang warna dari nilai), `renderOfflineRelayKs2eSvg`, berukuran persis `WOKWI_DIRECT_NATURAL_SIZES` dengan ujung kaki di koordinat `WOKWI_NATIVE_PIN_INFO` (kabel tetap tepat di pin); dipakai di mode pin 1:1 dan mode kartu. Dijaga QA S2.5 (tak ada fallback kosong) dan R23.1 (semua part semua node + sub-assembly tergambar di Wiring). Sisa: kartu RTC DS1307 pada mode penempatan pin "bbox" belum punya gambar cadangan.

## 25. Pembaruan 22 November 2026 (Permintaan 38) — Geser + resize bingkai halaman, teks anotatif
- **Model:** `schemPages[i].frameAdjust {dx, dy, scale}` (tidak ada = identitas). `simidePageFrameOf` → `originX/Y + dx/dy`, `width/height/zone × scale`, `scale`, `mmScale` (8 unit/mm × scale). Normalisasi `simideNormalizeFrameAdjust` (dx/dy ±50000, skala 0,2–5, 4 desimal).
- **Prinsip:** bingkai SELALU memenuhi kertas. Mengubah bingkai sebenarnya mengubah skala gambar di kertas (1/scale). Bingkai, zona dan title block (mm tetap via `mmScale`) seragam di semua halaman.
- **Teks anotatif:** teks gambar = ukuran × scale di bidang kanvas → ukuran sama di kertas. String SVG: `simideScaleSvgText` (03j, murni; dipakai capture `opts.textScale` dan PDF part/pin di src/06). DOM: `simideApplyTextScale(root, k)` + `simideCanvasTextScale()` (dipanggil setelah render penuh, render konduktor 03c dan patch part 03b); ukuran asli di `data-fs0`; bingkai, title block, viewport dan pegangan dilewati.
- **UI (03j):** lapisan `#schematicFrameHandleLayer` (z 27): tab geser "⠿ Frame · print N%", Fit, Reset, kotak resize proporsional. API: `simideSetFrameAdjust`, `simideResetFrame`, `simideFitFrameToContent`. Riwayat undo pada gerakan pertama.
- **Output:** viewport `simideViewportPlaneRect(fr, vp, scale)`; PDF halaman dan cetak (`data-text-scale` per lembar) memakai skala halaman. QA: Node `test_sheets_viewports.js` (+2), runtime R24.1.

## 26. Pembaruan 25 November 2026 (Permintaan 48) — Audit: penyimpanan proyek eksternal, Properties viewport, warna latar halaman
- **Bridge:** `save_disk_file` (target `projects/…`, `server_workspace/…`, `exports_pdf/…`) dan `/sim/project/scenarios` berakar di `get_active_project_dir()`; `*.json` tingkat atas (library) tetap di `SIMIDE_BASE_DIR`; `/sim/project/load` mencari di proyek aktif lalu instalasi. `is_simide_project_folder()` menjaga `switch_active_project` (Open) — folder tanpa penanda ditolak 400 tanpa efek samping.
- **Viewport (03j):** `simideOpenViewportProperties(id)` dari ⚙ (`data-vp-props`) atau `contextmenu`; `simideOpenViewportDialog(id, geom, draft)` — `draft` dipakai saat Source diganti (UX-1); pilihan device kosong diblokir (`[data-vp-msg]`). Viewport `background: "white"|"page"`.
- **Latar halaman (03j murni):** `simideNormalizePageBackground`, `simidePageBackgroundRgb`, `simidePageBackgroundIsDark`, `SIMIDE_PAGE_BG_PRESETS`; DOM: `simidePageBackgroundOf/Html`, `simideSetPageBackground(pageId, color, {allPages})`, `simideOpenPageBackgroundDialog`. Kanvas: div `[data-page-bg]` di `#schematicViewportLayer`; PDF: `emitSheetBox` seukuran bingkai sebelum `plotCaptureInto`; cetak: div yang sama di lapisan `page-viewports`.
- **Warna bingkai/title block (03g/03i/03c):** `simideRenderPageFrameSvg(schem, style, {canvas:true})` memilih gaya dari latar (terang → `white`, gelap → `blueprint`) atau Paper look (kanvas), dan mengirim `fill` ke `simideRenderTitleBlockTemplate`.
- **QA:** bridge +1 (49), Node +1, runtime R29.1.

## 27. Pembaruan 25 November 2026 (Permintaan 49) — Teks standar IEC, gambar semua part, Help sinkron otomatis
- **Teks IEC 61082 / ISO 3098:** tinggi teks = tinggi huruf kapital (~0,72 em). `window.SIMIDE_IEC_SYMBOL` (src/02): grid 4 mm (32 unit), lead 2 mm, header 56, `textPin` 28 (2,5 mm), `textTag` 39 (3,5 mm), `textName` 28, `textMin` 20 (1,8 mm). `buildBoundarySpec` menghitung kotak simbol dari jumlah pin, panjang label dan tag + nama fungsi (`getIecDesignatorForPart`); label pin atas/bawah diputar. `renderIecSchematicSymbolSvg` (03b): pictogram hanya garis (tanpa teks status runtime), blok generik tidak diskalakan. Bendera titik putus (03e) 2,5 mm, kotaknya ikut skala bingkai. Label zona bingkai 2,5 mm (03g). Title block: em minimum 2,6 mm (kapital ≥ 1,8 mm setelah margin cetak). PDF/cetak halaman: skala teks = skala bingkai ÷ fit margin 5 mm (06); bendera titik putus kini ikut skala anotatif di PDF.
- **Cek muat halaman:** `simidePageFitIssues(pageId)` (03j) → simbol di luar area gambar / menimpa title block / saling tumpang; tab bingkai menampilkan `⚠ N`.
- **Gambar part:** 39 part sebelumnya hanya pin (elemen `<wokwi-*>` kosong) + Uno/Nano/Pico memakai gambar Mega. Kini `src/02b` (lihat tabel modul); tabel `WOKWI_NATIVE_PIN_INFO` / `WOKWI_DIRECT_NATURAL_SIZES` untuk 38 part = pinInfo/ukuran asli Wokwi (0 selisih). KS2E tetap gambar P37. Lisensi: `assets/vendor/wokwi-elements/` (VENDOR.json + LICENSE). Simbol IEC tidak lagi crash tanpa state node (`activeNode || {}`).
- **Help:** katalog = seluruh part library (`simideHardwareCatalogKeys` dari `PART_CATALOG_SPECS` + tabel pin, alias `simide-x` digabung), `simideHwPartSource(key)` satu sumber ukuran/pin, kartu memakai markup part asli (termasuk kartu status), hack label Mega dihapus, contoh kode dibangkitkan dari pin part bila tidak ada contoh kurasi.
- **QA:** R28.2 diperketat (sinkron otomatis: part uji baru langsung muncul di Help), R29.2 baru (gambar + simbol setiap part, konstanta IEC, tidak ada teks PDF di bawah 1,8 mm), Node title block (+minimum).

## 28. Pembaruan 25 November 2026 (Permintaan 50) — Aturan teks simbol skematik
- **Aturan (lihat `docs/CAD_LAYOUT_AND_SUBASSEMBLY.md` "ATURAN TEKS SIMBOL SKEMATIK" dan skill aturan 13):** tidak ada teks yang menimpa teks lain / gambar part; semua di dalam kotak; kotak dihitung dari teks.
- **Implementasi:** `buildBoundarySpec` (02) menambah area tengah minimum `SIMIDE_IEC_SYMBOL.centerMinW` (160 = 20 mm) × `centerMinH` (96 = 12 mm), `centerGap` 160; `simideMeasureSvgFragment` (03b, SVG tersembunyi + cache per markup) mengukur pictogram lalu `renderIecSchematicSymbolSvg` menskalakan (0,25–2,6) dan menengahkannya di area bebas (`data-iec-pictogram`). Tanpa DOM (uji Node) memakai skala lama. Simbol ultrasonik tidak crash lagi tanpa data live.
- **QA:** R29.3 mengukur kotak glyph setiap teks (kotak teks dikurangi 18 % ukuran font tiap sisi) terhadap teks lain, pictogram dan kotak simbol — 48 instance + 131 tipe library: 0 pelanggaran (kode sebelumnya: 6 simbol teks di atas gambar + 2 crash).

## 29. Pembaruan 25 November 2026 (Permintaan 51) — Folder proyek hanya berisi file user; Auto-Arrange skematik
- **Folder proyek (gaya EPLAN):** proyek = folder mana saja yang hanya berisi file user. Default `<SimIDE>/projects` (`default_project_dir()`); folder instalasi tidak pernah menjadi proyek (`_normalize_project_root`). Struktur datar: `workspace_tree.json`, `cluster_profile.json`, `simide.project.json`, folder node, `server_workspace/`, `exports_pdf/`, `logs_sim/`. Proyek lama `<P>/projects/workspace_tree.json` tetap terbuka (`project_is_nested`).
- **Jalur:** UI tetap memakai jalur logis (`projects/<node>/…`, `server_workspace/…`, `exports_pdf/…`, `logs_sim/…`); bridge memetakan lewat `resolve_project_rel()`, `project_nodes_dir()`, `project_data_dir(sub)`. Dashboard runner, file statis dashboard, simpan PDF, log simulasi (+ `logs_sim/archive`), pemilihan file node dan pembersihan file sementara mengikuti proyek aktif. Nama node `SIMIDE_RESERVED_NODE_NAMES` dicadangkan (`_safe_node_dir` → `<nama>_node`).
- **Recent Projects:** hanya folder yang masih ada; proyek default selalu ditawarkan pertama. Uji bridge dan QA memakai `SIMIDE_USER_CONFIG_DIR` sementara (tidak menyentuh `~/.simide` user).
- **Auto-Arrange skematik (03c):** `simideWidenSchematicCorridors(schem, cfg)` melebarkan setiap celah kolom/baris bersih di halaman aktif sampai muat kabel yang melintas (2 × partClearance + (n + 1) × wireSpacing, grid 4 mm; part terkunci tidak digeser), lalu bila ada part di luar bingkai `simideFitFrameToContent(null, { noHistory: true })` (03j). Penyebab: simbol IEC P49/P50 lebih besar, jarak penempatan lama → rute darurat menembus part.
- **QA:** R30.1 (runtime) + `test_project_folder_holds_user_files_only` (bridge).

## 30. Pembaruan 25 November 2026 (Permintaan 52) — Routing konduktor IEC, Conductor Style, kanvas = print
- **Aturan:** `docs/CAD_LAYOUT_AND_SUBASSEMBLY.md` "ATURAN ROUTING KONDUKTOR IEC" (skill aturan 15).
- **Pipeline Auto-Arrange skematik (03c `arrangeSchematicWiresAndParts`):** posisi awal → penyelesai tumpang-tindih (02, langkah grid) → snap grid 4 mm → `simideWidenSchematicCorridors` → router → kebutuhan ruang (`channelNeeds` dari kanal, fan-in dan `simideGapCongestionNeeds`) → sisip ruang + rute ulang (≤ 12×) → Fit bingkai.
- **Pass router (akhir `computeAllArrangedWirePolylines`, mode schematic):** de-stack (spacing penuh) → `simideChannelRoutePass` → `simideFanInTrackPass` → `simideStraightenRouteJogs` → `simideRepairSpacingViolations` → `simideAvoidFourWayJunctions` (bila gaya tidak mengizinkan 4 arah). Kunci cache router memuat aturan 4 arah.
- **Conductor Style:** `SIMIDE_CONDUCTOR_STYLE_IEC`, `simideConductorStyle()`, `simideSetConductorStyle()`, `simideOpenConductorStyleDialog()` (menu ⋮ `#menuBtnConductorStyle`), root `conductorStyle` di `diagram.json` (04). Kotak "Jump bridges" lama mengikuti gaya (mengubahnya → Custom).
- **Kanvas = print:** `simideCanvasPlotStyle()` ("white" bila Paper look / latar terang) dipakai untuk simbol (03b), konduktor + titik sambung (`simideConductorStroke`, 03c dan PDF 06), bingkai dan flag; tanda tangan struktur kanvas memuat gaya + palet.
- **QA:** R30.2.

## 31. Pembaruan 25 November 2026 (Permintaan 53) — Lock route konduktor
- **Model:** `conn[4].schemLocked` (skematik) / `conn[4].locked` (wiring); `isConductorLocked`, `setConductorLocked(idx, on)` (membekukan polyline yang tampil sebagai custom route), `toggleSelectedConductorLock`, `syncWirePopoverLockUi` (03c); tombol `#btnToggleWireLock` di popup konduktor (03d); ikon `[data-wire-locked]` di kanvas.
- **Auto-Arrange:** rute terkunci tidak dihapus / ditulis ulang; part di ujungnya dipin lewat `simState._arrangePinnedParts` (dibaca `isSchematicPartLocked`, hanya selama Auto-Arrange); pass router P52 menerima `cfg.fixed` (indeks konduktor dengan custom route) dan rute itu dipulihkan setelah pass.
- **Persistensi (04):** `simideSerializeConnMeta` menyimpan `schemCustomRoute` + `schemWaypoints`, `customRoute`, `schemLocked`, `locked`, `schemDisplay` (sebelumnya hanya id/label/role/cut).
- **QA:** R30.3.

## 32. Pembaruan 25 November 2026 (Permintaan 54) — Label interruption point bebas kabel
- `simideInterruptionFlagRects(schem)` (03e): kotak bidang setiap label (garis penghubung + bendera) di halaman aktif, geometri sama dengan `renderSchematicTargetPortFlagsSvg`.
- Router (03c): kotak label masuk `partBoxes` dengan `flag: true` (pad 2 unit di cek tabrakan dan pass), `deviceBoxes` (tanpa label) untuk kebutuhan ruang; pass perbaikan menghitung segmen di bawah label (kecuali kaki lurus dari pin label itu sendiri) dan mencoba posisi tepat lewat ujung label; `simideGapCongestionNeeds` memuat panjang label; label menabrak device → kebutuhan ruang. Kunci cache router: aturan 4 arah, mode tampil konduktor, skala bingkai.
- Auto-Arrange: kebutuhan ruang diterapkan semuanya per iterasi (terbesar per device+sumbu, dari sisi jauh); `fitFrame` → rute → beri ruang diulang ≤ 3× (label anotatif membesar setelah Fit); reset posisi + snap grid hanya untuk part halaman aktif.
- QA: R30.4.

## 33. Pembaruan 25 November 2026 (Permintaan 55) — Pin berlabel + backlog bridge
- Konduktor dari pin yang juga punya label interruption point keluar segaris melalui label (pin → label → konduktor) dan berbelok setelah ujung label: `simideIsLabelPinPoint(p, flagRect)` (03c) dipakai pass perbaikan; label dapat menjadi sisi celah di `simideGapCongestionNeeds`.
- Bridge: `ThreadingHTTPServer.request_queue_size = 128` (semua server SimIDE) — halaman memuat ±25 skrip paralel; backlog 5 membuat koneksi di-reset dan app termuat setengah.

## 34. Pembaruan 25 November 2026 (Permintaan 56) — Halaman sub-assembly = halaman
- 03j `rootSchem()` = halaman yang tampil (sub-assembly terbuka bila punya `schemPages`); lapisan halaman (Paper look, latar, viewport, handle bingkai, skala anotatif) tidak lagi dimatikan di sub-assembly.
- 03h: indeks sub-assembly memuat `pages`; `buildModel` menomori `<node>|sub:<id>|<page>` setelah halaman node (`subs[].num`, `subs[].pages`); `simideDisplayPageNumber/Info` mengenali skematik sub-assembly lewat part induknya; baris SUB menampilkan P.n; `simideExportTreePdf` menambah halaman sub-assembly.
- 02 `simideNameSubAssemblyPages(host)`: judul bawaan → nama sub-assembly. 06 `simidePlotPageSheets(ids, { schematic })`. 03e bar Pages memakai `simideDisplayPageInfo`.
- QA: R30.5.

## 35. Pembaruan 25 November 2026 (Permintaan 59) — Title bar native macOS (SimIDE.app)
- Di macOS jendela desktop adalah app Objective-C/WKWebView yang dibangun `simide_desktop.py` (`build_and_launch_macos_simide_app_bundle`), bukan PyWebView. Jendela: `NSWindowStyleMaskFullSizeContentView`, `titlebarAppearsTransparent`, `NSWindowTitleHidden`; `pushTitlebarMetrics` → `window.simideNativeTitlebar({ traffic_lights_width_px, titlebar_height_px, fullscreen })` (selesai muat, resize, fullscreen); `WKScriptMessageHandler` `simideWindow`: `drag` (`performWindowDragWithEvent`), `zoom` (ikut `AppleActionOnDoubleClick`), `minimize`, `close`.
- Halaman (05): `simideNativeTitlebar`, drag/zoom dari area kosong Row 1 (`#simideMenuBarRow1`, kontrol dikecualikan), spacer disembunyikan saat fullscreen. Jalur PyWebView (Windows / fallback) tetap memakai `simideInitDesktopTitlebar`.
- QA: S2.7.

## 36. Pembaruan 26 November 2026 (Permintaan 60) — Windows title bar + pemasangan dependency otomatis
- **Launcher:** `start_simide.bat` (CRLF) mencari Python ≥ 3.8 non-`win-arm64` (`PY_OK_CODE`), memasang Python 3.12 x64 per-user bila perlu (winget di x64, python.org amd64 di ARM64), `:refresh_user_path`, lalu `simide_desktop.py` memasang paket pip; fallback Edge hanya bila gagal. `start_simide.command`: `find_python` (Python yang benar-benar jalan), Homebrew → pkg python.org → apt.
- **Jendela Windows (pywebview/WinForms):** `_install_windows_titlebar_hook` mengompilasi `SimideTitlebarHook : NativeWindow` (C#, CodeDom .NET Framework) dan memasangnya lewat `form.Invoke`. `WM_NCCALCSIZE`: hanya caption dihapus; `WM_NCHITTEST`: border resize (normal), HTMAXBUTTON (Snap Layouts), sisanya HTCLIENT; `WM_NCLBUTTONDOWN` HTMAXBUTTON = toggle; `WM_WINDOWPOSCHANGED`: ukuran normal dipulihkan setelah restore. `_start_windows_maximize_watch` menyinkronkan ikon dari thread latar. `window_start_drag` (SC_DRAGMOVE), `window_toggle_maximize`, `window_minimize`, `window_close` memakai Win32 `PostMessage`.
- **Halaman (05):** shell `windows-pywebview`: drag setelah gerak ≥ 4 px, klik ganda (mousedown `detail ≥ 2`) = maximize/restore.
- **Larangan:** WNDPROC Python (ctypes) di thread UI → deadlock (Not Responding). QA S2.8.

## 37. Pembaruan 26 November 2026 (Permintaan 61) — Fallback desktop tidak diam-diam
- `main()` (`simide_desktop.py`): bila pembukaan jendela pywebview gagal → traceback ke `%TEMP%/simide_desktop.log`, jalankan ulang diri sendiri sekali dengan `SIMIDE_WEBVIEW_RETRY=1`; hanya bila itu juga gagal dibuka jendela browser (`launch_chromeless_app_window`) dengan pesan.


## 38. Pembaruan 26 November 2026 (Permintaan 62) — Ukuran tombol menu bar
Row 1 `#simideQuickAccessBar`: tombol 32×28 px, ikon SVG 18 px, `gap-2`; Row 1 `h-[38px]`; di macOS tinggi Row 1 = `max(38, titlebar_height_px)`. Dijaga QA S2.9 dan R30.7.

## 39. Pembaruan 26 November 2026 (Permintaan 63) — Sub-assembly sesuai IEC
- Tag: `getIecDesignatorForPart` = tag lokal (`simideLocalDesignatorForPart`) + awalan induk (`simideSubAssemblyParentTag`, IEC 81346-1). Tag manual divalidasi `simideEnforceIecDeviceTag` (kelas IEC 81346-2 per tipe; ditolak bila salah).
- Rujukan: `simideSubAssemblyXrefText` (→ /N di induk, ↑ -K1 /M di terminal antarmuka) + kotak struktur `data-iec-structure-box` di `renderIecSchematicSymbolSvg`.
- Check run: aturan `simide-subassembly-iec` (src/03f) → `ERC-SUB-001`, `ERC-TAG-002`.
- Kontaktor: piktogram `data-iec-contactor`; nama terminal tampil via `simideIecPinDisplayName` (`14_NO` → `14`).
- Aturan simbol & tag otomatis berbasis tipe/atribut (tanpa ID contoh). QA: R30.8, tests_js design export.

## 40. Pembaruan 26 November 2026 (Permintaan 64) — Gaya label interruption point
`conductorStyle.ipShape` (`flag`|`arrow`|`text`) dan `ipLead` (0–8 langkah grid) dinormalisasi `simideNormalizeInterruptionStyle` (src/03c) untuk kedua preset. `simideInterruptionLeaderLength` dipakai bersama oleh `simideInterruptionFlagRects` (penghalang router) dan `renderSchematicTargetPortFlagsSvg` (kanvas + PDF). QA R30.9.

## 41. Pembaruan 26 November 2026 (Permintaan 65) — Label interruption point dapat digeser
`simideIpLabelOffset` / `simideIpLeaderPoints` (src/03e): posisi label relatif ke pin di `part.attrs["ip:<pin>"]`; renderer menggambar polyline konduktor + label di posisi itu; `simideInterruptionFlagRects` memakai posisi yang sama. Drag: listener pointer (capture) di src/03e. QA R30.10.

## 42. Pembaruan 26 November 2026 (Permintaan 66) — Tanpa seleksi native di kanvas
CSS: setiap `user-select:none` berpasangan dengan `-webkit-user-select:none`; `#schematicViewport *` tidak bisa diseleksi / di-drag native. JS (src/03d): `selectstart`/`dragstart` diblok di kanvas, `simideClearCanvasSelection` saat mousedown/mouseup dan Esc. QA S2.10.

## 43. Pembaruan 26 November 2026 (Permintaan 67) — Rotasi label interruption point
`simideIpLabelLayout(part, pin, pt, leadL)` (src/03e) → `{ A, dir, pts }` dipakai renderer dan `simideInterruptionFlagRects`; `attrs["ipr:<pin>"]="90"` memutar label (horizontal ↔ vertikal, dibaca dari kanan). `window.simideRotateIpLabel` + tombol `#btnRotateIpLabel` di header popover kabel. QA R30.10.

## 44. Pembaruan 27 November 2026 (Permintaan 68) — Anotasi IEC (src/03k)
`src/03k_iec_annotations.js` (dimuat setelah 03j): `simideRenderIecAnnotationsSvg` dipanggil kanvas (03c) dan Paper/PDF (06) setelah label interruption point. Data: `conn[4].xsec/ctype/ccode/terminal`, `conductorStyle.defaultNote`, halaman `schemPages[i].kind = "toc"`. Penghalang: `simideContactMirrorRects` ditambahkan ke `simideInterruptionFlagRects` (kind "mirror"). PDF proyek: `simideTocPdfPages` di depan bila tidak ada halaman ToC. Check run `ERC-TRM-001`. QA R31.1.

## 45. Pembaruan 27 November 2026 (Permintaan 69) — ToC proyek, anotasi = penghalang, istilah System (=)
`simideTocRows` memakai indeks Schematic Tree (semua system + sub-assembly, nomor proyek). `simideConductorAnnotRects(schem, polylines)` → kebutuhan ruang Auto-Arrange bila `arrangeConfig.annotSpace`. Label dokumen "System (=)" (title block, tree, ToC); "node" tetap untuk simulasi IoT. QA R31.2.

## 46. Pembaruan 27 November 2026 (Permintaan 70) — Fit skala seragam
`simideFitFrameToContent(pageId, { scale, silent, noHistory })`: kotak isi = device + label interruption point + cermin kontak; `scale` = skala minimum bersama untuk beberapa halaman; hasil `{ scale, needed }`. QA R31.3.

## 47. Pembaruan 27 November 2026 (Permintaan 71) — Cakupan daftar isi
`schemPages[i].tocScope` ("project" atau kosong = "system"); `simideTocScopeOf`, `simideTocRows({scope,nodeId})`, `simideSetTocScope`, `simideTocButton` (src/03k). QA R31.2.

## 48. Pembaruan 27 November 2026 (Permintaan 72) — Halaman level proyek
`indexNode` menandai halaman ToC `tocScope:"project"` (`project:true`); `buildModel` menomori halaman itu lebih dulu dan menaruhnya di root `kind:"project-docs"` (baris PROJECT di Schematic Tree). `simidePageTitleBlockCells` menulis nama proyek di kolom SYSTEM (=). QA R31.2, tests_js schematic tree.

## 49. Pembaruan 27 November 2026 (Permintaan 73) — Title block ISO 7200 / EPLAN
`simideDefaultTitleBlockTemplate()` = 180 × 32 mm, 14 kolom; atribut proyek `owner`, `doc_no`, `location`, `approved`, `lang`; atribut bawaan `doc_type` dari sel tersembunyi `simidePageTitleBlockCells`. Halaman level proyek: SYSTEM (=) kosong.

## 50. Pembaruan 27 November 2026 (Permintaan 74) — Title block strip A4
`simideStripTitleBlockTemplate()` (287 × 20 mm), properti template `fit:"width"` → `titleBlockRect` memakai lebar dalam bingkai, skala seragam. Pustaka `assets/title_blocks/` berisi template ringkas & strip.

## 51. Pembaruan 27 November 2026 (Permintaan 76) — Mode daftar isi proyek
`projectTree.toc_mode` + `simideApplyTocMode(mode)` / `simideTocMode()` (src/03k); bridge `save_state` menerima `toc_mode`. `numberingModel` (src/03h) mengenal halaman level proyek; indeks sub-assembly memuat judul halaman.

## 52. Pembaruan 27 November 2026 (Permintaan 77) — Penomoran mengikuti mode ToC
`simideApplyTocMode` memanggil `simideSetPageNumbering` ("node" untuk ToC per system, "project" untuk ToC proyek).

## 53. Pembaruan 27 November 2026 (Permintaan 78) — Label cabang + dokumen aturan IEC
`simideIpPinHasDirectConductor` + `simideIpLabelLayout` (src/03e): label pada pin yang juga punya konduktor di halaman yang sama digambar sebagai cabang (titik T). Aturan skematik IEC lengkap: `docs/IEC_SCHEMATIC_RULES.md`.

## 54. Pembaruan 27 November 2026 (Permintaan 80–86) — Universal Binary, menu Export, IEC-SA2, review
`simide_desktop.py`: `SimIDE.app` dikompilasi `-arch arm64 -arch x86_64 -mmacosx-version-min=11.0` (fallback native, penanda `simide_mac_app_v3.arch`, cek `lipo -archs`); tanpa clang memakai `./SimIDE.app` yang kompatibel. `start_simide.command`: auto-install Xcode CLT. `src/03h`: menu `Export ▾` (`#schemTreeExportBtn`, `simideOpenExportPopover`). `src/02`: terminal antarmuka sub-assembly 1:1 dengan pin induk.

## 55. Pembaruan 27 November 2026 (Permintaan 87) — Kunci saat resolve overlap, fixture QA
`resolveSchematicModePartOverlaps` (src/02) tidak pernah memindahkan device terkunci (kunci part atau ujung konduktor terkunci); `simideTocRows` mengurutkan per system; header simbol mengukur teks family pada skala 1. QA runtime memakai `projects/` = proyek user yang dirapikan (helper `firstDevicePage`, `tbPageText`).

## 56. Pembaruan 27 November 2026 (Permintaan 88) — Tombol ERC tunggal
Status ERC hanya di menubar: `#ercSummaryBadge` (button) diperbarui `simideUpdateErcMenuButton()` dari netlist check dan sinkron toolbar; klik `simideOpenErcVerify()`. `#btnLiveErcCheck` dihapus (QA R30.6).

## 57. Pembaruan 27 November 2026 (Permintaan 89–90) — Audit UX, satu kontrol per aksi
Panel kiri hanya rail vertikal (`data-sidetab-v`); menu ⋮ kanvas tanpa Undo/Redo/Verify/View; bar halaman `#schemBottomFloatingBar` hanya di tampilan Pages dengan `#btnSchemPagePrev/Next` (`simideStepSchemPage`); `#crossProbeNetBadge` hanya saat probe aktif; `#btnPushDashboardNow` di `#serverThreeDotMenu`; kembali dari sub-assembly via `#crumbMainSchematicBtn` ("⬅ Main sheet"); panel Verify (`#netlistHealthPill`, `#circuitDiagnosisBox`) memakai vonis aturan yang sama dengan `#ercSummaryBadge`.

## 58. Pembaruan 27 November 2026 (Permintaan 91) — Dialog Settings & gaya dialog
`#simideSettingsDialog` (HTML statis) + API src/05 `simideOpenSettings(cat)`, `simideShowSettingsCategory`, `simideRenderPageSettings`, `simideCloseSettings`. src/00 memasang `.simide-dlg*` ke setiap overlay modal (statis & runtime). Aturan gaya: `docs/UI_STYLE_RULES.md`.

## 59. Pembaruan 27 November 2026 (Permintaan 94) — Popover komponen ringkas
`#componentPopover` memakai `.simide-pop`; `#popMoveToPageSection` dikosongkan & disembunyikan bila bukan tampilan Pages (src/03d).

## 60. Pembaruan 28 November 2026 (Permintaan 96) — Halaman laporan (BENCH-12)
src/03k: `SIMIDE_REPORT_KINDS`, `simideIsReportPage`, `simideReportDocType`, `simidePartsListRows`, `simideTerminalRows`, `simideAddReportPage`, `simideSyncReportPages` (halaman lanjutan, `reportIndex`), `simideReportsButton`, `simideReportPageSvg` (dipanggil dari `simideRenderIecAnnotationsSvg`). src/03b memakai `simideIsReportPage` untuk halaman tanpa device; src/03g DOCUMENT TYPE via `simideReportDocType`.

## 61. Pembaruan 28 November 2026 (Permintaan 97) — Kabel -W (BENCH-6)
src/03k: `schematic.cables` + `conn[4].cable/core`; API `simideSetCable`, `simideDeleteCable`, `simideSetConductorCable`, `simideCableUsage`, `simideNextCableTag`, `simideNormalizeCableTag`, `simideCableAnnotSvg` (dipanggil dari `simideRenderIecAnnotationsSvg`), `simideOpenCablesDialog`, `simideCableListRows`, aturan Check run `simide-cables`. src/04 menyimpan/memuat `cables`.

## 62. Pembaruan 28 November 2026 (Permintaan 98) — Singkatan
src/03k: `SIMIDE_COMMON_ABBREVIATIONS`, `simideProjectAbbreviations`, `simideSaveProjectAbbreviations` (→ `/sim/tree/save_state` `abbreviations`), `simideSetPartAbbreviation` (`part.attrs.abbr/abbrMeaning`), `simideAbbreviationRows`, `simideRenderAbbrSettings`, aturan Check run `simide-abbreviations`, halaman laporan `kind "abbrev"`. src/03d: baris `#popAbbrRow`. Bridge: `_sanitize_abbreviations`; respons tree kini memuat `toc_mode` dan `abbreviations`.

## 63. Pembaruan 28 November 2026 (Permintaan 101) — BENCH-9/10 + Generate from firmware
src/03k: `simideMcuPinIo`, `simideIoListRows` (report `iolist`), `simideDeviceAnnotSvg`, `simideMechLinks`, `simideSetPartFunctionAndLink`, `simideFirmwareDeviceProposals`, `simideOpenFirmwareGenerator`; `simideContactMirrorRects` dibungkus agar teks fungsi + garis mekanis jadi obstacle. src/03e `buildSchematicTargetCodeMap` menambah jenis I/O ke kode label. src/03d: baris `#popFuncRow`, `#popMechRow`.

## 64. Pembaruan 28 November 2026 (Permintaan 102–103) — Urutan laporan & Cover sheet
`SIMIDE_REPORT_PAGE_ORDER` (src/03k) diterapkan di `ensureSchematicPagesInitialized` (src/02, di tempat); `simideReorderPage` (src/03g) mengunci halaman laporan. Cover: `simideCoverPageSvg`, `simideCoverData`/`simideSaveCoverData` (`projectTree.cover`, bridge `_sanitize_cover`), `simideCoverColourRows`, `simideRenderCoverSettings`.

## 65. Pembaruan 28 November 2026 (Permintaan 104) — Dialog cover & nomor halaman sub-assembly
`simideOpenCoverProperties` / `simideCoverPropertiesOk` / `simideCloseCoverProperties` (src/03k): dialog "Cover sheet properties", dibuka oleh double-click (fase bubble) di `#schematicPlane` saat halaman aktif `kind "cover"`; double-click di title block tetap ditangani src/03i (fase capture). Project data → `simideSetProjectTitleBlock`, rated data → `simideSaveCoverData`. `SIMIDE_APPLIED_STANDARDS` dihapus. `numberingModel` (src/03h): halaman dengan `back` (iolist/terminals/cables/partslist) dinomori setelah halaman sub-assembly system itu.

## 66. Pembaruan 28 November 2026 (Permintaan 105) — Kolom daftar isi
`simideTocPageSvg` (src/03k): kolom ketiga hanya pada ToC scope "project" ("Structure (=)", nilai `=` + bagian pertama `where`); scope "system" hanya Page + Description.

## 67. Pembaruan 28 November 2026 (Permintaan 106) — Toggle mengikuti device terpilih
`toggleCanvasViewMode` (src/03e): ke Pages → `activeSchemPageId` = `getPartSchemPageId(device)` sebelum render; setelah toggle `selectedPartId` dipertahankan dan `simideCenterOnPartDom(id)` memusatkan `#schematicViewport`.

## 68. Pembaruan 28 November 2026 (Permintaan 107) — Multi-selection
Akhir src/03d: `simideSelectedPartIds`, `simideIsPartSelected`, `simideSetSelection`, `simideClearSelection`, `simidePartClick` (klik device dari 03d mouseup & 03c hit-test), `simideSelectInRect` (rectangle window/crossing), wrapper grup `rotate/duplicate/delete/toggleSchematicPartLock/movePartToSchematicPage` (satu `pushSchematicHistory`, toast tunggal). Drag grup di mousemove 03d (`dragContext.group`). Signature cache 03b/03c memuat `selectedPartIds`.

## 69. Pembaruan 28 November 2026 (Permintaan 108–109) — Mode Select & shortcut
`simideToggleCanvasSelectMode` (src/03d) + `#btnCanvasSelectMode`; handler pan src/06 berhenti untuk tombol kiri saat `simState.canvasSelectMode`; Esc (src/06) mematikannya. Shortcut: `simideShortcuts` / `simideSaveShortcuts` / `simideShortcutMod(e, "add"|"selmode")`, tombol huruf `key`; UI `simideRenderShortcutSettings` di `#settingsShortcutTools` (Settings › User › Shortcuts).

## 70. Pembaruan 28 November 2026 (Permintaan 110) — Select/Pan di menubar
`#btnCanvasSelectMode` + `#btnCanvasPanMode` di Row 1 setelah `#btnHeaderRedo`; `simideToggleCanvasSelectMode` menyorot tombol aktif (dipanggil saat load untuk status awal Pan).

## 71. Pembaruan 28 November 2026 (Permintaan 111) — Popover & rotate grup
`simideSelectInRect` membuka `openComponentPopover(primary)`. `simideShortcuts().rotate` ("each" | "group"); mode group: pusat tiap device (DOM, skala layer) diputar 90° CW mengelilingi rata-rata pusat seleksi lalu `setPartModeCoords` (snap 5), dalam satu snapshot undo.

## 72. Pembaruan 30 November 2026 (Permintaan 116) — Penjaga rollback versi
`tools/release_manifest.py`: `--write` menulis `release_manifest.json` (Permintaan N terakhir dari log + sha256 file kode/dokumen; `projects/`, log, arsip, vendor, app bundle, `custom_parts_library.json` dikecualikan) ke proyek dan ke `~/Library/Application Support/SimIDE/release_manifest_SimIDE.json` (Windows `%APPDATA%\SimIDE`, Linux `~/.config/simide`, override `SIMIDE_MANIFEST_HOME`) dengan riwayat 30 rilis per file. `--check` (QA S5.13): ROLLBACK bila salinan lokal mencatat Permintaan lebih tinggi dari manifest proyek, manifest proyek hilang, log berakhir di bawah manifest, atau isi file sama dengan rilis yang lebih lama; SKIP di komputer yang belum pernah menulis manifest. Uji: `tests/test_release_manifest.py`.
Rotate grup (P111) kini menghitung pusat device di koordinat model, bukan dari DOM (P116; DOM bisa belum dirender ulang).

## 73. Pembaruan 30 November 2026 (Permintaan 117) — Skill bersama semua agen
`Skills/<nama>/SKILL.md` (pengetahuan generik dari pengembangan SimIDE, untuk semua agen) + `Skills/README.md` (aturan wajib + indeks antara penanda `skills-index`). `tools/build_skills_bundle.py`: validasi (nama = folder, deskripsi ≤ 1024, tanpa email/path absolut/token), indeks, zip deterministik `SimIDE_Skills_Bundle.zip` (tanggal tetap, urut), `--check` (QA S5.14), sinkron otomatis skill yang berubah → `~/.claude/skills` saat build dan `--check` (P151). Skill guardrails proyek tetap di `.claude/skills/`.

## 74. Pembaruan 1 Desember 2026 (Permintaan 118) — Profil firmware: peran, build config, diagram
Bridge: `_ino_target`, `_classify_ino_role_and_board(…, other_main_is_avr)`, `_node_has_real_avr_main`, `_write_node_build_configs` (dipanggil di `/sim/tree/select_file` untuk firmware utama; penanda `simide:generated`). JS `src/05`: `classifyInoRoleAndBoard(filename, code, board, node)` + `simideNodeHasRealAvrMain`. `src/03d` `generateSchematicFromActiveIno`: board dari `classifyInoRoleAndBoard`, awalan `PIN_`, DS18B20 (`OneWire`), MOSFET fan, I2C ESP32, extras berbasis bukti.

## 75. Pembaruan 1 Desember 2026 (Permintaan 119) — 🎯 Main firmware & BLE-1
🎯 Main di pohon firmware (`handleTreeSetMainIno` src/05 → `/sim/tree/set_active_ino` `main:true` → `node.main_ino_user`, menang atas pengklasifikasi di UI dan bridge; build config ditulis ulang). BLE-1: `src/04d_ble_virtual.js`; tombol 📡 BLE di tab Server untuk `.html` yang memakai `navigator.bluetooth` (`serverOpenBleDashboard`). Protokol iframe↔parent: `simide:ble` (op request/connect/service/char/start/write/read/disconnect) → `simide:ble-reply`, `simide:ble-notify`, `simide:ble-disconnect`.

## 76. Pembaruan 2 Desember 2026 (Permintaan 120) — BLE di tab Server
`#serverBleDashboardView` (state C tab Server) diisi `simideOpenBleDashboard` (src/04d `serverViews`); `window.updateServerFloatingAndHeaderUi` (src/05) menghormati sesi BLE; `window.simideBleStatusChanged` mewarnai titik status Server; `startPythonServerWorkspace` menutup BLE.

## 77. Pembaruan 2 Desember 2026 (Permintaan 121) — Generator bersih & Canvas → BLE
`generateSchematicFromActiveIno` (src/03d): id `relay_mod1`/`op_panel1`, DS18B20 VDD/0 V/pull-up, MOSFET → `part-dc-cooling-fan` + `part-terminal-block` suplai. `simideComputeExpectedConnectionsForPreset` (src/03): `[]` bila root berisi part `attrs.generatedFromIno`. src/04d: `field.expr`/`field.link` (`linkOf`, `topLevelArgs`), `simideBleCanvasValue(link)`, `simideBlePollCanvas` (400 ms), opsi panel "follow the Canvas". Bridge `_is_managed_build_file`: starter `simide.toml` dikenali dari polanya (firmware = sketch.ino), bukan nama proyek.

## 78. Pembaruan 2 Desember 2026 (Permintaan 122) — Diagnosis library compile (LIB-1 A)
`analyze_and_compile_ino` (simide_bridge.py): fallback pemeriksa sintaks g++ hanya bila core/platform belum terpasang (`missing_env_dep`); header hilang dilaporkan dari arduino-cli. `_library_dir_access_report(home)` (listdir Documents → Arduino → libraries, PermissionError = diblokir TCC) dan `_missing_headers_from_output(text)` mengisi `library_access_blocked`, `missing_headers`, `native_cli_output` + bagian log "Diagnosis Library (LIB-1)". `_COMPILE_CACHE` hanya menyimpan hasil sukses.

## 79. Pembaruan 2 Desember 2026 (Permintaan 123) — Dependency library firmware (LIB-1 B)
Bridge: `resolve_missing_libraries(code, reported)` (`POST /sim/lib/resolve`) = `_sketch_includes` − `_available_headers(lib_dirs, arduino15)` (heuristik `_detect_missing_library_headers`) → kandidat `_search_library_candidates` (`arduino-cli lib search --format json`, cache per nama) diurutkan `_rank_library_candidates`; nama yang ditawarkan masuk `_LIB_OFFERED`. `install_libraries(selections)` (`POST /sim/lib/install`) hanya untuk nama di `_LIB_OFFERED` + `_LIB_NAME_RE`, menjalankan `arduino-cli lib install`, menyimpan `library_header_map.json` di `_simide_local_store()` (dipakai `_write_node_build_configs` untuk `lib_deps`), lalu `_COMPILE_CACHE.clear()`. UI (src/05): `window.simideOfferMissingLibraries(code, reportedHeaders, {manual})` dipanggil dari cabang gagal `verifyActiveInoCode` dan tombol `#btnCheckInoLibraries`; dialog `#simideLibDialog` (gaya EPLAN otomatis).

## 80. Pembaruan 2 Desember 2026 (Permintaan 124) — Toolchain-A (arduino-cli satu-satunya compiler)
`BOARD_MEMORY_LIMITS` memetakan semua board katalog ke FQBN (atau `unsupported`). `CORE_INDEX_URLS`/`CORE_TITLES`; `toolchain_status(board_id)` (`find_arduino_cli_binary` + `_installed_cores` via `core list --format json`, cache 30 s) dipanggil di `analyze_and_compile_ino` sebelum compile → `toolchain_block` → error `TOOLCHAIN` + `report.toolchain`. Tidak ada lagi jalur g++. Setup: `start_toolchain_setup` → thread `_toolchain_setup_worker` (`_install_arduino_cli`: rilis GitHub + `<ver>-checksums.txt` SHA-256 → `_simide_local_store()/bin`; `_run_cli_streaming` `core update-index` + `core install --additional-urls`; penjaga disk < 2 GB) → `_TOOLCHAIN_JOBS`; rute `/sim/toolchain/status|setup|job`. UI src/05: `window.simideOfferToolchainSetup(tc)` → `#simideToolchainDialog`, dipanggil dari cabang gagal `verifyActiveInoCode` (mendahului dialog library).

## 81. Pembaruan 2 Desember 2026 (Permintaan 125) — Library Manager (LIB-2)
Bridge: `list_installed_libraries(firmware)` (`POST /sim/lib/list`; `arduino-cli lib list --format json`, hanya `location == "user"`; `used_by` = `provides_includes` ∩ `_sketch_includes` per firmware; `required_by`/`used_via` dari `_library_depends` (library.properties `depends=`); mengisi `_LIB_REMOVABLE`). `uninstall_libraries(names)` (`POST /sim/lib/uninstall`) hanya untuk nama di `_LIB_REMOVABLE` + `_LIB_NAME_RE`, lalu `_COMPILE_CACHE.clear()` dan nama masuk `_LIB_OFFERED` (bisa dipasang ulang). UI src/05: `window.simideOpenLibraryManager()` → `#simideLibManager` dari `#btnCheckInoLibraries`.

## 82. Pembaruan 2 Desember 2026 (Permintaan 126) — Bahasa UI Inggris & tumpukan dialog
Semua teks UI (HTML, `src/*`, pesan bridge yang tampil di aplikasi, Help) berbahasa Inggris register EPLAN (`docs/UI_STYLE_RULES.md` §5). Penjaga: `tools/ui_language_scan.js` (`scan()`, dipakai QA S2.12; pengecualian baris `simide-allow-id` untuk teks yang dicocokkan dengan keluaran firmware). Dialog yang dibuat JS memakai `style.zIndex` eksplisit, bukan kelas Tailwind arbitrer (S2.13).

## 83. Pembaruan 2 Desember 2026 (Permintaan 127) — UI-CSS-1 & aturan UI/UX
Setiap kelas Tailwind arbitrer yang dipakai UI wajib terdefinisi di `src/01_offline_tailwind.css` (blok UI-CSS-1). Penjaga: `tools/css_class_audit.js` (`scan()`, QA S2.13). Aturan UI/UX lengkap (acuan EPLAN/ELCAD): `docs/UI_UX_RULES.md`; nilai komponen konkret tetap di `docs/UI_STYLE_RULES.md`.

## 84. Pembaruan 2 Desember 2026 (Permintaan 128) — Buka proyek
`#projectTreeSidebar.simide-tree-loading` disembunyikan sampai `/sim/tree/state` proyek aktif dimuat (`src/06` initPersistentProjectTree). `POST /sim/fs/pick_folder` → `pick_native_folder()` membuka dialog folder OS dari bridge lokal; `simidePmPickFolder` (src/05) memakai pywebview → bridge → browser dalam-aplikasi. `/sim/project/open` membaca tree sekali sebelum menjawab (`read_seconds`).

## 85. Pembaruan 2 Desember 2026 (Permintaan 129) — File proyek `.sim` (PROJ-FILE-1)
File `<Nama>.sim` (JSON `simide-project` v1) di akar folder proyek adalah indeks proyek dan pintu masuk Open Project. Bridge: `ensure_project_file`, `read_project_file`, `resolve_project_target`, `find_project_file`, `pick_native_file` (`/sim/fs/pick_project_file`), `take_open_request` (`/sim/project/open_request`). Desktop: Info.plist tipe dokumen + `openURLs` (macOS), `register_windows_file_association` + `--open-project` (Windows), `queue_open_project_request` → `~/.simide/open_request.json`; halaman (src/05 `simidePollOpenRequest`) mengambilnya tiap 2 dtk.

## 86. Pembaruan 2 Desember 2026 (Permintaan 130) — Default payload BLE dari firmware
`src/04d` `firmwareInitialValues` + `initialValueOf` memberi tiap field payload `dflt` dari nilai awal firmware (evaluator ekspresi konstan yang aman); `dev.values` dimulai dari situ. `#serverFloatingControls` disembunyikan selama BLE dashboard (src/05 `simideBleStatusChanged`).

## 87. Pembaruan 2 Desember 2026 (Permintaan 131) — Status compile per proyek
`_compile_cache_file()` = `<proyek>/.simide/compile_status.json`; `_compile_cache_key/get/put/clear` (sha256 board+file+kode, memori + disk). `/sim/compile` memakai status kecuali `force`. src/05: `simStartProgressBegin` (panel progres ▶), Verify = `force: true`.

## 88. Pembaruan 2 Desember 2026 (Permintaan 132) — BLE-FW-1 firmware twin
Firmware node dikompilasi untuk host (`build_host_firmware`: `arduino-cli --preprocess` + clang++/g++ dengan `-I assets/hostsim`) dan dijalankan sebagai subprocess (`start_host_firmware`, thread pembaca → `_HOSTFW.events` ber-seq). Endpoint `/sim/hostfw/start|send|events|stop`. Protokol: lihat `assets/hostsim/simide_host_main.cpp`. src/04d `twinStart/twinOnEvent` (via klien bersama src/04e sejak P133) menggantikan auto-ack selama twin berjalan. Bukan emulator ESP32: waktu = jam dinding, periferal dimodelkan.

## 89. Pembaruan 2 Desember 2026 (Permintaan 133) — Efek simulasi live (src/04e)
`window.simideTwin` (klien twin bersama, owner canvas/ble, poll 150 ms, input Canvas 300 ms) → `computePartStates` → atribut part (dipulihkan saat stop) → `simideRenderLiveCanvas('twin')`; `wireModel(currentSchematic)` mengklasifikasi tiap konduktor (supply/GND/GPIO/data/beban tersakelar) dan menggambar overlay `#simideLiveFx` (warna, `.simide-fx-flow` dash animasi CSS, label). Re-render hanya bila status berubah atau lapisan kabel digambar ulang (MutationObserver) — tidak menyentuh tick.

## 90. Pembaruan 2 Desember 2026 (Permintaan 134) — Twin universal
Shim `assets/hostsim/` mencakup Wire, U8g2/U8x8, RTClib, EEPROM, avr/wdt, avr/pgmspace; bridge membuat `simide_gen.h` per sketch (`_hostfw_generated_header`) dan `-DSIMIDE_BOARD_*` (`_hostfw_board_define`), di-`-include` bersama `Arduino.h`. src/04e `levelSource()`: twin bila jalan, selain itu `simState.mcuPinStates` (efek Canvas untuk semua firmware). Survei prior art: `docs/OPEN_SOURCE_PRIOR_ART.md`.

## 91. Pembaruan 2 Desember 2026 (Permintaan 135) — TWIN-ALL
Bridge: `_HOSTFW_TWINS[id]` (proses, events ber-seq, outputs/modes/uarts/http_port), `_HOSTFW_LINKS` (id_a, port_a, id_b, port_b) — byte `uart` dari satu twin langsung ditulis `R port hex` ke twin pasangannya. Endpoint `/sim/hostfw/start|send|events|stop` menerima `id`; `/sim/hostfw/link`. src/04e: satu twin per MCU node (`nodeTwinPlan`), poll gabungan `id:"*"`, `autoLink` (port ≠ 0 dengan baud sama dalam satu node). Jaringan twin tidak pernah keluar dari komputer (LAN → 127.0.0.1, publik ditolak).

## 92. Pembaruan 2 Desember 2026 (Permintaan 136) — EMU-AVR8JS
`src/04f_avr_emulator.js`: `simideAvrRuntime(avr8js, post)` (konfigurasi ATmega2560/328P), `SimideAvrTwin` (Web Worker dari `simideAvr8jsFactory.toString()` + runtime). Bridge `/sim/avr/hex`. src/04e memilih engine per MCU: twin host (bawaan) atau avr8js (Settings › Simulation "AVR emulator", atau cadangan bila twin host gagal); UART emulator ↔ twin bridge dirutekan di halaman (`routeUart`), bridge ↔ bridge di bridge.

## Pembaruan 4 Desember 2026 (Permintaan 140) — bridge dipecah ke `bridge_parts/`
`simide_bridge.py` (header, import, inti keamanan, loader, main runner) menjalankan `bridge_parts/b05_project_files.py`, `b10_offline_server_state_qa.py`, `b20_boards_and_compiler.py`, `b30_host_firmware_twin.py`, `b40_node_state_and_libraries.py`, `b50_gpio_matrix_and_cluster.py`, `b60_control_api.py`, `b70_flask_shim_and_dashboard_hook.py` berurutan di namespace modul yang sama (`SIMIDE_BRIDGE_PARTS`). Fitur bridge baru = bagian baru; QA S5.17 membatasi 300 KB per file.

## Pembaruan 4 Desember 2026 (Permintaan 141) — MOD-2
`src/02` dipecah: `02c_wokwi_pin_catalog_and_layout.js` (`WOKWI_DIRECT_NATURAL_SIZES`, `WOKWI_NATIVE_PIN_INFO`, `WOKWI_PIN_NAME_ALIASES`, helper layout/koordinat mode), `02d_schematic_pages_and_part_specs.js` (mesin halaman skematik, `getEffectivePartLayout`, `PART_CATALOG_SPECS`), `02e_ino_parser_and_wire_roles.js` (`parseAndCompileInoInBrowser`, `extractLiveInoAndDashboardMeta`, `WIRE_ROLE_IMPACT`). Urutan muat: 02 → 02c → 02d → 02e → 02b.

## Pembaruan 4 Desember 2026 (Permintaan 142) — MOD-3
`src/03b` dipecah: `03b2_board_svgs_and_iec_symbols.js` (`renderAuthenticArduinoMega2560Svg`, `renderOfflineGenericCatalogPartInner`, `renderIecSchematicSymbolSvg`), `03b3_part_visual_builder.js` (`buildPartVisualInner`), `03b4_part_render_api_and_live_canvas.js` (`simideRenderPartElementHtml`, `simideGetPartPdfSource`, `renderSchematicCanvas`, `simideRenderLiveCanvas`). Urutan muat: 03b → 03b2 → 03b3 → 03b4 → 03c.

## Pembaruan 4 Desember 2026 (Permintaan 143) — MOD-4
Penangan `DOMContentLoaded` di `src/05` (325 KB) dipecah: bagian Project Tree → `05b_project_tree_sidebar.js` (`window.simide05InitProjectTree`), bagian Server workspace + dashboard → `05c_server_workspace_dashboard.js` (`window.simide05InitServerWorkspace`). src/05 memanggil keduanya di titik asalnya, jadi urutan eksekusi sama. 10 lokal yang dipakai lintas bagian (`escH`, `escA`, `jsArgA`, `startPythonDashboardNow`, `applySidebarVisibility`, `loadNodeIntoWorkspace`, `renderProjectTreeSidebar`, `saveTreeToLocalStorage`, `syncPresetSelectDropdownFromTree`, `getServerWs`) lewat `window.simide05Shared`; `startPythonDashboardNow` yang ditimpa src/05c (redirect lama) disebarkan lewat `simide05.setStartPythonDashboardNow`, src/05b memanggilnya lewat fungsi penerus. Selain jembatan itu kode tidak berubah. Urutan muat: 05 → 05b → 05c → 06.

## Pembaruan 4 Desember 2026 (Permintaan 144) — MOD-5, MOD-6, MOD-7
* **MOD-5 tabel renderer part:** `buildPartVisualInner` (src/03b3) kini hanya dispatcher atas `window.SIMIDE_PART_RENDERERS`. Ke-28 cabang `if` lama menjadi entri `{ order, key, family, match(part, plotStyleOverride, isMega2, activeNode, maxTank), render(...) }` dengan isi cabang tidak berubah; dijalankan menurut `order` (urutan cabang asli), `render` yang mengembalikan `undefined` lanjut ke entri berikutnya seperti dulu. Entri tampilan (simbol skematik, Wokwi-direct) di 03b3; keluarga MCU/sensor/input/display/output/pasif di `03b5_part_renderers_boards_io.js`; power/interface/aktuator/panel di `03b6_part_renderers_power_panels.js`. Debug: `simidePartRendererFor(part)` → key entri. Pencocokan tetap berupa predikat (id lama, `type`, `includes`), bukan peta `type` murni, karena beberapa part dikenali lewat id/substring.
* **MOD-6 kontrak src/05:** `window.simide05Shared.provide(file, {...})` / `.uses(file, [...])` di 05/05b/05c; `verify()` saat muat menulis `console.error` bila ada nama dipakai tetapi tidak disediakan (QA R1.1), QA S5.18 memeriksa daftar terhadap kode.
* **MOD-7 bridge modul Python sungguhan:** `bridge_parts/` adalah paket (`__init__.py`); `b00_core.py` (SIMIDE_BASE_DIR, SIMIDE_BRIDGE_FILE) dan `b80_runner.py` (search dir proyek, link workspace, discovery HTML dashboard, `run_bridge_server`, `main`) dipindah dari simide_bridge.py. Tiap bagian mengimpor stdlib sendiri dan bagian lain secara eksplisit (`from bridge_parts import b20_boards_and_compiler as b20`; bagian yang lebih akhir diimpor di akhir file agar urutan muat b00→b80 tetap). Nama milik bagian lain ditulis `bNN.<nama>`, sehingga perubahan global (mis. `b05.SIMIDE_ACTIVE_PROJECT_DIR`, `b20.NODE_PORT_MAP` yang ditulis `switch_active_project`) dan patch tes terlihat di semua bagian. `simide_bridge.py` = titik masuk tipis: set proses, impor bagian berurutan, `owner_module(name)`, `__getattr__` baca-saja, `bridge_source_text()`. Tes mem-patch pemilik: `mock.patch.object(b.owner_module("x"), "x", ...)`. QA S5.20.

## Pembaruan 5 Desember 2026 (Permintaan 146) — MOD-8 pemilihan renderer sebagai data
* `match()` per entri renderer diganti satu tabel aturan `window.SIMIDE_PART_KEY_RULES` di src/03b3 (kunci renderer → `ids`, `idPrefix`, `idUnlessTypeIncludes`, `types`, `typeIncludes`, `notIds`, `when`). `simidePartKeys(part)` memakai indeks (type persis & id persis langsung; hanya aturan prefix/"mengandung" yang dipindai) lalu dispatcher mencoba entri yang cocok menurut `order` — fall-through tetap sama (mis. `part-logic-level-shifter` cocok `level-shifter` lalu `level-shifter-catalog`). Hanya dua entri tampilan (mode skematik, Wokwi langsung) dan add-on yang masih punya `match` sendiri.
* Bukti setara: 25.380 kombinasi (235 type × 18 id × variasi attrs/helper panel) memberi kumpulan entri yang sama dengan `match()` lama; uji `tests_js/test_part_renderer_keys.js` dijalankan oleh QA S5.19. Perbedaan kecil yang disengaja: part tanpa `type` dengan id `mcu1` tidak lagi melempar error.

## Pembaruan 5 Desember 2026 (Permintaan 147) — CLEAN-1/2 lint & cek tipe
* `tools/lint.js`: ESLint (aturan inti pencari bug) atas `src/*.js` dengan global lintas-file dari analisis scope ESLint sendiri, + ruff (aturan F) atas bridge/tools/tests. `tools/typecheck.js`: TypeScript `checkJs` tanpa konversi; global `window.X` dan fungsi di blok tingkat atas digenerate ke `types/simide_globals.d.ts`; bentuk inti di `types/simide_types.d.ts`.
* Ratchet: `tools/lint_baseline.json` (46, hanya no-unused-vars) dan `tools/typecheck_baseline.json` (812, sebagian besar tipe DOM) — jumlah per file tidak boleh naik; nama tak terdefinisi tidak pernah diterima. QA S5.21/S5.22. Alat dipasang di luar folder Drive oleh `tools/setup_devtools.py`.
* Bug nyata yang ditemukan & diperbaiki: `toast(...)` (tidak ada; yang benar `showToast`) di 03e ×3 (satu tanpa guard → ReferenceError saat cross-probe, satu tersembunyi oleh guard `typeof toast`) dan 03k; `pinNames` tak terdefinisi di pesan sukses relay 03d (ReferenceError); panggilan `syncCodeEditorDropdownFromTree` yang tidak pernah ada (05b, 05c); 8 variabel lokal mati dihapus; ruff: impor ganda/tak terpakai dan 3 variabel mati di bridge/tests.
* **CLEAN-3 (berjalan):** fungsi raksasa dipecah tanpa mengubah kode: cabang/blok yang hanya *membaca* variabel lokal pemanggil (tanpa return/this/arguments) dipindah ke fungsi bernama di file baru (`src/03d2`, `src/03c2`) dengan objek konteks. Diverifikasi dengan membandingkan keluaran versi lama vs baru di browser.
* CLEAN-3 lanjutan: data contoh `createDefaultSchematic`/`createDefaultSubAssemblySchematic` (817/700 baris) → `src/02f`; helper PDF → `src/06b`. Bukti: dua bridge (versi commit lama vs baru) — PDF 12 halaman hash sama, semua skematik contoh & sub-assembly sama. Penjaga: ESLint `max-lines-per-function` 300 di ratchet lint (19 fungsi lama di baseline, termasuk pembungkus file yang ditangani CLEAN-4; `stepFirmwareSimulation` sengaja tidak dipecah karena jalur tick).


### Pembaruan 5 Desember 2026 (Permintaan 147 — CLEAN-4, pilot ES modules)

* Kode baru boleh ditulis sebagai ES module asli di `src/modules/*.mjs` (subset: `import {a as b} from "./x.mjs"`, `export function/class/const/let`, `export {…}`). `tools/build_esm_modules.py` (tanpa dependensi) menautkannya urut topologis menjadi satu skrip klasik `src/00b_esm_modules.gen.js`, sehingga file:// WKWebView dan bundel satu file tetap jalan offline.
* Isolasi dijaga alat: ESLint memeriksa `.mjs` dengan `sourceType: module` dan hanya global browser (global lama = `no-undef`), TypeScript memeriksa import sungguhan. Satu-satunya pintu ke kode lama: objek ekspor `SIMIDE_GLOBALS`.
* Pilot: inti murni src/04b (blok `@@SIMIDE_TRACE_BUS_BEGIN/_END`) pindah ke `src/modules/trace_bus.mjs`; src/04b kini hanya glue browser. Bukti: 16/16 uji Node lewat file generate; ESM asli (`import()`) == hasil link.

### Pembaruan 5 Desember 2026 (Permintaan 148 — CLEAN-3b dan CLEAN-4b)

* **CLEAN-3b:** `doExtract` 678→~205 baris (`fwExtract*`), `generateSchematicFromActiveIno` 653→<300 (`genSchemFromIno*`), popover `generic` 600→<300 (`popGenericControlsHtml`/`More`, `popGenericWireControls`), `simideRouteOneConnection` 507→<300 (`simideRouterBuildDefaultPath`, `simideRouterDeflectObstacles`), `renderSchematicWires` 372→<300 (`simideWireLayerBindEvents`), penulis PDF (`simidePdf_walkSvgAst`, `simidePdf_drawSvgPath`), `computeAllArrangedWirePolylines` 551→422 dan `autoArrangeSchematicParts` (`simideRouterDeStackPasses`, `simideAutoArrangeGenericGrid`). Alat: `tools/refactor/split.js` (potong deretan statement → helper dengan input/inout/output eksplisit; menolak return/this/arguments/closure yang bisa basi/TDZ; tidak menyentuh isi template literal), `stmts.js`, `strings_same.js`. Bukti: 279 kasus ekstraktor firmware, router/auto-arrange 6 skematik, 69 popover, kanvas, PDF 12 halaman (41 path), generator 9 file .ino — semua hash identik (dua bridge, commit lama vs baru).
* **CLEAN-4b:** 7 blok murni lain pindah ke ES module (`tools/refactor/to_esm.js`): `trace_bus`, `design_export`, `schematic_pages`, `schematic_tree`, `title_block_template`, `sheets_viewports`, `firmware_pin_usage`, `scenario_runner`. File generate pindah ke `src/00b_esm_modules.gen.js`; publikasi global tetap di posisi lama lewat `simideEsmPublish`. Bukti: urutan token tiap modul identik dengan blok lama (`tools/refactor/esm_tokens_same.js`), uji Node lulus. Ratchet baru `simide/window-global` di lint (734 global `window.X` per file, hanya boleh turun).
* Sisa fungsi >300 baris (di baseline lint, hanya boleh menyusut): renderer SVG/HTML berbasis template (03b, 03b2, 03b6, 05c), data 02f, pembungkus file 05/05b/05c/06, `computeAllArrangedWirePolylines` (422; dua pencari jalur bebas memakai counter bersama), dan `stepFirmwareSimulation` (jalur tick, sengaja tidak disentuh).
* **CLEAN-5 tahap 1:** `tools/qa_text_pins.js` menghitung "pin teks" di cek statis QA (potongan kode yang dicari di file sumber) dan QA S5.24 menahan jumlahnya (139 → 121, hanya boleh turun). Pin yang sudah dibuktikan uji perilaku dihapus dan cek itu kini memastikan file uji penggantinya ada; S2.5 diganti oleh runtime R23.1/R29.2; R33.1 menguji kecepatan titik arus. Sisa pin → CLEAN-5b (`PENDING APPROVAL`).

### Pembaruan 5 Desember 2026 (Permintaan 149 — CLEAN-6: aturan clean code)

* Gerbang clean code diganti dari "maks 300 baris" ke ukuran keterbacaan: `simide/cognitive-complexity` ≤ 15 (aturan ESLint lokal `tools/eslint_rules/cognitive_complexity.js`, diuji `tests_js/test_cognitive_complexity.js` dengan contoh white paper SonarSource), `max-depth` 4, `max-params` 5; 300 baris tetap batas keras; > 80 baris hanya peringatan. Ratchet `tools/lint_baseline.json`.
* Lapisan inti murni `src/modules/*.mjs` dicek lint: tanpa DOM/`window`/storage/`fetch` (`no-restricted-globals`, nol toleransi).
* Pemecahan mekanis CLEAN-3/3b dikembalikan ke kode asli yang utuh (identik dengan versi sebelum dipecah, yang dulu sudah dibuktikan setara): router `src/03c2` → `src/03c`, langkah PDF `src/06b` → `src/06`, `genSchemFromIno*`/`popGeneric*` → `src/03d`, `fwExtract*` → `doExtract` di `firmware_pin_usage.mjs`. Dipertahankan karena berbasis konsep: tabel popover per jenis part (`src/03d2`, konteks 7 field baca-saja) dan data contoh `src/02f`.
* Contoh pemecahan berbasis konsep: `trace_bus.mjs` — `extractRs485Control` (28→<15) menjadi `findDePins`, `findDeWrites`, `describeDeWindow`, `findBypassWrites`; `busTimingMessages` (26→<15) menjadi `missingFlushMessage`, `bypassMessage`, `baudMismatchMessage`. Identik di 162 kasus (.ino contoh + sintetis).
* Sisa: ±420 fungsi di atas batas kompleksitas tercatat di baseline; dirapikan bertahap per konsep saat file disentuh (CLEAN-6b).

### Pembaruan 5 Desember 2026 (Permintaan 153 — antrean unggah skill claude.ai)

* `tools/build_skills_bundle.py`: `upload_dir()` (data aplikasi SimIDE / `$SIMIDE_SKILL_UPLOAD_DIR`), `skill_digest`, `pending_uploads`, `skill_zip_bytes` (zip deterministik `<nama>/SKILL.md`), `refresh_upload_queue`, `mark_uploaded`, `queue_note`; perintah `--upload-status` dan `--mark-uploaded`. Build dan `--check` memperbarui antrean. Uji di `tests/test_skills_bundle.py`.

### Pembaruan 5 Desember 2026 (Permintaan 151 — CLEAN-6b tahap 2 + sinkron skill pribadi otomatis)

* `firmware_pin_usage.mjs`: `doExtract` (±680 baris) menjadi pass bernama — `preprocess` (`createPpEvaluator`, `createCondStack`, `readDirective`, `applyDirective`), `scanStructure`, `buildSymbols`, `parseStructs` — yang membangun satu MODEL `m`; resolusi pin `resolvePinExpr(m, …)` = daftar resolver berurutan (`PIN_RESOLVERS`); pencatatan lewat `createUsageTracker` (`addUse`/`use`/`defer`); panggilan lewat tabel `PIN_FUNCTIONS` (Map) dan `recordMethodCall`; lalu `recordConstructors`, `recordImplicitBuses`, `propagateParameters`, `validatePins`, `publicDefines`/`numericSymbols`. Juga `resolveBoardPinSpec`, `mapPinNameToGpio`, `stripCommentsAndStrings`, `evalExpr`, `resolvePartFirmware`, `buildFirmwarePinErcMessages` dipecah per konsep.
* `trace_bus.mjs` (`record`, VCD), `design_export.mjs` (netlist, SPICE, ERC `createConnectivity`, renumber), `schematic_pages.mjs` (bingkai, title block, salin halaman, outline), `scenario_runner.mjs` (state machine, evaluator per jenis `GENERIC_EVALUATORS`, golden trace).
* Bukti: uji unit semua modul + pembanding lama-vs-baru: firmware 66.000+ kasus (39 file firmware nyata × 15 board + mutasi acak + ERC/resolusi firmware sintetis), modul lain ±82.000 kasus; 0 berbeda. Seluruh `src/modules/*.mjs` kini bebas temuan kompleksitas; baseline lint 1279 → 1249.
* `tools/build_skills_bundle.py`: build dan `--check` (QA S5.14) otomatis menyalin skill bersama yang baru/berubah ke `~/.claude/skills` (`--no-install` / `SIMIDE_NO_PERSONAL_SKILLS=1` untuk melewati).

### Pembaruan 5 Desember 2026 (Permintaan 150 — CLEAN-6b tahap 1)

* `sheets_viewports.mjs`: `normalizeSourceRef` (dipakai bersama viewport + named view), `normalizeViewportContent`, `partsContent`/`paddedBounds`, konversi layout lama `uniquePageId`/`legacySheet`/`legacyPxPerMm`/`legacyViewport`, `convertLegacyLayouts`.
* `title_block_template.mjs`: `normalizeAttributes`, `claimItemId`, `itemBox`, `applyTextStyle`, `normalizeItem`; render `plotPalette`, `itemText`, `renderItem`.
* `schematic_tree.mjs`: penomor halaman `createPageNumberer` (state penghitung jadi satu objek bernama, bukan variabel bersama di closure), `projectDocPages`, `buildNodeEntry`, `groupCounts`; penempatan `createPlacement`/`normalizeGroups`/`orderRoot`; pencarian `createMatcher`/`filterNode`/`filterGroup`/`filterRoot`; `indexNode` dengan `subSchematicOf`/`subEntry`/`pageEntry`.
* Bukti: uji unit modul (30/30) + pembanding lama-vs-baru acak terarah (`tools/refactor/fuzz_equiv.mjs` dan generator khusus pohon proyek): 240.000 kasus, 0 berbeda. Baseline lint 1289 → 1279.
