# Wokwi Components, Wiring & HIL Simulation Documentation — SimIDE

> **Document Maintenance Rule:** Update this document whenever a new component is added to `WOKWI_NATIVE_PIN_INFO`, the wire routing logic (`renderSchematicWires`) is changed, or peripheral evaluation is added in `evaluateCanvasHardwarePeripherals`.

---

## 1. The `@wokwi/elements` Component Engine (100% Offline)

SimIDE renders electronic components using the local `@wokwi/elements` bundle (in `src/03_canvas_svg_and_wiring.js`), complemented by a precise *offline* SVG *fallback* when a *custom element* is not yet defined.

- **Pin Catalog (`WOKWI_NATIVE_PIN_INFO`)**: Contains **54 component definitions** (MCUs, OLED/LCD/TFT/LED Matrix/7-Segment displays, DHT22/HC-SR04/MPU6050/PIR/Gas/HX711/NTC/Flame/Photoresistor sensors, Servo/Stepper/Buzzer/Relay actuators, Keypad/Encoder/Joystick/Switch/Potentiometer inputs, as well as logic ICs & SD Card).
- **Natural Dimensions (`WOKWI_DIRECT_NATURAL_SIZES`)**: Contains **70 entries** of natural size (`w × h`) so that the visual scale of components on the canvas matches the `pinInfo` coordinates 1:1.
- **Pin Placement Mode (Three Dots Menu `⋮`)**:
  - **Actual Part Pin (`pinPlacementMode = "actual"`)**: Pins attach directly to the physical leg/hole point of the component (`isExactXY: true` via `getWokwiDirectEffectiveLayout`).
  - **Bounding Box (`pinPlacementMode = "bbox"`)**: Pins are placed on the edge of the *bounding box* for a classic schematic look.

---

## 2. Canvas Interaction, Z-Index & Wire vs. Part Click Priority

So that components and wires do not block each other when clicked or dragged:

1. **Layer Stack (`src/01_offline_tailwind.css` & `simide_studio_modular.html`)**:
   - `.schem-part` (`part-visual-body`): `z-index: 10`
   - `#schematicSvgLayer` (wires): `z-index: 25`, `pointer-events: none !important`
   - Pin Terminal (`[data-pin-key]`): `z-index: 30`–`40`
2. **Line-Only Wire Hit-Testing (`pointer-events: stroke`)**:
   - `.wire-group` uses `pointer-events: none !important`.
   - `.wire-hit` (`stroke-width: 14`) and `.wire-path` use `fill: none !important; pointer-events: stroke !important;` so that transparent polygons inside wire bends (such as the U-bend around the ESP32-C3) do **not** capture mouse clicks.
3. **Part Priority Delegation (`findPartOrPinUnderClientPoint`)**:
   - When a click or *mousedown* occurs exactly at a wire end point touching a part pin/body, `renderSchematicWires` checks the cursor coordinates in order:
     1. Pin Terminal (`[data-pin-key]`) → starts/finishes wire *routing*.
     2. Interactive Button inside a Part (`.schem-part button`) → triggers the panel/OLED/Sub-Assembly button action.
     3. Component Box (`.schem-part`) → starts a component *drag* or opens the component inspector *popover*.
     4. If it is not over any part/pin → opens the *Wire Popover* (Cut/Delete/Colour) or drags the wire segment.

---

## 3. Wire Routing Engine (`Auto-Arrange`, *Jump Bridges* & *T-Junction*)

- **Path Computation (`computeAllArrangedWirePolylines`)**: Produces orthogonal paths with the wire spacing (`wireSpacing`, default `12 px`) and safe distance from the part body (`partClearance`, default `26 px`) that can be set through the *Arrange Settings Popover*.
- **Jump Bridges (`⌒`)**: `buildSvgPathFromPolylineWithJumpBridges` automatically draws jump arcs with radius `jumpRadius` (`5.5 px`) whenever a horizontal segment crosses a vertical segment of a different electrical *net*.
- **T-Junction (`●`)**: Detects wire joins on the same *net* and draws a *junction dot*.
- **Wire Segment Drag**: Clicking a wire shows purple *handles* in the middle of each horizontal/vertical segment for manual dragging (`customRoute = true`).

---

## 4. HIL Peripheral Simulation Engine (`src/04_json_sync_and_firmware_sim.js`)

All canvas components are connected to the simulation engine through three core functions:

