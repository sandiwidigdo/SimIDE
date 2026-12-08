#!/usr/bin/env node
// SimIDE — Package B / B1 (P181): first-class nets (src/modules/nets.mjs): stored records bound by anchor,
// derived nets, orphans, conflicts, editing, v2 -> v3 migration. No npm packages: `node tests_js/test_nets.js`.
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
const wire = (a, b) => [a, b, "black", []];
const schem = () => ({
  connections: [
    wire("mega:26", "k1:IN1"),
    wire("k1:COM1", "h1:A"),
    wire("h1:C", "mega:GND.1"),
    wire("x1:1", "mega:GND.1"), // joins the 0 V net
    null,
    ["broken"],
  ],
  nets: [],
});

test("derived nets: one per conductor component, sorted endpoints, auto name from the first endpoint", () => {
  const r = plain(W.simideResolveNets(schem()));
  assert.deepStrictEqual(
    r.nets.map((n) => [n.key, n.name, n.nameSource, n.stored, n.conductors]),
    [
      ["h1:A", "Net-(h1:A)", "auto", false, [1]],
      ["h1:C", "Net-(h1:C)", "auto", false, [2, 3]],
      ["k1:IN1", "Net-(k1:IN1)", "auto", false, [0]],
    ],
  );
  assert.deepStrictEqual(r.nets[1].endpoints, ["h1:C", "mega:GND.1", "x1:1"]);
  assert.deepStrictEqual([r.orphans, r.conflicts], [[], []]);
  assert.deepStrictEqual(plain(W.simideResolveNets(null)), { nets: [], orphans: [], conflicts: [] });
});

test("setNetData creates a stored net anchored on the component, updates it, and removes it when emptied", () => {
  const s = schem();
  assert.strictEqual(W.simideSetNetData(s, "mega:GND.1", { name: "0V", class: "power" }), "net_1");
  assert.deepStrictEqual(plain(s.nets), [
    { id: "net_1", anchor: "h1:C", name: "0V", nameSource: "user", wireNo: "", class: "power", potential: "" },
  ]);
  assert.strictEqual(W.simideSetNetData(s, 2, { wireNo: "<12>" }), "net_1", "by conductor index, text cleaned");
  assert.strictEqual(s.nets[0].wireNo, "12");
  const n = plain(W.simideNetOf(s, "x1:1"));
  assert.deepStrictEqual([n.id, n.name, n.nameSource, n.wireNo, n.class], ["net_1", "0V", "user", "12", "power"]);
  assert.strictEqual(W.simideSetNetData(s, "k1:IN1", { name: "PUMP_A" }), "net_2", "next id");
  assert.strictEqual(W.simideSetNetData(s, "mega:GND.1", { name: "", wireNo: "", class: "" }), "", "emptied");
  assert.deepStrictEqual(
    plain(s.nets).map((x) => x.id),
    ["net_2"],
  );
  assert.strictEqual(W.simideSetNetData(s, "nowhere:1", { name: "X" }), null, "not on a conductor");
  assert.strictEqual(W.simideSetNetData(null, "a:1", {}), null);
  assert.strictEqual(W.simideNetOf(s, 99), null);
});

test("a stored net without a name keeps the auto name; an unknown class is dropped", () => {
  const s = schem();
  W.simideSetNetData(s, "k1:IN1", { wireNo: "101", class: "nonsense" });
  const n = plain(W.simideNetOf(s, "mega:26"));
  assert.deepStrictEqual([n.stored, n.name, n.nameSource, n.wireNo, n.class], [true, "Net-(k1:IN1)", "auto", "101", ""]);
});

test("orphans (anchor on no conductor) and conflicts (two stored nets on one component) are reported, not lost", () => {
  const s = schem();
  s.nets = [
    { id: "net_1", anchor: "mega:GND.1", name: "0V" },
    { id: "net_2", anchor: "x1:1", name: "GND_B" },
    { id: "net_3", anchor: "gone:1", name: "OLD" },
  ];
  const r = plain(W.simideResolveNets(s));
  assert.deepStrictEqual(
    r.orphans.map((n) => n.id),
    ["net_3"],
  );
  assert.deepStrictEqual(r.conflicts, [{ key: "h1:C", ids: ["net_1", "net_2"] }]);
  assert.strictEqual(r.nets.find((n) => n.key === "h1:C").name, "0V", "the first stored net wins");
});

