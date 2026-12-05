# SimIDE — Roadmap Resume (Peta Rencana & Ide Belum Diimplementasikan)

> **ATURAN WAJIB MULTI-AGENT (ROADMAP RESUME PROTOCOL):**
> 1. File ini adalah **ringkasan satu pintu** seluruh rencana, konsep, dan ide pengembangan SimIDE yang **belum diimplementasikan** (baik yang sudah direncanakan maupun yang masih menunggu persetujuan pemilik proyek).
> 2. **Setiap kali ada ide baru, perubahan konsep, pergeseran prioritas, pembatalan, atau penyelesaian suatu item rencana**, agen AI yang sedang bertugas (Gemini, Claude Code, Codex, Cursor, atau agen lain) **WAJIB memperbarui file `SIMIDE_ROADMAP_RESUME.md` ini** pada sesi yang sama dan menyinkronkannya ke Google Drive SimIDE (pindahkan versi lama ke `logs_sim_archive/_prev_*` terlebih dahulu).
> 3. **Dilarang mengeksekusi item berstatus `PENDING APPROVAL`** tanpa persetujuan eksplisit dari pemilik proyek (Sandi Widigdo).
> 4. File ini menggabungkan dan menggantikan `SIMIDE_FUTURE_IDEAS_AND_UI_BACKLOG.md` (sudah diarsipkan ke `logs_sim_archive`) agar seluruh agen AI merujuk ke **satu sumber tunggal** untuk rencana, ide, dan backlog UI/UX. Riwayat fitur yang sudah selesai ada di `docs/SIMIDE_TASK_PROGRESS.md` dan `docs/SIMIDE_CONVERSATION_AND_CONTEXT_LOG.md`.
> 5. **Cek irisan tabel §2 & sinkronisasi §1 setiap akhir permintaan:** Setelah menyelesaikan permintaan apa pun (termasuk permintaan ad-hoc yang hanya menyentuh sebagian isi suatu ID), agen **WAJIB memindai tabel §2** untuk memperbarui status item yang terpengaruh menjadi `PARTIAL` (tulis bagian yang selesai dan sisanya) atau `DONE`, menyamakan baseline `?v=` di §1, serta menambahkan entri terbaru di urutan paling atas §5.
6. **Tampilan baca untuk user/developer:** setiap kali file ini diubah, jalankan `python3 tools/build_roadmap_html.py` — `SIMIDE_ROADMAP_RESUME.html` dibangkitkan ulang (jangan diedit manual). QA S5.10 gagal bila .html tidak sinkron dengan .md.

## 1. Baseline Aktif

* **Tanggal Pembaruan Terakhir:** 5 Desember 2026
* **Baseline Implementasi:** Permintaan 155 / Batch 158 (`?v=20261205q_coretypes`)
* **Status QA Gate v2:** **197 PASS · 0 FAIL · 0 WARN · 0 SKIP — ALL GREEN** (`node run_full_simide_qa.js` exit 0, 117 uji Python, terverifikasi 5 Des 2026)

## 1A. Peta Fase (Usulan Urutan — Menunggu Persetujuan User)

Urutan ini adalah **usulan** agar pekerjaan terarah; belum ada fase yang disetujui untuk dieksekusi kecuali item yang statusnya bukan `PENDING APPROVAL`.

| Fase | Fokus | Item | Estimasi | Status fase |
| :--- | :--- | :--- | :---: | :--- |
| **F1** | Verifikasi desktop & keandalan (yang sudah dibuat tapi belum diuji user) | §2-A (VER-*) | ~1–2 jam | Menunggu uji user |
| **F2** | Kelengkapan dokumentasi IEC (benchmark EPLAN/ELCAD) | §2-B: BENCH-3, BENCH-11, BENCH-1, BENCH-12, BENCH-6, BENCH-8, BENCH-9, BENCH-10 | ~2–3 hari | `PENDING APPROVAL` |
| **F3** | Sisa perapian UX | §2-C: UX-5, UX-6, P49-FIT, P49-ANIM, tindak lanjut kecil FU-* | ~2–3 hari | `PLANNED` |
| **F4** | Paket B — net persisten & lintas system | §2-E: B1–B4 (prasyarat E1) | ~2 hari | `PLANNED` |
| **F5** | EPLAN lanjutan | §2-F: E1–E4 | ~2–4 hari | `PLANNED` |
| **F6** | Paket C — konsolidasi arsitektur & pagar regresi | §2-G: C1–C5 | ~3–5 hari | campuran (`APPROVED (konsep)` / `PENDING APPROVAL`) |
| **F7** | Simulasi & tooling | §2-H: S1–S3, A-EXT | ~2–3 hari | `PLANNED` |
| **F8** | Standar UI/UX design system | §2-D: UI-1..UI-3 | ~5–8 jam | `PENDING APPROVAL` (ditunda) |
| **F9** | Fondasi kode (FOUNDATION) — disarankan sebelum sisa CLEAN | §2-N: FND-0, FND-A1..A4, FND-1..17 | ~6–10 sesi | `PENDING APPROVAL` |

## 2. Daftar Rencana & Ide Belum Diimplementasikan

*(Skala **Kesulitan (1–10)**: **1–3** = rendah (uji manual / perubahan lokal 1–2 file); **4–6** = medium (lintas beberapa modul, UI/generator, atau logika layout/ERC moderat); **7–10** = tinggi (perubahan skema data, arsitektur lintas-halaman/node, refactor state besar, atau engine baru). **Estimasi** mengasumsikan pengerjaan kolaboratif bersama agen AI + verifikasi QA Gate, atau durasi uji manual untuk `VER-*`/`REL-*`.)*

### A. Verifikasi Desktop & Keandalan (dibuat, belum diverifikasi user)

| ID | Rencana / Ide | Prioritas | Kesulitan (1–10) | Estimasi | Status | Prasyarat / Catatan Teknis |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| **VER-1** | Efek "select all" saat menggeser komponen di kanvas (P66) — uji di SimIDE.app macOS (WebKit). | P0 | 1 | 5–10 mnt | `PERLU UJI USER` | Diperbaiki dengan `-webkit-user-select` + guard JS; browser uji agen = Chromium. |
| **VER-2** | Tombol ✕ jendela Windows (WM_CLOSE) — P60. | P1 | 1 | 5–10 mnt | `PERLU UJI USER` | VM Parallels "Windows". |
| **VER-3** | Auto-install Python di Mac tanpa Python (P60). | P1 | 2 | 15–30 mnt | `PERLU UJI USER` | Belum ada Mac bersih untuk diuji. |
| **VER-4** | Drag & klik ganda jendela native macOS lewat Row 1 (P59). | P1 | 1 | 5–10 mnt | `PERLU UJI USER` | Uji manual. |
| **VER-5** | Ukuran/gap tombol menu bar (P62), tombol Rotate label (P67), drag label (P65) di aplikasi desktop. | P2 | 1 | 10–15 mnt | `PERLU UJI USER` | Diuji agen di browser. |
| **REL-1** | Penyebab asli kegagalan pywebview intermiten di Windows (P61) — kini dicatat ke `%TEMP%\simide_desktop.log` + retry. | P1 | 5 | 1–2 jam | `PANTAU` | Periksa log bila fallback browser muncul lagi. |
| **REL-2** | QA-R0: timeout runtime intermiten (P54) — kemungkinan selesai setelah backlog bridge 128 (P55). | P2 | 2 | 10–15 mnt | `PANTAU` | Tutup bila tidak terulang. |

### B. Standar IEC & Benchmark EPLAN/ELCAD (dokumentasi skematik)
*(Benchmark P67: EPLAN Bühler SYRUS 1100 / ELCAD Satisloh 1500-X. Sudah `DONE`: BENCH-2 daftar isi (halaman + PDF, seluruh proyek), BENCH-4 cermin kontak, BENCH-5 anotasi konduktor + catatan bawaan, BENCH-7 terminal inline, IEC-SA1..SA5, rotasi/geser/bentuk label interruption point, istilah dokumen "System (=)".)*

| ID | Rencana / Ide | Prioritas | Kesulitan (1–10) | Estimasi | Status | Prasyarat / Catatan Teknis |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| **BENCH-3** | Struktur fungsi (=) / lokasi (+) per halaman & di title block (Anlage / Ort), penomoran halaman per fungsi. | P2 | 5 | 2–3 jam | `PENDING APPROVAL` | Benchmark P67 (EPLAN Bühler SYRUS 1100 / ELCAD Satisloh 1500-X). |
| **BENCH-11** | Blok revisi di title block + halaman daftar perubahan. | P2 | 5 | 2–3 jam | `PENDING APPROVAL` | Benchmark P67 (EPLAN Bühler SYRUS 1100 / ELCAD Satisloh 1500-X). |
| **BENCH-1** | Halaman sampul (cover) otomatis: data listrik nominal, kode warna konduktor. **Selesai (P103):** Cover sheet (halaman 1, dikunci) + ⚙ Settings › Cover page; P104: daftar standar dihapus, diisi lewat double-click. | P2 | 3 | — | `DONE` | Disetujui user 28 Nov 2026. |
| **BENCH-12** | Laporan di dalam PDF. **Selesai:** Parts list & Terminal diagram (P96), Cable list (P97) — halaman di Pages, halaman lanjutan, tombol 📋 Reports. **Sisa:** tabel sekring (butuh data sekring/proteksi), layout panel / mounting plate (E4); jumlah halaman lanjutan disesuaikan otomatis saat device berubah. | P2 | 9 | sisa ~1 hari | `PARTIAL` | Disetujui user 28 Nov 2026. |
| **BENCH-6** | Kabel -W dengan nomor core, tipe kabel, simbol pelindung (shield) melintang beberapa konduktor. **Selesai (P97):** dialog Cables, field Cable/Core di popover konduktor, garis definisi kabel + shield, ERC-CBL-001..003, Cable list. **Sisa kecil:** garis kabel sebagai penghalang Auto-Arrange; cable diagram per core. | P2 | 5 | — | `DONE` | Disetujui user 28 Nov 2026. |
| **BENCH-8** | Rel potensial (L1/L2/L3/N/PE/24V) melintang halaman dengan panah dan daftar referensi cabang. | P2 | 6 | 2–4 jam | `PENDING APPROVAL` | Benchmark P67 (EPLAN Bühler SYRUS 1100 / ELCAD Satisloh 1500-X). |
| **BENCH-9** | Titik I/O PLC terdistribusi (kotak alamat DI/DO + referensi ke halaman overview PLC). **Selesai (P101):** jenis I/O + simbol dari firmware di label titik putus, halaman PLC I/O overview. | P2 | 5 | — | `DONE` | Disetujui user 28 Nov 2026. |
| **BENCH-10** | Garis mekanis putus-putus antar elemen device dan teks fungsi di atas device. **Selesai (P101):** field Function / Mech. link di popover + Generate from firmware (pratinjau). | P3 | 3 | — | `DONE` | Disetujui user 28 Nov 2026. |
| **IEC-TERM** | Istilah "Sub-assembly" vs EPLAN (Assembly / Black box / Structure box). | P3 | 2 | 30–45 mnt | `DITUNDA (user)` | P63: user memilih tetap "Sub-assembly" untuk sementara. Usulan bila diganti: "Assembly" + simbol induk "Black box"; data `sub_schematic`/`sub_*.json` tetap. |

### C. Perapian UX & Interaksi Kanvas (Sisa Gelombang UX)
*(Catatan: UX-4 tahap awal, UX-1, UX-1b, UX-4b sudah `DONE`; UX-2 & UX-3 selesai sebagian dan sisa bagiannya dibatalkan user di §4.)*

