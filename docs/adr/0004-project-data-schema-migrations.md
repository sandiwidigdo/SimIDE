# ADR-0004 — Data proyek: migrasi wajib selama pra-final, format 1.0 nanti

- **Status:** Accepted — 5 Des 2026 (user: "Setuju A4"; P159)
- **Roadmap:** FND-A4; aturan guardrails no. 16

## Konteks
- SimIDE belum final; fitur baru sering mengubah bentuk data proyek (`diagram.json`, `workspace_tree.json`, dll.).
- Sudah ada: `schema_version: 2`, migrasi v1→v2 di inti JS (`migrateDiagram` di `src/modules/sheets_viewports.mjs`,
  `SCHEMA = 2`, file lebih baru dibuka read-only) dan bridge menolak menyimpan bila file di disk lebih baru (`DiagramSaveRejected` 409, `bridge_parts/b05_project_files.py`).
- Rencana Paket B (B1) butuh `schema_version` v3.

## Keputusan
1. Selama pra-final, **setiap perubahan bentuk data proyek wajib, dalam perubahan yang sama:**
   naikkan `schema_version`; tambah satu migrasi vN→vN+1; tambah fixture file versi lama yang dibuka + di-upgrade oleh uji;
   cadangkan file sebelum migrasi; tolak (jangan timpa) file yang lebih baru dari aplikasi.
2. **Pemilik migrasi = inti JS** (`src/modules`, mulai dari `migrateDiagram`); bridge Python hanya menjaga (menolak versi lebih baru,
   menulis cadangan atomik) dan tidak punya logika migrasi kedua. Bila migrasi dipindah ke modul sendiri, ADR baru.
3. Migrasi berurutan dan tidak dihapus selama pra-final; pembaca "toleran tanpa versi" tidak dipakai untuk perubahan bentuk.
4. **Saat fitur dinilai cukup:** tulis JSON Schema "format 1.0", gabungkan migrasi pra-1.0 menjadi satu konverter, lalu
   berlakukan aturan kompatibilitas ala semver (penambahan opsional = minor, perubahan/penghapusan = major + migrasi) — ADR baru.

## Konsekuensi
- (+) File proyek lama user selalu terbuka dan ter-upgrade; tidak ada perubahan bentuk diam-diam.
- (+) Fixture per versi menjadi uji regresi permanen.
- (−) Setiap fitur data sedikit lebih mahal (migrasi + fixture + uji).
- (−) Rantai migrasi memanjang sampai digabung saat format 1.0.

## Alternatif yang ditolak
- Pembaca toleran tanpa versi — data melenceng diam-diam, tidak cocok untuk v3.
- JSON Schema sekarang juga — terlalu dini selama format masih berubah; ditunda ke format 1.0.
