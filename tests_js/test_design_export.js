#!/usr/bin/env node
// SimIDE — Node tests for src/03f: design netlist, BOM (CSV), KiCad / SPICE writers, design Check run
// rules (ERC-CON / ERC-PWR / ERC-DRC / ERC-TAG) and the device tag renumber plan.
// No npm packages: run with `node tests_js/test_design_export.js`.
"use strict";
const { esmScript } = require("./esm_source.js");

const fs = require("fs");
const path = require("path");
const vm = require("vm");
const assert = require("assert");

const ROOT = path.resolve(__dirname, "..");
const read = (rel) => esmScript(fs.readFileSync(path.join(ROOT, rel), "utf8"));
function sliceBetween(text, startMarker, endMarker) {
  const a = text.indexOf(startMarker);
  const b = text.indexOf(endMarker, a + startMarker.length);
  if (a < 0 || b < 0) throw new Error(`markers not found: ${startMarker} / ${endMarker}`);
  return text.slice(a, b);
}
const SRC03F = read("src/03f_design_export_and_checks.js");
const SRC04 = read("src/04_json_sync_and_firmware_sim.js");
const SRC03 = read("src/03_canvas_svg_and_wiring.js");
const PURE_03F = sliceBetween(SRC03F, "// @@SIMIDE_DESIGN_EXPORT_BEGIN", "// @@SIMIDE_DESIGN_EXPORT_END");
const PURE_04 = sliceBetween(SRC04, "// @@SIMIDE_FW_PIN_USAGE_BEGIN", "// @@SIMIDE_FW_PIN_USAGE_END");
const DESIGNATOR =
  sliceBetween(SRC03, "function getIecDesignatorForPart(", "window.getIecDesignatorForPart = getIecDesignatorForPart;") +
  "window.getIecDesignatorForPart = getIecDesignatorForPart;";
const DIAGRAM = JSON.parse(read("projects/mega1_groundtank_v22_8/diagram.json"));

const W = { console };
W.window = W;
W.globalThis = W;
vm.createContext(W);
vm.runInContext(require("fs").readFileSync(require("./esm_core_script.js").esmCoreFile(), "utf8"), W, {
  filename: "esm_core_for_tests.js",
}); // CLEAN-4b: ES modules (published by the slices below)
vm.runInContext(PURE_04, W, { filename: "src04_pure_block.js" });
vm.runInContext(PURE_03F, W, { filename: "src03f_pure_block.js" });
vm.runInContext(DESIGNATOR, W, { filename: "src03_designator.js" });

const checkOpts = (extra) =>
  Object.assign(
    {
      boardSpec: (p) => W.simideResolveBoardPinSpec(String(p.type || "")),
      mapPin: (pin, spec) => W.simideMapBoardPinNameToGpio(pin, spec),
    },
    extra || {},
  );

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
function parensBalanced(text) {
  let depth = 0,
    inStr = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inStr) {
      if (ch === "\\") i++;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') inStr = true;
    else if (ch === "(") depth++;
    else if (ch === ")") {
      depth--;
      if (depth < 0) return false;
    }
  }
  return depth === 0 && !inStr;
}
const codes = (msgs) => msgs.map((m) => m.code);

console.log("SimIDE design export / design Check run tests");

test("pin classes: ground, supply input, source output, volts from names", () => {
  const c = W.simideDesignPinClass;
  ["GND", "GND.1", "GND_BTN", "VOUT_GND", "VIN-", "V-", "GND_OUT", "0V"].forEach((n) => assert.ok(c.isGroundPin(n), n));
  ["VOUT_5V", "5V", "SDA", "GPIO6"].forEach((n) => assert.ok(!c.isGroundPin(n), n));
  ["VOUT_3V3", "VOUT_5V", "VOUT+", "OUT+"].forEach((n) => assert.ok(c.isOutputSupplyPin(n), n));
  ["VCC", "VIN", "3V3", "5V", "V+", "VIN_PLUS", "HV"].forEach((n) => assert.ok(c.isSupplyInputPin(n), n));
  assert.ok(c.isSourcePlusPin("V_PLUS"));
  assert.strictEqual(c.voltsFromPinName("VOUT_3V3"), 3.3);
  assert.strictEqual(c.voltsFromPinName("VOUT_5V"), 5);
  assert.strictEqual(c.parseVolts("12.0V"), 12);
});