test("normalizeNets drops invalid, duplicate and empty records and cleans fields", () => {
  const out = plain(
    W.simideNormalizeNets([
      { id: "net_1", anchor: "a:1", name: "OK", class: "PE" },
      { id: "net_1", anchor: "b:1", name: "dup" },
      { id: "net_2", anchor: "no-pin", name: "bad anchor" },
      { id: "", anchor: "c:1", name: "no id" },
      { id: "net_3", anchor: "d:1" },
      "x",
      null,
      [1],
    ]),
  );
  assert.deepStrictEqual(out, [{ id: "net_1", anchor: "a:1", name: "OK", nameSource: "user", wireNo: "", class: "pe", potential: "" }]);
  assert.deepStrictEqual(plain(W.simideNormalizeNets("nope")), []);
  assert.strictEqual(W.simideAutoNetName([]), "Net-()");
});

test("schema v2 -> v3: nets becomes a clean list; v3 files stay as they are", () => {
  const m = W.simideMigrateDiagram({
    schema_version: 2,
    parts: [],
    connections: [],
    schemPages: [{ id: "page_1" }],
    nets: [{ id: "net_1", anchor: "a:1", name: "N" }, 5],
  });
  assert.deepStrictEqual(plain([m.changed, m.from, m.diagram.schema_version, m.diagram.nets.length]), [true, 2, 3, 1]);
  const fresh = W.simideMigrateDiagram({ schema_version: 2, parts: [], connections: [], schemPages: [{ id: "page_1" }] }).diagram;
  assert.deepStrictEqual(plain(fresh.nets), []);
  assert.strictEqual(W.simideMigrateDiagram(m.diagram).changed, false);
});

// ------------------------------------------------------------------ B2 / B4 (P181)
test("ERC-NET-001 conflict, ERC-NET-002 orphan, ERC-NET-003 duplicate wire number and net name", () => {
  const s = schem();
  s.nets = [
    { id: "net_1", anchor: "h1:C", name: "0V" },
    { id: "net_2", anchor: "x1:1", wireNo: "9" },
    { id: "net_3", anchor: "gone:1", name: "Lost" },
    { id: "net_4", anchor: "k1:IN1", wireNo: "7", name: "SIG" },
    { id: "net_5", anchor: "h1:A", wireNo: "7", name: "SIG" },
  ];
  const msgs = plain(W.simideNetMessages(s));
  assert.deepStrictEqual(
    msgs.map((m) => [m.code, m.severity, m.partId, m.pin]),
    [
      ["ERC-NET-001", "error", "h1", "C"],
      ["ERC-NET-002", "warning", "gone", "1"],
      ["ERC-NET-003", "error", "k1", "IN1"],
      ["ERC-NET-003", "error", "k1", "IN1"],
    ],
  );
  assert.match(msgs[0].text, /net_1, net_2 .*only net_1 is used/);
  assert.match(msgs[2].text, /^Wire number 7 is used by 2 nets/);
  assert.match(msgs[3].text, /^Net name SIG is used by 2 nets/);
  assert.deepStrictEqual(plain(W.simideNetMessages(schem())), [], "auto names never count as duplicates");
  assert.deepStrictEqual(plain(W.simideNetMessages(null)), []);
});

test("renumberWires numbers every net in order, keeps PE nets and avoids their numbers", () => {
  const s = schem();
  s.nets = [{ id: "net_1", anchor: "h1:C", class: "pe", wireNo: "2" }];
  const ch = plain(W.simideRenumberWires(s, { order: ["k1:IN1"] }));
  assert.deepStrictEqual(ch, [
    { key: "k1:IN1", from: "", to: "1" },
    { key: "h1:A", from: "", to: "3" },
  ]);
  const nets = plain(W.simideResolveNets(s).nets).map((n) => [n.key, n.wireNo]);
  assert.deepStrictEqual(nets, [
    ["h1:A", "3"],
    ["h1:C", "2"],
    ["k1:IN1", "1"],
  ]);
  assert.deepStrictEqual(plain(W.simideRenumberWires(s, { order: ["k1:IN1"] })), [], "a second run changes nothing");
});

test("renumberWires: prefix, start, mode missing, skip none, bad start", () => {
  const s = schem();
  W.simideSetNetData(s, "h1:A", { wireNo: "W10" });
  const ch = plain(W.simideRenumberWires(s, { prefix: "W", start: 10, mode: "missing", skip: [] }));
  assert.deepStrictEqual(ch, [
    { key: "h1:C", from: "", to: "W11" },
    { key: "k1:IN1", from: "", to: "W12" },
  ]);
  const all = plain(W.simideRenumberWires(s, { start: "", skip: [] }));
  assert.deepStrictEqual(
    all.map((c) => c.to),
    ["1", "2", "3"],
    "empty start = 1",
  );
  assert.deepStrictEqual(plain(W.simideRenumberWires(s, { start: -4, skip: [] })), [], "negative start = 1, same numbers");
  assert.deepStrictEqual(plain(W.simideRenumberWires({}, {})), []);
});

