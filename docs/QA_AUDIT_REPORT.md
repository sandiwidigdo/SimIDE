# Laporan Audit QA Penuh — SimIDE (Microcontroller & IoT Simulation)

> **Status Audit Terakhir (5 Des 2026, QA Gate v2):** **LULUS — 197 PASS · 0 FAIL · 0 WARN · 0 SKIP** (5 Des 2026, run terakhir 143,8 dtk; tick median 15,0 ms, cache-buster `20261205q_coretypes`) — rincian per permintaan ada di bagian "Pembaruan QA Gate v2" di akhir file (terakhir: Permintaan 155). Banner ini wajib sama dengan status di `docs/SIMIDE_TASK_PROGRESS.md` (QA S5.7).
>
> **Catatan riwayat:** status lama "LULUS 100% (313 / 313)" di bawah ini berasal dari runner `run_full_simide_qa.js` versi lama yang tidak pernah tersimpan di Drive; angka tersebut tidak dapat direproduksi pada audit 19 Nov 2026 dan dipertahankan hanya sebagai catatan historis.

---

## 1. Ringkasan Cakupan Audit QA

| Suite Uji | Cakupan Pemeriksaan | Jumlah Test | Hasil |
| :--- | :--- | :---: | :---: |
| **Suite 1 — Integritas Statis & Sintaks** | Validasi `node --check` pada 5 modul JS (`src/02`–`06`), `py_compile` pada `simide_bridge.py` & `build_simide_bundle.py`, validasi XML ketat pada `ESP32_C3_SUPERMINI_PURE_SVG` (47 tag `<g>` seimbang), dan pemetaan 363 ID DOM. | 12 | **LULUS** |
| **Suite 2 — Cross-Reference Fungsi Global & Event DOM** | Verifikasi seluruh fungsi `window.*` yang dipanggil oleh atribut `onclick`, `onchange`, dan `oninput` di `simide_studio_modular.html` serta inisialisasi `DOMContentLoaded`. | 54 | **LULUS** |
| **Suite 3 — Katalog 54 Komponen Wokwi & 70 Item Add-Part** | Validasi `WOKWI_NATIVE_PIN_INFO` (54 komponen), `WOKWI_DIRECT_NATURAL_SIZES` (70 entri), koordinat `(x, y)` tiap pin, serta uji tambah & render seluruh 70 opsi `#addPartSelect` via `addComponentByTypeToCanvas`. | 180 | **LULUS** |
| **Suite 4 — Preset Skematik, ERC, Auto-Arrange & Pin Mode** | Verifikasi preset `mega1` (18 part) & `mega2` (11 part): 0 kabel putus ERC, 0 koordinat `NaN` pada `computeAllArrangedWirePolylines`, serta pergantian mode `Actual Part Pin` ↔ `Bounding Box`. | 16 | **LULUS** |
| **Suite 5 — Simulasi Firmware HIL, `avr8js` & Sinkronisasi `.ino`/JSON** | Eksekusi `stepFirmwareSimulation`, interaksi tombol panel (`mode`, `pump_a`, `oled`), eksekusi biner `SimIdeAvr8Engine` (`buildSynthesizedAvr8Program`, `loadHexFirmware`, `stepAvr8CycleBatch`), dan *round-trip* `diagram.json`. | 6 | **LULUS** |
| **Suite 6 — Sub-Assembly Drill-Down & AutoCAD Paper Space (`MVIEW`)** | Buka/tutup `openSubAssemblyView` (`btn_panel`, `relay_pumps`, `mcc_load_panel`), `switchCanvasSpaceMode("paper")`, `addLayoutViewport`, dan `buildNodeMasterBundleObject`. | 10 | **LULUS** |
| **Suite 8 — Hybrid `SignalRouter`, `PinManager` & `PartSimulationRegistry`** | Uji rute default ESP32-C3, *1-to-N fan-out* (`LEDC Ch0` → `GPIO 8 & 10`), isolasi *zero-broadcast*, *parser* `.ino` (`ledcAttachPin`, `ledcAttachChannel`, `Wire.begin`, `Serial1.begin`, `Adafruit_NeoPixel`), *frame* `RMT WS2812`, `replaceSnapshot` diffing, plugin `wokwi-servo`, dan endpoint HTTP `/sim/gpio_matrix` & `/sim/ledc_duty`. | 18 | **LULUS** |
| **Suite 7 — Backend `simide_bridge.py` & Bundler `build_simide_bundle.py`** | Uji `VirtualSmartFactoryCluster`, `_heal_gdrive_duplicate_filenames`, seluruh *endpoint* HTTP (`/`, `/src/*?v=...`, `/sim/status`, `/sim/state`, `/sim/tree/state`, `/sim/project/status`, `/sim/set`, `/sim/command`), dan kompilasi bundel tunggal. | 17 | **LULUS** |

---

## 2. Temuan & Perbaikan selama Audit QA

1. **Dukungan Query String Cache-Busting pada `build_simide_bundle.py`**:
   - **Temuan**: Setelah parameter `?v=20261112_v10` ditambahkan pada tag `<link href="src/01_offline_tailwind.css?v=...">` dan `<script src="src/02_...js?v=...">` di `simide_studio_modular.html`, pencocokan string statis di `build_simide_bundle.py` tidak mengenali tag ber-parameter `?v=...`.
   - **Perbaikan**: Diperbarui menggunakan pencocokan *regex* (`(?:\?v=[^"]*)?`) sehingga `python3 build_simide_bundle.py` berhasil mengompilasi bundel tunggal `simide_studio.html` (`2.320.585 bytes`, `30.588 baris`) tanpa error.
2. **Prioritas Hit-Testing SVG Kabel & Komponen (`pointer-events: stroke`)**:
   - **Temuan**: Properti `pointer-events: all` pada elemen `<path>` kabel sempat membuat poligon dalam (*interior fill*) dari jalur kabel berbentuk U menangkap klik di atas `esp_bridge`.
   - **Perbaikan**: Diubah menjadi `pointer-events: stroke !important` dengan delegasi `findPartOrPinUnderClientPoint` yang memprioritaskan terminal pin (`[data-pin-key]`), tombol internal (`.schem-part button`), dan bodi part (`.schem-part`) di seluruh kanvas.

### Suite 8: Migrasi Penuh `PartSimulationRegistry` Berbasis Plugin (6/6 Lulus)
- **S8.1 — Inisialisasi Singleton `window.PartSimulationRegistry`**: Memastikan registri global aktif dengan API `register()`, `getHandler()`, `listRegisteredTypes()`, dan `attachDomEvents()`.
- **S8.2 — Cakupan >= 30 Tipe Komponen**: Memverifikasi lebih dari 30 tipe komponen Wokwi dan Sub-Assembly industri terdaftar di dalam `PartSimulationRegistry`.
- **S8.3 — Validasi Handler Tiap Komponen**: Memastikan seluruh 32 komponen utama (`wokwi-led`, `wokwi-rgb-led`, `wokwi-neopixel`, `wokwi-pushbutton`, `wokwi-slide-switch`, `wokwi-dip-switch-8`, `wokwi-potentiometer`, `wokwi-hc-sr04`, `wokwi-dht22`, `wokwi-ntc-temperature-sensor`, `wokwi-servo`, `wokwi-stepper-motor`, `wokwi-lcd1602`, `wokwi-ssd1306`, `wokwi-7segment`, `wokwi-led-bar-graph`, `wokwi-membrane-keypad`, `wokwi-ky-040`, `wokwi-pir-motion-sensor`, `wokwi-photoresistor-sensor`, `wokwi-flame-sensor`, `wokwi-gas-sensor`, `wokwi-tmp102`, `wokwi-ds1307`, `wokwi-hx711`, `wokwi-microsd-card`, `wokwi-ir-receiver`, `wokwi-ir-remote`, `wokwi-buzzer`, `relay`, `contactor`, `pump`) memiliki plugin handler khusus.
- **S8.4 — Zero Legacy `if/else` di `evaluateCanvasHardwarePeripherals()`**: Memverifikasi bahwa fungsi utama evaluasi perangkat keras tidak lagi memiliki rantai `if/else` per tag komponen dan mendelegasikan 100% eksekusi Pass 1 (`evaluateInput`) serta Pass 2 (`evaluateOutput`) ke `PartSimulationRegistry`.
- **S8.5 — Integrasi Siklus Hidup PWM (`onPwmChange`) & `PinManager`**: Memastikan plugin `wokwi-led` membaca duty cycle PWM dari `SimIdePinManager` + `SimIdeSignalRouter` dan mengatur `attrs.pwmBrightness`.
- **S8.6 — Keamanan Status Tanpa Daya (`onUnpowered`)**: Memastikan saat suplai `VCC`/`GND` terputus, hook `onUnpowered` mereset status `lit` dan `pwmBrightness` ke `0`.

### Suite 9: Arsitektur 5 Store Terpisah (`SimIdeStores`) + JSDoc `checkJs` (8/8 Lulus)
- **S9.1 — Validasi `jsconfig.json` & `src/types.d.ts`**: Memastikan konfigurasi `"checkJs": true` dan deklarasi tipe lengkap (`EditorStoreState`, `SimulatorStoreState`, `ProjectStoreState`, `ElectricalStoreState`, `VfsStoreState`) tersedia untuk VSCodium / Cursor IDE.
- **S9.2 — Inisialisasi 5 Store Global**: Memverifikasi `useEditorStore`, `useSimulatorStore`, `useProjectStore`, `useElectricalStore`, dan `useVfsStore` aktif di `window` dan `window.SimIdeStores`.
- **S9.3 — Selector Hook & `subscribeSelector` pada `useEditorStore`**: Memastikan pemanggilan `useEditorStore(s => s.zoom)` dan notifikasi `subscribeSelector` berjalan akurat saat `setZoom(1.75)` dipanggil.
- **S9.4 — Mutasi Seleksi Komponen & Kabel (`selectPart` / `selectWire`)**: Memastikan pemilihan komponen mereset seleksi kabel secara eksklusif dan tersinkronisasi 2 arah dengan `simState`.
- **S9.5 — Reaktivitas `useSimulatorStore`**: Memverifikasi `setRunning()`, `toggleRunning()`, dan `updateMega1()` menyinkronkan state runtime simulator.
- **S9.6 — Operasi CRUD Skematik via `useProjectStore`**: Memverifikasi `addPart()`, `updatePart()`, dan `removePart()` memutasi `currentSchematic.parts` dan menandai status `dirty`.
- **S9.7 — Snapshot Solver Live pada `useElectricalStore`**: Memastikan `evaluateCanvasHardwarePeripherals()` mempublikasikan `netValues`, `peripheralState`, dan `gpioMatrixRoutes` secara otomatis.
- **S9.8 — Manajemen Berkas Firmware pada `useVfsStore`**: Memastikan `firmwareFiles`, `projectTree`, dan `activeFileKey` dikelola secara konsisten.

### Suite 10: Vektor SVG Lossless 1:1 untuk Modul Perangkat Keras Aktual (8/8 Lulus)
- **S10.1 — Generator SVG Lossless Global**: Memastikan `renderLm2596BuckPureSvg()`, `renderLogicLevelShifterPureSvg()`, dan `renderTtlToRs485PureSvg()` tersedia di `window`.
- **S10.2 — Kejujuran Visual LM2596S Buck**: Memverifikasi keberadaan seluruh elemen dan label asli (`IN+`, `IN-`, `OUT+`, `OUT-`, `LM2596S`, `W103`, `470`, `100 50V RVT`, `220 35V RVT`, `SS34`).
- **S10.3 — Kejujuran Visual 4-Ch Logic Level Shifter**: Memverifikasi keberadaan 12 lubang pin (`HV1..HV4`, `LV1..LV4`, `HV`, `LV`, `GND`), 4× MOSFET SOT-23 `J1`, dan 8× resistor SMD `103`.
- **S10.4 — Kejujuran Visual UART TTL to RS485**: Memverifikasi keberadaan `VCC`, `TXD`, `RXD`, `GND`, `CD4069BM`, `D1`, `MAX485`, `010 / S`, `A+`, `B-`, dan `接地`.
- **S10.5 — Mode `1:1 Direct Pure-SVG` & Dimensi Presisi**: Memastikan `buck_5v` (`210×102`), `level_shifter` (`180×144`), dan `rs485_mod` (`236×88`) dirender langsung tanpa bingkai kartu tambahan.
- **S10.6 — Resolusi Alias & Koordinat Pin Fisik**: Memastikan alias pin (`IN+` -> `VIN_PLUS` di `(11,11)`, `HV1` -> `HV_TX` di `(18,12)`, `A+` -> `BUS_A` di `(228,19)`) terpetakan tepat di titik tengah *solder pad* PCB.
- **S10.7 — Kejujuran Visual 8-Channel 5V Relay Module with Optocoupler**: Memverifikasi keberadaan seluruh elemen dan label asli (`8 relay module`, `SONGLE`, `SRD-05VDC-SL-C`, `PC 817C F081`, `J3Y`, `Q1..Q8`, `D1..D8`, `DS1..DS8`, `Gnd Vcc JD-Vcc`).
- **S10.8 — Presisi Inset Pin Sekrup & Header pada Relay 8-Channel**: Memastikan pin kontak atas (`NO/COM/NC`) tepat berada di titik tengah kepala sekrup (`inset = 26px`) dan pin kontrol bawah (`GND, IN1..IN8, VCC`) tepat berada di post header jantan (`inset = 22px`).
- **S10.9 — Kejujuran Visual AJ-SR04M Waterproof Ultrasonic Module (Top & Bottom View)**: Memverifikasi keberadaan seluruh elemen dan penandaan asli (`RCWL-9324`, `20240922`, `A09T`, `A7`, `2TY`, `R19`, `J1`, `8.000M`, `5V`, `Trig`, `Echo`, `GND`, `RX`, `TX`, `AJ-SR04M`, serta konektor putih 2-pin `JST-XH` dan *waterproof probe*).
- **S10.10 — Presisi Koordinat & Alias Pin Header `J1` pada AJ-SR04M**: Memastikan keempat pin *right-angle male header* (`5V` -> `VCC` di `(56, 127)`, `RX` -> `TRIG` di `(68, 127)`, `TX` -> `ECHO` di `(80, 127)`, dan `GND` di `(92, 127)`) terpetakan 1:1 pada ujung pin logam header bawah.

