#!/usr/bin/env node
// SimIDE — Node tests for src/04b (trace, plot parser, CSV/VCD, UART / RS485 timing, ERC-BUS) and
// src/04c (firmware state machines, transition comparison, scenario validation / evaluation, golden trace,
// generic scenarios, drafts). No npm packages: run with `node tests_js/test_trace_scenarios.js`.
"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");
const assert = require("assert");

const ROOT = path.resolve(__dirname, "..");
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");
function sliceBetween(text, a, b) {
  const i = text.indexOf(a),
    j = text.indexOf(b, i + a.length);
  if (i < 0 || j < 0) throw new Error(`markers not found: ${a} / ${b}`);
  return text.slice(i, j);
}
const W = { console };
W.window = W;
W.globalThis = W;
vm.createContext(W);
vm.runInContext(require("fs").readFileSync(require("path").join(__dirname, "..", "src/00b_esm_modules.gen.js"), "utf8"), W, {
  filename: "src00b_esm_modules.gen.js",
}); // CLEAN-4b: ES modules (published by the slices below)
vm.runInContext('simideEsmPublish("trace_bus");', W); // src/04b publishes the trace core in the browser

vm.runInContext(sliceBetween(read("src/04c_scenario_runner.js"), "// @@SIMIDE_SCENARIO_BEGIN", "// @@SIMIDE_SCENARIO_END"), W, {
  filename: "src04c_pure.js",
});

const MEGA1 = read("projects/mega1_groundtank_v22_8/mega_1_Groundtank_v22_12.ino");
const C3 = read("projects/mega1_groundtank_v22_8/Esp32_C3_Groundtank_V13.ino");
const MEGA2 = read("projects/mega2_toren_lantai5_v26/Mega_2_Toren_Lantai5_v26.ino");
const ESP2 = read("projects/mega2_toren_lantai5_v26/Esp32_Devkit_V1_Toren_Lantai_5_V_5.ino");
const plain = (x) => JSON.parse(JSON.stringify(x));

