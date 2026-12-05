# SimIDE — Aturan Teknik Skematik IEC (wajib, berlaku untuk semua agen)

> Satu sumber untuk **semua aturan gambar skematik IEC yang sudah diterapkan di SimIDE** (Permintaan 49–78, 25–27 Nov 2026).
> Setiap perubahan kode skematik, data proyek contoh, atau perapian proyek user **wajib** mematuhi dokumen ini.
> Bila aturan diubah: perbarui file ini + `docs/CAD_LAYOUT_AND_SUBASSEMBLY.md` + skill anti-regresi pada sesi yang sama.
> Catatan: rujukan standar di bawah adalah interpretasi kerja tim (belum dicocokkan pasal-per-pasal dengan teks standar resmi).

Standar acuan: IEC 61082-1 (dokumen teknik listrik), IEC 60617 (simbol), IEC 81346-1/-2 (penandaan & kode huruf),
IEC 61355-1 (klasifikasi dokumen), ISO 7200 (title block), ISO 3098 (huruf), IEC 60445 / IEC 60947-4-1 (penandaan terminal),
IEC 60757 (kode warna). Benchmark: EPLAN (Bühler SYRUS 1100) dan ELCAD (Satisloh 1500-X), lihat P67.

---

## 1. Halaman & Kertas

| # | Aturan | Kode / QA |
|---|---|---|
| 1.1 | Kertas default proyek **A4 landscape** (`workspace_tree.json` `sheet_format`); ukuran per halaman hanya bila perlu. | P75, `src/03j` |
| 1.2 | **Satu halaman = satu fungsi** (gaya benchmark): mis. Power supply, Controller, Sensors & switches, Pump outputs, Communication. Halaman padat dipecah, bukan dicetak sangat kecil. | P70, P75 |
| 1.3 | **Satu skala gambar per system** untuk semua halamannya (ukuran simbol sama di tiap halaman). `simideFitFrameToContent(pageId, { scale })`; Fit menghitung device + label + cermin kontak. | P70, R31.3 |
| 1.4 | Skala cetak serendah mungkin di bawah 100 %; bila < ~75 % → pecah halaman / rapatkan device. | P75 |
| 1.5 | Bingkai halaman berkolom/baris (zona 5 mm); referensi lokasi `/halaman.kolom`. (ISO 5457 margin jilid 20 mm = usulan FU-7.) | P35, `src/03g` |
| 1.6 | Halaman sub-assembly = halaman biasa (kertas, bingkai, title block, nomor). | P56, R30.5 |

## 2. Daftar Isi (Table of Contents) & Penomoran

| # | Aturan | Kode / QA |
|---|---|---|
| 2.1 | Daftar isi adalah **halaman laporan** (`schemPages[i].kind = "toc"`), tabelnya dibangkitkan dari daftar halaman setiap kali digambar. | P68 |
| 2.2 | Pilihan berlaku **untuk seluruh proyek** (`projectTree.toc_mode`): **This system only** → setiap system punya ToC sebagai halaman pertamanya; **Whole project** → satu ToC di level proyek ("PROJECT documents", di atas semua system). | P76, `simideApplyTocMode` |
| 2.3 | Judul ToC menyebut cakupannya: `Table of contents — system =<nama>` / `— project <nama>` (IEC 61355: dokumen milik satu objek). | P71 |
| 2.4 | **Penomoran mengikuti mode ToC** (IEC 61355: lembar dinomori per dokumen): per system → mulai dari 1 di tiap system; proyek → 1..N. | P77 |
| 2.5 | Halaman level proyek (ToC proyek) dinomori paling awal dan tidak dihitung di bawah system mana pun. | P72, tests_js tree |
| 2.6 | Judul halaman sub-assembly ditampilkan apa adanya; judul bawaan ("Page n — …") diganti nama sub-assembly. | P56, P76 |

