---
name: mcu-firmware-sim-logic-analyzer
description: Build browser-side microcontroller firmware interpreters (.ino/C++), virtual peripheral engines (GPIO, PWM, ADC, I2C/OLED, UART/RS485), 2-way diagram JSON sync, signal trace logic analyzers (CSV/VCD export), and automated fault-injection scenario runners. Use whenever simulating Arduino/ESP32 sketches in JavaScript, capturing time-series digital/analog waveforms, analyzing UART/RS485 bus timing, or verifying firmware state machines against fault scenarios and golden traces.
---
# MCU Firmware Simulator, Logic Analyzer & Scenario Runner

Run microcontroller firmware sketches directly in the browser against virtual peripherals, record digital/analog signal traces with CSV/VCD export and UART/RS485 bus timing analysis, and execute automated fault-injection scenario tests against firmware state machines.

## When to Use

- Interpreting Arduino/ESP32 `.ino` sketches in pure JavaScript without a cloud compiler (`pinMode`, `digitalWrite`, `analogRead`, `analogWrite`, `Serial`, `Wire`/OLED, `millis`).
- Synchronizing schematic wiring (`diagram.json`) bidirectionally with pin assignments and firmware declarations.
- Building an in-browser Logic Analyzer and Serial Plotter that captures timestamped transitions and exports CSV or IEEE 1364 VCD waveforms.
- Analyzing UART / RS485 frame timing (baud rate, frame bits, DE/RE turnaround overlap) and running automated fault-injection scenarios against firmware state transitions.

## Core Architecture

1. **Board Pinout & Expression Evaluator:** Map logical board pin names (`D2`, `A0`, `GPIO13`) to canonical channels (`resolveBoardPinSpec`, `mapPinNameToGpio`). Strip comments/strings/casts safely (`stripCommentsAndStrings`, `stripCasts`) and evaluate C-like expressions (`tokenize`, `evalExpr`, ternary branches) without using unsafe `eval()`.
2. **Virtual Peripheral Loop:** Drive simulated time (`millis()`) deterministically in discrete ticks, executing `setup()` once and `loop()` repeatedly while updating virtual GPIO, PWM duty cycles, ADC sensor inputs, I2C OLED framebuffers, and UART/RS485 TX/RX buffers.
3. **Signal Trace Recorder & Bus Timing Analyzer:** Record state changes into lane-grouped traces (`createTrace`, `traceValueAt`, `traceTransitions`), parse `Serial.print` plotter lines (`parsePlotLine`), compute UART/RS485 bit/frame timing (`uartFrameBits`, `rs485FrameTimeline`), and export standard CSV (`traceToCsv`) or VCD (`traceToVcd`).
4. **Scenario & Golden-Trace Runner:** Extract firmware state machines (`extractStateMachines`), apply timed fault/stimulus actions (sensor spike, open wire, power drop), assert expected transitions (`evaluateScenario`, `compareTransitions`), and diff live waveforms against saved golden traces (`goldenFromTrace`, `compareGolden`).

## Steps

### 1. Parse and Execute Firmware Safely in Browser JS

1. Preprocess `.ino` source by stripping `//` and `/* */` comments while preserving line numbers (`lineAt`) for diagnostics.
2. Parse `#define` constants, global variables, pin macros, and function bodies with balanced brace/paren scanners (`matchBrace`, `matchClose`, `splitTopLevel`).
3. Evaluate arithmetic, bitwise, comparison, logical, and ternary expressions through a recursive-descent evaluator (`evalExpr`) bound to a sandboxed variable scope.
4. Expose virtual hardware APIs (`digitalRead`, `digitalWrite`, `analogRead`, `analogWrite`, `Serial.println`, OLED draw calls) that read/write the shared simulation state store.

### 2. Record Signal Traces and Export CSV / VCD

1. Store transitions sparsely as `(tMs, value)` pairs per signal lane (`digital`, `analog`, `bus`) rather than dense fixed-rate arrays, keeping memory bounded during long runs.
2. Query any signal's value at arbitrary time `t` with binary search (`traceValueAt`).
3. Implement `traceToVcd()` emitting valid `$timescale`, `$var`, `$dumpvars`, and `#timestamp` change records so captures open directly in GTKWave or PulseView.
4. For UART/RS485 buses, inspect `Serial.begin(baud)` and RS485 DE/RE control pins (`extractSerialConfigs`, `extractRs485Control`) to flag premature DE-low truncation or baud mismatches (`busTimingMessages`).

### 3. Automate Fault-Injection Scenarios

1. Define scenarios declaratively: `name`, timed `actions` (set sensor value, cut wire, toggle button), and `assertions` (signal condition or firmware state reached within timeout).
2. Validate scenario schemas up front (`validateScenario`) before executing.
3. Run each scenario on a clean reset of the virtual MCU and trace buffer, compare actual vs expected transitions (`compareTransitions`), and report pass/fail with exact trigger timestamps.

## Real AVR binaries in the browser (avr8js)
Run the compiled .hex (arduino-cli `--output-dir` → `<sketch>.ino.hex`) instruction by instruction with avr8js (MIT):
- Vendor the npm package's CommonJS build wrapped in one factory function; build the Web Worker from
  `factory.toString() + runtime.toString()` (works offline and inside a single-file bundle). Never run the CPU on the UI
  thread: pace it to real time in ≤12 ms slices (`cycles target = elapsed ms × 16000`), drop the backlog if it falls behind.
