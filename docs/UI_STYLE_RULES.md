# SimIDE — Aturan Gaya UI (wajib, semua agen)

> Satu sumber untuk aturan tampilan antarmuka SimIDE (Permintaan 88–91, 27 Nov 2026). Gaya acuan: EPLAN Electric P8.
> Setiap perubahan menubar, dialog, popover atau panel **wajib** mematuhi file ini; bila aturan berubah, perbarui file ini pada sesi yang sama.
> Diuji otomatis oleh QA runtime **R30.6**.
> Prinsip, token, tipografi, interaksi dan aturan UX lengkap (acuan EPLAN / ELCAD): **`docs/UI_UX_RULES.md`** (P127).

## 1. Menubar (Row 1, `#simideMenuBarRow1`)

| # | Aturan | Nilai |
|---|---|---|
| 1.1 | Tinggi **setiap** tombol menubar | **28 px** (P62) |
| 1.2 | Jarak (gap) antar elemen, termasuk ke/dari pemisah grup | **8 px** (P62), sama di grup kiri (`#simideQuickAccessBar`) dan kanan (`#simideMenuBarRight`) |
| 1.3 | Pemisah grup | `.mb-sep`: garis 1 × 16 px `#334155`, tanpa margin (bukan karakter "\|") |
| 1.4 | Tombol ikon saja (New, Open, Save, Undo, Redo, Select, Pan, ⚙ Settings, ? Help) | 32 × 28 px, ikon 18 px, tanpa teks; nama ada di `title` + `aria-label` |
| 1.5 | Urutan kanan | ERC · Uptime (waktu simulasi) · Server status · ⚙ Settings · ? Help |
| 1.6 | Help menonjol (gaya EPLAN) | lingkaran biru `#0ea5e9` berisi "?" putih, tanpa bingkai/latar tombol (latar abu-abu hanya saat hover) — P92 |
| 1.7 | Ukuran/jarak memakai CSS di `src/01` atau `style` inline. Kelas Tailwind arbitrer (`h-[28px]`, `text-[9.5px]`, `z-[9500]`) **hanya boleh bila didefinisikan** di CSS offline (blok UI-CSS-1) — QA **S2.13** (`node tools/css_class_audit.js`) gagal bila ada yang tidak terdefinisi (P127). |
| 1.8 | Baris menubar 38 px (P62); ukuran 32 × 28 / gap 8 dari P62 kini benar-benar ditegakkan lewat CSS (sebelumnya kelas arbitrer tidak ada di CSS offline → tombol hanya 18 px). |
| 1.9 | Status (ERC dll.) hanya di satu tempat: tombol menubar (P88). |

## 2. Dialog (modal)

| # | Aturan |
|---|---|
| 2.1 | Satu tampilan untuk semua modal: overlay `.simide-dlg-overlay` (gelap 55 %), kartu `.simide-dlg` (sudut 4 px, bingkai `#64748b`, latar `#1b2230`, huruf sans 12 px), bilah judul `.simide-dlg-title` (`#2b3442`, 12,5 px semibold). |
| 2.2 | Kelas dipasang otomatis oleh `src/00` (MutationObserver) untuk setiap overlay `fixed inset-0` / `position:fixed;inset:0` — struktur wajib: overlay › kartu › baris judul (anak pertama, tanpa input/tombol). |
| 2.3 | Tombol di dalam dialog: sudut 3 px; tombol utama di kanan bawah (footer). |
| 2.4 | **Pengaturan** (bukan aksi) ada di dialog **⚙ Settings** — pohon kategori kiri (User › Display, Simulation; Project › Cover page, Abbreviations, Pages & sheets), isi kanan, footer "Close"; perubahan berlaku langsung & tersimpan otomatis. Panel samping hanya berisi aksi/navigasi. Esc menutup. |

## 3. Popover & menu konteks

| # | Aturan |
|---|---|
| 3.1 | Kelas `.simide-pop`: sudut 4 px, bingkai `#64748b`, latar `#1b2230`, bayangan, huruf sans. Popover baru wajib `classList.add("simide-pop")`. |

| 3.2 | Popover komponen (P94): judul + subjudul, baris label sejajar (label 62 px: Device tag, Abbreviation, Function, Mech. link, Page — Function/Mech. link/Page hanya tampilan Pages), status dalam satu blok, daftar pin padat (detail di tooltip), aksi sekunder sebagai tombol kecil di kanan bawah. Kontrol khusus tampilan Pages (Move to page) tidak tampil di tampilan Wiring. |

## 4. Satu kontrol per aksi (P90)

Tidak ada baris tab ganda, tidak ada Undo/Redo/Verify/View di menu ⋮ kanvas, bar halaman hanya di tampilan Pages, satu cara kembali dari sub-assembly, teks status generik (bukan proyek contoh), `.hidden` selalu menang atas kelas tampilan bantu.

