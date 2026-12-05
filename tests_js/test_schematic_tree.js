#!/usr/bin/env node
// SimIDE — Node tests for src/03h (Schematic Tree, pure block): config normalisation, group / node operations,
// per-schematic index, tree model with project-wide page numbers, search, scopes, and the nested PDF bookmarks that
// the multi-node export relies on (src/03g simidePdfAssemble). No npm packages: `node tests_js/test_schematic_tree.js`.
"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");
const assert = require("assert");

const ROOT = path.resolve(__dirname, "..");
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");
const slice = (text, a, b) => {
  const i = text.indexOf(a),
    j = text.indexOf(b, i + a.length);
  if (i < 0 || j < 0) throw new Error("markers: " + a);
  return text.slice(i, j);
};
const W = { console, TextEncoder };
W.window = W;
W.globalThis = W;
vm.createContext(W);
vm.runInContext(require("fs").readFileSync(require("path").join(__dirname, "..", "src/00b_esm_modules.gen.js"), "utf8"), W, {
  filename: "src00b_esm_modules.gen.js",
}); // CLEAN-4b: ES modules (published by the slices below)
vm.runInContext(slice(read("src/03h_schematic_tree.js"), "// @@SIMIDE_SCHEM_TREE_BEGIN", "// @@SIMIDE_SCHEM_TREE_END"), W, {
  filename: "src03h_pure.js",
});
vm.runInContext(slice(read("src/03g_schematic_pages_eplan.js"), "// @@SIMIDE_PAGES_BEGIN", "// @@SIMIDE_PAGES_END"), W, {
  filename: "src03g_pure.js",
});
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
console.log("SimIDE schematic tree tests");

const IDS = ["node_a", "node_b", "node_c"];

test("normalise: empty config places every node once, defaults to project-wide numbering", () => {
  const c = W.simideNormalizeTreeConfig(undefined, IDS);
  assert.deepStrictEqual(plain(c), { version: 1, page_numbering: "project", groups: [], root: IDS, open: {} });
});

test("normalise: unknown nodes dropped, duplicates removed, bad group ids / names repaired, caps applied", () => {
  const c = W.simideNormalizeTreeConfig(
    {
      page_numbering: "bogus",
      groups: [
        { id: "grp_1", name: "  <b>Pumps</b>  ", children: ["node_a", "ghost", "node_a", "node_b"] },
        { id: "grp_1", name: "dup", children: ["node_c"] },
        { id: "bad id", name: "x", children: ["node_c"] },
        { id: "grp_2", name: "", expanded: false, children: ["node_b"] },
      ],
      root: ["node_c", "grp_2", "node_a", "ghost", "grp_1"],
      open: { node_a: false, ["k".repeat(200)]: true },
    },
    IDS,
  );
  assert.strictEqual(c.page_numbering, "project");
  assert.deepStrictEqual(plain(c.groups.map((g) => [g.id, g.name, g.expanded, g.children])), [
    ["grp_1", "bPumps/b", true, ["node_a", "node_b"]],
    ["grp_2", "Group", false, []],
  ]);
  assert.deepStrictEqual(plain(c.root), ["node_c", "grp_2", "grp_1"], "node_a/node_b live in grp_1, ghost dropped");
  assert.deepStrictEqual(plain(c.open), { node_a: false });
  const all = c.root.filter((x) => IDS.includes(x)).concat(c.groups.flatMap((g) => g.children));
  assert.deepStrictEqual(plain(all.sort()), IDS, "every node exactly once");
  // idempotent
  assert.deepStrictEqual(plain(W.simideNormalizeTreeConfig(c, IDS)), plain(c));
  // a node added later is appended to root
  assert.deepStrictEqual(plain(W.simideNormalizeTreeConfig(c, IDS.concat("node_d")).root), ["node_c", "grp_2", "grp_1", "node_d"]);
});