| ID | Rencana / Ide | Prioritas | Kesulitan (1–10) | Estimasi | Status | Prasyarat / Catatan Teknis |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| **P49-FIT** | Bantuan tata letak untuk simbol IEC yang lebih besar: geser otomatis simbol yang keluar bingkai / tumpang tindih, atau pecah ke halaman baru. | P1 | 6 | 2–3 jam | `PARTIAL` | P51: Auto-Arrange skematik melebarkan koridor + Fit bingkai otomatis (`simideWidenSchematicCorridors`, R30.1). Sisa: pecah ke halaman baru bila cetak < ~70 %, bantuan saat geser manual (masih peringatan `⚠ N`). |
| **P49-ANIM** | Kondisi live untuk 38 gambar part dari Wokwi (sudut servo, teks LCD, LED/NeoPixel menyala, nilai potensiometer) — kini gambar statis. | P2 | 6 | 3–5 jam | `PLANNED` | `src/02b` + renderer `src/03b`; ditambahkan P49. |
| **FU-1** | PAGES-INACTIVE: system yang belum dibuka dihitung dari diagram mentah (total halaman berubah setelah dibuka & disimpan) — jalankan migrasi yang sama saat menghitung system tidak aktif. | P2 | 3 | 30–45 mnt | `PROPOSED` | Temuan P56 (Rev 15). |
| **FU-2** | "Lock all routes on page" / kunci banyak konduktor sekaligus (per net). | P3 | 2 | 30–45 mnt | `PROPOSED` | Lanjutan P53 (Rev 12). |
| **FU-3** | Opsi Wire-to-Wire Spacing "ikut grid 4 mm" di popover Auto-Arrange. | P3 | 2 | 30–45 mnt | `PROPOSED` | Lanjutan P52 (Rev 11). Label warna IEC 60757 sudah terpenuhi oleh BENCH-5. |
| **FU-4** | Sisa P54-RES: 1 konduktor SCL melintasi label -G1 (butuh dogleg pada lane vertikal panjang). | P3 | 3 | 30–60 mnt | `PROPOSED` | Rev 14; periksa ulang setelah perapian P70 (halaman sudah dipecah per fungsi). |
| **FU-5** | Status live simulasi yang masih terikat ID contoh di `src/03b` (`us1`, `sw_flow_a`, … → state node) — jadikan deskriptor generik. | P2 | 5 | 1,5–2,5 jam | `PROPOSED` | Temuan P63 (bukan aturan simbol); terkait S1. |
| **FU-6** | Anotasi konduktor juga menjadi penghalang bagi konduktor lain (kini hanya memberi ruang terhadap device). | P3 | 5 | 1,5–2 jam | `PROPOSED` | P69. |
| **FU-7** | Bingkai halaman per ISO 5457: margin jilid kiri 20 mm, sisi lain 10 mm (kini zona 5 mm di semua sisi). | P3 | 5 | 2–3 jam | `PROPOSED` | P74; memengaruhi lebar title block strip & semua halaman — perlu persetujuan. |
| **FU-8** | QA dinamis per cakupan: opsi `--only R30,R31` / pemetaan file berubah → suite terkait di `run_full_simide_qa.js`, QA penuh tetap sebelum rilis. | P2 | 3 | 45–60 mnt | `PROPOSED` | Permintaan user P75 (efisiensi waktu & token). |
| **FU-9** | Perintah di aplikasi "Tidy labels": geser otomatis label interruption point yang menimpa konduktor (algoritma yang dipakai agen di P75). | P2 | 4 | 1–2 jam | `PROPOSED` | P75 dikerjakan lewat skrip agen; belum ada tombol untuk user. |
| **UX-5** | Navigasi halaman di 3 tempat (Schematic Tree, tab "Page Navigator", bar halaman bawah dengan "Pages (P.6/11)" + "Pages" + dropdown) → bar bawah: ◀ dropdown ▶ saja; Page Navigator digabung ke tree. | P2 | 2 | 2 jam | `PENDING APPROVAL` | |
| **UX-6** | Undo/Redo di menubar **dan** di menu ⋮ kanvas; "Verify (ERC)" di menu ⋮ kini juga di menubar → hapus duplikat di menu ⋮ (shortcut tetap). | P2 | 1 | 30 mnt | `PENDING APPROVAL` | |

### D. Standar UI/UX & Design System CAD (100% Offline — Ditunda, Perlu Approval)

Karakter SimIDE adalah *workbench* ECAD/CAD desktop padat 100% offline (bukan *landing page* marketing atau aplikasi mobile konsumer).

| ID | Rencana / Ide | Prioritas | Kesulitan (1–10) | Estimasi | Status | Prasyarat / Catatan Teknis |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| **UI-1** | Adopsi token desain & pola antarmuka CAD di `.interface-design/system.md` (profil **Precision & Density** + **Utility & Function** ala `Dammyjay93/interface-design`, MIT, 100% offline) + review berkala `design-review` & `design-deslop` untuk mencegah *UI drift* antar sesi. | P2 | 5 | 2–4 jam | `PENDING APPROVAL` | Ditunda sesuai arahan user sampai fitur inti & UX-1..UX-5 stabil. |
| **UI-2** | Audit *on-demand* aksesibilitas, fokus keyboard, modal, form, dan *dead controls* berformat `file:line` berbasis `vercel-labs/agent-skills` (`web-design-guidelines`, offline via `references/command.md`). | P2 | 3 | 1–1,5 jam | `PENDING APPROVAL` | Dipanggil saat audit UI saja agar ringan. |
| **UI-3** | Adopsi selektif prinsip kebersihan UI/kode dari `addyosmani/agent-skills` (`frontend-ui-engineering`, `accessibility-engineering`, `code-simplification`; jangan pasang 26 skill penuh) & `miqdadbadjuber/anti-slop` (`antislop-code`, `antislop-human`; kecualikan aturan *landing page*/touch 44px). | P2 | 5 | 2–3 jam | `PENDING APPROVAL` | 100% offline; hindari tumpang tindih dengan alur QA/checkpoint SimIDE. |

### E. Paket B — Net Persisten & Fondasi Lintas System (`schema_version` v3)

| ID | Rencana / Ide | Prioritas | Kesulitan (1–10) | Estimasi | Status | Prasyarat / Catatan Teknis |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| **B1** | Model Net kelas satu: `nets[]` (`id`, `name`, `nameSource`, `wireNo`, `class`) di atas Union-Find runtime + migrasi `diagram.json` v2→v3 + sanitizer bridge. | P1 | 8 | 4–6 jam | `PLANNED` | Disarankan setelah `A5`; prasyarat untuk B2–B4 dan EPLAN Fase 2. |
| **B2** | Nomor kawat & penamaan net (edit di popover konduktor & panel `Nets`), *Renumber wires* (+ undo), toggle label nomor kawat di kanvas/PDF, dan Check run `ERC-NET-001..003`. | P1 | 6 | 3–4 jam | `PLANNED` | Bergantung pada `B1`. |
| **B3** | Tautan lintas node: `links[]` (`uart`, `rs485`, `power`, `signal`) di `workspace_tree.json`, tampil di Schematic Tree & xref halaman, plus `ERC-LNK-001/002`. | P2 | 8 | 4–6 jam | `PLANNED` | Bergantung pada `B1`. |
| **B4** | Atribut `potential` pada Net, Navigator Potensial/Net (*cross-probe*), dan ekspor **Wire List (CSV)**. | P2 | 5 | 2–4 jam | `PLANNED` | Bergantung pada `B1`–`B2`. |

### F. Fitur EPLAN Lanjutan (Jangka Menengah–Panjang)

| ID | Rencana / Ide | Prioritas | Kesulitan (1–10) | Estimasi | Status | Prasyarat / Catatan Teknis |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| **E1** | **EPLAN Fase 2**: representasi device multi-halaman (opsi A — sudah disetujui konsepnya pada P28) dan *contact image* (koil relay ↔ kontak lintas halaman). | P2 | 9 | 6–10 jam | `PARTIAL` | Cermin kontak (BENCH-4, P68) sudah ada untuk kontak yang digambar di simbol yang sama. Sisa: kontak/koil digambar di halaman lain (device multi-halaman) — memerlukan `B1`. |
| **E2** | **EPLAN Fase 3**: generator halaman laporan otomatis (*Terminal plan* & *MCU I/O overview* dari firmware). **Selesai:** Terminal diagram (P96), PLC I/O overview dari firmware (P101). | P3 | 8 | — | `DONE` | Lewat BENCH-12 / BENCH-9. |
| **E3** | **EPLAN Fase 4**: struktur identifikasi `=Fungsi+Lokasi`, jenis halaman (*page types*), dan tabel revisi gambar. | P3 | 5 | 2–3 jam | `PLANNED` | Digabung dengan BENCH-3 (=/+) dan BENCH-11 (revisi) — kerjakan lewat item BENCH. |
| **E4** | Panel Layout berskala mm (ala EPLAN Pro Panel) sebagai sumber viewport fisik berskala dimensi nyata. | P3 | 9 | 1–2 hari | `PLANNED` | Sejalan dengan BENCH-12 (layout panel / mounting plate). |

### G. Paket C — Konsolidasi Arsitektur & Pagar Regresi (Refactor Tanpa Ubah Perilaku User)

| ID | Rencana / Ide | Prioritas | Kesulitan (1–10) | Estimasi | Status | Prasyarat / Catatan Teknis |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| **C1** | Satu mesin perilaku: menyelaraskan logika simulasi antara firmware `.ino`, JS (`src/04`), dan `VirtualSmartFactoryCluster.step_simulation` di Python bridge. | P2 | 9 | 1–2 hari | `APPROVED (konsep)` | User memilih C1 ("Saya mau opsi C1", 22 Nov 2026). Implementasi menunggu keputusan `O3` dan langkah `C1-INV`. |
| **C1-INV** | Inventaris C1 (perilaku apa yang ada di firmware / `src/04` / Python, mana yang otomatis dari `.ino`) + ganti label toggle tampilan schematic menjadi **📄 Pages (IEC)** agar tampilan IEC mudah ditemukan. | P2 | 2 | 30–45 mnt | `PENDING APPROVAL` | Ditawarkan Claude 22 Nov 2026, belum dijawab user. |
| **C2** | Modularisasi `simide_bridge.py` menjadi paket `simide_bridge/` (`security`, `storage`, `compiler`, `offline`, `cluster`, `dashboard`, `server` dengan route table deklaratif) + shim entrypoint. | P2 | 6 | 3–5 jam | `PLANNED` | Tanpa perubahan kontrak endpoint `/sim/*`. |
| **C3** | Pemecahan modul klien besar (`src/06`, `src/05`, `src/02`, `src/03b`) & pembersihan kode Paper Space lama di `src/06`. | P2 | 6 | 3–5 jam | `PLANNED` | Pemindahan murni tanpa ubah perilaku. |
| **C4** | Penyatuan sistem state dari `simState`/`currentSchematic` ke `SimIdeStores` dan penghapusan `syncFromLegacy` bertahap. | P3 | 9 | 1–2 hari | `PENDING APPROVAL` | Memerlukan keputusan desain sebelum dimulai. |
| **C5** | Pagar regresi lanjutan: *golden round-trip tests* tiap versi skema `diagram.json`, snapshot render per part, benchmark otomatis QA, dan `jsconfig.json` (`checkJs`). | P2 | 6 | 3–5 jam | `PLANNED` | `tests_js/`, `run_full_simide_qa.js`. |

### H. Simulasi, Tooling & Ekspor Sheet
*(A5 dan A-PROJ sudah `DONE`.)*