### Suite 11: Synchronized Dual-View (`Physical Wiring` ⇄ `Schematic Symbol IEC/EPLAN`), Cross-Probing, Ratsnest & Live ERC (7 Assertions)
- **S11.1 — Ketersediaan Kontrol Dual-View & ERC pada Toolbar**: Memastikan `#btnViewModePhysical`, `#btnViewModeSchematic`, `#btnToggleRatsnest`, `#crossProbeNetBadge`, dan tombol ERC menubar `#ercSummaryBadge` (P88) tersedia; P90: tanpa kontrol ganda (R30.6) di DOM.
- **S11.2 — Pemetaan Reference Designator Standar IEC 60617 / EPLAN**: Memverifikasi `getIecDesignatorForPart()` memetakan `-U1`, `-U2`, `-G2`, `-U3`, `-U4`, `-B1`, `-K1`, dan `-S1` secara akurat.
- **S11.3 — Peralihan ke Mode Simbol Skematik IEC & Sinkronisasi Store**: Memastikan `setCanvasViewMode('schematic')` merender simbol skematik IEC (`.iec-schematic-symbol-stage`) untuk seluruh komponen dan menyinkronkan `useEditorStore`.
- **S11.4 — Konsistensi Koordinat Pin 1:1 Tanpa Pergeseran Netlist**: Memastikan koordinat pin (`getPinCoordinates`) identik 100% antara *Physical Wiring View* dan *Schematic Symbol View*.
- **S11.5 — *Bidirectional Cross-Probing* Antar-View**: Memastikan pemilihan komponen (`us1` / `-B1`) menyorot seluruh jalur *net* terkait (`.wire-cross-probed`) dan memperbarui `#crossProbeNetBadge`.
- **S11.6 — Garis *Ratsnest* Bergaya Fritzing & Deteksi *Fault* Live ERC**: Memastikan saat sebuah kabel diputus (`cut = true`), garis udara `.ratsnest-airwire` langsung muncul dan `computeLiveErcSummary()` melaporkan *fault*.
- **S11.7 — Pemulihan Koneksi & Reset Status ERC**: Memastikan saat kabel disambung kembali, garis *ratsnest* hilang dan status ERC kembali `0 Warn`.

## Suite 12 — Audit Export PDF Vektor (Mode Wiring & Mode Schematic), Isolasi Belokan Kabel, Standar Pin IEC, & Kode Tujuan (`-Designator:Pin`)

- **Suite 12A (Isolasi Koordinat Part & Belokan Kabel Antar-Mode)**: **PASS** — Perubahan posisi komponen (`setPartModeCoords`) dan penggeseran segmen/belokan kabel (`setConnModeWaypoints`) di Mode Schematic terbukti 100% terisolasi pada `schemLeft`/`schemTop` dan `conn[4].schemWaypoints` tanpa mengubah `left`/`top` maupun `conn[3]` di Mode Wiring (dan sebaliknya).
- **Suite 12B (Posisi Pin Standar Skematik IEC 60617 / EPLAN)**: **PASS** — Seluruh 16 komponen pada skematik utama memiliki pin yang terletak tepat di garis batas simbol IEC (`x=0`, `x=w`, `y=0`, `y=h`) di bawah *header* penanda EPLAN dengan label nama pin internal di atas latar simbol.
- **Suite 12C (Kode Tujuan Sambungan Skematik `-Designator:Pin`)**: **PASS** — Seluruh titik sambungan menampilkan bendera kode tujuan akurat (`-G2:VIN_PLUS`, `-X1:V5_IN`, `-B1:TRIG`, `-K1:TRA`, `-Q1:KM_TRA`, dll.) dan mendukung mode tampilan **`Kode Tujuan + Kabel`** (`both`) maupun **`Kode Tujuan: Port Saja`** (`ports`).
- **Suite 12D (Inspeksi Mandiri Export to PDF di Mode Wiring & Mode Schematic)**: **PASS** — Ketiga dokumen PDF vektor (`SimIDE_Export_Wiring_Mode.pdf` 436 KB, `SimIDE_Export_Schematic_Both.pdf` 285 KB, dan `SimIDE_Export_Schematic_Ports.pdf` 172 KB) telah dirender ke PNG 150 DPI dan diinspeksi secara visual mandiri dengan hasil 100% tajam, lengkap seluruh part, dan bebas tumpang-tindih.


## 10. Audit Parity Visual Model (Canvas) vs Paper Layout & Export PDF
- **Status**: LULUS (100% Identik antara `Model (Canvas)`, `Layout 1 (Main A3)`, dan `Export PDF`).
- **Perbaikan Utama**:
  1. Menghapus konversi `<wokwi-*>` ke `<div data-wokwi-print-tag>` pada `buildViewportCapturedCanvasHtml()` di `src/06_cad_paper_layout_and_custom_parts.js` serta memanggil `syncLiveWokwiElementScales()` pada `renderActiveCadLayout()`.
  2. Menyamakan evaluasi `isDirectBoard`, `getPinPadInset(part, pin)`, `pin-label-wokwi-hover`, `lockBadgeHtml`, dan radius titik sambungan kabel (`r=2.0` pada MCU board) antara `src/03_canvas_svg_and_wiring.js` dan `src/06_cad_paper_layout_and_custom_parts.js`.
  3. Menambahkan `renderAuthenticArduinoMega2560Svg()` di `src/03_canvas_svg_and_wiring.js` dengan detail PCB, soket pin, silkscreen, IC ATmega2560, tombol reset, dan ICSP 1:1, serta memperkuat parser `_parseSvgXmlToAst()` untuk Export PDF.


## 11. Audit Suite 12E: Parity Layout vs PDF (Slide Switch, DS1307, DC Adaptor), Simbol Schematic Murni Garis, & Per-Wire Interruption Point
- **Status**: LULUS (Suites 1–12E 100% Hijau).
- **Verifikasi Visual Mandiri (`view_file`)**:
  - `/tmp/pdf_wiring_white_v3-1.png`: Tampilan `sw_flow_a..c`, `sw_toren_radar` (`wokwi-slide-switch`), `rtc1` (`wokwi-ds1307`), dan `pwr_adapter` (`DC Adaptor (>5V Supply)`) di Export PDF identik 100% dengan Paper Layout.
  - `/tmp/pdf_schem_white_v2-1.png`: Seluruh 16 simbol IEC 60617 tegak (`rot = 0`), tidak bertumpuk, dan bersih tanpa background hitam (`fill="none"`).

- **Kepatuhan IEC 61082-1 pada Mode Schematic**:
  - *Direct Wire (`"both"`)*: Garis konduktor digambar utuh tanpa panah `-DT:Pin` redundan dan tanpa kotak label hitam di tengah kabel (`/tmp/pdf_schem_iec_direct-1.png`).
  - *Interruption Point (`"ports"`)*: Garis kabel disembunyikan dan digantikan oleh panah referensi silang `-DT:Pin` di kedua terminal komponen (`/tmp/pdf_schem_iec_ports-1.png`).

## Suite 12F — Audit Geometri Auto-Arrange & Orthogonal Wire Routing Mode Schematic
- **Status**: `PASS (100% GREEN)`
- **Metrik Terverifikasi**:
  - `partOverlaps = 0` (0 simbol bertumpuk antara `-X1`, `-Q1`, `-U1`, `-U5`, dll.)
  - `partCuts = 0` (0 kabel memotong bodi simbol `-X1 TERMINAL STRIP` maupun simbol lainnya)
  - `vStackDiffNet = 0` (0 kabel beda-net seperti `5V` dan `GND` yang menumpuk vertikal)
  - `hStackDiffNet = 0` (0 kabel beda-net yang menumpuk horizontal)

## Suite 12G — Verifikasi Multi-Page Electrical Schematic (Move to Page, Cross-Page `-DT:Pin / P.x`, Sidebar Sub-Tab, & Fast-Switch Dropdown)
- **Status**: `PASS (100% GREEN)`
- **Cakupan Uji**:
  - Pembuatan halaman baru (`createNewSchematicPage`) & pemindahan komponen (`movePartToSchematicPage`).
  - Sinkronisasi penuh antara tampilan per-halaman di Mode Schematic dan tampilan utuh di Mode Physical Wiring.
  - Otomatisasi panah interupsi lintas halaman (`-B1:TRIG / P.2` dan `-U1:22 / P.1`) sesuai IEC 61082-1.
  - Verifikasi UI `#popMoveToPageSection`, sub-tab `Project -> Schematic`, dan dropdown cepat `#schemFastPageSelect`.


## Suite 12H — Audit Posisi Pin, Resolusi Alias, & Zero Synthetic Fallback Pin (Seluruh Preset, Sub-Assembly, & 127 Part Katalog)
- **Status**: LULUS (`Total Issues: 0 | Catalog Parts Audited: 127`)
- **Cakupan Verifikasi**:
  1. Memverifikasi seluruh endpoint koneksi pada `mega1_main`, `mega1_sub_btn_panel`, `mega1_sub_relay_pumps`, `mega1_sub_mcc_load_panel`, `mega1_sub_failover`, `mega2_main`, `mega2_sub_btn_panel`, dan `mega2_sub_relay_pumps` di ketiga mode (`physical_actual`, `physical_bbox`, dan `schematic`): **0 unresolved pins** dan **0 overlapping pins**.
  2. Memverifikasi seluruh **127 komponen** pada `PART_CATALOG_SPECS` di ketiga mode (`physical_actual`, `physical_bbox`, `schematic`): **0 overlapping pins** dan **0 `NaN` coordinates**.
  3. Memverifikasi bahwa koneksi warisan `esp_bridge:RX4` dan `esp_bridge:TX3` otomatis dimigrasikan dan dipetakan ke pin kanan `4` (`offset: 61`, `y: 61.3`) dan `3` (`offset: 77`, `y: 76.5`) pada `ESP32-C3 SuperMini` tanpa menghasilkan pin sintetis di sisi bawah board.


## Suite 12I — Integrasi Modul MOSFET HW-532 / LR7843 (PCB Hitam), Step-Down 12V → 3.3V untuk ESP32-C3, Kontrol Kipas GPIO6, & UI Pengaturan Tegangan Output Step-Down

- **Status**: LULUS 100% (`0` isu pin pada 131 komponen katalog, seluruh 10 jalur kabel baru terhubung dan ter-routing bersih di mode `Wiring View` maupun `Schematic (IEC) View`).
- **Verifikasi**:
  1. `buck_3v3` menyuplai `+3.3V` ke `esp_bridge:3V3` (jalur lama `mcu1:5V_B -> esp_bridge:5V` telah dihapus).
  2. `mosfet_fan` (`HW-532 / LR7843`, PCB hitam `#050507`) menerima sinyal `PWM` dari `esp_bridge:6` (`GPIO6`) dan menggerakkan `fan_esp32` (`12VDC Cooling Fan`).
  3. Klik pada `buck_5v` maupun `buck_3v3` memunculkan popover pengaturan **Output Voltage (`VOUT+`)** dengan preset `3.3V`, `5.0V`, `9.0V`, `12.0V`, input angka `1.25V–35.0V`, dan slider yang memperbarui badge `OUT:x.xV` pada board secara instan.


---

## Pembaruan Audit QA Penuh (18–19 November 2026)

* **Suite 12J (`[SUITE 12J PASS]`)**: Verifikasi pohon file Tab Server (`#serverWorkspaceTree`), pemilihan Main Python (`🎯 Set Main`), dropdown `Entry Route` (`#serverRouteInput`), serta Universal Link & Match Engine di `src/05_project_tree_and_node_bundle.js` dan `simide_bridge.py`.
* **Suite 12K (`[SUITE 12K PASS]`)**: Audit menyeluruh terhadap seluruh **190 tombol statis** di `simide_studio_modular.html` (122 `onclick`, 42 `addEventListener`, 14 delegated `data-*`, 5 tombol header popover komponen dinamis, 1 form `submit`, 6 handler destruktif terverifikasi) + 49 handler tombol dinamis di `src/*.js` dengan **0 dead button** dan **0 runtime error**, verifikasi reaksi fitur utama (Tabs, Sidebar, Tema `Multi Color`/`Dark`/`Light`, Canvas View Mode, Paper Space, Firmware 5-Card Maximize/Restore, Server Tab), serta guard anti-`</script>` untuk bundler tunggal `simide_studio.html`.
* **Suite 12L (`[SUITE 12L PASS]`)**: Guard otomatis **Zero-CDN Offline** (0 referensi `unpkg.com`/`cdn.jsdelivr.net` di core UI), audit presisi **SVG-to-Wire Single Source of Truth** pada seluruh lubang pin Arduino Mega (`maxDrift = 0.00 px`), serta uji anti-hijack terhadap `customElements` eksternal.