- avr8js ships ATmega328P tables only. For the ATmega2560: CPU data size = SRAM 8192 + 0x100 (extended I/O moves SRAM to
  0x200–0x21FF; otherwise the stack at 0x21FF is lost and the CPU resets forever); interrupt address = vector number × 2
  (Timer0 OVF 23, USART0 RX/UDRE/TX 25–27, USART1 36–38 @0xC8, USART2 51–53 @0xD0, USART3 54–56 @0x130, ADC 29, EE 30,
  TWI 39, WDT 12); disable the 328P INT/PCINT tables on Mega ports.
- avr8js leaves an undriven input LOW even with the pull-up on: set every INPUT_PULLUP pin nobody drives HIGH, or
  firmware sees phantom button presses. Catch short pulses (a 10 µs TRIG) with port listeners, not periodic scans; answer
  with `cpu.addClockEvent` for the echo. Report the nearest standard baud (UBRR quantisation: 115200 → 117647).
- I2C: implement the TWI event handler (start / connectToSlave / writeByte / readByte / stop) for the devices on the
  Canvas (DS3231 at 0x68 from the host clock; ACK displays) — a NACK makes libraries report the device missing.
- Show what really runs (engine, effective MHz); never synthesized register read-outs.

## Verification

1. **Interpreter check:** Load a sample `.ino` toggling an LED and printing telemetry; verify GPIO output transitions and `Serial` output appear deterministically.
2. **Trace export check:** Export a captured run to both CSV and VCD and confirm timestamps are monotonic and non-empty.
3. **Bus timing check:** Set an RS485 DE pin low before the final UART stop bit finishes and verify `busTimingMessages` flags the truncation warning.
4. **Scenario check:** Run a fault-injection scenario (e.g., high tank level or sensor fault) and verify the scenario runner asserts the expected relay/alarm state transition.

## Gotchas

- **Don't recompile unchanged firmware on every Run:** key successful compile results by sha256(board, file name, code) — never Python's per-process `hash()` — and store them with the project (e.g. `<project>/.simide/compile_status.json`) so the status travels with it and any edit resets it to 'not compiled'. Check that the HTTP endpoint does not pass `force=True` by default (that silently disabled the cache). Give the explicit Verify command a forced rebuild, clear the status when libraries/cores change, and show a progress panel (step, elapsed, estimate from the last compile on that board) whenever the compile really runs.

- **Using `eval()` or `new Function()` on `.ino` code:** Never execute raw C/C++ with JS `eval`; always use a dedicated tokenizer/recursive-descent evaluator to prevent syntax crashes and security issues.
- **Unbounded trace memory:** Cap trace buffers or record only value transitions (change-on-delta) so multi-minute runs do not freeze the browser tab.
- **Infinite `while` loops in simulated firmware:** Enforce a per-tick instruction budget inside the interpreter so blocking `while (digitalRead(...) == LOW)` loops yield cleanly instead of hanging the UI thread.
- **"Header not found" although the library is installed (real arduino-cli compile):** check folder access before blaming the library. On macOS, privacy protection (TCC) can block `~/Documents` for the app/Python process while the Arduino IDE still reads it; `os.path.isdir` then quietly returns False. Probe with `os.listdir` (PermissionError = blocked) and tell the user to grant Full Disk Access / Documents access.
- **Never fall back to a bare g++ syntax check for a missing header:** without the core's defines (`ARDUINO`), library headers take legacy branches and invent errors (e.g. `WProgram.h` from OneWire). Report arduino-cli's own message; fall back only when the core/platform itself is not installed, and always keep the native output in the log.
- **Do not cache failed compiles:** after the user fixes access or installs a library, the same source must be recompiled, not served from the cache.
- **Detecting and installing missing Arduino libraries:** do not rely on the compile error alone (arduino-cli stops at the first missing header). Compare the sketch's `#include`s with headers actually present in the user library folders, the installed cores' bundled `libraries/` and `cores/`; skip lowercase C/SDK headers and paths. `arduino-cli lib search --format json` may not expose `provides_includes`, so rank candidates by name (exact normalised match preselected, ambiguous = skip) and let the user choose. Install only names the tool itself offered (allow-list), only after explicit confirmation, then clear the compile cache and recompile; remember header → library so build files (`lib_deps`) can list it.
- **Use the real Arduino toolchain only, and make installing it one click:** a g++ syntax check with stub SDK headers gives false passes and false errors — drop it. Map every supported board to a real FQBN (verify against the core's `boards.txt`; never default unknown boards to a Mega), check `arduino-cli core list --format json` before compiling, and when the CLI or core is missing offer one button that (1) downloads the official arduino-cli release and verifies it against the release's `<ver>-checksums.txt` SHA-256, (2) runs `core update-index` and `core install <vendor:arch>` with `--additional-urls <index>` (no permanent config change), streaming progress from a background job, (3) refuses when free disk is low, then recompiles. Prove it end to end in an isolated data dir (`ARDUINO_DIRECTORIES_DATA`) with the smallest third-party core.
- **Library manager (list + remove):** `arduino-cli lib list --format json` gives `location` (show and allow removal only for `user`, never `platform`/core-bundled) and `provides_includes`; mark each library "used" by intersecting its headers with every loaded sketch's `#include`s, and protect dependencies by reading `depends=` from `library.properties` (a dependency of a used library counts as used). "Select unused" must skip dependencies. Uninstall only names from the last listing (allow-list), always behind a second, explicit in-dialog confirmation naming the libraries, then clear the compile cache and refresh. Test the real `lib install`/`lib uninstall` round trip in an isolated `ARDUINO_DIRECTORIES_DATA/USER`, never on the user's own library folder.
