# SimIDE — Instruksi Wajib & Indeks Dokumen untuk Setiap Agen AI

> File ini dimuat otomatis oleh Claude Code. Agen lain (Codex, Cursor, Gemini, Windsurf) membaca `AGENTS.md` atau `GEMINI.md`, yang merujuk ke struktur 3-Tier yang sama.
> English summary: follow the 3-Tier onboarding index below (do NOT read the 185 KB context log (docs/) or 192 KB code index in full up front); when resuming after any interruption, re-verify the last task in `SIMIDE_WORK_CHECKPOINT.md`; update `SIMIDE_ROADMAP_RESUME.md` whenever any idea, concept, priority, or status changes.

> **Repo git (P158, FND-1):** sumber kerja = `~/Developer/SimIDE` (git, remote privat `github.com/sandiwidigdo/SimIDE`). Edit dan commit di sana; folder Google Drive hanya **cermin rilis** (sinkron dengan arsip `_prev_`). Jangan pernah commit `projects/server_workspace/dashboard_config.json` asli (token bot) — lihat `.gitignore`. Keputusan arsitektur yang mengikat: **`docs/adr/`** (ADR-0001..0004: git/GitHub, esbuild, strict, migrasi data) dan checklist fondasi **`docs/FOUNDATION_CHECKLIST.md`** — baca sebelum mengubah struktur, build, tipe, atau format data.

## 1. Indeks Master File Instruksi & Dokumen (3-Tier Onboarding)

### Tier 1 — Wajib Baca Saat Onboarding (±102 KB total)
1. **`CLAUDE.md`** / **`AGENTS.md`** — titik masuk agen, indeks 3-Tier, Resume Protocol, dan Roadmap Resume Protocol.
2. **`.claude/skills/simide-engineering-guardrails/SKILL.md`** (~33 KB) — seluruh aturan engineering keras, QA gate, protokol Drive anti-duplikat, write-back wajib, dan daftar anti-regresi P1–P139.
3. **`SIMIDE_WORK_CHECKPOINT.md`** (~17 KB) — status task aktif (`IN PROGRESS` / `BLOCKED`) dan bukti langkah terakhir.
4. **`SIMIDE_ROADMAP_RESUME.md`** (~34 KB) — **satu-satunya sumber resmi** seluruh rencana, konsep, dan ide yang belum diimplementasikan (termasuk status `PENDING APPROVAL` & daftar ide yang ditolak).
5. **`docs/WORKING_METHOD.md`** (~13 KB) — **4 prinsip inti SimIDE dari user** (standar industri nyata, muscle memory CAD, satu pintu & otomatisasi non-destruktif, kepadatan + offline + disiplin QA) dan cara kerja agen (8 prinsip kerja termasuk *prior art open-source dulu*, alur kerja standar, metode per jenis pekerjaan, pelajaran dari issue, anti-pola, checklist laporan).

> **Tata letak file markdown (P99):** root hanya berisi file onboarding (`CLAUDE.md`, `AGENTS.md`, `GEMINI.md`, `SIMIDE_WORK_CHECKPOINT.md`, `SIMIDE_ROADMAP_RESUME.md`) + `README.md` untuk manusia. Semua markdown lain ada di **`docs/`**. File markdown baru wajib dibuat di `docs/`.