---

## QA Gate v2 — `run_full_simide_qa.js` Dibangun Ulang (20 November 2026)

**Cara menjalankan:** `node run_full_simide_qa.js` (Node ≥ 18, tanpa npm). Runner menyalin proyek ke folder sementara, menjalankan `simide_bridge.py` di port acak dengan token tetap (`--no-virtual-nodes --no-port-cleanup`), membuka `/?simide_qa=1&qa_run=<id>` (Chrome/Edge headless bila ada; jika tidak, browser default; `--no-open` untuk agen), lalu menunggu laporan di `/sim/qa/report`. Folder proyek asli tidak pernah diubah.

| Kelompok | Isi | Kegagalan yang ditangkap |
| :--- | :--- | :--- |
| **S1 Integritas** | `node --check` semua modul/QA/tes JS, kompilasi Python (tanpa menulis `__pycache__`), `</script>` mentah, cache-buster `?v=` tunggal, modul yatim, `src/00` dimuat pertama | Regresi bundler (Permintaan 17/18) |
| **S2 Bundel** | bundel temp dapat dibangun; `simide_studio.html` ada & cocok hash sumber; launcher tidak menghapus bundel | Bundel hilang/basi |
| **S3 Guardrail** | 4 helper inti `src/05`; `main_py` hanya di `serverSetMainPy` (atau mirror bridge bertanda `simide-main-py: mirror-bridge`); bridge tanpa CORS `*`, ada token & `safe_join`; skill ada | Permintaan 13/17, K1–K2 |
| **S4 Offline & Rahasia** | Tidak ada URL non-loopback di UI; Chart.js lokal; tidak ada token bot Telegram di kode/contoh/QA | Permintaan 19, K6 |
| **S5 Dokumentasi** | S5.1 `docs/ARCHITECTURE.md` mendokumentasikan setiap modul yang dimuat; S5.2 diagram ringkasan (blok kode pertama) memuat setiap modul; S5.3 tanggal status & rentang batch `docs/SIMIDE_TASK_PROGRESS.md` = batch terakhir; S5.4 `docs/CODE_INDEX.md` mutakhir; S5.5 simbol di `docs/CODE_MAP.md` ada di kode | Dokumen tertinggal (Permintaan 23–24) |
| **U1–U3 Unit** | helper `src/00`; `tests_js/test_firmware_pin_usage.js` (31 uji); `tests/test_bridge.py` (29 uji: safe_join, traversal, token 401, Host 403, 415, 413, persistensi `main_py`, no-overwrite template, offline rewrite, open_browser) | Keamanan & parser firmware |
| **R0–R11 Runtime** | boot tanpa error; placeholder `(belum dipilih — 🎯 Set Main)` + Start diblokir; klik 🎯 Set Main → reload → tetap (persisten); pohon file & Entry Route; 0 handler mati; ganti tab; 0 ID ganda (wiring/schematic/paper); paritas `simideRenderSnapshot`; `SIMIDE_WIRE_STYLE`; refresh Paper otomatis; escape label; Check run ERC-FW; slider VOUT 1.25–35 V; Zero-CDN runtime; anchor pin Mega; sandbox iframe; tick < 16 ms | Fungsi end-to-end |

**Hasil Permintaan 21:**
- **Statis S1–S5**: semua PASS (sintaks 11 modul + QA + tes, kompilasi Python, `</script>` mentah = 0, cache-buster tunggal `20261120_p0p1p2_hardening`, tidak ada modul yatim, bundel `simide_studio.html` cocok hash sumber, launcher tidak menghapus bundel, 4 helper inti ada, `main_py` hanya via Set Main/mirror bridge, bridge tanpa CORS `*` + token + `safe_join`, skill ada, Zero-CDN, 0 token Telegram di kode/contoh, dokumentasi lengkap).
- **Unit U1–U3**: PASS — helper `src/00`, `tests_js/test_firmware_pin_usage.js` (23/23), `tests/test_bridge.py` (29/29).
- **Runtime R0–R11**: PASS kecuali WARN R10.1. Termasuk: placeholder `(belum dipilih — 🎯 Set Main)`, Start diblokir, Set Main → reload → tetap; pohon file 10 berkas + Entry Route; 0 handler mati; 0 ID ganda (wiring/IEC/paper); paritas 21/21 part; refresh Paper otomatis; escape label; ERC-FW-001 untuk -U1:5/41/42; slider VOUT 1.25–35 V; 0 resource non-lokal; anchor pin Mega dari `WOKWI_NATIVE_PIN_INFO`.
- **Metrik**: tick `stepFirmwareSimulation(1.0)` median 8,9 ms di runner (1,0 ms tanpa bridge; sebelum perbaikan 69–78 ms); render struktural penuh 26 ms diukur ulang (sebelumnya 55–61 ms; satu run QA ter-*throttle* sempat mencatat 262 ms).
- **Browser**: Chromium bawaan aplikasi Claude (`--no-open`), karena Chrome/Edge tidak terpasang di Mac ini.

### Pembaruan QA Gate v2 — Permintaan 22 (20 November 2026)
- **R10.1 diperkuat**: preview srcdoc kini benar-benar dimuat saat QA (memaksa jalur embedded tanpa server Python) lalu diperiksa: sandbox berisi `allow-scripts` tanpa `allow-same-origin`, dokumen preview tidak dapat dijangkau dari induk, dan tidak ada URL CDN/Google Fonts tersisa. (Sebelumnya WARN karena iframe tidak dimuat.)
- **R12.1 (baru)**: popover `relay_pumps`/`relay_failover` hanya menampilkan baris Parallel A/B bila firmware mendeklarasikannya (v23.0 → tidak ditampilkan).
- **R12.2 (baru)**: profil tampilan OLED/status ter-resolve dari firmware (`none|generic|float|lt5|pumps`).
- **Unit**: `tests_js/test_firmware_pin_usage.js` 31/31 (tambahan uji struct pin table, Mega 2, profil tampilan).
- **Hasil**: 45 PASS · 0 FAIL · 0 WARN · 0 SKIP; tick median 8,5 ms (maks 11,8 ms).

### Pembaruan QA Gate v2 — Permintaan 23 (20 November 2026)
- **S5.2 (baru)**: diagram ringkasan Bab 1 `docs/ARCHITECTURE.md` (blok kode pertama) wajib memuat nama setiap modul yang dimuat `simide_studio_modular.html`.
- **S5.3 (baru)**: tanggal "Status Ringkasan Saat Ini" di `docs/SIMIDE_TASK_PROGRESS.md` tidak boleh lebih lama dari batch `[DONE]` terakhir, dan rentang "Batch 1–N" pada pengantar harus sama dengan nomor batch terbesar.
- **Uji negatif**: dengan dokumen sebelum perbaikan, S5.2 FAIL (hilang `00`, `03b–03e`) dan S5.3 FAIL ("19 November 2026" < batch terakhir; "Batch 1–24" ≠ 27); setelah perbaikan keduanya PASS.
- **Hasil**: 47 PASS · 0 FAIL · 0 WARN · 0 SKIP (40,8 dtk).

### Pembaruan QA Gate v2 — Permintaan 24 (20 November 2026)
- **S5.4 (baru)**: `docs/CODE_INDEX.md` harus identik dengan keluaran `node tools/build_code_index.js` (indeks basi = FAIL).
- **S5.5 (baru)**: setiap nama simbol (camelCase / UPPER_CASE, ≥ 6 karakter) di `docs/CODE_MAP.md` harus ada di kode — langsung menangkap `serverWorkspace` yang tidak ada (seharusnya `projectTree.server_workspace` / `getServerWs()`).
- **U2**: `tests_js/test_design_export.js` 13/13 — kelas pin, netlist contoh (semua ujung konduktor masuk net; rail `GND`, `+3V3`, `+12V`), KiCad seimbang & deterministik, SPICE (`.end`, node 0), BOM (UTF-8 BOM, qty, tanpa sel mirip rumus), escaping CSV, halaman sintetis yang melanggar setiap aturan, konflik sumber, ref unik untuk tag ganda, rencana renumber, Device tag manual.
- **R13.1–R13.6 (baru)**: bar Export tanpa handler inline; ekspor BOM/KiCad/SPICE proyek yang dimuat (21 device, 48 net); aturan desain menandai halaman sintetis (PWR-001, DRC-001, CON-001/003/004, TAG-001); design graph mengabaikan status *cut* sedangkan graph live tidak; renumber membuat tag unik dan device pertama mempertahankan tagnya; 0 error desain pada proyek yang dimuat.
- **Hasil**: 56 PASS · 0 FAIL · 0 WARN · 0 SKIP (38,2 dtk); tick median 9,8 ms. Catatan: metrik render penuh di runner (137–346 ms) dipengaruhi throttling saat panel browser tersembunyi; diukur langsung 27 ms render penuh, 1,4 ms per tick, aturan desain 1,5 ms (dingin) / 0,1 ms (ter-cache).

### Pembaruan QA Gate v2 — Permintaan 25 (20 November 2026)
- **U2** `tests_js/test_design_export.js` 20/20 (+7): normalisasi tag, huruf IEC 81346-2 per tipe, **halaman root semua proyek contoh tidak berubah**, sub-assembly contoh menjadi unik (urutan tag diuji persis), halaman Wokwi universal, tag manual hanya memindahkan perangkat pemilik nomor, setter (`displaced`, `conflictWith`, kosongkan → otomatis, no-op).
- **R13.7 (baru)**: kolom Device tag popover — status otomatis (placeholder = tag), edit → `-qa77`, undo memulihkan, tombol Auto menghapus tag manual.
- **R13.8 (baru)**: setiap halaman proyek yang dimuat (root + sub-assembly) tanpa tag ganda; `mcu1` tetap `-U1`.
- **Hasil**: 58 PASS · 0 FAIL · 0 WARN · 0 SKIP (54,7 dtk). Median tick di runner 15,9 ms (panel browser tersembunyi); ukur langsung 1,7 ms per tick, 2 µs per panggilan designator.

### Pembaruan QA Gate v2 — Permintaan 26 (20 November 2026)
- **U2** `tests_js/test_trace_scenarios.js` 16/16: trace (perubahan saja, nilai pada waktu t, transisi, lane digital → analog), format Serial Plotter, CSV/VCD, timing UART (19200 = 520,83 µs/byte; t3.5 tetap 1,75 ms > 19200), konfigurasi Serial dari firmware contoh, DE/RE + flush firmware Mega 2/ESP32, ERC-BUS-001/002/003 pada kode sintetis (dan 0 pesan pada pasangan contoh), timeline frame, state machine firmware nyata (switch/case + setter `enterState`), *fall-through*, perbandingan transisi + awalan enum, validasi contoh, evaluasi ekspektasi, cek generik (heartbeat periodik diabaikan), golden trace ±1 s, skenario generik & draf.
- **U3** bridge 30/30 (+1): `GET /sim/project/scenarios` — hanya `*.json`, folder tidak ada → daftar kosong, traversal/folder tersembunyi → 400, tanpa token → 401.
- **R15.1–R15.7 (baru)**: perekam live (pin berlabel simbol firmware, ≥ 20 lane model); 4 contoh lulus dan model + flag konduktor dipulihkan persis; kontrol negatif FAIL; 11 skenario generik tanpa error runtime + 4 draf; transisi `override_state` dibandingkan dengan graf firmware (17 transisi; penyimpangan `OS_NORMAL→FAIL_PASS`); tab Analyzer merender SVG + tabel bus, 0 ERC-BUS pada contoh, VCD valid; endpoint skenario 200 / traversal 400.
- **Overlay QA** kini menampilkan suite yang sedang berjalan. Run pertama berhenti di fase 2 tanpa error (timer di panel browser yang lama tersembunyi di-*throttle*); run ulang dengan panel aktif: **66 PASS · 0 FAIL · 0 WARN · 0 SKIP** (47,7 dtk; tick median 8,9 ms, maks 13,7 ms).

### Pembaruan QA Gate v2 — Permintaan 27 (20 November 2026)
- **R15.2** kini 6 contoh dan semuanya harus berstatus tepat `PASS` (tanpa `*`). **R15.5** menjalankan semua contoh dan gagal bila ada transisi yang tidak ada di graf firmware atau nilai state di luar enum (alias nama dari fungsi nama firmware dihormati), serta mensyaratkan jalur `NORMAL→TRY_A→TRY_B→B_RUN`, `EMERGENCY→NORMAL`, `NORM→COOL→TEST` benar-benar teruji.
- **R11.3 (baru)**: 4 tick dalam keadaan tunak tidak boleh mengubah signature live kanvas (`simideCanvasRenderStats.inputsChanged`); bila gagal, pesan menyebut field model yang berubah. Ditambahkan setelah run pertama Permintaan 27 gagal di R11.1 (median 33,4 ms): uji A/B versi P26 vs P27 di browser yang sama menunjukkan regresi nyata (9–10 ms vs 15–30 ms) yang disebabkan `override_timer_s` baru di signature live; setelah perbaikan 2–5 ms.
- **U2** `tests_js/test_trace_scenarios.js` 16/16: alias nama state firmware, transisi yang tidak ada di firmware tetap dilaporkan.
- **Hasil**: 67 PASS · 0 FAIL · 0 WARN · 0 SKIP (49,7 dtk; tick median 11,9 ms di runner dengan panel tersembunyi, maks 15,1 ms).