- **Toggle Wiring/Pages (P106):** device yang terpilih ikut berpindah — Pages membuka halaman tempat device itu, keduanya tetap memilih dan memusatkan device.
- **Seleksi (P107):** × popover tidak menghapus seleksi; Esc / klik area kosong mengakhirinya. Multiselect: Ctrl/Cmd/Shift+klik, rectangle kiri→kanan (window, biru) / kanan→kiri (crossing, hijau putus-putus). Aksi popover berlaku untuk seluruh seleksi; Move to page tetap hanya di Pages.
- **Mode Select (P108–P110):** tombol **Select** (cursor) dan **Pan** (tangan) di menubar Row 1 tepat setelah Undo/Redo, 32 × 28 px / ikon 18 px, tombol aktif disorot (P110; sebelumnya di kiri dropdown node). Drag kiri di area kosong: mode Pan menggeser canvas, mode Select menggambar rectangle. Esc kembali ke Pan. Shortcut diatur di ⚙ Settings › User › Shortcuts (bawaan: Cmd/Ctrl+klik tambah seleksi, Shift+klik canvas masuk mode Select).
- **Rotate grup (P111):** Settings › Shortcuts & selection › Rotate a multi-selection: per device di tempat (bawaan) atau seluruh grup mengelilingi pusat seleksi. Rectangle selalu membuka popover grup.
- **Library Manager (P125):** satu pintu 📚 Libraries untuk melihat, menghapus, dan mengecek library; aksi hapus selalu dengan konfirmasi kedua di dalam dialog ("Delete permanently") yang menyebut nama library dan peringatan bila masih dipakai.
- **Dialog library firmware (P123):** dialog konfirmasi biasa (gaya §2); satu tombol aksi "Install & Recompile" di kanan bawah; tidak ada aksi yang mengubah sistem sebelum tombol itu diklik.
- **Dashboard di tab Server (P120):** dashboard (Python live atau BLE) menggantikan daftar file di dalam tab Server, bukan dialog/popover, agar tetap berjalan saat user bekerja di Canvas; ⏹ Stop kembali ke daftar file; satu dashboard pada satu waktu.

## 5. UI language: English only, EPLAN / ELCAD register (P126, hard rule)

Every text the user sees in SimIDE is **English**: menus, buttons, tooltips, dialogs, popovers, toasts, status badges,
placeholders, Check run messages, compiler / bridge messages shown in the app, the Serial/Server consoles' own
messages, and the **Help** pages. Indonesian (or mixed) UI text is a defect. QA **S2.12** fails on Indonesian words in
UI strings. Exceptions: user data (project, page, device and firmware text the user typed), firmware/source code,
code comments, and the agent/developer docs in `docs/` (these stay Indonesian).

| # | Rule |
|---|---|
| 5.1 | **Register:** short, neutral, technical, imperative — like EPLAN Electric P8 / ELCAD / AutoCAD Electrical. No chatty phrases, no emoji-only meaning, no exclamation marks except real alarms. |
| 5.2 | **Commands** are verbs in title case: *Open*, *Save*, *Close*, *Cancel*, *Apply*, *Delete*, *Install*, *Verify / Compile*, *Check run*, *Generate*, *Export*, *Insert*, *Place*. A command that opens a dialog ends with "…" (*Settings…*, *Library Manager…*). |
| 5.3 | **Messages** follow the EPLAN message pattern: *object + state*, optional cause, optional action. Example: "Library 'OneWire' not installed. Install it to compile this firmware." Not: "Library belum ada, silakan klik tombol install!". |
| 5.4 | **Confirmations** name the object and the consequence: "Delete 2 libraries permanently? This cannot be undone." Buttons: the action verb ("Delete") + "Cancel" — never "Yes/No". |
| 5.5 | **Sentence case** for labels, messages and tooltips; **Title Case** only for commands, dialog titles and tab names. |
| 5.6 | Units with a space (12 V, 4.7 kΩ, 1.5 mm²); decimal point, not comma. |

**Glossary (use these words, not synonyms):**

| Concept | Use | Avoid |
|---|---|---|
| Drawing sheet | Page | Sheet (except paper format), Halaman |
| Component instance | Device; its name = Device tag | Part tag, Komponen |
| Pin of a device | Connection point | Terminal (unless a real terminal block) |
| Wire | Connection / Conductor | Kabel (a cable is a multi-core -W) |
| Wire set | Cable (-W) | |
| Off-page reference | Interruption point | Label titik putus |
| Page jump reference | Cross-reference | |
| ERC run / its results | Check run / Messages | Cek ERC, Error list |
| Grouped schematic of a module | Sub-assembly | Macro (unless the macro library) |
| Firmware (.ino) entry | Main firmware / Companion firmware | Firmware utama |
| Python dashboard entry | Main file (🎯 Set Main) | |
| Arduino toolchain | arduino-cli, Board core, Library | Compiler g++ |
| Simulation | Simulation (Start / Pause / Stop) | Simulasi |
| Project structure | Project, System (=), Location (+), Node | |
