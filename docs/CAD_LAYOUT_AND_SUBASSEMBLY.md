# Dokumentasi CAD Paper Space Layout, Sub-Assembly & Persistensi — SimIDE

> **Aturan Pemeliharaan Dokumen:** Perbarui dokumen ini setiap kali ada perubahan pada sistem *Hierarchical Sub-Assembly*, *Paper Space Layout* (`MVIEW`), *Cursor-Centered Zoom*, atau format penyimpanan berkas proyek (`.simide.json`, `diagram.json`, `layouts.json`).

---

## 1. Hierarchical Sub-Assembly (Drill-Down EPLAN Style)

Komponen kompleks di kanvas utama (seperti panel operator `btn_panel`, modul relai 8-channel `relay_pumps`, dan panel beban MCC `mcc_load_panel`) dapat menyimpan skematik internal di dalam properti `part.sub_schematic`:

- **Navigasi**: Klik ganda (*double-click*) pada part atau klik tombol **`Sub ↗`** untuk masuk ke skematik internal melalui `openSubAssemblyView(partId)`.
- **Sinkronisasi Pin Otomatis**: `syncTerminalBlockPinsToParentSubAssembly` (`src/04_json_sync_and_firmware_sim.js`) menyinkronkan terminal blok internal (`tb_*`) dengan daftar pin pada komponen induk di kanvas utama secara otomatis.
- **Breadcrumb**: Bar navigasi di atas kanvas memungkinkan perpindahan cepat antara *Main Schematic (`diagram.json`)* dan *Sub-Assembly* serta antar-node di klaster.

---

## 2. AutoCAD-Style Paper Space Layout (`src/06_cad_paper_layout_and_custom_parts.js`)

SimIDE menyediakan dua ruang kerja seperti AutoCAD:
- **Model (Canvas)**: Ruang kerja desain skematik dan simulasi interaktif skala 1:1.
- **Layout 1, Layout 2, ... (Paper Space)**: Lembar gambar teknik siap cetak (*Title Block* teknik, ukuran kertas **A3 / A2** *Landscape/Portrait*, batas margin, dan metadata proyek).

### 2.1 Multi-Viewport (`MVIEW`)
- Setiap lembar *Layout* dapat menampung satu atau beberapa **Viewport** (`addLayoutViewport`), dan setiap viewport dapat memilih sumber tampilan secara independen (`Main Schematic` maupun `Sub-Assembly` mana pun) melalui `resolveSchematicBySourceKey`.
- Mendukung pengaturan skala viewport, *pan/zoom* isi viewport, *toggle grid* per viewport (`toggleViewportGrid`), serta kloning/penambahan/penghapusan tab layout dari bilah bawah maupun sidebar.

### 2.2 Ekspor PDF & Cetak
- Fungsi ekspor PDF mengirimkan hasil render lembar layout ke endpoint `POST /sim/layout/save_pdf` di `simide_bridge.py`, yang menyimpannya ke folder `exports_pdf/`.

---

## 3. Cursor-Centered Canvas Zoom

Baik **Model Space** maupun **Paper Space** menerapkan arsitektur **Sizer + Transform Plane** (`applyZoom` / `applyPaperZoomTransform`) sehingga *pinch-to-zoom* maupun *scroll-wheel zoom* selalu mengunci titik koordinat tepat di bawah posisi kursor tanpa pergeseran (*zero-drift*).

---

## 4. Custom Parts & Macro Library (`custom_parts_library.json`)

- Mendukung definisi komponen industri dan makro *sub-assembly* kustom bergaya EPLAN (misalnya `macro-pump-contactor-module` untuk 3-phase contactor + overload + motor).
- Pengguna dapat membuat, menyunting, dan menyimpan *custom part* langsung dari kanvas ke `custom_parts_library.json`.

---

## 5. Struktur Penyimpanan Proyek Multi-Node

Setiap node di *Project Explorer* (misalnya `projects/mega1_groundtank_v22_8/`) menyimpan berkas terstruktur berikut:

| Berkas | Isi & Fungsi |
| :--- | :--- |
| `diagram.json` | Daftar komponen (`parts`), properti/posisi, koneksi kabel (`connections`), dan `sub_schematic` tertanam. |
| `layouts.json` | Daftar lembar *Paper Space Layout*, ukuran kertas, konfigurasi *Title Block*, dan daftar `MVIEW` viewport. |
| `node_project.simide.json` | *Master Bundle* portabel per node yang menggabungkan metadata node, `diagram.json`, `layouts.json`, dan berkas `.ino` aktif. |
| `*.ino` | Kode sumber firmware C++/Arduino yang disinkronkan dua arah dengan skematik. |

Di sisi *browser*, status pohon proyek juga dicadangkan ke `localStorage` dan disinkronkan ke disk melalui endpoint `/sim/tree/save_state` di `simide_bridge.py`.


---

## 7. Synchronized IEC 60617 / EPLAN Schematic View & Reference Designators

Selain pemisahan **Model Space** dan **Paper Space**, kanvas utama kini mendukung peralihan instan antara **Physical Wiring View (1:1 SVG)** dan **Schematic Symbol View (IEC 60617 / EPLAN)** melalui tombol `#btnViewModePhysical` dan `#btnViewModeSchematic` di bilah atas kanvas:

| Part ID SimIDE | IEC / EPLAN Designator | Kategori Simbol IEC 60617 | Representasi Simbol Skematik |
| :--- | :--- | :--- | :--- |
| `mcu1` | **`-U1`** | `PLC / MCU` | Blok kontroler `ATmega2560-16AU` dengan *leader* pin I/O presisi |
| `esp_bridge` | **`-U2`** | `IOT BRIDGE` | Blok `ESP32-C3 WiFi/UART Bridge` |
| `pwr_adapter` | **`-G1`** | `SMPS PSU` | Catu daya DC multi-rel (`24V / 12V / 5V`) |
| `buck_5v` | **`-G2`** | `DC/DC BUCK` | Simbol konverter DC/DC diagonal (`= / =`) + induktor `L1 47μH` & dioda Schottky |
| `level_shifter` | **`-U3`** | `LVL TRANS` | 4× konverter level MOSFET `BSS138` dua arah (`5.0V TTL ⇄ 3.3V CMOS`) |
| `rs485_mod` | **`-U4`** | `RS-485 TX/RX` | Segitiga *differential driver/receiver* `MAX485` + proteksi TVS/PTC |
| `us1`, `us2` | **`-B1`, `-B2`** | `ULTRASONIC` | Transduser piezoelektrik `[||]` + gelombang akustik `)))` + penguat `Δt` + telemetri level/jarak |
| `relay_pumps` | **`-K1`** | `OPTO RELAY 8CH` | 8× kanal koil relay IEC (`-K1.1..-K1.8`), optocoupler `PC817C`, & kontak SPDT `COM/NC/NO` aktif |
| `sw_flow_a..c`, `sw_toren_radar`, `sw_press` | **`-S1..-S5`** | `SWITCH` | Kontak sakelar mekanis NO (`OPEN` / `CLOSED`) |
| `tb_pwr_dist` | **`-X1`** | `TERMINAL STRIP` | Blok terminal distribusi daya DIN-rail |
| `oled1` | **`-P1`** | `HMI DISPLAY` | Simbol HMI Display I2C `0x3C` dengan layar `#oledCanvas` hidup |

## 8. Deterministic Mathematical + Pure-JS SVG-AST Vector PDF Plotter (Mode Wiring & Mode Schematic)

- **Root-Cause Resolution for Physical Wiring Mode PDF Export**:
  - Previously, exporting to PDF while in Model Space temporarily hid `#layoutPaperDeskViewport` with `visibility: hidden`, which inherited to child elements and caused DOM-walking routines to skip viewport contents. Additionally, `<wokwi-*>` custom elements in browser Shadow DOM hid light-DOM fallback SVGs, and custom 1:1 hardware SVGs (`LM2596S`, `4-Ch Logic Level Shifter`, `UART TTL to RS485`, `8-Channel 5V Relay Module with Optocoupler`, `AJ-SR04M`, `ESP32-C3 SuperMini`, and `Vertical Red Door Pilot & Pushbutton Station`) utilized `<linearGradient>`/`<radialGradient>` `url(#id)` fills, `<use href="#id">` templates, and 2D `rotate(...)` transforms.
  - `buildTrueVectorPdfBytesFromLayoutDom(layout)` in `src/06_cad_paper_layout_and_custom_parts.js` now implements a **100% Deterministic Mathematical + Pure-JS SVG-AST Vector PDF Plotter** (`_parseSvgXmlToAst` + `renderSvgXmlStringToSheetBox`) that computes viewport bounding boxes directly from the active schematic data model and parses every component SVG and wire overlay AST directly into native PDF 1.4 vector operators (`m`, `l`, `c`, `re`, `h`, `B`, `f`, `S`, `BT..ET`) with full 2D affine matrix composition (`translate`, `rotate`, `scale`), gradient stop resolution, and `<use>` expansion.