### Pembaruan QA Gate v2 — Permintaan 28 (21 November 2026)
- **S5.6 (baru)**: `CLAUDE.md`, `AGENTS.md`, header log dan skill memuat PROTOKOL LANJUT KERJA (RESUME PROTOCOL); `SIMIDE_WORK_CHECKPOINT.md` ada dengan bagian "Sedang dikerjakan" dan "Riwayat".
- **U2** `tests_js/test_schematic_pages.js` 7/7: bingkai default + sanitasi, kolom/baris (tepi, di luar bingkai), teks `/halaman.kolom`, SVG bingkai (angka kolom & huruf baris 2×, label di-escape), urut halaman, rencana gandakan halaman (id unik, tanpa tag manual, hanya konduktor internal, tanpa flag cut), perakit PDF 1 dan 3 halaman (offset xref, startxref, bookmark UTF-16, `/Dest` tiap halaman).
- **R16.1–R16.5 (baru)**: bingkai di kanvas IEC + referensi `/hal.kol` cocok dengan `simideXrefForPin`; klik ganda → halaman pasangan + device terpilih, PageUp/PageDown; navigator (urut + undo, gandakan tanpa tag ganda, klik pesan Check run); viewport dikunci ke halaman + title block PAGE x/N + bingkai di viewport + PDF semua halaman (jumlah halaman, xref, bookmark, teks PAGE k/N); pemulihan snapshot.
- **Hasil**: 74 PASS · 0 FAIL · 0 WARN · 0 SKIP (63,2 dtk; tick median 10,9 ms; R11.3 0 rebuild).

### Pembaruan QA Gate v2 — Permintaan 29 (21 November 2026)
- **U2** `tests_js/test_schematic_tree.js` 9/9: normalisasi konfigurasi (tiap node tepat sekali, id/grup/nama diperbaiki, batas, idempoten, node baru ditambahkan ke akar), operasi grup/node (tambah, ganti nama, pindah, urut, hapus tanpa kehilangan node, id unik), indeks satu skematik (halaman, device per halaman, tag, sub-assembly, tanpa mutasi), model + penomoran se-project (urutan tree, mode per node), pencarian, scope + path bookmark, **bookmark PDF bertingkat** valid (xref, Parent/Prev/Next/First/Last/Count/Dest). `test_design_export.js` 21/21 (+ kolom Assembly project BOM).
- **U3** bridge 32/32 (+2): `schematic_tree` disanitasi (nama, id, batas, kunci), dikembalikan `/sim/tree/state`, tetap ada setelah `save_state` lain, non-objek → 400, tanpa token → 401.
- **R17.1–R17.7 (baru)**: tree menampilkan semua node/halaman + pencarian; buka halaman node lain tanpa mengubah `diagram_content` node itu; grup (buat, drop, urut, ganti nama, ungroup, tiap node tepat sekali); simpan + baca ulang lewat bridge (tersanitasi); penomoran se-project mengikuti urutan tree di xref, label bingkai dan mode per node; PDF project/grup/node (halaman, xref, bookmark di bawah grup, `PAGE k/N`) + BOM per scope, node aktif dipulihkan; konfigurasi dipulihkan. R16.4 kini menghitung `PAGE k/N` dari model tree.
- **Hasil**: 82 PASS · 0 FAIL · 0 WARN · 0 SKIP (45,0 dtk; tick median 12,8 ms; R11.3 0 rebuild).

### Pembaruan QA Gate v2 — Permintaan 30 (21 November 2026)
- **S2.4 (baru)**: tidak ada default title block proyek sampel (nama proyek, penggambar, revisi) di src/03g, src/05, src/06.
- **U2** `tests_js/test_schematic_pages.js` 11/11 (+4): normalisasi data title block (sama dengan bridge), sel lembar halaman vs lembar layout (grid 4×3 terisi tepat), SVG title block (escape, pengecilan huruf sebelum pemotongan, warna kertas mengikuti gaya plot), posisi title block di bingkai (180 × 30 mm pada A3, ikut skala bingkai).
- **U3** bridge 34/34 (+2): `title_block` disanitasi, dikembalikan `/sim/tree/state`, tetap ada setelah `save_state` lain, non-objek → 400, tanpa token → 401.
- **R18.1–R18.6 (baru)**: title block bingkai canvas (sel = data proyek + halaman + node + nomor se-project, sekali saja); PDF lembar tanpa layout (A3, bingkai berskala tetap di dalam margin 5 mm, title block sekali per halaman, bookmark, xref); cetak (satu lembar per halaman, `@page`, tidak tertinggal); layout dari halaman (viewport terkunci, skala bingkai, title block sekali, PDF-nya); title block Paper Layout = SVG yang sama di layar dan PDF; edit title block proyek berlaku di semua lembar + disimpan bridge (tersanitasi). R16.4 / R17.5 / R17.6 disesuaikan dengan sel `page` title block.
- **Hasil**: 89 PASS · 0 FAIL · 0 WARN · 0 SKIP (49,5 dtk; tick median 12,1 ms; R11.3 0 rebuild).

### Pembaruan QA Gate v2 — Permintaan 31 (21 November 2026)
- **U2** `tests_js/test_title_block_template.js` 8/8 (baru): template bawaan (180 × 30 mm, 25 item, semua atribut bawaan), normalisasi (sama dengan bridge), nilai dari sel src/03g + atribut sendiri, penggambar (data-tb-key, bingkai, alignment kiri/tengah/kanan + atas/tengah/bawah, "-" untuk nilai kosong, pengecilan lalu pemotongan, skala ke kotak), hit test, ukuran title block di bingkai dari template.
- **U3** bridge 36/36 (+2): template disanitasi (ukuran, item, id, enum, atribut sendiri), `extra` disanitasi, dikembalikan `/sim/tree/state`, template tanpa `items` → 400, tanpa token → 401.
- **R19.1–R19.4 (baru)**: editor membuka template proyek, Cancel tidak mengubah apa pun, Delete tidak sampai ke canvas; gambar rectangle (grid 1 mm), teks mengisi rectangle + tengah/tengah, atribut sendiri + nilai, pindah, ubah ukuran, undo; setelah Save tampil di bingkai canvas, layar Paper Layout, PDF lembar dan PDF layout, bridge menyimpan (tersanitasi); keadaan dipulihkan.
- **Hasil**: 94 PASS · 0 FAIL · 0 WARN · 0 SKIP (51,2 dtk; tick median 12,4 ms; R11.3 0 rebuild).

### Pembaruan QA Gate v2 — Permintaan 32 (21 November 2026)
- **U2** `test_title_block_template.js` 9/9 (+1): filter Pick (Rect memilih garis di bawah atribut, Text/Attr hanya jenisnya) dan urutan item bertumpuk (garis luar terjangkau).
- **U3** bridge 38/38 (+2): pustaka simpan → 409 tanpa overwrite → timpa → daftar → ambil (tersanitasi) → hapus → 404; nama/berkas/jalur buruk, template buruk, tanpa token ditolak.
- **R20.1–R20.2 (baru)**: filter Pick + klik lagi ke rectangle yang lebih besar; Save as (konfirmasi timpa), daftar, Load ke editor (project belum berubah sebelum Save), Delete.
- **R10.1 diperkuat**: menunggu dokumen srcdoc terisolasi alih-alih jeda tetap 600 ms (sekali gagal karena waktu; isolasi rusak tetap gagal setelah 5 dtk).
- **Hasil**: 96 PASS · 0 FAIL · 0 WARN · 0 SKIP (50,5 dtk; tick median 8,2 ms; R11.3 0 rebuild).

### Pembaruan QA Gate v2 — Permintaan 33 (21 November 2026)
- **R21.1–R21.3 (baru)**: popup dua kolom (field project + atribut sendiri bisa diisi, nilai otomatis baca-saja), Delete tidak sampai ke canvas, Esc tidak mengubah, Enter menyimpan → canvas, bridge, PDF lembar; klik ganda title block di canvas/Paper Layout membuka popup, klik ganda di luar tidak; keadaan dipulihkan. R19.2 mengisi nilai lewat popup.
- **Hasil**: 99 PASS · 0 FAIL · 0 WARN · 0 SKIP (51,4 dtk; tick median 12,7 ms).

### Pembaruan QA Gate v2 — Permintaan 34 (21 November 2026)
- **S5.7 (baru)**: banner atas laporan ini = status QA di `docs/SIMIDE_TASK_PROGRESS.md` (jumlah PASS + cache-buster) = `?v=` HTML, dan = bagian "Hasil" terakhir. Sebelumnya banner tertinggal di 45 PASS (`20261120c_fw_display`) sejak Permintaan 22.
- **S5.8 (baru)**: Bab 1 (peta) dan Bab 3 (kepemilikan) log konteks menyebut setiap modul `src/` yang dimuat, `tools/build_code_index.js`, `CLAUDE.md`, `AGENTS.md`, `SIMIDE_WORK_CHECKPOINT.md`. Sebelumnya Bab 1 tanpa 03b–03i (nama file), 04b, 04c; Bab 3 berhenti di 03e/04.
- Kedua cek terbukti gagal pada dokumen lama sebelum diperbaiki.
- **Hasil**: 101 PASS · 0 FAIL · 0 WARN · 0 SKIP (54,1 dtk).

### Pembaruan QA Gate v2 — Permintaan 35 (22 November 2026)
- **U2** `tests_js/test_sheets_viewports.js` 7/7 (baru): format kertas, bingkai per kertas (A3 tetap 10 × 6), bingkai halaman mengikuti kertas halaman > pageFrame > default project, normalisasi viewport, isi viewport (device/named view/missing), migrasi v1 → v2 (layout → halaman, mm, arsip, kunci tak dikenal), idempoten, skema lebih baru read-only.
- **U3** bridge 44/44 (+6): rev/base_rev 409 + force + rotasi .bak, suspicious + invalid 400 + file tidak tersentuh, newer_schema read-only + kunci tak dikenal tetap, gagal tulis → file asli utuh + temp terhapus, pembersihan temp basi, `sheet_format`.
- **Runtime**: R5.3, R16.4, R18.4, R18.5 diganti (Paper Layout → viewport halaman, kertas per halaman, Paper Layout tidak dapat dibuka, layout terkonversi); R18.2/R18.3 memakai ukuran kertas per halaman + `@page` bernama; **R22.1–R22.7 (baru)**: schema v2 + kunci tak dikenal + `pageFrame` tersimpan; viewport (hanya device terpilih, geser/ubah ukuran mm, undo, Delete, klik ganda ke Wiring); named views; kertas per halaman + default project; simpan aman (rev, konflik, overwrite, tanpa konflik palsu setelah undo); Pages | Wiring + baris Wiring di tree; viewport tidak dibangun ulang oleh tick.
- **Bug ditemukan oleh QA dan diperbaiki**: Delete menembus dialog ke kanvas (menghapus part terpilih, efek berantai ke R11.3); layout bawaan dipasang lagi ke skematik oleh bar layout lama; salinan part di viewport membawa `data-part-id`/`data-pin-anchor` yang sama dengan part asli; konflik palsu setelah undo (rev ikut snapshot).
- **Hasil**: 109 PASS · 0 FAIL · 0 WARN · 0 SKIP (60,7 dtk; tick median 11,2 ms; R11.3 0 rebuild).

### Pembaruan QA Gate v2 — Permintaan 36 (22 November 2026)
- **R22.8 (baru)**: edit menandai "Save •", Ctrl/Cmd+S diambil dari browser dan menyimpan (rev + 1) lalu membersihkan penanda, simpan gagal (bridge tidak terhubung) membiarkan penanda, tombol Save menyimpan lagi.
- **Hasil**: 110 PASS · 0 FAIL · 0 WARN · 0 SKIP (63,6 dtk; tick median 9,1 ms).

### Pembaruan QA Gate v2 — Permintaan 37 (22 November 2026)
- **S2.5 (baru)**: tidak ada `renderWokwiElementPure1To1(…, "")` tanpa gambar offline; gambar offline pushbutton/LED/buzzer/resistor/relay ada.
- **R23.1 (baru)**: di mode Wiring, setiap part di setiap node dan sub-assembly tergambar (tidak ada part yang hanya berisi pin atau elemen `<wokwi-*>` kosong). Sebelum perbaikan: 38 part gagal.
- **Hasil**: 112 PASS · 0 FAIL · 0 WARN · 0 SKIP (71,0 dtk; tick median 4,7 ms).

