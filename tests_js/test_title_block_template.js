#!/usr/bin/env node
// SimIDE — Node tests for src/03i (title block template, pure block): default template = the Permintaan 30 title
// block, normalisation (same rules as the bridge), values from the src/03g cells, SVG renderer (alignment, attributes,
// shrink), hit test. No npm packages: `node tests_js/test_title_block_template.js`.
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
const W = { console };
W.window = W;
W.globalThis = W;
vm.createContext(W);
vm.runInContext(require("fs").readFileSync(require("path").join(__dirname, "..", "src/00b_esm_modules.gen.js"), "utf8"), W, {
  filename: "src00b_esm_modules.gen.js",
}); // CLEAN-4b: ES modules (published by the slices below)
vm.runInContext(slice(read("src/03g_schematic_pages_eplan.js"), "// @@SIMIDE_PAGES_BEGIN", "// @@SIMIDE_PAGES_END"), W, {
  filename: "src03g_pure.js",
});
vm.runInContext(slice(read("src/03i_title_block_editor.js"), "// @@SIMIDE_TB_TEMPLATE_BEGIN", "// @@SIMIDE_TB_TEMPLATE_END"), W, {
  filename: "src03i_pure.js",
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
console.log("SimIDE title block template tests");

const CTX = {
  project: { project: "Pump house", drawn_by: "QA", revision: "B" },
  drawing: "Main circuit",
  description: "I2C bus",
  node: "Mega 1",
  format: "A3",
  pageNum: 3,
  pageTotal: 7,
  date: "2026-11-21",
};

test("default template (Permintaan 73, ISO 7200 / EPLAN): 180 x 32 mm, frame + 14 cells, owner / doc no / location / approved / language as own fields", () => {
  const t = W.simideDefaultTitleBlockTemplate();
  assert.deepStrictEqual(plain([t.w, t.h, t.items.length, t.attributes.length]), [180, 32, 43, 5]);
  const keys = t.items
    .filter((i) => i.type === "attr")
    .map((i) => i.key)
    .sort();
  assert.deepStrictEqual(plain(keys), [
    "approved",
    "date",
    "doc_no",
    "doc_type",
    "drawing",
    "drawn_by",
    "format",
    "lang",
    "location",
    "node",
    "owner",
    "page",
    "project",
    "revision",
  ]);
  assert.deepStrictEqual(plain(W.simideNormalizeTitleBlockTemplate(t)), plain(t), "default is already normal");
});

test("normalise: not a template -> default; sizes clamped; bad items / keys / ids repaired or dropped; own attributes checked", () => {
  assert.strictEqual(W.simideNormalizeTitleBlockTemplate(null).items.length, 43);
  assert.strictEqual(W.simideNormalizeTitleBlockTemplate({ w: 10 }).items.length, 43);
  const t = W.simideNormalizeTitleBlockTemplate({
    w: 9999,
    h: 2,
    attributes: [{ key: "approved_by", label: "Approved <b>by</b>" }, { key: "page" }, { key: "Bad" }, { key: "approved_by" }],
    items: [
      { id: "x", type: "rect", x: -5, y: 0, w: 9999, h: 99, lw: 9 },
      { id: "x", type: "text", x: 10, y: 1, w: 5, h: 5, text: "<b>Hi</b>\u0007", size: 99, align: "middle", valign: "nope", color: "red" },
      { id: "a", type: "attr", key: "../x" },
      { type: "circle" },
      null,
    ],
  });
  assert.deepStrictEqual(plain([t.w, t.h]), [400, 5]);
  assert.deepStrictEqual(plain(t.attributes), [{ key: "approved_by", label: "Approved bby/b" }]);
  assert.deepStrictEqual(plain(t.items.map((i) => i.type)), ["rect", "text"]);
  assert.deepStrictEqual(plain([t.items[0].x, t.items[0].w, t.items[0].h, t.items[0].lw]), [0, 400, 5, 3]);
  const tx = t.items[1];
  assert.notStrictEqual(tx.id, "x", "duplicate id renamed");
  assert.deepStrictEqual(plain([tx.text, tx.size, tx.align, tx.valign, tx.color, tx.h]), ["bHi/b", 20, "left", "middle", "normal", 4]);
});

test("values: from the src/03g cells (page title + description), own attributes added", () => {
  const v = W.simideTitleBlockValuesFromCells(W.simideTitleBlockCells(CTX), { approved_by: "Ana <x>", "Bad Key": "no" });
  assert.deepStrictEqual(
    plain([v.project, v.drawing, v.description, v.page, v.node, v.format, v.drawn_by, v.revision, v.date, v.approved_by, "Bad Key" in v]),
    ["Pump house", "Main circuit - I2C bus", "I2C bus", "3 / 7", "Mega 1", "A3 420x297 mm", "QA", "B", "2026-11-21", "Ana x", false],
  );
});

test("render: default template shows every value with data-tb-key, labels as text, frame drawn", () => {
  const v = W.simideTitleBlockValuesFromCells(W.simideTitleBlockCells(CTX), {});
  const svg = W.simideRenderTitleBlockTemplate(W.simideDefaultTitleBlockTemplate(), v, {
    x: 100,
    y: 50,
    w: 1440,
    h: 256,
    plotStyle: "white",
  });
  assert.ok(svg.startsWith('<g data-simide-layer="title-block"'));
  assert.ok(svg.includes('data-tb-key="page">3 / 7<') && svg.includes('data-tb-key="project">Pump house<') && svg.includes(">PROJECT<"));
  assert.ok(svg.includes('<rect x="100" y="50" width="1440" height="256" fill="none"'), "outer frame rectangle at 8 units/mm");
  assert.ok(!svg.includes("data-tb-item"), "editor ids only in the editor");
  assert.ok(
    W.simideRenderTitleBlockTemplate(W.simideDefaultTitleBlockTemplate(), v, { w: 180, h: 32, editor: true }).includes(
      'data-tb-item="a_page"',
    ),
  );
});

test("render: alignment inside the box — anchor + x for left / center / right, baseline for top / middle / bottom", () => {
  const mk = (align, valign) => ({
    w: 100,
    h: 20,
    items: [{ id: "t", type: "text", x: 10, y: 0, w: 40, h: 20, text: "AB", size: 4, align, valign }],
  });
  const pos = (align, valign) => {
    const m = W.simideRenderTitleBlockTemplate(mk(align, valign), {}, { w: 100, h: 20 }).match(
      /<text x="([0-9.]+)" y="([0-9.]+)"[^>]*text-anchor="(\w+)"/,
    );
    return [+m[1], +m[2], m[3]];
  };
  assert.deepStrictEqual(pos("left", "top").slice(0, 1).concat(pos("left", "top")[2]), [11.2, "start"]);
  assert.deepStrictEqual([pos("center", "top")[0], pos("center", "top")[2]], [30, "middle"]);
  assert.deepStrictEqual([pos("right", "top")[0], pos("right", "top")[2]], [48.8, "end"]);
  const yt = pos("left", "top")[1],
    ym = pos("left", "middle")[1],
    yb = pos("left", "bottom")[1];
  assert.ok(yt < ym && ym < yb, `baselines ${yt} < ${ym} < ${yb}`);
  assert.ok(Math.abs(ym - (10 + 4 * 0.35)) < 0.01, "middle baseline centres the cap height");
});

test("render: attribute with no value shows '-', own attribute value shown, long values shrink then shorten, scale to box", () => {
  const t = {
    w: 60,
    h: 10,
    attributes: [{ key: "customer", label: "Customer" }],
    items: [
      { id: "a", type: "attr", x: 0, y: 0, w: 30, h: 10, key: "customer", size: 3 },
      { id: "b", type: "attr", x: 30, y: 0, w: 30, h: 10, key: "missing", size: 3 },
    ],
  };
  const svg = W.simideRenderTitleBlockTemplate(t, { customer: "X".repeat(16) }, { w: 120, h: 20 });
  assert.ok(svg.includes(`data-tb-key="customer">${"X".repeat(16)}<`) && svg.includes('data-tb-key="missing">-<'));
  const fsA = +svg.match(/font-size="([0-9.]+)"[^>]*data-tb-key="customer"/)[1];
  assert.ok(
    fsA < 6 && fsA >= 2.5 * 2 - 0.01,
    "16 chars in 30 mm at 3 mm shrink (scaled x2), never below the ISO 3098 minimum (2.5 mm em): " + fsA,
  );
  const min = W.simideRenderTitleBlockTemplate(t, { customer: "X".repeat(20) }, { w: 120, h: 20 });
  assert.ok(
    +min.match(/font-size="([0-9.]+)"[^>]*data-tb-key="customer"/)[1] >= 5 && /data-tb-key="customer">X+\.\.\.</.test(min),
    "too long at the minimum size -> shortened, not smaller (P49)",
  );
  const long = W.simideRenderTitleBlockTemplate(t, { customer: "Y".repeat(200) }, { w: 60, h: 10 });
  assert.ok(/data-tb-key="customer">Y+\.\.\.</.test(long));
  const sa = W.simideTitleBlockTemplateSvg(t, {}, { w: 300, h: 50 });
  assert.ok(
    sa.startsWith('<svg xmlns="http://www.w3.org/2000/svg" data-simide-title-block="1" width="300" height="50" viewBox="0 0 300 50">'),
  );
});

test("hit test: text / attribute before rectangles, smallest box first, nothing outside", () => {
  const t = W.simideDefaultTitleBlockTemplate();
  assert.strictEqual(W.simideTitleBlockHitTest(t, 165, 26), "a_page", "attribute wins over its label (same box, later) and the rectangles");
  t.items = t.items.filter((i) => i.type === "rect");
  assert.strictEqual(W.simideTitleBlockHitTest(t, 165, 26), "r_page", "smallest rectangle wins over the frame");
  assert.strictEqual(W.simideTitleBlockHitTest(t, 500, 25), null);
});

test("hit test with the Pick filter: Rect ignores texts / attributes even on top of them, Text / Attr pick only their kind", () => {
  const t = W.simideDefaultTitleBlockTemplate();
  assert.strictEqual(W.simideTitleBlockHitTest(t, 165, 26, "all"), "a_page", "All: attribute on top");
  assert.strictEqual(W.simideTitleBlockHitTest(t, 165, 26, "rect"), "r_page", "Rect: the cell line, not its texts");
  assert.strictEqual(W.simideTitleBlockHitTest(t, 165, 26, "text"), "l_page", "Text: the label");
  assert.strictEqual(W.simideTitleBlockHitTest(t, 165, 26, "attr"), "a_page");
  assert.strictEqual(
    W.simideTitleBlockHitTest({ w: 50, h: 10, items: [{ id: "r", type: "rect", x: 0, y: 0, w: 50, h: 10 }] }, 5, 5, "text"),
    null,
    "nothing of that kind",
  );
  assert.deepStrictEqual(
    plain(W.simideTitleBlockHitTestAll(t, 165, 26, "rect")),
    ["r_page", "frame"],
    "the outer frame is reachable as the next item underneath",
  );
  assert.deepStrictEqual(plain(W.simideTitleBlockHitTestAll(t, 165, 26)), ["a_page", "l_page", "r_page", "frame"]);
});

test("page frame uses the template size: 8 units per mm, bottom-right inside the zone strips", () => {
  const frame = W.simidePageFrameOf({});
  const r = W.simideTitleBlockRect(frame, 0, 0, { w: 150, h: 40 });
  const fr = W.simidePageFrameRect(frame, 0, 0);
  assert.deepStrictEqual(plain([r.w, r.h, r.x + r.w, r.y + r.h]), [1200, 320, fr.x + fr.w - frame.zone, fr.y + fr.h - frame.zone]);
  const svg = W.simidePageFrameSvg(frame, { pageNum: 1, titleBlockSvg: '<g data-simide-layer="title-block"></g>' });
  assert.ok(svg.includes('<g data-simide-layer="title-block"></g>') && !svg.includes("A3 · P.1"));
});

test("strip template (Permintaan 74): same ISO 7200 fields, A4 landscape 287 x 20 mm, fit to the frame width, ISO 3098 text sizes", () => {
  const t = W.simideStripTitleBlockTemplate();
  const n = W.simideNormalizeTitleBlockTemplate(t);
  assert.deepStrictEqual(plain([n.w, n.h, n.fit, n.items.length]), [287, 20, "width", 43]);
  assert.ok(
    n.items.filter((i) => i.type === "text").every((i) => i.size >= 1.8) &&
      n.items.filter((i) => i.type === "attr").every((i) => i.size >= 2.5),
    "ISO 3098 minimum heights",
  );
  const keys = n.items
    .filter((i) => i.type === "attr")
    .map((i) => i.key)
    .sort();
  assert.deepStrictEqual(
    plain(keys),
    plain(
      W.simideDefaultTitleBlockTemplate()
        .items.filter((i) => i.type === "attr")
        .map((i) => i.key)
        .sort(),
    ),
    "same fields as the compact one",
  );
  assert.strictEqual(W.simideNormalizeTitleBlockTemplate(Object.assign({}, t, { fit: "bogus" })).fit, undefined);
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exitCode = failed ? 1 : 0;
