#!/usr/bin/env node
// SimIDE — Node tests for the firmware pin-usage extractor, board pin validation,
// firmware-driven model bindings, the firmware Check run rule (ERC-FW-001..003)
// the serial command table, struct pin tables (Mega 2 ch[i]) and the firmware-driven OLED / status
// panel. No npm packages: run with `node tests_js/test_firmware_pin_usage.js`.
"use strict";
const { esmScript } = require("./esm_source.js");

const fs = require("fs");
const path = require("path");
const vm = require("vm");
const assert = require("assert");

const ROOT = path.resolve(__dirname, "..");
const SRC04 = esmScript(fs.readFileSync(path.join(ROOT, "src/04_json_sync_and_firmware_sim.js"), "utf8"));
const PROJ = path.join(ROOT, "projects/mega1_groundtank_v22_8");
const MEGA_V23 = fs.readFileSync(path.join(PROJ, "mega_1_Groundtank_v22_12.ino"), "utf8");
const C3_V13 = fs.readFileSync(path.join(PROJ, "Esp32_C3_Groundtank_V13.ino"), "utf8");
const DIAGRAM = JSON.parse(fs.readFileSync(path.join(PROJ, "diagram.json"), "utf8"));

function sliceBetween(text, startMarker, endMarker) {
  const a = text.indexOf(startMarker);
  const b = text.indexOf(endMarker, a + startMarker.length);
  if (a < 0 || b < 0) throw new Error(`markers not found: ${startMarker} / ${endMarker}`);
  return text.slice(a, b);
}

// Pure block (extractor, board catalogue, Check run builder)
const PURE_SRC = sliceBetween(SRC04, "// @@SIMIDE_FW_PIN_USAGE_BEGIN", "// @@SIMIDE_FW_PIN_USAGE_END");
// Browser glue (model bindings + rule registration) directly after the pure block
const GLUE_SRC = sliceBetween(SRC04, "// @@SIMIDE_FW_PIN_USAGE_END", "// 9. 2-WAY DIAGRAM.JSON SYNC");
// Serial command table + dispatcher
const CMD_SRC = sliceBetween(SRC04, "// One table drives both HELP and dispatch.", "    function syncFaultCheckboxes() {");

// Real IEC designator helper from src/03 when available (read-only), else a stub.
function loadDesignatorSource() {
  try {
    const s03 = esmScript(fs.readFileSync(path.join(ROOT, "src/03_canvas_svg_and_wiring.js"), "utf8"));
    return (
      sliceBetween(s03, "function getIecDesignatorForPart(", "window.getIecDesignatorForPart = getIecDesignatorForPart;") +
      "window.getIecDesignatorForPart = getIecDesignatorForPart;"
    );
  } catch (e) {
    return "window.getIecDesignatorForPart = p => ({ code: p.id === 'mcu1' ? '-U1' : (p.id === 'esp_bridge' ? '-U2' : p.id) });";
  }
}

function makeSandbox(extra) {
  const sb = Object.assign({ console, SIMIDE_ERC_RULES: [] }, extra || {}); // FND-A2 M2: rule registry is imported (bare) now
  sb.window = sb;
  sb.globalThis = sb;
  vm.createContext(sb);
  vm.runInContext(require("fs").readFileSync(require("path").join(__dirname, "..", "src/00b_esm_modules.gen.js"), "utf8"), sb, {
    filename: "src00b_esm_modules.gen.js",
  }); // CLEAN-4b: ES modules (published by the slices below)
  vm.runInContext(PURE_SRC, sb, { filename: "src04_pure_block.js" });
  return sb;
}

const W = makeSandbox();
const extract = W.simideExtractFirmwarePinUsage;

let passed = 0,
  failed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`PASS  ${name}`);
  } catch (err) {
    failed++;
    console.log(`FAIL  ${name}\n      ${err && err.message ? err.message : err}`);
  }
}
const pinKeys = (u) => Object.keys(u.pins);
// values created inside the vm realm have foreign prototypes: compare plain JSON copies
const plain = (x) => JSON.parse(JSON.stringify(x));
const same = (actual, expected, msg) => assert.deepStrictEqual(plain(actual), expected, msg);
const codes = (u) => u.warnings.map((w) => w.code);

// ---------------------------------------------------------------- real firmware
test("mega v23.0: pins 5 / 41 / 42 are NOT used", () => {
  const u = extract(MEGA_V23, "simide-arduino-mega");
  ["5", "41", "42"].forEach((p) => assert.ok(!u.pins[p], `pin ${p} unexpectedly used`));
  assert.ok(/v23\.0/.test(MEGA_V23), "fixture is the v23.0 firmware");
});

test("mega v23.0: pump / relay / flow / analog pins resolved from #define", () => {
  const u = extract(MEGA_V23, "simide-arduino-mega");
  same(u.pins["26"].symbols, ["PUMP_TRA"]);
  assert.ok(u.pins["26"].modes.includes("OUTPUT") && u.pins["26"].writes);
  same(u.pins["31"].symbols, ["RELAY_SERI_TR"]);
  assert.ok(u.pins["2"].modes.includes("INPUT_PULLUP") && u.pins["2"].reads, "FLOW_A read");
  assert.strictEqual(u.pins["54"].label, "A0");
  same(u.pins["54"].symbols, ["BTN_OLED"]);
  assert.ok(u.pins["16"] && u.pins["17"], "Serial2 TX2/RX2");
  assert.ok(u.pins["20"] && u.pins["21"], "Wire SDA/SCL");
  assert.ok(u.pins["22"].writes && u.pins["23"].reads, "TRIG/ECHO resolved through helper parameters (2 call levels)");
  assert.ok(!codes(u).includes("FW_PIN_INVALID") && !codes(u).includes("FW_PIN_UNRESOLVED"), JSON.stringify(u.warnings));
});