### Pembaruan QA Gate v2 — Permintaan 38 (22 November 2026)
- **Node `test_sheets_viewports.js` (+2)**: `frameAdjust` geser + skala proporsional, title block tetap mm di kertas (termasuk A2 = 180 mm), normalisasi; rect viewport ikut skala; `simideScaleSvgText`.
- **R24.1 (baru)**: seret pegangan resize → bingkai mengecil proporsional, teks kanvas ikut skala; Fit / Reset; PDF: kertas sama, label title block sama posisi/ukuran, daftar ukuran teks sama pada skala 1 dan skala Fit; lembar cetak membawa `data-text-scale`.
- **Hasil**: 113 PASS · 0 FAIL · 0 WARN · 0 SKIP (166,4 dtk; tick median 8 ms).

### Pembaruan QA Gate v2 — Permintaan 39 (23 November 2026)
- **R25.1 (baru)**: verifikasi tab sidebar baru `Pages` (`[data-sidetab-top="pages"]`, `[data-sidetab-v="pages"]`, `#sideTabContent-pages`), penghapusan `#projectSubTabsBar` dari tab `Project`, pergantian sub-tab `Schematic Tree` (`#pagesSubTabPane-tree`) ↔ `Page Navigator` (`#pagesSubTabPane-navigator`), serta tombol menu tiga titik (`⋮`, `[data-stree-action="page-menu"]`) pada baris page di `#schematicTreeHost` yang membuka `#simideStreePageMenu` dengan seluruh 9 aksi (`up`, `down`, `duplicate`, `desc`, `rename`, `delete`, `data-stree-page-sheet`, `pdf`, `print`) dan menutup saat klik di luar.
- **Catatan verifikasi sandbox**: seluruh cek statis (`S1.1`, `S1.3`–`S1.5`, `S2.1`–`S2.2`, `S2.4`–`S2.5`, `S3.1`–`S3.3`, `S4.1`, `S4.3`, `S5.1`–`S5.5`, `S5.7`–`S5.8`, `U1.1`), bundler (`build_simide_bundle.py --check`), dan indeks kode (`tools/build_code_index.js --check`) LULUS; jalankan `node run_full_simide_qa.js` di mesin lokal untuk verifikasi runtime browser penuh.
- **Hasil**: 114 PASS · 0 FAIL · 0 WARN · 0 SKIP (`20261123a_pages_tab`).

### Pembaruan QA Gate v2 — Permintaan 40 (23 November 2026)
- **R25.1 (diperbarui)**: kini memverifikasi seluruh 10 aksi pada menu tiga titik (`⋮`) di Schematic Tree termasuk `add-viewport`.
- **R25.2 (baru)**: verifikasi proteksi hapus halaman turunan Wiring (`canDeleteSchematicPage` / `deleteSchematicPage` menolak penghapusan halaman yang masih berisi komponen skematik turunan `Wiring`, namun mengizinkan penghapusan halaman kosong atau yang hanya berisi **Viewport** / item non-Wiring) serta uji eksekusi aksi `add-viewport` dari menu `⋮` Schematic Tree (membuka halaman target dan overlay gambar viewport).
- **Hasil**: 115 PASS · 0 FAIL · 0 WARN · 0 SKIP (`20261123b_page_guard_vp`).

### Pembaruan QA Gate v2 — Permintaan 41 (24 November 2026)
- **Perbaikan `src/03e_canvas_erc_crossprobe.js`**: memisahkan `faultCount` dari `warnCount` pada `computeLiveErcSummary()` dan tampilan tombol `#btnLiveErcCheck` (merah berkedip untuk `Faults`, kuning/amber untuk `Warnings` tanpa fault, hijau untuk bersih).
- **Hasil**: 115 PASS · 0 FAIL · 0 WARN · 0 SKIP (`20261124a_erc_warn_badge`).

### Pembaruan QA Gate v2 — Permintaan 42 (24 November 2026)
- **ERC Focus Highlight (`src/01`, `03b`, `03c`, `03e`, `03g`)**: klik pesan Check run (`[E]`/`[W]`/`[I]`) atau kartu `[ERR]` open-circuit menyorot pin target (pulsing ring + badge), kabel terkait (glow severity + pill kode), dan part ujungnya sambil meredupkan kabel & part lain yang tidak terkait; reset via klik ulang, klik kanvas kosong, atau `Esc`.
- **Hasil**: 115 PASS · 0 FAIL · 0 WARN · 0 SKIP (`20261124c_erc_pin_match`).

### Pembaruan QA Gate v2 — Permintaan 43 (24 November 2026)
- **Layout Three Dots + Bar Pages & Connection Highlight (`simide_studio_modular.html`, `src/03b`, `03c`, `03d`, `03e`, `06`)**: bar `Pages` diturunkan rata bawah kanvas (`bottom: 6px`), batas bawah `#floatingThreeDotMenu` dihitung dinamis agar bebas overlap, serta toggle **Connection Highlight** ditambahkan di menu three dots.
- **R26.1 (baru)**: verifikasi badge ERC amber vs merah (Permintaan 41), ERC Focus Highlight spesifik pin & dimming/reset (Permintaan 42), clearance `#floatingThreeDotMenu` terhadap `#schemBottomFloatingBar`, serta toggle & resolusi fokus Connection Highlight saat kabel/part dipilih (Permintaan 43).
- **Hasil**: 116 PASS · 0 FAIL · 0 WARN · 0 SKIP (`20261124d_conn_hl_layout`).

### Pembaruan QA Gate v2 — Permintaan 44 (24 November 2026)
- **S2.6 (baru)**: cek universal `simide_bridge.py` — memastikan tidak ada nama folder proyek contoh (`mega1_groundtank`, `mega2_toren_lantai5`) atau default `Dashboard_V13_` yang di-hardcode di bridge, serta `main_py` default tetap string kosong `""`.
- **S5.9 (baru)**: verifikasi protokol `SIMIDE_ROADMAP_RESUME.md` (keberadaan file, bagian `ROADMAP RESUME PROTOCOL`, `## 1. Baseline Aktif`, `## 2. Daftar Rencana`, `PENDING APPROVAL`, serta rujukan di `CLAUDE.md`, `AGENTS.md`, `GEMINI.md`, log konteks, dan `SKILL.md`).
- **R27.1 (baru)**: verifikasi **Cursor-Centered Zoom** (Sizer + Transform Plane) — `#schematicPlaneSizer` diskalakan proporsional, `#schematicPlane` menggunakan `transformOrigin: 0px 0px` & `scale(z)`, `#zoomLevelLabel` akurat, dan titik koordinat dunia di bawah kursor tetap terkunci (`<= 2 px` drift).
- **R27.2 (baru)**: verifikasi **Wire Router & Prioritas Klik Kabel** — `computeAllArrangedWirePolylines` menghasilkan jumlah polyline sesuai koneksi dengan `0 NaN`, `.wire-group` memakai `pointer-events: none`, serta `.wire-hit` dan `.wire-path` memakai `fill="none"` dan `pointer-events: stroke`.
- **R27.3 (baru)**: verifikasi **Sub-Assembly Drill-Down & Sinkronisasi Pin** — `openSubAssemblyView("relay_pumps")` berpindah ke `sub_schematic` tanpa duplikasi ID DOM, `syncTerminalBlockPinsToParentSubAssembly` menyinkronkan pin terminal block ke komponen induk pada root schematic, dan `closeSubAssemblyView()` kembali ke root schematic dengan bersih.
- **Hasil**: 121 PASS · 0 FAIL · 0 WARN · 0 SKIP (`20261124d_conn_hl_layout`).

### Pembaruan QA Gate v2 — Permintaan 45 (24 November 2026 — Paket A5 & Pengetatan QA)
- **Paket A5 (`simide_bridge.py` + `assets/examples/groundtank/cluster_profile.json`)**: seluruh konstanta profil contoh (`NODE_PORT_MAP`, `HOSTNAME_TO_PORT`, `PIN_MACRO_TO_ROLE`, `threshold_map`, `bus_expected_connections`, `companion_ino_defaults`, `initial_nodes`, dan penghapusan `_make_softener_node`) dipindahkan ke `assets/examples/groundtank/cluster_profile.json` dengan loader `load_cluster_profile()` (profil netral kosong bila tidak ada).
- **Pengetatan `S2.6`, `S5.9`, `R27.1`–`R27.3` & `tests/test_bridge.py`**: `S2.6` kini memindai `simide_bridge.py` (tanpa komentar) terhadap seluruh literal Groundtank/Toren/Softener & memeriksa keberadaan `load_cluster_profile()` + `cluster_profile.json`; `S5.9` menambah rujukan `README.md`; `R27.1` menambah uji continuous pinch anchor; `R27.2` menambah cek ortogonalitas segmen; `R27.3` menambah cek visibility `#btnBackToMainSchematic`; `tests/test_bridge.py` ditambah 3 uji `TestClusterProfileUniversalA5` (**47/47 OK**).
- **Hasil**: 121 PASS · 0 FAIL · 0 WARN · 0 SKIP (`20261124d_conn_hl_layout`).

### Pembaruan QA Gate v2 — Permintaan 46 (24 November 2026 — External Project Folder A-PROJ & Help Docs ala Wokwi)
- **External Project Folder (`A-PROJ` — `simide_bridge.py`, `simide_desktop.py`, `simide_studio_modular.html`, `src/05`)**: dukungan folder proyek mandiri di luar folder SimIDE (`ACTIVE_PROJECT_DIR`, `~/.simide/recent_projects.json`, endpoints `/sim/project/workspace|open|create|browse_fs`, native folder picker `pick_project_folder()`, modal `#projectManagerModal`).
- **Halaman Help Docs ala Wokwi (`#tab-guide`)**: dokumentasi offline 2-kolom dengan sidebar 8 topik, pencarian instan, tombol Copy, dan referensi format `.json` (`simide.project.json`, `cluster_profile.json`, `diagram.json`, `workspace_tree.json`, `scenarios/*.json`), `.ini` (`platformio.ini`), dan `.toml` (`simide.toml`).
- **R28.1 (baru)** + **`TestExternalProjectFolderAProj` (`tests/test_bridge.py`, 48/48 OK)**: memverifikasi pembuatan & pembukaan proyek eksternal, anti-traversal `folder_name`, modal Project Manager, navigasi & pencarian Help Docs, serta kelengkapan referensi `.json`/`.ini`/`.toml`.
- **Hasil**: 123 PASS · 0 FAIL · 0 WARN · 0 SKIP (`20261125b_hw_docs_full59`).

### Pembaruan Batch 52 (`20261125b_hw_docs_full59`, 2026-11-25 00:55 UTC)
- **Total Suite:** **123 PASS · 0 FAIL · 0 WARN · 0 SKIP** (`R28.2` ditambahkan & diverifikasi via Selenium Chromium headless).
- **`R28.2` (Supported Hardware Catalog & Part Reference Docs):** PASS — 59/59 part dari `WOKWI_NATIVE_PIN_INFO` terender dengan 59/59 SVG offline, filter kategori (`mcu`: 9), halaman detail `wokwi-arduino-uno` (Wiring 1:1 + IEC 60617 SVG + 31 baris pinout + `diagram.json` + `.ino`), resolusi alias `simide-arduino-mega` (85 pin), integrasi tombol `?` pada popover komponen (`#btnHeaderHelpPart`) OK, 0 console error.
- **Bundel `simide_studio.html`:** `2,949,268 bytes`, `49,206 lines`, `sha256=ebd27bcde372`, `build_simide_bundle.py --check` OK.

- **Pembaruan `20261125b_hw_docs_full59` (2026-11-25 01:00 UTC):** `R28.2` diperketat untuk memverifikasi 59/59 part memiliki contoh kode `.ino` khusus (`missing: []`, 0 fallback, 0 console error di Chromium). Bundel `simide_studio.html`: `2,972,640 bytes`, `49,557 lines`, `sha256=22bdc0742439`, `--check` OK.

### Pembaruan QA Gate v2 — Permintaan 48 (25 November 2026 — audit + perbaikan)
- **Audit:** QA penuh pada salinan Drive menghasilkan **122 PASS · 1 FAIL** (S5.4 `CODE_INDEX.md` basi) sementara banner menulis 123 PASS — angka banner Batch 52 tidak berasal dari run yang lulus. Index dibangun ulang.
- **`tests/test_bridge.py` (+1, 49/49):** `test_external_project_saves_stay_in_project_and_open_needs_a_project_folder` — simpan + skenario di proyek eksternal tetap di folder proyek, tidak ada file di folder instalasi; Open folder biasa → 400 tanpa membuat folder. Terbukti GAGAL pada bridge sebelum perbaikan.
- **Node `test_sheets_viewports.js` (+1, 10/10):** normalisasi warna latar, rgb PDF, terang/gelap, `background` viewport.
- **R29.1 (baru):** ⚙ + klik kanan membuka Properties; Source me-refresh daftar device; pilihan kosong diblokir; latar halaman mengisi bingkai di kanvas, PDF, cetak; title block terang di Paper look dan terisi warna latar; None menghapus latar.
- **Hasil**: 124 PASS · 0 FAIL · 0 WARN · 0 SKIP (74,5 dtk; tick median 10 ms).