| ID | Rencana / Ide | Prioritas | Kesulitan (1–10) | Estimasi | Status | Prasyarat / Catatan Teknis |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| **S1** | Emulasi AVR (`avr8js`) atau pelabelan eksplisit *"Behavioral Simulation"* + refactor popover `relay_pumps`/`relay_failover`/`sw_toren_radar` ke deskriptor part generik. | P2 | 10 | 1–2 hari | `DONE` (P136: emulasi AVR asli lewat EMU-AVR8JS; label engine kini jujur) | Pelabelan eksplisit *"Behavioral C++ (JS)"* & tombol selector `avr8js + QEMU ESP32` sudah ada di UI (`simide_studio_modular.html`). Sisa: emulasi penuh `avr8js` dan refactor popover `relay_pumps`/`relay_failover`/`sw_toren_radar` ke deskriptor part generik. |
| **TWIN-ALL** | Firmware twin untuk **setiap node / MCU** (bukan hanya MCU utama): satu proses per MCU (mis. Mega + ESP32-C3 pendamping), UART antar-twin disambungkan sesuai wiring Canvas, shim WiFi / WebServer / HTTPClient / ESPmDNS / ArduinoJson (jaringan lokal virtual) untuk ESP32. Prior art: EpoxyDuino, Velxio (lihat `docs/OPEN_SOURCE_PRIOR_ART.md`). | P1 | 8 | 1–2 hari | `DONE` (P135, dalam satu node) | Lanjutan: jaringan antar-node (Mega1 ↔ Mega2 lewat ESP/HTTP) — port web server tiap twin perlu dipetakan ke alamat LAN yang dipakai firmware lain. |
| **EMU-AVR8JS** | Mode emulasi biner AVR (Uno/Mega) dengan `avr8js` (MIT, vendor offline): menjalankan `.hex` hasil arduino-cli di browser — semua library AVR jalan tanpa shim, timing akurat. Twin tetap untuk ESP32. | P2 | 8 | 1–2 hari | `DONE` (P136) | Lanjutan: Timer3/4/5 PWM & interrupt pin Mega, model display I2C (teks OLED dari biner), ESP32 lewat QEMU. |
| **S2** | Editor part visual kustom (Ide 7 dari Permintaan 24) & panel riwayat undo + inspektor `/sim/health` (Ide 8 dari Permintaan 24). | P3 | 8 | 6–10 jam | `PLANNED` | Belum dijadwalkan. |
| **S3** | Pengelolaan pohon skematik lanjutan: urut halaman node tak aktif lewat tree, pindah halaman antar node, dan netlist per grup. | P3 | 6 | 2–4 jam | `PLANNED` | Tindak lanjut Permintaan 29. |
| **A-EXT** | Skala viewport selain `Fit`, Check run untuk viewport menimpa part, migrasi master bundle, dan uji cetak di aplikasi desktop (`pywebview`) & Windows. | P2 | 6 | 2–4 jam | `PLANNED` | Lanjutan Permintaan 35. |

### I. Usulan P112 — Penegakan Standar & Interaksi CAD (diturunkan dari pola permintaan user P1–P111)
*(**Status:** semua item disetujui user 30 Nov 2026 — `PLANNED`, pengerjaan menunggu konfirmasi user. Pola: standar sebagai hakim, tegakkan bukan anjurkan, benchmark EPLAN/AutoCAD, konsisten & simetris, tanpa jalan buntu, opsi di Settings dengan default aman, data dari sumber — lihat `docs/WORKING_METHOD.md` §1 (4 prinsip inti). Rekomendasi urutan: IEC-G1 → SEL-1 → NAV-2.)*

| ID | Rencana / Ide | Prioritas | Kesulitan (1–10) | Estimasi | Status | Prasyarat / Catatan Teknis |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| **IEC-G1** | **Halaman laporan tidak boleh berisi device:** Move to page hanya menampilkan halaman rangkaian; device tanpa halaman (baru dari Wiring / halamannya dihapus) jatuh ke halaman rangkaian pertama, bukan Cover/ToC; Check run `ERC-PAGE-001` bila device berada di halaman laporan. | P1 | 2 | 1–2 jam | `PLANNED` | **Disetujui user 30 Nov 2026; dikerjakan setelah konfirmasi user.** Temuan P112: `getPartSchemPageId` (src/02) memakai `pages[0]` sebagai cadangan = Cover/ToC sejak P102/P103; dropdown Move to page (src/03d) dan `movePartToSchematicPage` menerima halaman laporan. Pola P102 "bakukan". |
| **IEC-G2** | **Warna konduktor IEC 60445 ditegakkan:** GNYE hanya untuk PE dan PE wajib GNYE (`ERC-COL-001`, error); BU dipakai untuk selain netral padahal ada netral (info). | P2 | 3 | 1–2 jam | `PLANNED` | **Disetujui user 30 Nov 2026; dikerjakan setelah konfirmasi user.** Cover (P103) sudah menampilkan arti IEC 60445, tetapi belum ada aturan Check run. |
| **IEC-G3** | **Release check sebelum Export PDF (peringatan, tidak memblokir):** saat Export, bila ada error Check run atau data belum lengkap (Approved/Revision di title block, rated data cover, halaman laporan belum terbaru), SimIDE menampilkan **peringatan** berisi daftar temuan (tiap butir bisa diklik ke sumbernya); user tetap bisa **Continue export** atau batal untuk memperbaiki. | P2 | 4 | 2–3 jam | `PLANNED` | **Disetujui user 30 Nov 2026; dikerjakan setelah konfirmasi user.** Tidak mengisi data apa pun secara otomatis. Sejalan BENCH-11 (revisi). |
| **SEL-1** | **Properties multi-selection (AutoCAD *VARIES*):** ubah Function text, Location (+), Manufacturer/part no., Lock untuk semua device terpilih sekaligus, satu undo. | P1 | 5 | 3–4 jam | `PLANNED` | **Disetujui user 30 Nov 2026; dikerjakan setelah konfirmasi user.** Melengkapi P107 ("grup diperlakukan seperti satu device"): field popover grup kini hanya mengubah device utama. |
| **SEL-2** | **Select similar / Quick Select (AutoCAD):** pilih semua device dengan tipe, huruf kode IEC 81346, halaman, atau net yang sama. | P2 | 3 | 2 jam | `PLANNED` | **Disetujui user 30 Nov 2026; dikerjakan setelah konfirmasi user.** Shortcut diatur di Settings › Shortcuts (P109). |
| **SEL-3** | **Copy/Paste grup (Cmd/Ctrl+C, V) antar halaman & system:** konduktor di antara device yang disalin ikut, device tag dinomori ulang otomatis (unik IEC 81346). | P2 | 6 | 4–6 jam | `PLANNED` | **Disetujui user 30 Nov 2026; dikerjakan setelah konfirmasi user.** Duplicate (D) kini hanya menyalin device, tanpa konduktor di antaranya. Terkait S3 (pindah antar node). |
| **SEL-4** | **Konduktor & label ikut seleksi rectangle / Cmd+klik:** ganti warna, kabel (-W), lock route banyak konduktor sekaligus. | P2 | 5 | 3–4 jam | `PLANNED` | **Disetujui user 30 Nov 2026; dikerjakan setelah konfirmasi user.** Menyerap FU-2 (lock banyak konduktor). |
| **SEL-5** | **Align / Distribute (AutoCAD ALIGN, EPLAN Align):** ratakan device terpilih pada satu garis, jarak sama, ke grid. | P3 | 3 | 2–3 jam | `PLANNED` | **Disetujui user 30 Nov 2026; dikerjakan setelah konfirmasi user.** Sejalan FU-3 (grid 4 mm) dan tata letak rapi IEC 61082. |
| **NAV-1** | **Zoom Window** sebagai alat ketiga di samping Select/Pan + Zoom to selection; Fit juga menyesuaikan bingkai halaman laporan. | P2 | 3 | 2 jam | `PLANNED` | **Disetujui user 30 Nov 2026; dikerjakan setelah konfirmasi user.** Menutup keterbatasan lama: Fit tidak zoom ke bingkai halaman laporan (P102/P103). |
| **NAV-2** | **Go to dari setiap baris laporan (double-click):** Parts list → device, Terminal diagram → terminal, Cable list → kabel, PLC I/O → pin, ToC → halaman, Abbreviations → Settings; device langsung terpilih seperti P106. | P1 | 4 | 3 jam | `PLANNED` | **Disetujui user 30 Nov 2026; dikerjakan setelah konfirmasi user.** Konsisten dengan double-click title block/cover (P104) dan EPLAN "Go to (graphical)". |
| **SC-1** | **Semua shortcut kanvas bisa diatur** (R, D, Del, F, P, +/−, PageUp/Down) dengan deteksi bentrok + lembar ringkas di Help. | P3 | 3 | 2–3 jam | `PLANNED` | **Disetujui user 30 Nov 2026; dikerjakan setelah konfirmasi user.** Perluasan P109. |

### J. Simulasi Konektivitas Nirkabel

| ID | Rencana / Ide | Prioritas | Kesulitan (1–10) | Estimasi | Status | Prasyarat / Catatan Teknis |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| **BLE-1** | **Simulasi BLE (ESP32 GATT + dashboard Web Bluetooth):** simulator membaca BLE dari firmware (nama, service/karakteristik UUID, properti, `setValue`/`notify`, `onWrite`); dashboard HTML dibuka di SimIDE dengan pengganti `navigator.bluetooth` offline (Connect → ESP32 virtual); panel BLE di Analyzer (connect, notify, write, ack); skenario uji. | P1 | 6 | ±1 hari | `DONE` | **Selesai (P119):** `src/04d`, tombol 📡 BLE (behavioral; logika firmware tidak dijalankan). Usulan P118 (opsi A) untuk Swan Project (dashboard tanpa PC). Opsi B (Mac sebagai perangkat BLE asli) bisa menyusul. |
| **LIB-1** | **Dependency library firmware:** (A) diagnosis saat compile — error asli arduino-cli, folder library terblokir (macOS Full Disk Access), compile gagal tidak di-cache; (B) baca `#include`, cocokkan dengan library terpasang & header core, cari pemilik header via `arduino-cli lib search`, dialog "Perlu: … → [Instal]", `lib install` setelah user klik, compile ulang, catat `lib_deps` di platformio.ini. | P2 | 5 | B: 4–6 jam | `DONE` (A: P122, B: P123) | Instal butuh internet (simulasi tetap offline); header ambigu → user memilih library; tanpa instal otomatis tanpa konfirmasi (opsi C ditolak sebagai default). |
| **TOOL-1** | **arduino-cli satu-satunya compiler:** fallback g++ dihapus; semua board katalog punya FQBN nyata; arduino-cli (rilis resmi, SHA-256) dan core board dipasang satu klik dengan progres, lalu compile ulang. | P1 | 6 | — | `DONE` (P124) | Butuh internet & ruang disk (dihentikan bila < 2 GB). ESP32-S31 belum didukung core esp32 → compile ditolak dengan alasan jelas, simulasi tetap jalan. |
| **LIB-2** | **Library Manager:** daftar library terpasang (versi, header, dipakai firmware / dependensi / tidak dipakai), pilih yang tidak dipakai, hapus dengan konfirmasi kedua, cek yang kurang. | P2 | 4 | — | `DONE` (P125) | Hanya library di folder user (dibagi dengan Arduino IDE); library bawaan core tidak bisa dihapus. |
| **LANG-1** | **UI satu bahasa: Inggris, register EPLAN/ELCAD** (UI, pesan bridge, Help) + glosarium + penjaga QA S2.12. | P1 | 5 | — | `DONE` (P126) | Teks yang dicocokkan dengan keluaran firmware contoh tetap (penanda `simide-allow-id`). Docs agen di `docs/` tetap berbahasa Indonesia. |
| **PROJ-FILE-1** | **File proyek tunggal `<Nama>.sim`** (seperti `.ipj` Inventor): indeks proyek di akar folder; Open Project memilih file (dialog file OS `.sim`); Recent menyimpan file; proyek lama dibuatkan file saat dibuka; asosiasi file macOS + Windows (dobel-klik membuka SimIDE / beralih proyek). | P2 | 5 | — | `DONE` (P129) | Dobel-klik sungguhan belum diuji di Finder/Windows. |
| **UI-CSS-1** | **Kelas Tailwind arbitrer yang hilang dari CSS offline** ditambahkan (49 kelas; skala tipe EPLAN) + QA S2.13 untuk semua kelas arbitrer + aturan `docs/UI_UX_RULES.md`. | P3 | 3 | — | `DONE` (P127) | `tools/css_class_audit.js`. |

### M. Modularisasi Modul Inti (P140, disetujui user: "Baik implementasikan A+B")

