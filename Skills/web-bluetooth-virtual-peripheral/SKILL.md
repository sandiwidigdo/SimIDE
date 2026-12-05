---
name: web-bluetooth-virtual-peripheral
description: Run a Web Bluetooth dashboard (plain HTML calling navigator.bluetooth) offline against a virtual BLE peripheral derived from ESP32/Arduino firmware — GATT profile and JSON payload formats parsed from the sketch, a navigator.bluetooth shim injected into a sandboxed iframe, postMessage bridge, field editor, auto-ack, heartbeat and write/notify log. Use when a device has no PC server and its dashboard talks BLE directly, when testing Web Bluetooth pages in WebKit/WKWebView (which lacks Web Bluetooth), or when simulating BLE GATT notify/write flows without hardware or a radio.
---
# Web Bluetooth Dashboard against a Virtual BLE Peripheral

Test a BLE dashboard without the device, without a radio and without Chrome's Web Bluetooth (e.g. inside a
WKWebView desktop app), by giving the unchanged dashboard a fake `navigator.bluetooth` that talks to a virtual
peripheral built from the firmware.

## When to Use
- An ESP32/Arduino sketch advertises a BLE GATT service and a static HTML page connects with Web Bluetooth.
- The host browser/WebView has no Web Bluetooth, or no hardware is at hand.
- You need repeatable dashboard tests (connect, subscribe, commands, notifications, disconnect).

## Steps
1. **Profile from the firmware:** `BLEDevice::init(NAME)` (resolve `#define`/`const char*`), `createService(UUID)`,
   `createCharacteristic(UUID, PROPERTY_READ|NOTIFY|WRITE|WRITE_NR)` (variable → UUID), the characteristic that gets
   `->notify()` = status, the writable one = command. Lower-case all UUIDs.
2. **Payload formats:** collect `snprintf/sprintf` format strings that start with `{` (join adjacent C literals,
   decode `\"`), remember the enclosing function name, and split them into fields (`"key":%u` → editable, `"t":"s"` →
   constant). Collect command literals from `strcmp/strncmp(cmd, "X")`.
3. **Shim (inside the dashboard):** inject before the page's scripts a `navigator.bluetooth` with `requestDevice`,
   `gatt.connect/disconnect`, `getPrimaryService(s)`, `getCharacteristic(s)`, `startNotifications`, `readValue`,
   `writeValue/WithResponse/WithoutResponse`, events `characteristicvaluechanged` (set `target.value` to a DataView first)
   and `gattserverdisconnected`. Every call is a `postMessage({type, id, op, args})` to the parent with a promise per id.
4. **Host side:** answer each op from the profile (NotFoundError for unknown UUIDs, honour requestDevice filters),
   track subscriptions, render a chosen format with current field values and post it as notify bytes.
5. **Panel:** field inputs per format (change → notify), a heartbeat (e.g. status every 2 s; dashboards detect stale
   data), auto-ack using the format with `c/cmd` + `ok` keys, `GET*` commands answered with the matching format, and a
   ↓ write / ↑ notify log. State clearly that the firmware's own logic (PIN checks, state machine) is not executed.
6. Show it **inside the app's tab** (replacing that tab's file view, like a running server), not as a modal: users switch to other views (e.g. a canvas) while it keeps running; provide a Stop that restores the previous view and allow one dashboard at a time.
7. Run the dashboard in an iframe with `sandbox="allow-scripts allow-forms allow-modals"` (no same-origin) via
   `srcdoc`; only `postMessage` crosses the boundary; check `event.source` on both sides.

### Follow the simulator canvas
- Keep each %-field's argument expression from the printf call. Link a field to the canvas when its value comes from a digital input (`digitalRead(PIN)`, `obj.isHigh()/isLow()` with `obj.begin(PIN)` or `Type obj(PIN)`) or a sensor (`getTempC*` → variable copies → function; take a `* 10` scale from the code). Read the part wired to that pin (switch/button state) or the sensor part's value, poll (~400 ms) and notify immediately on change. Fields produced by the firmware's own logic (state machine, outputs) stay manual unless the firmware is executed.

### Run the real firmware logic (host firmware twin)
A behavioral peripheral can only auto-ack: the dashboard sends START, gets "ok", but the status never changes because the
firmware's PIN check and state machine never run. To make the firmware itself answer, compile the sketch for the host:
1. Get function prototypes the Arduino way: `arduino-cli compile --preprocess -b <fqbn> <sketchDir>` prints the C++ (fall
   back to the raw sketch with `#include <Arduino.h>` prepended when arduino-cli is absent).
2. Compile with the host compiler against a shim include dir that shadows the real headers: `clang++ -std=gnu++17 -O1 -w
   -I shims -x c++ sketch.cpp shims/host_main.cpp -o twin`. Shims: Arduino core (pinMode/digitalWrite/digitalRead,
   millis/delay, String, Print/Serial with printf), Preferences (in-memory map), OneWire/DallasTemperature (temperature fed
   from outside, DEVICE_DISCONNECTED_C when none), BLE server (characteristic registry; `notify()` prints an event;
   `getValue()` returns String), esp_task_wdt no-ops. Cache the binary by sha256(shim files + board + file + code).