| 2.7 | **Halaman laporan** (BENCH-12, P96): Parts list, Terminal diagram & Cable list (P97) = halaman `kind` `partslist` / `terminals` / `cables`, tabel dibangkitkan dari device system (termasuk isi sub-assembly, tag berawalan induk); halaman lanjutan otomatis "(n/m)"; data pabrikan/nomor part hanya dari atribut part (tidak dikarang). | P96, R31.4 |

| 2.8 | **Singkatan** (P98): singkatan yang tidak umum dijelaskan di dokumen — halaman **List of abbreviations** (dari field Abbreviation device + daftar proyek di ⚙ Settings, diisi user); singkatan huruf besar di label device yang belum dijelaskan → ERC-ABR-001 (singkatan listrik umum dikecualikan). | P98, R31.6 |

| 2.9 | **PLC I/O overview** (BENCH-9, P101): halaman laporan `iolist` — pin MCU yang dipakai firmware / dikabel: jenis I/O, simbol firmware, device lapangan, halaman. | P101, R31.7 |

| 2.11 | **Cover sheet** (BENCH-1, P103): halaman pertama — data proyek (title block), rated data (diisi user, "—" bila kosong; double-click di cover atau ⚙ Settings › Cover page, P104), kode warna IEC 60757 yang dipakai + arti IEC 60445 (GNYE = PE, BU = netral). | P103, R31.9 |
| 2.12 | **Kolom daftar isi** (P105): Page, Description; ToC seluruh proyek menambah **Structure (=)** (`=System`, IEC 81346). Tidak ada kolom "Sub-assembly" (bukan kolom IEC 61355). | P105, R31.11 |
| 2.10 | **Urutan dokumen tetap** (P102): depan Cover sheet → ToC → List of abbreviations; tengah halaman skematik; belakang PLC I/O overview → Terminal diagram → Cable list → Parts list. Halaman sub-assembly termasuk bagian tengah (dinomori sebelum laporan belakang, P104). Halaman laporan tidak bisa digeser user; halaman skematik tetap di antara depan dan belakang. | P102, R31.8 |

## 3. Title Block (ISO 7200 / EPLAN)

| # | Aturan | Kode / QA |
|---|---|---|
| 3.1 | Kolom wajib: OWNER/COMPANY, PROJECT, PROJECT/DOC. NO., TITLE (page description), DOCUMENT TYPE, SYSTEM (=), LOCATION (+), CREATED, APPROVED, DATE, REV, LANG, FORMAT, PAGE x/N. | P73 |
| 3.2 | **PROJECT ≠ SYSTEM (=)**: PROJECT = deskripsi proyek; SYSTEM (=) = objek/system. Halaman level proyek: SYSTEM (=) **kosong**. | P73 |
| 3.3 | **LOCATION (+)** = tempat pemasangan isi halaman (IEC 81346 aspek lokasi), mis. `+CP1` (panel kontrol 1), `+K1.B1` (lemari K1 bagian B1), `+FIELD`, `+TANK`. Diisi user; agen tidak mengarang. | P73/P78 |
| 3.4 | DOCUMENT TYPE otomatis: "Circuit diagram" / "Table of contents" / "Parts list" / "Terminal diagram" / "Cable list" / "List of abbreviations" / "PLC overview" / "Cover sheet". | P73 |
| 3.5 | Template strip **A4 landscape 287 × 20 mm** (`simideStripTitleBlockTemplate`, `fit:"width"` = selebar baris bawah bingkai); template ringkas 180 × 32 mm tetap tersedia (pustaka `assets/title_blocks/`). | P74 |
| 3.6 | Tinggi huruf ISO 3098: label ≥ 1,8 mm, isi ≥ 2,5 mm, judul & nomor dokumen 3,5 mm. | P74, tests_js |

## 4. Teks & Simbol

