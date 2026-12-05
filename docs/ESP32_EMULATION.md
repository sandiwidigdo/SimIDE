# Dokumentasi Teknis Emulasi ESP32 & ESP32-C3 SuperMini — SimIDE

> **Aturan Pemeliharaan Dokumen:** Perbarui dokumen ini setiap kali ada perubahan pada model board ESP32, koordinat SVG/pinout, pemetaan GPIO, atau integrasi `arduino-cli` / QEMU.

---

## 1. Keluarga Board ESP32 yang Didukung

Definisi board berada di `src/02_boards_and_subassembly_presets.js` (`WOKWI_BOARDS`, `WOKWI_DIRECT_NATURAL_SIZES`, `WOKWI_NATIVE_PIN_INFO`, dan `WOKWI_PIN_NAME_ALIASES`):

| Board ID / Type | Model Fisik | Ukuran Kanvas (`w × h`) | Jumlah Pin | Arsitektur |
| :--- | :--- | :--- | :--- | :--- |
| `board-esp32-c3-devkitm-1` (`esp_bridge` pada `mega1`) | **ESP32-C3 SuperMini** | `108 × 141 px` | 16 lubang *keyhole* (8 kiri, 8 kanan) | RISC-V RV32IMC |
| `simide-esp32-devkit-v1` (`esp_bridge` pada `mega2`) | **ESP32 DevKit V1 (30-pin)** | `112 × 210 px` | 30 pin (15 kiri, 15 kanan) | Xtensa LX6 |
| `board-esp32-s3-devkitc-1` | **ESP32-S3 DevKitC-1** | `126 × 308 px` | 44 pin | Xtensa LX7 |
| `board-esp32-c6-devkitc-1` | **ESP32-C6 DevKitC-1** | `126 × 254 px` | 30+ pin | RISC-V |
| `board-esp32-s2-devkitm-1` | **ESP32-S2 DevKitM-1** | `126 × 260 px` | 30+ pin | Xtensa LX7 |
| `board-xiao-esp32-c3` / `c6` / `s3` | **Seeed Studio XIAO ESP32** | `126 × 194 px` | 14 pin | RISC-V / Xtensa |

---

## 2. Spesifikasi Visual & Pinout 1:1 **ESP32-C3 SuperMini**

ESP32-C3 SuperMini digunakan sebagai jembatan Wi-Fi + RS485 + pemantau suhu pada node `mega1_groundtank_v22_8` (`esp_bridge`).

### 2.1 Geometri SVG (`ESP32_C3_SUPERMINI_PURE_SVG`)
- **Sumber**: Diekstrak dari `ESP32 C3 Super Mini.svg` di `src/03_canvas_svg_and_wiring.js`.
- **`viewBox`**: `0 0 253.332 331` dengan orientasi **vertikal** (konektor USB-C di sisi atas, antena keramik di sisi bawah).
- **Transformasi Grup**: Menggunakan **satu** transformasi `<g transform="translate(0 14.054)"><g transform="translate(0 316.946) rotate(-90)">` agar seluruh elemen PCB, tombol `BOOT`/`RST`, chip QFN-32, dan 16 pad *keyhole* emas terpasang vertikal tanpa rotasi ganda.
- **Dimensi Kanvas**: `108.0 × 141.0 px` (`WOKWI_DIRECT_NATURAL_SIZES["wokwi-esp32-c3-supermini"]`).

### 2.2 Pemetaan Koordinat 16 Lubang Pin (`WOKWI_NATIVE_PIN_INFO`)

Setiap terminal pin dipetakan tepat di titik pusat lubang hitam pada pad *keyhole* emas (`x = 8.3 px` di kiri, `x = 99.7 px` di kanan):

| Sisi Kiri (`x = 8.3`) | `y` (px) | Fungsi Utama | Sisi Kanan (`x = 99.7`) | `y` (px) | Fungsi Utama |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`5`** | `15.6` | GPIO5 / A5 / SPI MISO | **`5V`** | `15.6` | Input Daya +5V |
| **`6`** | `30.8` | GPIO6 / SPI MOSI | **`GND`** | `30.8` | Common Ground (0V) |
| **`7`** | `46.0` | GPIO7 / SPI SS | **`3V3`** | `46.0` | Output +3.3V (ke Level Shifter `LV_3V3`) |
| **`8`** | `61.3` | GPIO8 / I2C SDA / Onboard LED | **`4`** | `61.3` | GPIO4 / A4 / UART1 RX (`RX4` ← RS485 A+) |
| **`9`** | `76.5` | GPIO9 / I2C SCL / BOOT | **`3`** | `76.5` | GPIO3 / A3 / UART1 TX (`TX3` → RS485 B-) |
| **`10`** | `91.7` | GPIO10 / General GPIO | **`2`** | `91.7` | GPIO2 / A2 / ADC1_CH2 |
| **`20`** | `106.9` | GPIO20 / UART0 RX | **`1`** | `106.9` | GPIO1 / A1 / ADC1_CH1 |
| **`21`** | `122.2` | GPIO21 / UART0 TX | **`0`** | `122.2` | GPIO0 / A0 / XTAL_32K_P |

