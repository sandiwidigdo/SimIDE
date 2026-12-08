# SimIDE — Open-Source Prior Art (survey of similar projects)

> Rule: `docs/WORKING_METHOD.md` §2 item 7. Check the license and features directly in the repository before using any code.
> Status "needs check" = not yet verified against the original repository.

## Goal: universal MCU firmware execution (twin / emulator) — survey 2 Dec 2026 (P134)

| Project | Approach | License (status) | Relevance for SimIDE |
|---|---|---|---|
| [EpoxyDuino](https://github.com/bxparks/EpoxyDuino) | Arduino API compiled for Linux/macOS (same as the SimIDE twin firmware) | needs check (not shown in search results) | Main reference for core and library shims; its own README: many third-party libraries do not compile, and `int` size differs (16/32-bit). |
| [pschatzmann/Arduino-Emulator](https://github.com/pschatzmann/Arduino-Emulator) | Arduino API on Windows/Linux/macOS (C++) | needs check | Comparison for Windows support (the twin currently needs clang++/g++). |
| [wokwi/avr8js](https://github.com/wokwi/avr8js) | AVR CPU (instruction) emulator in JavaScript, core of the wokwi.com simulator | MIT | Candidate for a **binary emulation mode** for Uno/Mega: runs the `.hex` built by arduino-cli 100% offline in the browser, no library shims, accurate timing. |
| [Velxio](https://github.com/davidmonterocrespo24/velxio) | Self-hosted multi-board simulator: AVR (avr8js), RP2040 (rp2040js), ESP32 (QEMU fork), WiFi/MQTT via NAT | AGPLv3 + commercial license | Proof that the "avr8js + rp2040js + QEMU ESP32" architecture works; do not vendor its code (AGPL), use it as a design reference. Note from its docs: arduino-esp32 core 2.0.17 vs 3.x (version conflict, needs check). |
| [Espressif QEMU](https://docs.espressif.com/projects/esp-idf/en/v5.3.1/esp32/api-guides/tools/qemu.html) | ESP32 emulation (CPU, memory, some peripherals), `idf.py qemu` | GPL (QEMU) | Already detected by the bridge (`find_espressif_qemu_binary`); WiFi is not confirmed in the official version. |
| [SimulIDE](https://simulide.com/) | Real-time circuit + MCU simulator (AVR via simavr, PIC via gpsim) | GPL-3.0 / AGPLv3 (different sources, needs check) | Reference for live circuit effects and simple electrical models (solver); separate process only. |

**Interim conclusion:** twin firmware (host compilation + shims) = the EpoxyDuino approach; fast and universal for logic, but needs a shim per library.
For binary-level accuracy (AVR), **avr8js (MIT)** is the best fit to vendor; ESP32 stays on QEMU as a separate process.
Follow-up proposals are recorded in `SIMIDE_ROADMAP_RESUME.md` (TWIN-ALL, EMU-AVR8JS) — PENDING APPROVAL.

**Update 2 Dec 2026 (P136):** avr8js 0.21.1 is used (offline vendor `assets/vendor/avr8js/`, MIT license checked from the official npm package, tarball sha1 matches the registry). The ATmega2560 configuration (vectors, USART1–3, data space +0x100) was written by SimIDE itself because the package only ships the ATmega328P table.

## Goal: persistent nets, net names, wire numbers (Package B, P181) — survey 9 Dec 2026

| Project / tool | How nets get identity and names | Relevance for SimIDE |
|---|---|---|
| [KiCad](https://www.kicad.org/) (GPL-3.0, design reference only) | Nets are recomputed from connectivity on every change; a name comes from a label or power symbol attached to the net, otherwise an automatic name like `Net-(R1-Pad1)`; two different labels on one net = a warning; net classes carry rules | Same split as B1: derived nets + names bound to one attached point (`anchor`), auto name from the first connection point, conflicts reported instead of silently merged |
| EPLAN Electric P8 (commercial, documented behaviour) | Potentials defined at "potential definition points"; connection (wire) numbers placed per connection or per potential by a numbering scheme; "renumber" is an explicit command | B2 (wire numbers, explicit renumber with undo) and B4 (potential attribute + navigator) follow this |

**Decision (P181):** store only nets that carry user data, each bound to one connection point; derive everything else. Keeps `diagram.json` small and stable when conductors change, and makes merge/split conflicts visible (Check run in B2) instead of guessing.
