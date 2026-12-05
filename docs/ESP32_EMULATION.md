# ESP32 & ESP32-C3 SuperMini Emulation Technical Documentation — SimIDE

> **Document Maintenance Rule:** Update this document whenever the ESP32 board model, SVG coordinates/pinout, GPIO mapping, or `arduino-cli` / QEMU integration changes.

---

## 1. Supported ESP32 Board Families

Board definitions are in `src/02_boards_and_subassembly_presets.js` (`WOKWI_BOARDS`, `WOKWI_DIRECT_NATURAL_SIZES`, `WOKWI_NATIVE_PIN_INFO`, and `WOKWI_PIN_NAME_ALIASES`):

| Board ID / Type | Physical Model | Canvas Size (`w × h`) | Pin Count | Architecture |
| :--- | :--- | :--- | :--- | :--- |
| `board-esp32-c3-devkitm-1` (`esp_bridge` on `mega1`) | **ESP32-C3 SuperMini** | `108 × 141 px` | 16 *keyhole* holes (8 left, 8 right) | RISC-V RV32IMC |
| `simide-esp32-devkit-v1` (`esp_bridge` on `mega2`) | **ESP32 DevKit V1 (30-pin)** | `112 × 210 px` | 30 pins (15 left, 15 right) | Xtensa LX6 |
| `board-esp32-s3-devkitc-1` | **ESP32-S3 DevKitC-1** | `126 × 308 px` | 44 pins | Xtensa LX7 |
| `board-esp32-c6-devkitc-1` | **ESP32-C6 DevKitC-1** | `126 × 254 px` | 30+ pins | RISC-V |
| `board-esp32-s2-devkitm-1` | **ESP32-S2 DevKitM-1** | `126 × 260 px` | 30+ pins | Xtensa LX7 |
| `board-xiao-esp32-c3` / `c6` / `s3` | **Seeed Studio XIAO ESP32** | `126 × 194 px` | 14 pins | RISC-V / Xtensa |

---

## 2. Visual Specification & 1:1 Pinout of the **ESP32-C3 SuperMini**

The ESP32-C3 SuperMini is used as the Wi-Fi bridge + RS485 + temperature monitor on node `mega1_groundtank_v22_8` (`esp_bridge`).

### 2.1 SVG Geometry (`ESP32_C3_SUPERMINI_PURE_SVG`)
- **Source**: Extracted from `ESP32 C3 Super Mini.svg` in `src/03_canvas_svg_and_wiring.js`.
- **`viewBox`**: `0 0 253.332 331` with a **vertical** orientation (USB-C connector on the top side, ceramic antenna on the bottom side).
- **Group Transform**: Uses **one** transform `<g transform="translate(0 14.054)"><g transform="translate(0 316.946) rotate(-90)">` so that all PCB elements, the `BOOT`/`RST` buttons, the QFN-32 chip, and the 16 gold *keyhole* pads are mounted vertically without double rotation.
- **Canvas Dimensions**: `108.0 × 141.0 px` (`WOKWI_DIRECT_NATURAL_SIZES["wokwi-esp32-c3-supermini"]`).

### 2.2 Coordinate Mapping of the 16 Pin Holes (`WOKWI_NATIVE_PIN_INFO`)

Each pin terminal is mapped exactly to the center of the black hole on the gold *keyhole* pad (`x = 8.3 px` on the left, `x = 99.7 px` on the right):

| Left Side (`x = 8.3`) | `y` (px) | Main Function | Right Side (`x = 99.7`) | `y` (px) | Main Function |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`5`** | `15.6` | GPIO5 / A5 / SPI MISO | **`5V`** | `15.6` | +5V Power Input |
| **`6`** | `30.8` | GPIO6 / SPI MOSI | **`GND`** | `30.8` | Common Ground (0V) |
| **`7`** | `46.0` | GPIO7 / SPI SS | **`3V3`** | `46.0` | +3.3V Output (to Level Shifter `LV_3V3`) |
| **`8`** | `61.3` | GPIO8 / I2C SDA / Onboard LED | **`4`** | `61.3` | GPIO4 / A4 / UART1 RX (`RX4` ← RS485 A+) |
| **`9`** | `76.5` | GPIO9 / I2C SCL / BOOT | **`3`** | `76.5` | GPIO3 / A3 / UART1 TX (`TX3` → RS485 B-) |
| **`10`** | `91.7` | GPIO10 / General GPIO | **`2`** | `91.7` | GPIO2 / A2 / ADC1_CH2 |
| **`20`** | `106.9` | GPIO20 / UART0 RX | **`1`** | `106.9` | GPIO1 / A1 / ADC1_CH1 |
| **`21`** | `122.2` | GPIO21 / UART0 TX | **`0`** | `122.2` | GPIO0 / A0 / XTAL_32K_P |