### 2.3 Alias Pin (`WOKWI_PIN_NAME_ALIASES`)
Untuk kompatibilitas dengan `diagram.json` lama maupun nama netlist UART:
- `RX4`, `IO4`, `GPIO4`, `A4`, `SCK` → dipetakan ke pin **`4`**
- `TX3`, `IO3`, `GPIO3`, `A3` → dipetakan ke pin **`3`**
- `V5`, `VCC`, `VIN`, `+5V` → dipetakan ke pin **`5V`**
- `3.3V`, `+3.3V` → dipetakan ke pin **`3V3`**

---

## 3. Arsitektur Kompilasi & Eksekusi ESP32

### 3.1 Jalur Kompilasi (`arduino-cli`)
1. Pengguna memilih target board di dropdown atau otomatis dideteksi oleh `autoDetectAndApplyInoBoard` (`src/04_json_sync_and_firmware_sim.js`).
2. `POST /sim/compile` pada `simide_bridge.py` mencari biner `arduino-cli` melalui `find_arduino_cli_binary()` (PATH, Arduino IDE 2.x, atau folder lokal).
3. Untuk ESP32/ESP32-C3, hasil kompilasi `.bin` dikembalikan ke frontend bersama log kompilasi, ukuran flash, dan status sukses/error.

### 3.2 Jalur Emulasi (*Dual-Engine*)
- **Mode Behavioral / HIL (Default untuk Simulasi Klaster IoT)**:
  - `stepFirmwareSimulation` mengevaluasi konektivitas jalur daya (`esp_vcc` + `esp_gnd`), komunikasi UART/RS485 (`rs485_bus_a` + `rs485_bus_b` + `uart_tx` + `uart_rx`), suhu chip `esp32_temp`, status kipas pendingin, dan RSSI Wi-Fi.
  - Data node diteruskan ke `simide_bridge.py` dan *Dashboard* Flask (`Dashboard_V13_36.py` / `V13_41.py`) tanpa perlu *booting* image OS yang lambat.
- **Mode True Binary QEMU (`find_espressif_qemu_binary`)**:
  - `simide_bridge.py` mendeteksi `qemu-system-riscv32` (untuk ESP32-C3 / C6) dan `qemu-system-xtensa` (untuk ESP32 / S3) dari `~/.espressif/tools/qemu-*`, Homebrew (`/opt/homebrew/bin`), atau `/usr/local/bin`.
  - Mendukung jembatan serial TCP/RFC2217 melalui endpoint `/sim/rfc2217` untuk menghubungkan output UART QEMU ke Serial Monitor SimIDE.

---

## 4. Penanganan `upgradeSchematicWithPowerAndRs485Chain`

Setiap kali `diagram.json` lama atau cache `localStorage` dimuat untuk preset `mega1`, fungsi `upgradeSchematicWithPowerAndRs485Chain` di `src/02_boards_and_subassembly_presets.js` otomatis memastikan:
1. `esp_bridge` bertipe `board-esp32-c3-devkitm-1` dengan ukuran `108 × 141`, tanpa atribut `rotate` sisa, dan memiliki daftar 16 pin lengkap.
2. Rantai daya (`pwr_adapter` → `buck_5v` → `tb_pwr_dist` → `mcu1`) serta rantai komunikasi (`mcu1` ↔ `level_shifter` ↔ `rs485_mod` ↔ `esp_bridge`) tetap terhubung utuh.

---

## 5. Arsitektur Hibrida `SignalRouter` (`gpio_out_sel[40]`) & `PinManager`

SimIDE memodelkan matriks perutean sinyal perangkat keras ESP32 (`GPIO_FUNCx_OUT_SEL_CFG_REG` / `gpio_out_sel[40]`) secara 1:1 di *frontend* (`src/04_json_sync_and_firmware_sim.js`) dan *backend* (`simide_bridge.py`).

### 5.1 Konstanta Signal ID (`ESP32_SIGNAL_IDS`)
- **LEDC High-Speed Channels (`0..7`)**: Signal ID `72..79` (`ledcSignalForChannel(ch)`)
- **LEDC Low-Speed Channels (`8..15`)**: Signal ID `80..87`
- **RMT WS2812 Channels (`0..3`)**: Signal ID `88..91` (`rmtSignalForChannel(ch)`)
- **UART1 RXD / TXD**: Signal ID `17`
- **I2CEXT0 SCL / SDA**: Signal ID `29` / `30`
- **SPI MOSI / MISO / CLK / CS0**: Signal ID `63` / `64` / `65` / `66`