1. **`checkPartPowerContinuity(part, schem)`**: Traverses the *netlist* graph (`buildSchematicNetGraph`) to verify whether the component's power pins (`VCC`/`5V`/`3V3` and `GND`) are connected to an active power rail.
2. **`findConnectedMcuPinsForPart(part, schem)`**: Finds the MCU pins (`mcu1` or `esp_bridge`) connected to a given component's signal pins.
3. **`evaluateCanvasHardwarePeripherals()` & `syncLiveWokwiElementProps()`**:
   - Update the live properties of Wokwi elements (`wokwi-led`, `wokwi-rgb-led`, `wokwi-neopixel`, `wokwi-led-bar-graph`, `wokwi-7segment`, `wokwi-lcd1602`, `wokwi-lcd2004`, `wokwi-servo`, `wokwi-stepper-motor`, `wokwi-buzzer`, etc.) according to the GPIO/PWM/I2C/SPI status from the firmware or `avr8js`.
   - Handle direct click interaction on the canvas & the *inspector popover* (`openComponentPopover`) for sensors and inputs (water level trim of `HC-SR04`/`AJ-SR04M`, temperature & humidity of `DHT22`, potentiometer angle, *pushbutton*, *slide-switch*, *DIP-switch*, *rotary encoder KY-040*, and *membrane keypad*).

---

## 5. `SimIdePinManager` & the `PartSimulationRegistry` Plugin

- **`window.pinManager` (`SimIdePinManager`)**: Provides a unified *facade* for all pin states (`digital`, `analogMv`, `adc10`, `adc12`, `pwmDuty`, `pwmRaw`, `mode`, `pullup`, `signalId`, `rmtPixels`) with *event*-based *listeners* (`onPinChange`, `onPwmChange`, `onAnalogChange`, `onRmtFrame`) and AVR 8-bit port updates (`updatePort`).
- **`window.PartSimulationRegistry`**: Separates Wokwi component behaviour into modular *handlers* (`onPinStateChange`, `onPwmChange`, `onRmtFrame`, `driveInput`, `driveAdc`) for `wokwi-led`, `wokwi-servo`, `wokwi-neopixel`, `wokwi-buzzer`, `wokwi-pushbutton`, and `wokwi-potentiometer`.

---

## 7. Standard for Adding New Components via `PartSimulationRegistry`

Since the full migration of `evaluateCanvasHardwarePeripherals()` to `window.PartSimulationRegistry`, adding a new component in SimIDE no longer uses `if/else` branching in the main function; it is enough to call `PartSimulationRegistry.register(types, handler)`:

```javascript
window.PartSimulationRegistry.register(['wokwi-my-custom-sensor'], {
  category: 'input', // 'input' | 'output' | 'io'
  requiresPower: true,
  evaluateInput(part, ctx) {
    const val = Number(part.attrs.value || 0);
    ctx.driveAnalogNet(part.id, ['OUT', 'AO'], val);
    ctx.driveNet(part.id, ['DO', 'OUT'], val > 50 ? 1 : 0);
  },
  onUnpowered(part, ctx) {
    part.attrs._active = false;
  },
  attachEvents(part, el, reg) {
    el.addEventListener('input', (ev) => {
      part.attrs.value = String(ev.target.value || 0);
    });
  }
});
```

### Contract of the `ctx` Object in `evaluateInput` / `evaluateOutput`:
- `ctx.readNet(partId, pinCandidates)`: Reads the digital logic value (`0` or `1`) of the component pin connected to the net (`netValues`).
- `ctx.readAnalogNet(partId, pinCandidates)`: Reads the analog value (`0..1023` or sensor units) from the net (`analogNetValues`).
- `ctx.driveNet(partId, pinCandidates, level)`: Drives a logic value (`0` or `1`) from the sensor/switch output pin to the net and updates the connected MCU pin register.
- `ctx.driveAnalogNet(partId, pinCandidates, analogVal)`: Drives an analog value to the net and the MCU ADC pin (`A0..A15` / ESP32 ADC GPIO).
- `ctx.isPartPowered(part, tag)`: Validates the availability of power supply (`VCC`/`5V`/`3V3` and `GND`) at the component.
- `ctx.recordTelemetry(key, entry)`: Records the component's real-time status to `window._lastCanvasPeripheralState` for UI inspection and automated testing.

---

## 8. Lossless 1:1 Vector Actual Hardware Modules (`Pure-SVG Direct Mode`)

