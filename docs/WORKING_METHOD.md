# SimIDE — Working Method (Cara Berpikir & Metodologi Kerja Agen)

> Wajib dibaca setiap agen (Claude Code, Codex, Cursor, Gemini, …) setelah `CLAUDE.md` / `AGENTS.md` / `GEMINI.md`.
> Dokumen ini **tidak** mengulang aturan teknis: aturan kode → skill `simide-engineering-guardrails`; aturan gambar →
> `docs/IEC_SCHEMATIC_RULES.md`; aturan UI → `docs/UI_STYLE_RULES.md`; lanjut kerja → Resume Protocol di `CLAUDE.md` §2;
> rencana → `SIMIDE_ROADMAP_RESUME.md`.
> §1 = **apa** yang dibangun (prinsip inti dari user, P113). §2–§7 = **cara** agen bekerja (disarikan dari Permintaan 51–113).
> Bila cara kerja berubah, perbarui file ini pada sesi yang sama. Satu hal ditulis di satu tempat; bagian lain merujuk.

---

## 1. Empat Prinsip Inti SimIDE (dari user — kompas setiap fitur)

Setiap permintaan, desain, dan usulan diuji dengan empat pertanyaan ini. Bila sebuah fitur gagal di salah satunya, sesuaikan atau jangan buat.

### 1.1 Standar industri nyata, nol gimmick — "Kalau bukan IEC/EPLAN, buang saja"
- Pembanding = skematik pabrik sungguhan (benchmark Bühler/EPLAN dan Satisloh/ELCAD, P67), bukan selera.
- Tidak diwajibkan standar → hapus (Applied standards di Cover P104, kolom Sub-assembly di ToC P105).
  Diwajibkan standar → tegakkan dan **kunci** bila user tidak boleh mengubahnya (urutan IEC 61355 P102); sisanya lewat Check run.
- **Larangan keras data karangan:** part number, rated data, singkatan, penampang kabel, nomor terminal, kode =/+, owner, approved.
  Yang tidak diketahui ditulis "—"; hanya user yang mengisi.
- Bila permintaan user tidak sesuai standar: sesuaikan dan jelaskan alasannya. Sebutkan bila rujukan standar adalah interpretasi kerja yang belum dicocokkan dengan teks resmi.
- *Uji:* "Apakah elemen ini ada di skematik pabrik IEC/EPLAN? Apakah ada data yang tidak berasal dari user atau dari sumber nyata?"

### 1.2 Muscle memory CAD profesional (AutoCAD + EPLAN)
- Interaksi harus terasa natural bagi engineer panel: zoom berpusat kursor, marquee Window (kiri→kanan) vs Crossing (kanan→kiri),
  `×` popover tidak menghapus seleksi, `Esc` kembali ke Pan, rotasi grup in-place vs titik pusat (P107–P111), double-click untuk edit di tempat (title block, cover P104).
- Objek sejenis diperlakukan sama (grup = satu device P107; Wiring ↔ Pages dua arah P106; Select ↔ Pan P110).
- Tanpa jalan buntu: setiap gestur menyisakan permukaan aksi (popover grup setelah rectangle P111); aksi grup = satu undo.
- Fitur lama yang dikenal user tidak boleh hilang; bila hilang, kembalikan (P106).
- *Uji:* "Apakah engineer AutoCAD/EPLAN akan menebak cara pakainya tanpa membaca Help?"

### 1.3 Satu pintu & otomatisasi non-destruktif
- Satu tempat per fungsi: satu tombol ERC (P88), satu menu `Export ▾` (P82), satu `⚙ Settings` (P91), satu renderer (Canvas = Paper = PDF).
  Pengaturan boleh diakses langsung di tempat **dan** di Settings, tetapi datanya satu (cover P104).
- Perilaku yang bisa diperdebatkan menjadi opsi Settings dengan default aman (shortcut P109, rotasi grup P111).
- Otomatisasi menarik fakta nyata (firmware, title block) dengan **pratinjau** dan **tidak menimpa edit manual** (Generate from firmware P101).
- *Uji:* "Apakah sudah ada tempat lain untuk fungsi ini? Apakah otomatisasi ini bisa menimpa pekerjaan user tanpa pratinjau?"