test("conductorWireNumbers maps every conductor of a numbered net", () => {
  const s = schem();
  W.simideSetNetData(s, "x1:1", { wireNo: "5" });
  assert.deepStrictEqual(plain([...W.simideConductorWireNumbers(s)]), [
    [2, "5"],
    [3, "5"],
  ]);
});

test("deleteNet removes one stored record", () => {
  const s = schem();
  s.nets = [
    { id: "net_1", anchor: "gone:1", name: "Lost" },
    { id: "net_2", anchor: "h1:A", name: "A" },
  ];
  assert.strictEqual(W.simideDeleteNet(s, "net_1"), true);
  assert.deepStrictEqual(plain(s.nets.map((n) => n.id)), ["net_2"]);
  assert.strictEqual(W.simideDeleteNet(s, "net_9"), false);
  assert.strictEqual(W.simideDeleteNet(null, "net_2"), false);
});

test("potentialGroups: named potentials first in name order, then nets without one", () => {
  const s = schem();
  W.simideSetNetData(s, "h1:C", { potential: "0V" });
  W.simideSetNetData(s, "h1:A", { potential: "+24V" });
  const g = plain(W.simidePotentialGroups(s)).map((x) => [x.potential, x.nets.map((n) => n.key)]);
  assert.deepStrictEqual(g, [
    ["+24V", ["h1:A"]],
    ["0V", ["h1:C"]],
    ["", ["k1:IN1"]],
  ]);
});

test("wire list rows and CSV (UTF-8 BOM, CRLF, formula guard)", () => {
  const s = schem();
  s.connections[0][4] = { xsec: "0,75 mm²", ctype: "H05V-K", ccode: "BU" };
  W.simideSetNetData(s, "k1:IN1", { wireNo: "1", name: "=CMD", potential: "+24V", class: "control" });
  const rows = plain(W.simideWireListRows(s, { tagOf: (ep) => ep.toUpperCase(), pageOf: (i) => "/" + (i + 1) }));
  assert.strictEqual(rows.length, 4);
  assert.deepStrictEqual(
    rows.find((r) => r.conductor === 0),
    {
      wireNo: "1",
      net: "=CMD",
      potential: "+24V",
      class: "control",
      from: "MEGA:26",
      to: "K1:IN1",
      xsec: "0,75 mm²",
      ctype: "H05V-K",
      ccode: "BU",
      page: "/1",
      conductor: 0,
    },
  );
  const csv = W.simideWireListCsv(rows);
  const lines = csv.split("\r\n");
  assert.strictEqual(lines[0], "﻿Wire no.,Net,Potential,Class,From,To,Cross-section,Type,Colour,Page");
  assert.ok(lines.includes("1,'=CMD,'+24V,control,MEGA:26,K1:IN1,\"0,75 mm²\",H05V-K,BU,/1"), csv);
  assert.strictEqual(plain(W.simideWireListRows(null)).length, 0);
  assert.strictEqual(W.simideWireListCsv(null), "﻿Wire no.,Net,Potential,Class,From,To,Cross-section,Type,Colour,Page\r\n");
});

test("defaults: orphan labels fall back to wire number / id, renumber and wire list without options", () => {
  const s = schem();
  s.nets = [
    { id: "net_8", anchor: "gone:2", wireNo: "88" },
    { id: "net_9", anchor: "gone:3", potential: "N" },
  ];
  const texts = plain(W.simideNetMessages(s)).map((m) => m.text.split(" is bound")[0]);
  assert.deepStrictEqual(texts, ["Net 88", "Net net_9"]);
  assert.deepStrictEqual(
    plain(W.simideRenumberWires(s)).map((c) => c.to),
    ["1", "2", "3"],
  );
  const rows = plain(W.simideWireListRows(s));
  assert.deepStrictEqual([rows[0].from, rows[0].to, rows[0].page], ["k1:COM1", "h1:A", ""]);
});

console.log(failed ? `\n${failed} test(s) failed` : "\nall net tests passed");
process.exit(failed ? 1 : 0);