### Peta Folder (P100)
| Path | Isi | Catatan |
| :--- | :--- | :--- |
| `simide_studio_modular.html` + `src/` | **Sumber UI** (HTML shell + modul JS/CSS `00`…`06`; inti murni sebagai ES module di `src/modules/*.mjs`) | Edit di sini (fungsi murni: edit `.mjs`, lalu `python3 tools/build_esm_modules.py`). Peta modul → `docs/CODE_MAP.md` |
| `simide_studio.html` | Bundel satu file **hasil build** (`python3 build_simide_bundle.py`) | Jangan diedit, jangan dibaca (diabaikan `.ignore`) |
| `simide_bridge.py` + `bridge_parts/` | Server lokal `/sim/*` (token, file proyek, dashboard). `simide_bridge.py` = titik masuk; kode ada di modul Python `bridge_parts/b00…b70` (satu namespace, P140) | Fitur baru = bagian baru; maks 300 KB per file (QA S5.17) |
| `simide_desktop.py` | Aplikasi desktop (WKWebView macOS / WebView2 Windows), membangun `SimIDE.app` | |
| `start_simide.command` / `.bat`, `SimIDE.app`, `Start SimIDE.app` | Cara menjalankan SimIDE (semua dipakai user) | |
| `run_full_simide_qa.js` + `qa/` | Gerbang QA; `qa/` = suite runtime di browser (R…) | `tests/` = uji bridge Python, `tests_js/` = uji unit Node |
| `tools/` | `build_code_index.js` (→ `docs/CODE_INDEX.md`), `build_roadmap_html.py` (→ `SIMIDE_ROADMAP_RESUME.html`), `build_skills_bundle.py` (skill bersama → indeks + zip, otomatis ikut memasang skill yang berubah ke skill pribadi Claude, juga saat `--check`/QA S5.14; `--no-install` untuk melewati; plus antrean unggah claude.ai `--upload-status`/`--mark-uploaded`, P153), `lint.js` + `typecheck.js` (QA S5.21/S5.22, baseline ratchet; alat via `setup_devtools.py`, dipasang di luar Drive), `release_manifest.py` (penjaga rollback, → `release_manifest.json`; `--write` sebelum sinkron, QA S5.13), `build_esm_modules.py` (ES module `src/modules/*.mjs` → `src/00b_esm_modules.gen.js`, QA S5.23), `qa_text_pins.js` (ratchet pin teks QA, S5.24), `coverage.js` (ratchet cakupan uji baris+cabang, S5.25; V8 bawaan Node + coverage.py di devtools, P154), `refactor/` (alat refactor terbukti: `split.js`, `to_esm.js`, pembanding) | |
| `types/` | Tipe data inti (`simide_types.d.ts`) + global hasil generate untuk `tsc --checkJs` (P147) | Tidak dimuat aplikasi |
| `docs/` | Semua dokumentasi non-onboarding (aturan IEC/UI, arsitektur, log, progress, QA) | |
| `assets/` | Ikon, contoh (`examples/`), template title block, pustaka vendor JS offline (`vendor/`) | |
| `vendor_packages/` | Paket Python offline untuk dashboard | Diabaikan pencarian |
| `custom_parts_library.json` | Pustaka part/macro buatan user | Katalog board/part bawaan ada di `src/02` (`WOKWI_BOARDS`, `WOKWI_NATIVE_PIN_INFO`, `PART_CATALOG_SPECS`) |
| `Skills/` + `SimIDE_Skills_Bundle.zip` | **Skill bersama semua agen** (P117): cara terbukti membangun fitur / memperbaiki issue; indeks & aturan di `Skills/README.md`; zip = hasil build | Wajib dibuat/diperbarui setelah fitur sukses atau perbaikan baru (`tools/build_skills_bundle.py`) |
| `projects/` | **Data user** (system, diagram.json, firmware, workspace_tree.json) | Jangan diubah tanpa salinan + hash + arsip |
| `logs_sim_archive/` | Arsip `_prev_<tag>_*` versi lama (protokol Drive) | Riwayat, bukan sumber kebenaran; diabaikan pencarian |