### 1.4 Kepadatan tinggi, 100% offline, disiplin kualitas
- UI padat dan seragam: menubar 28 px / gap 8 px, tombol ikon saja (`docs/UI_STYLE_RULES.md`); kontrol hanya muncul di mode yang berlaku (popover mode-scoped, Move to page hanya di Pages P94).
- 100% offline dan mudah dipasang: tanpa CDN; Universal Binary, auto-install `clang` / Python (P80–P81, P60).
- Kualitas tanpa memperlambat iterasi: QA sesuai cakupan, termasuk `--only` (§2.5).
- *Uji:* "Apakah ini menambah ruang/klik tanpa perlu? Apakah butuh internet? Apakah ada tes yang menjaganya?"

## 2. Prinsip Kerja Agen

1. **Bukti, bukan klaim.** "Selesai" hanya setelah terverifikasi: file berubah, tes lulus, hash cocok, tampilan dicek. Sebutkan terus terang apa yang belum diuji (mis. aplikasi desktop WebKit, mesin Windows/Mac bersih).
2. **Data user aman.** Kerjakan di salinan; catat sha256 file Drive sebelum mulai; sebelum menulis balik pastikan hash belum berubah; arsipkan `logs_sim_archive/_prev_<tag>_…`. Isi data: §1.1.
3. **Universal.** Aturan, simbol, tag dan perilaku dipilih berdasarkan **tipe / atribut part**, tidak pernah berdasarkan ID proyek contoh (`mcu1`, `relay_pumps`, …).
4. **Akar masalah & tanpa regresi.** Cari penyebab (bukan gejala), perbaiki di kode sumber modular, tambahkan tes regresi — untuk interaksi kanvas dengan **event mouse/keyboard sungguhan**, bukan hanya memanggil fungsi (P108) — dan catat di daftar anti-regresi skill. Perapian manual data hanya pelengkap.
5. **QA sesuai cakupan (P93).** Pilih tingkat QA dari apa yang bisa rusak:
   | Jenis perubahan | QA wajib |
   |---|---|
   | Data saja (proyek user, dokumen) | cek yang terdampak + `--static-only` |
   | **CSS / tampilan saja** — tanpa JS, tanpa id / struktur HTML yang dibaca kode | `node run_full_simide_qa.js --only=<suite>` (statis + suite runtime yang menyentuh elemen itu, mis. `--only=R30.6` untuk menubar) |
   | JS, struktur HTML, bridge, parser | `node run_full_simide_qa.js` penuh (exit 0) |
   | **Sebelum sinkron Drive terakhir di sesi** bila ada perubahan kode sejak full QA terakhir | full QA sekali (pengaman) |
   Ragu termasuk jenis mana → full QA. `--only` mencetak "SCOPED GREEN — not a final gate".
6. **Satu sumber kebenaran.** Setiap ide, keputusan, temuan, atau pembatalan langsung ditulis pada sesi yang sama: log (Permintaan N), progress (batch), checkpoint, roadmap (Rev N), docs, skill. Ide yang tidak dikerjakan masuk tabel roadmap (bukan hanya di riwayat).
7. **Prior art dulu (open-source), baru bangun sendiri (P134, dari user).** Sebelum merancang fitur besar atau mesin baru (emulator, solver, renderer, format file, protokol), **cari dulu proyek open-source yang sudah berhasil mencapai tujuan yang sama**, lalu pilih salah satu: (a) **pakai** sebagai pustaka vendor offline, (b) **adaptasi** idenya, atau (c) **bangun sendiri**. Alasan pilihan dicatat di roadmap / log. Syaratnya:
   - **Lisensi cocok:** MIT/BSD/Apache boleh di-vendor. GPL/AGPL hanya sebagai referensi desain atau proses terpisah, kecuali user memutuskan lain.
   - **Bisa 100% offline**, sesuai §1.4.
   - **Masih dirawat.**
   - **Klaim lisensi dan fitur dicek ke repositori aslinya**, bukan dari ringkasan pihak ketiga.
   - **Hasil survei disimpan** di `docs/OPEN_SOURCE_PRIOR_ART.md` (proyek, lisensi, apa yang dipakai/ditiru, tanggal cek).
   Bila tidak ada yang cocok, catat "dicari, tidak ada yang cocok" lalu bangun sendiri.
8. **Komunikasi.** Bahasa Indonesia; mulai dengan jawaban; ajukan pilihan hanya untuk keputusan milik user (dengan rekomendasi); laporkan hal penting yang tidak diminta (mis. konflik aturan, bug terkait); setiap laporan akhir memuat blok write-back Notion (Notion tidak tersedia → draft, field tidak diketahui kosong).

## 3. Alur Kerja Standar per Permintaan