test("operations: add / rename / move / reorder / delete group, open state, numbering", () => {
  let c = W.simideNormalizeTreeConfig(undefined, IDS);
  const r = W.simideTreeAddGroup(c, "Ground Tank", ["node_b", "node_c"]);
  c = r.cfg;
  assert.deepStrictEqual(
    plain([c.root, c.groups[0].children, c.groups[0].name]),
    [["node_a", r.id], ["node_b", "node_c"], "Ground Tank"],
    "group takes the place of its first node",
  );
  c = W.simideTreeRenameGroup(c, r.id, "GT");
  assert.strictEqual(c.groups[0].name, "GT");
  c = W.simideTreeMoveNode(c, "node_a", { groupId: r.id, beforeId: "node_c" });
  assert.deepStrictEqual(plain(c.groups[0].children), ["node_b", "node_a", "node_c"]);
  assert.deepStrictEqual(plain(c.root), [r.id]);
  c = W.simideTreeMoveNode(c, "node_c", { groupId: null });
  assert.deepStrictEqual(plain(c.root), [r.id, "node_c"]);
  c = W.simideTreeMoveGroup(c, r.id, null);
  assert.deepStrictEqual(plain(c.root), ["node_c", r.id]);
  c = W.simideTreeMoveNode(c, "ghost", { groupId: null });
  assert.deepStrictEqual(plain(c.root), ["node_c", r.id], "unknown node ignored");
  const r2 = W.simideTreeAddGroup(c, "Second", []);
  assert.notStrictEqual(r2.id, r.id, "ids are unique");
  c = W.simideTreeSetOpen(W.simideTreeSetOpen(c, "node_a", false), "grp:" + r.id, false);
  assert.strictEqual(c.open.node_a, false);
  assert.strictEqual(c.groups[0].expanded, false);
  c = W.simideTreeSetNumbering(c, "node");
  assert.strictEqual(c.page_numbering, "node");
  c = W.simideTreeDeleteGroup(c, r.id);
  assert.deepStrictEqual(plain(c.root), ["node_c", "node_b", "node_a"], "nodes keep their order and take the group's place");
  assert.strictEqual(c.groups.length, 0);
});

const SCHEM_A = {
  schemPages: [
    { id: "page_1", title: "Main" },
    { id: "page_2", title: "Display & RTC", desc: "I2C bus" },
  ],
  parts: [
    { id: "mcu1", type: "arduino", schemPageId: "page_1" },
    { id: "k1", type: "relay", attrs: { schemPageId: "page_1" } },
    { id: "oled", type: "ssd1306", schemPageId: "page_2" },
    { id: "lost", type: "led", schemPageId: "page_9" },
    {
      id: "blk",
      type: "part-sub-assembly",
      label: "Pump block",
      sub_file: "sub_pumps.json",
      sub_schematic: { parts: [{ id: "a" }, { id: "b" }], connections: [[1]] },
    },
  ],
  connections: [
    ["mcu1:1", "k1:1"],
    ["mcu1:2", "oled:SDA"],
  ],
};
const tagOf = (p) => "-" + p.id.toUpperCase();

test("index of one schematic: pages, devices per page (unknown page -> first), tags, sub-assemblies, no mutation", () => {
  const before = JSON.stringify(SCHEM_A);
  const e = W.simideIndexNode({ id: "node_a", name: "Mega 1", folder: "m1" }, SCHEM_A, { designator: tagOf });
  assert.strictEqual(JSON.stringify(SCHEM_A), before, "input untouched");
  assert.deepStrictEqual(
    plain(e.pages.map((p) => [p.id, p.devices])),
    [
      ["page_1", 4],
      ["page_2", 1],
    ],
    "k1 + mcu1 + lost + blk on page 1",
  );
  assert.deepStrictEqual(plain(e.pages[1].tags), ["-OLED"]);
  assert.strictEqual(e.pages[1].desc, "I2C bus");
  assert.deepStrictEqual(plain([e.devices, e.connections, e.subs.length]), [5, 2, 1]);
  assert.deepStrictEqual(plain(e.subs[0]), {
    id: "blk",
    title: "Pump block",
    file: "sub_pumps.json",
    devices: 2,
    connections: 1,
    pages: [{ id: "page_1", title: "Page 1 — Main Circuit" }],
  }); // P76: sub page titles for the ToC
  const none = W.simideIndexNode({ id: "x", name: "Empty" }, null, {});
  assert.deepStrictEqual(plain([none.hasDiagram, none.pages.length]), [false, 0]);
  const implicit = W.simideIndexNode({ id: "y", name: "Y" }, { parts: [{ id: "p" }] }, {});
  assert.deepStrictEqual(plain(implicit.pages.map((p) => p.id)), ["page_1"], "no schemPages -> one implicit page");
  const viaResolver = W.simideIndexNode(
    { id: "z", name: "Z" },
    { parts: [{ id: "b", sub_file: "s.json" }] },
    { resolveSub: (p) => ({ parts: [{}, {}, {}], connections: [] }) },
  );
  assert.strictEqual(viaResolver.subs[0].devices, 3);
});