### 5.2 Mode Kerja Hibrida (`SimIdeSignalRouter`)
1. **Mode Biner / QEMU (`replaceSnapshot(outSelArray)`)**: Menerima array 40-entri `gpio_out_sel` dari QEMU/backend, menghitung *diff* `{ routed, cleared }` secara instan, dan memperbarui tabel rute tanpa *broadcast*.
2. **Mode Behavioral / Fast-Parse `.ino` (`syncFromInoSource(inoText)`)**: Mengekstrak otomatis panggilan `ledcAttachPin(pin, ch)`, `ledcAttachChannel(pin, freq, bits, ch)`, `ledcAttach(pin, freq, bits)`, `Wire.begin(sda, scl)`, `Serial1.begin(baud, cfg, rx, tx)`, dan `Adafruit_NeoPixel(..., pin, ...)` dari kode `.ino` beserta resolusi konstanta `#define` / `const int`.
3. **1-to-N Signal Fan-Out & Zero Broadcast Isolation**: `pinManager.updateLedcDuty("esp_bridge", ch, dutyPct)` meneruskan sinyal PWM hanya ke pin-pin fisik yang terdaftar di `router.pinsForSignal(sigId)` (mendukung *fan-out* satu sinyal ke banyak GPIO sekaligus tanpa membocorkan PWM ke pin lain).
4. **Kontrol Interaktif di Popover ESP32 (`src/03_canvas_svg_and_wiring.js`)**: Mengklik modul `esp_bridge` di kanvas menampilkan daftar rute aktif `gpio_out_sel`, *slider* duty cycle `LEDC_HS_CH0`, serta pemilih *Attach GPIO* secara *real-time*.
5. **Endpoint HTTP Backend (`simide_bridge.py`)**:
   - `GET /sim/gpio_matrix`: Mengambil tabel rute `gpio_out_sel` dan status 16 kanal LEDC.
   - `POST /sim/gpio_matrix`: Memperbarui rute pin (`{pin, signal_id}`), menghapus rute (`{clear_pin}`), atau menerapkan *snapshot* 40-entri (`{snapshot: [...]}`).
   - `POST /sim/ledc_duty`: Mengatur *duty cycle* kanal LEDC (`{channel, duty_pct}`) dan mengembalikan daftar pin fisik yang terpengaruh.

---

## Pembaruan 20 November 2026 — Validasi Pin Board & Pemakaian Pin dari Firmware
- `simideResolveBoardPinSpec(boardId)` (src/04) menyediakan GPIO valid, pin flash, dan pin input-only per board. ESP32-C3: GPIO 0–21 valid; GPIO 12–17 = pin flash/SPI (ERC-FW-003). Field `gpioCount`/`validGpios`/`flashPins` di `WOKWI_BOARDS` (src/02) menimpa tabel bawaan.
- `simideExtractFirmwarePinUsage(code, boardId)` membaca `#define`, `const`, A0–A15, `pinMode/digitalRead/digitalWrite/analogRead/analogWrite/ledcAttach*/attachInterrupt`, pin bus Serial1–3/Wire, serta parameter fungsi helper (≤3 level). Contoh C3 V13: GPIO3 TX, GPIO4 RX (Serial1), GPIO6 kipas (output).
- Rute ESP32 yang tidak dipakai firmware (mis. GPIO8 pada mega1 v23) tidak lagi digerakkan.

## Pembaruan 20 November 2026 (Permintaan 26) — Timing UART / RS485 dari Firmware

- `src/04b` membaca dari firmware MCU dan bridge node aktif: `SerialX.begin(baud[, SERIAL_8N1][, rx, tx])` (konstanta `#define`/`const` dan SoftwareSerial ikut dikenali), pin DE/RE RS485, jendela `digitalWrite(DE, HIGH) … LOW`, `flush()` setelah tulisan terakhir, `delayMicroseconds` di sekitarnya, dan ukuran frame terbesar.
- Hitungan: 1 byte = (start + data + parity + stop) / baud — 19200 8N1 = 520,8 µs, 115200 8N1 = 86,8 µs; t3.5 Modbus = 3,5 karakter (tetap 1,75 ms di atas 19200 baud). Timeline µs DE/TX per byte ditampilkan di tab Analyzer.
- Check run ERC-BUS-001 (DE dilepas tanpa `flush()`), ERC-BUS-002 (baud/format MCU ↔ bridge berbeda), ERC-BUS-003 (tulisan RS485 di luar jendela DE).
- Proyek contoh: Mega 1 Serial2 19200 ↔ ESP32-C3 Serial1 19200 (`SERIAL_8N1`, RX_PIN/TX_PIN) via modul auto-direction; Mega 2 Serial2 115200 ↔ ESP32 DevKit Serial2 115200 dengan `RS485_DE_RE` pin 4, `delayMicroseconds(80)` sebelum/sesudah, `flush()` sebelum DE LOW → tidak ada pesan.
- Model perilaku tetap memperlakukan pertukaran data per langkah 1 s; timing µs dihitung analitis, bukan disimulasikan bit-per-bit.

## Pembaruan 2 Desember 2026 (Permintaan 132) — Firmware twin (mode ketiga)
Selain Behavioral/HIL dan QEMU: **firmware twin** — `.ino` dikompilasi untuk komputer ini terhadap shim `assets/hostsim/` dan dijalankan sebagai proses; dipakai dashboard BLE (src/04d) agar logika firmware asli (PIN, perintah, state machine) menjawab. Library yang didukung: Arduino core, Preferences, OneWire, DallasTemperature, BLE server (Bluedroid), esp_task_wdt. Library lain → build gagal dengan daftar header, dashboard kembali behavioral.