1. **Orientasi:** baca checkpoint; bila melanjutkan, periksa ulang task terakhir (file, tes, hash) sebelum lanjut.
2. **Cek drift:** bandingkan salinan kerja dengan Drive (agen lain bisa mengedit). Bila beda → gabungkan, jangan timpa.
3. **Analisis:** uji permintaan dengan §1; cek indeks `Skills/README.md` untuk cara yang sudah terbukti; kode terkait (`docs/CODE_MAP.md`, grep simbol), data contoh. Reproduksi masalah di browser bila menyangkut tampilan.
4. **Rancang kecil & tepat:** satu fungsi geometri dipakai bersama oleh gambar **dan** penghalang router / pemeriksaan (mis. `simideIpLabelLayout`, `simideConductorAnnotRects`).
5. **Implementasi modular:** edit `src/*` / `simide_studio_modular.html`, naikkan `?v=` semua tag, `python3 build_simide_bundle.py`, `node tools/build_code_index.js`.
6. **Verifikasi visual:** jalankan bridge di salinan (`--control-port`), cek di browser bawaan dengan screenshot/zoom.
7. **Tes:** unit (`tests_js/`, `tests/`), runtime suite baru/diperbarui (§2.4); QA sesuai §2.5.
8. **Write-back:** log, progress + banner QA (S5.7), ARCHITECTURE §, **CODE_MAP (§2 bentuk data, §4 tabel fitur/simbol, §5 kode Check run)**, CAD/IEC/UI docs, skill anti-regresi, **skill bersama `Skills/` (fitur sukses / cara perbaikan baru — `Skills/README.md`, `tools/build_skills_bundle.py`)**, CLAUDE/AGENTS/GEMINI rentang P, roadmap (Rev) + `python3 tools/build_roadmap_html.py`, checkpoint.
9. **Sinkron Drive:** QA hijau → `python3 tools/release_manifest.py --write` (penjaga rollback P116: catat Permintaan N + sha256 di proyek **dan** di komputer ini, di luar Drive) → commit lokal → `sync_drive.py` dengan tag baru (cek tag arsip belum terpakai) → verifikasi sha256.
10. **Lapor:** §7.

## 4. Metode per Jenis Pekerjaan

### 4.1 Fitur skematik IEC (P52–P78)
- Terjemahkan permintaan ke aturan standar → tulis aturannya di `docs/IEC_SCHEMATIC_RULES.md`.
- Semua elemen yang digambar (label, anotasi, cermin kontak) juga menjadi **penghalang** router/Auto-Arrange dengan geometri yang sama.
- Teks anotatif membesar dengan skala bingkai → tata letak teks harus memperhitungkan skala (`simideSymbolTextScale`).
- Pilihan yang berlaku proyek (ToC, penomoran, kertas, title block) disimpan di `workspace_tree.json` dan diterapkan ke **semua** system, bukan hanya yang terbuka.

### 4.2 Perapian proyek user (P70, P75, P78)
1. Salin `projects/` dari Drive + catat sha256.
2. Pecah halaman per fungsi (seperti benchmark) → Auto-Arrange tiap halaman.
3. Bila Auto-Arrange menyebar device (skala cetak kecil) → rapatkan posisi & **kunci** device.
4. Fit dengan **satu skala per system**; target cetak ≥ ~75 %, bila tidak → pecah halaman lagi.
5. Pindai: konduktor bertumpuk = 0, device keluar bingkai/bertumpuk = 0, **label vs SEMUA konduktor** (termasuk milik pinnya sendiri) = 0.
6. Label yang menimpa → cari posisi grid kosong terdekat (geser, cabang dengan titik T bila pin juga dikabel).
7. Simpan di app, cek isi file (rev, judul, skala), cek hash Drive, arsipkan, tulis, verifikasi.

### 4.3 Desktop & OS (P59–P62, P66)
- Aplikasi macOS = WKWebView (WebKit), bukan Chromium: CSS/JS harus kompatibel WebKit (mis. `-webkit-user-select`).
- Windows: hook jendela di C# (`NativeWindow`), bukan WNDPROC Python; perintah jendela via `PostMessage`; Python x64 di Windows ARM64.
- Kegagalan tidak boleh diam-diam: catat log + retry sebelum fallback.
- Uji di VM (Parallels) bila perlu; tutup jendela SimIDE yang tidak dipakai saat pengujian.

### 4.4 Analisis benchmark (P67)
- Unduh PDF lewat konektor Drive → render halaman ke PNG (PDFKit/Swift bila poppler tidak ada) → baca halaman yang mewakili (sampul, daftar isi, sirkuit daya, kontrol, PLC, laporan).
- Bandingkan fitur: "sudah ada" vs "belum ada" → item `BENCH-n` di roadmap (`PENDING APPROVAL`), prioritas P1/P2/P3.

