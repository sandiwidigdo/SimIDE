# SimIDE — Open-Source Prior Art (survei proyek sejenis)

> Aturan: `docs/WORKING_METHOD.md` §2 butir 7. Cek lisensi & fitur langsung di repositori sebelum memakai kode.
> Status "perlu cek" = belum diverifikasi dari repositori aslinya.

## Tujuan: firmware MCU berjalan universal (twin / emulator) — survei 2 Des 2026 (P134)

| Proyek | Pendekatan | Lisensi (status) | Relevansi untuk SimIDE |
|---|---|---|---|
| [EpoxyDuino](https://github.com/bxparks/EpoxyDuino) | Arduino API dikompilasi untuk Linux/macOS (sama dengan firmware twin SimIDE) | perlu cek (tidak tampil di hasil pencarian) | Referensi utama untuk shim core & library; README sendiri: banyak library pihak ketiga tidak terkompilasi, beda ukuran `int` 16/32-bit. |
| [pschatzmann/Arduino-Emulator](https://github.com/pschatzmann/Arduino-Emulator) | Arduino API di Windows/Linux/macOS (C++) | perlu cek | Pembanding untuk dukungan Windows (twin saat ini butuh clang++/g++). |
| [wokwi/avr8js](https://github.com/wokwi/avr8js) | Emulator CPU AVR (instruksi) di JavaScript, inti simulator wokwi.com | MIT | Kandidat **mode emulasi biner** untuk Uno/Mega: menjalankan `.hex` hasil arduino-cli 100% offline di browser, tanpa shim library, timing akurat. |
| [Velxio](https://github.com/davidmonterocrespo24/velxio) | Simulator multi-board self-hosted: AVR (avr8js), RP2040 (rp2040js), ESP32 (fork QEMU), WiFi/MQTT lewat NAT | AGPLv3 + lisensi komersial | Bukti bahwa arsitektur "avr8js + rp2040js + QEMU ESP32" berhasil; jangan vendor kodenya (AGPL), pakai sebagai referensi desain. Catatan dokumennya: core arduino-esp32 2.0.17 vs 3.x (konflik versi, perlu cek). |
| [Espressif QEMU](https://docs.espressif.com/projects/esp-idf/en/v5.3.1/esp32/api-guides/tools/qemu.html) | Emulasi ESP32 (CPU, memori, sebagian periferal), `idf.py qemu` | GPL (QEMU) | Sudah dideteksi bridge (`find_espressif_qemu_binary`); WiFi tidak terkonfirmasi di versi resmi. |
| [SimulIDE](https://simulide.com/) | Simulator sirkuit real-time + MCU (AVR via simavr, PIC via gpsim) | GPL-3.0 / AGPLv3 (sumber berbeda, perlu cek) | Referensi untuk efek sirkuit live & model elektrik sederhana (solver); proses terpisah saja. |

**Kesimpulan sementara:** firmware twin (kompilasi host + shim) = pendekatan EpoxyDuino; cepat dan universal untuk logika, tetapi butuh shim per library.
Untuk akurasi tingkat biner (AVR) **avr8js (MIT)** paling cocok di-vendor; ESP32 tetap lewat QEMU sebagai proses terpisah.
Usulan lanjutan dicatat di `SIMIDE_ROADMAP_RESUME.md` (TWIN-ALL, EMU-AVR8JS) — PENDING APPROVAL.

**Pembaruan 2 Des 2026 (P136):** avr8js 0.21.1 dipakai (vendor offline `assets/vendor/avr8js/`, lisensi MIT dicek dari paket npm resmi, sha1 tarball cocok dengan registri). Konfigurasi ATmega2560 (vektor, USART1–3, ruang data +0x100) ditulis SimIDE sendiri karena paket hanya membawa tabel ATmega328P.