## 8. Parity Visual 1:1 Antara Model (Canvas), Paper Layout, dan Export PDF
- **Preservasi Custom Element `<wokwi-*>` di Paper Layout**: `buildViewportCapturedCanvasHtml()` mempertahankan tag `<wokwi-arduino-mega>`, `<wokwi-esp32-devkit-v1>`, `<wokwi-ssd1306>`, `<wokwi-hc-sr04>`, dan komponen `<wokwi-*>` lainnya secara utuh tanpa menggantinya menjadi `<div data-wokwi-print-tag>`, serta memanggil `syncLiveWokwiElementScales()` dan `syncLiveWokwiElementProps()` saat merender `#layoutPaperSheet`.
- **Konsistensi `isDirectBoard`, `getPinPadInset`, `lockBadgeHtml`, dan Endpoint Kabel**: Paper Layout menerapkan logika `isDirectBoard` yang sama persis dengan `Model (Canvas)` (termasuk `pin-label-wokwi-hover` untuk menyembunyikan badge pin pada board MCU dan modul relay aktual, radius titik sambungan kabel `r=2.0` pada MCU board, dan badge kunci `🔒`).
- **Vector Fallback SVG 1:1 (`renderAuthenticArduinoMega2560Svg`)**: Seluruh komponen memiliki representasi vektor SVG 1:1 yang presisi dengan koordinat `WOKWI_NATIVE_PIN_INFO` (termasuk silkscreen pin, soket header perempuan individual, IC ATmega2560 QFP-100, tombol reset, header ICSP, konektor USB-B, dan barrel jack DC pada Arduino Mega 2560) sehingga tampilan di mode Offline maupun hasil **Export PDF** identik dengan tampilan layar.


## 9. Penyelarasan 100% Antara Paper Layout dan Export PDF (Physical Wiring & Schematic)
- **Sumber Vektor Tunggal (`renderWokwiElementPure1To1`)**: Komponen `<wokwi-slide-switch>`, `<wokwi-ds1307>`, `<wokwi-arduino-mega>`, `<wokwi-ssd1306>`, dan `pwr_adapter` (`part-dc-power-adapter`) merender SVG vektor 1:1 yang sama persis baik di **Model (Canvas)**, **Paper Layout**, maupun **Export PDF**.
- **Dekoding Entitas XML & Badge Pin di PDF**: `_sanitizePdfDisplayText()` mendekode `&gt;`, `&lt;`, `&amp;`, dan `&quot;` sebelum menulis teks PDF, serta merender terminal dan badge pin (`V_PLUS`, `GND_OUT`) pada kartu `pwr_adapter`.

## 14. Isolasi Lock Mode Schematic (`schemLocked`) & Non-Overlap Solver (`resolveSchematicModePartOverlaps`)
- **Mode-Aware Component Lock (`schemLocked` vs `locked`)**: Penguncian posisi part di Mode Wiring Fisik (`part.locked`) tidak lagi membekukan penyusunan simbol saat menekan **Auto-Arrange** di Mode Schematic (`part.schemLocked`).
- **Grid EPLAN Bebas Overlap**: Koordinat `DEFAULT_EPLAN_SCHEM_COORDS` dan solver `resolveSchematicModePartOverlaps` memastikan `-X1 TERMINAL STRIP` (`tb_pwr_dist`) dan `-Q1 MCC CONTACTOR` (`mcc_load_panel`) memiliki jarak koridor kabel yang lega (`partOverlaps = 0`).