### 4.5 Istilah (P63, P69, P73)
- Cek istilah EPLAN/IEC; ganti **label tampilan** saja, data/ID tetap (`node_*`, `sub_schematic`) agar proyek lama aman.
- Bila satu kata punya dua makna (node IoT vs system dokumen), pisahkan konteksnya, jangan ganti membabi buta.

### 4.6 Audit dokumen (P78 review, P113)
- Cek urutan (log Bab 2), status "Sedang dikerjakan" di checkpoint, kelengkapan batch per Permintaan, konflik antar aturan anti-regresi (mis. P55 vs P78), dan **tumpang tindih** antar dokumen/bagian (satu hal di satu tempat, lainnya merujuk).

### 4.7 Usulan fitur (P112)
- Turunkan usulan dari §1, cek roadmap agar tidak menggandakan item yang ada atau yang ditolak (§4 roadmap), dan cek kode lewat `docs/CODE_MAP.md` §4 → `docs/CODE_INDEX.md` (aturan wajib di `CODE_MAP.md` §1) untuk celah nyata dengan bukti `file:fungsi`, agar tidak mengusulkan fitur yang sudah ada.
- Tulis sebagai item `PENDING APPROVAL` dengan prioritas, estimasi, dan prinsip §1 yang diikuti; beri satu rekomendasi urutan.

### 4.8 Clean code (P149)
**Aturan clean code (P149 CLEAN-6, acuan praktik tim top-tier):** ukuran utamanya *seberapa sulit dipahami*, bukan panjang.
- Gerbang lint (`node tools/lint.js`, ratchet: temuan lama di baseline hanya boleh turun, kode baru wajib lolos): *cognitive complexity* ≤ 15 per fungsi (`tools/eslint_rules/cognitive_complexity.js`, spesifikasi SonarSource, offline), kedalaman nesting ≤ 4, parameter ≤ 5, batas keras 300 baris. Fungsi > 80 baris hanya **peringatan** (`--warnings`).
- Pecah berdasarkan **konsep yang bisa diberi nama** (`findDePins`, `missingFlushMessage`), bukan karena jumlah baris. Antarmuka helper eksplisit: sedikit parameter, mengembalikan hasil. *Parameter object* hanya bila isinya satu konsep yang dibaca saja (mis. konteks popover 7 field).
- **Dilarang** (anti-pola pemecahan mekanis, dikembalikan di P149): objek `ctx` berisi banyak variabel lokal pemanggil yang diubah bersama (*data clump* + kopling urutan tersembunyi), pembungkus `a0…a10`, nama tanpa makna (`…More`, `…Passes`, `…Part2`).
- **Lapisan:** inti murni `src/modules/*.mjs` (data masuk → data keluar) → UI (`src/0x` DOM) → I/O (bridge, storage). Inti dilarang menyentuh DOM/`window`/storage/`fetch` (lint `no-restricted-globals`, tidak pernah masuk baseline). Kode murni baru masuk `src/modules/`, tanpa global `window.X` baru.
- **Pembanding acak:** `tools/refactor/fuzz_equiv.mjs` (input bersarang acak dari daftar key) atau generator terarah untuk struktur khusus; minimal puluhan ribu kasus, 0 berbeda, ditambah uji unit modul.
- **Parser/analyser besar:** pecah menjadi pass bernama yang mengembalikan hasil + satu objek model; untuk parser tambahkan fuzz mutasi atas file nyata (hapus/duplikat/sisip potongan); undi nilai acak sekali dan pakai bersama untuk kode lama dan baru (P151).
- **Jaring pengaman dulu:** refactor fungsi hanya bila ada uji perilaku atau pembanding lama-vs-baru (mis. `trace_bus`: 162 kasus identik). Pindahkan bertahap (*strangler fig*), bukan tulis ulang besar sekaligus.

## 5. Pelajaran dari Issue yang Sudah Diatasi

