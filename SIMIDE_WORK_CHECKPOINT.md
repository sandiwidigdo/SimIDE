# SimIDE — Checkpoint Pekerjaan (dibaca pertama saat melanjutkan)

> Diperbarui oleh agen saat **memulai** setiap task dan setelah **setiap langkah yang terverifikasi**.
> Saat melanjutkan setelah terputus: ikuti **PROTOKOL LANJUT KERJA** di `CLAUDE.md` §2 — periksa ulang task terakhir sebelum lanjut.
> Status: `TODO` · `IN PROGRESS` · `DONE` (terverifikasi) · `BLOCKED` (sebutkan alasan).

## Sedang dikerjakan

**P147 CLEAN-1..4 — IN PROGRESS** (mulai 5 Des 2026; urut: 1 → 2 → 3 → 4, QA hijau per langkah)
- [x] devtools terpasang di luar Drive: `tools/setup_devtools.py` (eslint@9, globals, typescript@5, ruff)
- [x] CLEAN-1 kode: `tools/lint.js` + baseline 46 (hanya no-unused-vars), S5.21; bug nyata diperbaiki (toast→showToast 4x, pinNames, syncCodeEditorDropdownFromTree mati), ruff bersih; docs+QA penutup menyusul bersama CLEAN-2  - [x] CLEAN-2 `tools/typecheck.js` + `types/` + S5.22 (baseline 812)  - [x] CLEAN-3 tahap 1: src/03d2, src/03c2, src/02f, src/06b; identik (popover, router, PDF hash, skematik contoh); lint max-lines-per-function 300 (baseline 19); QA 191/191; tag 20261205e

