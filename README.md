# SimIDE — Microcontroller & IoT Simulation

> **Untuk Semua Agen AI & Kolaborator Baru — Mulai Dari Sini:**
> Ikuti urutan baca **3-Tier** di **`AGENTS.md`** (atau **`CLAUDE.md`** / **`GEMINI.md`**) agar langsung memahami aturan proyek tanpa boros token.

## Titik Mulai Cepat (Tier 1 — Wajib Baca)
1. **`AGENTS.md`** / **`CLAUDE.md`** — Indeks Master 3-Tier seluruh file `.md`, Resume Protocol, dan Roadmap Resume Protocol.
2. **`.claude/skills/simide-engineering-guardrails/SKILL.md`** — Aturan engineering keras, gerbang QA (`node run_full_simide_qa.js`), protokol Drive anti-duplikat, dan daftar anti-regresi.
3. **`SIMIDE_WORK_CHECKPOINT.md`** — Status pekerjaan terakhir yang sedang/baru dikerjakan.
4. **`SIMIDE_ROADMAP_RESUME.md`** — **Satu-satunya referensi resmi** seluruh rencana, konsep, dan ide yang belum diimplementasikan (wajib diperbarui setiap ada perubahan ide/konsep/status; dilarang mengeksekusi item `PENDING APPROVAL` tanpa persetujuan user). Versi baca untuk manusia: `SIMIDE_ROADMAP_RESUME.html`.
5. **`docs/WORKING_METHOD.md`** — cara kerja wajib semua agen.

## Cari Kode & Referensi (Tier 2 & 3)
* **Cari kode cepat:** buka `docs/CODE_MAP.md`, lalu `grep -n <simbol> docs/CODE_INDEX.md` (jangan baca penuh `CODE_INDEX.md` ±192 KB).
* **Aturan gambar & UI (wajib sebelum mengubah skematik / UI):** `docs/IEC_SCHEMATIC_RULES.md`, `docs/UI_STYLE_RULES.md`.
* **Dokumen domain (baca sesuai topik):** `docs/COMPONENTS_AND_WIRING.md`, `docs/CAD_LAYOUT_AND_SUBASSEMBLY.md`, `docs/ESP32_EMULATION.md`, `docs/QA_AUDIT_REPORT.md`.
* **Arsip historis (*grep-only*, jangan baca penuh di awal):** `docs/SIMIDE_CONVERSATION_AND_CONTEXT_LOG.md`, `docs/ARCHITECTURE.md`, `docs/SIMIDE_TASK_PROGRESS.md`.

## Peta folder

| Path | Isi | Catatan |
| :--- | :--- | :--- |
| `simide_studio_modular.html` + `src/` | **Sumber UI** (HTML shell + modul JS/CSS `00`…`06`) | Edit di sini. Peta modul → `docs/CODE_MAP.md` |
| `simide_studio.html` | Bundel satu file **hasil build** (`python3 build_simide_bundle.py`) | Jangan diedit, jangan dibaca (diabaikan `.ignore`) |
| `simide_bridge.py` | Server lokal `/sim/*` (token, file proyek, dashboard) | |
| `simide_desktop.py` | Aplikasi desktop (WKWebView macOS / WebView2 Windows), membangun `SimIDE.app` | |
| `start_simide.command` / `.bat`, `SimIDE.app`, `Start SimIDE.app` | Cara menjalankan SimIDE (semua dipakai user) | |
| `run_full_simide_qa.js` + `qa/` | Gerbang QA; `qa/` = suite runtime di browser (R…) | `tests/` = uji bridge Python, `tests_js/` = uji unit Node |
| `tools/` | `build_code_index.js` (→ `docs/CODE_INDEX.md`), `build_roadmap_html.py` (→ `SIMIDE_ROADMAP_RESUME.html`), `build_skills_bundle.py` (skill bersama → indeks + zip), `release_manifest.py` (penjaga rollback, → `release_manifest.json`; `--write` sebelum sinkron, QA S5.13) | |
| `docs/` | Semua dokumentasi non-onboarding (aturan IEC/UI, arsitektur, log, progress, QA) | |
| `assets/` | Ikon, contoh (`examples/`), template title block, pustaka vendor JS offline (`vendor/`) | |
| `vendor_packages/` | Paket Python offline untuk dashboard | Diabaikan pencarian |
| `custom_parts_library.json` | Pustaka part/macro buatan user | Katalog board/part bawaan ada di `src/02` (`WOKWI_BOARDS`, `WOKWI_NATIVE_PIN_INFO`, `PART_CATALOG_SPECS`) |
| `Skills/` + `SimIDE_Skills_Bundle.zip` | **Skill bersama semua agen** (P117): cara terbukti membangun fitur / memperbaiki issue; indeks & aturan di `Skills/README.md`; zip = hasil build | Wajib dibuat/diperbarui setelah fitur sukses atau perbaikan baru (`tools/build_skills_bundle.py`) |
| `projects/` | **Data user** (system, diagram.json, firmware, workspace_tree.json) | Jangan diubah tanpa salinan + hash + arsip |
| `logs_sim_archive/` | Arsip `_prev_<tag>_*` versi lama (protokol Drive) | Riwayat, bukan sumber kebenaran; diabaikan pencarian |

