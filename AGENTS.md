# AGENTS.md — SimIDE (Titik Masuk Universal untuk Semua Agen AI: Claude, Codex, Cursor, Gemini, Windsurf)

> Instruksi lengkap ada di **`CLAUDE.md`** (folder yang sama). Ikuti urutan baca **3-Tier** di bawah agar onboarding cepat, akurat, dan tidak boros token.

> **Repo git (P158, FND-1):** sumber kerja = `~/Developer/SimIDE` (git, remote privat `github.com/sandiwidigdo/SimIDE`). Edit dan commit di sana; folder Google Drive hanya **cermin rilis** (sinkron dengan arsip `_prev_`). Jangan pernah commit `projects/server_workspace/dashboard_config.json` asli (token bot) — lihat `.gitignore`. Keputusan arsitektur yang mengikat: **`docs/adr/`** (ADR-0001..0004: git/GitHub, esbuild, strict, migrasi data) dan checklist fondasi **`docs/FOUNDATION_CHECKLIST.md`** — baca sebelum mengubah struktur, build, tipe, atau format data.

## 1. Indeks Master File Instruksi (3-Tier Onboarding)

### Tier 1 — Wajib Baca Saat Onboarding (±35 KB total)
1. **`AGENTS.md`** / **`CLAUDE.md`** — indeks dokumen, Resume Protocol, Roadmap Resume Protocol.
2. **`.claude/skills/simide-engineering-guardrails/SKILL.md`** — aturan teknis keras, QA gate, protokol Drive, daftar anti-regresi P1–P139.
3. **`SIMIDE_WORK_CHECKPOINT.md`** — status task aktif & bukti langkah terakhir.
4. **`SIMIDE_ROADMAP_RESUME.md`** — **satu-satunya sumber resmi** seluruh rencana, konsep, & ide belum diimplementasikan (+ status `PENDING APPROVAL`).
5. **`docs/WORKING_METHOD.md`** — cara berpikir & metodologi kerja wajib semua agen (4 prinsip inti SimIDE dari user, prinsip kerja, alur kerja, pelajaran dari issue, anti-pola).

### Tier 2 — Baca Sesuai Topik Tugas (*On-Demand*)
* **WAJIB sebelum buka file kode penuh atau mengusulkan fitur baru:** cek `docs/CODE_MAP.md` §4 → lalu cari `file:baris` lewat `grep -n <simbol> docs/CODE_INDEX.md` (jangan baca file 6.000 baris utuh atau mengusulkan fitur yang sudah ada).
* Hardware / komponen / wiring → `docs/COMPONENTS_AND_WIRING.md`
* Halaman EPLAN / bingkai / title block / viewport / PDF → `docs/CAD_LAYOUT_AND_SUBASSEMBLY.md`
* Firmware `.ino` / emulasi / trace / skenario → `docs/ESP32_EMULATION.md`
* QA / regresi / banner audit → `docs/QA_AUDIT_REPORT.md`
* Spesifikasi detail Paket A/B/C → sudah terwakili di `SIMIDE_ROADMAP_RESUME.md` (§E, §G); arsip asli: `logs_sim_archive/_prev_20261128h_Request__Request-Sheet Terpadu, Persistensi Aman, Net Persisten, Konsolidasi Arsitektur.md`

### Tier 3 — Cari via `grep` Saja (*JANGAN Baca Utuh di Awal*)
* `docs/CODE_INDEX.md` (~168 KB) — indeks `file:baris` (`grep -n <simbol> docs/CODE_INDEX.md`).
* `docs/SIMIDE_CONVERSATION_AND_CONTEXT_LOG.md` (~90 KB) — kronologi historis lengkap Permintaan 1–50 (cukup baca Bab 1/Bab 3/3 permintaan terakhir atau `grep`).
* `docs/ARCHITECTURE.md` (~79 KB) — baca bab `§` yang relevan saja.
* `docs/SIMIDE_TASK_PROGRESS.md` (~12 KB) — cek header status & batch terakhir saja.

## 1A. PROTOKOL SKILL BERSAMA (wajib)
**PROTOKOL SKILL BERSAMA (P117, wajib):** setiap fitur baru yang berhasil (QA hijau) atau cara baru memperbaiki issue → buat atau perbarui skill di **`Skills/<nama>/SKILL.md`** pada sesi yang sama, lalu `python3 tools/build_skills_bundle.py` (QA S5.14). Sebelum mengerjakan fitur/issue, cek indeks `Skills/README.md` dan ikuti skill yang relevan. Aturan lengkap: `Skills/README.md`.

## 2. RESUME PROTOCOL (wajib — detail di `CLAUDE.md` §2)
Setiap kali melanjutkan pekerjaan yang terputus (batas pemakaian, sesi terputus, konteks diringkas, perintah "lanjutkan"):
1. Baca `SIMIDE_WORK_CHECKPOINT.md`.
2. Periksa ulang keadaan nyata task terakhir (file, uji, bundel/indeks, sinkron Drive, write-back) — catatan atau ringkasan bukan bukti.
3. Selesaikan / perbaiki task itu dulu bila belum tuntas, lalu tandai `DONE`.
4. Baru mulai task berikutnya, dan perbarui checkpoint sebelum mulai.

## 3. ROADMAP RESUME PROTOCOL (wajib — detail di `CLAUDE.md` §3)
`SIMIDE_ROADMAP_RESUME.md` adalah **satu-satunya referensi roadmap & ide** bagi semua agen. Setiap kali ada ide baru, perubahan konsep, pergeseran prioritas, pembatalan, atau penyelesaian item rencana, agen **WAJIB memperbarui `SIMIDE_ROADMAP_RESUME.md`** lalu menjalankan `python3 tools/build_roadmap_html.py` (membangkitkan `SIMIDE_ROADMAP_RESUME.html`, tampilan baca untuk user/developer; QA S5.10 gagal bila tidak sinkron) pada sesi yang sama dan menyinkronkannya ke Google Drive (arsip `_prev_` dulu). Jangan mengeksekusi item `PENDING APPROVAL` tanpa persetujuan eksplisit user.

- `docs/IEC_SCHEMATIC_RULES.md` — aturan teknik skematik IEC yang sudah diterapkan (wajib dibaca sebelum mengubah skematik / merapikan proyek). `docs/UI_UX_RULES.md` — aturan UI/UX lengkap acuan EPLAN/ELCAD (wajib sebelum membuat/mengubah UI); `docs/UI_STYLE_RULES.md` — nilai komponen (menubar, dialog, popover).

> **Tata letak file markdown (P99):** root hanya file onboarding (CLAUDE/AGENTS/GEMINI, `SIMIDE_WORK_CHECKPOINT.md`, `SIMIDE_ROADMAP_RESUME.md`) + `README.md`; semua markdown lain di `docs/`. File markdown baru dibuat di `docs/`.

> **Peta folder:** lihat `CLAUDE.md` §1 "Peta Folder" (sumber = `simide_studio_modular.html` + `src/`; `simide_studio.html` = hasil build; `projects/` = data user; `logs_sim_archive/` = arsip). Path yang diabaikan pencarian: `.ignore` (= `.cursorignore` = `.geminiignore`).