test("mega v23.0: thresholds / timings parsed from #define and globals", () => {
  const u = extract(MEGA_V23, "simide-arduino-mega");
  assert.strictEqual(W.simideFirmwareNumber(u, ["TOREN_LT5_LOW_THRESHOLD"], null), 145);
  assert.strictEqual(W.simideFirmwareNumber(u, ["TOREN_LT5_HIGH_THRESHOLD"], null), 160);
  assert.strictEqual(W.simideFirmwareNumber(u, ["NO_FLOW_TIMEOUT"], null), 20000);
  assert.strictEqual(W.simideFirmwareNumber(u, ["RADAR_STUCK_OFF_TRIGGER_MS"], null), 100000);
  assert.strictEqual(W.simideFirmwareNumber(u, ["TANK_HEIGHT_CM"], null), 260);
  assert.strictEqual(W.simideFirmwareNumber(u, ["PUMP_MAX_RETRY_COUNT"], null), 2);
  assert.ok(W.simideFirmwareDeclares(u, "toren_lt5_level"));
  assert.strictEqual(u.defines.NODE_ID, "<string>", "string defines are masked");
  assert.strictEqual(u.defines.SERIAL_DEBUG_PERIODIC, 0);
});

test("ESP32-C3 V13: GPIO6 fan output used, UART1 on GPIO4/GPIO3", () => {
  const u = extract(C3_V13, "board-esp32-c3-devkitm-1");
  assert.ok(u.pins["6"], "GPIO6 used");
  same(u.pins["6"].symbols, ["FAN_RELAY_PIN"]);
  assert.ok(u.pins["6"].modes.includes("OUTPUT") && u.pins["6"].writes);
  assert.ok(u.pins["4"].reads && u.pins["4"].buses.includes("Serial1 RX"));
  assert.ok(u.pins["3"].writes && u.pins["3"].buses.includes("Serial1 TX"));
  assert.strictEqual(u.pins["3"].label, "3", "ESP32 labels are GPIO numbers");
  assert.ok(!codes(u).some((c) => c === "FW_PIN_INVALID" || c === "FW_PIN_FLASH"));
});

test("cache: same code + board returns the same object, other board re-parses", () => {
  const a = extract(MEGA_V23, "simide-arduino-mega");
  const b = extract(String(MEGA_V23), "simide-arduino-mega");
  const c = extract(MEGA_V23, "simide-arduino-uno");
  assert.strictEqual(a, b);
  assert.notStrictEqual(a, c);
  assert.ok(codes(c).includes("FW_PIN_INVALID"), "Mega pins are invalid on an Uno");
});

// ---------------------------------------------------------------- synthetic sketches
const SKETCH = `
#include <Arduino.h>
// pinMode(7, OUTPUT);   <- comment, must be ignored
/* digitalWrite(8, HIGH);
   pinMode(8, OUTPUT); */
const char* help = "pinMode(9, OUTPUT)";   // string, ignored
#define RELAY (5)
#define USE_FAN 0
const int LED = 12;
static const uint8_t BTN = A0;
const byte leds[] = {2, 3, 4};
#if 0
  pinMode(10, OUTPUT);
#else
  #define EXTRA_PIN 11
#endif
#if USE_FAN
  #define FAN 6
#endif
void blink(int p) { digitalWrite(p, HIGH); }
void setup() {
  pinMode(RELAY, OUTPUT);
  pinMode(LED, OUTPUT);
  pinMode(BTN, INPUT_PULLUP);
  pinMode(EXTRA_PIN, OUTPUT);
  for (int i = 0; i < 3; i++) pinMode(leds[i], OUTPUT);
  blink(13);
  attachInterrupt(0, onPulse, FALLING);
}
void loop() { int v = analogRead(A1); analogWrite(LED, v / 4); }
`;

test("synthetic: comments, strings and #if 0 are skipped", () => {
  const u = extract(SKETCH, "simide-arduino-uno");
  ["7", "8", "9", "10", "6"].forEach((p) => assert.ok(!u.pins[p], `pin ${p} must not be used`));
  assert.ok(u.pins["11"], "#else branch of #if 0 is active");
});

test("synthetic: #define, const, static const, A0, arrays, helper parameters", () => {
  const u = extract(SKETCH, "simide-arduino-uno");
  same(u.pins["5"].symbols, ["RELAY"]);
  same(u.pins["12"].symbols, ["LED"]);
  assert.ok(u.pins["12"].modes.includes("PWM"), "analogWrite -> PWM");
  assert.strictEqual(u.pins["14"].label, "A0");
  assert.ok(u.pins["14"].modes.includes("INPUT_PULLUP"));
  assert.ok(u.pins["15"].modes.includes("ANALOG"), "analogRead(A1) -> pin 15 ANALOG");
  ["2", "3", "4"].forEach((p) => assert.ok(u.pins[p], `array element pin ${p}`));
  assert.ok(u.pins["13"] && u.pins["13"].writes, "blink(13) propagated into digitalWrite(p)");
  assert.ok(u.pins["2"].reads, "attachInterrupt(0) on Uno = pin 2");
});