| ID | Rencana / Ide | Prioritas | Kesulitan (1–10) | Estimasi | Status | Prasyarat / Catatan Teknis |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| **MOD-0** | Batas ukuran sumber 300 KB per modul `src/` & bagian bridge (QA S5.17); file lama dibatasi cap. | P1 | 2 | 1 jam | `DONE` (P140) | Cap: 04 = 328 KB. Turunkan cap setiap kali file dipecah. |
| **MOD-1** | `simide_bridge.py` (407 KB) → loader 33 KB + `bridge_parts/b05…b70`. | P1 | 4 | 1 sesi | `DONE` (P140) | Satu namespace (`exec` per bagian); kode identik baris per baris. Opsional nanti: paket Python sungguhan bila batas antarbagian sudah bersih. |
| **MOD-2** | `src/02` (393 KB): katalog board/part (`WOKWI_BOARDS`, `WOKWI_NATIVE_PIN_INFO`, `PART_CATALOG_SPECS`) ke modul data terpisah, preset sub-assembly tetap. | P1 | 4 | 1 sesi | `DONE` (P141) | 02 157 KB + 02c 74 KB + 02d 80 KB + 02e 73 KB; cap 02 dihapus. |
| **MOD-3** | `src/03b` (379 KB): renderer SVG part dipecah per keluarga (MCU/board, sensor, aktuator, display). | P2 | 5 | 1 sesi | `DONE` (P142) | Dipecah per bagian (03b 143 + 03b2 63 + 03b3 121 + 03b4 53 KB), bukan per keluarga: `buildPartVisualInner` satu fungsi 121 KB; pecah per keluarga = ubah kode, belum direncanakan. |
| **MOD-4** | `src/05` (416 KB): tree proyek, node bundle, settings/dialog dipecah. | P2 | 6 | 1–2 sesi | `DONE` (P143) | 05 179 KB + 05b 124 KB + 05c 115 KB; tree & server dibungkus fungsi init dipanggil di titik asal, 10 lokal lewat `window.simide05Shared`. |
| **MOD-5** | `buildPartVisualInner` → tabel `SIMIDE_PART_RENDERERS` per keluarga part (03b5/03b6). | P2 | 5 | 1 sesi | `DONE` (P144) | Pencocokan dipindah ke tabel data oleh MOD-8; QA S5.19. |
| **MOD-8** | Pemilihan renderer jadi data: `SIMIDE_PART_KEY_RULES` (id lama, type, "type mengandung") + indeks; entri renderer tanpa `match`. | P2 | 3 | ½ hari | `DONE` (P146, 5 Des 2026) | Setara dengan `match()` lama di 25.380 kombinasi; `tests_js/test_part_renderer_keys.js` di QA S5.19. |
| **CLEAN-1** | Linter: ESLint (JS) + ruff (Python) dengan baseline "ratchet" (jumlah temuan tidak boleh naik), temuan nyata diperbaiki; alat di luar folder Drive (`tools/setup_devtools.py`). | P1 | 3 | 1 sesi | `DONE` (P147) | `tools/lint.js`, QA S5.21; 5 bug nyata diperbaiki; baseline 46. |
| **CLEAN-2** | Cek tipe JS tanpa pindah ke TypeScript: `tsc --checkJs` + JSDoc tipe inti (part, diagram, simState), baseline ratchet. | P1 | 4 | 1 sesi | `DONE` (P147) | `tools/typecheck.js` + `types/`, QA S5.22; baseline 812 (mayoritas tipe DOM). |
| **CLEAN-3** | Pecah fungsi raksasa (popover, router kabel, signalNameFromId, createDefaultSchematic, …) jadi fungsi kecil + unit test Node. | P2 | 7 | beberapa sesi | `DONE` tahap 1 (P147) | openComponentPopover 1.792→244, router 1.309→615, createDefaultSchematic/SubAssembly → data `src/02f`, PDF writer 848→338; semua terbukti identik. Lint `max-lines-per-function` 300 (ratchet, 19 sisa). Sisa → CLEAN-3b. |
| **CLEAN-3b** | Sisa fungsi > 300 baris: `doExtract`, `generateSchematicFromActiveIno`, `generic` popover, `simideRouteOneConnection`, `renderSchematicWires`, penulis PDF, dll. | P3 | 5 | 1 sesi | `DONE` (P148) | Semua target dipecah (`tools/refactor/split.js`), keluaran terbukti identik (dua bridge). Sisa di baseline lint: renderer template 03b/03b2/03b6/05c, data 02f, pembungkus file, `computeAllArrangedWirePolylines` 422, `stepFirmwareSimulation` (tick). |
| **CLEAN-4** | ES modules (`import`/`export`) dengan bundel satu file offline tetap; `window.X` hanya untuk API publik. | P2 | 8 | beberapa sesi | `DONE` pilot (P147) | Linker `tools/build_esm_modules.py`, `src/modules/trace_bus.mjs` → `src/04a_esm_modules.gen.js`, QA S5.23, isolasi lint/typecheck. Sisa → CLEAN-4b. |
| **CLEAN-4b** | Pindahkan modul murni lain ke `src/modules/*.mjs` dan pasang ratchet jumlah `window.X`. | P3 | 6 | 1 sesi | `DONE` (P148) | 7 blok murni → ES module (token identik), publikasi di posisi lama via `simideEsmPublish`, generate `src/00b_esm_modules.gen.js`; lint `simide/window-global` (734, hanya boleh turun). |
| **CLEAN-5** | Ganti cek QA berbasis teks sumber dengan uji perilaku bila mungkin. | P3 | 5 | 1 sesi | `DONE` tahap 1 (P148) | Ratchet `tools/qa_text_pins.js` (QA S5.24): 139 → 121 pin teks, hanya boleh turun. Pin yang sudah dicakup uji perilaku dihapus (tests/test_project_file, compile_status, native_folder_picker, host_firmware_twin, avr_hex; tests_js/test_ble_initial_values, test_avr_emulator; runtime R23.1/R29.2); uji runtime baru R33.1 (kecepatan titik arus). Sisa → CLEAN-5b. |
| **CLEAN-6** | Aturan clean code acuan tim top-tier: ukur keterbacaan (cognitive complexity ≤ 15, nesting ≤ 4, parameter ≤ 5; > 80 baris hanya peringatan), pecah per konsep, lapisan inti murni → UI → I/O; kembalikan pemecahan mekanis CLEAN-3/3b. | P2 | 6 | 1 sesi | `DONE` (P149) | Aturan ESLint lokal `simide/cognitive-complexity` + `max-depth`/`max-params` (ratchet), lapisan `src/modules` tanpa DOM/storage/fetch (nol toleransi), `split.js` menolak helper > 5 lokal. Router 03c2 → 03c, PDF 06b → 06, `genSchemFromIno*`/`popGeneric*`/`fwExtract*` dikembalikan ke kode asli. Contoh konsep: `trace_bus` (162 kasus identik). Docs: WORKING_METHOD §4.8. |
| **CLEAN-6b** | Rapikan bertahap fungsi di atas batas kompleksitas (baseline lint) dengan pemecahan per konsep + uji/pembanding, mulai dari inti murni lalu router/popover/PDF saat file disentuh. | P3 | 6 | berkelanjutan | `PARTIAL` (tahap 1 P150, tahap 2 P151) | Tahap 2: seluruh inti murni `src/modules/*.mjs` bebas temuan (firmware_pin_usage, trace_bus, design_export, schematic_pages, scenario_runner; identik di ±150.000 kasus). Sisa (celah 1, P152): 392 fungsi di atas kerumitan 15, 77 nesting > 4, 25 parameter > 5, 18 fungsi > 300 baris; terbanyak `06` (70), `03k` (68), `04`/`05` (48) — dikerjakan saat file disentuh. Tahap 1: `sheets_viewports`, `title_block_template`, `schematic_tree` bebas temuan kompleksitas (identik di 240.000 kasus acak + uji unit). Sisa di `src/modules`: `firmware_pin_usage` (9), `scenario_runner` (7), `schematic_pages` (5), `design_export` (4), `trace_bus` (2); lalu file UI lama. Alat: `tools/refactor/fuzz_equiv.mjs`. |
| **CLEAN-5b** | Ganti 121 pin teks yang tersisa dengan uji perilaku: UI runtime (status loading tree, tombol Server tersembunyi, progress Start Simulation), live FX 04e (rel suplai, arus KCL, animasi titik), desktop/launcher (Info.plist, asosiasi file Windows, instal Python) lewat uji Python. | P3 | 5 | beberapa sesi | `PENDING APPROVAL` | Diusulkan 5 Des 2026 setelah CLEAN-5 tahap 1; dicatat ulang sebagai celah 4 audit clean code P152. |
| **CLEAN-7** | Celah 2 (audit P152): kurangi 691 pemakaian global `window.X` antar-file → import eksplisit ES module / kontrak `simide05Shared`; ratchet `simide/window-global` hanya boleh turun. | P2 | 7 | beberapa sesi | `PENDING APPROVAL` | Lanjutan CLEAN-4b; per file saat disentuh. |
| **CLEAN-8** | Celah 3 (audit P152): turunkan 810 error `tsc --checkJs` (mayoritas tipe DOM) dengan tipe JSDoc + `types/` bertahap; target inti murni nol error. | P3 | 5 | berkelanjutan | `PARTIAL` (P155: inti murni `DONE`) | Inti murni `src/modules/*.mjs` 32 → 0 error dan kini nol toleransi di `tools/typecheck.js` (QA S5.22): typedef JSDoc `TemplateItem`, tipe tuple sel title block, tipe konten viewport, pengurangan boolean → `Number()`. Total 810 → 779. Sisa (file UI lama, mayoritas TS2339 tipe DOM) → CLEAN-8b saat file disentuh. |
| **CLEAN-8b** | Sisa CLEAN-8: 779 error `tsc --checkJs` di file UI lama (`src/05` 121, `src/06` 79, `03d2` 79, `04` 68, `03j` 56, `03k` 61 …; mayoritas TS2339 tipe elemen DOM) — tipe JSDoc saat file disentuh, ratchet S5.22. | P3 | 5 | berkelanjutan | `PENDING APPROVAL` | Diusulkan P155. |
| **CLEAN-9** | Celah 5 (audit P152): ukur cakupan uji offline (`c8`/`node --test --experimental-test-coverage` untuk `tests_js`, `coverage.py --branch` untuk `tests/`), baseline per modul yang tidak boleh turun, kode inti baru ≥ 80 % cabang; gerbang QA baru. | P2 | 4 | 1 sesi | `DONE` (P154) | `tools/coverage.js` (QA S5.25, 0 paket npm): V8 block coverage bawaan Node untuk 8 modul inti (dipetakan dari `src/00b_esm_modules.gen.js` lewat header modul) + coverage.py `--branch` (venv devtools) untuk `bridge_parts/` + `tools/`; baseline `tools/coverage_baseline.json` (turun > 0,1 poin = gagal; modul inti baru ≥ 80 % cabang). Awal: inti 92–100 % baris, 60–82 % cabang; bridge 2–81 % baris. Menaikkan cakupan → item CLEAN-9b. |
| **CLEAN-10** | Celah 6 (audit P152): hapus 46 variabel tidak terpakai (`no-unused-vars`), lalu pindahkan aturan ke daftar nol toleransi. | P3 | 1 | 1 jam | `DONE` (P154) | 46 → 0 variabel tak terpakai (efek samping dipertahankan, mis. `dev.fw = …`; konstanta register AVR jadi komentar); `no-unused-vars` + ruff F841/F401 kini nol toleransi; baseline lint 1249 → 1203. |
| **CLEAN-9b** | Naikkan cakupan uji bertahap: modul inti ke ≥ 80 % cabang (trace_bus 59,9 %, scenario_runner 65,3 %, schematic_pages 65,6 %, firmware_pin_usage 66,4 %, design_export 67,3 %, schematic_tree 77,8 %), lalu bagian bridge yang belum teruji (`b50`–`b80` < 6 % baris). Ratchet S5.25 menjaga hasilnya. | P3 | 4 | beberapa sesi | `PENDING APPROVAL` | Diusulkan P154 setelah CLEAN-9. |
| **SKILL-SYNC** | Skill bersama ikut ke Claude chat / Project / Cowork: A = antrean zip siap unggah per skill yang berubah (`build_skills_bundle.py`, QA S5.14, `--upload-status`/`--mark-uploaded`); C = agen mengirim zip antrean, user mengunggah sendiri lewat Chrome dengan Replace all (P154). Opsi B (register skill organisasi di Notion) tidak dipilih. | P2 | 3 | 1 sesi | `PARTIAL` (P153: A `DONE`; run pertama 5 Des 2026: 29 skill di claude.ai, antrean kosong) | Prosedur di `Skills/README.md`; uji `tests/test_skills_bundle.py`. Perlu dicek saat run pertama: skill akun muncul di Cowork. |
| **MOD-6** | Kontrak `simide05Shared.provide/uses` + `verify()` + QA. | P2 | 2 | 1 jam | `DONE` (P144) | QA S5.18. |
| **MOD-7** | `bridge_parts` jadi modul Python dengan import eksplisit (b00_core, b80_runner). | P2 | 7 | 1 sesi | `DONE` (P144) | Tes patch pemilik via `owner_module`; QA S5.20. |
| **BUG-BASED** | `base_d` tak terdefinisi di `b70` (reload dashboard dengan `open_terminal`) → NameError. Ditemukan saat MOD-7. | P2 | 1 | 15 mnt | `DONE` (P145, 5 Des 2026) | Diperbaiki: kedua panggilan memakai `b00.SIMIDE_BASE_DIR` (parameter tidak dipakai di fungsi); uji `tests/test_bridge_undefined_names.py`. |

