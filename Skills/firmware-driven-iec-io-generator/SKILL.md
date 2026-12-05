---
name: firmware-driven-iec-io-generator
description: Derive PLC/MCU I/O classifications (DI, DO, AI, AO/PWM, bus) directly from embedded firmware (.ino/C++) to annotate IEC schematic interruption points and PLC I/O overview report pages, render IEC 60617 mechanical links and device function text as router obstacles, provide a non-destructive Generate from Firmware preview workflow, infer the target board and main-vs-companion role from the firmware, auto-generate a wiring diagram, and keep platformio.ini / project TOML in step with the active firmware without overwriting hand edits. Use when coupling microcontroller firmware pin definitions to IEC 61082-1 schematics, generating PLC I/O tables, or automating schematic function text and mechanical link creation.
---
# Firmware-Driven IEC I/O Overview and Schematic Generator

Bridge embedded firmware (`.ino` / C++) and IEC 61082-1 electrical documentation so pin directions, I/O overview tables, device function text, and mechanical links stay synchronized without overwriting manual engineering edits.

## When to Use

- Annotating interruption-point cross-reference labels with live MCU/PLC I/O types (`DI`, `DO`, `AI`, `AO(PWM)`, bus names) parsed from firmware.
- Generating a dynamic **PLC / MCU I/O overview** report page (`Controller`, `Pin`, `I/O`, `Firmware symbol`, `Field device`, `Page`) directly from active firmware and net connectivity.
- Adding IEC 60617 italic function text above devices and dashed mechanical link lines between paired devices.
- Building a non-destructive "Generate from firmware" wizard that proposes metadata with preview, checkboxes, and inline editing.

## Steps

### 1. Classify MCU/PLC Pin I/O Live from Firmware

1. Parse the active firmware sketch (`#define`, `const int`, `pinMode`, `analogRead`, `analogWrite`, I2C/SPI/UART init) via a helper (`simideMcuPinIo`) that maps each physical MCU pin to:
   - I/O class: `DI`, `DO`, `AI`, `AO(PWM)`, or bus role (`I2C_SDA`, `UART_TX`, etc.).
   - Firmware symbol name (e.g., `TRIG1`, `PUMP_TRA`).
2. Avoid storing stale copies of firmware I/O classifications in `diagram.json`; compute them live during render so firmware edits immediately reflect on schematics.
3. Enrich interruption-point labels connected to an MCU pin with the live I/O class (e.g., `-U1:22 DO /3.4`), reusing the exact same label bounding-box geometry for router obstacle avoidance.
4. Add a dynamic **PLC I/O overview** report page (`kind: "iolist"`) listing `Controller`, `Pin`, `I/O`, `Firmware symbol`, `Field device`, and `Page` with automatic continuation pages.

### 2. Render Device Function Text and IEC 60617 Mechanical Links

1. **Function text (`part.attrs.funcText`):** Render italic functional text directly above the device symbol on Schematic (Pages) view.
2. **Mechanical link (`part.attrs.mechLink`):** Store the target device ID on both linked devices (bidirectional invariant) and draw one IEC 60617 dashed mechanical coupling line per pair between devices on the same schematic page.
3. Expose **Function** and **Mech. link** rows in the component popover strictly when in Schematic (Pages) view (hide in physical Wiring view).
4. Register both function-text boxes and mechanical-link corridors as obstacles in the schematic auto-arrange obstacle collector (e.g., alongside `simideContactMirrorRects`) so conductors and auto-arranged parts never cross them.

### 3. Build a Non-Destructive "Generate from Firmware" Preview Flow

1. Trace each MCU pin defined in firmware across the schematic net graph to its connected field device.
2. Propose `funcText` for each matched device:
   - Prefer the inline comment on the `#define` / `const` line if present.
   - Otherwise humanize the firmware symbol name (e.g., `PUMP_TRA` -> `Pump TRA`, `TRIG1` -> `Trigger 1`).