test("synthetic: platform #ifdef selects the branch for the board", () => {
  const code = "void setup(){\n#ifdef ESP32\n pinMode(2, OUTPUT);\n#else\n pinMode(3, OUTPUT);\n#endif\n}";
  same(pinKeys(extract(code, "simide-arduino-mega")), ["3"]);
  same(pinKeys(extract(code, "board-esp32-c3-devkitm-1")), ["2"]);
});

test("synthetic: UART / I2C / SoftwareSerial / interrupt pin sources", () => {
  const code = `#include <SoftwareSerial.h>
SoftwareSerial gps(10, 11);
void setup(){ Serial2.begin(9600); Wire.begin(5, 6); attachInterrupt(digitalPinToInterrupt(3), isr, RISING); }`;
  const mega = extract(code, "simide-arduino-mega");
  assert.ok(mega.pins["16"].writes && mega.pins["17"].reads, "Serial2 TX2=16 RX2=17");
  assert.ok(mega.pins["10"].reads && mega.pins["11"].writes, "SoftwareSerial rx/tx");
  assert.ok(mega.pins["3"].reads, "digitalPinToInterrupt(3)");
  assert.ok(mega.pins["20"] && mega.pins["21"], "AVR Wire.begin(addr) -> board SDA/SCL");
  const c3 = extract("void setup(){ Wire.begin(5, 6); }", "board-esp32-c3-devkitm-1");
  same(pinKeys(c3).sort(), ["5", "6"], "ESP32 Wire.begin(sda, scl)");
});

test("board validation: invalid C3 pin 25 and flash pin 12 are errors", () => {
  const u = extract("void setup(){ pinMode(25, OUTPUT); pinMode(12, OUTPUT); pinMode(6, OUTPUT); }", "board-esp32-c3-devkitm-1");
  const inv = u.warnings.find((w) => w.code === "FW_PIN_INVALID");
  const fl = u.warnings.find((w) => w.code === "FW_PIN_FLASH");
  assert.ok(inv && inv.pin === "25" && inv.severity === "error");
  assert.ok(fl && fl.pin === "12" && fl.severity === "error");
  assert.ok(!u.warnings.some((w) => w.pin === "6"));
});

test("board validation: Mega pin 70, ESP32 input-only output, unknown board", () => {
  assert.ok(codes(extract("void setup(){ pinMode(70, OUTPUT); }", "simide-arduino-mega")).includes("FW_PIN_INVALID"));
  assert.ok(codes(extract("void setup(){ pinMode(34, OUTPUT); }", "simide-esp32-devkit-v1")).includes("FW_PIN_INPUT_ONLY"));
  const unk = extract("void setup(){ pinMode(99, OUTPUT); }", "some-custom-board");
  assert.ok(codes(unk).includes("FW_BOARD_UNKNOWN") && !codes(unk).includes("FW_PIN_INVALID"));
});

test("connection-point names map to GPIO (power pins excluded)", () => {
  const map = W.simideMapBoardPinNameToGpio;
  assert.strictEqual(map("A0", "simide-arduino-mega"), "54");
  assert.strictEqual(map("SDA", "simide-arduino-mega"), "20");
  assert.strictEqual(map("D5", "simide-arduino-mega"), "5");
  assert.strictEqual(map("TX0", "simide-esp32-devkit-v1"), "1");
  assert.strictEqual(map("GPIO6", "board-esp32-c3-devkitm-1"), "6");
  ["GND.1", "5V", "3V3", "VIN_5V", "GND_L", "5V_B", "AREF", "RESET"].forEach((n) =>
    assert.strictEqual(map(n, "simide-arduino-mega"), null, n),
  );
});

// ---------------------------------------------------------------- Check run (ERC-FW)
const NODE = {
  id: "node_mega1",
  target_key: "mega1",
  board_id: "simide-arduino-mega",
  ino_file: "mega_1_Groundtank_v22_12.ino",
  ino_content: MEGA_V23,
  companion_ino_file: "Esp32_C3_Groundtank_V13.ino",
  companion_ino_content: C3_V13,
};

const ercSandbox = makeSandbox({
  simState: { activePreset: "mega1", activeBoardId: "simide-arduino-mega", projectTree: { active_node_id: "node_mega1", nodes: [NODE] } },
});
vm.runInContext(loadDesignatorSource(), ercSandbox);
vm.runInContext(GLUE_SRC, ercSandbox, { filename: "src04_glue_block.js" });

test("Check run rule is registered in window.SIMIDE_ERC_RULES", () => {
  assert.ok(Array.isArray(ercSandbox.SIMIDE_ERC_RULES));
  assert.strictEqual(ercSandbox.SIMIDE_ERC_RULES.filter((r) => r.ruleId === "simide-firmware-pin-usage").length, 1);
});