function sampleIndex() {
  return {
    nodes: [
      W.simideIndexNode({ id: "node_a", name: "Mega 1", folder: "m1" }, SCHEM_A, { designator: tagOf }),
      W.simideIndexNode(
        { id: "node_b", name: "Mega 2 toren", folder: "m2" },
        { parts: [{ id: "lt5", type: "x" }], connections: [] },
        { designator: tagOf },
      ),
      W.simideIndexNode({ id: "node_c", name: "Blank", folder: "c" }, null, {}),
    ],
  };
}

test("model: project-wide page numbers follow the tree order (groups first), per-node numbering restarts", () => {
  let cfg = W.simideNormalizeTreeConfig(undefined, IDS);
  let m = W.simideBuildTreeModel(sampleIndex(), cfg);
  // Permintaan 56: a sub-assembly page is numbered right after its node's pages
  assert.strictEqual(m.totalPages, 4);
  assert.deepStrictEqual(
    plain([
      m.numbers["node_a|page_1"].num,
      m.numbers["node_a|page_2"].num,
      m.numbers["node_a|sub:blk|page_1"].num,
      m.numbers["node_b|page_1"].num,
    ]),
    [1, 2, 3, 4],
  );
  assert.strictEqual(m.roots.find((r) => r.id === "node_a").subs[0].num, 3, "SUB row shows its page number");
  assert.deepStrictEqual(plain(m.nodeOrder), IDS);
  // move Mega 2 into a group that is listed before Mega 1: it is numbered first
  const r = W.simideTreeAddGroup(cfg, "Toren", ["node_b"]);
  cfg = W.simideTreeMoveGroup(r.cfg, r.id, "node_a");
  m = W.simideBuildTreeModel(sampleIndex(), cfg);
  assert.deepStrictEqual(plain(m.nodeOrder), ["node_b", "node_a", "node_c"]);
  assert.strictEqual(m.numbers["node_b|page_1"].num, 1);
  assert.strictEqual(m.numbers["node_a|page_1"].num, 2);
  assert.strictEqual(m.numbers["node_a|page_2"].num, 3);
  assert.strictEqual(m.numbers["node_a|sub:blk|page_1"].num, 4);
  assert.strictEqual(m.roots[0].kind, "group");
  assert.deepStrictEqual(plain([m.roots[0].counts.nodes, m.roots[0].counts.pages, m.roots[0].counts.devices]), [1, 1, 1]);
  const n = W.simideBuildTreeModel(sampleIndex(), W.simideTreeSetNumbering(cfg, "node"));
  assert.deepStrictEqual(
    plain([
      n.numbers["node_a|page_1"].num,
      n.numbers["node_a|page_2"].num,
      n.numbers["node_a|sub:blk|page_1"].num,
      n.numbers["node_b|page_1"].num,
    ]),
    [1, 2, 3, 1],
  );
  assert.strictEqual(n.numbers["node_a|page_2"].project, 3, "project number kept for reference");
  assert.strictEqual(n.total, null);
});