| # | Aturan | Kode / QA |
|---|---|---|
| 4.1 | Simbol di **grid 4 mm**; tag device 3,5 mm, nama pin / label 2,5 mm, teks lain ≥ 1,8 mm. | P49 |
| 4.2 | Teks simbol tidak menimpa teks lain / gambar part, semua di dalam kotak simbol; header memperhitungkan skala teks halaman (tag panjang tidak menimpa family, family dipendekkan "…"). | P50, P68, R29.3 |
| 4.3 | Teks dibaca dari **bawah atau kanan** saja (0° / 90°), tidak pernah terbalik. | P67 |
| 4.4 | Status runtime tidak digambar di simbol IEC. | P49 |
| 4.5 | Kontaktor (IEC 60617): koil A1/A2 + kontak utama 1-2/3-4/5-6 + bantu 13-14 (NO) / 21-22 (NC) dengan garis mekanis; nomor terminal tampil `13/14/21/22` (IEC 60947-4-1). | P63 |
| 4.5b | **Teks fungsi** di atas device (miring, ≥ 1,8 mm) dan **garis mekanis** putus-putus (IEC 60617) antar device satu halaman — diisi user (popover) atau diusulkan dari firmware (Generate from firmware, dengan pratinjau); obstacle Auto-Arrange (BENCH-10). | P101, R31.7 |
| 4.6 | Aturan simbol & tag dipilih berdasarkan **tipe part**, tidak pernah berdasarkan ID contoh. | P63, IEC-SA5 |

## 5. Penandaan Device (IEC 81346)

| # | Aturan | Kode / QA |
|---|---|---|
| 5.1 | Huruf kode **wajib** kelas IEC 81346-2 jenis device (relai -K, kontaktor -Q, terminal -X, sensor -B, sakelar -S, indikator -P, catu daya -G, motor -M, modul -U, assembly -A …); tag salah ditolak, huruf besar. | P63, ERC-TAG-002 |
| 5.2 | Device di dalam sub-assembly **otomatis** diberi awalan induk: `-K1-Q1`; tag `=` (fungsi) / `+` (lokasi) absolut. Tag disimpan lokal. | P63, R30.8 |
| 5.3 | Simbol induk sub-assembly: kotak struktur titik-strip + rujukan `→ /N`; terminal antarmuka di dalam: `↑ <tag induk> /M`. | P63 |
| 5.4 | Pin induk = terminal antarmuka di dalam; selisih dilaporkan ERC-SUB-001. Nomor strip dari `attrs.strip` (`X2-…` → `-X2`). | P63 |
| 5.5 | Istilah dokumen: **System (=)** (bukan "Node"); "node" hanya untuk simulasi IoT. | P69 |

## 6. Konduktor (IEC 60617 / 61082)

| # | Aturan | Kode / QA |
|---|---|---|
| 6.1 | Preset IEC: silang tanpa sambungan digambar polos (tanpa hop), sambungan hanya cabang **T dengan titik ●**, tanpa sambungan 4 arah, satu warna konduktor (hitam di kertas). | P52, R30.2 |
| 6.2 | Kabel keluar tegak lurus dari pin, jarak antar net ≥ Wire-to-Wire Spacing, jarak ke device ≥ Wire-to-Part Clearance; dua net berbeda **tidak pernah** bertumpuk. | P52, R30.2 |
| 6.3 | Rute terkunci (🔒) dipertahankan Auto-Arrange. | P53, R30.3 |
| 6.4 | Data konduktor (penampang / tipe / kode warna IEC 60757) ditumpuk di samping segmen terpanjang; catatan konduktor bawaan di atas title block. | P68 |
| 6.5 | Terminal inline `-X10:47` = lingkaran terminal + tag + nomor; nomor ganda → ERC-TRM-001. | P68 |
| 6.7 | **Kabel -W** (IEC 81346-2 kelas W, gaya EPLAN): definisi kabel (tag, tipe, jumlah core, shield, panjang) diisi user; garis definisi putus-putus lurus tegak lurus memotong semua konduktor kabel di halaman itu, titik di persilangan, core di samping konduktor, tag + tipe (+ "SH") di ujung garis, shield = outline putus-putus. Core lebih banyak dari kabel / core ganda / kabel tak terdefinisi → ERC-CBL-001/002/003. | P97, R31.5 |
| 6.6 | Auto-Arrange memberi ruang untuk anotasi konduktor (opsi ⋮ "Reserve space for conductor annotations"). | P69 |