test("mega1 diagram: ERC-FW-001 exactly for -U1:5, -U1:41, -U1:42", () => {
  const rule = ercSandbox.SIMIDE_ERC_RULES.find((r) => r.ruleId === "simide-firmware-pin-usage");
  const msgs = rule({ schematic: DIAGRAM, netGraph: null, activeNode: NODE });
  const fw1 = msgs.filter((m) => m.code === "ERC-FW-001");
  same(
    fw1.map((m) => `${m.deviceTag}:${m.pin}`),
    ["-U1:5", "-U1:41", "-U1:42"],
  );
  fw1.forEach((m) => {
    assert.strictEqual(m.severity, "warning");
    assert.ok(
      m.text.startsWith(
        `Connection point ${m.deviceTag}:${m.pin} is wired in the schematic but not declared in firmware mega_1_Groundtank_v22_12.ino`,
      ),
      m.text,
    );
  });
  assert.ok(!msgs.some((m) => m.code === "ERC-FW-003"), "no invalid pins");
  assert.ok(!msgs.some((m) => m.deviceTag === "-U2" && m.code === "ERC-FW-001"), "ESP32-C3 wiring matches firmware");
  assert.ok(msgs.filter((m) => m.code === "ERC-FW-002").every((m) => m.severity === "info"));
  console.log(
    "      " +
      msgs
        .filter((m) => m.code !== "ERC-FW-002")
        .map((m) => `${m.severity} ${m.code} ${m.text}`)
        .join("\n      "),
  );
  console.log(
    `      (+ ${msgs.filter((m) => m.code === "ERC-FW-002").length} ERC-FW-002 info messages: ` +
      msgs
        .filter((m) => m.code === "ERC-FW-002")
        .map((m) => m.pin)
        .join(", ") +
      ")",
  );
});

test("rule falls back to the active project node and never throws", () => {
  const rule = ercSandbox.SIMIDE_ERC_RULES.find((r) => r.ruleId === "simide-firmware-pin-usage");
  assert.strictEqual(rule({ schematic: DIAGRAM }).filter((m) => m.code === "ERC-FW-001").length, 3);
  same(rule(null), []);
  same(rule({ schematic: { parts: null } }), []);
  same(rule({ schematic: { parts: [null, { id: "pwr", type: "part-dc-power-adapter" }], connections: [null, ["x:", null], "bad"] } }), []);
  // Uno part fed with the Mega firmware of the node: board mismatch is reported as ERC-FW-003
  const mism = rule({ schematic: { parts: [{ id: "x", type: "simide-arduino-uno", attrs: null }], connections: [["x:", null]] } });
  assert.ok(Array.isArray(mism) && mism.some((m) => m.code === "ERC-FW-003" && m.pin === "22"));
});

test("ERC-FW-003 for invalid ESP32-C3 pin 25 (synthetic schematic)", () => {
  const schem = {
    parts: [{ id: "esp_bridge", type: "board-esp32-c3-devkitm-1", attrs: {} }],
    connections: [["esp_bridge:6", "led1:A", "green", []]],
  };
  const node = {
    id: "n",
    board_id: "board-esp32-c3-devkitm-1",
    ino_file: "blink_c3.ino",
    ino_content: "void setup(){ pinMode(25, OUTPUT); pinMode(6, OUTPUT); }",
  };
  const msgs = W.simideBuildFirmwarePinErcMessages(schem, {
    resolveFirmware: (p) => W.simideResolvePartFirmware(p, node, schem.parts),
    designator: () => "-U2",
  });
  const e = msgs.find((m) => m.code === "ERC-FW-003");
  assert.ok(e && e.severity === "error" && e.pin === "25" && e.deviceTag === "-U2", JSON.stringify(msgs));
  assert.ok(!msgs.some((m) => m.code === "ERC-FW-001"), "GPIO6 is declared");
});

// ---------------------------------------------------------------- firmware-driven model bindings
test("model bindings: v23.0 disables float switch + parallel relays, keeps pumps", () => {
  const sp = ercSandbox.simideModelSignalPin;
  assert.strictEqual(sp("mega1", "mcu", "TOREN_FLOAT", "5"), null);
  assert.strictEqual(sp("mega1", "mcu", "RELAY_PAR_A", "41"), null);
  assert.strictEqual(sp("mega1", "mcu", "RELAY_PAR_B", "42"), null);
  assert.strictEqual(sp("mega1", "mcu", "PUMP_A", "26"), "26");
  assert.strictEqual(sp("mega1", "mcu", "RELAY_SERI", "32"), "31", "pin comes from RELAY_SERI_TR");
  assert.strictEqual(sp("mega1", "bridge", "ESP_FAN", "6"), "6");
  assert.strictEqual(sp("mega1", "bridge", "ESP_STATUS_LED", "8"), null, "V13 does not use GPIO8");
  const prm = ercSandbox.simideModelParams("mega1");
  assert.strictEqual(prm.legacyFloat, false);
  assert.strictEqual(prm.parRelayA, false);
  assert.strictEqual(prm.lt5Declared, true);
  assert.strictEqual(prm.noFlowTimeoutS, 20);
  assert.strictEqual(prm.radarStuckOffS, 100);
  assert.strictEqual(prm.radarStuckOnS, 60);
});

test("model bindings: legacy firmware (TOREN 5, RELAY_PARALEL_A/B) keeps the old model", () => {
  const legacy = MEGA_V23.replace(
    "#define RELAY_SERI_TR   31",
    "#define RELAY_SERI_TR   31\n#define RELAY_PARALEL_A 41\n#define RELAY_PARALEL_B 42\n#define TOREN 5",
  ).replace(
    "pinMode(RELAY_SERI_TR, OUTPUT);",
    "pinMode(RELAY_SERI_TR, OUTPUT); pinMode(RELAY_PARALEL_A, OUTPUT); pinMode(RELAY_PARALEL_B, OUTPUT); pinMode(TOREN, INPUT_PULLUP);",
  );
  const sb = makeSandbox({
    simState: {
      activePreset: "mega1",
      projectTree: { active_node_id: "n1", nodes: [Object.assign({}, NODE, { id: "n1", ino_content: legacy })] },
    },
  });
  vm.runInContext(GLUE_SRC, sb);
  assert.strictEqual(sb.simideModelSignalPin("mega1", "mcu", "TOREN_FLOAT", "5"), "5");
  assert.strictEqual(sb.simideModelSignalPin("mega1", "mcu", "RELAY_PAR_A", "41"), "41");
  assert.strictEqual(sb.simideModelParams("mega1").legacyFloat, true);
});