Four industrial power, signal, communication, and actuation interface modules in SimIDE have been precisely redrawn 1:1 (*vector redraw*) in pure SVG (`shape-rendering="geometricPrecision"`) so they stay sharp (*lossless*) at any *zoom* level and map the pin points directly onto the physical *solder pads* / PCB holes:

| Component Module | Internal Tag (`WOKWI_DIRECT`) | Natural Dimensions (`px`) | Actual Pin Coordinates (`x, y` on the PCB) & Aliases | Physical Component Details in the SVG Vector |
| :--- | :--- | :--- | :--- | :--- |
| **LM2596 DC-DC Adjustable Buck Power Supply Module** (`buck_5v` / `part-dcdc-stepdown`) | `simide-lm2596-buck` | `210 × 102` | `VIN_PLUS` / `IN+` `(11, 11)`, `VIN_GND` / `IN-` `(11, 91)`, `VOUT_5V` / `OUT+` `(199, 11)`, `VOUT_GND` / `OUT-` `(199, 91)` | SMD electrolytic capacitors `100 50V RVT` (left) & `220 35V RVT` (right), TO-263-5 regulator IC `JM34RP / LM2596S -ADJ P+`, Schottky diode `SS34`, blue multi-turn trimpot `W103` with a brass screw, ferrite inductor `470`, and the `OUT+` indicator LED. |
| **4-Channel I2C-Safe Bi-Directional Logic Level Converter** (`level_shifter` / `part-logic-level-shifter`) | `simide-logic-level-shifter-4ch` | `180 × 144` | **Top (`y=12`)**: `HV_TX`/`HV1` `(18, 12)`, `HV_RX`/`HV2` `(47, 12)`, `HV_5V`/`HV` `(76, 12)`, `GND` `(104, 12)`, `HV3` `(133, 12)`, `HV4` `(162, 12)`<br>**Bottom (`y=132`)**: `LV_DI`/`LV1` `(18, 132)`, `LV_RO`/`LV2` `(47, 132)`, `LV_3V3`/`LV` `(76, 132)`, `GND_LV` `(104, 132)`, `LV3` `(133, 132)`, `LV4` `(162, 132)` | Blue-teal PCB with visible copper traces, 12 tin-plated *through-holes*, 4× SOT-23 MOSFET `J1` (BSS138), a centre *via*, and 8× 0805 SMD resistors `103` (10 kΩ) with text orientation identical to the original module. |
| **UART TTL to RS485 Two-Way Converter** (`rs485_mod` / `part-rs485-transceiver`) | `simide-ttl-to-rs485` | `236 × 88` | **TTL left (`x=6`)**: `VCC` `(6, 21)`, `DI_IN`/`TXD` `(6, 36)`, `RO_OUT`/`RXD` `(6, 51)`, `GND_TTL` `(6, 66)`<br>**RS485 right (`x=228`)**: `BUS_A`/`A+` `(228, 19)`, `BUS_B`/`B-` `(228, 46)`, `GND`/`接地` `(228, 73)` | 4 TTL *castellated pads* on the left, SOIC-14 inverter IC `CD4069BM`, MELF glass diode `D1`, SOIC-8 transceiver IC `MAX485 ECA +2306`, `TXD`/`RXD` LEDs, 2× protection components `010 / S`, 2× TVS diodes, and 3 large *castellated* terminals `A+`, `B-`, `接地` on the right. |
| **8-Channel 5V Relay Module with Optocoupler** (`relay_pumps` / `simide-relay-module`) | `simide-relay-module` (`1–16 Ch`, default `8 Ch`) | `604 × 236` (8-Ch) | **Top (`inset=26px` exactly at the screws)**: `NO1, COM1, NC1` .. `NO8, COM8, NC8`<br>**Bottom (`inset=22px` exactly at the header pins)**: `GND`, `TRA`/`In1`, `TRB`/`In2`, `SUB`/`In3`, `SERI`/`In4`, `PARA`/`In5`, `PARB`/`In6`, `FAN`/`In7`, `IN8`/`In8`, `VCC` | Cyan-blue PCB with vertical text `8 relay module`, `NC/COM/NO` contact symbols above 8 blue screw terminal blocks, 8× light-blue relays `SONGLE SRD-05VDC-SL-C` (vertical text `10A 250VAC`, `CQC` logo, `△`, `cRUus`), SOT-23 transistors `J3Y` (`Q1..Q8`), MELF glass diodes (`D1..D8`), SMD resistors (`R5..R16`, `R1..R12`), indicator LEDs (`DS1..DS8`), vertical 4-pin optocouplers `PC 817C F081`, 10-pin header `Gnd In1..In8 Vcc`, and a yellow jumper `Gnd Vcc JD-Vcc`. |
| **AJ-SR04M Waterproof Ultrasonic Sensor Module** (`us1`, `us2` / `simide-aj-sr04m`) | `simide-aj-sr04m` | `205 × 132` | **Bottom (`J1` 4-Pin Right-Angle Header)**: `VCC`/`5V` `(56, 127)`, `TRIG`/`RX` `(68, 127)`, `ECHO`/`TX` `(80, 127)`, `GND` `(92, 127)` | 1:1 vector redraw from physical *Top View* & *Bottom View* photos: dark blue PCB with 4 screw holes, a square metal *inductor/transformer can* at the top left with a round black ferrite core with slanted grooves, 3× SOT-23 transistors (`A09T`, `A7`, `2TY`), 2× radial electrolytic capacitors (top view with *K-vent* lines), mode *jumper pad* `R19`, SOIC-14 IC `RCWL-9324 / 20240922` at the top centre, SOIC-16 MCU IC at the bottom centre, an oval metal crystal `HC-49S 8.000MHz` at the bottom right, `J1` & `RX / TX` / `5V Trig Echo GND` *silkscreen*, and a white 2-pin `JST-XH` connector (`AJ-SR04M` *back-view*) connected to the *waterproof coaxial probe* along with the actual level & distance indicator. |