## 15. Multi-Page Schematic Viewports & Sinkronisasi JSON (`schemPages`)
- **Penyimpanan `schemPages` & `part.schemPageId`**: Daftar halaman skematik disimpan di dalam `diagram.json` (`schemPages` dan `part.schemPageId`) tanpa mengubah tata letak mode fisik.
- **Export PDF Per Halaman Skematik**: Saat berada di Mode Schematic, Paper Space Layout dan Vector PDF Exporter otomatis merender halaman skematik aktif lengkap dengan judul halaman (`[SCHEMATIC IEC 60617 — P.x: Title]`) dan bendera referensi lintas halaman (`-DT:Pin / P.x`).

---

## Pembaruan 20 November 2026 — Satu Renderer, Refresh Paper Otomatis & Undo per Halaman
- **Satu renderer part** untuk Model, Paper (`view:"paper-<vpId>"`) dan PDF (`simideGetPartPdfSource`, kartu HTML divektorkan ke SVG murni). Salinan renderer lama di `src/06` dihapus.
- **Refresh Paper**: semua edit model memanggil `simideNotifySchematicChanged(reason)`; saat `simState.canvasSpaceMode === "paper"` layout ikut di-render ulang (digabung per frame). Root Paper ditandai `[data-simide-paper-root]` (`#layoutPaperSheet`).
- **Layer PDF eksplisit**: `data-simide-layer="wires|parts|pins|labels"` (tidak lagi mengandalkan `width="24000"` atau regex `<svg>`).
- **ID SVG per-instance** (`<view>-<partId>__id`) → tidak ada ID ganda antar viewport.
- **Undo/redo per halaman** (`<node>::<main|subId>`), restore in-place, sub-sheet `relay_failover` menulis balik ke induknya; edit VOUT/VIN tercatat di undo.
- QA: `simideRenderSnapshot(partId).equal === true` untuk semua part (suite R5.1), refresh Paper (R5.3).

## Pembaruan 21 November 2026 (Permintaan 28) — Halaman ala EPLAN di Paper Layout

- **Bingkai lembar** (A3, 10 kolom × 6 baris) tampil di setiap halaman tampilan Schematic dan ikut tercetak di viewport / PDF; kotak viewport memuat seluruh bingkai.
- **Viewport dikunci ke halaman**: dropdown halaman di header viewport (kosong = halaman aktif).
- **Title block**: kolom "PAGE P.x / N" di tampilan Schematic (HTML + PDF).
- **PDF: all pages**: tombol di navigator halaman — setiap halaman diplot lewat layout aktif ke satu PDF bervektor dengan bookmark per halaman.
- Rincian teknis: `docs/ARCHITECTURE.md` §16.

## Pembaruan 21 November 2026 (Permintaan 30) — Halaman = Lembar, title block satu sumber
- **Cetak / PDF langsung dari halaman** (Project → Schematic, kartu halaman: "Sheet: PDF · Print · → Layout"; toolbar: "PDF: all pages", "Print all"): bingkai halaman mengisi kertas pada skala tetap (A3, margin 5 mm), title block halaman = title block lembar. Tidak perlu Paper Layout.
- **Title block satu sumber**: bingkai canvas, layar Paper Layout dan PDF menggambar SVG yang sama dari sel yang sama (`simideTitleBlockCells` / `simideTitleBlockSvg`, src/03g). Data proyek (project, drawn by, revision) disimpan sekali di `projectTree.title_block`; judul gambar tetap per layout.
- **Satu title block per lembar**: viewport di layout yang punya title block sendiri tidak menggambar title block bingkai; "→ Layout" membuat layout tanpa title block sendiri (title block halaman tampil di viewport).
- Paper Layout tetap untuk lembar gabungan, panel fisik (Wiring) dan sub-assembly dengan skala berbeda; "PDF via layout" mempertahankan jalur lama.

## Pembaruan 21 November 2026 (Permintaan 31) — Editor title block
- Tombol **Title block** (navigator halaman) dan ✏️ di title block Paper Layout membuka editor: gambar rectangle, teks biasa dan teks atribut dengan alignment kiri/tengah/kanan + atas/tengah/bawah; atribut sendiri (mis. Approved by) beserta nilainya.
- Satu template per project (mm) dipakai bingkai halaman, layar Paper Layout dan PDF. Di Paper Layout title block kini berukuran mm sebenarnya (A3 bawaan 600 × 100 px; sebelumnya 450 × 108 px).