test("model bindings: no firmware source -> legacy literal pins", () => {
  const sb = makeSandbox({ simState: { activePreset: "mega1", projectTree: { nodes: [] } } });
  vm.runInContext(GLUE_SRC, sb);
  assert.strictEqual(sb.simideModelSignalPin("mega1", "mcu", "TOREN_FLOAT", "5"), "5");
  assert.strictEqual(sb.simideModelPinActive("mega1", "mcu", "41", "write"), true);
});

test("model thresholds applied from firmware only when the firmware value changes", () => {
  const m1 = { low_level: 1, high_level: 2, safe_level: 3, fan_threshold: 4, toren_lt5_low: 5, toren_lt5_high: 6, retry_max: 9 };
  ercSandbox.simideApplyModelFirmwareDefaults("mega1", m1);
  same(
    [m1.low_level, m1.high_level, m1.safe_level, m1.fan_threshold, m1.toren_lt5_low, m1.toren_lt5_high, m1.retry_max],
    [70, 200, 50, 35, 145, 160, 2],
  );
  m1.low_level = 80; // e.g. serial SET LOW 80
  ercSandbox.simideApplyModelFirmwareDefaults("mega1", m1);
  assert.strictEqual(m1.low_level, 80, "user setpoint kept while firmware value is unchanged");
});

// ---------------------------------------------------------------- serial command table
function makeConsole() {
  const logs = [];
  const sb = {
    console,
    logs,
    window: {},
    document: { getElementById: () => null },
    simState: {
      activePreset: "mega1",
      mega1: {
        gl: 165,
        us1_level_cm: 165,
        us2_level_cm: 165,
        sensor_active: 1,
        toren_lt5_level: 150,
        override_state: "NORMAL",
        relay_seri_open: 0,
        low_level: 70,
        high_level: 200,
        safe_level: 50,
        fan_threshold: 35,
        toren_lt5_low: 145,
        toren_lt5_high: 160,
        mode: "AUTO",
      },
      mega2: {
        gl: 150,
        us1_level_cm: 150,
        us2_level_cm: 150,
        ground_level: 165,
        pump_tr_lab_a: 0,
        pump_tr_lab_b: 0,
        low_level: 70,
        high_level: 175,
        safe_level: 50,
        fan_threshold: 35,
        mode: "AUTO",
      },
    },
    appendSerialLog: (tag, text) => logs.push(`${tag}: ${text}`),
    syncFaultCheckboxes: () => {},
  };
  // FND-A2: appendSerialLog is replaced via window by src/04b, so callers reach it as window.appendSerialLog
  sb.window = Object.assign(sb.window || sb, { appendSerialLog: sb.appendSerialLog });
  vm.createContext(sb);
  vm.runInContext(require("fs").readFileSync(require("path").join(__dirname, "..", "src/00b_esm_modules.gen.js"), "utf8"), sb, {
    filename: "src00b_esm_modules.gen.js",
  }); // CLEAN-4b: ES modules (published by the slices below)
  vm.runInContext(CMD_SRC, sb);
  return sb;
}

test("serial HELP lists exactly the table commands; unknown command is not forwarded", () => {
  const sb = makeConsole();
  vm.runInContext("executeSerialCommand('HELP'); executeSerialCommand('FOO BAR');", sb);
  const help = sb.logs.find((l) => l.startsWith("HELP:"));
  [
    "SHOW",
    "SET LOW <cm>",
    "SET HIGH <cm>",
    "SET SAFE <cm>",
    "SET FAN <C>",
    "SET TORENLOW <cm>",
    "SET TORENHIGH <cm>",
    "TOREN_LT5:<cm>",
    "RESET_FAILOVER",
    "MODE_AUTO",
    "MODE_MAN",
  ].forEach((c) => assert.ok(help.includes(c), `HELP lists ${c}`));
  assert.ok(sb.logs.includes("UART: Command not supported by the simulator: FOO BAR"));
  assert.ok(!sb.logs.some((l) => /forwarded/i.test(l)));
});

test("serial SET FAN implemented, numeric arguments range-checked", () => {
  const sb = makeConsole();
  vm.runInContext(
    "executeSerialCommand('SET FAN 40'); executeSerialCommand('SET FAN 150'); executeSerialCommand('SET LOW abc'); executeSerialCommand('SET LOW 250'); executeSerialCommand('SET HIGH 300'); executeSerialCommand('TOREN_LT5:-5'); executeSerialCommand('SET LOW 60');",
    sb,
  );
  assert.strictEqual(sb.simState.mega1.fan_threshold, 40);
  assert.strictEqual(sb.simState.mega1.low_level, 60);
  assert.strictEqual(sb.simState.mega1.high_level, 200, "SET HIGH 300 rejected (tank height 260)");
  assert.strictEqual(sb.simState.mega1.toren_lt5_level, 150, "TOREN_LT5:-5 rejected");
  assert.ok(sb.logs.some((l) => /SET FAN 150 rejected/.test(l)));
  assert.ok(sb.logs.some((l) => /SET LOW expects a number/.test(l)));
  assert.ok(sb.logs.some((l) => /SET LOW 250 rejected/.test(l)));
});