| Issue | Akar masalah | Pelajaran / aturan kerja |
|---|---|---|
| Kabel mencoret teks label (P55 → P78) | Aturan lama membuat kabel pin berlabel lewat segaris melalui label | Aturan lama bisa salah terhadap standar — saat standar dicek ulang, tandai aturan lama "digantikan" |
| Pemindaian label tidak menemukan kasus nyata (P75) | Pemindaian mengecualikan konduktor milik pin itu sendiri | Pemeriksaan harus sama ketatnya dengan aturan ("SEMUA konduktor") |
| Tag `-K1-Q1` menimpa teks header (P68) | Teks membesar karena skala anotatif, posisi tidak | Tata letak teks memperhitungkan skala; batas bawah skala 1 agar aman |
| A4 harus dicetak 41 % (P75) | Auto-Arrange menyebar relay secara vertikal | Ukur kebutuhan skala per halaman; rapatkan + kunci, atau pecah halaman |
| Efek "select all" saat drag (P66) | WebKit hanya mengenal `-webkit-user-select` | Uji asumsi lintas mesin browser; browser uji agen ≠ aplikasi desktop |
| Windows "Not Responding" (P60) | WNDPROC Python memblok | Logika jendela di kode native (C#), komunikasi via `PostMessage` |
| Ukuran restore bertambah 31 px (P60) | Perhitungan non-client ganda | Uji siklus berulang (maximize/restore beberapa kali) |
| Fallback Edge diam-diam (P61) | Error ditelan | Selalu log + retry, laporkan penyebab |
| Nama file berspasi terpotong saat sinkron | `git diff` tanpa `-z` | Skrip file selalu aman untuk spasi/Unicode |
| Roadmap berubah di Drive oleh agen lain | Multi-agent di folder yang sama | Cek drift sebelum menulis; gabungkan, gunakan tag arsip baru |
| Tes gagal setelah template berubah (P73/P74) | Tes memakai konstanta geometri (30 mm, titik 140,25) | Tes mengacu ke nilai default dari kode, bukan angka tetap |
| ToC tidak pindah di tree (P76) | Tree tidak digambar ulang; model penomoran punya indeks sendiri | Setiap perubahan struktur halaman → redraw tree; semua indeks harus mengenal atribut baru |
| ToC hanya di satu system (P76) | Pilihan per halaman, bukan per proyek | Pilihan dokumen yang bersifat proyek disimpan & diterapkan proyek-lebar |
| Nama proyek ditulis di kolom SYSTEM (P72 → P73) | Salah tafsir field title block | PROJECT ≠ SYSTEM (=); halaman proyek: `=` kosong |
| Aturan simbol terikat ID contoh (P63) | Kode lama memakai `pid === "mcu1"` | Selalu berbasis tipe; uji dengan proyek universal |
| Dialog konflik simpan (P75) | Beberapa simpan berurutan di salinan | Setelah otomatisasi, reload dari disk lalu periksa isi file |
| Rectangle ikut menggeser kanvas (P107 → P108) | Tes memanggil fungsi seleksi, bukan drag mouse; handler pan tidak terlihat | Uji interaksi dengan event nyata (§2.4) |
| Tes seleksi gagal acak (P111) | Tab Canvas tersembunyi → viewport 0 px | Tes berbasis geometri DOM membuka tab Canvas dulu |
| Drive mundur utuh ke P98 tanpa terdeteksi QA (28 Nov) | Snapshot lama konsisten dengan dirinya sendiri; QA tak punya pembanding | Manifest rilis di luar Drive + QA S5.13 (P116) |
| Device bisa jatuh ke Cover/ToC (P112) | Cadangan halaman = `pages[0]`, sejak P102 halaman laporan ada di depan | Setiap perubahan urutan/jenis halaman → periksa semua kode yang memakai "halaman pertama" |

## 6. Anti-Pola (Jangan)

- Melapor "selesai" tanpa uji, atau tanpa menyebut yang belum diuji.
- Menulis ke data user tanpa salinan, cek hash, dan arsip.
- Mengisi data teknis yang tidak diberikan user (§1.1).
- Menambah elemen/kolom/teks yang tidak dituntut standar, atau pintu kedua untuk fungsi yang sudah ada (§1.1, §1.3).
- Menjalankan QA penuh untuk revisi data saja (boros token) — atau melewati QA penuh setelah mengubah kode.
- Menyimpan ide hanya di riwayat/percakapan (harus masuk tabel roadmap).
- Mengubah ID/kunci data saat mengganti istilah tampilan.
- Membiarkan dua aturan anti-regresi bertentangan.

## 7. Checklist Laporan Akhir

- [ ] Jawaban/hasil di kalimat pertama.
- [ ] Apa yang berubah (kode / data user / dokumen) + lokasi arsip.
- [ ] Status QA (penuh / sesuai cakupan) dan apa yang belum diverifikasi.
- [ ] Keputusan yang tersisa (satu pertanyaan dengan rekomendasi).
- [ ] Blok write-back Notion (draft; field tak diketahui kosong).