### 2.3 Pin Aliases (`WOKWI_PIN_NAME_ALIASES`)
For compatibility with old `diagram.json` files as well as UART netlist names:
- `RX4`, `IO4`, `GPIO4`, `A4`, `SCK` → mapped to pin **`4`**
- `TX3`, `IO3`, `GPIO3`, `A3` → mapped to pin **`3`**
- `V5`, `VCC`, `VIN`, `+5V` → mapped to pin **`5V`**
- `3.3V`, `+3.3V` → mapped to pin **`3V3`**

---

## 3. ESP32 Compilation & Execution Architecture

### 3.1 Compilation Path (`arduino-cli`)
1. The user selects the target board in the dropdown or it is detected automatically by `autoDetectAndApplyInoBoard` (`src/04_json_sync_and_firmware_sim.js`).
2. `POST /sim/compile` in `simide_bridge.py` looks for the `arduino-cli` binary via `find_arduino_cli_binary()` (PATH, Arduino IDE 2.x, or a local folder).
3. For ESP32/ESP32-C3, the compiled `.bin` is returned to the frontend together with the compile log, flash size, and success/error status.

### 3.2 Emulation Path (*Dual-Engine*)
- **Behavioral / HIL Mode (Default for IoT Cluster Simulation)**:
  - `stepFirmwareSimulation` evaluates power path connectivity (`esp_vcc` + `esp_gnd`), UART/RS485 communication (`rs485_bus_a` + `rs485_bus_b` + `uart_tx` + `uart_rx`), the `esp32_temp` chip temperature, cooling fan status, and Wi-Fi RSSI.
  - Node data is forwarded to `simide_bridge.py` and the Flask *Dashboard* (`Dashboard_V13_36.py` / `V13_41.py`) without needing to *boot* a slow OS image.
- **True Binary QEMU Mode (`find_espressif_qemu_binary`)**:
  - `simide_bridge.py` detects `qemu-system-riscv32` (for ESP32-C3 / C6) and `qemu-system-xtensa` (for ESP32 / S3) from `~/.espressif/tools/qemu-*`, Homebrew (`/opt/homebrew/bin`), or `/usr/local/bin`.
  - Supports a TCP/RFC2217 serial bridge via the `/sim/rfc2217` endpoint to connect QEMU UART output to the SimIDE Serial Monitor.

---

## 4. Handling `upgradeSchematicWithPowerAndRs485Chain`

Whenever an old `diagram.json` or `localStorage` cache is loaded for the `mega1` preset, the function `upgradeSchematicWithPowerAndRs485Chain` in `src/02_boards_and_subassembly_presets.js` automatically ensures:
1. `esp_bridge` is of type `board-esp32-c3-devkitm-1` with size `108 × 141`, without a leftover `rotate` attribute, and has the full list of 16 pins.
2. The power chain (`pwr_adapter` → `buck_5v` → `tb_pwr_dist` → `mcu1`) and the communication chain (`mcu1` ↔ `level_shifter` ↔ `rs485_mod` ↔ `esp_bridge`) remain fully connected.

---

## 5. Hybrid `SignalRouter` (`gpio_out_sel[40]`) & `PinManager` Architecture

SimIDE models the ESP32 hardware signal routing matrix (`GPIO_FUNCx_OUT_SEL_CFG_REG` / `gpio_out_sel[40]`) 1:1 in the *frontend* (`src/04_json_sync_and_firmware_sim.js`) and the *backend* (`simide_bridge.py`).

### 5.1 Signal ID Constants (`ESP32_SIGNAL_IDS`)
- **LEDC High-Speed Channels (`0..7`)**: Signal ID `72..79` (`ledcSignalForChannel(ch)`)
- **LEDC Low-Speed Channels (`8..15`)**: Signal ID `80..87`
- **RMT WS2812 Channels (`0..3`)**: Signal ID `88..91` (`rmtSignalForChannel(ch)`)
- **UART1 RXD / TXD**: Signal ID `17`
- **I2CEXT0 SCL / SDA**: Signal ID `29` / `30`
- **SPI MOSI / MISO / CLK / CS0**: Signal ID `63` / `64` / `65` / `66`