## Pembaruan 21 November 2026 (Permintaan 32) — Pustaka template + filter Pick
- Editor title block: **Save as…** menyimpan template ke pustaka global `assets/title_blocks/` (dipakai semua project), **Load…** memanggilnya kembali, Delete menghapus (dengan konfirmasi).
- **Pick: All · Rect · Text · Attr**: pilih hanya rectangle (mis. garis sel bawaan) tanpa ikut memilih teks di atasnya; klik lagi = item di bawahnya (garis luar).

## Pembaruan 21 November 2026 (Permintaan 33) — Title block properties
- Nilai title block (Project, Drawn by, Revision, atribut sendiri, judul gambar layout) diisi di popup dua kolom **Attribute | Value**: tombol **Properties** di navigator halaman, klik ganda title block (canvas atau Paper Layout), atau **Fill values…** di editor. Atribut otomatis tampil baca-saja.

## Pembaruan 22 November 2026 (Permintaan 35) — Paper Layout DIGANTIKAN oleh halaman = sheet
- **Paper Layout / MVIEW tidak dipakai lagi.** Setiap halaman schematic adalah sheet dengan kertasnya sendiri; Wiring tampil di halaman lewat **viewport**. Layout lama dikonversi otomatis menjadi halaman `lay_<n>` (viewport dipertahankan, dalam mm) dan disimpan apa adanya di `legacy_layouts` (dua rilis). Bagian-bagian di atas tentang Paper Layout adalah riwayat.
- Ukuran kertas: default project (navigator: **Sheet: …**) dan per halaman (pilihan di kartu halaman). Bingkai, title block, PDF dan cetak mengikuti ukuran itu.
- Viewport: **+ Viewport**, isi Whole view / Selected devices / Named view, model Wiring atau Schematic, sumber main atau sub-assembly; klik ganda membuka sumbernya di Wiring.

## Pembaruan 22 November 2026 (Permintaan 38) — Geser + resize bingkai
- Di tampilan Pages: seret tab **⠿ Frame** untuk menggeser bingkai, seret kotak di pojok kanan bawah untuk resize proporsional, **Fit** = bingkai pas dengan semua device, **Reset** = ukuran asli. Label tab menunjukkan skala cetak gambar (mis. "print 119%").
- Kertas, bingkai dan title block tidak berubah di cetakan; yang berubah hanya ukuran gambar. Ukuran teks di kertas sama di semua halaman (teks anotatif).

## Pembaruan 25 November 2026 (Permintaan 48) — Properties viewport & warna latar halaman
- **Properties viewport:** klik ⚙ di title bar viewport, atau klik kanan viewport → jendela yang sama dengan "New viewport" (Model, Source, Content, Title bar/Border/Grid, Background). Ganti Source → daftar device ikut sumber baru; "Selected devices" tanpa centang tidak bisa disimpan. Klik ganda tetap membuka sumbernya di Wiring.
- **Background halaman:** tombol **Background: …** di alat halaman → White / Cream paper / Light grey / Blueprint blue / warna bebas / None, opsional "Apply to all pages". Mengisi seluruh bingkai di kanvas, PDF dan cetak; bingkai dan title block menyesuaikan (latar terang → garis gelap, title block berwarna latar). Viewport tetap putih kecuali Background = "Page (transparent)".
- **Paper look** kini juga membuat bingkai dan title block bergaya kertas (tidak hitam lagi).

## Pembaruan 25 November 2026 (Permintaan 49) — Ukuran teks standar IEC
- Di kertas: tag device 3,5 mm, nama pin / bendera titik putus / label zona 2,5 mm, teks lain minimal 1,8 mm (tinggi huruf kapital, ISO 3098 / IEC 61082). Pin simbol pada grid 4 mm; kotak simbol menyesuaikan jumlah pin dan panjang label.
- Karena simbol lebih besar, halaman padat bisa melebihi bingkai: tab bingkai menampilkan `⚠ N` (arahkan kursor untuk daftar device). Geser device, pakai **Fit**, pilih kertas lebih besar, atau pindahkan device ke halaman baru.
- Teks status runtime (mis. "STOPPED") tidak lagi digambar di simbol IEC; status live tetap terlihat di tampilan Wiring.