## 10. IEC 60617 Schematic Pin Standard, Geometry Separation Between Modes, and Destination Code (`-Designator:Pin`)

1. **IEC 60617 / EPLAN Standard Schematic Pin Positions (`getIecSchematicEffectiveLayout`)**:
   - In **Schematic Mode (`⚡ Schematic (IEC)`)**, all components use the standard IEC 60617 / EPLAN symbol-edge pin layout (`x = 0`, `x = w`, `y = 0`, or `y = h`, with a top margin of `>= 38px` below the EPLAN component marker *header*) and internal pin name labels rendered over the symbol background.
   - Signal flow is arranged left to right (*Input/Sensor* on the left, *Controller* `-U1` in the centre, *Actuator/Relay/Bus* on the right).
2. **Full Isolation of Component Positions & Wire Bend Paths Between Modes**:
   - Component positions are stored separately between Wiring Mode (`part.left`, `part.top`) and Schematic Mode (`part.schemLeft`, `part.schemTop`) through the helpers `getPartModeLeft`, `getPartModeTop`, and `setPartModeCoords`.
   - Wire bend points (*waypoints* & custom routes) are stored separately between Wiring Mode (`conn[3]` & `conn[4].customRoute`) and Schematic Mode (`conn[4].schemWaypoints` & `conn[4].schemCustomRoute`) through the helpers `getConnModeWaypoints`, `setConnModeWaypoints`, and `hasConnModeCustomRoute`. Moving a wire segment/bend in one mode does not change how the wire bend path looks in the other mode.
3. **Destination Code Connection Standard (`Target Pin Code Port Flags` — `-Designator:Pin`)**:
   - Every pin connected in Schematic Mode is given a *Net Port* flag showing the **Destination Code (`-Designator:Pin`)** of the component it connects to (examples: `-G2:VIN_PLUS`, `-X1:V5_IN`, `-B1:TRIG`, `-K1:TRA`, `-Q1:KM_TRA`, `-U3:HV_TX`, `-U4:DI_IN`).
   - The user can switch between the **`🏷️ Kode Tujuan + Kabel`** (`both`) view and the **`🏷️ Kode Tujuan: Port Saja`** view (`ports`, hiding long wire lines so that connections between components are represented purely by the industrial-schematic standard destination code) through the `#btnToggleSchemPortMode` button on the top toolbar.


