# ADR-0002 — esbuild + ES module untuk seluruh kode (migrasi sekaligus)

- **Status:** Accepted — 5 Des 2026 (user: "A2. Esbuild untuk seluruh kode sekaligus"; P157)
- **Roadmap:** FND-A2 (menuntaskan juga CLEAN-7)

## Konteks
- 36 file `src/*.js` dimuat sebagai `<script>` klasik yang berbagi satu scope global (±690 `window.X` antar-file).
- Inti murni (8 modul) sudah ES module di `src/modules/*.mjs`, di-link oleh alat buatan sendiri `tools/build_esm_modules.py`
  (subset ESM, tanpa sourcemap/minify) ke `src/00b_esm_modules.gen.js`.
- Distribusi wajib tetap **satu file HTML offline** (`simide_studio.html`) yang berjalan di WKWebView `file://` dan WebView2.
- `?v=` cache-buster ditulis manual.

## Keputusan
1. Bundler = **esbuild** (biner tunggal, offline; dipasang per OS di devtools di luar repo/Drive, versi dikunci).
2. **Seluruh** `src/*.js` diubah menjadi ES module dengan `import`/`export` eksplisit dalam **satu migrasi** di branch khusus
   (`migrate/esbuild`), satu titik masuk; hasil esbuild (format IIFE, satu file) di-inline ke `simide_studio.html` oleh build.
3. `window.X` hanya untuk API publik yang sengaja dibuka (QA/desktop bridge); daftarnya eksplisit dan diuji.
4. `tools/build_esm_modules.py`, `src/00b_esm_modules.gen.js`, dan `?v=` manual dihapus setelah cutover; versi aset = hash isi.
5. Cutover ke `main` hanya setelah: QA penuh hijau, pembanding perilaku lama-vs-baru (uji unit + suite runtime + bundel dibuka
   dengan proyek contoh), dan uji di SimIDE desktop macOS + Windows.

## Konsekuensi
- (+) Alat standar industri: sintaks ESM penuh, sourcemap, minify, tree-shaking, build cepat; membuka opsi file `.ts` (ADR-0003).
- (+) Dependensi antar-file eksplisit → global dan urutan muat tidak lagi rapuh; CLEAN-7 selesai sekaligus.
- (−) Migrasi besar sekaligus: risiko regresi tinggi; `main` tetap pada kode lama sampai cutover (fitur baru selama migrasi ditahan atau di-rebase).
- (−) Biner per OS (macOS arm64/x64, Windows x64) harus diunduh sekali dan dikunci versinya.
- (−) Peta kode, `CODE_INDEX`, gerbang QA S5.x yang membaca urutan `<script>` harus diperbarui bersamaan.

## Alternatif yang ditolak
- Tetap linker buatan sendiri — dirawat sendiri, subset ESM.
- Hibrida bertahap (disarankan agen) — risiko lebih rendah, tetapi user memilih satu kali migrasi.
- Vite/webpack — terlalu berat dan bergantung pada node_modules untuk aplikasi offline satu file.