## ATURAN TEKS SIMBOL SKEMATIK (Permintaan 50 — wajib)
1. Teks di simbol IEC **tidak boleh menimpa teks lain maupun gambar part**, dan seluruh teks + gambar harus berada **di dalam kotak simbol**.
2. **Ukuran simbol mengikuti teksnya**, bukan sebaliknya: lebar dan tinggi kotak dihitung dari header (tag device 3,5 mm + teks fungsi 2,5 mm), kolom label pin kiri/kanan (2,5 mm), pita label pin atas/bawah (diputar) dan area tengah bebas minimal 20 × 12 mm untuk pictogram. Pin tetap pada grid 4 mm.
3. Pictogram (gambar simbol di tengah) **diukur lalu diskalakan dan ditengahkan ke area bebas** di antara label — tidak pernah di bawah teks.
4. **Teks tidak boleh diperkecil di bawah ukuran ISO 3098** untuk mengatasi tabrakan — kotak simbol yang diperbesar. Jika halaman jadi tidak muat, tab bingkai menandai `⚠ N`.
5. Teks status runtime (mis. "STOPPED", "OPEN") tidak digambar di simbol IEC; status live ada di tampilan Wiring.
6. Diuji otomatis oleh QA R29.3 (semua instance proyek contoh + semua tipe di part library) dan R29.2 (ukuran teks).

## ATURAN ROUTING KONDUKTOR IEC (Permintaan 52 — wajib)
Berlaku untuk Auto-Arrange mode schematic (`src/03c`) dan apa pun yang menggambar konduktor (kanvas = PDF = print).
1. **Simbol di grid 4 mm.** Posisi simbol selalu kelipatan grid (`SIMIDE_IEC_SYMBOL.grid` = 32 unit); offset pin seragam (samping ≡ 24, atas/bawah ≡ 16 mod 32), jadi semua titik sambung di grid dan pin dari device berbeda segaris atau berjarak ≥ 4 mm.
2. **Kabel lurus ke pin.** Kaki pin keluar tegak lurus dari pin dan tetap di kolom/baris pin (jarak antar kabel = jarak antar pin). Belokan pendek (jog) dihapus bila jalur lurus bebas (`simideStraightenRouteJogs`).
3. **Di luar kaki pin:** jarak dua konduktor sejajar dari net berbeda ≥ setelan **Wire-to-Wire Spacing**; jarak konduktor ke device lain ≥ **Wire-to-Part Clearance**. Dua net berbeda **tidak pernah** digambar bertumpuk (`simideRouteSpacingViolations` = 0, `simideRepairSpacingViolations`).
4. **Baris pin berhadapan = kanal** (pin bawah device atas ↔ pin atas device bawah, atau kanan ↔ kiri): satu trek per konduktor, urutan trek mengikuti batasan kolom (left-edge + vertical constraint), kedalaman kanal = 2 × clearance + (trek − 1) × spacing (`simideChannelRoutePass`). Kabel yang masuk ke satu baris pin dari luar ditumpuk berurutan, sambungan terpendek paling dekat device (`simideFanInTrackPass`).
5. **Ruang mengikuti kebutuhan.** Bila kanal / celah antar device tidak muat (dihitung per lane: `simideGapCongestionNeeds`), Auto-Arrange menyisipkan ruang (kelipatan grid) lalu merutekan ulang; bila halaman jadi lebih besar, bingkai di-Fit.
6. **Conductor Style** (menu ⋮ kanvas, disimpan di `diagram.json` `conductorStyle`): preset **IEC 60617 / 61082** = silang tanpa sambungan digambar polos (tanpa hop), sambungan hanya cabang T dengan titik (●), tidak ada sambungan 4 arah (dipecah jadi dua T berjarak satu langkah), satu warna konduktor (hitam di kertas). **Custom** = hop, sambungan 4 arah, titik sambung, warna konduktor user bisa diatur.
7. **Kanvas = print.** Saat halaman berwarna kertas (Paper look atau latar terang) simbol, konduktor dan flag memakai palet print (`simideCanvasPlotStyle`, `simideConductorStroke`).
8. **Rute terkunci (P53):** konduktor dengan 🔒 Lock route dipertahankan apa adanya oleh Auto-Arrange (beserta posisi kedua part ujungnya) dan menjadi penghalang tetap bagi rute lain; rute manual dan kunci tersimpan di `diagram.json`.
9. **Label interruption point (P54):** teks 2,5 mm (sama dengan nama pin), identitas tujuan + referensi lokasi wajib (IEC 61082-1); label tetap di ujung pin dan menjadi penghalang — konduktor pin lain tidak boleh lewat di bawahnya, label tidak boleh menimpa device (Auto-Arrange memberi ruang). Auto-Arrange hanya menata halaman aktif. Pin yang punya label sekaligus konduktor di halaman yang sama: konduktor keluar segaris melalui label (pin → label → konduktor) dan baru berbelok setelah ujung label (P55).
10. Diuji otomatis: QA R30.4 (label) serta R30.1 (tidak menembus part, di dalam bingkai), R30.2 (jarak, 4 arah, grid, palet, dialog + `diagram.json`) dan R30.3 (rute terkunci).