### Tier 2 — Baca Sesuai Topik Tugas (*On-Demand*)
| File | Fungsi | Kapan Dibaca |
| :--- | :--- | :--- |
| `docs/CODE_MAP.md` | Peta tugas → modul → nama simbol, bentuk data, alur panggilan, kode Check run | **WAJIB** sebelum mencari/mengedit kode **atau mengusulkan fitur baru** (lanjut `grep` ke `docs/CODE_INDEX.md` sebelum membuka file sumber penuh) |
| `docs/COMPONENTS_AND_WIRING.md` | Spesifikasi komponen hardware, pin fisik, dan aturan wiring/SVG offline | Saat menambah/mengubah komponen, pin, atau renderer Wiring |
| `docs/CAD_LAYOUT_AND_SUBASSEMBLY.md` | Spesifikasi halaman EPLAN, bingkai, title block, viewport, cetak/PDF, sub-assembly | Saat menyentuh `src/03g`–`03j` atau `src/06` |
| `docs/UI_UX_RULES.md` | **Aturan UI/UX lengkap** acuan EPLAN/ELCAD (prinsip, grid 4 px, token warna, skala tipe, kontrol, dialog, interaksi CAD, pesan, aksesibilitas, CSS offline) | Sebelum membuat/mengubah UI apa pun |
| `docs/UI_STYLE_RULES.md` | **Aturan gaya UI** (menubar 22 px / gap 6 px, dialog & popover gaya EPLAN, dialog Settings, satu kontrol per aksi) | Sebelum mengubah menubar, dialog, popover, panel |
| `docs/IEC_SCHEMATIC_RULES.md` | **Aturan teknik skematik IEC yang sudah diterapkan** (halaman, ToC & penomoran, title block ISO 7200, tag IEC 81346, konduktor, label titik putus, cermin kontak, prosedur perapian) | Sebelum mengubah gambar skematik, Auto-Arrange, title block, atau merapikan proyek user |
| `docs/ESP32_EMULATION.md` | Parser/simulator firmware `.ino`, trace sinyal, bus UART/RS485, skenario | Saat menyentuh `src/04`, `04b`, `04c`, atau skenario |
| `docs/QA_AUDIT_REPORT.md` | Banner hasil QA terbaru & rincian suite `S`/`U`/`R` | Saat mengubah QA, memperbaiki regresi, atau update banner QA |

### Tier 3 — Cari via `grep` / Baca Bagian Spesifik Saja (*JANGAN Baca Utuh di Awal*)
| File | Ukuran | Cara Pakai yang Efisien |
| :--- | :---: | :--- |
| `docs/CODE_INDEX.md` | ~192 KB | **Lookup only**: cari `file:baris` dengan `grep -n <simbol> docs/CODE_INDEX.md`. |
| `docs/SIMIDE_CONVERSATION_AND_CONTEXT_LOG.md` | ~185 KB | Sumber kebenaran historis (Permintaan 1–98). Saat onboarding cukup baca Bab 1, Bab 3, atau 2–3 permintaan terakhir; sisanya cari pakai `grep` bila butuh kronologi komplain lama. |
| `docs/ARCHITECTURE.md` | ~101 KB | Baca diagram Bab 1 atau sub-bab `§` yang relevan dengan modul target saja. |
| `docs/SIMIDE_TASK_PROGRESS.md` | ~28 KB | Ringkasan Batch 1–99; cukup cek header status & 2–3 batch terakhir. |

## 2. PROTOKOL LANJUT KERJA (RESUME PROTOCOL) — wajib
Berlaku setiap kali pekerjaan berhenti di tengah jalan lalu dilanjutkan: batas pemakaian (*usage limit*), sesi terputus,
konteks diringkas, aplikasi ditutup, atau perintah seperti "lanjutkan" / "continue" / "it has reset now, please continue".