test("model: node and sub-assembly open state defaults and overrides", () => {
  let cfg = W.simideNormalizeTreeConfig(undefined, IDS);
  let m = W.simideBuildTreeModel(sampleIndex(), cfg);
  const a = m.roots.find((r) => r.id === "node_a");
  assert.strictEqual(a.open, true, "nodes are open by default");
  assert.strictEqual(a.subs[0].open, false, "sub-assemblies are collapsed by default");
  cfg = W.simideTreeSetOpen(W.simideTreeSetOpen(cfg, "node_a", false), "node_a/blk", true);
  m = W.simideBuildTreeModel(sampleIndex(), cfg);
  const a2 = m.roots.find((r) => r.id === "node_a");
  assert.deepStrictEqual(plain([a2.open, a2.subs[0].open]), [false, true]);
});

test("search: node / page / description / device tag / sub-assembly hits, ancestors opened, group hit keeps children", () => {
  const r = W.simideTreeAddGroup(W.simideNormalizeTreeConfig(undefined, IDS), "Water", ["node_a", "node_b"]);
  const m = W.simideBuildTreeModel(sampleIndex(), r.cfg);
  const q = (s) => W.simideFilterTreeModel(m, s);
  assert.strictEqual(q("").roots.length, 2, "empty query = everything");
  let f = q("display");
  assert.deepStrictEqual(
    plain([f.roots.length, f.roots[0].children.length, f.roots[0].children[0].pages.map((p) => p.id), f.roots[0].open, f.hits]),
    [1, 1, ["page_2"], true, 1],
  );
  assert.deepStrictEqual(plain(q("I2C").roots[0].children[0].pages.map((p) => p.id)), ["page_2"], "page description");
  assert.deepStrictEqual(plain(q("-oled").roots[0].children[0].pages.map((p) => p.id)), ["page_2"], "device tag, case-insensitive");
  assert.strictEqual(q("pump block").roots[0].children[0].subs.length, 1, "sub-assembly title");
  f = q("water");
  assert.strictEqual(f.roots[0].children.length, 2, "a group hit keeps all its nodes");
  assert.strictEqual(q("mega 2").roots[0].children[0].name, "Mega 2 toren");
  assert.strictEqual(q("zzz-none").roots.length, 0);
  assert.strictEqual(q("zzz-none").hits, 0);
});

test("scopes and bookmark paths: project / group / node", () => {
  const r = W.simideTreeAddGroup(W.simideNormalizeTreeConfig(undefined, IDS), "Water", ["node_a", "node_b"]);
  const m = W.simideBuildTreeModel(sampleIndex(), r.cfg);
  assert.deepStrictEqual(plain(W.simideTreeScopeNodes(m, { type: "project" })), ["node_a", "node_b", "node_c"]);
  assert.deepStrictEqual(plain(W.simideTreeScopeNodes(m, { type: "group", id: r.id })), ["node_a", "node_b"]);
  assert.deepStrictEqual(plain(W.simideTreeScopeNodes(m, { type: "node", id: "node_b" })), ["node_b"]);
  assert.deepStrictEqual(plain(W.simideTreeScopeNodes(m, { type: "node", id: "ghost" })), []);
  assert.deepStrictEqual(plain(W.simideTreeScopeNodes(m, { type: "group", id: "ghost" })), []);
  assert.deepStrictEqual(plain(W.simideTreePathOfNode(m, "node_b")), ["Water", "Mega 2 toren"]);
  assert.deepStrictEqual(plain(W.simideTreePathOfNode(m, "node_c")), ["Blank"]);
});