### 5.2 Hybrid Operating Mode (`SimIdeSignalRouter`)
1. **Binary / QEMU Mode (`replaceSnapshot(outSelArray)`)**: Receives the 40-entry `gpio_out_sel` array from QEMU/backend, computes the `{ routed, cleared }` *diff* instantly, and updates the route table without a *broadcast*.
2. **Behavioral / Fast-Parse `.ino` Mode (`syncFromInoSource(inoText)`)**: Automatically extracts the calls `ledcAttachPin(pin, ch)`, `ledcAttachChannel(pin, freq, bits, ch)`, `ledcAttach(pin, freq, bits)`, `Wire.begin(sda, scl)`, `Serial1.begin(baud, cfg, rx, tx)`, and `Adafruit_NeoPixel(..., pin, ...)` from the `.ino` code along with resolution of `#define` / `const int` constants.
3. **1-to-N Signal Fan-Out & Zero Broadcast Isolation**: `pinManager.updateLedcDuty("esp_bridge", ch, dutyPct)` forwards the PWM signal only to the physical pins registered in `router.pinsForSignal(sigId)` (supports *fan-out* of one signal to many GPIOs at once without leaking PWM to other pins).
4. **Interactive Controls in the ESP32 Popover (`src/03_canvas_svg_and_wiring.js`)**: Clicking the `esp_bridge` module on the canvas shows the list of active `gpio_out_sel` routes, the `LEDC_HS_CH0` duty cycle *slider*, and the *Attach GPIO* selector in *real time*.
5. **Backend HTTP Endpoints (`simide_bridge.py`)**:
   - `GET /sim/gpio_matrix`: Fetches the `gpio_out_sel` route table and the state of the 16 LEDC channels.
   - `POST /sim/gpio_matrix`: Updates a pin route (`{pin, signal_id}`), clears a route (`{clear_pin}`), or applies a 40-entry *snapshot* (`{snapshot: [...]}`).
   - `POST /sim/ledc_duty`: Sets the *duty cycle* of an LEDC channel (`{channel, duty_pct}`) and returns the list of affected physical pins.

---

## Update 20 Nov 2026 — Board Pin Validation & Pin Usage from Firmware
- `simideResolveBoardPinSpec(boardId)` (src/04) provides valid GPIOs, flash pins, and input-only pins per board. ESP32-C3: GPIO 0–21 valid; GPIO 12–17 = flash/SPI pins (ERC-FW-003). The `gpioCount`/`validGpios`/`flashPins` fields in `WOKWI_BOARDS` (src/02) override the default table.
- `simideExtractFirmwarePinUsage(code, boardId)` reads `#define`, `const`, A0–A15, `pinMode/digitalRead/digitalWrite/analogRead/analogWrite/ledcAttach*/attachInterrupt`, the Serial1–3/Wire bus pins, and helper function parameters (≤3 levels). C3 V13 example: GPIO3 TX, GPIO4 RX (Serial1), GPIO6 fan (output).
- ESP32 routes not used by the firmware (e.g. GPIO8 on mega1 v23) are no longer driven.

## Update 20 Nov 2026 (Request 26) — UART / RS485 Timing from Firmware

- `src/04b` reads from the MCU firmware and the active node's bridge: `SerialX.begin(baud[, SERIAL_8N1][, rx, tx])` (`#define`/`const` constants and SoftwareSerial are also recognized), the RS485 DE/RE pin, the `digitalWrite(DE, HIGH) … LOW` window, `flush()` after the last write, `delayMicroseconds` around it, and the largest frame size.
- Calculation: 1 byte = (start + data + parity + stop) / baud — 19200 8N1 = 520.8 µs, 115200 8N1 = 86.8 µs; Modbus t3.5 = 3.5 characters (fixed at 1.75 ms above 19200 baud). The µs DE/TX timeline per byte is shown in the Analyzer tab.
- Check run ERC-BUS-001 (DE released without `flush()`), ERC-BUS-002 (MCU ↔ bridge baud/format differ), ERC-BUS-003 (RS485 write outside the DE window).
- Sample project: Mega 1 Serial2 19200 ↔ ESP32-C3 Serial1 19200 (`SERIAL_8N1`, RX_PIN/TX_PIN) via an auto-direction module; Mega 2 Serial2 115200 ↔ ESP32 DevKit Serial2 115200 with `RS485_DE_RE` pin 4, `delayMicroseconds(80)` before/after, `flush()` before DE LOW → no messages.
- The behavioral model still treats data exchange per 1 s step; µs timing is computed analytically, not simulated bit by bit.

## Update 2 Dec 2026 (Request 132) — Firmware twin (third mode)
In addition to Behavioral/HIL and QEMU: **firmware twin** — the `.ino` is compiled for this computer against the `assets/hostsim/` shim and run as a process; used by the BLE dashboard (src/04d) so that the real firmware logic (PIN, commands, state machine) answers. Supported libraries: Arduino core, Preferences, OneWire, DallasTemperature, BLE server (Bluedroid), esp_task_wdt. Other libraries → the build fails with a list of headers, and the dashboard falls back to behavioral.
