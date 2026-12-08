#!/usr/bin/env node
// SimIDE — SEL-1 / SEL-2 (P181): multi-selection properties (*VARIES*) and Select similar
// (src/modules/selection.mjs). No npm packages: `node tests_js/test_selection.js`.
"use strict";

const fs = require("fs");
const vm = require("vm");
const assert = require("assert");

const W = { console, TextEncoder };
W.window = W;
W.globalThis = W;
vm.createContext(W);
vm.runInContext(fs.readFileSync(require("./esm_core_script.js").esmCoreFile(), "utf8"), W, { filename: "esm_core_for_tests.js" });
W.simideEsmPublish("nets");
W.simideEsmPublish("selection");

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
const part = (id, type, attrs) => ({ id, type, attrs: attrs || {} });

test("normalizeLocation: + prefix, uppercase, spaces and unsafe characters dropped, empty stays empty", () => {
  assert.strictEqual(W.simideNormalizeLocation("S1"), "+S1");
  assert.strictEqual(W.simideNormalizeLocation(" ++cab 1.r2 "), "+CAB1.R2");
  assert.strictEqual(W.simideNormalizeLocation("<x>"), "+X");
  assert.strictEqual(W.simideNormalizeLocation("+"), "");
  assert.strictEqual(W.simideNormalizeLocation(null), "");
});

test("commonField: shared value, *VARIES* when the devices differ, empty selection", () => {
  const a = part("a", "relay", { manufacturer: "Siemens" }),
    b = part("b", "relay", { manufacturer: "Siemens" }),
    c = part("c", "relay");
  assert.deepStrictEqual(plain(W.simideCommonField([a, b], "manufacturer")), { value: "Siemens", varies: false });
  assert.deepStrictEqual(plain(W.simideCommonField([a, c], "manufacturer")), { value: "", varies: true });
  assert.deepStrictEqual(plain(W.simideCommonField([], "manufacturer")), { value: "", varies: false });
  assert.deepStrictEqual(plain(W.simideCommonField(null, "x")), { value: "", varies: false });
  assert.strictEqual(W.SIMIDE_VARIES, "*VARIES*");
});

test("setFieldOnParts: one callback before the first change, cleans, clears, skips unchanged", () => {
  const a = part("a", "relay", { location: "+S2" }),
    b = { id: "b", type: "relay" },
    calls = [];
  assert.strictEqual(
    W.simideSetFieldOnParts([a, b, null], "location", "s1", () => calls.push(1)),
    2,
  );
  assert.deepStrictEqual(plain([a.attrs, b.attrs, calls.length]), [{ location: "+S1" }, { location: "+S1" }, 1]);
  assert.strictEqual(
    W.simideSetFieldOnParts([a, b], "location", "+s1", () => calls.push(2)),
    0,
    "unchanged (same code in another case) = no undo step",
  );
  assert.strictEqual(calls.length, 1);
  assert.strictEqual(W.simideSetFieldOnParts([a, b], "location", ""), 2);
  assert.deepStrictEqual(plain([a.attrs, b.attrs]), [{}, {}]);
  assert.strictEqual(W.simideSetFieldOnParts([a], "partNumber", " 3RT2015-1BB41 "), 1);
  assert.strictEqual(a.attrs.partNumber, "3RT2015-1BB41");
  assert.strictEqual(W.simideSetFieldOnParts([a], "deviceTag", "-K9"), 0, "only the selection fields");
  assert.strictEqual(W.simideSetFieldOnParts(null, "funcText", "x"), 0);
});

test("groupLockTarget: lock all when any is unlocked, unlock when all are locked", () => {
  assert.strictEqual(W.simideGroupLockTarget([true, false]), true);
  assert.strictEqual(W.simideGroupLockTarget([true, true]), false);
  assert.strictEqual(W.simideGroupLockTarget([]), false);
  assert.strictEqual(W.simideGroupLockTarget(null), false);
});

test("classLetters: last level of an IEC 81346 tag", () => {
  assert.deepStrictEqual(
    ["-KF3", "-A1-K2", "-x10", "K1", "", null, "-12"].map((t) => W.simideClassLetters(t)),
    ["KF", "K", "X", "K", "", "", ""],
  );
});

const schem = () => ({
  parts: [part("k1", "relay"), part("k2", "relay"), part("q1", "contactor"), part("x1", "part-terminal-block"), part("u1", "mcu"), null],
  connections: [
    ["u1:26", "k1:IN1", "black", []],
    ["k1:COM1", "x1:1", "black", []],
    ["x1:1", "q1:A1", "black", []],
  ],
});
const tags = { k1: "-K1", k2: "-K2", q1: "-Q1", x1: "-X1", u1: "-A1-K3" };
const pages = { k1: "p1", k2: "p2", q1: "p1", x1: "p1", u1: "" };
const ctx = { codeOf: (p) => tags[p.id], pageOf: (p) => pages[p.id] };

test("similarPartIds: by type, IEC class letters, page and net; reference first", () => {
  const s = schem();
  assert.deepStrictEqual(plain(W.simideSimilarPartIds(s, "k2", "type", ctx)), ["k2", "k1"]);
  assert.deepStrictEqual(plain(W.simideSimilarPartIds(s, "k1", "code", ctx)), ["k1", "k2", "u1"], "-A1-K3 is a K too");
  assert.deepStrictEqual(plain(W.simideSimilarPartIds(s, "k1", "page", ctx)), ["k1", "q1", "x1"]);
  assert.deepStrictEqual(plain(W.simideSimilarPartIds(s, "k1", "net", ctx)), ["k1", "q1", "x1", "u1"]);
  assert.deepStrictEqual(plain(W.simideSimilarPartIds(s, "k1", "type", Object.assign({ candidate: (p) => p.id !== "k2" }, ctx))), ["k1"]);
});

test("similarPartIds: unknown reference / criterion, no code or page, no context", () => {
  const s = schem();
  assert.deepStrictEqual(plain(W.simideSimilarPartIds(s, "nope", "type", ctx)), []);
  assert.deepStrictEqual(plain(W.simideSimilarPartIds(s, "k1", "colour", ctx)), []);
  assert.deepStrictEqual(plain(W.simideSimilarPartIds(s, "u1", "page", ctx)), ["u1"], "a device without a page matches nothing");
  assert.deepStrictEqual(plain(W.simideSimilarPartIds(s, "k1", "code")), ["k1"], "no tags = no class letters");
  assert.deepStrictEqual(plain(W.simideSimilarPartIds(s, "k1", "page")), ["k1"]);
  assert.deepStrictEqual(plain(W.simideSimilarPartIds(null, "k1", "type")), []);
  assert.deepStrictEqual(plain(W.SIMIDE_SIMILAR_BY), ["type", "code", "page", "net"]);
});

console.log(failed ? `\n${failed} test(s) failed` : "\nall selection tests passed");
process.exit(failed ? 1 : 0);
