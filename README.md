<div align="center">

<img src="assets/simide_github_social_preview_1280x640.png" alt="SimIDE — Microcontroller & IoT Simulation" width="100%" />

# SimIDE — Microcontroller & IoT Simulation

**Design, wire, document and simulate Arduino / ESP32 control systems — fully offline, in one desktop app.**

[![Version](https://img.shields.io/badge/Version-0.1.0-0ea5e9?style=for-the-badge)](VERSION)
[![Offline](https://img.shields.io/badge/Runtime-100%25%20Offline%20%C2%B7%20Zero%20CDN-0d9488?style=for-the-badge)](docs/ARCHITECTURE.md)
[![Boards](https://img.shields.io/badge/Boards-28%20Boards%20%C2%B7%204%20CPU%20Families-2563eb?style=for-the-badge)](docs/ESP32_EMULATION.md)
[![Standards](https://img.shields.io/badge/ECAD-IEC%2061082--1%20%C2%B7%20IEC%2081346%20%C2%B7%20ISO%207200-4f46e5?style=for-the-badge)](docs/IEC_SCHEMATIC_RULES.md)
[![Platforms](https://img.shields.io/badge/Desktop-macOS%20Universal%20%C2%B7%20Windows%20%C2%B7%20Linux-334155?style=for-the-badge)](start_simide.command)
[![License](https://img.shields.io/badge/License-Proprietary%20%2B%20MIT%20Core-16a34a?style=for-the-badge)](LICENSE)

**28 boards · 4 CPU families: AVR8 (ATmega / ATtiny), Espressif ESP32 (Xtensa LX6/LX7 & RISC-V), ARM Cortex-M (RP2040 / RP2350 / STM32) · 131 catalog components · Multi-page EPLAN-style IEC 61082-1 schematics & automated IEC 61355 reports · Native Host Firmware Twin & `avr8js` execution.**

</div>

SimIDE combines a **physical 1:1 wiring canvas**, **EPLAN-style IEC schematics**, a **multi-MCU firmware simulator**, and a **local HIL/IoT dashboard workspace**, so the drawing, the documentation, and the running code of a control panel always stay in step — completely offline, with no CDN and no cloud account.

> **AI agents:** start with **[`AGENTS.md`](AGENTS.md)** (or [`CLAUDE.md`](CLAUDE.md) / [`GEMINI.md`](GEMINI.md)) — 3-Tier reading order, resume protocol, rules. Plans and unimplemented ideas: [`SIMIDE_ROADMAP_RESUME.md`](SIMIDE_ROADMAP_RESUME.md). This README is the human overview only.

## Quick Start

| Platform | Run | Notes |
| :--- | :--- | :--- |
| **macOS** | Open `SimIDE.app` or `./start_simide.command` | Native Universal Binary (`arm64` + `x86_64`, WKWebView) + local bridge on `127.0.0.1:5055` |
| **Windows** | `start_simide.bat` | Native desktop window (WebView2 + Windows 11 Snap Layouts); auto-provisions Python 3.12 x64 per-user if missing |
| **Any (Dev)** | `python3 simide_bridge.py`, then open `http://localhost:5055` | Direct bridge + browser workflow (`Python 3.12`, `requirements.txt`) |
| **Zero-Install Bundle** | Open `simide_studio.html` in any modern browser | Standalone offline inspection, schematic browsing, and behavioral simulation without Python |

> **Desktop App vs. Single-File Bundle:** Opening `simide_studio.html` standalone runs the complete UI, dual-mode ECAD canvas, ERC checks, and behavioral simulator offline in the browser. Launching via `SimIDE.app` / `start_simide.command` / `start_simide.bat` (or `python3 simide_bridge.py`) enables the local control bridge (`127.0.0.1:5055`) for `arduino-cli` compilation, multi-MCU Host Firmware Twin execution, managed Python/Flask IoT dashboards, native OS folder pickers, and atomic `.bak`-protected project saves.

## Screenshots

<p align="center">
  <img src="docs/screenshots/01_wiring_live_fx.png" alt="Wiring canvas: Arduino Mega, 8-channel relay module, live circuit FX, and 26-page Schematic Tree" width="100%" />
</p>
<p align="center"><em>Wiring canvas &amp; Live Circuit FX — an Arduino Mega pump controller with an 8-channel opto-isolated relay module, MCC contactor coils, animated KCL current-flow dots, live voltage/logic states, and the 26-page multi-system Schematic Tree (<code>mega1_groundtank_v22_8</code> &amp; <code>mega2_toren_lantai5_v26</code>).</em></p>

<p align="center">
  <img src="docs/screenshots/02_iec_schematic_controller.png" alt="IEC schematic page with PLC/MCU, colour-coded interruption points, and cross-references" width="100%" />
</p>
<p align="center"><em>Multi-page IEC 61082-1 Controller sheet (<code>P.3 — Controller</code>) generated from the same project — IEC 60617 symbols (<code>-U1 PLC / MCU</code>, <code>-U3 LVL TRANS</code>) and colour-coded interruption points with <code>/page.column</code> cross-references (<code>-X1:V5_MCU /2.5</code>, <code>-B1:TRIG /4.2</code>, <code>-K1:TRA /5.4</code>, <code>-U4:DI_IN /6.4</code>).</em></p>

<p align="center">
  <img src="docs/screenshots/03_iec_schematic_outputs.png" alt="IEC schematic pump outputs, sub-assembly cross-references, and relay contact mirrors" width="100%" />
</p>
<p align="center"><em>Pump Outputs &amp; Operator Station sheet (<code>P.5</code>) — sub-assembly cross-references (<code>-K1 OPTO RELAY 8CH → /8</code>, <code>-A1 OPERATOR HMI → /10</code>), orthogonal channel routing to <code>-Q1 MCC PANEL</code>, and live EPLAN-style relay contact mirrors (<code>-Q1 /5.4</code>, <code>-Q1 /5.5</code>).</em></p>

<p align="center">
  <img src="docs/screenshots/04_iec_report_toc.png" alt="Automated IEC 61355 Table of Contents report page" width="100%" />
</p>
<p align="center"><em>Automated IEC 61355 Table of Contents (<code>P.1</code>) — dynamically generated on an ISO 7200 sheet covering circuit pages (<code>/2–/7</code>), sub-assembly sheets (<code>/8–/11</code>), Terminal Diagrams (<code>/12–/14</code>), and Parts Lists (<code>/15–/16</code>) with per-system or whole-project numbering.</em></p>

<p align="center">
  <img src="docs/screenshots/05_iec_report_terminals.png" alt="Automated multi-page Terminal Diagram report" width="100%" />
</p>
<p align="center"><em>Automated Terminal Diagram report (<code>P.12</code>) — multi-page continuation tables listing every terminal strip (<code>-X1</code>, sub-assembly <code>-K1-X2</code>), pin connection, further bridged connections, and <code>/page</code> cross-references.</em></p>

<p align="center">
  <img src="docs/screenshots/06_erc_verify_partslist.png" alt="Electrical Rule Check (ERC), Parts List report, and BOM/KiCad/SPICE export" width="100%" />
</p>
<p align="center"><em>Electrical Rule Check (ERC) &amp; Automated Parts List (<code>P.15</code>) — live netlist verification (125/125 nets) linked to <code>mega_1_Groundtank_v22_12.ino</code>, IEC abbreviation/tag diagnostics (<code>ERC-ABR-001</code>), 1-click BOM (CSV), KiCad (<code>.net</code>), and SPICE (<code>.cir</code>) export alongside the auto-generated Parts List.</em></p>

<p align="center">
  <img src="docs/screenshots/07_component_library_router.png" alt="Offline Component & Macro Library and Orthogonal Wire Router" width="100%" />
</p>
<p align="center"><em>Offline Component &amp; Macro Library + Orthogonal Wire Router — searchable 131-part catalog, 9 reusable multi-part sub-assembly macros, corridor-widening Auto-Arrange, configurable wire-to-wire spacing, wire-to-part clearance, and optional bridge arcs.</em></p>

<p align="center">
  <img src="docs/screenshots/08_firmware_editor.png" alt="Firmware Editor, Auto-Detect Board FQBN, and Project Config Sync" width="100%" />
</p>
<p align="center"><em>Firmware &amp; Project Config workspace — in-app <code>.ino</code> editor running a real 2,401-line sketch (<code>mega_1_Groundtank_v22_12.ino</code>) with <code>arduino-cli</code> Verify/Compile, automatic board FQBN detection from source evidence, 2-way <code>diagram.json</code> sync, <code>platformio.ini</code> / <code>simide.toml</code>, and UART Serial Monitor.</em></p>

<p align="center">
  <img src="docs/screenshots/09_analyzer_trace.png" alt="Analyzer: scenario runner, logic analyzer, serial plotter and UART/RS485 bus timing" width="100%" />
</p>
<p align="center"><em>Analyzer — firmware-named digital &amp; state-machine waveform lanes (<code>PUMP_TRA</code>, <code>ECHO1/2</code>, <code>FLOW_A/B/C</code>, <code>mega1.state_a</code>) with CSV/VCD export, 11 auto-generated fault scenarios checked against firmware state machines, serial plotter, and analytic UART / RS485 bus timing.</em></p>

<p align="center">
  <img src="docs/screenshots/10_server_dashboard.png" alt="IoT Server & Offline Python Dashboard Workspace" width="100%" />
</p>
<p align="center"><em>HIL &amp; Offline Python Dashboard workspace — manage and run local Python/Flask/SCADA dashboards (<code>Dashboard_V13_48.py</code>) on port 5050 with explicit <code>🎯 Set Main</code> selection, Entry Route auto-discovery (<code>/ (templates/index.html)</code>), Universal Link &amp; Match, and transparent offline CDN rewriting.</em></p>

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

- **Wiring canvas** — 100% offline SVG boards and parts (Wokwi-compatible `diagram.json`, 131 catalog specs, 59 native pin definitions), orthogonal wire routing with corridor-widening Auto-Arrange and route locking, AutoCAD-style multi-select (Window/Crossing marquee, group drag/rotate), live LED / relay / OLED / LCD / servo states, and animated KCL current-flow overlays.
- **IEC schematics, EPLAN style** — multi-page projects with a hierarchical system / node / page tree, IEC 81346-2 device tags (with sub-assembly prefixing like `-K1-Q1`), IEC 60617 symbols sized dynamically from text, ISO 3098 annotative typography, colour-coded interruption points with `/page.column` cross-references, relay contact mirrors, editable ISO 7200 title blocks, automated IEC 61355 reports (Cover, Table of Contents, Terminal Diagrams, Parts List / BOM, Multi-Core Cable List `-W`, Abbreviations), and 1:1 vector PDF export.
- **Firmware compilation & simulation** — official `arduino-cli` compiler & Library Manager, native Host Firmware Twins, `avr8js` Web Worker `.hex` execution, plus browser-side `.ino` behavioral simulation (GPIO, PWM, ADC, I²C, UART / RS485, serial monitor); MCU I/O tables, board roles, and schematic function text derived directly from firmware pin definitions.
- **Verification & diagnostics** — graph-based ERC (shorts, floating pins, voltage domains, duplicate tags, sub-assembly pins, cables, unexplained abbreviations), logic analyzer with CSV / VCD export, serial plotter, analytic UART / RS485 bus timing, and snapshot-restored fault scenarios checked against firmware state machines.
- **HIL, IoT dashboards & Virtual BLE** — local Python bridge (`127.0.0.1:5055`) for flat portable project folders (`<Project>.sim`), managed Python/Flask SCADA dashboards (`127.0.0.1:5050`) with explicit `🎯 Set Main`, Universal Link & Match, and automatic offline CDN rewriting, plus a sandboxed Web Bluetooth virtual peripheral for offline BLE dashboards.
- **Desktop app, 100% offline** — macOS Universal Binary (WKWebView) and Windows (WebView2 + native caption chrome); zero CDN, zero cloud account, per-launch token security, and versioned schema migrations with rotating atomic `.bak` backups.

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

## Development, Build & Repository Map

Developer documentation lives in [`docs/`](docs/) — start with [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) and [`docs/CODE_MAP.md`](docs/CODE_MAP.md). Contributors use **Python 3.12** (`.python-version`) and **Node.js 22** (`.nvmrc`):

```bash
# Build the ES module core and single-file offline release bundle
python3 tools/build_esm_modules.py
python3 build_simide_bundle.py

# Run the full static + headless browser QA gate (207 PASS macOS; CI Windows 198/198 & Ubuntu 199/199)
node run_full_simide_qa.js

# Run Python unit tests, JS lint/typecheck ratchet, and code index
python3 -m unittest discover -s tests
node tools/lint.js
node tools/typecheck.js
node tools/build_code_index.js
```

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

## License

Proprietary — a paid license is required (see [`LICENSE`](LICENSE)). Open source under MIT: `assets/hostsim/` and `src/modules/`. Third-party notices: [`NOTICE`](NOTICE). Model: [`docs/LICENSING.md`](docs/LICENSING.md).

| Component | License | Scope |
| :--- | :--- | :--- |
| **SimIDE Studio (Core Application)** | **Proprietary** ([`LICENSE`](LICENSE)) | All rights reserved (`Copyright (c) 2026 Sandi Widigdo`). Separate written commercial license required; no free tier. |
| **Host Firmware Shims (`assets/hostsim/`)** | **MIT License** ([`LICENSES/MIT.txt`](LICENSES/MIT.txt)) | Open-source Arduino/ESP32 library stand-ins for native Host Firmware Twin builds. |
| **Pure Core ES Modules (`src/modules/`)** | **MIT License** ([`LICENSES/MIT.txt`](LICENSES/MIT.txt)) | Open-source, DOM-free pure ES logic modules. |
| **Third-Party Libraries** | **MIT / BSD-3 / Apache-2.0 / MPL-2.0** ([`NOTICE`](NOTICE)) | Bundled offline libraries retain their original upstream licenses. |

## Third-Party Credits & References

Full attribution in [`NOTICE`](NOTICE):

1. **[avr8js](https://github.com/wokwi/avr8js)** (`0.21.1`, MIT) — JavaScript AVR8 microcontroller binary emulator by Uri Shaked.
2. **[@wokwi/elements](https://github.com/wokwi/wokwi-elements)** (`1.9.2`, MIT) — Hardware component geometry and offline SVG captures (`src/02b_wokwi_offline_svgs.js`).
3. **[Chart.js](https://www.chartjs.org)** (`4.4.1`, MIT) — Offline charting library for telemetry and dashboards.
4. **[Arduino CLI](https://github.com/arduino/arduino-cli)** — Official firmware compilation and board/library management toolchain.
5. **[esbuild](https://esbuild.github.io)** — Fast ES module bundling pipeline (`src/00b_esm_core.js`).
6. **[PyWebView](https://pywebview.flowrl.com)**, **[Flask](https://flask.palletsprojects.com)**, **[Jinja2](https://jinja.palletsprojects.com)** (`3.1.6`, BSD-3-Clause), **[Requests](https://github.com/psf/requests)** (`2.32.5`, Apache-2.0), **[urllib3](https://github.com/urllib3/urllib3)** (MIT), **[Click](https://github.com/pallets/click)** (BSD-3-Clause), **[itsdangerous](https://github.com/pallets/itsdangerous)** (`2.1.2`, BSD-3-Clause), **[certifi](https://github.com/certifi/python-certifi)** (`2026.01.04`, MPL-2.0), **[charset_normalizer](https://github.com/jawah/charset_normalizer)** (MIT), and **[idna](https://github.com/kjd/idna)** (BSD-3-Clause) — Local desktop shell and offline Python dashboard runtime (`vendor_packages/`).