3. Propose `mechLink` pairs by detecting complementary contact/control symbol pairs on the same page (`*_NO` / `*_NC`, `*_AUTO` / `*_MAN`, `*_START` / `*_STOP`).
4. Present all proposals in a preview dialog with per-row checkboxes and editable text fields:
   - **Never overwrite** existing non-empty `funcText` or `mechLink` values already authored by the user.
   - Apply approved proposals in a single undoable history transaction.

### 4. Infer Board, Role and Build Configs from the Active Firmware

1. **Board:** classify from includes and APIs, not only from Wi-Fi headers — `BLEDevice`, `NimBLEDevice`, `BluetoothSerial`, `Preferences`, `esp_task_wdt`, `esp_system`, `ledcAttach`, `ESP.restart` all mean ESP32; `C3`/`S3` in the name or `CONFIG_IDF_TARGET_*` pick the variant. Never let ESP32 GPIO numbers (25–39) trigger an "Arduino Mega" guess.
2. **Role:** an ESP32 sketch is a *companion/bridge* only when the node also has a real non-ESP main firmware (more than an empty starter sketch) or the file name says "bridge"; a stand-alone ESP32 project is the main MCU. Use one shared classifier in the UI and the backend.
3. **Build configs:** when a main firmware becomes active, write `platformio.ini` (env/platform/board from the board, `monitor_speed` from `Serial.begin`, `lib_deps` only for recognised headers, unknown headers listed as a comment) and the project TOML (`firmware`, `diagram`, `board`). Rewrite a file only when it is missing, still the untouched starter, or carries a generated marker line; otherwise keep it and report "kept (edited by user)".

### 5. Auto-Generate the Diagram from the Firmware

- Strip prefixes like `PIN_`, `GPIO_`, `IO_` before classifying names (`PIN_BTN_ON` is a button, `PIN_MOTOR` a relay).
- `OneWire <name>(PIN)` (+ DallasTemperature) → a DS18B20 part wired to that pin; a `FAN` output with MOSFET/`ledcWrite`/`analogWrite` evidence → a MOSFET driver, not a relay.
- **A generated diagram must pass the Check run clean:** wire every supply / 0 V pin (1-Wire VDD + 0 V + a DQ pull-up, value only when the firmware states it; a MOSFET with its load and an external supply terminal whose voltage is left to the component rating), never reuse an example project's part ids (they drag in its sub-assemblies and expected wiring), and never check a generated schematic against an example preset.
- Optional extras chosen by the user are drawn only when the firmware can use them (no ESP32 bridge next to an ESP32 main MCU; no RS485 transceiver without RS485/UART code). Use the board's own I2C pins (ESP32 21/22).

## Verification

- Load a sketch with `pinMode(22, OUTPUT)` and `#define TRIG1 22`, confirm the interruption point shows `-U1:22 DO /...` and the `PLC I/O overview` page lists pin `22` as `DO` / `TRIG1`.
- Run **Generate from firmware**, verify pre-existing `funcText` is preserved untouched, edit one proposal in preview, apply, and verify Undo reverts all generated entries cleanly.
- Run Auto-Arrange on a page containing `funcText` and `mechLink` and verify zero wire/label overlaps.

## Gotchas

- A new project's empty starter sketch must not count as "the main firmware", or every later ESP32 sketch is filed as a companion and never becomes active.
- Test the generator with a synthetic firmware that mirrors real naming patterns (prefixed pin names, `const uint8_t` pins, 1-Wire objects), never with a user's project file.

- Devices nested inside sub-assemblies terminate at the parent symbol pins on the root net graph, so explicitly document or handle sub-assembly boundaries rather than silently dropping them.
- Always maintain bidirectional consistency when setting or clearing `mechLink` on a pair of devices so orphan half-links never linger after deleting or renaming a device.
- Keep symbol family/header font sizes locked to scale `1.0` (ellipsizing with `...` when tight) rather than shrinking with page frame scale, so multi-page print typography stays uniform.
