#!/usr/bin/env node
// SimIDE — which renderer draws a part (P146 MOD-8): SIMIDE_PART_KEY_RULES in src/03b3 maps a part to renderer keys
// (legacy ids, exact types, board families by "type contains"). Golden cases were taken from the old per-entry
// match() functions. Run: node tests_js/test_part_renderer_keys.js
"use strict";
const { esmScript } = require("./esm_source.js");
const fs = require("fs"),
  path = require("path"),
  vm = require("vm"),
  assert = require("assert");
const ROOT = path.resolve(__dirname, "..");
const src = esmScript(fs.readFileSync(path.join(ROOT, "src/03b3_part_visual_builder.js"), "utf8"));
const block = src.slice(src.indexOf("    window.SIMIDE_PART_KEY_RULES"), src.indexOf("    let simidePartRenderersSorted"));
const ctx = {};
ctx.window = ctx; // FND-A2 M2: published names are read bare (module bindings), so window must be the global
vm.createContext(ctx);
vm.runInContext(block, ctx);
const W = ctx.window;
const keys = (part) => [...W.simidePartKeys(part)].sort().join(",");

const CASES = [
  [{ id: "us1", type: "x" }, "ultrasonic"],
  [{ id: "a", type: "simide-aj-sr04m" }, "ultrasonic"],
  [{ id: "mcu1", type: "wokwi-arduino-mega" }, "arduino-pico-board"],
  [{ id: "mcu1", type: "board-esp32-devkit-c-v4" }, "esp32-board"], // mcu1 is Arduino only when not ESP32
  [{ id: "mcu1", type: "x" }, "arduino-pico-board"],
  [{ id: "a", type: "wokwi-pi-pico" }, "arduino-pico-board"],
  [{ id: "a", type: "my-stm32-board" }, "arduino-pico-board"],
  [{ id: "a", type: "wokwi-esp32-devkit-v1" }, "esp32-board"],
  [{ id: "esp_bridge", type: "x" }, "esp32-board"],
  [{ id: "oled1", type: "simide-led" }, "led,oled-ssd1306"], // both; renderer order picks OLED first
  [{ id: "buck_12v", type: "x" }, "buck-converter"],
  [{ id: "a", type: "part-dc-dc-stepdown" }, "buck-converter,dc-dc-stepdown-catalog"],
  [{ id: "a", type: "part-logic-level-shifter" }, "level-shifter,level-shifter-catalog"],
  [{ id: "p", type: "part-operator-panel-vertical", attrs: { ledCount: 4 } }, "operator-panel-vertical"], // no generic panel helper
  [{ id: "a", type: "wokwi-pushbutton-6mm" }, "pushbutton"],
  [{ id: "a", type: "simide-unknown-thing" }, ""],
  [{ id: "a" }, ""],
  [{}, ""],
];
for (const [part, want] of CASES) assert.strictEqual(keys(part), want, JSON.stringify(part));
W.simideGenericPanelHtml = () => "";
assert.strictEqual(
  keys({ id: "p", type: "part-operator-panel-vertical", attrs: { ledCount: 4 } }),
  "operator-panel-generated,operator-panel-vertical",
);
assert.strictEqual(
  keys({ id: "btn_panel", type: "part-operator-panel-vertical", attrs: { ledCount: 4 } }),
  "operator-panel,operator-panel-vertical",
);

// Every renderer entry without its own match() has a rule, and every rule has a renderer entry.
const files = ["src/03b3_part_visual_builder.js", "src/03b5_part_renderers_boards_io.js", "src/03b6_part_renderers_power_panels.js"];
const all = files.map((f) => esmScript(fs.readFileSync(path.join(ROOT, f), "utf8"))).join("\n");
const entries = [...all.matchAll(/\{ order: \d+, key: "([^"]+)", family: "[^"]+",\n {8}(match:)?/g)].map((m) => ({
  key: m[1],
  own: !!m[2],
}));
const rules = Object.keys(W.SIMIDE_PART_KEY_RULES);
entries.filter((e) => !e.own).forEach((e) => assert.ok(rules.includes(e.key), "renderer without rule: " + e.key));
rules.forEach((k) =>
  assert.ok(
    entries.some((e) => e.key === k && !e.own),
    "rule without renderer: " + k,
  ),
);
console.log("part renderer keys OK (" + CASES.length + " cases, " + rules.length + " rules)");