### N. Fondasi Kode (FOUNDATION, P156) — dikerjakan sekali, sebelum sisa CLEAN

Urutan: Fase 0 (FND-0, FND-A1..A4) → Fase 1 (FND-1, 2, 4, 5) → Fase 2 (FND-3, 6, 7, 8) → Fase 3 (FND-9..17). Tidak disarankan sekarang: CODEOWNERS, auto-update, telemetri; code signing/notarisasi hanya bila SimIDE dibagikan.

| ID | Rencana / Ide | Prioritas | Kesulitan (1–10) | Estimasi | Status | Prasyarat / Catatan Teknis |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| **FND-0** | Fase 0: tulis ADR untuk keputusan A1–A4 (`docs/adr/`) + checklist "Fondasi selesai" (Definition of Done fondasi). User memutuskan A1–A4 sekali di awal. | P0 | 3 | 1 sesi | `DONE` (P160) | `docs/adr/` ADR-0001..0004 (Accepted) + `docs/FOUNDATION_CHECKLIST.md` (Definition of Done fondasi per fase, dirujuk dari `CLAUDE.md`/`AGENTS.md`). Temuan: pemilik migrasi data = inti JS `migrateDiagram` (`src/modules/sheets_viewports.mjs`); bridge hanya menolak versi lebih baru. |
| **FND-A1** | Keputusan: letak repo git (di luar Drive + Drive sebagai cermin rilis, vs git di Drive, vs tetap tanpa git). | P0 | 2 | diskusi | `DECIDED` (P157: GitHub) | User: "Pakai GitHub" (repo privat). Langkah: akses GitHub di mesin ini (konektor GitHub belum ada di sesi Claude Code; `gh` belum terpasang), repo lokal permanen di luar Drive, riwayat **baru** tanpa secret (riwayat salinan kerja berisi token bot Telegram asli di `projects/server_workspace/dashboard_config.json`), lalu push. Drive tetap cermin rilis. |
| **FND-A2** | Keputusan: sistem modul akhir (linker ESM buatan sendiri vs bundler offline standar mis. esbuild vs hibrida). | P0 | 3 | diskusi | `DECIDED` (P157: esbuild, seluruh kode sekaligus) | User memilih migrasi sekaligus (bukan hibrida yang disarankan). Mitigasi: dikerjakan di branch khusus setelah FND-1, 36 file skrip global → ES module dengan import eksplisit (sekaligus menuntaskan CLEAN-7), satu cutover setelah QA penuh + pembanding perilaku; biner esbuild per OS dipasang offline di devtools. |
| **FND-A3** | Keputusan: level tipe akhir (`tsc` sekarang `strict: false`): strict untuk inti / bertahap / tetap longgar / pindah ke TypeScript. | P0 | 2 | diskusi | `DECIDED` (P157: strict di seluruh kode) | User memilih strict di seluruh kode. Diukur P157: `strict: true` = 10.523 error (TS7006 any implisit 4.495, TS2339 2.015, TS7053 587, TS7005 445, TS18047 354; terbanyak `04` 922, `06` 833, `03c` 722, `03k` 621, `05` 589, `firmware_pin_usage.mjs` 525). Pelaksanaan: ratchet strict per file (file yang disentuh wajib bersih, jumlah hanya turun); tipe ditulis setelah A2 (esbuild membuka opsi `.ts`). Menggantikan target CLEAN-8b. |
| **FND-A4** | Keputusan: format data proyek — aturan versi skema, migrasi, validasi (JSON Schema) dan uji kompatibilitas file lama. | P0 | 3 | diskusi | `DECIDED` (P159: disetujui user) | Usulan: selama pra-final, setiap fitur yang mengubah data **wajib** menaikkan `schema_version` + fungsi migrasi vN→vN+1 di satu pemilik + file contoh versi lama sebagai fixture uji + cadangan otomatis sebelum migrasi; versi lebih baru dari aplikasi ditolak (tidak menimpa). Saat format dibakukan: JSON Schema "format 1.0", migrasi pra-1.0 digabung jadi satu konverter, lalu aturan kompatibilitas ala semver. |
| **FND-1** | Repo git sungguhan sesuai FND-A1 (branch per agen/tugas, tag rilis, riwayat permanen). | P1 | 4 | 1 sesi | `DONE` (P161) | Repo privat `github.com/sandiwidigdo/SimIDE`, salinan kerja `~/Developer/SimIDE`, Drive = cermin. P161: aturan branch `<agen>/<id-roadmap>-<singkat>` + PR (`docs/GIT_WORKFLOW.md`); `main` dilindungi (wajib CI `static-qa` hijau, tanpa force-push/hapus). Tag rilis menyusul FND-12. |
| **FND-2** | CI: QA statis + uji Node/Python otomatis tiap commit (lokal via hook dan/atau remote). | P1 | 5 | 1 sesi | `DONE` (P161) | `.github/workflows/ci.yml`: secret scan, `tests/`, `tests_js/`, QA statis di setiap push/PR; merge diblok bila gagal. Dua temuan khusus Linux diperbaiki: makro `unix` di RTClib shim, cakupan Python hanya di-ratchet di platform baseline (`@py_platform`). |
| **FND-3** | QA runtime headless (browser tanpa navigasi manual agen), offline. | P1 | 6 | 1–2 sesi | `PENDING APPROVAL` | Sekarang agen harus membuka URL `qa_run` di peramban. |
| **FND-4** | Formatter (JS + Python) + `.editorconfig` + pre-commit hook. | P2 | 3 | ½ sesi | `DONE` (P161) | Prettier + ruff format (`tools/format.js`, S5.26, daftar path hanya bertambah), `.editorconfig`, pre-commit hook `tools/git-hooks` (secret scan + format + lint). |
| **FND-5** | Kunci versi alat: lockfile devtools ikut repo, `.nvmrc`/`engines`, `pyproject.toml`, versi Python. | P1 | 2 | ½ sesi | `DONE` (P161) | `tools/devtools/package.json` + lock, `requirements.txt`, `.nvmrc`, `.python-version`, `pyproject.toml`; `setup_devtools.py` memasang versi terkunci. Versi esbuild menyusul FND-A2. |
| **FND-6** | Gerbang Python setara JS: ruff aturan lebih luas (C901 kompleksitas, B, UP), format, cek tipe (mypy/pyright) dengan ratchet. | P2 | 4 | 1 sesi | `PENDING APPROVAL` | Sekarang ruff hanya aturan `F`. |
| **FND-7** | Uji integrasi endpoint bridge HTTP (`b50`–`b80`). | P2 | 5 | 1–2 sesi | `PENDING APPROVAL` | Cakupan baris `b50`–`b80` < 6 % (S5.25). |
| **FND-8** | Uji performa stabil: R11.1 relatif terhadap baseline/diulang, dipisah dari gerbang utama; anggaran ukuran bundel (3,7 MB) dan waktu startup. | P1 | 4 | ½–1 sesi | `PENDING APPROVAL` | R11.1 gagal saat mesin sibuk (P155: 17–19 ms, lama 28,1 vs baru 18,3 ms). |
| **FND-9** | Deteksi kode mati (ekspor/file tak terpakai) dan kode duplikat, dengan ratchet. | P3 | 3 | ½ sesi | `PENDING APPROVAL` |  |
| **FND-10** | Keamanan: pemindaian secret, audit dependensi (npm devtools, vendor JS, `vendor_packages`), SAST, model ancaman bridge localhost. | P1 | 4 | 1 sesi | `PENDING APPROVAL` | Terkait §3: token bot Telegram asli di `dashboard_config.json` (belum dirotasi). |
| **FND-11** | Lisensi: file `LICENSE` proyek + NOTICE/SBOM pihak ketiga. | P2 | 2 | ½ sesi | `PENDING APPROVAL` | Belum ada `LICENSE` (dicek P156); lisensi vendor avr8js sudah tercatat. |
| **FND-12** | Versi aplikasi semver + `CHANGELOG` + tag rilis; `?v=` otomatis dari hash isi. | P2 | 3 | ½ sesi | `PENDING APPROVAL` | Sekarang hanya `?v=` manual + tag sinkron Drive. |
| **FND-13** | QA lintas platform: Windows (WebView2, path) di samping macOS. | P2 | 5 | 1 sesi | `PENDING APPROVAL` | VM Parallels Windows tersedia (lihat VER-2). |
| **FND-14** | Standar log terstruktur lokal + penanganan crash di bridge/desktop. | P3 | 4 | 1 sesi | `PENDING APPROVAL` | Belum diaudit mendalam. |
| **FND-15** | Satu sumber aturan agen: `AGENTS.md` sumber, `CLAUDE.md`/`GEMINI.md` hanya merujuk; aturan berlaku dipisah dari riwayat (P1–P139 → ADR/CHANGELOG). | P1 | 4 | 1 sesi | `PENDING APPROVAL` | Mengurangi beban onboarding dan duplikasi. |
| **FND-16** | Dokumen untuk manusia: `CONTRIBUTING`, diagram arsitektur ringkas (C4), Definition of Done di satu tempat; log/ARCHITECTURE besar dirampingkan. | P2 | 3 | 1 sesi | `PENDING APPROVAL` |  |
| **FND-17** | Laporan & banner QA dibangkitkan otomatis dari hasil QA (tidak diketik ulang di 3–4 file). | P1 | 3 | ½ sesi | `PENDING APPROVAL` | Sekarang run pertama selalu gagal S5.7/S5.15 sampai banner disunting manual. |
| **DOC-EN** | Seluruh isi repo ke bahasa Inggris gaya developer: semua markdown (±1,36 MB termasuk riwayat ±0,75 MB), komentar kode, pesan QA/alat; kata kunci QA berbahasa Indonesia ("LULUS", "Permintaan", "Batch", "Hasil") diganti padanan Inggris beserta pemeriksanya; entri baru sejak itu ditulis dalam bahasa Inggris. Percakapan dengan user tetap bahasa Indonesia. | P1 | 6 | beberapa sesi | `APPROVED` (P161, setelah Fase 1) | User: "Tolong rubah content di GitHub menjadi bahasa inggris, dengan gaya bahasa developer software"; cakupan "Everything"; urutan "Phase 1 first". Dikerjakan lewat PR yang diperiksa CI. |

## 3. Keputusan Terbuka (Menunggu Persetujuan User)

