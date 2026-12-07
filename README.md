<div align="center">

<img src="assets/simide_github_social_preview_1280x640.png" alt="SimIDE — Microcontroller & IoT Simulation" width="100%" />

# SimIDE — Microcontroller & IoT Simulation Studio

**100% offline industrial ECAD workbench, multi-MCU firmware simulator, and Hardware-in-the-Loop (HIL) IoT studio.**

[![Version](https://img.shields.io/badge/Version-0.1.0-0ea5e9?style=for-the-badge)](VERSION)
[![Offline](https://img.shields.io/badge/Runtime-100%25%20Offline%20%C2%B7%20Zero%20CDN-0d9488?style=for-the-badge)](docs/ARCHITECTURE.md)
[![Boards](https://img.shields.io/badge/Boards-28%20Boards%20%C2%B7%204%20CPU%20Families-2563eb?style=for-the-badge)](docs/ESP32_EMULATION.md)
[![Standards](https://img.shields.io/badge/ECAD-IEC%2061082--1%20%C2%B7%20IEC%2081346%20%C2%B7%20ISO%207200-4f46e5?style=for-the-badge)](docs/IEC_SCHEMATIC_RULES.md)
[![Platforms](https://img.shields.io/badge/Desktop-macOS%20Universal%20%C2%B7%20Windows%20%C2%B7%20Linux-334155?style=for-the-badge)](start_simide.command)
[![License](https://img.shields.io/badge/License-Proprietary%20%2B%20MIT%20Core-16a34a?style=for-the-badge)](LICENSE)

**28 boards · 4 CPU families: AVR8 (ATmega / ATtiny), Espressif ESP32 (Xtensa LX6/LX7 & RISC-V), ARM Cortex-M (RP2040 / RP2350 / STM32) · 131 catalog components · Multi-page EPLAN-grade IEC 61082-1 schematics & automated IEC 61355 reports · Native Host Firmware Twin & `avr8js` execution.**

</div>

SimIDE bridges the gap between **embedded microcontroller simulation** and **industrial electrical CAD (EPLAN/ELCAD)**. Design 1:1 physical panel wiring with animated KCL current-flow overlays, switch instantaneously to synchronized multi-page IEC 61082-1 schematics with ISO 7200 title blocks and automated reports (Table of Contents, Terminal Diagram, Parts List, Cable List), compile real `.ino` firmware with `arduino-cli`, execute real firmware logic via native Host Firmware Twins or `avr8js`, trace waveforms and fault-injection scenarios, and drive offline Python/Flask SCADA or Web Bluetooth dashboards — all locally on your machine with zero cloud dependencies.

## Quick Start

### macOS & Linux (1-Click Native Desktop)

```bash
./start_simide.command
```

Builds and launches the native Universal Binary (`arm64` + `x86_64`) `SimIDE.app` (WKWebView on macOS) and starts the local Python control bridge on `http://127.0.0.1:5055`. Automatically checks Python `>= 3.8` and offline vendor packages.

### Windows (1-Click Native Desktop)

```bat
start_simide.bat
```

Launches the native desktop window (WebView2 + C# NativeWindow chrome with Windows 11 Snap Layouts) and starts the local bridge. Automatically provisions per-user Python 3.12 x64 via `winget` or `python.org` if not installed.

### Zero-Install Offline Bundle

Open `simide_studio.html` directly in any modern Chromium/WebKit browser for immediate offline circuit inspection, schematic browsing, and behavioral simulation without starting the Python bridge.

> **Desktop Studio vs. Single-File Bundle:** Opening `simide_studio.html` standalone runs the complete UI, dual-mode ECAD canvas, ERC checks, and behavioral simulator offline in the browser. Launching via `start_simide.command` / `start_simide.bat` (or `python3 simide_desktop.py`) enables the local control bridge (`127.0.0.1:5055`) for `arduino-cli` compilation, multi-MCU Host Firmware Twin execution, live Python/Flask IoT dashboards, native OS folder pickers, and atomic `.bak`-protected project saves.

## Screenshots

<p align="center">
  <img src="docs/screenshots/01_wiring_live_fx.png" alt="SimIDE Physical 1:1 Wiring View, Live Circuit FX, and 26-Page Schematic Tree" width="100%" />
</p>
<p align="center"><em>Physical 1:1 Wiring View + Live Circuit FX — Arduino Mega 2560, 8-channel opto-isolated relay module, MCC contactor coils, animated KCL current-flow dots, live voltage/logic badges, and the 26-page multi-system Schematic Tree (<code>mega1_groundtank_v22_8</code> &amp; <code>mega2_toren_lantai5_v26</code>).</em></p>

<p align="center">
  <img src="docs/screenshots/02_iec_schematic_controller.png" alt="SimIDE Multi-Page IEC 61082-1 Schematic with Interruption Points" width="100%" />
</p>
<p align="center"><em>Multi-Page IEC 61082-1 Controller Sheet (<code>P.3 — Controller</code>) — IEC 60617 symbols (<code>-U1 PLC / MCU</code>, <code>-U3 LVL TRANS</code>) with color-coded off-page interruption points (<code>-X1:V5_MCU /2.5</code>, <code>-B1:TRIG /4.2</code>, <code>-K1:TRA /5.4</code>, <code>-U4:DI_IN /6.4</code>) synchronized 1:1 with the physical wiring.</em></p>

<p align="center">
  <img src="docs/screenshots/03_iec_schematic_outputs.png" alt="SimIDE IEC Schematic Pump Outputs, Sub-Assembly Cross-References, and Relay Contact Mirrors" width="100%" />
</p>
<p align="center"><em>Pump Outputs &amp; Operator Station Sheet (<code>P.5</code>) — Sub-assembly cross-references (<code>-K1 OPTO RELAY 8CH → /8</code>, <code>-A1 OPERATOR HMI → /10</code>), orthogonal channel routing to <code>-Q1 MCC PANEL</code>, and live EPLAN-style relay contact mirrors (<code>-Q1 /5.4</code>, <code>-Q1 /5.5</code>).</em></p>

<p align="center">
  <img src="docs/screenshots/04_iec_report_toc.png" alt="SimIDE Automated IEC 61355 Table of Contents Report Page" width="100%" />
</p>
<p align="center"><em>Automated IEC 61355 Table of Contents (<code>P.1</code>) — Dynamically generated on an ISO 7200 sheet covering circuit pages (<code>/2–/7</code>), sub-assembly sheets (<code>/8–/11</code>), Terminal Diagrams (<code>/12–/14</code>), and Parts Lists (<code>/15–/16</code>) with per-system or whole-project numbering.</em></p>

<p align="center">
  <img src="docs/screenshots/05_iec_report_terminals.png" alt="SimIDE Automated Multi-Page Terminal Diagram Report" width="100%" />
</p>
<p align="center"><em>Automated Terminal Diagram Report (<code>P.12</code>) — Multi-page continuation tables listing every terminal strip (<code>-X1</code>, sub-assembly <code>-K1-X2</code>), pin connection, further bridged connections, and <code>/page</code> cross-references.</em></p>

<p align="center">
  <img src="docs/screenshots/06_erc_verify_partslist.png" alt="SimIDE Electrical Rule Check (ERC), Parts List Report, and BOM/KiCad/SPICE Export" width="100%" />
</p>
<p align="center"><em>Electrical Rule Check (ERC) + Automated Parts List (<code>P.15</code>) — Live netlist validation (125/125 nets) linked to <code>mega_1_Groundtank_v22_12.ino</code>, IEC abbreviation/tag diagnostics (<code>ERC-ABR-001</code>), 1-click BOM (CSV), KiCad (<code>.net</code>), and SPICE (<code>.cir</code>) export, alongside the auto-generated Parts List.</em></p>

<p align="center">
  <img src="docs/screenshots/07_component_library_router.png" alt="SimIDE Offline Component & Macro Library and Orthogonal Wire Router" width="100%" />
</p>
<p align="center"><em>Offline Component &amp; Macro Library + Orthogonal Wire Router — Searchable 131-part catalog, 9 reusable multi-part sub-assembly macros, corridor-widening Auto-Arrange, configurable wire-to-wire spacing, wire-to-part clearance, and optional bridge arcs.</em></p>

<p align="center">
  <img src="docs/screenshots/08_firmware_editor.png" alt="SimIDE Firmware Editor, Auto-Detect Board FQBN, and Project Config Sync" width="100%" />
</p>
<p align="center"><em>Firmware &amp; Project Config Workspace — In-app <code>.ino</code> editor running a real 2,401-line sketch (<code>mega_1_Groundtank_v22_12.ino</code>) with <code>arduino-cli</code> Verify/Compile, automatic board FQBN detection from source evidence, 2-way <code>diagram.json</code> sync, <code>platformio.ini</code> / <code>simide.toml</code>, and UART Serial Monitor.</em></p>

<p align="center">
  <img src="docs/screenshots/09_analyzer_trace.png" alt="SimIDE Signal Trace, Logic Analyzer, UART/RS485 Bus Timing, and Fault Scenario Runner" width="100%" />
</p>
<p align="center"><em>Signal Trace, Logic Analyzer &amp; Fault Scenario Runner — Firmware-named digital &amp; state-machine waveform lanes (<code>PUMP_TRA</code>, <code>ECHO1/2</code>, <code>FLOW_A/B/C</code>, <code>mega1.state_a</code>) with CSV/VCD export, 11 auto-generated fault scenarios, live Serial Plotter, and analytic UART/RS485 bus timing.</em></p>

<p align="center">
  <img src="docs/screenshots/10_server_dashboard.png" alt="SimIDE Multifunction IoT Server & Offline Python Dashboard Workspace" width="100%" />
</p>
<p align="center"><em>IoT Server &amp; Offline Python Dashboard Workspace — Run any local Python/Flask/SCADA dashboard (<code>Dashboard_V13_48.py</code>) on port 5050 with explicit <code>🎯 Set Main</code> selection, Entry Route auto-discovery (<code>/ (templates/index.html)</code>), Universal Link &amp; Match, and transparent offline CDN rewriting.</em></p>

## Supported Boards

SimIDE ships with **28 built-in microcontroller boards** across **4 CPU families**, backed by official `arduino-cli` FQBN definitions and 100% offline SVG footprints:

| Family | Boards Included | Architecture | Execution Engines |
| :--- | :--- | :--- | :--- |
| **Arduino / AVR8 (4)** | Arduino Mega 2560, Arduino Uno R3, Arduino Nano, ATtiny85 | 8-bit AVR (ATmega2560, ATmega328P, ATtiny85) | Host Firmware Twin · `avr8js` Web Worker (`.hex`) · Behavioral |
| **Espressif ESP32 — Xtensa (7)** | ESP32 DevKit V1 (30-pin), ESP32-DevKitC V4, ESP32-S2-DevKitM-1, Franzininho WiFi (ESP32-S2), ESP32-S3-DevKitC-1, ESP32-S31 Coreboard, ESP Mosaico (ESP32-S31) | Xtensa LX6 / LX7 | Host Firmware Twin · Virtual BLE · QEMU RFC2217 · Behavioral |
| **Espressif ESP32 — RISC-V & XIAO (10)** | ESP32-C3-DevKitM-1, ESP32-C3-DevKit-RUST-1, ESP32-C5-DevKitC-1, ESP32-C6-DevKitC-1, ESP32-C61-DevKitC-1, ESP32-H2-DevKitM-1, ESP32-P4 Function EV, Seeed Studio XIAO ESP32-C3, XIAO ESP32-C6, XIAO ESP32-S3 | RISC-V RV32IMC / Xtensa | Host Firmware Twin · Virtual BLE · QEMU RFC2217 · Behavioral |
| **Raspberry Pi Pico (4)** | Raspberry Pi Pico, Pico W (WiFi), Pico 2, Pico 2 W | ARM Cortex-M0+ (RP2040) / Cortex-M33 (RP2350) | Host Firmware Twin · Behavioral |
| **STM32 (3)** | STM32 Nucleo-64 (STM32C031C6), STM32 Nucleo-32 (STM32L031K6), STM32 Bluepill (STM32F103C8) | ARM Cortex-M0+ / Cortex-M3 | Host Firmware Twin · Behavioral |

### Execution Engine Hierarchy

- **Host Firmware Twin (Default for all MCUs):** Compiles your real `.ino` C++ logic into a native host executable linked against open-source hardware shims (`assets/hostsim/`), supporting multi-MCU nodes with bridge-routed inter-MCU UART and localhost-only virtual networking.
- **`avr8js` Binary Emulator (AVR):** Runs compiled `.hex` binaries directly inside an isolated Web Worker without blocking the UI thread, available both as a manual setting and automatic fallback for AVR boards.
- **Behavioral & Virtual BLE Engine:** Parses firmware pin usage, displays, and GATT/JSON telemetry profiles directly from `.ino` source to drive canvas peripherals and sandboxed Web Bluetooth dashboards when a native binary build is unavailable.

## Features

### Dual-Mode ECAD Workbench (Wiring ↔ IEC Schematic)

- **1:1 Synchronized Views:** Toggle instantaneously between **Wiring** (physical 1:1 hardware and panel layout) and **Pages** (multi-page IEC 61082-1 industrial circuit diagrams) with full net, pin, selection, and cross-probe parity.
- **AutoCAD-Style Canvas Controls:** Smooth cursor-centered wheel/pinch zoom, Pan vs. Select toolbar modes, left-to-right Window vs. right-to-left Crossing marquee selection, atomic multi-part drag, group rotation (in-place or around selection center), lock protection, and per-context Undo/Redo.
- **Orthogonal Wire Router:** Corridor-widening Auto-Arrange on a 4 mm IEC grid, configurable wire-to-wire spacing and wire-to-part clearance, per-conductor route locking, T-junction branching, and optional jump arcs.

### Industrial Electrical Documentation (EPLAN / IEC / ISO)

- **Standards Compliance:** Built around **IEC 61082-1** (interruption points `/page.col` and `=System+Location/page.col`), **IEC 81346-2** (unique device designations with sub-assembly prefixing like `-K1-Q1`), **IEC 60617** (schematic symbols sized dynamically from text with zero overlap), **IEC 60204-1** (orange always-live conductors), **IEC 60757** (conductor color codes), **ISO 3098** (annotative typography floors), and **ISO 7200** (editable strip title blocks).
- **Automated Report Pages (IEC 61355 Order):** Dynamically generated Cover Sheet, Table of Contents (per-system or whole-project numbering), Parts List, Terminal Diagram, Multi-Core Cable List (`-W` with shield outlines and spare cores), and List of Abbreviations — all locked in standard document order with automatic continuation pages.
- **Vector PDF & CAD Export:** Single-renderer pipeline ensuring 1:1 visual parity across Canvas, Print, and multi-page Vector PDF export (`This Page`, `Active System`, or `Whole Project`), plus BOM (`.csv`), KiCad netlist (`.net`), and SPICE (`.cir`).

### Firmware Compilation, Simulation & Live Circuit FX

- **Official `arduino-cli` Toolchain:** Real C++ compilation with SHA-256 cached compile status, in-app Toolchain installer dialog, and Library Manager with dependency warnings and confirmation gates.
- **Firmware-Driven Auto-Generation:** Infer MCU board role, pin I/O classifications (`DI`, `DO`, `AI`, `AO/PWM`, bus), OLED display profiles, and draft wiring diagrams directly from any `.ino` file without overwriting hand-edited configs.
- **Live Circuit FX Overlay:** Real-time animated current-flow dots scaled by KCL current estimation, live power-rail direction indicators, relay `COM`/`NO`/`NC` state switching, active LED/OLED/LCD/servo visuals, and `< 16 ms` tick budgets.

### Diagnostics, Logic Analyzer & Fault Scenarios

- **Electrical Rules Check (ERC):** Union-Find net connectivity graph checking power/ground shorts, floating pins, duplicate device tags (`ERC-TAG`), sub-assembly interface pin mismatches (`ERC-SUB-001`), duplicate inline terminals (`ERC-TRM-001`), unexplained uppercase abbreviations (`ERC-ABR-001`), and bus timing (`ERC-BUS`).
- **Signal Trace & Logic Analyzer:** Real-time multi-lane digital and state-machine waveform capture, automatic numeric Serial Plotter, CSV & VCD waveform export, and analytic UART/RS485 timing verification.
- **Automated Fault Scenario Runner:** Snapshot-and-restore fast-forward testing (`1 s` steps) comparing firmware state machines against sensor disconnects, power-rail loss, and custom golden traces.

### Offline Hardware Library & IoT Dashboards

- **131 Catalog Specs & 59 Native Pin Definitions:** Covers MCUs, displays (OLED, LCD 1602/2004, TFT, LED Matrix, 7-Segment, NeoPixel), sensors (`DHT22`, `HC-SR04`/`AJ-SR04M`, `MPU6050`, `PIR`, `HX711`, `NTC`, gas, flame, photoresistor), actuators (relays, contactors, servos, steppers, buzzers, DC fans), inputs (keypads, rotary encoders, joysticks, switches, potentiometers), logic ICs, SD cards, and reusable **Sub-Assembly Macros**.
- **Local Python/Flask SCADA Server:** Run any user Python dashboard on `127.0.0.1:5050` with strict `🎯 Set Main` selection, Universal Link & Match, Entry Route dropdown, and automatic serve-time rewriting of online CDN scripts to local `assets/vendor/` copies.
- **Virtual BLE Peripheral:** Test plain HTML Web Bluetooth (`navigator.bluetooth`) dashboards completely offline inside a sandboxed iframe via a `postMessage` GATT shim, even in WebKit/WKWebView.

## System Architecture

```mermaid
flowchart LR
    subgraph Desktop["Native Desktop Shell / Browser"]
        UI["Modular ES Frontend\nsimide_studio_modular.html\nsrc/00..06 + src/modules/*.mjs"]
        AVR["avr8js Web Worker\n(.hex Binary Execution)"]
        BLE["Sandboxed Dashboard iframe\n(Web Bluetooth Shim / Live View)"]
        UI <--> AVR
        UI <--> BLE
    end

    subgraph Bridge["Local Control Bridge (Python 3 · 127.0.0.1:5055)"]
        API["simide_bridge.py\nbridge_parts/bNN_*.py\nToken Auth · No CORS · safe_join"]
        CLI["arduino-cli\nCompiler & Library Manager"]
        TWIN["Host Firmware Twins\nassets/hostsim/ · Multi-MCU UART"]
        QEMU["QEMU Locator\nRFC2217 Bridge"]
        SRV["Offline Dashboard Runner\nFlask / Python · 127.0.0.1:5050\nOffline CDN Rewriter"]
        API --> CLI
        API --> TWIN
        API --> QEMU
        API --> SRV
    end

    subgraph Project["User Project Folder (Flat, Portable)"]
        SIM["<Project>.sim\nworkspace_tree.json\nnode/diagram.json (.bak)\nserver_workspace/ · exports_pdf/"]
    end

    UI <-->|"HTTP JSON /sim/*\nX-SimIDE-Token"| API
    API <--> Project
```

## Installation & Running Locally

| Method | Best For | Requirements | Command |
| :--- | :--- | :--- | :--- |
| **macOS / Linux 1-Click** | Daily desktop use on macOS (Apple Silicon / Intel) & Linux | Auto-installs Python 3.12 if missing; Xcode CLT on macOS | `./start_simide.command` |
| **Windows 1-Click** | Daily desktop use on Windows 10/11 (x64 & ARM64) | Auto-installs Python 3.12 x64 per-user if missing | `start_simide.bat` |
| **Python Direct** | Developers & custom CLI arguments | Python `3.12` (`.python-version`) + `requirements.txt` | `python3 simide_desktop.py` |
| **Single-File HTML** | Instant offline viewing with zero Python setup | Any modern browser | Open `simide_studio.html` |

### Python Dependencies (`requirements.txt`)

Bundled offline in `vendor_packages/` or installed automatically by `simide_desktop.py`:

```text
pywebview>=4.0
flask>=2.2.0
werkzeug>=2.2.0
requests>=2.28.0
pyserial>=3.5
```

### Development & QA Toolchain

Contributors running the build, lint, type-check, and QA gates use **Python 3.12** (`.python-version`) and **Node.js 22** (`.nvmrc`):

```bash
# Rebuild ES module bundle and single-file release artifact
python3 tools/build_esm_modules.py
python3 build_simide_bundle.py

# Run full static + headless browser QA gate
node run_full_simide_qa.js

# Run Python unit tests, JS lint/typecheck, and code index
python3 -m unittest discover -s tests
node tools/lint.js
node tools/typecheck.js
node tools/build_code_index.js
```

## Repository Structure & Onboarding

> **For All AI Agents & New Collaborators — Start Here:** Follow the **3-Tier Reading Order** in [`AGENTS.md`](AGENTS.md) (or [`CLAUDE.md`](CLAUDE.md) / [`GEMINI.md`](GEMINI.md)) to understand project rules right away without wasting tokens:
> 1. **Tier 1 (Required reading):** `AGENTS.md` / `CLAUDE.md` → `.claude/skills/simide-engineering-guardrails/SKILL.md` → `SIMIDE_WORK_CHECKPOINT.md` → `SIMIDE_ROADMAP_RESUME.md` (human-readable: `SIMIDE_ROADMAP_RESUME.html`) → `docs/WORKING_METHOD.md`
> 2. **Tier 2 (On demand by topic):** `docs/CODE_MAP.md`, `docs/COMPONENTS_AND_WIRING.md`, `docs/CAD_LAYOUT_AND_SUBASSEMBLY.md`, `docs/ESP32_EMULATION.md`, `docs/IEC_SCHEMATIC_RULES.md`, `docs/UI_UX_RULES.md`, `docs/QA_AUDIT_REPORT.md`
> 3. **Tier 3 (`grep` only):** `docs/CODE_INDEX.md` (`grep -n <symbol> docs/CODE_INDEX.md`), `docs/SIMIDE_CONVERSATION_AND_CONTEXT_LOG.md`, `docs/ARCHITECTURE.md`, `docs/SIMIDE_TASK_PROGRESS.md`

| Path | Responsibility |
| :--- | :--- |
| `simide_studio_modular.html` | Primary modular DOM shell (edit UI here; never edit `simide_studio.html` by hand) |
| `simide_studio.html` | Stamped 100% offline single-file release bundle (`build_simide_bundle.py --check`) |
| `src/` | Modular ES frontend (`00` core utils/security → `01` offline Tailwind → `02` boards/catalog → `03` ECAD canvas/router/ERC/IEC pages/PDF → `04` firmware sim/trace/scenarios/twin → `05` project tree/server → `06` Paper Space/custom parts) & `src/modules/` pure DOM-free ES core |
| `simide_bridge.py` & `bridge_parts/` | Local Python control bridge (`127.0.0.1:5055`), split into modular `bridge_parts/bNN_*.py` handlers |
| `simide_desktop.py` & `simide_app_bundle.py` | Native desktop launchers (macOS Objective-C/WKWebView Universal Binary & Windows WebView2/C# chrome) |
| `assets/` | Offline vendor libraries (`assets/vendor/`), host firmware shims (`assets/hostsim/`), ISO 7200 title block library (`assets/title_blocks/`), example projects, icons, and social banner |
| `projects/` | Default flat user project workspace (`workspace_tree.json`, node folders, `server_workspace/`, `exports_pdf/`) |
| `qa/`, `tests/`, `tests_js/`, `run_full_simide_qa.js` | Full static, bridge, parser, and headless Chromium runtime QA regression suite |
| `tools/` | Build scripts, ESLint/ruff/TypeScript `checkJs` ratchet, code index generator, release manifest rollback guard, and Drive mirror verification |
| `docs/` & `docs/adr/` | Architecture specs, IEC schematic & UI/UX rulebooks, ADRs (`ADR-0001..0004`), QA reports, and context log |
| `Skills/` | Portable cross-agent engineering skills (`SimIDE_Skills_Bundle.zip`) |

## Quality Assurance & Security

- **Automated QA Gate:** `node run_full_simide_qa.js` verifies static contracts, offline asset integrity, UI language/CSS rules, bundle SHA-256 parity, Python bridge tests, Node parser tests, and headless Chromium runtime suites (**207 PASS** on macOS; CI green on **Windows 198/198** and **Ubuntu 199/199**).
- **Local-First Security:** Every `/sim/*` endpoint requires a per-launch `X-SimIDE-Token`, emits zero CORS headers, binds exclusively to `127.0.0.1`, enforces `safe_join` / `simideSafeRelPath` path sanitization, escapes all user/file HTML via `simideEscapeHtml/Attr`, and isolates firmware twin networking from public internet hosts.
- **Data Safety:** Project schemas are explicitly versioned with forward migrations and rotating atomic `.bak` backups; files saved by newer SimIDE versions are never silently overwritten.

## License

SimIDE uses a **proprietary commercial license** with two **MIT-licensed open-core** components (see [`LICENSE`](LICENSE) and [`docs/LICENSING.md`](docs/LICENSING.md)):

| Component | License | Scope |
| :--- | :--- | :--- |
| **SimIDE Studio (Core Application)** | **Proprietary** ([`LICENSE`](LICENSE)) | All rights reserved (`Copyright (c) 2026 Sandi Widigdo`). Separate written commercial license required; no free tier. |
| **Host Firmware Shims (`assets/hostsim/`)** | **MIT License** ([`LICENSES/MIT.txt`](LICENSES/MIT.txt)) | Open-source Arduino/ESP32 library stand-ins for native Host Firmware Twin builds. |
| **Pure Core ES Modules (`src/modules/`)** | **MIT License** ([`LICENSES/MIT.txt`](LICENSES/MIT.txt)) | Open-source, DOM-free pure ES logic modules. |
| **Third-Party Libraries** | **MIT / BSD-3 / Apache-2.0 / MPL-2.0** ([`NOTICE`](NOTICE)) | Bundled offline libraries retain their original upstream licenses. |

## Third-Party Credits & References

SimIDE builds on and credits the following open-source projects (full attribution in [`NOTICE`](NOTICE)):

1. **[avr8js](https://github.com/wokwi/avr8js)** (`0.21.1`, MIT) — JavaScript AVR8 microcontroller binary emulator by Uri Shaked.
2. **[@wokwi/elements](https://github.com/wokwi/wokwi-elements)** (`1.9.2`, MIT) — Hardware component geometry and offline SVG captures (`src/02b_wokwi_offline_svgs.js`).
3. **[Chart.js](https://www.chartjs.org)** (`4.4.1`, MIT) — Offline charting library for telemetry and dashboards.
4. **[Arduino CLI](https://github.com/arduino/arduino-cli)** — Official firmware compilation and board/library management toolchain.
5. **[esbuild](https://esbuild.github.io)** — Fast ES module bundling pipeline (`src/00b_esm_core.js`).
6. **[PyWebView](https://pywebview.flowrl.com)**, **[Flask](https://flask.palletsprojects.com)**, **[Jinja2](https://jinja.palletsprojects.com)** (`3.1.6`, BSD-3-Clause), **[Requests](https://github.com/psf/requests)** (`2.32.5`, Apache-2.0), **[urllib3](https://github.com/urllib3/urllib3)** (MIT), **[Click](https://github.com/pallets/click)** (BSD-3-Clause), **[itsdangerous](https://github.com/pallets/itsdangerous)** (`2.1.2`, BSD-3-Clause), **[certifi](https://github.com/certifi/python-certifi)** (`2026.01.04`, MPL-2.0), **[charset_normalizer](https://github.com/jawah/charset_normalizer)** (MIT), and **[idna](https://github.com/kjd/idna)** (BSD-3-Clause) — Local desktop shell and offline Python dashboard runtime (`vendor_packages/`).