## Riwayat (ringkas)
- **5 Des 2026 — P161 Fase 1 DONE:** FND-5 (versi alat terkunci), FND-4 (format S5.26 + pre-commit), FND-2 (GitHub Actions CI), FND-1 (`main` dilindungi, aturan branch/PR); secret scan S5.27. PR #1 CI hijau. Berikutnya DOC-EN (`APPROVED`).
- **5 Des 2026 — P160 DONE:** FND-0 — `docs/adr/` (0001 git/GitHub, 0002 esbuild sekaligus, 0003 strict seluruh kode, 0004 migrasi data) + `docs/FOUNDATION_CHECKLIST.md`.
- **5 Des 2026 — P159:** FND-A4 disetujui (migrasi wajib selama pra-final); semua keputusan A1–A4 final. Berikutnya FND-0 (ADR) lalu FND-1..17 — perlu persetujuan mulai.
- **5 Des 2026 — P158 DONE:** repo GitHub privat `sandiwidigdo/SimIDE` (commit awal 619f665, riwayat baru tanpa secret), salinan kerja `~/Developer/SimIDE`; QA statis lulus di repo; Drive = cermin (tag 20261205u).
- **5 Des 2026 — P157:** keputusan A1–A3 dicatat (roadmap Rev 121), A4 usulan menunggu; setup GitHub BLOCKED menunggu akun/owner, nama repo, lokasi lokal dan izin pasang `gh`. Token Telegram asli ada di `projects/server_workspace/dashboard_config.json` — jangan pernah di-push; user disarankan merotasi. Sync tag 20261205t.
- **5 Des 2026 — P156 DONE:** audit fondasi → roadmap §2-N FOUNDATION (FND-0, A1..A4, 1..17) + F9, `PENDING APPROVAL`; menunggu keputusan user A1–A4. Hanya dokumen; sync tag 20261205s.
- **5 Des 2026 — P155 DONE:** CLEAN-8 inti murni (0 error tipe, nol toleransi; total 810 → 779), `?v=20261205q_coretypes`; QA 197/197 (R11.1 15,0 ms setelah aplikasi lain ditutup; saat mesin sibuk 17–19 ms, lama-vs-baru 28,1 vs 18,3 ms); sync tag 20261205r.
- **5 Des 2026 — P154 DONE:** CLEAN-10 (unused vars 46 → 0, nol toleransi) + CLEAN-9 (`tools/coverage.js`, S5.25); QA 197/197; `?v=20261205o_cleancov`; sync tag 20261205p. Unggah skill claude.ai run pertama selesai (29 skill).
- **P146 (5 Des 2026) DONE** — MOD-8: pemilihan renderer part jadi tabel data `SIMIDE_PART_KEY_RULES` (src/03b3) + indeks; entri renderer tanpa `match` (kecuali tampilan). Setara di 25.380 kombinasi; `tests_js/test_part_renderer_keys.js`; QA S5.19 diperluas; `?v=20261205b_mod8`; Drive tag 20261205b.
- **P145 (5 Des 2026) DONE** — BUG-BASED: `b70` memanggil `launch_dashboard_terminal_window(base_d, …)` dengan `base_d` tak terdefinisi (NameError saat dashboard dibuka dengan open_terminal); kini `b00.SIMIDE_BASE_DIR`. Uji baru `tests/test_bridge_undefined_names.py` (117 OK), QA penuh, Drive tag 20261205a.
- Permintaan 144 (4 Des 2026) — MOD-5 tabel renderer part, MOD-6 kontrak simide05Shared, MOD-7 bridge_parts modul Python; QA 188/188; sync tag 20261204e.
- Permintaan 143 (4 Des 2026) — MOD-4: src/05 dipecah ke 05b/05c (init dipanggil di titik asal, lokal lewat window.simide05Shared); sync tag 20261204d.
- Permintaan 142 (4 Des 2026) — MOD-3: src/03b dipecah ke 03b2/03b3/03b4 (tanpa ubah kode); sync tag 20261204c.
- Permintaan 141 (4 Des 2026) — MOD-2: src/02 dipecah ke 02c/02d/02e (tanpa ubah kode); sync tag 20261204b.
- Permintaan 140 (4 Des 2026) — drift pelacak + QA S5.15–17, tanpa __pycache__, bridge dipecah ke bridge_parts/; sync tag 20261204a.
- Permintaan 139 (3 Des 2026) — kecepatan titik ∝ arus; sync tag 20261203c.
- Permintaan 138 (3 Des 2026) — titik arus mengalir searah; sync tag 20261203b.
- Permintaan 137 (3 Des 2026) — efek live di proyek nyata (Groundtank 1 → 35 jalur arus); sync tag 20261203a.
- Permintaan 136 (2 Des 2026) — EMU-AVR8JS: biner AVR asli di avr8js (Worker), cadangan otomatis, pemilih engine; sync tag 20261202q.
- Permintaan 135 (2 Des 2026) — TWIN-ALL: twin per MCU + link UART + jaringan virtual; sync tag 20261202p.
- Permintaan 134 (2 Des 2026) — twin universal (Groundtank jalan), efek cadangan, prinsip prior art; sync tag 20261202o.
- Permintaan 133 (2 Des 2026) — efek simulasi live di Canvas dari firmware twin; sync tag 20261202n.
- Permintaan 132 (2 Des 2026) — BLE-FW-1 firmware twin: dashboard BLE menjalankan logika firmware asli; sync tag 20261202m.
- Permintaan 131 (2 Des 2026) — status compile di folder proyek + panel progres Start Simulation; sync tag 20261202l.
- Permintaan 130 (2 Des 2026) — tombol dashboard BLE: default payload dari firmware + tombol ▶/⋮ tidak menutupi; sync tag 20261202k.
- Permintaan 129 (2 Des 2026) — PROJ-FILE-1: file proyek `.sim` + asosiasi file macOS/Windows; sync tag 20261202j. Terbuka: uji dobel-klik sungguhan di Finder/Windows.
- Permintaan 128 (2 Des 2026) — buka proyek: placeholder Loading project, dialog folder OS (/sim/fs/pick_folder), tanpa jeda reload; sync tag 20261202i.
- Permintaan 127 (2 Des 2026) — UI-CSS-1 (49 kelas CSS offline, QA S2.13 semua kelas arbitrer) + `docs/UI_UX_RULES.md`; sync tag 20261202h.
- Permintaan 126 (2 Des 2026) — dialog Library Manager tertutup (z-index) + UI/Help Inggris gaya EPLAN; sync tag 20261202g.
- Permintaan 125 (2 Des 2026) — LIB-2 Library Manager; sync tag 20261202f.
- Permintaan 124 (2 Des 2026) — TOOL-1: arduino-cli satu-satunya compiler + toolchain satu klik; sync tag 20261202e.
- Permintaan 123 (2 Des 2026) — LIB-1 opsi B: instal library setelah konfirmasi; sync tag 20261202d.
- Permintaan 122 (2 Des 2026) — LIB-1 opsi A: diagnosis library saat compile; sync tag 20261202c.
- Permintaan 121 (2 Des 2026) — auto-generate bersih + Canvas → BLE; sync tag 20261202b.
- Permintaan 120 (2 Des 2026) — dashboard BLE di tab Server; sync tag 20261202a.
- Permintaan 119 (1 Des 2026) — BLE-1 + 🎯 Main firmware; sync tag 20261201b.
- Permintaan 118 (1 Des 2026) — ESP32 mandiri = MCU utama, build config otomatis, generator diagram; sync tag 20261201a.
- Permintaan 117 (30 Nov 2026) — Skills/ bersama + aturan wajib + S5.14; sync tag 20261130c; zip lama diarsipkan.
- Permintaan 116 (30 Nov 2026) — penjaga rollback (release_manifest.py, QA S5.13); sync tag 20261130b.
- Permintaan 115 (30 Nov 2026) — 11 usulan disetujui → PLANNED (belum dikerjakan); sync tag 20261130a.
- Permintaan 114 (29 Nov 2026) — review agen lain (CODE_MAP wajib, S5.12), CODE_INDEX dibangun ulang, write-back; sync tag 20261129c.
- Permintaan 113 (29 Nov 2026) — 4 prinsip inti di WORKING_METHOD §1, tumpang tindih dirapikan (dokumen saja); sync tag 20261129b.
- Permintaan 112 (29 Nov 2026) — analisis pola user + 11 usulan roadmap §2-I (dokumen saja); sync tag 20261129a.
- Permintaan 111 (28 Nov 2026) — popover grup setelah rectangle, opsi rotate grup; QA 156/156; sync tag 20261128q.
- Permintaan 108–110 (28 Nov 2026) — mode Select + shortcut di Settings + tombol Select/Pan di menubar; QA 156/156; sync tag 20261128p.
- Permintaan 107 (28 Nov 2026) — multiselect + seleksi tetap saat popover ditutup; QA 155/155; sync tag 20261128o.
- Permintaan 106 (28 Nov 2026) — toggle Wiring/Pages mengikuti device terpilih; QA 154/154; sync tag 20261128n.
- Permintaan 105 (28 Nov 2026) — kolom Sub-assembly di ToC dihapus; QA 153/153; sync tag 20261128m.
- Permintaan 104 (28 Nov 2026) — cover tanpa Applied standards + dialog double-click; halaman sub-assembly sebelum laporan belakang; QA 152/152; sync tag 20261128l.
- Permintaan 103 (28 Nov 2026) — BENCH-1 Cover sheet; QA 151/151; sync tag 20261128k.
- Permintaan 102 (28 Nov 2026) — urutan halaman laporan IEC + dikunci; QA 150/150; sync tag 20261128j.
- Permintaan 101 (28 Nov 2026) — BENCH-9 + BENCH-10 + Generate from firmware; QA 149/149. **Sinkron ulang 28 Nov 2026 (tag 20261128h):** folder Drive lokal sempat kembali ke P98 (disk perangkat hampir penuh, sinkron timeout); P99–P101 disinkron ulang dari salinan kerja, file pindahan/usang diarsipkan `_prev_20261128h_*` (tag e/f/g tidak ada di arsip).
- Permintaan 100 (28 Nov 2026) — audit struktur folder, file ignore AI, Peta Folder; sync tag 20261128f.
- Permintaan 99 (28 Nov 2026) — markdown dirapikan ke docs/, Request/ diarsipkan; sync tag 20261128e.
- Permintaan 98 (28 Nov 2026) — List of abbreviations + ERC-ABR-001 + Parts list fix + bridge toc_mode; QA 147/147; sync tag 20261128d.
- Permintaan 97 (28 Nov 2026) — BENCH-6 kabel -W + Cable list; QA 146/146; sync tag 20261128c.
- Permintaan 96 (28 Nov 2026) — BENCH-12 sebagian (Parts list, Terminal diagram); QA 145/145; sync tag 20261128a.
- Permintaan 95 (27 Nov 2026) — SIMIDE_ROADMAP_RESUME.html + generator + QA S5.8; sync tag 20261127ac.
- Permintaan 94 (27 Nov 2026) — popover komponen ringkas; sync tag 20261127ab.
- Permintaan 93 (27 Nov 2026) — QA dinamis --only + aturan tingkat QA; sync tag 20261127aa.
- Permintaan 92 (27 Nov 2026) — Help tanpa bingkai; sync tag 20261127z.
- Permintaan 91 (27 Nov 2026) — dialog Settings, Help/gear, gaya dialog/popover, menubar seragam, docs/UI_STYLE_RULES.md; QA 143/143; sync tag 20261127x.
- Permintaan 90 (27 Nov 2026) — UX-1…UX-10 diterapkan, fix .hidden vs .pro-ico-lead; QA 143/143; sync tag 20261127w.
- Permintaan 89 (27 Nov 2026) — audit UI/UX: UX-1…UX-10 di roadmap (PENDING APPROVAL); sync tag 20261127v.
- Permintaan 88 (27 Nov 2026) — tombol ERC tunggal di menubar; launcher Start SimIDE.app; sync tag 20261127t.
- Permintaan 87 (27 Nov 2026) — QA pakai proyek dirapikan, 220 VAC kembali ke -X2-MCC (data user arsip _prev_20261127r_projects__*), 3 bug diperbaiki; sync tag 20261127s.
- Permintaan 86 (27 Nov 2026) — review kode agen lain P80–P85; perbaikan menu Export; write-back dilengkapi; FU-10/FU-11; sync tag 20261127q.
- Permintaan 80–85 (27 Nov 2026, agen lain) — Universal Binary + auto clang, menu Export, pembatalan UX-3, IEC-SA2, UX-2 parsial (ditinjau di P86).
- Permintaan 79 (27 Nov 2026) — docs/WORKING_METHOD.md dibuat & diindeks di Tier 1; skill P55 ditandai digantikan P78; sync tag 20261127p.
- Permintaan 78 (27 Nov 2026) — label cabang, label bebas kabel di proyek user (arsip _prev_20261127n_projects__*), docs/IEC_SCHEMATIC_RULES.md; sync tag 20261127n.
- Permintaan 77 (27 Nov 2026) — penomoran mengikuti mode ToC; proyek user per system; sync tag 20261127m.
- Permintaan 76 (27 Nov 2026) — mode daftar isi seluruh proyek; data user mode "system" (arsip _prev_20261127l_projects__*); sync tag 20261127l.
- Permintaan 75 (27 Nov 2026) — semua halaman A4 landscape, halaman padat dipecah, label bebas konduktor; data user ditulis ke Drive (arsip _prev_20261127j_projects__*); dokumen sync tag 20261127k.
- Permintaan 74 (27 Nov 2026) — title block strip A4 landscape; proyek user diganti (arsip _prev_20261127i_projects__workspace_tree.json); sync tag 20261127i.
- Permintaan 73 (27 Nov 2026) — title block ISO 7200/EPLAN; template proyek user diganti (arsip _prev_20261127h_projects__workspace_tree.json); sync tag 20261127h.
- Permintaan 72 (27 Nov 2026) — ToC proyek di level proyek; QA R31.2; sync tag 20261127g.
- Permintaan 71 (27 Nov 2026) — cakupan daftar isi system/proyek; QA R31.2; sync tag 20261127f.
- 27 Nov 2026 — Roadmap direstrukturisasi (Rev 29): Peta Fase F1–F8, item tersembunyi di riwayat dipindah ke tabel (FU-*, VER-*, REL-*, IEC-TERM, IEC-TB); dokumen saja, QA statis hijau; sync tag 20261127e.
- Permintaan 70 (27 Nov 2026) — proyek user dirapikan + Fit skala seragam; data ditulis ke Drive projects/ (arsip _prev_20261127c_projects__*); QA R31.3; sync tag 20261127d.
- Permintaan 69 (27 Nov 2026) — ToC proyek + anotasi penghalang + istilah System (=); QA R31.2; sync tag 20261127b. Berikutnya: Auto-Arrange & rapikan seluruh proyek user (P70).
- Permintaan 68 (27 Nov 2026) — BENCH-2/4/5/7 diterapkan (src/03k); QA R31.1; sync tag 20261127a. Terbuka: ToC multi-node, anotasi sebagai penghalang.
- Permintaan 67 (26 Nov 2026) — Rotate label + benchmark EPLAN/ELCAD (BENCH-1..12 PENDING APPROVAL); QA R30.10; sync tag 20261126l.
- Permintaan 66 (26 Nov 2026) — efek select-all di kanvas diperbaiki (WebKit prefix + guard JS); QA S2.10; sync tag 20261126k. Belum diuji di SimIDE.app.
- Permintaan 65 (26 Nov 2026) — label interruption point bisa di-drag; QA R30.10; sync tag 20261126j.
- Permintaan 64 (26 Nov 2026) — Conductor Style: bentuk label interruption point + lead-out; QA R30.9; sync tag 20261126i. Terbuka: lead-out per label.
- Permintaan 63 (26 Nov 2026) — IEC-SA1..SA5 diterapkan + tag wajib IEC; QA R30.8; sync tag 20261126h. Terbuka: istilah "sub-assembly" vs EPLAN/IEC (menunggu pilihan user), antarmuka contoh relay_pumps/btn_panel (ERC-SUB-001).
- Permintaan 62 (26 Nov 2026) — ukuran/gap tombol menu bar disamakan dengan app macOS lain (32×28, ikon 18, gap 8, Row 1 ≥ 38 px); QA S2.9; sync tag 20261126d.
- Permintaan 61 (26 Nov 2026) — Windows menampilkan fallback Edge (pywebview gagal intermiten, tanpa log); kini dicatat + dicoba ulang; Row 1 = title bar terverifikasi di VM. QA 135 PASS · 0 FAIL · 0 WARN · 0 SKIP.
- Permintaan 60 (26 Nov 2026) — launcher memasang Python otomatis (Win x64 / macOS); menu bar Windows = title bar via hook C# (tanpa Not Responding), diuji di VM Windows ARM64. QA 135 PASS · 0 FAIL · 0 WARN · 0 SKIP; S2.8.
- Permintaan 59 (25 Nov 2026) — audit P57/P58 agen lain: menu bar kini menyatu dengan title bar jendela native macOS (title bar transparan full-size, metrik traffic light, drag/zoom); CODE_INDEX + banner diperbaiki. QA 134 PASS · 0 FAIL · 0 WARN · 0 SKIP; S2.7.
- Permintaan 57 (25 Nov 2026) — Menu Bar 2-Row ECAD: Open Project & Save (ikon SVG folder/disket + dirty dot) + Undo/Redo + ERC..Help (`?`) di Row 1 menyatu dengan kontrol jendela macOS/Windows (`simide_desktop.py`); logo SimIDE tetap di Row 2 samping Canvas; `R30.6` PASS (**132 PASS**, `?v=20261125l_menubar_2row`, `docs/CODE_INDEX.md` rebuilt via `build_code_index.js`).
- Permintaan 56 (25 Nov 2026) — halaman sub-assembly = halaman biasa (kertas, nomor proyek P.4/P.5 groundtank, judul, PDF tree). QA 131 PASS · 0 FAIL · 0 WARN · 0 SKIP; R30.5.
- Permintaan 55 (25 Nov 2026) — konduktor pin berlabel segaris melalui label (0 di bawah label); backlog bridge 128 (app tidak termuat setengah). QA 130 PASS · 0 FAIL · 0 WARN · 0 SKIP; bridge 51/51.
- Permintaan 54 (25 Nov 2026) — label interruption point jadi penghalang router; label tidak menimpa device; Auto-Arrange hanya halaman aktif + stabil setelah Fit. Sisa P54-RES di roadmap. QA 130 PASS · 0 FAIL · 0 WARN · 0 SKIP; R30.4.
- Permintaan 53 (25 Nov 2026) — Lock route konduktor (popup konduktor + gembok di kanvas), Auto-Arrange mempertahankan rute + part ujungnya; rute manual & kunci tersimpan di diagram.json. QA 129 PASS · 0 FAIL · 0 WARN · 0 SKIP; R30.3.
- Permintaan 52 (25 Nov 2026) — routing konduktor IEC (grid 4 mm, kanal, fan-in, jog, perbaikan jarak, ruang per celah) + Conductor Style (IEC/Custom, menu ⋮, `diagram.json`) + kanvas = palet print. Main Circuit groundtank: 0 rapat/bertumpuk/4 arah/menembus. QA 128 PASS · 0 FAIL · 0 WARN · 0 SKIP; R30.2.
- Permintaan 51 (25 Nov 2026) — folder proyek hanya file user: default `SimIDE/projects` (datar), `server_workspace/` + `exports_pdf/` + `logs_sim/` di dalam proyek (Drive: dipindah, arsip `_prev_20261125f_*`), proyek lama tetap terbuka, Recent tanpa folder hilang, uji tidak menyentuh `~/.simide`; Auto-Arrange skematik: koridor dilebarkan sesuai jumlah kabel + Fit bingkai (regresi P49/P50: kabel menembus -B2). QA 127 PASS · 0 FAIL · 0 WARN · 0 SKIP; bridge 50/50; R30.1.
- Permintaan 50 (25 Nov 2026) — aturan teks simbol skematik: kotak dari teks, gambar part diukur & dipaskan, tidak ada teks bertumpuk (0/179); aturan di skill (aturan 13) + `docs/CAD_LAYOUT_AND_SUBASSEMBLY.md`; QA R29.3; QA 126/0/0/0. Drive `_prev_20261125d_*`.
- Permintaan 49 (25 Nov 2026) — teks IEC/ISO 3098 (3,5/2,5/min 1,8 mm) + grid simbol 4 mm + cek muat halaman; 41 gambar part offline (38 `@wokwi/elements` MIT + 3 buatan SimIDE, disetujui user: "Approve and sync"); tabel pin = Wokwi; Help = part library (77 part, sinkron otomatis). Drive `_prev_20261125d_*`.
- Permintaan 48 (25 Nov 2026) — audit: QA aktual 122/1 (CODE_INDEX basi) di balik banner 123; perbaikan bridge proyek eksternal (simpan ke folder proyek aktif, Open hanya folder proyek SimIDE); Properties viewport (⚙ / klik kanan) + UX-1; warna latar halaman (kanvas/PDF/cetak) + title block ikut Paper look. QA 124 PASS · 0 FAIL · 0 WARN · 0 SKIP (74,5 dtk; tick median 10 ms); bridge 49/49. Drive `_prev_20261125c_*`.
- Permintaan 46 (24 Nov 2026) — **External Project Folder (`A-PROJ`)** & **Halaman Help ala Wokwi**: dukungan folder proyek mandiri di luar SimIDE (`simide_bridge.py`, `simide_desktop.py`, `#projectManagerModal`), halaman Help 2-kolom offline 8 bab + referensi `.json`/`.ini`/`.toml`, bundel `simide_studio.html` dibangun ulang (`?v=20261125b_hw_docs_full59`), `tests/test_bridge.py` 48/48 OK, +QA `R28.1` PASS di Chromium headless (**123 PASS · 0 FAIL · 0 WARN · 0 SKIP**).
- Permintaan 45 (24 Nov 2026) — **Paket A5 (Universal Bridge)** & pengetatan QA: seluruh konstanta Groundtank dipindahkan dari `simide_bridge.py` ke `assets/examples/groundtank/cluster_profile.json` via `load_cluster_profile()` (netral kosong bila absen), `S2.6` diketatkan, `S5.9` & `R27.1`–`R27.3` diperkuat, `tests/test_bridge.py` ditambah `TestClusterProfileUniversalA5` (47/47 OK), dan `SIMIDE_ROADMAP_RESUME.md` diperbarui (`A5` DONE). QA Gate v2: **121 PASS · 0 FAIL · 0 WARN · 0 SKIP** (`20261124d_conn_hl_layout`).
- Permintaan 44 (24 Nov 2026) — Penambahan QA test `S2.6` (Universal Bridge), `S5.9` (Protokol `SIMIDE_ROADMAP_RESUME.md`), `R27.1` (Cursor-Centered Zoom Sizer + Transform Plane), `R27.2` (Wire Router 0 NaN & `pointer-events: stroke`), dan `R27.3` (Sub-Assembly Drill-Down & sinkronisasi pin ke part induk) di `run_full_simide_qa.js` dan `qa/simide_runtime_suites.js`. `R27.1`–`R27.3` terverifikasi PASS di Chromium headless; status QA Gate v2: **121 PASS · 0 FAIL · 0 WARN · 0 SKIP** (`20261124d_conn_hl_layout`).
- Permintaan 43 (24 Nov 2026) — Penurunan `#schemBottomFloatingBar` rata bawah kanvas (`bottom: 6px`), pembatasan tinggi dinamis `#floatingThreeDotMenu` agar tidak memotong bar Pages, penambahan toggle **Connection Highlight** (`#menuBtnConnectionHighlight`, persisten di `localStorage`) untuk menyorot kabel/part terkait beserta endpoint-nya saat dipilih, serta penambahan uji QA runtime `R26.1` (Permintaan 41–43). Cache-buster `20261124d_conn_hl_layout`.
- Permintaan 42 (24 Nov 2026) — **ERC Focus Highlight** (`src/01`, `03b`, `03c`, `03e`, `03g`): klik pesan Check run (`[E]`/`[W]`/`[I]`) atau kartu `[ERR]` open-circuit menyorot pin target (pulsing ring + badge), kabel terkait (glow severity + pill kode ERC), dan part ujungnya sambil meredupkan kabel & part tidak terkait (termasuk perbaikan `simideErcPinMatches` mengekstrak `.name` dari objek `resolveCanonicalPinForPart`). Cache-buster `20261124c_erc_pin_match`.
- Permintaan 41 (24 Nov 2026) — Perbaikan badge ERC toolbar (`#btnLiveErcCheck`) di `src/03e_canvas_erc_crossprobe.js` memisahkan `faultCount` vs `warnCount` sehingga 0 fault + warning tampil kuning/amber `⚠️ ERC: N Warnings`. Cache-buster `20261124a_erc_warn_badge`.
- Permintaan 40 (23 Nov 2026) — Proteksi hapus halaman turunan Wiring (`isWiringDerivedSchematicPart`, `getWiringDerivedPartsOnPage`, `canDeleteSchematicPage`, `deleteSchematicPage` di `src/02` + status tombol `🗑️` nonaktif di `03h` & `05`, tanpa tombol regenerasi ulang) dan penambahan aksi `🖼️ + Add viewport` (`add-viewport`) pada menu `⋮` setiap baris halaman Schematic Tree (`src/03h`). Cache-buster `20261123b_page_guard_vp`, bundel + `CODE_INDEX.md` dibangun ulang, uji unit proteksi lulus, +QA `R25.2` (dan `R25.1` diperbarui ke 10 aksi). Drive `_prev_20261123b_*`.
- Permintaan 39 (23 Nov 2026) — Revisi UX bertahap bagian 1–3: tab sidebar baru `Pages`, pemisahan sub-tab `Schematic Tree` | `Page Navigator` (`switchPagesSubTab`), dan menu tiga titik `⋮` di setiap baris page Schematic Tree berisi seluruh 9 aksi Page Navigator (`03h`). Cache-buster `20261123a_pages_tab`, bundel + `CODE_INDEX.md` dibangun ulang, +QA `R25.1`.
- Permintaan 38 (22 Nov 2026) — bingkai halaman: geser + resize proporsional (`frameAdjust`), Fit / Reset; kertas, bingkai, title block dan ukuran teks seragam di cetakan (teks anotatif), hanya gambar yang berubah ukuran; title block A2 kembali 180 mm. QA 113/0/0/0; Node +2; R24.1. Commit `906bb96`+; Drive `_prev_20261122d_*`.
- Permintaan 37 (22 Nov 2026) — part kosong di mode Wiring (38 part sub-assembly): gambar SVG offline pushbutton/LED/buzzer/resistor/relay; pratinjau disetujui user ("Setuju, sinkron"); QA 112/0/0/0. Drive `_prev_20261122c_*`.
- Permintaan 36 (22 Nov 2026) — tombol Save + Ctrl/Cmd+S + penanda Saved / Save • / Read-only; QA 110/0/0/0. Drive `_prev_20261122b_*`.
- Permintaan 35 (22 Nov 2026) — Paket A: halaman = sheet (src/03j), persistensi aman (rev/.bak/409), migrasi layout → halaman, kertas per halaman, viewport Wiring, Pages | Wiring, Paper Layout dihapus. A0–A4 + UI DONE (A5 belum); QA 109/0/0/0; bridge 44; Node 7 baru. Drive `_prev_20261122a_*`.
- Permintaan 34 (21 Nov 2026) — banner laporan QA + Bab 1/Bab 3 log diperbarui; cek QA statis S5.7 + S5.8 (terbukti menangkap dokumen lama); aturan skill §5.4. QA 101/0/0/0. Drive `_prev_20261121i_*`.
- Permintaan 33 (21 Nov 2026) — popup Title block properties dua kolom (Attribute | Value); tombol Properties, klik ganda title block, dari editor; nilai hanya di popup. 4 task DONE; QA 99/0/0/0. Drive `_prev_20261121h_*`.
- Permintaan 32 (21 Nov 2026) — pustaka template title block global (`assets/title_blocks`, `/sim/title_blocks`) + filter Pick All/Rect/Text/Attr + klik lagi = item di bawahnya; R10.1 diperkuat. 5 task DONE; QA 96/0/0/0; bridge 38. Drive `_prev_20261121g_*`.
- Permintaan 31 (21 Nov 2026) — editor title block (`src/03i`): template proyek mm (rect/teks/atribut + alignment, atribut sendiri), satu penggambar untuk bingkai, Paper Layout dan PDF, editor dialog; bridge `_sanitize_title_block_template`. 4 task DONE; QA 94/0/0/0; Node 8 baru, bridge 36. Drive `_prev_20261121f_*`.
- Permintaan 30 (21 Nov 2026) — Fase 1B Halaman = Lembar: title block satu sumber (src/03g, bridge `_sanitize_title_block`), PDF / cetak / layout langsung dari halaman tanpa layout (`fitFrame`, margin 5 mm), default sampel dihapus (S2.4). 5 task DONE; QA 89/0/0/0; Node 11+9+21+16+31, bridge 34. Drive `_prev_20261121e_*`. Diperiksa ulang P29 sebelum mulai.
- Permintaan 29 (21 Nov 2026) — Schematic Tree T1–T3 (`src/03h`, bridge `_sanitize_schematic_tree`): tree project > grup > node > halaman, grup + drag & drop, nomor halaman se-project, PDF/BOM per scope dengan bookmark bertingkat. 6 task DONE; QA 82/0/0/0; Node 9+21+7+16+31, bridge 32. Drive `_prev_20261121d_*`. Catatan: tidak ada konduktor lintas node, jadi "xref lintas node" = penomoran se-project.
- Permintaan 28 (21 Nov 2026) — protokol lanjut kerja (`CLAUDE.md`, `AGENTS.md`, checkpoint ini, QA S5.6) + Fase 1 halaman ala EPLAN (`src/03g`: bingkai, `/halaman.kolom`, lompat ke pasangan, PageUp/PageDown, navigator halaman, pesan Check run bisa diklik, viewport dikunci ke halaman, PDF semua halaman). 7 task DONE; QA 74/0/0/0; commit `68ac517` + `e3069dc`; Drive `_prev_20261121a_*` + `_prev_20261121b_*` (sha256 terverifikasi). Saat terputus di task 6 (batas pemakaian), task 6 diperiksa ulang dulu sebelum lanjut. Berikutnya (menunggu user): Fase 2 — representasi device (opsi A) + contact image.
- Permintaan 27 (20 Nov 2026) — state machine model diselaraskan dengan firmware; QA 67/0/0/0; commit `2ee2ef4`; Drive `_prev_20261120g_*`.