test("performance: v23 extraction (uncached) and cached Check run", () => {
  const sb = makeSandbox();
  const t0 = process.hrtime.bigint();
  sb.simideExtractFirmwarePinUsage(MEGA_V23 + "\n", "simide-arduino-mega");
  const t1 = process.hrtime.bigint();
  for (let i = 0; i < 50; i++) {
    W.simideBuildFirmwarePinErcMessages(DIAGRAM, {
      resolveFirmware: (p) => W.simideResolvePartFirmware(p, NODE, DIAGRAM.parts),
      designator: (p) => p.id,
    });
  }
  const t2 = process.hrtime.bigint();
  const parseMs = Number(t1 - t0) / 1e6,
    ercMs = Number(t2 - t1) / 1e6 / 50;
  console.log(`      parse ${parseMs.toFixed(1)} ms, cached Check run ${ercMs.toFixed(2)} ms/run`);
  assert.ok(ercMs < 20, "cached Check run must be fast");
});

// ================================================================ Task B: struct-based pin tables
const PROJ2 = path.join(ROOT, "projects/mega2_toren_lantai5_v26");
const MEGA2 = fs.readFileSync(path.join(PROJ2, "Mega_2_Toren_Lantai5_v26.ino"), "utf8");
const DK_V1 = fs.readFileSync(path.join(PROJ2, "Esp32_Devkit_V1_Toren_Lantai_5_V_5.ino"), "utf8");
const DIAGRAM2 = JSON.parse(fs.readFileSync(path.join(PROJ2, "diagram.json"), "utf8"));

test("struct table: Mega 2 ch[i] members resolved (pumpPin/flowPin/ledPin/solPin/btnPin)", () => {
  const u = extract(MEGA2, "simide-arduino-mega");
  const expect = {
    26: "ch[0].pumpPin",
    27: "ch[1].pumpPin",
    2: "ch[0].flowPin",
    3: "ch[1].flowPin",
    28: "ch[0].solPin",
    29: "ch[1].solPin",
    57: "ch[0].btnPin",
    56: "ch[1].btnPin",
    63: "ch[0].ledPin",
    61: "ch[1].ledPin",
  };
  Object.keys(expect).forEach((p) => {
    assert.ok(u.pins[p], `pin ${p} used`);
    assert.strictEqual(u.pins[p].symbols[0], expect[p], `pin ${p} symbol`);
  });
  assert.ok(u.pins["26"].symbols.includes("PUMP_TR_LAB_A"), "underlying #define kept as alias");
  assert.ok(u.pins["26"].modes.includes("OUTPUT") && u.pins["26"].writes, "setPumpCh(PumpChannel &c) -> c.pumpPin propagated");
  assert.ok(u.pins["2"].modes.includes("INPUT_PULLUP") && u.pins["2"].reads);
  assert.strictEqual(u.pins["57"].label, "A3");
  same(u.structs.ch, { type: "PumpChannel", count: 2 });
  assert.ok(!codes(u).includes("FW_PIN_UNRESOLVED"), JSON.stringify(u.warnings));
});

test("struct table: designated / positional / default members, loop range, reference parameter", () => {
  const code = `
struct Out { const char* name; uint8_t pin; uint8_t level = 1; };
struct In { uint8_t pin; bool inv; };
Out outs[3] = { {"A", 5}, {.name = "B", .pin = 6}, {"C", 7} };
In btn = { .pin = 8, .inv = true };
In spare[2] = { {10, false}, {11, true} };
void drive(Out &o, bool on) { digitalWrite(o.pin, on); }
void setup() {
  for (int i = 0; i < 2; i++) pinMode(outs[i].pin, OUTPUT);
  pinMode(btn.pin, INPUT_PULLUP);
  drive(outs[2], true);
}
void loop() { Out &cur = (millis() & 1) ? outs[0] : outs[1]; digitalWrite(cur.pin, HIGH); }`;
  const u = extract(code, "simide-arduino-uno");
  assert.deepStrictEqual(
    pinKeys(u).sort((a, b) => a - b),
    ["5", "6", "7", "8"],
  );
  assert.strictEqual(u.pins["5"].symbols[0], "outs[0].pin");
  assert.strictEqual(u.pins["6"].symbols[0], "outs[1].pin", "designated initialiser");
  assert.ok(u.pins["6"].modes.includes("OUTPUT") && u.pins["6"].writes, "loop pinMode + local reference write");
  assert.ok(!u.pins["7"].modes.includes("OUTPUT"), "for-loop range 0..1 excludes outs[2]");
  assert.ok(u.pins["7"].writes && u.pins["7"].symbols[0] === "outs[2].pin", "reference parameter o.pin");
  assert.strictEqual(u.pins["8"].symbols[0], "btn.pin");
  assert.ok(!u.pins["10"] && !u.pins["11"], "unused struct table is not a pin use");
});

