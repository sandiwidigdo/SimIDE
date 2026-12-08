#!/usr/bin/env node
// SimIDE — FND-A4 (ADR-0004): every old-version diagram.json fixture opens and upgrades to the current schema.
// Fixtures: tests_js/fixtures/diagram_schema/v<N>_<name>.json (one per schema version at least; QA S5.34 checks that).
// No npm packages: `node tests_js/test_diagram_schema.js`.
"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");
const assert = require("assert");

const ROOT = path.resolve(__dirname, "..");
const DIR = path.join(__dirname, "fixtures", "diagram_schema");
const W = { console, TextEncoder };
W.window = W;
W.globalThis = W;
vm.createContext(W);
vm.runInContext(fs.readFileSync(require("./esm_core_script.js").esmCoreFile(), "utf8"), W, { filename: "esm_core_for_tests.js" });
W.simideEsmPublish("sheets_viewports");

let failed = 0;
const test = (name, fn) => {
  try {
    fn();
    console.log("ok   " + name);
  } catch (e) {
    failed++;
    console.log("FAIL " + name + "\n     " + (e && e.stack ? e.stack.split("\n").slice(0, 3).join("\n     ") : e));
  }
};
const plain = (v) => JSON.parse(JSON.stringify(v));
const SCHEMA = W.SIMIDE_DIAGRAM_SCHEMA;
const fixtures = fs
  .readdirSync(DIR)
  .filter((f) => /^v\d+_.+\.json$/.test(f))
  .map((f) => ({ name: f, version: Number(f.match(/^v(\d+)_/)[1]), data: JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8")) }));

test("a fixture exists for every schema version 1..SCHEMA", () => {
  for (let v = 1; v <= SCHEMA; v++)
    assert.ok(
      fixtures.some((f) => f.version === v),
      `no fixture for v${v}`,
    );
});

fixtures.forEach((fx) => {
  test(`${fx.name}: opens and upgrades to v${SCHEMA}, keeps parts, connections and unknown keys`, () => {
    const before = JSON.stringify(fx.data);
    const m = W.simideMigrateDiagram(fx.data);
    assert.strictEqual(JSON.stringify(fx.data), before, "input untouched");
    assert.deepStrictEqual(plain([m.readOnly, m.from, m.changed]), [false, fx.version, fx.version < SCHEMA]);
    const d = m.diagram;
    assert.strictEqual(d.schema_version, SCHEMA);
    assert.deepStrictEqual(
      plain(d.parts.map((p) => p.id)),
      fx.data.parts.map((p) => p.id),
      "parts kept in order",
    );
    assert.strictEqual(d.connections.length, fx.data.connections.length, "connections kept");
    if (fx.data.futureKey) assert.deepStrictEqual(plain(d.futureKey), fx.data.futureKey, "unknown root key kept");
    assert.ok(Array.isArray(d.schemPages) && d.schemPages.length >= 1, "at least one page");
  });
  test(`${fx.name}: migration is idempotent`, () => {
    const once = W.simideMigrateDiagram(fx.data).diagram;
    const twice = W.simideMigrateDiagram(once);
    assert.strictEqual(twice.changed, false);
    assert.strictEqual(JSON.stringify(twice.diagram), JSON.stringify(once));
  });
});

test("a file newer than the app is returned untouched and read-only", () => {
  const newer = { schema_version: SCHEMA + 1, parts: [], connections: [] };
  const r = W.simideMigrateDiagram(newer);
  assert.deepStrictEqual(plain([r.readOnly, r.changed]), [true, false]);
  assert.strictEqual(r.diagram, newer);
});

test("the bridge guard knows the same schema as the JS migration owner", () => {
  const py = fs.readFileSync(path.join(ROOT, "bridge_parts/b05_project_files.py"), "utf8");
  assert.strictEqual(Number(py.match(/^SIMIDE_DIAGRAM_SCHEMA = (\d+)/m)[1]), SCHEMA);
});

console.log(failed ? `\n${failed} test(s) failed` : "\nall diagram schema tests passed");
process.exit(failed ? 1 : 0);
