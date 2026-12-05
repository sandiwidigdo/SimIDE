# Architecture Decision Records (ADR) — SimIDE

Satu file per keputusan arsitektur yang **mengikat** (format Nygard: Status · Konteks · Keputusan · Konsekuensi · Alternatif).
ADR tidak diedit setelah `Accepted`; keputusan baru yang mengubahnya = ADR baru dengan `Supersedes ADR-NNNN`.
Riwayat perubahan dan alasan lama pindah ke sini, bukan ke daftar anti-regresi (FND-15).

| ADR | Judul | Status | Roadmap |
| :--- | :--- | :--- | :--- |
| [0001](0001-git-github-source-of-truth.md) | Git + GitHub privat sebagai sumber kebenaran, Drive sebagai cermin | Accepted (5 Des 2026) | FND-A1, FND-1 |
| [0002](0002-esbuild-full-es-modules.md) | esbuild + ES module untuk seluruh kode (migrasi sekaligus) | Accepted (5 Des 2026) | FND-A2 |
| [0003](0003-strict-types-everywhere.md) | Tipe strict di seluruh kode | Accepted (5 Des 2026) | FND-A3 |
| [0004](0004-project-data-schema-migrations.md) | Data proyek: migrasi wajib selama pra-final, format 1.0 nanti | Accepted (5 Des 2026) | FND-A4 |

Checklist "Fondasi selesai": [`docs/FOUNDATION_CHECKLIST.md`](../FOUNDATION_CHECKLIST.md).
Template ADR baru: salin struktur 0001, nomor berikutnya, tambahkan baris di tabel ini.