- [ ] **Usulan P112 (§2-I)**: semua disetujui (30 Nov 2026); menunggu konfirmasi user untuk mulai (rekomendasi urutan: IEC-G1 → SEL-1 → NAV-2).
- [ ] **Urutan fase (§1A)**: setujui/ubah urutan F1–F8; fase mana dikerjakan berikutnya (usulan: F1 uji user, lalu F2 BENCH-3 =/+).
- [ ] **Standar UI (`UI-1`..`UI-3`)**: Kapan mulai menerapkan `.interface-design/system.md` dan audit `web-design-guidelines`?
- [ ] **Keputusan `O2` & `O3`**: Lama retensi `layouts.json.migrated.bak` (usulan: 2 rilis) dan status `step_simulation` Python (`C1`: *test harness* / hapus dari jalur UI / biarkan).
- [ ] **Aksi keamanan user**: Rotasi token bot Telegram asli di `dashboard_config.json` via BotFather (catatan sejak P21).
- [ ] **BENCH-3 nilai =/+**: kode fungsi (=) dan lokasi (+) untuk tiap system/halaman (mis. mega1 `=GT`, panel `+CP1`) — hanya user yang bisa menentukan.
- [ ] **Keputusan fondasi (§2-N)**: A1 GitHub, A2 esbuild sekaligus, A3 strict seluruh kode sudah diputuskan (P157); A4 disetujui (P159). Setup GitHub menunggu: akun/owner, nama repo, lokasi lokal, cara akses (`gh`).
- [ ] **Python ARM64 di VM Windows** (P60): hapus instalasi yang tidak dipakai atau biarkan?

## 4. Ide yang Dibatalkan / Ditolak (Jangan Diusulkan Ulang)

* **Sebagian `UX-2` (pembedaan warna handle Viewport cyan `#38bdf8` vs Bingkai amber `#f59e0b`, dan tombol mini `×` di header Viewport)**: **DIBATALKAN (27 Nov 2026)** — atas permintaan user (bagian hover/tooltip Title Block dan label tab `⠿ Frame · Drawing N%` sudah diimplementasikan pada Permintaan 85).
* **Sisa `UX-3` (ubah label `Views` → `Saved Views` + tutup `Esc`/klik luar & label toggle sub-assembly `📐 Schematic | 🔌 Wiring`)**: **DIBATALKAN (27 Nov 2026)** — bagian pemindahan tombol Save ke Row 1 sudah selesai di P57; sisa perubahan label dibatalkan atas permintaan user.
* **Tombol / fitur regenerasi ulang skematik**: **DIBATALKAN (P40)** — tidak diperlukan karena halaman yang berisi komponen turunan Wiring kini diproteksi dari penghapusan (`canDeleteSchematicPage`), sehingga skematik selalu sinkron otomatis dengan Wiring.
* **`uxuiprinciples/agent-skills`**: **DITOLAK (23 Nov 2026)** — bergantung pada `UXUI_API_KEY` berbayar/online, bertentangan dengan prinsip 100% offline SimIDE.
* **`morluto/rea`**: **DITOLAK (23 Nov 2026)** — tidak dijadikan standar UI utama SimIDE.
* **Aturan gaya landing page & touch target 44px dari `miqdadbadjuber/anti-slop`**: **DIKECUALIKAN (23 Nov 2026)** — bertabrakan dengan kepadatan toolbar desktop CAD SimIDE.

## 5. Riwayat Pembaruan Roadmap