let passed = 0,
  failed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  ok   ${name}`);
  } catch (e) {
    failed++;
    console.log(`  FAIL ${name}\n       ${(e && e.message) || e}`);
  }
}
console.log("SimIDE trace / bus timing / scenario runner tests");

// ---------------------------------------------------------------- 04b
test("trace: change-only lanes, value lookup, transitions, digital lane becomes analog", () => {
  const tr = W.simideCreateTrace();
  [
    [0, 1],
    [1, 1],
    [2, 0],
    [3, 0],
    [4, 1],
  ].forEach(([t, v]) => tr.record(t, "pin:mcu1:26", v));
  assert.deepStrictEqual(plain(tr.lane("pin:mcu1:26").points), [
    [0, 1],
    [2, 0],
    [4, 1],
  ]);
  assert.strictEqual(W.simideTraceValueAt(tr, "pin:mcu1:26", 3), 0);
  assert.strictEqual(W.simideTraceValueAt(tr, "pin:mcu1:26", -1), undefined);
  assert.strictEqual(
    W.simideTraceTransitions(tr, "pin:mcu1:26")
      .map((x) => `${x.t}:${x.from}>${x.to}`)
      .join(" "),
    "2:1>0 4:0>1",
  );
  tr.record(0, "mega1.age", 1);
  tr.record(1, "mega1.age", 2);
  assert.strictEqual(tr.lane("mega1.age").kind, "analog");
  tr.record(0, "mega1.state_a", "NORM");
  assert.strictEqual(tr.lane("mega1.state_a").kind, "text");
});

test("serial plotter line formats", () => {
  assert.deepStrictEqual(plain(W.simideParsePlotLine("temp:31.5,level:120")), { temp: 31.5, level: 120 });
  assert.deepStrictEqual(plain(W.simideParsePlotLine("a=1 b=-2.5")), { a: 1, b: -2.5 });
  assert.deepStrictEqual(plain(W.simideParsePlotLine("1 2 3")), { v1: 1, v2: 2, v3: 3 });
  assert.strictEqual(W.simideParsePlotLine("[SENSOR] US1 failed 3 reads"), null);
  assert.strictEqual(W.simideParsePlotLine("Retry 1/3"), null);
});

test("CSV and VCD export", () => {
  const tr = W.simideCreateTrace();
  tr.record(0, "pin:mcu1:26", 0);
  tr.record(5, "pin:mcu1:26", 1);
  tr.record(0, "plot:temp", 30.5);
  tr.record(3, "plot:temp", 31);
  const csv = W.simideTraceToCsv(tr, ["pin:mcu1:26", "plot:temp"]);
  assert.ok(csv.startsWith("t_s,pin:mcu1:26,plot:temp\r\n0,0,30.5\r\n3,0,31\r\n5,1,31\r\n"), csv);
  const vcd = W.simideTraceToVcd(tr, ["pin:mcu1:26", "plot:temp"], { date: "x" });
  assert.ok(/\$var wire 1 ! pin_mcu1_26 \$end/.test(vcd) && /\$var real 64 " plot_temp \$end/.test(vcd), vcd);
  assert.ok(/#5000\n1!/.test(vcd) && /#3000\nr31 "/.test(vcd), vcd);
});

test("UART timing: bit / byte time, Modbus t3.5 (fixed above 19200 baud), frame formats", () => {
  const t = W.simideUartTiming(19200);
  assert.strictEqual(+t.charUs.toFixed(2), 520.83);
  assert.strictEqual(+t.t35Us.toFixed(1), 1822.9);
  assert.strictEqual(W.simideUartTiming(115200).t35Us, 1750);
  assert.strictEqual(W.simideUartFrameBits("SERIAL_8E2").bits, 12);
  assert.strictEqual(W.simideUartTiming(0), null);
});

test("serial configs from the real sample firmwares", () => {
  const m1 = plain(W.simideExtractSerialConfigs(MEGA1)).map((c) => `${c.port}@${c.baud}${c.usb ? "(usb)" : ""}`);
  assert.deepStrictEqual(m1, ["Serial@115200(usb)", "Serial2@19200"]);
  const c3 = W.simideExtractSerialConfigs(C3).find((c) => c.port === "Serial1");
  assert.strictEqual(`${c3.baud} ${c3.config} ${c3.rxPin} ${c3.txPin}`, "19200 8N1 RX_PIN TX_PIN");
  assert.strictEqual(W.simideExtractSerialConfigs("#define BAUD 9600\nvoid setup(){ Serial1.begin(BAUD); }")[0].baud, 9600);
});

test("RS485 DE/RE handling of the real Mega 2 / ESP32 firmwares (flush before DE LOW)", () => {
  [MEGA2, ESP2].forEach((code) => {
    const r = W.simideExtractRs485Control(code);
    assert.strictEqual(r.dePins[0].symbol, "RS485_DE_RE");
    assert.strictEqual(r.dePins[0].pin, 4);
    assert.ok(r.helpers.length >= 1 && r.helpers.every((h) => h.port === "Serial2" && h.flushAfterLastWrite), JSON.stringify(r.helpers));
    assert.strictEqual(r.bypass.length, 0);
  });
  assert.ok(W.simideExtractRs485Control(MEGA1).autoDirection, "Mega 1 uses an auto-direction module");
});

test("ERC-BUS: sample pairs are clean; missing flush, bypass write and baud mismatch are reported", () => {
  assert.strictEqual(
    W.simideBusTimingMessages([
      { label: "-U1", code: MEGA1 },
      { label: "-U2", code: C3 },
    ]).length,
    0,
  );
  assert.strictEqual(
    W.simideBusTimingMessages([
      { label: "-U1", code: MEGA2 },
      { label: "-U2", code: ESP2 },
    ]).length,
    0,
  );
  const noFlush = `#define RS485_DE 4