3. Host main: reader thread on stdin, `setup()` once, then `pump(); loop(); sleep(1 ms)` forever; `delay()` pumps too.
   Line protocol in: `W <uuid> <hex>` (write → onWrite), `C 1/0` (server onConnect/onDisconnect), `P <gpio> <lvl>`,
   `T <°C>|none`, `S <hex>` (Serial in), `Q`. Out: one JSON per line (`notify`, `gpio` on change, `serial`, `ready`, `exit`).
4. Bridge keeps one twin process, appends events with a sequence number; the page polls `events?since=seq` (~150 ms),
   forwards notifies to the dashboard iframe, and turns off its own heartbeat / auto-ack while the twin runs.
5. Feed Canvas inputs: every GPIO wired to a part with a 0/1 value, and the temperature sensor (empty = 25 °C so the
   firmware does not raise a sensor fault). An unwired INPUT_PULLUP pin reads HIGH.
Keep the behavioral mode as the fallback (no compiler, unsupported library → report the missing headers).
6. Make it universal, not per project: when a sketch fails, add the missing library as a shim (Wire, U8g2 → record
   drawn text and emit it for the on-screen display part, RTClib on the host clock, EEPROM in memory, avr/wdt,
   avr/pgmspace → plain RAM functions, MCUSR, board A-pins / SPI pins via `-DSIMIDE_BOARD_*`). Names a shim cannot know
   (U8G2_<controller>_… constructor classes, u8g2_font_* fonts) come from a header generated per sketch by scanning
   its source, force-included with `-include`. Hash the WHOLE shim tree (os.walk) for the build cache key — a flat
   listdir that hits a sub-folder silently stops hashing. Report an OUTPUT pin's initial LOW on pinMode, or a pin that
   only ever writes LOW is never seen. A contact wired pin↔0 V on INPUT_PULLUP reads LOW when ON (closed).
7. One twin per MCU (main + companion): the bridge keeps a dict of processes by id; Serial1..3 are real UARTs (bytes out
   as hex events, bytes in by a stdin command) and the bridge's reader thread forwards bytes straight to the linked twin
   (page round trips are too slow for protocols). Link ports automatically when two twins of the same node open a
   non-console port at the same baud. Key GPIO state by "<mcuPartId>:<gpio>" in the page.
9. Live wire effects on real drawings: recognise supply pins by rail names (VOUT_5V, V5_MCU), let power / 0 V conductors
   carry current from the upstream source (adapter > buck > terminal > MCU) whenever the circuit runs — not only when a
   load is switched on — and route relay COM through NO (on) or NC (off). Check against a real project, not a demo.
10. Flowing current dots: a dash pattern (0.1 / spacing, round caps) animated by one spacing per cycle. Keep the paths
   persistent (update `d`/class only) and set each animation's `startTime = 0` after every render: rebuilding the SVG on
   data events restarts the animation and the dots appear to shuffle back and forth instead of flowing.
11. Dot speed ∝ current: per-part draw from its parameters (currentA, current_mA, powerW + volt) else a typical figure
   per type/state; supply and 0 V conductors carry the sum downstream (walk supply wires from the higher power rank,
   converters scale by Vout/Vin/η); speed logarithmic in mA (≈14 px/s at 0.2 mA, 150 px/s at 1 A); no current, no dots.
8. Networking without leaving the computer: WiFi connects to a virtual AP (Arduino events fire), WebServer listens for
   real on 127.0.0.1 (ephemeral port, reported), private-LAN / *.local hosts map to 127.0.0.1, public hosts are refused
   and only the host name is reported (URLs carry tokens). Pure-software libraries (ArduinoJson …) compile from the
   user's Arduino library folder (arduino-cli lib list → headers + install_dir); shims only for hardware.

## Verification
- A synthetic sketch + synthetic dashboard: requestDevice → connect → service → 2 characteristics →
  startNotifications → write "GETP" answered with the params format → write "START" auto-acked → an edited field is
  notified; the write appears in the log; closing the dialog removes it.
- With the real sketch: the parsed profile (name, UUIDs, properties, formats, commands) matches the firmware.

## Gotchas
- Twin: a firmware that defers BLE commands to `loop()` (flag set in onWrite) needs `loop()` to keep running — never
  block the host loop on stdin; read it on a thread. Log status notifies only when they change (ignore uptime counters),
  otherwise the heartbeat floods the log. Kill the process on dashboard close and on bridge exit (atexit).

- **Seed payload fields from the firmware's initial values, not zeros:** a dashboard often gates its controls on values from the device (e.g. a `remote start enabled` flag, a non-zero interval). Resolve each printf argument expression against `#define`s, global initialisers and enum members, then evaluate it only if, after substitution, it is pure numbers/operators (allow just `Math.round`/`Math.abs` for `lroundf`/`fabs`); reject calls, member access and unknown names. Also make sure host-page floating buttons never overlay the embedded dashboard's header (its Connect button).
- Parent code cannot click buttons inside a sandboxed cross-origin iframe; drive end-to-end tests with a synthetic
  dashboard that connects on load and posts results to the parent.
- Do not log heartbeats (count them) or the log fills in seconds.
- Escape the closing script tag when the shim is built as a string (`<\/script>`).
- The shim never proves radio behaviour (MTU, range, pairing); keep a hardware test step.