## 7. Label Interruption Point (Titik Putus, IEC 61082-1)

| # | Aturan | Kode / QA |
|---|---|---|
| 7.1 | Isi wajib: **tag tujuan:terminal + /halaman.kolom** (mis. `-G3:VIN_PLUS /6.4`). | P54 |
| 7.1b | Label yang menuju pin MCU menampilkan jenis I/O dari firmware (DI/DO/AI/AO/bus): `-U1:22 DO /3.4` (alamat I/O terdistribusi gaya EPLAN, BENCH-9). | P101 |
| 7.2 | Bentuk bebas (Conductor Style): bingkai flag, panah + teks, atau teks saja; lead-out 0–8 × 4 mm. | P64, R30.9 |
| 7.3 | Label boleh **digeser** (konduktor dari pin dirutekan ortogonal ke label) dan **diputar 0°/90°**. | P65, P67, R30.10 |
| 7.4 | **Panah** mengikuti arah ujung konduktor, bukan arah teks. | P67 |
| 7.5 | **Label tidak boleh menimpa konduktor mana pun** (termasuk konduktor pin itu sendiri) dan tidak menimpa device / label lain. | P54, P75, P78 |
| 7.6 | Pin yang punya label **dan** konduktor di halaman yang sama → label menjadi **cabang**: titik sambungan T (●) satu langkah dari pin, naik/turun satu grid, label di samping konduktor (gaya EPLAN). | P78 |
| 7.7 | Label adalah penghalang router & Auto-Arrange (konduktor lain tidak lewat di bawahnya). | P54 |
| 7.8 | Perapian: setelah Auto-Arrange, pindai label vs **semua** konduktor; label yang masih menimpa digeser ke posisi grid kosong terdekat (algoritma P75/P78; tombol "Tidy labels" = usulan FU-9). | P75, P78 |

## 8. Cermin Kontak (Contact Mirror)

| # | Aturan | Kode / QA |
|---|---|---|
| 8.1 | Di bawah relai/kontaktor (di samping bila ada pin bawah): tiap kontak NO/NC + nomor terminal + tag & /halaman.kolom tujuan; penghalang Auto-Arrange. | P68, R31.1 |

## 9. Check Run Terkait IEC

`ERC-TAG-001` tag ganda · `ERC-TAG-002` huruf kode salah · `ERC-SUB-001` antarmuka sub-assembly · `ERC-TRM-001` terminal inline ganda · `ERC-CBL-001/002/003` kabel -W (core kurang / core ganda / kabel tak terdefinisi) · `ERC-ABR-001` singkatan belum dijelaskan.

## 10. Prosedur Perapian Proyek User (wajib)

1. Kerjakan di **salinan** data `projects/`; catat sha256 file Drive sebelum mulai.
2. Pecah halaman per fungsi → Auto-Arrange tiap halaman → rapatkan & kunci device bila perlu → Fit dengan skala seragam per system.
3. Pindai: konduktor bertumpuk = 0, device di luar bingkai/bertumpuk = 0, **label menimpa konduktor = 0** (aturan 7.5).
4. Cek sha256 Drive belum berubah → arsipkan `logs_sim_archive/_prev_<tag>_projects__*` → tulis → verifikasi.
5. Jangan mengarang data (penampang kabel, nomor terminal, kode =/+, owner, approved).

## 11. Belum Diterapkan (lihat `SIMIDE_ROADMAP_RESUME.md`)

BENCH-3 struktur =/+ per halaman · BENCH-11 blok revisi · BENCH-12 sisa: tabel sekring, layout panel · BENCH-8 rel potensial · FU-7 bingkai ISO 5457 · FU-9 tombol "Tidy labels".
