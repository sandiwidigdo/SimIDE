# GEMINI.md — SimIDE

Instruksi onboarding 3-Tier, Resume Protocol, dan Roadmap Resume Protocol untuk seluruh agen AI (termasuk Gemini) berada di **`AGENTS.md`** dan **`CLAUDE.md`** di folder ini.

**Mulai dari Tier 1 (~35 KB):**
1. `AGENTS.md` (Indeks Master 3-Tier seluruh file `.md`)
2. `.claude/skills/simide-engineering-guardrails/SKILL.md`
3. `SIMIDE_WORK_CHECKPOINT.md`
4. `SIMIDE_ROADMAP_RESUME.md` (satu-satunya referensi rencana & ide belum diimplementasikan — wajib diperbarui setiap ada perubahan ide/konsep/status, lalu jalankan `python3 tools/build_roadmap_html.py` agar `SIMIDE_ROADMAP_RESUME.html` ikut berubah)
5. `docs/WORKING_METHOD.md` (4 prinsip inti SimIDE dari user + cara berpikir & metodologi kerja wajib semua agen)

- **Wajib sebelum membuka file kode penuh atau mengusulkan fitur baru:** cek `docs/CODE_MAP.md` §4 terlebih dahulu lalu `grep -n <simbol> docs/CODE_INDEX.md` untuk baris eksaknya.
- `docs/IEC_SCHEMATIC_RULES.md` — aturan teknik skematik IEC yang sudah diterapkan (wajib dibaca sebelum mengubah skematik / merapikan proyek). `docs/UI_STYLE_RULES.md` — aturan gaya UI (menubar, dialog, popover; wajib sebelum mengubah UI).

> **Tata letak file markdown (P99):** root hanya file onboarding (CLAUDE/AGENTS/GEMINI, `SIMIDE_WORK_CHECKPOINT.md`, `SIMIDE_ROADMAP_RESUME.md`) + `README.md`; semua markdown lain di `docs/`. File markdown baru dibuat di `docs/`.

> **Peta folder:** lihat `CLAUDE.md` §1 "Peta Folder" (sumber = `simide_studio_modular.html` + `src/`; `simide_studio.html` = hasil build; `projects/` = data user; `logs_sim_archive/` = arsip). Path yang diabaikan pencarian: `.ignore` (= `.cursorignore` = `.geminiignore`).

## Protokol Skill Bersama (wajib)
**PROTOKOL SKILL BERSAMA (P117, wajib):** setiap fitur baru yang berhasil (QA hijau) atau cara baru memperbaiki issue → buat atau perbarui skill di **`Skills/<nama>/SKILL.md`** pada sesi yang sama, lalu `python3 tools/build_skills_bundle.py` (QA S5.14). Sebelum mengerjakan fitur/issue, cek indeks `Skills/README.md` dan ikuti skill yang relevan. Aturan lengkap: `Skills/README.md`.
