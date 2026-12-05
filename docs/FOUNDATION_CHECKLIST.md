# Checklist "Fondasi selesai" (Definition of Done fondasi) — SimIDE

Fondasi dianggap **selesai** hanya bila semua butir di bawah tercentang dan dibuktikan (perintah/QA/hash), bukan catatan.
Keputusan yang mengikat: [`docs/adr/`](adr/README.md). Item roadmap: `SIMIDE_ROADMAP_RESUME.md` §2-N.
Setelah semua tercentang, item CLEAN sisa (5b/6b/9b) dikerjakan di atas fondasi ini tanpa mengulang fondasi.

## Fase 0 — Keputusan
- [x] ADR-0001..0004 ditulis dan `Accepted` (FND-0, FND-A1..A4).
- [x] Checklist ini ada dan dirujuk dari `CLAUDE.md`/`AGENTS.md`.

## Fase 1 — Version control & otomatisasi dasar
- [x] Repo privat GitHub + salinan kerja `~/Developer/SimIDE`; Drive hanya cermin lewat `tools/sync_drive.py` (FND-1).
- [ ] Aturan branch per tugas + tag rilis tertulis dan dipakai; `main` dilindungi (merge hanya bila CI hijau) (FND-1).
- [ ] CI: QA statis + `tests_js` + `tests/` berjalan otomatis di setiap push/PR; gagal = merge diblok (FND-2).
- [ ] Formatter JS + Python, `.editorconfig`, pre-commit hook (format + lint + cek secret) (FND-4).
- [ ] Versi alat dikunci di repo: lockfile devtools, `.nvmrc`/`engines`, `pyproject.toml`, versi Python & esbuild (FND-5).

## Fase 2 — Uji yang bisa dipercaya
- [ ] Suite runtime berjalan headless tanpa navigasi manual agen, di lokal dan CI (FND-3).
- [ ] Gerbang Python setara JS: ruff aturan luas (C901, B, UP) + format + cek tipe, dengan ratchet (FND-6).
- [ ] Uji integrasi endpoint bridge `b50`–`b80`; cakupan naik dan dijaga S5.25 (FND-7).
- [ ] Uji performa stabil (relatif terhadap baseline / diulang) dan dipisah dari gerbang utama; anggaran ukuran bundel + startup (FND-8).
- [ ] Fixture data proyek per `schema_version` dibuka + di-upgrade di setiap QA (ADR-0004).

## Fase 3 — Arsitektur, keamanan, rilis, dokumen
- [ ] Cutover esbuild: seluruh `src` ES module, tanpa linker buatan sendiri, tanpa `?v=` manual (ADR-0002, FND-12).
- [ ] Ratchet strict aktif untuk seluruh kode; `src/modules` 0 error strict (ADR-0003).
- [ ] Deteksi kode mati + duplikat dengan ratchet (FND-9).
- [ ] Pemindaian secret + audit dependensi + SAST di CI; model ancaman bridge tertulis; token lama sudah dirotasi (FND-10).
- [ ] `LICENSE` + NOTICE/SBOM pihak ketiga (FND-11).
- [ ] Versi semver + `CHANGELOG` + tag rilis; versi aset = hash isi (FND-12).
- [ ] QA berjalan juga di Windows (FND-13).
- [ ] Log terstruktur lokal + penanganan crash bridge/desktop (FND-14).
- [ ] Satu sumber aturan agen (`AGENTS.md`); aturan berlaku dipisah dari riwayat (ADR/CHANGELOG) (FND-15).
- [ ] `CONTRIBUTING`, diagram arsitektur ringkas (C4), dokumen besar dirampingkan (FND-16).
- [ ] Laporan & banner QA dibangkitkan otomatis dari hasil QA (FND-17).