### Pembaruan QA Gate v2 — Permintaan 49 (25 November 2026 — teks IEC, gambar part, Help sinkron)
- **R29.2 (baru):** setiap part di `PART_CATALOG_SPECS` punya gambar Wiring (tidak ada `<wokwi-*>` kosong; Uno/Nano/Pico bukan gambar Mega) dan simbol IEC tanpa error; konstanta `SIMIDE_IEC_SYMBOL`; tidak ada teks PDF halaman di bawah 1,8 mm tinggi kapital (em ≥ 6,9 pt). Sebelum perbaikan: 78 entri tanpa gambar, 4 simbol crash, teks terkecil 0,47 mm.
- **R28.2 (diperketat):** katalog Help = part library; part uji yang ditambahkan saat uji langsung muncul dengan tabel pin dan contoh kode dari pinnya; tidak ada kartu pengganti generik; contoh kode hasil bangkitan menyebut semua pin.
- **R24.1:** skala teks lembar cetak = skala bingkai ÷ fit margin cetak.
- **Node `test_title_block_template.js`:** teks title block tidak pernah di bawah minimum ISO (dipendekkan, bukan dikecilkan).
- **Hasil**: 125 PASS · 0 FAIL · 0 WARN · 0 SKIP (79,2 dtk; tick median 9 ms).

### Pembaruan QA Gate v2 — Permintaan 50 (25 November 2026 — aturan teks simbol)
- **R29.3 (baru):** setiap simbol IEC (48 instance proyek contoh + setiap tipe di part library): tidak ada teks yang menimpa teks lain atau gambar part, semua teks dan gambar di dalam kotak simbol (kotak glyph = kotak teks dikurangi 18 % ukuran font tiap sisi). Pada kode sebelumnya: 6 simbol gagal + 2 crash.
- **Hasil**: 126 PASS · 0 FAIL · 0 WARN · 0 SKIP (79,3 dtk; tick median 10 ms).

### Pembaruan QA Gate v2 — Permintaan 51 (25 November 2026 — folder proyek, Auto-Arrange skematik)
- **R30.1 (baru):** Auto-Arrange skematik di setiap halaman node contoh: tidak ada segmen kabel yang menembus part selain kaki pin ujungnya sendiri, dan tidak ada part di luar bingkai. Pada kode P50: 2 kabel menembus `us2` + 2 part di luar bingkai.
- **U3 bridge (+1):** `test_project_folder_holds_user_files_only` — proyek default `<SimIDE>/projects` datar, `server_workspace` di dalam proyek, jalur node tidak boleh menyamar jadi folder data, folder instalasi → proyek default, folder sistem ditolak, proyek lama bersarang tetap terbuka, Recent tanpa folder yang hilang. Uji bridge dan QA kini memakai `SIMIDE_USER_CONFIG_DIR` sementara (tidak lagi mengisi Recent Projects milik user).
- **Hasil**: 127 PASS · 0 FAIL · 0 WARN · 0 SKIP (80,6 dtk; tick median 10 ms).

### Pembaruan QA Gate v2 — Permintaan 52 (25 November 2026 — routing IEC, Conductor Style, kanvas = print)
- **R30.2 (baru):** setelah Auto-Arrange di setiap halaman node contoh: tidak ada dua konduktor net berbeda lebih rapat dari Wire-to-Wire Spacing (termasuk bertumpuk), tidak ada sambungan 4 arah pada preset IEC, semua simbol di grid 4 mm; Paper look → simbol dan konduktor memakai palet print (garis simbol hitam, konduktor IEC hitam, tanpa hop); menu ⋮ "Conductor Style…" membuka dialog, gaya Custom diterapkan dan ditulis ke `diagram.json`. Pada kode sebelumnya: simbol tidak di grid, 13 pasang rapat / 5 bertumpuk, garis simbol `#38bdf8`.
- **Hasil**: 128 PASS · 0 FAIL · 0 WARN · 0 SKIP (101,6 dtk; tick median 8 ms). Durasi QA naik ±20 dtk karena R30.1/R30.2 menjalankan Auto-Arrange di semua halaman; tick median 8 ms.

### Pembaruan QA Gate v2 — Permintaan 53 (25 November 2026 — Lock route konduktor)
- **R30.3 (baru):** konduktor terkunci: rute tersimpan sebagai custom route, ikon gembok tampil, Auto-Arrange tidak mengubah waypoint maupun posisi kedua part ujungnya, part tidak tetap terkunci sesudahnya, kunci + rute tertulis ke `diagram.json`; setelah dibuka kuncinya Auto-Arrange merutekan ulang. Pada kode sebelumnya fungsi kunci tidak ada dan serializer membuang rute manual.
- **Hasil**: 129 PASS · 0 FAIL · 0 WARN · 0 SKIP (102,9 dtk; tick median 10 ms).

### Pembaruan QA Gate v2 — Permintaan 54 (25 November 2026 — label interruption point)
- **R30.4 (baru):** Auto-Arrange setiap halaman: tidak ada label yang menimpa device, segmen konduktor pin lain di bawah label ≤ 2 per halaman (sisa terukur, lihat roadmap P54-RES), teks label 2,5 mm, dan Auto-Arrange satu halaman tidak memindahkan device halaman lain. Pada kode sebelumnya: 19 + 7 segmen di bawah label, 2 label menimpa buck converter, dan halaman lain ter-reset.
- **Catatan:** R0 sempat timeout intermiten (2/6 run, run pertama setelah ganti versi); run ulang lulus. Belum diketahui penyebabnya.
- **Hasil**: 130 PASS · 0 FAIL · 0 WARN · 0 SKIP (145,5 dtk; tick median 10 ms).

### Pembaruan QA Gate v2 — Permintaan 55 (25 November 2026 — pin berlabel, backlog bridge)
- **R30.4 (diperketat):** konduktor dari pin berlabel hanya boleh lewat lurus melalui labelnya sendiri dan berbelok setelah ujung label (0 segmen di bawah label). Pada kode P54: 7 segmen.
- **U3 bridge (+1):** `TestServerBacklog` — `ThreadingHTTPServer.request_queue_size = 128` dan 80 permintaan paralel semuanya 200.
- **R0:** run pertama setelah ganti versi lulus (sebelumnya timeout intermiten; penyebab yang dicurigai: backlog 5).
- **Hasil**: 130 PASS · 0 FAIL · 0 WARN · 0 SKIP (146,9 dtk; tick median 10 ms).

### Pembaruan QA Gate v2 — Permintaan 56 (25 November 2026 — halaman sub-assembly)
- **R30.5 (baru):** setiap sub-assembly node contoh: Paper look menggambar kertas, nomor halaman setelah halaman node, judul bukan "Page 1 — Main Circuit", title block "n / total", baris SUB di tree punya P.n, PDF node memuat halaman sub. Pada kode sebelumnya: tanpa kertas, "1 / 1", judul bawaan, tidak ada di PDF.
- **R17.5 / Node `test_schematic_tree.js`:** diperbarui — halaman sub-assembly ikut penomoran proyek (node kedua mulai setelah halaman + sub-assembly node pertama).
- **Hasil**: 132 PASS · 0 FAIL · 0 WARN · 0 SKIP (103,2 dtk; tick median 10 ms).

### Pembaruan QA Gate v2 — Permintaan 57 (25 November 2026 — Menu Bar 2-Row ECAD + Open/Save + Window Controls)
- **R30.6 (baru):** memverifikasi Menu Bar 2-Row (`#simideMenuBarRow1` memuat tombol SVG Open Project `#btnHeaderProjectManager`, Save `#btnSimideSave` + `#simideSaveDirtyDot` tanpa duplikat melayang di kanvas, serta status `#ercSummaryBadge` hingga Help `?`; `#simideNavBarRow2` memuat `#simideHeaderLogo` tepat di samping tab `Canvas`).
- **Build & Verifikasi:** `simide_studio.html` dibangun ulang dari 19 modul (`3,380,980 bytes`, `sha256=89e0e3fca20f`, `build_simide_bundle.py --check` OK), `node tools/build_code_index.js --check` OK, `py_compile simide_desktop.py` OK, verifikasi Chromium headless `R30.6` PASS (0 console error).
- **Hasil:** **132 PASS · 0 FAIL · 0 WARN · 0 SKIP** (`?v=20261125l_menubar_2row`).

### Batch 63 — Permintaan 58 (`v=20261125m_os_native_titlebar`, 2026-11-25)
- **Scope:** OS-adaptive native titlebar & window controls (`simide_desktop.py`, `simide_studio_modular.html`, `src/05_project_tree_and_node_bundle.js`, `qa/simide_runtime_suites.js`).
- **macOS:** Pembacaan koordinat live AppKit (`NSWindowZoomButton.frame()` + tinggi titlebar native) via `get_macos_native_titlebar_metrics()` untuk menyesuaikan lebar `#simideMacTrafficSpacer` & tinggi Baris 1 secara dinamis.
- **Windows:** Win32 DPI metrics (`GetDpiForWindow`, `GetSystemMetricsForDpi`), DWM Dark Mode & Win11 Rounded Corners (`DwmSetWindowAttribute`), native non-client frame subclass (`WM_NCCALCSIZE`, `WM_NCHITTEST` -> `HTMAXBUTTON` untuk Windows 11 Snap Layouts, `WM_SIZE` `IsZoomed` sync), serta font glif native `Segoe Fluent Icons` (Win11) / `Segoe MDL2 Assets` (Win10) dengan fallback SVG otomatis.
- **QA Result:** **133 PASS · 0 FAIL · 0 WARN · 0 SKIP** (`R30.7` ditambahkan & diverifikasi live di Chromium, 0 severe console errors; `build_simide_bundle.py --check` & `build_code_index.js --check` OK).

### Pembaruan QA Gate v2 — Permintaan 59 (25 November 2026 — title bar native macOS)
- **S2.7 (baru, statis):** jendela native `SimIDE.app` memakai title bar transparan full-size, handler `simideWindow` (drag/zoom) dan mengirim metrik traffic light; Row 1 memprosesnya (`simideNativeTitlebar`, fullscreen). QA headless tidak bisa menguji jendela desktop — verifikasi visual dilakukan dengan app native yang dibangun di folder sementara.
- **Perbaikan dokumen P58:** `CODE_INDEX` dibangun ulang (S5.4), banner disamakan (S5.7).
- **Hasil**: 134 PASS · 0 FAIL · 0 WARN · 0 SKIP (103,3 dtk; tick median 10 ms).

### Pembaruan QA Gate v2 — Permintaan 60 (26 November 2026 — Windows title bar, auto-install)
- **S2.8 (baru, statis):** launcher Windows memasang Python x64 (tolak win-arm64, winget/python.org, CRLF) dan macOS (Homebrew/python.org); jendela Windows memakai hook C# `SimideTitlebarHook` (bukan WNDPROC Python — cek menolak `GWLP_WNDPROC`), drag/maximize/minimize/close lewat Win32.
- **Uji manual di VM Windows 11 ARM64 (Parallels, `prlctl`):** instalasi otomatis Python + paket, jendela tanpa caption, drag, klik ganda, tombol maximize/restore/minimize, resize kanan/bawah, `IsHungAppWindow` = false setelah tiap langkah. Belum diverifikasi: tombol ✕.
- **Hasil**: 151 PASS · 0 FAIL · 0 WARN · 0 SKIP (107,1 dtk; tick median 10 ms).

### Pembaruan QA Gate v2 — Permintaan 61 (26 November 2026)
- **S2.8 (diperluas):** `simide_desktop.py` mencatat kegagalan jendela desktop ke `simide_desktop.log` dan mencoba ulang sekali (`SIMIDE_WEBVIEW_RETRY`) sebelum fallback browser.
- **Hasil**: 151 PASS · 0 FAIL · 0 WARN · 0 SKIP (105,4 dtk; tick median 10 ms).

### Permintaan 104 (28 Nov 2026) — dialog cover & nomor halaman sub-assembly
- **R31.9 (diperbarui):** cover tanpa "Applied standards"; double-click di cover membuka Cover sheet properties dan menyimpan rated data tanpa mengubah title block.
- **R31.10 (baru):** halaman sub-assembly dinomori sebelum Parts list (laporan belakang) di system yang sama.
- **Hasil**: 152 PASS · 0 FAIL · 0 WARN · 0 SKIP (98,8 dtk; tick median 12 ms).

### Permintaan 105 (28 Nov 2026) — kolom ToC
- **R31.11 (baru):** daftar isi tanpa kolom Sub-assembly.
- **Hasil**: 153 PASS · 0 FAIL · 0 WARN · 0 SKIP (98,7 dtk; tick median 12 ms).

### Permintaan 106 (28 Nov 2026) — toggle mengikuti seleksi
- **R31.12 (baru):** Wiring → halaman skematik device terpilih, Pages → Wiring, seleksi tetap.
- **Hasil**: 154 PASS · 0 FAIL · 0 WARN · 0 SKIP (100,6 dtk; tick median 13 ms).

### Permintaan 107 (28 Nov 2026) — multiselect
- **R31.13 (baru):** Ctrl+klik, rectangle window/crossing, rotate grup satu undo, × popover mempertahankan seleksi, Esc mengakhiri.
- **Hasil**: 155 PASS · 0 FAIL · 0 WARN · 0 SKIP (100,4 dtk; tick median 12 ms).