## Checkpoint Batch 52 (historis) (`20261125b_hw_docs_full59`, 2026-11-25 00:55 UTC)
- **Versi Rilis Aktif:** `v=20261125b_hw_docs_full59` (`simide_studio.html`: `2,949,268 bytes`, `sha256=ebd27bcde372`).
- **Status QA:** **123 PASS · 0 FAIL · 0 WARN · 0 SKIP** (`R28.2` Supported Hardware Catalog & Part Reference Docs PASS di Chromium headless).
- **File Diperbarui & Disinkronkan ke Drive:** `simide_studio_modular.html`, `simide_studio.html`, `src/03d_canvas_component_popovers.js`, `src/05_project_tree_and_node_bundle.js`, `qa/simide_runtime_suites.js`, `docs/CODE_INDEX.md`, `docs/QA_AUDIT_REPORT.md`, `SIMIDE_ROADMAP_RESUME.md`, `docs/SIMIDE_TASK_PROGRESS.md`, `docs/SIMIDE_CONVERSATION_AND_CONTEXT_LOG.md`, `SIMIDE_WORK_CHECKPOINT.md`.

- **Pembaruan Checkpoint (`20261125b_hw_docs_full59`, 2026-11-25 01:00 UTC):** `simide_studio.html` (`2,972,640 bytes`, `sha256=22bdc0742439`) dengan cakupan **59/59** Part Reference Docs + contoh `.ino` khusus (0 fallback, **123 PASS · 0 FAIL · 0 WARN · 0 SKIP**).