const sampleNl = W.simideBuildDesignNetlist(DIAGRAM, { designator: (p) => W.getIecDesignatorForPart(p, DIAGRAM), title: "groundtank" }); // tags are numbered per page (IEC-SA5: no fixed sample-id tags)

test("sample netlist: every device and every conductor end is exported", () => {
  assert.strictEqual(sampleNl.components.length, DIAGRAM.parts.length);
  const nodeKeys = new Set();
  sampleNl.nets.forEach((n) => n.nodes.forEach((nd) => nodeKeys.add(`${nd.partId}:${nd.pin}`)));
  DIAGRAM.connections.forEach((c) => [c[0], c[1]].forEach((ep) => assert.ok(nodeKeys.has(ep), `missing node ${ep}`)));
  const names = sampleNl.nets.map((n) => n.name.toUpperCase());
  assert.strictEqual(new Set(names).size, names.length, "net names are unique");
  assert.ok(names.includes("GND"), "GND net");
  assert.ok(names.includes("+3V3"), "+3V3 rail from buck_3v3 vout");
  assert.ok(names.includes("+12V"), "+12V rail from the adapter dcOut");
});

test("sample device tags are unique (no ERC-TAG-001, no renamed refs)", () => {
  assert.strictEqual(sampleNl.warnings.length, 0, JSON.stringify(sampleNl.warnings));
  const msgs = W.simideBuildDesignCheckMessages(DIAGRAM, checkOpts({ designator: (p) => W.getIecDesignatorForPart(p, DIAGRAM) }));
  assert.ok(!codes(msgs).includes("ERC-TAG-001"), JSON.stringify(msgs.filter((m) => m.code === "ERC-TAG-001")));
  assert.ok(!codes(msgs).includes("ERC-PWR-001"), JSON.stringify(msgs.filter((m) => m.code === "ERC-PWR-001")));
  assert.ok(!codes(msgs).includes("ERC-DRC-001"));
  assert.ok(!codes(msgs).includes("ERC-CON-004"));
});