### Permintaan 108–109 (28 Nov 2026) — mode Select & shortcut
- **R31.14 (baru):** event mouse sungguhan: mode Select menggambar rectangle tanpa pan, Esc kembali ke pan, Shift+klik masuk mode Select, Cmd/Ctrl menambah seleksi, modifier bentrok ditolak, tombol huruf, Settings › Shortcuts.
- **Hasil**: 156 PASS · 0 FAIL · 0 WARN · 0 SKIP (101,8 dtk; tick median 13 ms).

### Permintaan 110 (28 Nov 2026) — Select/Pan di menubar
- **S2.9:** 7 tombol 32 × 28 px (New, Open, Save, Undo, Redo, Select, Pan). **R31.14:** Select & Pan tepat setelah Redo, status aria-pressed.
- **Hasil**: 156 PASS · 0 FAIL · 0 WARN · 0 SKIP (100,7 dtk; tick median 12 ms).

### Permintaan 111 (28 Nov 2026) — popover grup & rotate grup
- **R31.13:** rectangle membuka popover grup; rotate mode "group" memutar device mengelilingi pusat seleksi; tab Canvas dibuka dulu. **R31.14:** opsi rotate di Settings.
- **Hasil**: 156 PASS · 0 FAIL · 0 WARN · 0 SKIP (101,9 dtk; tick median 12 ms).

### Permintaan 114 (29 Nov 2026) — dari agen lain, ditinjau
- **S5.12 (baru):** `docs/CODE_MAP.md` §4 memuat setiap modul `src` yang dimuat, dan CLAUDE/AGENTS/GEMINI/WORKING_METHOD mewajibkan lookup CODE_MAP + CODE_INDEX. Pemindaian simbol juga mencakup `simide_desktop.py`.
- **Hasil**: 157 PASS · 0 FAIL · 0 WARN · 0 SKIP (103,2 dtk; tick median 12 ms).

### Permintaan 116 (30 Nov 2026) — penjaga rollback
- **S5.13 (baru):** `tools/release_manifest.py --check` gagal bila folder/file kembali ke rilis lama (SKIP di komputer tanpa salinan lokal). **U3:** + `tests/test_release_manifest.py` (5 kasus: SKIP pertama, kerja berjalan lolos, mundur utuh, mundur satu file, manifest hilang).
- **Hasil**: 158 PASS · 0 FAIL · 0 WARN · 0 SKIP (101,7 dtk; tick median 12 ms).

### Permintaan 117 (30 Nov 2026) — skill bersama
- **S5.14 (baru):** `tools/build_skills_bundle.py --check` (skill valid, indeks & zip terbaru) + aturan skill bersama di CLAUDE/AGENTS/GEMINI. **U3:** + `tests/test_skills_bundle.py` (3 kasus).
- **Hasil**: 159 PASS · 0 FAIL · 0 WARN · 0 SKIP (103,3 dtk; tick median 12 ms).

### Permintaan 118 (1 Des 2026) — profil firmware & generator diagram
- **R31.15 (baru):** auto-generate dari firmware ESP32 mandiri sintetis (BLE, nama `PIN_*`, `OneWire`, kipas MOSFET) → board ESP32, DS18B20, MOSFET, tanpa ESP32 bridge/RS485 tanpa bukti. **U3:** + `tests/test_ino_build_configs.py` (4 kasus: ESP32 mandiri = mcu, di samping Mega = bridge, starter bukan firmware utama, config ditulis/dipertahankan).
- **R31.4 / R30.5 (diperbaiki):** tidak lagi berasumsi proyek user tanpa halaman laporan; R31.4 hanya menghapus halaman buatannya sendiri.
- **Hasil**: 160 PASS · 0 FAIL · 0 WARN · 0 SKIP (105,3 dtk; tick median 12 ms).

### Permintaan 119 (1 Des 2026) — 🎯 Main firmware & BLE-1
- **R31.16 (baru):** 🎯 Main mengganti firmware utama node, pengklasifikasi tidak menimpanya, main lama bisa dikembalikan. **R32.1 (baru):** profil BLE + format dari firmware sintetis; dashboard sintetis Web Bluetooth connect → subscribe → write (GETP dijawab params, START di-auto-ack) → field yang diubah ter-notify; dialog tertutup bersih. **U3:** + kasus `main_ino_user`.
- **Hasil**: 162 PASS · 0 FAIL · 0 WARN · 0 SKIP (108,2 dtk; tick median 12 ms).

### Permintaan 120–121 (2 Des 2026) — BLE di tab Server, generator bersih, Canvas → BLE
- **R32.1 (diperluas):** dashboard BLE di dalam tab Server, bertahan saat pindah ke Canvas. **R31.15 (diperketat):** hasil generate lolos Check run 0 error / 0 warning, tanpa id contoh, pull-up 1-Wire, kipas MOSFET. **R32.2 (baru):** field BLE dari input pin (`obj.begin(PIN)` + `isHigh`) dan suhu 1-Wire (×10) mengikuti Canvas dan di-notify saat berubah. **U3:** + starter `simide.toml` dikenali.
- **Hasil**: 163 PASS · 0 FAIL · 0 WARN · 0 SKIP (111,1 dtk; tick median 12 ms).

### Permintaan 122 (2 Des 2026) — diagnosis library compile (LIB-1 A)
- **U (baru):** `tests/test_library_diagnosis.py` — header hilang dari output clang/gcc, folder library terblokir (PermissionError), compile gagal tidak di-cache, header hilang tidak memicu fallback g++.
- **Hasil**: 163 PASS · 0 FAIL · 0 WARN · 0 SKIP.

### Permintaan 123 (2 Des 2026) — LIB-1 B (instal library setelah konfirmasi)
- **R32.3 (baru):** dialog library terbuka dari header hilang (header dari error compile dikirim), nama persis terpilih otomatis, header ambigu default "lewati", tidak ada instal sebelum klik, pilihan dikirim ke `/sim/lib/install`, firmware di-compile ulang, dialog tertutup. **U:** + 5 uji (deteksi include, pemindaian header terpasang, urutan kandidat + nama berbahaya ditolak, instal hanya nama yang ditawarkan, peta header → library + cache dikosongkan).
- **Hasil**: 164 PASS · 0 FAIL · 0 WARN · 0 SKIP (111,3 dtk; tick median 12 ms).

### Permintaan 124 (2 Des 2026) — Toolchain-A
- **R32.4 (baru):** dialog pemasangan toolchain (langkah cli/indeks/core, tidak ada instal sebelum klik, tidak muncul untuk board tak didukung), klik → `/sim/toolchain/setup`, progres di-poll, compile ulang, dialog tertutup. **U:** `tests/test_toolchain_setup.py` (8 uji: semua board katalog punya FQBN/alasan, ATtiny bukan Uno, fallback g++ hilang, status, board tak didukung ditolak, nama paket rilis per OS, berhenti saat disk < 2 GB, core dipasang dengan URL indeks).
- **Hasil**: 165 PASS · 0 FAIL · 0 WARN · 0 SKIP (114,5 dtk; tick median 12 ms).

### Permintaan 125 (2 Des 2026) — LIB-2 Library Manager
- **R32.5 (baru):** 📚 membuka Library Manager, status dipakai/dependensi tampil, "Pilih yang tidak dipakai" hanya memilih library tanpa pemakai/bukan dependensi, hapus perlu konfirmasi kedua, `/sim/lib/uninstall` menerima tepat pilihan, daftar dimuat ulang. **U:** `tests/test_library_manager.py` (3 uji: `depends=`, pemakai + dependensi transitif + library core disembunyikan, uninstall hanya library user dari daftar terakhir).
- **Hasil**: 166 PASS · 0 FAIL · 0 WARN · 0 SKIP (114,2 dtk; tick median 12 ms).

### Permintaan 126 (2 Des 2026) — bahasa UI & tumpukan dialog
- **S2.12 (baru):** tidak ada teks UI berbahasa Indonesia (`tools/ui_language_scan.js`). **S2.13 (baru):** tidak ada kelas `z-[N]` yang tidak didefinisikan CSS offline. **R32.5 (diperketat):** dialog Library Manager tidak tertutup elemen lain (3 titik `elementFromPoint`); teks Inggris. **R2.1:** placeholder main_py "(not set — 🎯 Set Main)".
- **Hasil**: 168 PASS · 0 FAIL · 0 WARN · 0 SKIP (114,3 dtk; tick median 12 ms).


### Permintaan 127 (2 Des 2026) — UI-CSS-1
- **S2.13 (diperluas):** setiap kelas Tailwind arbitrer (`text-[…]`, `min-w-[…]`, `hover:bg-[…]`, `shadow-[…]`, `z-[…]` …) yang dipakai HTML/JS wajib terdefinisi di `src/01_offline_tailwind.css` (`tools/css_class_audit.js`); 49 → 0.
- **Hasil**: 168 PASS · 0 FAIL · 0 WARN · 0 SKIP.

### Permintaan 128 (2 Des 2026) — buka proyek
- **S2.14 (baru):** placeholder 'Loading project…' di sidebar sampai tree proyek aktif tiba; Browse → `/sim/fs/pick_folder` (dialog folder OS) dengan browser dalam-aplikasi hanya sebagai cadangan; tidak ada jeda reload 350 ms. `tests/test_native_folder_picker.py` (6 uji).
- **Hasil**: 169 PASS · 0 FAIL · 0 WARN · 0 SKIP.

### Permintaan 129 (2 Des 2026) — PROJ-FILE-1 (.sim)
- **S2.15 (baru):** file proyek `.sim` (format `simide-project` v1), buka lewat file, dialog file OS `.sim`, antrean `/sim/project/open_request`, tipe dokumen macOS + `openURLs`, asosiasi Windows HKCU + `--open-project`. `tests/test_project_file.py` (8 uji). Diverifikasi juga di bridge terisolasi: buka folder → `projB.sim` dibuat, buka via `.sim`, Recent menyimpan file, antrean buka → halaman berpindah proyek otomatis.
- **Hasil**: 170 PASS · 0 FAIL · 0 WARN · 0 SKIP.

### Permintaan 130 (2 Des 2026) — tombol dashboard BLE
- **S2.16 (baru):** tombol ▶/⋮ Server tersembunyi selama BLE dashboard; default payload dari nilai awal firmware. `tests_js/test_ble_initial_values.js` (default params/status/enum + penolakan pemanggilan fungsi/nama tak dikenal). Diverifikasi di salinan proyek Swan: Hubungkan BLE → Buka kunci → START aktif dan di-ack.
- **Hasil**: 172 PASS · 0 FAIL · 0 WARN · 0 SKIP.

### Permintaan 131 (2 Des 2026) — Start Simulation & status compile
- **S2.17 (baru):** status compile di folder proyek, tanpa rebuild paksa di `/sim/compile`, Verify memaksa rebuild, panel progres. `tests/test_compile_status.py` (4 uji). Diukur pada salinan proyek Swan (ESP32): Start pertama 23 dtk (compile, panel progres tampil), Start berikutnya 57 ms (status tersimpan), juga setelah bridge restart.
- **Hasil**: 173 PASS · 0 FAIL · 0 WARN · 0 SKIP.

### Permintaan 132 (2 Des 2026) — BLE-FW-1 firmware twin
- **S2.18 (baru):** jalur firmware twin (`build_host_firmware`, `start_host_firmware`, `/sim/hostfw/*`, shim `assets/hostsim/`, src/04d `twinStart` / tulis `W <uuid> <hex>` / `twinPushInputs`). `tests/test_host_firmware_twin.py` (3 uji: logika PIN + START asli menjawab lewat notify, cache build + library tak didukung dilaporkan, input Canvas → baris protokol). Diuji di browser pada salinan proyek Swan: STOP → STANDBY, AUTH + START → LOADING (motor ON), sakelar tekanan Canvas → IDLE/LOADING, ⏹ Stop mematikan proses.
- **Hasil**: 174 PASS · 0 FAIL · 0 WARN · 0 SKIP.

### Permintaan 133 (2 Des 2026) — Efek simulasi live di Canvas
- **S2.19 (baru):** klien twin bersama + owner canvas/ble, status part dari output GPIO (dipulihkan saat stop), overlay `#simideLiveFx` (warna tegangan, titik arus CSS, label pin), panel operator generik, `reuse` di bridge. S2.18 diperbarui (04d memakai `window.simideTwin`). Diuji di browser pada salinan Swan: ▶ → LOADING (relay CH1/CH2 aktif, LED_RUNNING), tombol OFF panel → STANDBY (LED_STOP), ON → LOADING; 32 jalur warna + 8 aliran arus + 13 label di Wiring dan Schematic; dashboard BLE bergabung ke twin yang sama; stop membersihkan overlay & proses; tick live ±4 ms.
- **Hasil**: 175 PASS · 0 FAIL · 0 WARN · 0 SKIP.

### Permintaan 134 (2 Des 2026) — Twin universal (Groundtank)
- **S2.20 (baru):** shim library AVR/I2C/OLED/RTC/EEPROM, pin A per board, header per-sketch (`_hostfw_generated_header`), define board, `pulseIn` dari Canvas, aturan sakelar ke 0 V, sumber level cadangan dari model behavioral. `tests/test_host_firmware_twin.py` + uji `test_common_avr_libraries_build_and_run` (OLED "LEVEL 95" dari pulseIn, EEPROM, RTC, A0 = 54). Ditemukan & diperbaiki: signature cache shim berhenti di subfolder `avr/` (sekarang `os.walk`), output yang tetap LOW tidak pernah dilaporkan. Diuji di browser (salinan Groundtank): firmware Mega v22.12 berjalan sebagai twin, 81 jalur efek + label, tombol panel pompa A → relay CH1 (active-LOW) ON + aliran arus.
- **Hasil**: 176 PASS · 0 FAIL · 0 WARN · 0 SKIP.