## 9. ECAD Schematic Mode Standard: Line-Only Symbols Without a Black Background & Per-Wire Interruption Point Toggle
- **Pure Line IEC 60617 / EPLAN Symbols (`fill="none"`)**: All component symbols in Schematic mode are rendered without a black background (`fill="none"`), with line thickness and text colour adaptive to the plot style (`white`, `monochrome`, and `blueprint`) and an upright orientation (`rot = 0`) free of overlap.
- **Per-Wire Conductor Representation Toggle in `#wirePopover` (`conn[4].schemDisplay`)**:
  - **`Direct Wire + Cross-Ref` (`"both"`)**: Shows the complete orthogonal conductor line along with the cross-reference label (`-DT:Pin`).
  - **`Interruption Point (Port Only)` (`"ports"`)**: The **EPLAN Electric P8 (`Interruption Point`)** / **AutoCAD Electrical (`Source/Destination Signal Arrow`)** standard that hides the selected wire line segment and shows only the destination code arrow (`-DT:Pin`) at both component pins. The `-DT:Pin` flag can be clicked at any time to reopen the `#wirePopover` for that wire.

- **Full IEC 61082-1 Compliance (No Label Duplication on *Direct Wire*)**:
  - Per the **IEC 61082-1** rule, if the wire line between components is already fully drawn (*Direct Wire / Continuous Line*), the destination code arrow (`-DT:Pin`) and the signal label box (`UART_TX`, `BTN_GND`) are **automatically hidden** so they do not pile up on top of the wire bus path.
  - The destination code arrow (`-DT:Pin`) is **shown only** on conductors set to **`Interruption Point (Port Only)`** mode (when the wire line is broken/hidden).

## 16. Auto-Arrange Fixes & 5-Segment Orthogonal Dogleg Routing in Schematic Mode
- **5-Segment Dogleg (`H-V-H-V-H`)**: Connections between `left/right <-> left/right` pins blocked by a symbol body in the middle column now automatically use a 5-segment path through a free horizontal corridor (`hy`), preventing the failure of the 3-segment Z-route.
- **Post-Route Segment De-Stacking & Part-Clearance Pass**: Ensures **0 stacked vertical/horizontal segments of different nets** (such as `5V` and `GND`) and **0 segments cutting through component bodies** (`partCuts = 0`).
- **Terminal Strip Pin Orientation (`-X1` / `tb_pwr_dist`)**: Power distribution pins towards the left/centre (`V5_IN`, `GND_IN`, `V5_US1`, `GND_US1`, `V5_US2`, `GND_US2`, `V5_MCU`, `GND_MCU`, `V5_AUX`, `GND_AUX`) are placed on the left side of the `-X1` symbol, while pins towards the right load (`V5_RLY`, `GND_RLY`) are on the right side.

## 17. Multi-Page Electrical Schematic (IEC 61082-1 Cross-Page Reference `-DT:Pin / P.x`)
- **Move to Page in the Component Popover**: When a part is selected in Schematic Mode, a **Move to Page** menu (`#popMoveToPageSection`) is available to move the component to an existing schematic page or create a new page (**+ New Page**).
- **Cross-Page Interruption Point (`-DT:Pin / P.x`)**: Connections between components on different schematic pages are automatically rendered as cross-page reference arrows (`-B1:TRIG / P.2` on Page 1 and `-U1:22 / P.1` on Page 2) per the IEC 61082-1 / EPLAN standard, while the **Wiring View (Physical)** still shows 100% of components and wires in full.
- **Fast-Switch Dropdown & Schematic Sub-Tab**: The `Schematic (IEC)` button next to `Wiring View` is now a quick-select dropdown of schematic pages (`#schemFastPageSelect`), and the **Project** tab in the Sidebar has a **Schematic** sub-tab for managing the page list.


## 14. Hardware Pin Mapping & Alignment (`esp_bridge`, `rs485_mod`, `level_shifter`, `buck_5v`, `mcu1`)
- **ESP32-C3 SuperMini (`esp_bridge`)**:
  - Physical pins on the left side: `5, 6, 7, 8, 9, 10, 20, 21` (`offset: 16..122`, `x: 8.3`).
  - Physical pins on the right side: `5V, GND, 3V3, 4, 3, 2, 1, 0` (`offset: 16..122`, `x: 99.7`).
  - The RS485 Bus A+ connection (`w_rs485_a`) is connected directly to **`esp_bridge:4`** (`GPIO4 / UART1 RX / RX4`, Right Hole 4, `offset: 61`, `y: 61.3`) and RS485 Bus B- (`w_rs485_b`) is connected directly to **`esp_bridge:3`** (`GPIO3 / UART1 TX / TX3`, Right Hole 5, `offset: 77`, `y: 76.5`).
  - The functions `resolveCanonicalPinForPart(part, rawPinName, pinsList)` and `upgradeSchematicWithPowerAndRs485Chain` automatically map aliases (`RX4 -> 4`, `TX3 -> 3`, `IO4 -> 4`, `IO3 -> 3`, `IN -> 1`, `OUT -> 2`, `VIN_5V -> VIN`, etc.) to existing physical pins so they never create synthetic/fallback pins piled up at the bottom of the component.