## HALAMAN SUB-ASSEMBLY (Permintaan 56 — wajib)
Halaman sub-assembly diperlakukan sama dengan halaman lain: kertas / Paper look / latar halaman, bingkai + title block, nomor halaman proyek (langsung setelah halaman node induknya, tampil sebagai P.n di Schematic Tree, bar Pages dan title block), judul = nama sub-assembly bila masih judul bawaan, dan ikut PDF proyek / grup / node. QA R30.5.

## ATURAN IEC SUB-ASSEMBLY (Permintaan 63 — wajib)
1. Tag device di dalam sub-assembly = tag induk + tag lokal (`-K1-Q1`, IEC 81346-1), otomatis; tag `=`/`+` absolut.
2. Huruf kode tag dipaksa kelas IEC 81346-2 jenis device; tag salah ditolak (popover) dan dilaporkan `ERC-TAG-002`.
3. Antarmuka: pin induk = terminal strip di dalam; selisih dilaporkan `ERC-SUB-001`. Nomor strip dari `attrs.strip` (`X2-…` → `-X2`).
4. Simbol induk: kotak struktur titik-strip + rujukan `→ /N`; terminal strip antarmuka: `↑ <tag induk> /M` (IEC 61082-1).
5. Kontaktor: koil + kontak utama + kontak bantu, terminal `13/14/21/22` (IEC 60947-4-1). QA R30.8.

11. **Label interruption point (P64):** bentuk bebas menurut IEC 61082-1 — Conductor Style: bingkai flag (bawaan), panah + teks, atau teks saja; konduktor lead-out 0–8 × 4 mm sebelum label. Isi wajib tetap: tag tujuan:terminal + /halaman.kolom. QA R30.9.

12. **Label interruption point dapat digeser (P65):** drag label seperti device; konduktor dari pin dirutekan ortogonal ke label; lepas dekat pin = kembali ke tempat bawaan. QA R30.10.

13. **Rotasi label (P67):** label interruption point horizontal atau vertikal (90°, dibaca dari kanan — IEC 61082-1/ISO 3098); tombol Rotate di popover kabel bila dibuka dari label. QA R30.10.

## ANOTASI IEC (Permintaan 68 — wajib)
1. Anotasi konduktor (penampang / tipe / kode warna IEC 60757) ditumpuk di samping segmen terpanjang; catatan bawaan proyek di atas title block.
2. Terminal inline `-X10:47` = lingkaran terminal + tag strip + nomor; nomor ganda → ERC-TRM-001.
3. Cermin kontak di bawah relai/kontaktor (di samping bila ada pin bawah), tiap kontak + tag/halaman.kolom tujuan; penghalang Auto-Arrange.
4. Halaman daftar isi (`kind:"toc"`, tombol ☰ Contents) = halaman pertama, tabel dibangkitkan dari daftar halaman.
5. Header simbol memperhitungkan skala teks anotatif halaman. QA R31.1.

## TITLE BLOCK (Permintaan 73 — wajib)
ISO 7200 / IEC 61082-1 + EPLAN: OWNER, PROJECT, DOC. NO., TITLE, DOCUMENT TYPE (otomatis), SYSTEM (=), LOCATION (+), CREATED, APPROVED, DATE, REV, LANG, FORMAT, PAGE x/N. PROJECT ≠ SYSTEM; halaman level proyek tanpa `=`.