**Jangan langsung lompat ke task berikutnya.** Urutannya:
1. **Baca `SIMIDE_WORK_CHECKPOINT.md`.** Tentukan task terakhir yang berstatus `IN PROGRESS` dan task terakhir yang ditandai `DONE`.
2. **Periksa ulang keadaan nyata task terakhir itu — jangan percaya catatan saja.**
   - Apakah perubahan benar-benar ada di file? (`git status` / `git diff` di salinan kerja, atau `grep` pada file target.)
   - Apakah file yang diubah masih valid? (`node --check`, `python3 -m py_compile`, `python3 build_simide_bundle.py --check`, `node tools/build_code_index.js --check`.)
   - Jalankan ulang uji yang khusus untuk task itu (uji Node / bridge / suite runtime terkait).
   - Bila task mencakup sinkron Drive: pastikan arsip `logs_sim_archive/_prev_*` dan file tujuan benar-benar ada dan isinya sama (sha256).
   - Bila task mencakup write-back: pastikan entri log / docs / skill memang sudah ditulis.
3. **Bila task terakhir belum selesai atau rusak: selesaikan atau perbaiki dulu**, lalu verifikasi. Baru setelah itu tandai `DONE`.
4. **Baru lanjut ke task berikutnya**, dan perbarui checkpoint *sebelum* mulai (status `IN PROGRESS`).
5. Laporkan ke user dalam satu kalimat apa yang ditemukan saat pemeriksaan ulang (mis. "Task 3 ternyata baru setengah: X belum ditulis, sudah saya selesaikan").
6. Ringkasan percakapan atau pesan "sudah selesai" dari agen lain **bukan bukti**. Bukti adalah file, uji, dan hash.

## 3. Disiplin Checkpoint & PROTOKOL ROADMAP RESUME (wajib)
- Perbarui `SIMIDE_WORK_CHECKPOINT.md` saat **memulai** setiap task dan setelah **setiap langkah yang sudah terverifikasi**
  (file yang diubah, uji yang sudah lulus, commit, status sinkron Drive, langkah berikutnya).
- Satu task `IN PROGRESS` pada satu waktu. Task yang ditunda diberi status `BLOCKED` beserta alasannya.
- Saat sebuah permintaan selesai seluruhnya (QA hijau, log ditulis, Drive tersinkron), pindahkan ringkasannya ke bagian "Riwayat" di checkpoint
  dan kosongkan bagian "Sedang dikerjakan".
- **PROTOKOL ROADMAP RESUME (WAJIB):** `SIMIDE_ROADMAP_RESUME.md` adalah **satu-satunya referensi roadmap & ide belum diimplementasikan** untuk seluruh agen. Setiap kali muncul ide baru, perubahan konsep, pergeseran prioritas, pembatalan rencana, atau penyelesaian item dari roadmap, agen **WAJIB memperbarui `SIMIDE_ROADMAP_RESUME.md`** lalu menjalankan `python3 tools/build_roadmap_html.py` (membangkitkan `SIMIDE_ROADMAP_RESUME.html`, tampilan baca untuk user/developer; QA S5.10 gagal bila tidak sinkron) pada sesi yang sama (termasuk bagian "Riwayat Pembaruan Roadmap") dan menyinkronkannya ke Google Drive (arsip `_prev_` dulu). Item berstatus `PENDING APPROVAL` tidak boleh dieksekusi tanpa persetujuan eksplisit user.

- **PROTOKOL SKILL BERSAMA (P117, wajib):** setiap fitur baru yang berhasil (QA hijau) atau cara baru memperbaiki issue → buat atau perbarui skill di **`Skills/<nama>/SKILL.md`** pada sesi yang sama, lalu `python3 tools/build_skills_bundle.py` (QA S5.14). Sebelum mengerjakan fitur/issue, cek indeks `Skills/README.md` dan ikuti skill yang relevan. Aturan lengkap: `Skills/README.md`.

## 4. Aturan Engineering
Semua aturan teknis (modular-first, `?v=`, bundel, `main_py` hanya via 🎯 Set Main, 100% offline, universal, keamanan bridge,
paritas Canvas = Paper = PDF, undo per konteks, tick < 16 ms, peta kode, protokol Drive anti-duplikat, write-back) ada di skill
`simide-engineering-guardrails`. QA wajib: `node run_full_simide_qa.js` exit 0 sebelum melapor selesai.