- **Pin Alignment of `level_shifter`, `rs485_mod`, & `buck_5v`**:
  - `level_shifter` (`180x144`): The top side `HV_TX (18), HV_RX (47), HV_5V (76), GND (104)` and the bottom side `LV_DI (18), LV_RO (47), LV_3V3 (76)` align 1:1 with the solder holes `HV1, HV2, HV, GND` and `LV1, LV2, LV`.
  - `rs485_mod` (`236x88`): The left side `VCC (21), DI_IN (36), RO_OUT (51)` aligns with the pads `VCC, TXD, RXD`, and the right side `BUS_A (19), BUS_B (46), GND (73)` aligns with the screw terminals `A+, B-, GND`.
  - `buck_5v` (`210x102`): The left side `VIN_PLUS (14), VIN_GND (91)` and the right side `VOUT_5V (14), VOUT_GND (91)` align 1:1 with the pads `IN+, IN-, OUT+, OUT-`.


## Update: 12V → 3.3V Step-Down Module (`buck_3v3`), `HW-532 / LR7843` MOSFET Driver (`mosfet_fan`), & `ESP32-C3` Fan (`fan_esp32`)

- **Step-Down Buck #2 (`buck_3v3`, `12V -> 3.3V DC`, `-G3`)**: Takes `+12V` (`VIN_PLUS`) and `0V` (`VIN_GND`) input from `pwr_adapter`, then supplies regulated `+3.3V` (`VOUT_3V3`) and `GND` (`VOUT_GND`) directly to `esp_bridge:3V3` and `esp_bridge:GND` (replacing the `5V` supply from the Mega source).
- **Interactive Output Voltage Setting on Step-Down (`buck_5v`, `buck_3v3`, `part-dcdc-stepdown`)**: Click/select a step-down module on the canvas to show the **Regulated Output (`VOUT+`)** settings panel with quick preset buttons (`3.3V (C3)`, `5.0V (Mega)`, `9.0V`, `12.0V`), direct numeric input (`1.25V – 35.0V`), and a slider that updates the voltage badge on the module SVG in *real time*.
- **`HW-532 / LR7843` Opto-Isolated MOSFET Module (`mosfet_fan`, `-Q2`, solid black PCB `#050507`) & `12VDC` Fan (`fan_esp32`, `-M4`)**:
  - Controlled by `esp_bridge:6` (`GPIO6` / `FAN_RELAY_PIN 6` / `FAN_ACTIVE_HIGH`) to the right-hand green 2-pin terminal (`PWM` & `GND_IN`).
  - Left-hand blue 3-pin terminal (`V_PLUS`, `LOAD`, `GND_OUT`): `V_PLUS` receives `+12V` and passes it on to the fan's red wire (`fan_esp32:V_PLUS`), `LOAD` carries the *low-side switched* drain to the fan's blue wire (`fan_esp32:LOAD_NEG`), and `GND_OUT` connects to `0V Power GND`.

---

## Update 20 Nov 2026 — Single Conductor Style, Firmware Check Run & Text Escaping
- **`window.SIMIDE_WIRE_STYLE`** (in `src/03`) is the single source of conductor width, the dash pattern of open conductors, and the junction and pin radii; CSS reads it via `--simide-*` variables, and Paper and PDF use the same values.
- **Check run registry**: functions in `window.SIMIDE_ERC_RULES` receive `ctx {schematic, netGraph, activeNode, simNode, isRoot}` and return messages `{severity, code, text, deviceTag?, pin?}`; results go into the ERC badge and the "Check run messages" list. Built-in rules in `src/04`: **ERC-FW-001** (connection point wired but not declared by the firmware), **ERC-FW-002** (declared but not wired, info), **ERC-FW-003** (invalid/flash pin for the board, error).
- **Firmware-based behavior model**: pins not used by the active firmware are never read/driven by the simulator (`SIMIDE_MODEL_SIGNAL_BINDINGS`).
- **New components** remain: submit the top-view preview first, pins only from `WOKWI_NATIVE_PIN_INFO`, and labels/IDs from files always go through `simideEscapeHtml/Attr`.
- **Connection point labels in the popover** (since 20 Nov 2026, Request 22): descriptions of the flow/float/pressure switch and the `relay_pumps`/`relay_failover` channels take their pin numbers from the active firmware (`simideFirmwareDisplayProfile`). If the firmware does not use that signal, it shows "not used by the loaded firmware" or the row is hidden; the old numbers are only used when the MCU has no firmware yet.