test("KiCad netlist: balanced S-expression, every component and net present", () => {
  const txt = W.simideDesignKicadNetlist(sampleNl, { date: "2026-11-20T00:00:00Z", source: "groundtank" });
  assert.ok(parensBalanced(txt), "parentheses balanced");
  assert.ok(txt.startsWith('(export (version "E")'));
  assert.strictEqual((txt.match(/\(comp \(ref /g) || []).length, sampleNl.components.length);
  assert.strictEqual((txt.match(/\(net \(code /g) || []).length, sampleNl.nets.length);
  assert.ok(/\(comp \(ref "U1"\)/.test(txt), "Mega exported as U1");
  assert.ok(txt.includes('(name "SimIDE_DeviceTag") (value "-U1")'));
  assert.strictEqual(
    W.simideDesignKicadNetlist(sampleNl, { date: "x" }),
    W.simideDesignKicadNetlist(sampleNl, { date: "x" }),
    "deterministic",
  );
});

test("SPICE netlist: GND is node 0, one X instance per device, stubs and .end", () => {
  const txt = W.simideDesignSpiceNetlist(sampleNl, { date: "2026-11-20" });
  assert.ok(/\n\.end\n$/.test(txt), ".end last");
  const xLines = txt.split("\n").filter((l) => /^X/.test(l));
  assert.strictEqual(xLines.length, sampleNl.components.length);
  assert.ok(/^\.subckt SIMIDE_SIMIDE_ARDUINO_MEGA /m.test(txt));
  const instBlock = txt.slice(txt.indexOf("* ---- instances"));
  assert.ok(/(^| )0( |$)/m.test(instBlock), "ground node 0 used");
  assert.ok(!/[^\x09\x0a\x0d\x20-\x7e—]/.test(txt.replace(/\* .*$/gm, "")), "non-comment lines are ASCII");
});

test("BOM CSV: UTF-8 BOM, header, quantities add up, no formula-like cells", () => {
  const csv = W.simideDesignBomCsv([{ netlist: sampleNl, assembly: "" }]);
  assert.ok(csv.startsWith("﻿Item,Qty,Device tags,Designation"));
  const rows = csv.slice(1).trim().split("\r\n").slice(1);
  const qty = W.simideDesignBomRows([{ netlist: sampleNl, assembly: "" }]).reduce((s, r) => s + r.qty, 0);
  assert.strictEqual(qty, DIAGRAM.parts.length);
  assert.ok(rows.length > 0);
  rows.forEach((r) => r.split(",").forEach((cell) => assert.ok(!/^[=+\-@]/.test(cell.replace(/^"/, "")), `formula-like cell: ${cell}`)));
});

test("BOM grouping: identical devices share one row, assemblies stay apart", () => {
  const mk = (id, tag) => ({ id, type: "wokwi-led", label: "LED red", attrs: { deviceTag: tag, color: "red" } });
  const des = (p) => ({ code: p.attrs.deviceTag, title: p.label });
  const nlRoot = W.simideBuildDesignNetlist({ parts: [mk("l1", "-H1"), mk("l2", "-H2")], connections: [] }, { designator: des });
  const nlSub = W.simideBuildDesignNetlist({ parts: [mk("l3", "-H1")], connections: [] }, { designator: des });
  const rows = JSON.parse(
    JSON.stringify(
      W.simideDesignBomRows([
        { netlist: nlRoot, assembly: "" },
        { netlist: nlSub, assembly: "-A1" },
      ]),
    ),
  );
  assert.deepStrictEqual(
    rows.map((r) => [r.qty, r.tags.join(" "), r.assembly]),
    [
      [2, "H1 H2", ""],
      [1, "H1", "-A1"],
    ],
  );
  assert.ok(W.simideDesignBomCsv([{ netlist: nlRoot, assembly: "" }]).includes("1,2,H1 H2,LED red,"), "row text");
});

test("BOM order data (P181 SEL-1): Manufacturer / Part no. columns, different part numbers stay apart", () => {
  const des = (p) => ({ code: p.attrs.deviceTag, title: p.label });
  const mk = (id, tag, pn) => ({
    id,
    type: "simide-relay",
    label: "Relay",
    attrs: { deviceTag: tag, manufacturer: "Siemens", partNumber: pn },
  });
  const old = { id: "k4", type: "simide-relay", label: "Relay", attrs: { deviceTag: "-K4", orderNumber: "OLD-1" } };
  const nl = W.simideBuildDesignNetlist(
    { parts: [mk("k1", "-K1", "3RT2015"), mk("k2", "-K2", "3RT2015"), mk("k3", "-K3", "3RT2016"), old], connections: [] },
    { designator: des },
  );
  const rows = W.simideDesignBomRows([{ netlist: nl, assembly: "" }]);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(rows.map((r) => [r.qty, r.tags.join(" "), r.manufacturer, r.partNumber]))), [
    [2, "K1 K2", "Siemens", "3RT2015"],
    [1, "K3", "Siemens", "3RT2016"],
    [1, "K4", "", "OLD-1"],
  ]);
  const csv = W.simideDesignBomCsv([{ netlist: nl, assembly: "" }]);
  assert.ok(csv.includes("Assembly,Manufacturer,Part no.\r\n"), "header");
  assert.ok(csv.includes(",Siemens,3RT2015\r\n"), "row text");
});

test("BOM assembly column: sub-assembly tag cleaned, node name kept (project BOM)", () => {
  const des = (p) => ({ code: p.attrs.deviceTag, title: p.label });
  const mk = (id) => ({ id, type: "wokwi-led", label: "LED red", attrs: { deviceTag: "-H1" } });
  const nl = W.simideBuildDesignNetlist({ parts: [mk("l1")], connections: [] }, { designator: des });
  const csv = W.simideDesignBomCsv([
    { netlist: nl, assembly: "" },
    { netlist: nl, assembly: "-A1" },
    { netlist: nl, assembly: "Mega 1 (v22) / -A1" },
    { netlist: nl, assembly: "Mega 1 (v22)" },
  ]);
  const cells = csv
    .replace(/^\ufeff/, "")
    .trim()
    .split("\r\n")
    .slice(1)
    .map((l) => l.split(",")[7]); // Assembly column (Manufacturer / Part no. follow)
  assert.deepStrictEqual(cells.sort(), ["", "A1", "Mega 1 (v22)", "Mega 1 (v22) / A1"].sort());
});

test("CSV escaping: quotes, commas and formula prefixes", () => {
  const nl = W.simideBuildDesignNetlist({ parts: [{ id: "x", type: "t,1", label: '=HYPERLINK("x")' }], connections: [] }, {});
  const csv = W.simideDesignBomCsv([{ netlist: nl, assembly: "" }]);
  assert.ok(csv.includes('"\'=HYPERLINK(""x"")"'), csv);
  assert.ok(csv.includes('"t,1"'));
});

// Synthetic page that breaks every rule once
const BAD = {
  parts: [
    { id: "psu", type: "part-dc-power-adapter", attrs: { dcOut: "12.0V" }, pins: [{ name: "V_PLUS" }, { name: "GND_OUT" }] },
    {
      id: "buck",
      type: "part-dcdc-stepdown",
      attrs: { vout: "5.0V" },
      pins: [{ name: "VIN_PLUS" }, { name: "VIN_GND" }, { name: "VOUT_5V" }, { name: "VOUT_GND" }],
    },
    {
      id: "c3",
      type: "board-esp32-c3-devkitm-1",
      attrs: { deviceTag: "-U1" },
      pins: [{ name: "3V3" }, { name: "GND" }, { name: "5" }, { name: "12" }],
    },
    { id: "led1", type: "wokwi-led", pins: [{ name: "A" }, { name: "C" }] },
    {
      id: "oled",
      type: "wokwi-ssd1306",
      attrs: { deviceTag: "-U1" },
      pins: [{ name: "GND" }, { name: "VCC" }, { name: "SCL" }, { name: "SDA" }],
    },
    { id: "dht", type: "wokwi-dht22", pins: [{ name: "VCC" }, { name: "SDA" }, { name: "GND" }] },
  ],
  connections: [
    ["psu:V_PLUS", "buck:VIN_PLUS", "#f00", []],
    ["psu:GND_OUT", "buck:VIN_GND", "#000", []],
    ["buck:VOUT_5V", "c3:3V3", "#f00", []],
    ["buck:VOUT_GND", "c3:GND", "#000", []],
    ["c3:12", "led1:A", "#0f0", []],
    ["led1:C", "c3:GND", "#000", []],
    ["c3:5", "oled:SDA", "#00f", []],
    ["ghost:1", "c3:5", "#00f", []],
  ],
};
const badDes = (p) => ({ code: (p.attrs && p.attrs.deviceTag) || "-" + p.id.toUpperCase(), title: p.id });

test("design checks: over-voltage, flash GPIO, no 0 V / supply, missing device, duplicate tag, isolated", () => {
  const msgs = W.simideBuildDesignCheckMessages(BAD, checkOpts({ designator: badDes }));
  const got = new Set(codes(msgs));
  ["ERC-PWR-001", "ERC-DRC-001", "ERC-CON-001", "ERC-CON-002", "ERC-CON-003", "ERC-CON-004", "ERC-TAG-001"].forEach((c) =>
    assert.ok(got.has(c), `expected ${c}; got ${[...got].join(", ")}`),
  );
  const pwr = msgs.find((m) => m.code === "ERC-PWR-001");
  assert.strictEqual(pwr.severity, "error");
  assert.ok(/5 V .*3\.6/.test(pwr.text) || /receives 5 V/.test(pwr.text), pwr.text);
  const drc = msgs.find((m) => m.code === "ERC-DRC-001");
  assert.strictEqual(drc.pin, "12");
  assert.ok(/GPIO12–17/.test(drc.text), drc.text);
  assert.strictEqual(msgs.find((m) => m.code === "ERC-CON-003").deviceTag, "-DHT");
  assert.ok(
    msgs.filter((m) => m.code === "ERC-CON-001").some((m) => m.deviceTag === "-U1" && /0 V/.test(m.text)),
    "OLED has no 0 V",
  );
  assert.ok(!msgs.some((m) => m.code === "ERC-CON-002" && m.text.includes("-LED1")), "LED is passive");
  const missing = msgs.filter((m) => m.code === "ERC-CON-004");
  assert.strictEqual(missing.length, 1);
  assert.ok(/ghost/.test(missing[0].text));
  const aliased = W.simideBuildDesignCheckMessages(BAD, checkOpts({ designator: badDes, aliasDeviceIds: new Set(["ghost"]) }));
  assert.ok(!codes(aliased).includes("ERC-CON-004"), "declared alias devices are accepted");
});

test("design checks: supply conflict and in-range rails stay quiet", () => {
  const conflict = JSON.parse(JSON.stringify(BAD));
  conflict.connections.push(["psu:V_PLUS", "buck:VOUT_5V", "#f00", []]);
  assert.ok(codes(W.simideBuildDesignCheckMessages(conflict, checkOpts({ designator: badDes }))).includes("ERC-PWR-002"));
  const ok = JSON.parse(JSON.stringify(BAD));
  ok.parts[1].attrs.vout = "3.3V";
  assert.ok(
    !codes(W.simideBuildDesignCheckMessages(ok, checkOpts({ designator: badDes }))).includes("ERC-PWR-001"),
    "3.3 V on 3V3 is fine",
  );
  const off = JSON.parse(JSON.stringify(BAD));
  off.parts[1].attrs.enabled = "0";
  assert.ok(
    !codes(W.simideBuildDesignCheckMessages(off, checkOpts({ designator: badDes }))).includes("ERC-PWR-001"),
    "disabled source ignored",
  );
});

test("duplicate tags: exported refs are made unique with a warning", () => {
  const nl = W.simideBuildDesignNetlist(BAD, { designator: badDes });
  const refs = nl.components.map((c) => c.ref);
  assert.strictEqual(new Set(refs).size, refs.length);
  assert.ok(refs.includes("U1_2"));
  assert.strictEqual(nl.warnings.length, 1);
});

test("renumber plan: first device keeps its tag, others get the next free number", () => {
  const parts = [
    { id: "a", attrs: { deviceTag: "-U1" } },
    { id: "b", attrs: { deviceTag: "-U1" } },
    { id: "c", attrs: { deviceTag: "-U2" } },
    { id: "d", attrs: { deviceTag: "-K1" } },
    { id: "e", attrs: { deviceTag: "-K1" } },
    { id: "f", attrs: { deviceTag: "-K1" } },
  ];
  const plan = W.simidePlanDeviceTagRenumber(parts, (p) => ({ code: p.attrs.deviceTag }));
  assert.strictEqual(plan.map((x) => `${x.partId}:${x.to}`).join(" "), "b:-U3 e:-K2 f:-K3");
  assert.strictEqual(W.simidePlanDeviceTagRenumber(parts.slice(2, 4), (p) => ({ code: p.attrs.deviceTag })).length, 0);
});

test("manual device tag (attrs.deviceTag) overrides the automatic designator", () => {
  const auto = W.getIecDesignatorForPart({ id: "mcu1", type: "simide-arduino-mega" });
  assert.strictEqual(auto.code, "-U1");
  const man = W.getIecDesignatorForPart({ id: "mcu1", type: "simide-arduino-mega", attrs: { deviceTag: "U7" } });
  assert.strictEqual(man.code, "-U7");
  assert.strictEqual(man.family, auto.family);
  assert.strictEqual(W.getIecDesignatorForPart({ id: "x", attrs: { deviceTag: "-K<b>2" } }).code, "-Kb2", "unsafe characters stripped");
});

// ---- automatic Device tag numbering (src/03 getIecDesignatorForPart / simideComputeDeviceTagMap)
const tagMap = (parts) => {
  const m = W.simideComputeDeviceTagMap(parts);
  return parts.map((p) => `${p.id}=${m.get(String(p.id))}`).join(" ");
};
const SUB = Object.fromEntries(DIAGRAM.parts.filter((p) => p.sub_schematic).map((p) => [p.id, p.sub_schematic.parts]));

test("Device tag normalisation: prefix, allowed characters, empty", () => {
  assert.strictEqual(W.simideNormalizeDeviceTag("k5"), "-k5");
  assert.strictEqual(W.simideNormalizeDeviceTag(" =A1+B2-K3 "), "=A1+B2-K3");
  assert.strictEqual(W.simideNormalizeDeviceTag("-K<b>2"), "-Kb2");
  assert.strictEqual(W.simideNormalizeDeviceTag("  "), "");
  assert.strictEqual(W.simideNormalizeDeviceTag("-"), "");
});

test("IEC 81346-2 letter codes by part type", () => {
  const L = W.simideIecLetterForType;
  assert.strictEqual(
    [
      L("wokwi-led"),
      L("wokwi-resistor"),
      L("wokwi-pushbutton"),
      L("wokwi-dht22"),
      L("wokwi-servo"),
      L("simide-relay-module"),
      L("wokwi-buzzer"),
      L("part-dc-power-adapter"),
      L("part-terminal-block"),
      L("wokwi-microsd-card"),
      L("part-wiring-duct"),
    ].join(""),
    "PRSBMKPGXUU",
  );
});

test("sample root pages keep their tags (automatic numbering changes nothing there)", () => {
  for (const dir of fs.readdirSync(path.join(ROOT, "projects"))) {
    const f = path.join(ROOT, "projects", dir, "diagram.json");
    if (!fs.existsSync(f)) continue;
    const D = JSON.parse(fs.readFileSync(f, "utf8"));
    const m = W.simideComputeDeviceTagMap(D.parts);
    D.parts.forEach((p) => {
      const auto = W.getIecDesignatorForPart(p, D);
      assert.ok(!/\?$/.test(auto.code), `${dir}/${p.id} is unnumbered on a root page`);
      assert.strictEqual(m.get(String(p.id)), auto.code, `${dir}/${p.id}`);
    });
  }
});

test("sample sub-assembly pages: duplicates (-K1 -Q1 -S6 -U9) become unique tags", () => {
  assert.strictEqual(
    tagMap(SUB.relay_pumps),
    "tb_mcc=-X2 rly_drv_a=-K1 rly_drv_b=-K2 rly_drv_sub=-K3 km_pump_a=-Q1 km_pump_b=-Q2 km_pump_sub=-Q3 motor_pump_a=-M1 motor_pump_b=-M2 motor_pump_sub=-M3",
  );
  assert.strictEqual(
    tagMap(SUB.btn_panel),
    "tb_door=-X1 pb_oled=-S1 pb_mode=-S2 pb_pump_a=-S3 pb_pump_b=-S4 pb_sub=-S5 r_tra=-R1 r_trb=-R2 r_sub=-R3 r_err=-R4 r_ovr=-R5 led_tra=-P1 led_trb=-P2 led_sub=-P3 led_err=-P4 led_ovr=-P5 bz_alarm=-P6",
  );
});

const UNIVERSAL = [
  { id: "uno", type: "wokwi-arduino-uno" },
  { id: "led1", type: "wokwi-led" },
  { id: "led2", type: "wokwi-led" },
  { id: "r1", type: "wokwi-resistor" },
  { id: "btn1", type: "wokwi-pushbutton" },
  { id: "led_red", type: "wokwi-led" },
  { id: "led_green", type: "wokwi-led" },
  { id: "dht", type: "wokwi-dht22" },
  { id: "servo_arm", type: "wokwi-servo" },
];
test("universal Wokwi page: numbers from ids are kept, the rest get the next free number", () => {
  assert.strictEqual(tagMap(UNIVERSAL), "uno=-U1 led1=-P1 led2=-P2 r1=-R1 btn1=-S1 led_red=-P3 led_green=-P4 dht=-B1 servo_arm=-M1");
  assert.strictEqual(W.getIecDesignatorForPart({ id: "led_x", type: "wokwi-led" }).code, "-P?", "unplaced part shows -P?");
});

test("manual tag is reserved first; only the device that held that number moves", () => {
  const page = JSON.parse(JSON.stringify(UNIVERSAL));
  page[5].attrs = { deviceTag: "P1" };
  assert.strictEqual(tagMap(page), "uno=-U1 led1=-P3 led2=-P2 r1=-R1 btn1=-S1 led_red=-P1 led_green=-P4 dht=-B1 servo_arm=-M1");
});

test("simideSetPartDeviceTag: set, displaced devices, manual twin, clear back to automatic", () => {
  const page = { parts: JSON.parse(JSON.stringify(UNIVERSAL)) };
  let r = W.simideSetPartDeviceTag("led_red", "p1", { page, notify: false });
  assert.ok(r.ok && r.changed);
  assert.strictEqual(r.code, "-P1", "IEC 81346-2 letter codes are upper case");
  assert.strictEqual(r.displaced.map((x) => `${x.partId}:${x.from}>${x.to}`).join(" "), "led1:-P1>-P3");
  r = W.simideSetPartDeviceTag("led2", "-P1", { page, notify: false });
  assert.strictEqual(r.conflictWith, "led_red", "two manual tags -> conflict reported");
  r = W.simideSetPartDeviceTag("led2", "", { page, notify: false });
  assert.ok(r.changed && r.code === "-P2" && !("deviceTag" in page.parts[2].attrs), JSON.stringify(r));
  assert.strictEqual(W.simideSetPartDeviceTag("led2", "", { page, notify: false }).changed, false, "no-op when unchanged");
  assert.strictEqual(
    W.simideSetPartDeviceTag("dht", "-P1", { page, notify: false }).reason,
    "iec-letter",
    "a sensor cannot take a -P tag (IEC 81346-2)",
  );
});

test("IEC-SA1: a sub-assembly device carries its parent tag; a typed parent prefix is not doubled", () => {
  const sub = {
    parts: [
      { id: "km1", type: "part-industrial-contactor" },
      { id: "tb", type: "part-terminal-block", attrs: { strip: "X2-MCC" } },
    ],
  };
  const root = { parts: [{ id: "rel", type: "simide-relay-module", sub_schematic: sub }] };
  W.getRootMainSchematic = () => root;
  try {
    assert.strictEqual(W.getIecDesignatorForPart(sub.parts[0], sub).code, "-K1-Q1");
    assert.strictEqual(W.getIecDesignatorForPart(sub.parts[0], sub).local, "-Q1");
    assert.strictEqual(W.getIecDesignatorForPart(sub.parts[1], sub).code, "-K1-X2", "strip X2-MCC -> -X2");
    const r = W.simideSetPartDeviceTag("km1", "-K1-Q7", { page: sub, notify: false });
    assert.ok(r.ok && r.changed && sub.parts[0].attrs.deviceTag === "-Q7" && r.code === "-K1-Q7");
  } finally {
    delete W.getRootMainSchematic;
  }
});

test("IEC 81346-2 enforcement: wrong letter code is refused, case is normalised", () => {
  const page = { parts: [{ id: "km1", type: "part-industrial-contactor" }] };
  let r = W.simideSetPartDeviceTag("km1", "-K5", { page, notify: false });
  assert.ok(!r.ok && r.reason === "iec-letter" && r.expected === "-Q5", JSON.stringify(r));
  r = W.simideSetPartDeviceTag("km1", "abc", { page, notify: false });
  assert.ok(!r.ok && r.reason === "iec-format");
  r = W.simideSetPartDeviceTag("km1", "=PUMP-q3", { page, notify: false });
  assert.ok(r.ok && page.parts[0].attrs.deviceTag === "=PUMP-Q3", JSON.stringify(r));
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exitCode = failed ? 1 : 0;