## Checkpoint Batch 63 / Permintaan 58 (`v=20261125m_os_native_titlebar`, 2026-11-25)
- **Status:** Selesai & tersinkron ke Google Drive.
- **Versi Bundel:** `v=20261125m_os_native_titlebar` (`sha256=8c0b4bc721eb`, 19 modul, 51.245 baris).
- **QA:** **133 PASS · 0 FAIL · 0 WARN · 0 SKIP** (`R30.7` lulus live Chromium, 0 severe errors).
- **Arsip Drive:** 10 berkas lama dipindah ke `logs_sim_archive/_prev_20261125m_*`.

- **5 Des 2026 — P147 CLEAN-4 pilot DONE:** `tools/build_esm_modules.py`, `src/modules/trace_bus.mjs` → `src/04a_esm_modules.gen.js`, QA S5.23, lint/typecheck untuk `.mjs`; QA 192/192 (`?v=20261205f_clean4`), Drive tag `20261205f`. Berikutnya: CLEAN-3b / CLEAN-4b / CLEAN-5 `PENDING APPROVAL`.

- **5 Des 2026 — P148 IN PROGRESS:** CLEAN-3b (sisa fungsi >300 baris) → CLEAN-4b (ESM lain + ratchet window.X) → CLEAN-5 bersyarat. Mulai CLEAN-3b.
- **5 Des 2026 — P148 CLEAN-3b + CLEAN-4b DONE:** QA 192/192 (`?v=20261205g_clean4b`), keluaran identik (dua bridge + token). Drive tag `20261205h`. Berikutnya: CLEAN-5 `IN PROGRESS`.
- **5 Des 2026 — P150 DONE:** CLEAN-6b tahap 1 (3 modul inti murni), `?v=20261205k_clean6b`. Berikutnya: CLEAN-6b tahap 2 (firmware_pin_usage, scenario_runner, schematic_pages, design_export, trace_bus).
- **5 Des 2026 — P151 DONE:** CLEAN-6b tahap 2 (5 modul inti murni), sinkron otomatis skill pribadi, `?v=20261205l_clean6b2`. Berikutnya: CLEAN-6b pada file `src/` lama saat disentuh; CLEAN-5b masih PENDING APPROVAL.
- **5 Des 2026 — P152 DONE:** skill `clean-code`, 6 celah clean code di roadmap (Rev 116), `?v=20261205m_cleancode`. Tidak ada task IN PROGRESS; CLEAN-5b/7/8/9/10 menunggu persetujuan.
- **5 Des 2026 — P153 DONE:** SKILL-SYNC opsi A + C (antrean unggah claude.ai, prosedur Chrome), `?v=20261205n_skillsync`. Run pertama unggah C belum (27 skill di antrean, perlu "ya" user).
- **5 Des 2026 — P149 DONE:** CLEAN-6 aturan clean code (keterbacaan), pemecahan mekanis dikembalikan, contoh konsep `trace_bus`; `?v=20261205j_clean6`. Berikutnya: CLEAN-6b bertahap, CLEAN-5b `PENDING APPROVAL`.
- **5 Des 2026 — P148 DONE:** CLEAN-3b, CLEAN-4b, CLEAN-5 tahap 1. QA 194/194 (`?v=20261205h_clean5`), Drive tag `20261205i`. Usulan berikutnya: CLEAN-5b `PENDING APPROVAL`. Tidak ada task IN PROGRESS.
