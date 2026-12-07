# SimIDE — Microcontroller & IoT Simulation

**Design, wire, document and simulate Arduino / ESP32 control systems — fully offline, in one desktop app.**
SimIDE combines a physical wiring canvas, EPLAN-style IEC schematics and a firmware simulator, so the drawing,
the documentation and the running code of a panel stay in step.

> **AI agents:** start with **[`AGENTS.md`](AGENTS.md)** (or [`CLAUDE.md`](CLAUDE.md) / [`GEMINI.md`](GEMINI.md)) —
> 3-Tier reading order, resume protocol, rules. Plans and unimplemented ideas: [`SIMIDE_ROADMAP_RESUME.md`](SIMIDE_ROADMAP_RESUME.md).
> This README is the human overview only.

![Wiring canvas: Arduino Mega, 8-channel relay module and sensors of a water pump controller](docs/images/readme_wiring.jpg)

*Wiring canvas — an Arduino Mega pump controller with an 8-channel relay module, ultrasonic level sensors, RTC,
RS485 and an operator panel, wired part to part with live states.*

## Features

- **Wiring canvas** — offline SVG boards and parts (Wokwi-compatible `diagram.json`), orthogonal wire routing,
  multi-select, live LED / relay / display states.
- **IEC schematics, EPLAN style** — multi-page projects with a system / node / page tree, IEC 81346 device tags,
  interruption points with `/page.column` cross-references, contact mirrors, ISO 7200 title blocks,
  table of contents, terminal diagrams, parts list / BOM and vector PDF export.
- **Firmware simulation** — `.ino` sketches run in the browser: GPIO, PWM, ADC, I²C, UART / RS485,
  serial monitor; I/O tables and schematic text generated from the firmware's pin definitions.
- **Verification** — ERC (shorts, floating pins, voltage domains, tags, cables), logic analyzer with CSV / VCD
  export, serial plotter, UART / RS485 bus timing and fault scenarios checked against the firmware's state machines.
- **HIL & dashboards** — local bridge for project files, managed Python dashboards and live telemetry.
- **Desktop app, 100 % offline** — macOS (WKWebView) and Windows (WebView2); no CDN, no cloud account.

![IEC schematic page with PLC/MCU, interruption points and title block](docs/images/readme_schematic.jpg)

*IEC schematic page generated from the same project — device tags, colour-coded interruption points with
cross-references and the ISO 7200 title block.*

![Analyzer: scenario runner, logic analyzer, serial plotter and RS485 bus timing](docs/images/readme_analyzer.jpg)

*Analyzer — a failover scenario passes against the firmware; logic analyzer, serial plotter and UART / RS485 timing.*

## Quick start

| Platform | Run |
| :--- | :--- |
| macOS | open `SimIDE.app` (or `start_simide.command`) |
| Windows | `start_simide.bat` |
| Any (dev) | `python3 simide_bridge.py`, then open `http://localhost:5055` |

Build the single-file offline bundle with `python3 build_simide_bundle.py`; the QA gate is `node run_full_simide_qa.js`.
Developer documentation lives in [`docs/`](docs/) — start with [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) and
[`docs/CODE_MAP.md`](docs/CODE_MAP.md).

## License

Proprietary — a paid license is required (see `LICENSE`). Open source under MIT: `assets/hostsim/` and `src/modules/`.
Third-party notices: `NOTICE`. Model: [`docs/LICENSING.md`](docs/LICENSING.md).