const NODE2 = {
  id: "node_mega2",
  target_key: "mega2",
  board_id: "simide-arduino-mega",
  ino_file: "Mega_2_Toren_Lantai5_v26.ino",
  ino_content: MEGA2,
  companion_ino_file: "Esp32_Devkit_V1_Toren_Lantai_5_V_5.ino",
  companion_ino_content: DK_V1,
};

test("struct pins feed the Check run (Mega 2 diagram) and model bindings", () => {
  const msgs = W.simideBuildFirmwarePinErcMessages(DIAGRAM2, {
    resolveFirmware: (p) => W.simideResolvePartFirmware(p, NODE2, DIAGRAM2.parts),
    designator: (p) => (p.id === "mcu1" ? "-U1" : "-U2"),
  });
  same(
    msgs.filter((m) => m.code === "ERC-FW-001").map((m) => `${m.deviceTag}:${m.pin}`),
    [],
    "pump/flow/button pins of ch[] are declared",
  );
  const infos = msgs.filter((m) => m.code === "ERC-FW-002").map((m) => `${m.deviceTag}:${m.pin}`);
  ["-U1:26", "-U1:27", "-U1:2", "-U1:3", "-U1:A2", "-U1:A3", "-U2:4", "-U2:16", "-U2:17"].forEach((cp) =>
    assert.ok(!infos.includes(cp), `${cp} is wired`),
  );
  assert.ok(infos.includes("-U1:28") && infos.includes("-U1:A9"), "unwired struct pins reported as info");
  const sb = makeSandbox({ simState: { activePreset: "mega2", projectTree: { active_node_id: "node_mega2", nodes: [NODE2] } } });
  vm.runInContext(GLUE_SRC, sb);
  assert.strictEqual(sb.simideModelSignalPin("mega2", "mcu", "PUMP_A", "26"), "26");
  assert.strictEqual(sb.simideModelSignalPin("mega2", "mcu", "FLOW_B", "3"), "3");
  assert.strictEqual(sb.simideModelSignalPin("mega2", "mcu", "SOL_A", null), "28");
});

test("connection points named after the GPIO (RX16 / TX17 / DE4) map on ESP32 only", () => {
  assert.strictEqual(W.simideMapBoardPinNameToGpio("RX16", "simide-esp32-devkit-v1"), "16");
  assert.strictEqual(W.simideMapBoardPinNameToGpio("DE4", "simide-esp32-devkit-v1"), "4");
  assert.strictEqual(W.simideMapBoardPinNameToGpio("TX2", "simide-esp32-devkit-v1"), "17", "named UART2 pin keeps priority");
  assert.strictEqual(W.simideMapBoardPinNameToGpio("RX16", "simide-arduino-mega"), null);
});

// ================================================================ Task A: firmware-driven OLED / status panel
const OLED_SRC = sliceBetween(
  SRC04,
  "// OLED pages are firmware-driven",
  "    // ========================================================================\n    // 12. SINKRONISASI",
);
const PANEL_SRC = sliceBetween(
  SRC04,
  "// Status panel rows follow the loaded firmware",
  "    // ========================================================================\n    // 13. RENDER CLUSTER",
);
const LEGACY_V22 = MEGA_V23.replace(
  "#define RELAY_SERI_TR   31",
  "#define RELAY_SERI_TR   31\n#define RELAY_PARALEL_A 41\n#define RELAY_PARALEL_B 42\n#define TOREN 5",
).replace(
  "pinMode(RELAY_SERI_TR, OUTPUT);",
  "pinMode(RELAY_SERI_TR, OUTPUT); pinMode(RELAY_PARALEL_A, OUTPUT); pinMode(RELAY_PARALEL_B, OUTPUT); pinMode(TOREN, INPUT_PULLUP);",
);
const GENERIC_SKETCH =
  "#define LED 13\nconst int BTN = 7;\nvoid setup(){ pinMode(LED, OUTPUT); pinMode(BTN, INPUT_PULLUP); }\nvoid loop(){ digitalWrite(LED, digitalRead(BTN)); }";