test("PDF: nested bookmarks (group > node > page) are a valid outline tree", () => {
  const mk = (n, path) => ({ content: `BT /F1 12 Tf 10 10 Td (PAGE ${n}) Tj ET\n`, ptW: 1190.55, ptH: 841.89, title: `P.${n} Page`, path });
  const bytes = W.simidePdfAssemble(
    [mk(1, ["Water", "Mega 1"]), mk(2, ["Water", "Mega 1"]), mk(3, ["Water", "Mega 2"]), mk(4, ["Blank"])],
    { outline: true },
  );
  const txt = Buffer.from(bytes).toString("latin1");
  const pos = txt.lastIndexOf("\nxref\n") + 1,
    lines = txt.slice(pos).split("\n"),
    size = parseInt(lines[1].split(" ")[1], 10);
  for (let i = 1; i < size; i++) {
    const off = parseInt(lines[2 + i].slice(0, 10), 10);
    assert.strictEqual(txt.slice(off, off + `${i} 0 obj`.length), `${i} 0 obj`, `obj ${i}`);
  }
  const outlineRoot = 7 + 4 * 2;
  const obj = (n) => {
    const m = txt.match(new RegExp(`\\n${n} 0 obj\\n([\\s\\S]*?)\\nendobj`));
    return m ? m[1] : "";
  };
  const root = obj(outlineRoot);
  assert.ok(/\/Count 8/.test(root), "root counts every item: Water, Mega 1, 2 pages, Mega 2, 1 page, Blank, 1 page = 8 -> " + root);
  const items = [];
  for (let n = outlineRoot + 1; obj(n); n++) items.push({ n, body: obj(n) });
  assert.strictEqual(items.length, 8);
  const title = (b) => {
    const h = b.match(/\/Title <FEFF([0-9A-F]+)>/)[1];
    let s = "";
    for (let i = 0; i < h.length; i += 4) s += String.fromCharCode(parseInt(h.slice(i, i + 4), 16));
    return s;
  };
  const byTitle = Object.fromEntries(items.map((i) => [title(i.body) + "#" + i.n, i]));
  const heads = items.filter((i) => /Water|Mega 1|Mega 2|Blank/.test(title(i.body)));
  assert.deepStrictEqual(
    heads.map((i) => title(i.body)),
    ["Water", "Blank", "Mega 1", "Mega 2"],
    "top level: Water, Blank; then Water's children",
  );
  const water = heads[0];
  assert.ok(/\/First \d+ 0 R \/Last \d+ 0 R \/Count 5/.test(water.body), "Water has 5 visible descendants: " + water.body);
  assert.ok(new RegExp(`/Parent ${outlineRoot} 0 R`).test(water.body));
  const mega1 = heads[2];
  assert.ok(new RegExp(`/Parent ${water.n} 0 R`).test(mega1.body) && /\/Count 2/.test(mega1.body));
  assert.ok(/\/Dest \[7 0 R \/Fit\]/.test(water.body) && /\/Dest \[7 0 R \/Fit\]/.test(mega1.body), "a heading jumps to its first page");
  const mega2 = heads[3];
  assert.ok(
    /\/Dest \[11 0 R \/Fit\]/.test(mega2.body) && /\/Prev \d+ 0 R/.test(mega2.body),
    "Mega 2 -> page 3 (object 11), previous sibling Mega 1",
  );
  assert.ok(byTitle && items.every((i) => /\/Dest \[(7|9|11|13) 0 R \/Fit\]/.test(i.body)));
});

test("model: a Whole-project table of contents is a project-level page above every system, numbered first (Permintaan 72)", () => {
  const schemB = {
    parts: [{ id: "lt5", type: "x" }],
    connections: [],
    schemPages: [
      { id: "page_1", title: "Main" },
      { id: "toc", title: "Table of contents", kind: "toc", tocScope: "project" },
    ],
  };
  const idx = {
    nodes: [
      W.simideIndexNode({ id: "node_a", name: "Mega 1", folder: "m1" }, SCHEM_A, { designator: tagOf }),
      W.simideIndexNode({ id: "node_b", name: "Mega 2 toren", folder: "m2" }, schemB, { designator: tagOf }),
      W.simideIndexNode({ id: "node_c", name: "Blank", folder: "c" }, null, {}),
    ],
  };
  const m = W.simideBuildTreeModel(idx, W.simideNormalizeTreeConfig(undefined, IDS));
  assert.strictEqual(m.roots[0].kind, "project-docs");
  assert.strictEqual(m.numbers["node_b|toc"].num, 1, "project document is page 1");
  assert.strictEqual(m.numbers["node_a|page_1"].num, 2, "systems follow");
  assert.ok(!m.roots.find((r) => r.id === "node_b").pages.some((p) => p.id === "toc"), "not listed under its system");
  assert.strictEqual(m.totalPages, 5);
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exitCode = failed ? 1 : 0;