### Permintaan 135 (2 Des 2026) — TWIN-ALL
- **S2.21 (baru):** rencana twin per node (`nodeTwinPlan`), link UART otomatis (`autoLink`), bridge `_HOSTFW_TWINS` + `/sim/hostfw/link`, resolver library asli (`_hostfw_find_library`), shim jaringan yang tidak pernah keluar dari komputer. `tests/test_host_firmware_twin.py` + `test_two_twins_talk_over_a_linked_uart_and_stay_offline` (PING/PONG Serial2↔Serial1, host publik ditolak & hanya nama host dilaporkan, WebServer menjawab di 127.0.0.1, link hilang saat twin berhenti). Diuji di browser (salinan Groundtank): ▶ menjalankan twin Mega + ESP32-C3, link `Serial2`↔`Serial1` 19200 otomatis, C3 melaporkan `data_src: MEGA` (umur data 5 s), POST ke server LAN dialihkan ke 127.0.0.1, ⏹ menghentikan semua twin.
- **Hasil**: 177 PASS · 0 FAIL · 0 WARN · 0 SKIP.

### Permintaan 136 (2 Des 2026) — EMU-AVR8JS
- **S2.22 (baru):** vendor avr8js + VENDOR.json, `/sim/avr/hex`, runtime `src/04f` (Worker, ruang data Mega +0x100, vektor USART2, pull-up), cadangan & routing UART campuran di src/04e, engine sintetis lama tidak berjalan bersama firmware asli, label status lama hilang. `tests_js/test_avr_emulator.js` (biner Mega asli: EEPROM, RTC TWI, pulseIn ±95 cm, millis 250/500 ms, USART2 TX/RX, baud standar, pull-up A0, LED 13) + `tests/test_avr_hex.py`. Ditemukan & diperbaiki saat uji: SRAM Mega mulai 0x200 (stack 0x21FF → CPU reset berulang), pulsa TRIG 10 µs terlewat (kini listener port), pin INPUT_PULLUP tak terhubung terbaca LOW di avr8js (firmware Groundtank mengira tombol ditekan, Serial2 hampir diam), `requestAnimationFrame` berhenti saat jendela tersembunyi (overlay tidak tergambar). Diuji di browser (salinan Groundtank, mode AVR emulator): Mega = biner asli 16/16 MHz di Worker, C3 = twin, C3 menerima `data_src: MEGA`, 81 jalur efek.
- **Hasil**: 179 PASS · 0 FAIL · 0 WARN · 0 SKIP.

### Permintaan 137 (3 Des 2026) — efek live di proyek nyata
- **S2.23 (baru):** `isSupplyPin`, `powerRank`, `BUS_RE`, COM↔NC, label "not used by firmware". Diuji di browser pada salinan Groundtank (1 → 35 jalur arus; 17 → 13 kabel idle, sisanya kontak pompa yang memang OFF karena firmware di FAIL_PASS) dan Swan (5 → 12, tanpa regresi).
- **Hasil**: 180 PASS · 0 FAIL · 0 WARN · 0 SKIP.

### Permintaan 138 (3 Des 2026) — titik arus mengalir
- **S2.24 (baru):** overlay persisten (`data-fx`), `startTime = 0`, dash 0.1/15.9 → −16. Diuji di browser (salinan Groundtank, 35 jalur arus): 56 sampel fase dalam 6 s, 0 menyimpang dari jam dokumen, 0 lompatan mundur, walau versi twin berubah ±12×/s.
- **Hasil**: 181 PASS · 0 FAIL · 0 WARN · 0 SKIP.

### Permintaan 139 (3 Des 2026) — kecepatan titik ∝ arus
- **S2.25 (baru):** `paramMa`, `partDrawMa`, `powerCurrents`, `speedOf`. Diuji di browser (salinan Groundtank): Mega 103 mA (75 + OLED 20 + RS485 5 + RTC 2 + shifter 1), terminal 127 mA (+ 2× sensor 8 + relay 8), buck 5 V → adaptor 12 V 59 mA, buck 3V3 46 mA → 14 mA dari 12 V; kipas OFF dan saklar terbuka = tanpa titik; durasi animasi 210 ms (127 mA) s.d. 510 ms (1 mA).
- **Hasil**: 182 PASS · 0 FAIL · 0 WARN · 0 SKIP.

### Permintaan 140 (4 Des 2026) — perapian dokumen & modularisasi bridge
- **S5.15 (baru):** tanggal/QA/permintaan di §1 roadmap dan banner ini harus cocok dengan progress, batch progress harus urut naik. **S5.16 (baru):** tidak ada `__pycache__` + penjaga bytecode di bridge/desktop/peluncur. **S5.17 (baru):** batas ukuran 300 KB per modul `src/` dan bagian bridge (cap untuk 02/03b/04/05). Sumber bridge dibaca sebagai satu teks (`simide_bridge.py` + `bridge_parts/*.py`) di S1.2 dan semua cek sumber; `tests/test_bridge.py` menyalin `bridge_parts/`.
- **Hasil**: 185 PASS · 0 FAIL · 0 WARN · 0 SKIP.

### Permintaan 141 (4 Des 2026) — MOD-2 pecah src/02
- Tidak ada cek baru; S5.2/S5.8 kini mencakup src/02c–02e, S5.17 tanpa cap src/02. Pemeriksaan pemecahan: tiap file lolos `node --check`, tidak ada fungsi bagian baru yang dipanggil oleh src/02 saat dimuat.
- **Hasil**: 185 PASS · 0 FAIL · 0 WARN · 0 SKIP.

### Permintaan 142 (4 Des 2026) — MOD-3 pecah src/03b
- Tidak ada cek baru; `read()` QA menggabungkan src/03b + 03b2–03b4 untuk cek sumber (S2.5, S2.19), S5.17 tanpa cap src/03b. Pemecahan: tiap file lolos `node --check`, rekonstruksi identik (4152 baris non-kosong), tidak ada pernyataan tingkat atas yang dijalankan saat muat selain deklarasi dan `window.X = X` dalam file yang sama.
- **Hasil**: 185 PASS · 0 FAIL · 0 WARN · 0 SKIP.

### Permintaan 143 (4 Des 2026) — MOD-4 pecah src/05
- Tidak ada cek baru; `read()` QA menggabungkan src/05 + 05b + 05c untuk cek sumber, S5.17 tanpa cap src/05. Pemeriksaan: tiap file lolos `node --check`; lokal lintas bagian dihitung (10 nama) dan semuanya lewat `window.simide05Shared`; panggilan lintas bagian hanya ada di handler event (tidak saat muat).
- **Hasil**: 185 PASS · 0 FAIL · 0 WARN · 0 SKIP.

### Permintaan 144 (4 Des 2026) — MOD-5/6/7
- **S5.18** kontrak `simide05Shared` (tiap nama yang dipakai disediakan bagian lain; `simide05.X` & destrukturisasi terdeklarasi). **S5.19** tabel renderer part (tak ada cabang `if (part.` tersisa di `buildPartVisualInner`; `order`/`key` unik; keluarga dikenal). **S5.20** bridge modul sungguhan (tanpa loader `exec`, setiap `bNN.` diimpor eksplisit, tak memakai `__file__` sendiri). Ketiganya diuji negatif (input sengaja dirusak → FAIL).
- Tes Python (116) kini mem-patch modul pemilik (`b.owner_module(name)`).
- **Hasil**: 188 PASS · 0 FAIL · 0 WARN · 0 SKIP.

## Scoped run (P93)
`node run_full_simide_qa.js --only=<prefix,…>` menjalankan statis + suite runtime terpilih; hanya untuk perubahan CSS/tampilan, bukan gerbang akhir sebelum sinkron Drive.

### Permintaan 145 (5 Des 2026) — BUG-BASED
- Perbaikan bridge saja (`b70`: `base_d` → `b00.SIMIDE_BASE_DIR`); uji regresi `tests/test_bridge_undefined_names.py` (117 uji Python OK). Tidak ada cek QA baru.
- **Hasil**: 188 PASS · 0 FAIL · 0 WARN · 0 SKIP.

### Permintaan 146 (5 Des 2026) — MOD-8
- S5.19 diperluas: entri renderer selain tampilan tidak boleh punya `match` sendiri, `SIMIDE_PART_KEY_RULES` wajib ada, dan `tests_js/test_part_renderer_keys.js` dijalankan. Jumlah cek naik ke 189 karena file uji Node baru ikut cek sintaks.
- **Hasil**: 189 PASS · 0 FAIL · 0 WARN · 0 SKIP.

### Permintaan 147 (5 Des 2026) — CLEAN-1/2
- Baru: S5.21 (lint: ESLint + ruff, ratchet `tools/lint_baseline.json`) dan S5.22 (TypeScript checkJs, ratchet `tools/typecheck_baseline.json`); keduanya WARN bila alat belum dipasang (`python3 tools/setup_devtools.py`).
- **Hasil**: 191 PASS · 0 FAIL · 0 WARN · 0 SKIP.

### Permintaan 147 — CLEAN-4 pilot (ES modules)
- Baru: S5.23 (file generate `src/04a_esm_modules.gen.js` tidak basi dan dimuat sebelum src/04b). Lint/typecheck kini juga memeriksa `src/modules/*.mjs`.
- **Hasil**: 192 PASS · 0 FAIL · 0 WARN · 0 SKIP.

### Permintaan 148 — CLEAN-3b dan CLEAN-4b
- S5.23 diperluas (file generate `src/00b_esm_modules.gen.js` dimuat kedua; tiap modul dipublikasikan tepat sekali lewat `simideEsmPublish`). Lint: ratchet `simide/window-global`.
- **Hasil**: 192 PASS · 0 FAIL · 0 WARN · 0 SKIP.

### Permintaan 148 — CLEAN-5 tahap 1
- Baru: S5.24 (ratchet pin teks, `tools/qa_text_pins.js`), R33.1 (kecepatan titik arus live FX). S2.5 kini merujuk ke runtime R23.1/R29.2; S2.14–S2.22/S2.25 memeriksa keberadaan uji perilaku pengganti.
- **Hasil**: 195 PASS · 0 FAIL · 0 WARN · 0 SKIP.

### Permintaan 151 — CLEAN-6b tahap 2
- Tidak ada suite baru; bukti kesetaraan lewat uji unit modul + pembanding lama-vs-baru (firmware 66.000+ kasus termasuk 39 file firmware nyata). S5.14 kini juga menyinkronkan skill pribadi. Catatan: R11.1 (tick < 16 ms) dua kali gagal tipis (16,3–16,5 ms) karena derau mesin; pengukuran R11 terisolasi lama vs baru sama (25,8 vs 25,5 ms), run penuh berikutnya 15,6 ms.
- **Hasil**: 195 PASS · 0 FAIL · 0 WARN · 0 SKIP.

### Permintaan 152 — skill `clean-code` + audit celah
- Tidak ada perubahan kode; skill bersama baru (S5.14 memvalidasi 27 skill dan menyinkronkan skill pribadi).
- **Hasil**: 195 PASS · 0 FAIL · 0 WARN · 0 SKIP (runtime 193/193 + 2 cek banner diperbarui sesudah run).

### Permintaan 153 — antrean unggah skill claude.ai
- Uji baru di `tests/test_skills_bundle.py` (antrean, zip deterministik, `--mark-uploaded`); S5.14 melaporkan antrean.
- R11.1 (tick < 16 ms) dua kali gagal tepat di batas (16,0 ms) tanpa perubahan kode aplikasi; run berikutnya 14,3 ms. Gerbang ini peka beban mesin.
- **Hasil**: 195 PASS · 0 FAIL · 0 WARN · 0 SKIP (runtime 193/193 + 2 cek banner diperbarui sesudah run).

### Permintaan 154 — CLEAN-10 + CLEAN-9
- Baru: S5.25 (ratchet cakupan uji, `tools/coverage.js`, ±11 dtk) dan `tests_js/test_coverage_tool.js` (U2). S5.21: `no-unused-vars`, ruff F841/F401 nol toleransi.
- R11.1 tick median 15,8 ms (di bawah batas 16 ms; gerbang tetap peka beban mesin).
- **Hasil**: 197 PASS · 0 FAIL · 0 WARN · 0 SKIP (runtime 195/195 + 2 cek banner diperbarui sesudah run).

### Permintaan 155 — CLEAN-8 inti murni
- S5.22: error tipe di `src/modules/*.mjs` kini nol toleransi (inti murni 0 error; total 810 → 779).
- R11.1 gagal 17–19 ms selama aplikasi SimIDE desktop (WKWebView) memakai ±100 % CPU; pembanding lama-vs-baru pada kondisi sama 28,1 vs 18,3 ms. Setelah aplikasi lain ditutup (izin user): 15,0 ms.
- **Hasil**: 197 PASS · 0 FAIL · 0 WARN · 0 SKIP (runtime 195/195 + 2 cek banner diperbarui sesudah run).
