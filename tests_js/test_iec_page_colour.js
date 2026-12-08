#!/usr/bin/env node
// SimIDE — IEC-G1 (devices only on circuit pages, ERC-PAGE-001) and IEC-G2 (IEC 60445 conductor colours,
// ERC-COL-001/002) in src/modules/design_export.mjs. No npm packages: `node tests_js/test_iec_page_colour.js`.
"use strict";

const fs = require("fs");
const vm = require("vm");
const assert = require("assert");

const W = { console, TextEncoder };
W.window = W;
W.globalThis = W;
vm.createContext(W);
vm.runInContext(fs.readFileSync(require("./esm_core_script.js").esmCoreFile(), "utf8"), W, { filename: "esm_core_for_tests.js" });
W.simideEsmPublish("design_export");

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
const codes = (msgs) => plain(msgs).map((m) => `${m.severity}:${m.code}`);

const PAGES = [
  { id: "p_cover", title: "Cover sheet", kind: "cover" },
  { id: "p_toc", title: "Table of contents", kind: "toc" },
  { id: "p_1", title: "Power supply" },
  { id: "p_2", title: "Controller" },
  { id: "p_parts", title: "Parts list", kind: "partslist" },
];

test("circuit page = page without a report kind; the first circuit page is the fallback", () => {
  assert.deepStrictEqual(
    PAGES.map((p) => W.simideIsCircuitPage(p)),
    [false, false, true, true, false],
  );
  assert.strictEqual(W.simideFirstCircuitPageId(PAGES), "p_1", "not Cover / ToC");
  assert.strictEqual(W.simideFirstCircuitPageId([{ id: "only", kind: "toc" }]), "only", "no circuit page: first page");
  assert.strictEqual(W.simideFirstCircuitPageId([]), "page_1");
  assert.strictEqual(W.simideIsCircuitPage(null), false);
});

test("ERC-PAGE-001: a device assigned to a report page is an error; circuit pages and unassigned devices are fine", () => {
  const schem = {
    schemPages: PAGES,
    parts: [
      { id: "k1", schemPageId: "p_1" },
      { id: "u1", attrs: { schemPageId: "p_toc" } },
      { id: "x1", schemPageId: "p_parts" },
      { id: "free" },
    ],
  };
  const msgs = W.simideReportPageDeviceMessages(schem);
  assert.deepStrictEqual(codes(msgs), ["error:ERC-PAGE-001", "error:ERC-PAGE-001"]);
  assert.deepStrictEqual(
    plain(msgs).map((m) => m.deviceTag),
    ["u1", "x1"],
  );
  assert.ok(/Table of contents/.test(msgs[0].text));
  assert.deepStrictEqual(
    plain(W.simideReportPageDeviceMessages({ schemPages: [{ id: "p_1" }], parts: [{ id: "a", schemPageId: "p_1" }] })),
    [],
  );
  assert.deepStrictEqual(plain(W.simideReportPageDeviceMessages(null)), []);
});

const wire = (a, b, ccode) => [a, b, "black", [], ccode ? { ccode } : {}];

test("ERC-COL-001: GNYE only on PE, and a coded PE conductor must be GNYE (whole PE net, not just the PE pin)", () => {
  const schem = {
    connections: [
      wire("m1:PE", "x1:3", "GNYE"), // PE pin directly: ok
      wire("x1:3", "x2:PE.1", "GNYE"), // same PE net through a terminal: ok
      wire("x2:PE.1", "m2:PE", "GN"), // PE net coded green: error
      wire("k1:13", "k1:A1", "GNYE"), // control wire in GNYE: error
      wire("k1:14", "h1:1", ""), // uncoded: ignored
    ],
  };
  const msgs = W.simideConductorColourMessages(schem);
  assert.deepStrictEqual(codes(msgs), ["error:ERC-COL-001", "error:ERC-COL-001"]);
  assert.ok(/coded GN/.test(msgs[0].text) && /x2:PE\.1/.test(msgs[0].text));
  assert.ok(/reserves for the protective conductor/.test(msgs[1].text));
});

test("ERC-COL-002: BU on a non-neutral conductor is info only when the design has a neutral", () => {
  const withN = { connections: [wire("q1:N", "m1:N", "BU"), wire("q1:L", "m1:L", "BU")] };
  assert.deepStrictEqual(codes(W.simideConductorColourMessages(withN)), ["info:ERC-COL-002"]);
  const dcOnly = { connections: [wire("u1:5V", "k1:VCC", "BU")] };
  assert.deepStrictEqual(plain(W.simideConductorColourMessages(dcOnly)), [], "no neutral in the design: BU is free");
  assert.deepStrictEqual(W.simideConductorColourMessages({ connections: [wire("a:1", "b:1", "gn-ye")] }).length, 1, "code normalised");
  assert.deepStrictEqual(plain(W.simideConductorColourMessages({})), []);
});

console.log(failed ? `\n${failed} test(s) failed` : "\nall IEC page / colour tests passed");
process.exit(failed ? 1 : 0);