void setup(){ Serial1.begin(9600); pinMode(RS485_DE, OUTPUT); }
void send(const char* s){ digitalWrite(RS485_DE, HIGH); Serial1.print("TEMPERATURE=23.5;LEVEL=120;PUMP=1"); digitalWrite(RS485_DE, LOW); }
void loop(){ send("x"); Serial1.println("bypass"); }`;
  const msgs = W.simideBusTimingMessages([{ label: "-U1", code: noFlush }]);
  const m1 = msgs.find((m) => m.code === "ERC-BUS-001");
  assert.ok(
    m1 && m1.severity === "error" && /without Serial1\.flush\(\)/.test(m1.text) && /bytes lost at 9600 baud/.test(m1.text),
    JSON.stringify(msgs),
  );
  assert.ok(
    msgs.some((m) => m.code === "ERC-BUS-003" && /line 4/.test(m.text)),
    "bypass write outside the DE window",
  );
  const mism = W.simideBusTimingMessages([
    { label: "-U1", code: "void setup(){Serial.begin(115200);Serial2.begin(19200);}" },
    { label: "-U2", code: "void setup(){Serial.begin(115200);Serial1.begin(9600);}" },
  ]);
  assert.ok(mism.some((m) => m.code === "ERC-BUS-002" && /19200/.test(m.text) && /9600/.test(m.text)));
});

test("RS485 frame timeline: flush keeps DE high until the last stop bit, without flush bytes are cut", () => {
  const ok = W.simideRs485FrameTimeline({ baud: 19200, bytes: 10, deLeadUs: 80, deTailUs: 80, flush: true });
  assert.strictEqual(ok.truncatedBytes, 0);
  assert.strictEqual(Math.round(ok.deLowUs), Math.round(80 + 10 * 520.833 + 80));
  const bad = W.simideRs485FrameTimeline({ baud: 19200, bytes: 10, deLeadUs: 0, deTailUs: 0, flush: false });
  assert.strictEqual(bad.truncatedBytes, 10);
});

// ---------------------------------------------------------------- 04c
const machines = W.simideExtractStateMachines(MEGA1);
test("firmware state machines: enum + switch/case + setter function (real Mega 1 firmware)", () => {
  const byVar = Object.fromEntries(machines.map((m) => [m.variable, m]));
  assert.deepStrictEqual(plain(byVar.state_a.states), ["NORM", "COOL", "TEST"]);
  assert.strictEqual(
    byVar.state_a.edges
      .map((e) => `${e.from}>${e.to}`)
      .sort()
      .join(" "),
    "*>COOL *>NORM COOL>TEST TEST>COOL TEST>NORM",
  );
  assert.deepStrictEqual(plain(byVar.override_state.setters), ["enterState"]);
  const ov = byVar.override_state.edges.map((e) => `${e.from}>${e.to}`);
  ["OS_TRY_A>OS_A_RUNNING", "OS_TRY_B>OS_FAIL_ALARM", "*>OS_EMERGENCY", "*>OS_FAIL_PASSIVE"].forEach((e) => assert.ok(ov.includes(e), e));
});

test("switch fall-through labels share their transitions", () => {
  const code = `enum S { IDLE, RUN, STOP };\nS st = IDLE;\nvoid loop(){ switch (st) { case IDLE: case STOP: st = RUN; break; case RUN: if (x) st = STOP; break; } }`;
  const m = W.simideExtractStateMachines(code)[0];
  assert.strictEqual(
    m.edges
      .map((e) => `${e.from}>${e.to}`)
      .sort()
      .join(" "),
    "IDLE>RUN RUN>STOP STOP>RUN",
  );
});

test("transition comparison: allowed edges, shared enum prefix, unknown model values", () => {
  const tr = W.simideCreateTrace();
  [
    [0, "NORMAL"],
    [3, "FAIL_PASS"],
    [9, "NORMAL"],
    [12, "EMERGENCY"],
  ].forEach(([t, v]) => tr.record(t, "mega1.override_state", v));
  [
    [0, "NORM"],
    [2, "COOL"],
    [4, "TEST"],
    [6, "NORM"],
  ].forEach(([t, v]) => tr.record(t, "mega1.state_a", v));
  const res = W.simideCompareTransitions(machines, tr, (v) => (tr.lane(`mega1.${v}`) ? `mega1.${v}` : null));
  const ov = res.find((r) => r.variable === "override_state");
  assert.strictEqual(ov.aliases.FAIL_PASS, "OS_FAIL_PASSIVE", "overrideStateName() aliases");
  assert.strictEqual(ov.aliases.A_RUN, "OS_A_RUNNING");
  assert.deepStrictEqual(plain(ov.unknownValues), []);
  assert.strictEqual(ov.ok, true, JSON.stringify(ov.observed));
  assert.strictEqual(res.find((r) => r.variable === "state_a").ok, true);
  // a transition the firmware never makes is still reported
  const tr2 = W.simideCreateTrace();
  [
    [0, "NORMAL"],
    [5, "A_RUN"],
  ].forEach(([t, v]) => tr2.record(t, "mega1.override_state", v));
  [
    [0, "NORM"],
    [3, "TEST"],
    [9, "FAIL"],
  ].forEach(([t, v]) => tr2.record(t, "mega1.state_a", v));
  const res2 = W.simideCompareTransitions(machines, tr2, (v) => (tr2.lane(`mega1.${v}`) ? `mega1.${v}` : null));
  const ov2 = res2.find((r) => r.variable === "override_state");
  assert.strictEqual(ov2.ok, false);
  assert.ok(/no OS_NORMAL → OS_A_RUNNING/.test(ov2.observed[0].reason), ov2.observed[0].reason);
  const fa = res2.find((r) => r.variable === "state_a");
  assert.deepStrictEqual(plain(fa.unknownValues), ["FAIL"]);
  assert.strictEqual(fa.observed.filter((o) => !o.allowed).length, 2, "NORM->TEST and TEST->FAIL are not firmware transitions");
});

const EXAMPLES = fs
  .readdirSync(path.join(ROOT, "assets/examples/groundtank/scenarios"))
  .map((f) => JSON.parse(read(`assets/examples/groundtank/scenarios/${f}`)));
test("example scenarios are valid and listed in the index", () => {
  const idx = JSON.parse(read("assets/examples/index_scenarios.json"));
  assert.strictEqual(idx.examples[0].files.length, EXAMPLES.length);
  assert.strictEqual(EXAMPLES.length, 6);
  EXAMPLES.forEach((s) => assert.deepStrictEqual(plain(W.simideValidateScenario(s)), [], s.id));
  const bad = W.simideValidateScenario({ id: "x y", name: "", duration: 0, steps: [{ at: 1, action: "boom" }], expect: [{ within: [0] }] });
  assert.ok(bad.length >= 4, JSON.stringify(bad));
});

test("scenario evaluation: eventually / always / never / end / serial / transition", () => {
  const tr = W.simideCreateTrace();
  for (let t = 0; t <= 10; t++) {
    tr.record(t, "mega1.err", t >= 4 ? 1 : 0);
    tr.record(t, "mega1.mode", t >= 6 ? "B" : "A");
    tr.record(t, "mega1.p1", 0);
    tr.record(t, "mega1.p2", t === 8 ? 1 : 0);
  }
  tr.recordSerial(5, "MEGA_1", "[SENSOR] US1 failed 3 reads");
  const sc = {
    id: "t",
    name: "t",
    duration: 10,
    steps: [{ at: 3, action: "cut", conductor: { role: "x" } }],
    expect: [
      { id: "a", within: [3, 6], lane: "mega1.err", op: "eq", value: 1 },
      { id: "b", within: [0, 3], when: "always", lane: "mega1.err", value: 0 },
      {
        id: "c",
        within: [0, 10],
        when: "never",
        all: [
          { lane: "mega1.p1", value: 1 },
          { lane: "mega1.p2", value: 1 },
        ],
      },
      { id: "d", within: [0, 10], when: "end", lane: "mega1.mode", value: "B" },
      { id: "e", within: [4, 6], serial: "us1 failed" },
      { id: "f", within: [5, 7], transition: { lane: "mega1.mode", from: "A", to: "B" } },
      { id: "g", within: [0, 10], when: "never", lane: "mega1.p2", value: 1 },
      { id: "h", within: [0, 2], lane: "mega1.err", value: 1, severity: "warning" },
    ],
  };
  const ev = W.simideEvaluateScenario(sc, tr, { step: 1 });
  const map = Object.fromEntries(ev.results.map((r) => [r.id, r.pass]));
  assert.deepStrictEqual(map, { a: true, b: true, c: true, d: true, e: true, f: true, g: false, h: false });
  assert.strictEqual(ev.results.find((r) => r.id === "a").at, 4);
  assert.strictEqual(ev.pass, false);
  assert.strictEqual(ev.failed, 1);
  assert.strictEqual(ev.warnings, 1);
});

test("generic checks: noErrors, noChatter ignores periodic outputs, recovers", () => {
  const tr = W.simideCreateTrace();
  for (let t = 0; t <= 30; t++) {
    tr.record(t, "pin:mcu1:13", t % 2, { kind: "digital" }); // heartbeat (periodic)
    tr.record(t, "pin:mcu1:26", t >= 6 && t <= 14 ? t % 2 : 0, { kind: "digital" }); // chatters during the fault
    tr.record(t, "pin:mcu1:27", t >= 6 && t < 21 ? 1 : 0, { kind: "digital" }); // fault reaction (action at 5 acts from step 6), recovers
  }
  const sc = {
    id: "g",
    name: "g",
    duration: 30,
    steps: [
      { at: 5, action: "cut", conductor: { role: "x" } },
      { at: 20, action: "restore", conductor: { role: "x" } },
    ],
    expect: [
      { generic: "noErrors" },
      { generic: "noChatter", window: 10, maxToggles: 6 },
      { generic: "recovers", after: 20, within: 5, severity: "warning" },
    ],
  };
  const ev = W.simideEvaluateScenario(sc, tr, { errors: [], step: 1 });
  assert.deepStrictEqual(plain(ev.results.map((r) => r.pass)), [true, false, true]);
  assert.ok(/26/.test(ev.results[1].detail) && !/:13/.test(ev.results[1].detail), ev.results[1].detail);
  const ev2 = W.simideEvaluateScenario(sc, tr, { errors: [{ message: "boom" }], step: 1 });
  assert.strictEqual(ev2.results[0].pass, false);
});

test("golden trace: identical and ±1 s shifts match, larger shifts are reported", () => {
  const mk = (shift) => {
    const tr = W.simideCreateTrace();
    tr.record(0, "pin:mcu1:26", 0);
    tr.record(10 + shift, "pin:mcu1:26", 1);
    return tr;
  };
  const golden = W.simideGoldenFromTrace(mk(0), ["pin:mcu1:26"]);
  assert.strictEqual(W.simideCompareGolden(golden, mk(0), { duration: 20 }).match, true);
  assert.strictEqual(W.simideCompareGolden(golden, mk(1), { duration: 20 }).match, true);
  const r = W.simideCompareGolden(golden, mk(3), { duration: 20 });
  assert.strictEqual(r.match, false);
  assert.strictEqual(r.diffs[0].lane, "pin:mcu1:26");
});

test("generic scenarios and firmware drafts are universal and valid", () => {
  const gen = W.simideGenerateGenericScenarios({
    target: "mega1",
    inputs: [{ symbol: "BTN", pin: "7", conductors: [{ id: "w1" }] }],
    sensors: [{ tag: "-B1", title: "DHT22", conductors: [{ from: "dht:SDA", to: "uno:4" }] }],
    links: [{ name: "Serial1", conductors: [{ id: "w9" }] }],
    supplies: [],
  });
  assert.strictEqual(gen.length, 3);
  gen.forEach((s) => assert.deepStrictEqual(plain(W.simideValidateScenario(s)), [], s.id));
  assert.ok(
    gen.every((s) => s.tier === "generic" && s.steps.some((x) => x.action === "cut") && s.expect.some((e) => e.generic === "noErrors")),
  );
  const drafts = W.simideDraftScenarios(MEGA1, "mega1", new Set(["mega1.state_a", "mega1.state_b", "mega1.override_state"]));
  assert.deepStrictEqual(plain(drafts.map((d) => d.id)), [
    "draft_mega1_state_a",
    "draft_mega1_state_b",
    "draft_mega1_override_state",
    "draft_mega1_current_mode",
  ]);
  assert.strictEqual(drafts[3].draft.lane, null, "current_mode is not exposed by the model");
  assert.ok(
    drafts[0].draft.notes.some((n) => /TIMEOUT|_MS/.test(n)),
    "firmware constants listed",
  );
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exitCode = failed ? 1 : 0;