* **5 Des 2026 (Rev 114)** — Permintaan 150: CLEAN-6b tahap 1 (3 modul inti murni bebas temuan kompleksitas) → `PARTIAL`.
* **5 Des 2026 (Rev 115)** — Permintaan 151: CLEAN-6b tahap 2 (5 modul inti murni sisanya) — tetap `PARTIAL` (sisa: file `src/` lama); skill pribadi ikut tersinkron otomatis.
* **5 Des 2026 (Rev 116)** — Permintaan 152: audit clean code → 6 celah dicatat (CLEAN-6b sisa diperinci, CLEAN-7/8/9/10 baru `PENDING APPROVAL`, CLEAN-5b tetap `PENDING APPROVAL`); skill bersama `clean-code` dibuat.
* **5 Des 2026 (Rev 126)** — Permintaan 161: Fase 1 FOUNDATION `DONE` (FND-1, FND-2, FND-4, FND-5; PR #1, CI hijau, `main` dilindungi; secret scan S5.27 = bagian awal FND-10). Berikutnya DOC-EN.
* **5 Des 2026 (Rev 125)** — Permintaan 161: DOC-EN `APPROVED` (seluruh repo ke bahasa Inggris, setelah Fase 1); Fase 1 FOUNDATION dimulai (FND-5, FND-2, FND-4, FND-1).
* **5 Des 2026 (Rev 124)** — Permintaan 160: FND-0 `DONE` (ADR-0001..0004 + checklist fondasi). Berikutnya Fase 1 (FND-1 sisa, FND-2, FND-4, FND-5) — perlu persetujuan mulai.
* **5 Des 2026 (Rev 123)** — Permintaan 159: FND-A4 `DECIDED` — selama pra-final setiap fitur yang mengubah data wajib membawa migrasi (`schema_version` naik, migrasi vN→vN+1 satu pemilik, fixture versi lama, cadangan otomatis, versi lebih baru ditolak); pembakuan format 1.0 nanti.
* **5 Des 2026 (Rev 122)** — Permintaan 158: FND-1 `PARTIAL` — repo GitHub privat dibuat dan di-push; salinan kerja pindah ke `~/Developer/SimIDE`, Drive jadi cermin.
* **5 Des 2026 (Rev 121)** — Permintaan 157: keputusan user A1 GitHub, A2 esbuild sekaligus, A3 strict seluruh kode (`DECIDED`); A4 usulan migrasi wajib selama pra-final (`PENDING APPROVAL`); temuan token asli di riwayat → riwayat GitHub dimulai baru.
* **5 Des 2026 (Rev 120)** — Permintaan 156: audit fondasi (kode + markdown) → epik FOUNDATION §2-N (FND-0, FND-A1..A4, FND-1..17) dan fase F9, semua `PENDING APPROVAL`; keputusan A1–A4 masuk §3.
* **5 Des 2026 (Rev 119)** — Permintaan 155: CLEAN-8 inti murni `DONE` (0 error tipe, nol toleransi) → CLEAN-8 `PARTIAL`; CLEAN-8b baru `PENDING APPROVAL`.
* **5 Des 2026 (Rev 118)** — Permintaan 154: CLEAN-10 `DONE`, CLEAN-9 `DONE` (gerbang cakupan S5.25), CLEAN-9b baru `PENDING APPROVAL`; SKILL-SYNC: run pertama selesai, user mengunggah sendiri.
* **5 Des 2026 (Rev 117)** — Permintaan 153: SKILL-SYNC (opsi A + C dipilih user) → `PARTIAL`.
* **5 Des 2026 (Rev 113)** — Permintaan 149: CLEAN-6 `DONE` (aturan clean code berbasis keterbacaan, pemecahan mekanis CLEAN-3/3b dikembalikan); CLEAN-6b `TODO` bertahap.
* **5 Des 2026 (Rev 112)** — Permintaan 148: CLEAN-5 tahap 1 `DONE` (ratchet pin teks, 139→121); CLEAN-5b `PENDING APPROVAL`.
* **5 Des 2026 (Rev 111)** — Permintaan 148: CLEAN-3b dan CLEAN-4b `DONE`; tidak ada masalah produk baru dan tidak perlu task CLEAN tambahan → CLEAN-5 dimulai (`IN PROGRESS`).
* **5 Des 2026 (Rev 110)** — Permintaan 148: user menyetujui CLEAN-3b dan CLEAN-4b, lalu CLEAN-5 bila tidak ada masalah baru.
* **5 Des 2026 (Rev 109)** — Permintaan 147: CLEAN-4 pilot `DONE`; CLEAN-4b (konversi modul lain) `PENDING APPROVAL`.
* **5 Des 2026 (Rev 108)** — Permintaan 147: CLEAN-3 tahap 1 `DONE`; CLEAN-3b (sisa fungsi besar) `PENDING APPROVAL`; CLEAN-4 berlanjut.
* **5 Des 2026 (Rev 107)** — Permintaan 147: CLEAN-1 & CLEAN-2 `DONE`; CLEAN-3/4 berlanjut.
* **5 Des 2026 (Rev 106)** — Permintaan 147: CLEAN-1..4 disetujui user ("Jalankan CLEAN-1 sampai CLEAN-4 sekaligus"), mulai dikerjakan berurutan; CLEAN-5 `PENDING APPROVAL`.
* **5 Des 2026 (Rev 105)** — Permintaan 146: MOD-8 `DONE` (pemilihan renderer part sebagai data).
* **5 Des 2026 (Rev 104)** — Permintaan 145: BUG-BASED `DONE` atas persetujuan user.
* **4 Des 2026 (Rev 103)** — Permintaan 144: MOD-5/6/7 `DONE`; item baru BUG-BASED (`PENDING APPROVAL`).
* **4 Des 2026 (Rev 102)** — Permintaan 143: MOD-4 `DONE` (src/05 dipecah ke 05b/05c). Rencana modularisasi MOD-0…MOD-4 selesai; tersisa cap 04 (328 KB) tanpa rencana.
* **4 Des 2026 (Rev 101)** — Permintaan 142: MOD-3 `DONE` (src/03b dipecah ke 03b2/03b3/03b4). Tersisa MOD-4 (`src/05`).
* **4 Des 2026 (Rev 100)** — Permintaan 141: MOD-2 `DONE` (src/02 dipecah ke 02c/02d/02e). Berikutnya MOD-3 (`src/03b`).
* **4 Des 2026 (Rev 99)** — Permintaan 140: drift pelacak diperbaiki + QA S5.15–S5.17; bagian baru §2.M Modularisasi (MOD-0/MOD-1 `DONE`, MOD-2…4 `APPROVED`).
* **3 Des 2026 (Rev 98)** — Permintaan 139: kecepatan titik ∝ arus perkiraan. Lanjutan (ide, belum disetujui): solver rangkaian sungguhan (nodal analysis) agar arus dihitung dari resistansi, bukan angka tipikal.
* **3 Des 2026 (Rev 97)** — Permintaan 138: titik arus mengalir searah (perbaikan, tanpa item roadmap baru).
* **3 Des 2026 (Rev 96)** — Permintaan 137: efek live Groundtank diperbaiki. Catatan: efek pompa Groundtank baru terlihat penuh bila data Toren Lt.5 tersedia → lanjutan TWIN-ALL antar-node (sudah tercatat) makin penting.
* **2 Des 2026 (Rev 95)** — Permintaan 136: EMU-AVR8JS `DONE` (avr8js divendor, biner AVR asli di Web Worker, cadangan otomatis, pemilih engine); S1 `DONE`.
* **2 Des 2026 (Rev 94)** — Permintaan 135: TWIN-ALL `DONE` (dalam satu node); EMU-AVR8JS `APPROVED` sebagai tahap berikutnya; lanjutan baru: jaringan antar-node.
* **2 Des 2026 (Rev 93)** — Permintaan 134: twin universal (library AVR/I2C/OLED/RTC/EEPROM) + efek cadangan `DONE`; item baru TWIN-ALL & EMU-AVR8JS (`PENDING APPROVAL`); prinsip kerja prior art open-source.
* **2 Des 2026 (Rev 92)** — Permintaan 133: efek simulasi live di Canvas (twin bersama, status part, warna tegangan, titik arus, label) `DONE`. Lanjutan potensial: nilai arus/tegangan analog terhitung (solver), lebih banyak tipe part di `computePartStates`.
* **2 Des 2026 (Rev 91)** — Permintaan 132: BLE-FW-1 firmware twin (dashboard BLE menjalankan logika firmware asli) `DONE`. Lanjutan potensial: shim library lain (WiFi/MQTT, LiquidCrystal_I2C), output GPIO twin menggerakkan part Canvas.
* **2 Des 2026 (Rev 90)** — Permintaan 131: status compile per proyek + progres Start Simulation `DONE`.
* **2 Des 2026 (Rev 89)** — Permintaan 130: perbaikan tombol dashboard BLE (default payload dari firmware, tombol melayang disembunyikan) `DONE`.
* **2 Des 2026 (Rev 88)** — Permintaan 129: PROJ-FILE-1 (file proyek `.sim` + asosiasi file) `DONE`.
* **2 Des 2026 (Rev 87)** — Permintaan 128: perbaikan buka proyek (loading placeholder, dialog folder OS) `DONE`; usulan baru PROJ-FILE-1 (file proyek `.simide`) `PENDING APPROVAL`.
* **2 Des 2026 (Rev 86)** — Permintaan 127: UI-CSS-1 `DONE` (49 kelas CSS offline, QA S2.13 diperluas, `docs/UI_UX_RULES.md`).
* **2 Des 2026 (Rev 85)** — Permintaan 126: LANG-1 (UI + Help berbahasa Inggris register EPLAN, QA S2.12) `DONE`; usulan baru UI-CSS-1 `PENDING APPROVAL`.
* **2 Des 2026 (Rev 84)** — Permintaan 125: LIB-2 Library Manager (lihat & hapus library terpasang) `DONE`.
* **2 Des 2026 (Rev 83)** — Permintaan 124: TOOL-1 (arduino-cli satu-satunya compiler + pemasangan toolchain satu klik) `DONE`. Catatan: ESP32-S31 (S31 Coreboard, ESP Mosaico) belum didukung core Arduino resmi — dipantau, compile diaktifkan saat core esp32 menambahkannya.
* **2 Des 2026 (Rev 82)** — Permintaan 123: LIB-1 opsi B (deteksi + instal library setelah konfirmasi) `DONE`; LIB-1 selesai.
* **2 Des 2026 (Rev 81)** — Permintaan 122: usulan LIB-1 dicatat; opsi A (diagnosis library saat compile) `DONE`, opsi B (deteksi + instal library dengan konfirmasi) `PENDING APPROVAL`.
* **2 Des 2026 (Rev 80)** — Permintaan 121: auto-generate bersih (Check run 0/0) + Canvas → BLE (input pin & suhu) `DONE`. Sisa: field hasil logika firmware (state, kipas) butuh eksekusi firmware.
* **2 Des 2026 (Rev 79)** — Permintaan 120: dashboard BLE di dalam tab Server `DONE`. Ide terbuka: aliran status sensor Canvas → paket BLE (butuh eksekusi logika firmware; belum diusulkan sebagai item).
* **1 Des 2026 (Rev 78)** — Permintaan 119: BLE-1 `DONE` (BLE virtual + shim Web Bluetooth) dan 🎯 Main firmware di pohon Project `DONE`.
* **1 Des 2026 (Rev 77)** — Permintaan 118: ESP32 mandiri = MCU utama, build config otomatis, auto-generate diagram disempurnakan `DONE`; usulan BLE-1 (simulasi BLE + Web Bluetooth) `PENDING APPROVAL`.
* **30 Nov 2026 (Rev 76)** — Permintaan 117: folder `Skills/` bersama (24 skill) + aturan wajib skill setelah fitur sukses/perbaikan baru `DONE`.
* **30 Nov 2026 (Rev 75)** — Permintaan 116: penjaga rollback versi (manifest rilis + QA S5.13) `DONE`; opsi lanjutan "peringatan rollback di aplikasi + data proyek" belum diminta.
* **30 Nov 2026 (Rev 74)** — Permintaan 115: 11 usulan §2-I (IEC-G1..SC-1) disetujui user → `PLANNED`, mulai setelah konfirmasi user; IEC-G3 = peringatan, export tetap bisa dilanjutkan.
* **29 Nov 2026 (Rev 73)** — Permintaan 114: perubahan agen lain ditinjau (aturan CODE_MAP wajib, QA S5.12) dan dilengkapi; tidak ada item roadmap yang berubah.
* **29 Nov 2026 (Rev 72)** — Permintaan 113: 4 prinsip inti SimIDE dari user menjadi §1 `docs/WORKING_METHOD.md` (kompas semua fitur); tumpang tindih dokumen dirapikan.
* **29 Nov 2026 (Rev 71)** — Permintaan 112: pola permintaan user dianalisis; 11 usulan baru §2-I (IEC-G1..G3, SEL-1..5, NAV-1..2, SC-1) `PENDING APPROVAL`; temuan IEC-G1 (device bisa masuk halaman laporan).
* **28 Nov 2026 (Rev 70)** — Permintaan 111: popover grup setelah rectangle + opsi rotate grup `DONE`.
* **28 Nov 2026 (Rev 69)** — Permintaan 110: tombol Select & Pan di menubar `DONE`.
* **28 Nov 2026 (Rev 68)** — Permintaan 108–109: tombol mode Select (cursor) + shortcut seleksi di Settings `DONE`.
* **28 Nov 2026 (Rev 67)** — Permintaan 107: multiselect seperti AutoCAD + × popover tidak menghapus seleksi `DONE`.
* **28 Nov 2026 (Rev 66)** — Permintaan 106: toggle Wiring/Pages mengikuti device terpilih (fitur lama dikembalikan).
* **28 Nov 2026 (Rev 65)** — Permintaan 105: kolom Sub-assembly di daftar isi dihapus (ToC proyek: Structure (=)).
* **28 Nov 2026 (Rev 64)** — Permintaan 104: cover tanpa Applied standards, dialog double-click; halaman sub-assembly dinomori sebelum laporan belakang.
* **28 Nov 2026 (Rev 63)** — Permintaan 103: BENCH-1 Cover sheet `DONE`.
* **28 Nov 2026 (Rev 62)** — Permintaan 102: urutan halaman laporan IEC (depan/tengah/belakang) otomatis & dikunci `DONE`.
* **28 Nov 2026 (Rev 61)** — Permintaan 101: BENCH-9, BENCH-10, E2 `DONE`; Generate from firmware (teks fungsi + garis mekanis, pratinjau). Drive disinkron ulang (P99–P101, tag 20261128h) setelah folder Drive lokal kembali ke P98.
* **28 Nov 2026 (Rev 60)** — Permintaan 100: audit struktur folder `DONE`; keputusan user: riwayat onboarding tetap utuh, launcher dibiarkan, proyek uji dihapus sendiri oleh user; `part_library.json` (tidak dipakai kode) diarsipkan atas persetujuan user.
* **28 Nov 2026 (Rev 59)** — Permintaan 99: Request-Sheet Paket A/B/C dinyatakan terwakili roadmap (§E B1–B4, §G C1–C5, §F E1–E4, §3 O2/O3) dan diarsipkan; log & progress pindah ke `docs/`.
* **28 Nov 2026 (Rev 58)** — Permintaan 98: List of abbreviations (popover + ⚙ Settings + halaman laporan + ERC-ABR-001) `DONE`; Parts list Type/deskripsi diperbaiki; bug toc_mode tidak dimuat ulang diperbaiki.
* **28 Nov 2026 (Rev 57)** — Permintaan 97: BENCH-6 `DONE` (kabel -W); BENCH-12 + Cable list (sisa: tabel sekring, layout panel).
* **28 Nov 2026 (Rev 56)** — Permintaan 96: BENCH-12 `PARTIAL` (Parts list & Terminal diagram selesai; cable list, sekring, layout panel tersisa).
* **27 Nov 2026 (Rev 55)** — Permintaan 95: `SIMIDE_ROADMAP_RESUME.html` (tampilan baca user/developer, dibangkitkan dari .md oleh `tools/build_roadmap_html.py`, dijaga QA S5.10) `DONE`.
* **27 Nov 2026 (Rev 54)** — Permintaan 94: popover komponen ringkas `DONE`.
* **27 Nov 2026 (Rev 53)** — Permintaan 93: QA dinamis `--only` `DONE`.
* **27 Nov 2026 (Rev 52)** — Permintaan 92: Help tanpa bingkai `DONE`.
* **27 Nov 2026 (Rev 51)** — Permintaan 91: dialog ⚙ Settings + gaya dialog/popover EPLAN + menubar seragam `DONE`.
* **27 Nov 2026 (Rev 50)** — Permintaan 90: UX-1…UX-10 `DONE` (dihapus dari tabel). Koreksi: UX-8 Uptime = waktu simulasi (tetap); UX-9 kontrol Layout ganda ada di UI tersembunyi (tidak diubah).
* **27 Nov 2026 (Rev 49)** — Permintaan 89: audit UI/UX → UX-1…UX-10 ditambahkan (`PENDING APPROVAL`).
* **27 Nov 2026 (Rev 48)** — Permintaan 88: tombol ERC tunggal di menubar `DONE`.
* **27 Nov 2026 (Rev 47)** — Permintaan 87: FU-10 diganti keputusan user (QA = proyek dirapikan; QA berbasis proyek dihapus saat SimIDE final) `DONE`; FU-11 `DONE` (L/N kembali ke -X2-MCC + pin induk); keputusan file root lama ditutup (dihapus user).
* **27 Nov 2026 (Rev 46)** — Permintaan 86: review kode P80–P85; baru FU-10 (fixture QA beku), FU-11 (suplai L/N sub-assembly sebagai terminal antarmuka?); keputusan §3 file root lama: file sudah tidak ada di Drive — konfirmasi user.
* **27 Nov 2026 (Rev 45)** — Permintaan 85 (`?v=20261127m_ux2_partial`): **UX-2** ditutup — hover/tooltip Title Block (`Double-click to edit Title Block properties`) & label tab `⠿ Frame · Drawing N%` `DONE`; pembedaan warna handle Viewport vs Bingkai & tombol mini `×` Viewport **DIBATALKAN** user (dicatat di §4).
* **27 Nov 2026 (Rev 44)** — Permintaan 84 (`?v=20261127l_iec_sa2`): **IEC-SA2** `DONE` — antarmuka pin induk ↔ terminal `-X` (`tb_door` `-X1-DOOR` & `tb_mcc` `-X2-MCC`) pada `btn_panel` dan `relay_pumps` diselaraskan 1:1 di preset `src/02` serta file proyek `mega1` & `mega2` (`0` peringatan `ERC-SUB-001`).
* **27 Nov 2026 (Rev 43)** — Sisa **UX-3** (label `Views` → `Saved Views` & label toggle sub-assembly) **DIBATALKAN** atas permintaan user dan dipindahkan ke §4 (bagian tombol Save di Row 1 tetap `DONE` sejak P57).
* **27 Nov 2026 (Rev 42)** — Permintaan 82 (`?v=20261127k_ux4b_export_menu`): **UX-4b** `DONE` — tombol penomoran sidebar diselaraskan ke istilah EPLAN (`No.: Continuous` / `No.: Per System`), `PDF all` + `BOM all` + `PDF: all pages` digabung ke satu popover menu **`Export ▾`** (`This Page`, `Active System`, `Whole Project`).
* **27 Nov 2026 (Rev 41)** — Mengubah skala kolom **Kesulitan** menjadi angka **1–10** (`Kesulitan (1–10)`) pada seluruh tabel §2A–§2H.
* **27 Nov 2026 (Rev 40)** — Menambahkan kolom **Estimasi** waktu pengerjaan pada seluruh tabel §1A (per fase) dan §2A–§2H (per item).
* **27 Nov 2026 (Rev 39)** — Menambahkan kolom **Kesulitan** (`Rendah` / `Medium` / `Tinggi`) pada seluruh tabel §2A–§2H; baseline disinkronkan ke Permintaan 80–81 (macOS Universal Binary `arm64`+`x86_64` di `simide_desktop.py` & auto-install `clang` di `start_simide.command`).
* **27 Nov 2026 (Rev 38)** — Permintaan 79: `docs/WORKING_METHOD.md` (metodologi kerja agen) `DONE`.
* **27 Nov 2026 (Rev 37)** — Permintaan 78: label cabang (tidak menimpa kabel) `DONE`; aturan skematik IEC dibakukan di `docs/IEC_SCHEMATIC_RULES.md`.
* **27 Nov 2026 (Rev 36)** — Permintaan 77: penomoran halaman dipasangkan dengan mode ToC (IEC 61355) `DONE`.
* **27 Nov 2026 (Rev 35)** — Permintaan 76: mode daftar isi seluruh proyek (per system / proyek) `DONE`.
* **27 Nov 2026 (Rev 34)** — Permintaan 75: proyek user A4 landscape + label bebas konduktor `DONE`. Baru: FU-8 (QA per cakupan), FU-9 (alat "rapikan label" di aplikasi).
* **27 Nov 2026 (Rev 33)** — Permintaan 74: title block strip A4 landscape (ISO 7200 / ISO 3098) `DONE`. Catatan: bingkai SimIDE memakai zona 5 mm di semua sisi, ISO 5457 menyarankan margin jilid kiri 20 mm — `PROPOSED` (FU-7).
* **27 Nov 2026 (Rev 32)** — Permintaan 73: title block ISO 7200 / EPLAN `DONE` (kolom `+` LOCATION siap untuk BENCH-3); IEC-TB selesai (template proyek user diganti).
* **27 Nov 2026 (Rev 31)** — Permintaan 72: ToC "Whole project" sebagai halaman level proyek `DONE`. Terkait BENCH-1 (sampul) dan BENCH-3 (=/+) — dokumen level proyek lain bisa memakai mekanisme yang sama.
* **27 Nov 2026 (Rev 30)** — Permintaan 71: cakupan daftar isi (per system bawaan / seluruh proyek) `DONE`.
* **27 Nov 2026 (Rev 29)** — Restrukturisasi atas permintaan user: §1A Peta Fase (usulan F1–F8); §2 dikelompokkan ulang (A verifikasi, B IEC/benchmark, C UX, D UI, E Paket B, F EPLAN, G Paket C, H simulasi); item `PROPOSED` yang tadinya hanya di riwayat dipindah ke tabel (FU-1..FU-6); item baru VER-1..5, REL-1..2, IEC-TERM, IEC-TB; E1 → `PARTIAL`, E2/E3/E4 dikaitkan ke BENCH; Rev 16 yang terpotong diperbaiki; keputusan terbuka baru di §3.
* **27 Nov 2026 (Rev 28)** — Permintaan 70: proyek contoh/user dipecah per fungsi + dirapikan; Fit skala seragam `DONE`.
* **27 Nov 2026 (Rev 27)** — Permintaan 69: BENCH-2 `DONE` (ToC seluruh proyek); anotasi konduktor = penghalang Auto-Arrange `DONE`; istilah dokumen "System (=)" `DONE`.
* **27 Nov 2026 (Rev 26)** — Permintaan 68: BENCH-4, BENCH-5, BENCH-7 `DONE`; BENCH-2 `PARTIAL` (ToC per node). `PROPOSED`: anotasi konduktor sebagai penghalang Auto-Arrange; ToC seluruh proyek.
* **26 Nov 2026 (Rev 25)** — Permintaan 67: rotasi label interruption point `DONE`; benchmark EPLAN/ELCAD → BENCH-1..12 `PENDING APPROVAL`.
* **26 Nov 2026 (Rev 24)** — Permintaan 66: bug efek select-all di kanvas `DONE` (perlu konfirmasi user di SimIDE.app).
* **26 Nov 2026 (Rev 23)** — Permintaan 65: label interruption point dapat digeser per label (menggantikan usulan "lead-out per label") `DONE`.
* **26 Nov 2026 (Rev 22)** — Permintaan 64: bentuk label interruption point (flag/arrow/text) + lead-out global `DONE`. `PROPOSED`: lead-out per label (tarik satu label). Istilah "sub-assembly": user memilih tetap untuk sementara.
* **26 Nov 2026 (Rev 21)** — Permintaan 63: IEC-SA1, SA3, SA4, SA5 `DONE`, SA2 `PARTIAL` (antarmuka data contoh); tambahan: tag wajib IEC 81346-2. `PENDING APPROVAL`: penyesuaian istilah "sub-assembly" ke istilah EPLAN/IEC (menunggu pilihan user).
* **26 Nov 2026 (Rev 20)** — Audit IEC sub-assembly (runtime, contoh mega1_groundtank): usulan IEC-SA1..SA5 `PENDING APPROVAL`. QA Permintaan 62 terkonfirmasi 136 PASS.
* **26 Nov 2026 (Rev 19)** — Audit status roadmap & sinkronisasi baseline ke Permintaan 62 (`?v=20261126d`, penyesuaian ukuran/gap tombol menu bar macOS, QA `S2.9`): `UX-3` dan `S1` diperbarui dari `PLANNED` → `PARTIAL`, serta urutan kronologis §5 (Permintaan 57–58) dirapikan.
* **26 Nov 2026 (Rev 18)** — Permintaan 61: fallback browser di Windows tidak lagi diam-diam (log + retry) `DONE`. Terbuka: penyebab asli kegagalan pywebview intermiten — periksa `%TEMP%\simide_desktop.log` bila terulang.
* **26 Nov 2026 (Rev 17)** — Permintaan 60: menu bar Windows = title bar + auto-install Python `DONE`. Belum diverifikasi: tombol ✕ Windows (WM_CLOSE), macOS auto-install pada Mac tanpa Python (belum diuji). `PROPOSED`: hapus Python ARM64 yang tak terpakai di VM (keputusan user).
* **25 Nov 2026 (Rev 15c)** — Permintaan 58 / Batch 63 (`?v=20261125m_os_native_titlebar`, `R30.7`, 133 PASS): OS-adaptive native titlebar — macOS AppKit live traffic-lights geometry + Windows Win32/DWM (`WM_NCCALCSIZE`, `HTMAXBUTTON` Snap Layouts, Rounded Corners, DPI metrics, `Segoe Fluent Icons` / `Segoe MDL2 Assets`, Maximize/Restore glyph sync).
* **25 Nov 2026 (Rev 15b)** — Permintaan 57 / Batch 62 (`?v=20261125l_menubar_2row`, `R30.6`, 132 PASS): Menu Bar 2-Row ECAD — Open Project & Save (ikon vektor ECAD) serta ERC..Help (`?`) pindah ke Row 1 terintegrasi kontrol jendela macOS/Windows; logo SimIDE tetap di Row 2 samping Canvas (`UX-3` bagian tombol Save di header selesai → `PARTIAL`).
* **25 Nov 2026 (Rev 16)** — Permintaan 59: menu bar menyatu dengan title bar di jendela native macOS `DONE` (audit P57/P58). Belum diuji: drag/klik ganda jendela (manual), jalur Windows (butuh mesin Windows).
* **25 Nov 2026 (Rev 15)** — Permintaan 56: halaman sub-assembly = halaman biasa `DONE`. Temuan `PROPOSED`: **PAGES-INACTIVE** — node yang belum dibuka dihitung dari diagram mentah (mega2: 1 halaman sebelum dibuka, 3 setelah migrasi layout lama), total halaman berubah sampai node dibuka & disimpan; usul: jalankan migrasi yang sama saat menghitung node tidak aktif.
* **25 Nov 2026 (Rev 14)** — Permintaan 55: **P54-RES** `DONE` (konduktor pin berlabel segaris melalui label, 0 di bawah label); **QA-R0** kemungkinan besar selesai (backlog bridge 128) — pantau. Sisa `PROPOSED`: 1 konduktor SCL melintasi label -G1 (butuh dogleg pada lane vertikal panjang).
* **25 Nov 2026 (Rev 13)** — Permintaan 54: label interruption point bebas kabel `DONE` (sebagian). Sisa `PROPOSED`: **P54-RES** pin yang punya label sekaligus kabel di halaman yang sama (5V_B, VIN_PLUS/GND) — usulan: cabang T dari konduktor lalu label di ujung cabang; 1 kabel SCL masih melintas label -G1. **QA-R0**: timeout runtime intermiten (2/6 run) — selidiki.
* **25 Nov 2026 (Rev 12)** — Permintaan 53: Lock route konduktor + rute manual tersimpan di diagram.json `DONE`. Ide lanjutan (`PROPOSED`, belum diminta): kunci banyak konduktor sekaligus (pilih net / semua di halaman), perintah "Lock all routes on page".
* **25 Nov 2026 (Rev 11)** — Permintaan 52: routing konduktor IEC + Conductor Style + kanvas = print `DONE`. Ide lanjutan (belum diminta, `PROPOSED`): opsi Wire-to-Wire Spacing "ikut grid" (4 mm) di popover Auto-Arrange; label warna / nomor konduktor (IEC 60757) saat preset IEC menyembunyikan warna.
* **25 Nov 2026 (Rev 10)** — Permintaan 51: folder proyek hanya file user (default `SimIDE/projects`, struktur datar, data kerja di dalam proyek) `DONE`; Auto-Arrange skematik tidak lagi menembus part (P49-FIT → `PARTIAL`); keputusan terbuka baru: file user lama di root instalasi.
* **25 Nov 2026 (Rev 9)** — Permintaan 50: aturan teks simbol skematik (kotak dari teks, pictogram dipaskan, tidak bertumpuk) `DONE`, dibenamkan di skill aturan 13 dan `docs/CAD_LAYOUT_AND_SUBASSEMBLY.md`.
* **25 Nov 2026 (Rev 8)** — Permintaan 49: teks IEC/ISO 3098 + grid simbol 4 mm, 41 gambar part offline (38 `@wokwi/elements` MIT + 3 buatan SimIDE), Help = part library (sinkron otomatis) `DONE` (sinkron Drive setelah user menyetujui pratinjau gambar). Item baru: `P49-ANIM`, `P49-FIT`.
* **25 Nov 2026 (Rev 7)** — Permintaan 48 (audit): `UX-1` dan `UX-1b` (Properties viewport + warna latar halaman + title block ikut Paper look) `DONE`; bug penyimpanan proyek eksternal (`A-PROJ`) diperbaiki; status `C1` dikoreksi menjadi `APPROVED (konsep)` sesuai pilihan user, `C1-INV` ditambahkan; blok Batch 52 yang salah tempat dipindah ke riwayat ini; baseline QA dikoreksi (audit menemukan 122/1 di balik banner 123).
* **25 Nov 2026 (Rev 6)** — Batch 52 (Permintaan 47): katalog Supported Hardware 59/59 part + Part Reference Docs ala Wokwi di Help, tombol `?` di popover komponen, QA `R28.2`.
* **24 Nov 2026 (Rev 5)** — Menandai **`A-PROJ` (External Project Folder ala EPLAN)** selesai (`DONE`, Permintaan 46 / Batch 51) beserta halaman **Help Docs ala Wokwi** (termasuk referensi lengkap `.json`, `.ini`, dan `.toml`); baseline diperbarui ke **123 PASS** (`?v=20261125b_hw_docs_full59`, 48 uji `tests/test_bridge.py`).
* **24 Nov 2026 (Rev 4)** — Menambahkan rencana **`A-PROJ` (External Project Folder ala EPLAN)** atas masukan user agar folder proyek mandiri (termasuk `cluster_profile.json`, `workspace_tree.json`, node, dan ekspor PDF) dapat dibuat/dibuka di luar folder instalasi SimIDE.
* **24 Nov 2026 (Rev 3)** — Menandai **A5** selesai (`DONE`, Permintaan 45 / Batch 50): seluruh konstanta profil Groundtank dipindahkan dari `simide_bridge.py` ke `assets/examples/groundtank/cluster_profile.json` dengan loader universal `load_cluster_profile()`, cek ketat `S2.6`, 3 uji unit baru di `tests/test_bridge.py` (47/47 OK), serta penguatan `S5.9` dan `R27.1`–`R27.3`; baseline diperbarui ke 121 PASS.
* **24 Nov 2026 (Rev 2)** — Menggabungkan seluruh catatan backlog UI/skill dari `SIMIDE_FUTURE_IDEAS_AND_UI_BACKLOG.md` (diarsipkan ke `logs_sim_archive`) sehingga `SIMIDE_ROADMAP_RESUME.md` menjadi satu-satunya sumber roadmap & ide untuk seluruh agen; Indeks Master 3-Tier onboarding dipasang di `CLAUDE.md`, `AGENTS.md`, `GEMINI.md`, dan `SKILL.md`.
* **24 Nov 2026 (Rev 1)** — Dokumen `SIMIDE_ROADMAP_RESUME.md` dibuat sebagai peta jalan satu pintu multi-agent.
