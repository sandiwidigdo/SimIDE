# ADR-0003 — Tipe strict di seluruh kode

- **Status:** Accepted — 5 Des 2026 (user: "A3. Strict di seluruh kode"; P157)
- **Roadmap:** FND-A3 (menggantikan target CLEAN-8b)

## Konteks
- `tools/typecheck.js` menjalankan `tsc --checkJs` dengan `strict: false`; baseline 779 error, inti `src/modules` 0 error (non-strict, nol toleransi sejak P155).
- Diukur 5 Des 2026 dengan `strict: true`: **10.523 error** — TS7006 (parameter `any` implisit) 4.495, TS2339 2.015, TS7053 587,
  TS7005 445, TS18047 354; terbanyak `04` 922, `06` 833, `03c` 722, `03k` 621, `05` 589, `firmware_pin_usage.mjs` 525.

## Keputusan
1. Target akhir: **`strict: true` (termasuk `noImplicitAny`, `strictNullChecks`) untuk seluruh kode**, 0 error.
2. Bahasa tipe: setelah ADR-0002 (esbuild), modul boleh menjadi `.ts` (esbuild menghapus tipe; `tsc --noEmit` memeriksa).
   Sebelum itu tipe ditulis sebagai JSDoc.
3. Pelaksanaan dengan **ratchet strict per file**: gerbang memakai `strict: true`; jumlah error per file hanya boleh turun;
   file yang disentuh/ditambah wajib 0 error strict; folder yang sudah 0 menjadi nol toleransi.
4. Urutan: inti murni `src/modules` dulu (nol toleransi strict), lalu file sesuai jumlah error, bersamaan dengan migrasi ADR-0002.

## Konsekuensi
- (+) Bug `null`/`undefined` dan salah bentuk data tertangkap sebelum jalan; refactor lebih aman.
- (−) Volume kerja besar (±10.500 error) → beberapa sesi; JSDoc panjang sampai `.ts` tersedia.
- (−) Baseline typecheck diganti baseline strict (angka naik sekali saat pergantian, lalu hanya turun).

## Alternatif yang ditolak
- Tetap longgar — jaminan lemah.
- Strict hanya inti (disarankan agen) — user memilih seluruh kode.
- Pindah ke TypeScript sekaligus tanpa ratchet — tidak bisa dibuktikan per langkah.