## Update 20 Nov 2026 (Request 24) — Design Check Run, Device Tags & BOM/Netlist Export

- **Design Check run** (`src/03f`, registered in `window.SIMIDE_ERC_RULES`, runs on top of the static design topology):
  - ERC-CON-001/002: a device that is wired but has no connected 0 V point / supply (switches, LEDs, resistors, terminal strips are treated as passive; MCU boards are skipped for supply because they may be USB-powered).
  - ERC-CON-003 (info): device without a conductor. ERC-CON-004: conductor end pointing to a device that is not on the page.
  - ERC-PWR-001: source voltage (`attrs.vout` of a regulator / `attrs.dcOut` of an adapter) outside the pin limits (`SIMIDE_SUPPLY_PIN_LIMITS`: ESP32 3V3 3.0–3.6 V; Arduino 5V 4.5–5.5 V; Arduino VIN 6–20 V, recommended 7–12 V). Example: the `buck_3v3` VOUT slider above 3.6 V feeding the ESP32-C3 3V3 → **error**.
  - ERC-PWR-002: two sources with different voltages on one net.
  - ERC-DRC-001: conductor on a module's SPI flash GPIO (ESP32-C3 GPIO12–17, ESP32 GPIO6–11, S2/S3 GPIO26–32, C6 GPIO24–30).
  - ERC-TAG-001: duplicate device tag on one page → **Renumber duplicate device tags** button (Verify tab).
- **Manual device tag**: `part.attrs.deviceTag` wins over the automatic tag and is shown on the canvas, Paper Layout, PDF, BOM, and netlist.
- **Export** (Verify tab → Export): BOM (CSV), KiCad (.net) and SPICE (.cir, structural). Format details in `docs/ARCHITECTURE.md` §12.

## Update 20 Nov 2026 (Request 25) — Unique Automatic Device Tags & Editing in the Popover

- **No more automatic duplicate tags**: every page is renumbered automatically (manual → automatic with unique numbers → free number per IEC 81346-2 letter). Example universal project: `uno` -U1, `led1` -P1, `led2` -P2, `r1` -R1, `btn1` -S1, `led_red` -P3, `led_green` -P4, `dht` -B1, `servo_arm` -M1.
- The root page of the example project is unchanged; the example sub-assembly pages are now unique (-K1…K3, -Q1…Q3, -M1…M3, -S1…S5, -R1…R5, -P1…P6).
- **Part popover → Device tag**: empty = automatic, fill + Enter = manual, Esc = cancel, Auto = back to automatic. A manual tag that takes a number belonging to another device moves that device to the next free number (shown in the hint). A tag equal to another manual tag → ERC-TAG-001.
- Tags appear identically on the canvas, Paper Layout, PDF, BOM and netlist (a single function `getIecDesignatorForPart`).

## Update 22 Nov 2026 (Request 37) — Offline images for Wokwi elements
Pushbutton (also 6 mm), LED, buzzer, resistor and the KS2E-M DC5 relay now have offline SVG images in src/03b (`window.simideOfflineWokwiSvgs`), at the original Wokwi size with pins at the `WOKWI_NATIVE_PIN_INFO` coordinates. Previously these parts were blank in Wiring mode because the `<wokwi-*>` elements are not available offline. New components that use Wokwi elements must ship an offline image (QA S2.5).

## Update 25 Nov 2026 (Request 49) — Offline Wiring images for the whole library
- 38 parts (LCD1602/2004, ILI9341, DHT22, servo, stepper, potentiometer, keypad, NeoPixel, 7-segment, MPU6050, HX711, sound/flame/gas/IR/PIR sensors, Uno, Nano, Nano RP2040, Franzininho, etc.) use static images from `@wokwi/elements` 1.9.2 (MIT) in `src/02b`; the pin table = the element's original `pinInfo` (names and positions). Pi Pico, ATtiny85 and MAX7219 (not in that package) are drawn by SimIDE on top of the existing pin table.
- Static images: live state (servo angle, LCD text, lit LED) is not yet animated on these parts.
