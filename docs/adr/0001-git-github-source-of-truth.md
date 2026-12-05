# ADR-0001 — Git + GitHub privat sebagai sumber kebenaran, Drive sebagai cermin

- **Status:** Accepted — 5 Des 2026 (user: "A1. Pakai GitHub"; P157–P158)
- **Roadmap:** FND-A1, FND-1

## Konteks
- Folder Google Drive dipakai langsung sebagai folder kerja; riwayat hanya arsip `logs_sim_archive/_prev_*`.
- Beberapa agen (Claude, Codex, Gemini, Cowork) mengedit Drive bersamaan → bentrok dan salinan konflik.
- Git di dalam folder yang disinkronkan Drive mudah rusak (`index.lock`, objek setengah tersinkron, salinan konflik).
- Salinan kerja git sementara di `/tmp` memuat secret asli (token bot Telegram) di riwayatnya.

## Keputusan
1. Sumber kebenaran = repo git **`~/Developer/SimIDE`** (di luar Drive) dengan remote privat **`github.com/sandiwidigdo/SimIDE`**, branch utama `main`.
2. Semua edit, commit, dan push terjadi di repo. Folder Drive = **cermin rilis**, diisi hanya lewat
   `python3 -B tools/sync_drive.py . "<folder Drive>" <tag> <base> --apply` (arsip `_prev_`, cek sha256, menolak bila file Drive diubah pihak lain).
3. Riwayat GitHub **dimulai baru** (commit awal `619f665`); riwayat lama tidak di-push.
4. Secret tidak pernah di-commit: `.gitignore` memuat `dashboard_config.json` asli, `projects/logs_sim/`, `projects/exports_pdf/`, `*.bak`; contoh konfigurasi ada di `assets/examples/**/dashboard_config.example.json`.
5. Satu tugas = satu branch (`<agen>/<id-roadmap>-<ringkas>`), digabung ke `main` hanya bila gerbang QA hijau (ditegakkan CI, FND-2).

## Konsekuensi
- (+) Riwayat permanen, bisa rollback per commit; bentrok multi-agen diselesaikan lewat branch/merge.
- (+) Membuka CI (FND-2) dan review sebelum merge.
- (−) Dua lokasi: agen yang membuka folder Drive harus pindah ke repo (aturan ditulis di `CLAUDE.md`/`AGENTS.md`).
- (−) Kode tersimpan di layanan luar (privat); push butuh internet. Aplikasi tetap 100 % offline.
- (−) Token Telegram lama tetap ada di Drive/arsip → wajib dirotasi user di BotFather (§3 roadmap).

## Alternatif yang ditolak
- Git di dalam folder Drive — risiko korupsi `.git`, bentrok tidak selesai.
- Git lokal + `git bundle` di Drive tanpa remote — tanpa CI remote/PR.
- Tetap tanpa git — tanpa riwayat permanen dan CI.