function makeUiSandbox(inoContent, m1Overrides) {
  const texts = [];
  const els = new Map();
  const mkStub = (id) => {
    const o = { id, textContent: "", className: "", style: { display: "" } };
    o.previousElementSibling = { textContent: "", className: "", style: { display: "" } };
    o.parentElement = { style: { display: "" }, parentElement: { style: { display: "" } } };
    const label = { style: { display: "" }, span: { textContent: "", className: "" } };
    label.querySelector = () => label.span;
    o.closest = () => label;
    o.label = label;
    return o;
  };
  const ctx2d = new Proxy(
    {},
    {
      get: (t, k) => (k === "fillText" ? (s) => texts.push(String(s)) : k in t ? t[k] : () => {}),
      set: (t, k, v) => {
        t[k] = v;
        return true;
      },
    },
  );
  const document = {
    getElementById: (id) => {
      if (id === "oledCanvas") return { getContext: () => ctx2d };
      if (!els.has(id)) els.set(id, mkStub(id));
      return els.get(id);
    },
  };
  const m1 = Object.assign(
    {
      location: "GROUND_TANK",
      gl: 165,
      mode: "AUTO",
      pump_tr_a: 1,
      pump_tr_b: 0,
      pump_sub: 0,
      perm_a: 0,
      perm_b: 0,
      relay_paralel_a_closed: 0,
      relay_paralel_b_closed: 0,
      flow_a: 1,
      flow_b: 0,
      flow_c: 0,
      toren_kosong: 0,
      toren_lt5_valid: 1,
      toren_lt5_level: 140,
      override_state: "NORMAL",
      state_a: "NORM",
      state_b: "NORM",
      sol_a: 0,
      sol_b: 0,
      error_sensor1: 0,
      error_sensor2: 0,
      relay_seri_open: 0,
      oled_page: 0,
      oled_connected: true,
      error_active: 0,
      error_list: [],
      alarm_ack: false,
    },
    m1Overrides || {},
  );
  const node = Object.assign({}, NODE, { ino_content: inoContent });
  const sb = makeSandbox({
    document,
    OLED_ERROR_REF: {},
    pinManager: undefined, // FND-A2 M2: read bare now (was window.pinManager, unset in this sandbox)
    currentSchematic: DIAGRAM,
    getRootMainSchematic: () => DIAGRAM,
    simState: {
      activePreset: "mega1",
      heartbeatIdx: 0,
      uptimeSec: 0,
      projectTree: { active_node_id: "node_mega1", nodes: inoContent === null ? [] : [node] },
      mega1: m1,
      mega2: { location: "TOREN_LANTAI_5", oled_page: 0 },
    },
  });
  vm.runInContext(loadDesignatorSource(), sb);
  vm.runInContext(GLUE_SRC, sb);
  vm.runInContext(OLED_SRC + "\n" + PANEL_SRC, sb);
  const oled = (page) => {
    texts.length = 0;
    m1.oled_page = page;
    vm.runInContext("drawOledScreen()", sb);
    return texts.filter((s) => !/^[|\/\\-]$/.test(s)).join(" | ");
  };
  const panel = () => {
    vm.runInContext("syncFirmwareDrivenStatusPanel(simState.mega1, false)", sb);
    return els;
  };
  return { sb, oled, panel, m1 };
}

test("display profile: v23 -> lt5, v22.x -> float, other sketch -> generic, none", () => {
  const prof = (ino) => makeUiSandbox(ino).sb.simideFirmwareDisplayProfile("mega1").profile;
  assert.strictEqual(prof(MEGA_V23), "lt5");
  assert.strictEqual(prof(LEGACY_V22), "float");
  assert.strictEqual(prof(GENERIC_SKETCH), "generic");
  assert.strictEqual(prof(null), "none");
});

test("OLED v23.0: Roof Tank L5 level / timeout-hold, no float or parallel-relay rows", () => {
  const ui = makeUiSandbox(MEGA_V23);
  const p1 = ui.oled(0),
    p3 = ui.oled(2);
  assert.ok(/TOREN LT5: \| 140\.0cm/.test(p1), p1);
  assert.ok(!/KOSONG|PENUH/.test(p1), "no float-switch text");
  assert.ok(/A:ON \| B:OFF/.test(p3), "page 3 shows transfer pump outputs: " + p3);
  ui.m1.toren_lt5_valid = 0;
  ui.m1.override_state = "FAIL_PASS";
  assert.ok(/TorenLt5: TIMEOUT\/HOLD/.test(ui.oled(2)));
  assert.strictEqual(ui.sb.document.getElementById("oledPageBadge").textContent, "Page 3/3");
});

test("OLED v22.x keeps float + parallel-relay rows; generic firmware shows declared I/O only", () => {
  const legacy = makeUiSandbox(LEGACY_V22, { toren_kosong: 1, relay_paralel_a_closed: 1, pump_tr_a: 0 });
  assert.ok(/TOREN LT5: \| KOSONG/.test(legacy.oled(0)));
  assert.ok(/A:ON/.test(legacy.oled(2)), "parallel relay A state");
  const gen = makeUiSandbox(GENERIC_SKETCH);
  const g1 = gen.oled(0),
    g2 = gen.oled(1);
  assert.ok(/^OUTPUTS \(page-1\)/.test(g1) && /LED/.test(g1), g1);
  assert.ok(/^INPUTS \(page-2\)/.test(g2) && /BTN/.test(g2), g2);
  assert.ok(!/GROUNDTANK|POMPA|TOREN|FLOW/.test(g1 + g2), "no sample-project text");
  assert.ok(/NO FIRMWARE LOADED/.test(makeUiSandbox(null).oled(0)));
});

test("status panel follows the firmware (v23 L5 row, v22 contactors, generic hidden)", () => {
  let els = makeUiSandbox(MEGA_V23).panel();
  assert.strictEqual(els.get("lblRelayParA").previousElementSibling.textContent, "Roof Tank L5 level (toren_lt5_level):");
  assert.strictEqual(els.get("lblRelayParA").textContent, "140.0 cm");
  assert.ok(/^Transfer pump outputs \(-U1:26 \/ -U1:27\):$/.test(els.get("lblRelayParB").previousElementSibling.textContent));
  assert.strictEqual(els.get("chkTorenKosong").label.style.display, "none", "float switch input hidden");
  assert.strictEqual(els.get("chkFlowA").label.span.textContent, "Flow A (P2)");
  els = makeUiSandbox(LEGACY_V22).panel();
  assert.strictEqual(els.get("lblRelayParA").previousElementSibling.textContent, "Parallel backup contactor A (-U1:41):");
  assert.strictEqual(els.get("chkTorenKosong").label.span.textContent, "Float (P5)");
  els = makeUiSandbox(GENERIC_SKETCH).panel();
  assert.strictEqual(els.get("lblOverrideState").parentElement.parentElement.style.display, "none", "sample failover card hidden");
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exitCode = failed ? 1 : 0;
