#!/usr/bin/env node
// SimIDE — Node tests for src/03g (EPLAN-style pages, Phase 1): page frame, columns / rows, "/page.column"
// cross-references, frame SVG, page reordering, page duplication plan and the multi-page PDF assembler.
// No npm packages: run with `node tests_js/test_schematic_pages.js`.
"use strict";
const { esmScript } = require("./esm_source.js");

const fs = require("fs");
const path = require("path");
const vm = require("vm");
const assert = require("assert");

const ROOT = path.resolve(__dirname, "..");
const SRC = esmScript(fs.readFileSync(path.join(ROOT, "src/03g_schematic_pages_eplan.js"), "utf8"));
const a = SRC.indexOf("// @@SIMIDE_PAGES_BEGIN"),
  b = SRC.indexOf("// @@SIMIDE_PAGES_END");
if (a < 0 || b < 0) throw new Error("markers not found");
const W = { console, TextEncoder };
W.window = W;
W.globalThis = W;
vm.createContext(W);
vm.runInContext(require("fs").readFileSync(require("path").join(__dirname, "..", "src/00b_esm_modules.gen.js"), "utf8"), W, {
  filename: "src00b_esm_modules.gen.js",
}); // CLEAN-4b: ES modules (published by the slices below)
vm.runInContext(SRC.slice(a, b), W, { filename: "src03g_pure.js" });
const plain = (x) => JSON.parse(JSON.stringify(x));
const PAD_X = 10000,
  PAD_Y = 7500;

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
console.log("SimIDE schematic pages (EPLAN Phase 1) tests");

test("frame defaults (A3, 10 x 6) and sanitised overrides", () => {
  const f = W.simidePageFrameOf({});
  assert.deepStrictEqual([f.format, f.width, f.height, f.cols, f.rows, f.show], ["A3", 3360, 2376, 10, 6, true]);
  const g = W.simidePageFrameOf({ pageFrame: { cols: 999, rows: 0, width: "abc", show: false } });
  assert.deepStrictEqual([g.cols, g.rows, g.width, g.show], [50, 1, 3360, false]);
});

test("columns and rows of plane coordinates (edges, clamping outside the frame)", () => {
  const f = W.simidePageFrameOf({ pageFrame: { originX: 0, originY: 0 } });
  const x = (c) => PAD_X + (c - 1) * 336 + 1;
  assert.strictEqual(W.simidePageColumnAt(f, x(1), PAD_X), 1);
  assert.strictEqual(W.simidePageColumnAt(f, x(4), PAD_X), 4);
  assert.strictEqual(W.simidePageColumnAt(f, PAD_X + 3359, PAD_X), 10);
  assert.strictEqual(W.simidePageColumnAt(f, PAD_X - 500, PAD_X), 1, "left of the frame -> column 1");
  assert.strictEqual(W.simidePageColumnAt(f, PAD_X + 9000, PAD_X), 10, "right of the frame -> last column");
  assert.strictEqual(W.simidePageRowAt(f, PAD_Y + 10, PAD_Y), "A");
  assert.strictEqual(W.simidePageRowAt(f, PAD_Y + 2370, PAD_Y), "F");
  assert.strictEqual(W.simideFormatXref(3, 4), "/3.4");
  assert.strictEqual(W.simidePageIsInsideFrame(f, PAD_X + 5, PAD_Y + 5, PAD_X, PAD_Y), true);
  assert.strictEqual(W.simidePageIsInsideFrame(f, PAD_X - 5, PAD_Y + 5, PAD_X, PAD_Y), false);
});

test("frame SVG: border, every column number twice, every row letter twice, escaped page label", () => {
  const f = W.simidePageFrameOf({});
  const svg = W.simidePageFrameSvg(f, {
    padX: PAD_X,
    padY: PAD_Y,
    plotStyle: "white",
    pageNum: 2,
    pageCount: 5,
    pageTitle: "Pump <A> & B",
  });
  assert.ok(/data-simide-layer="page-frame"/.test(svg));
  for (let c = 1; c <= 10; c++) assert.strictEqual((svg.match(new RegExp(`>${c}</text>`, "g")) || []).length, 2, `column ${c}`);
  for (const r of "ABCDEF") assert.strictEqual((svg.match(new RegExp(`>${r}</text>`, "g")) || []).length, 2, `row ${r}`);
  assert.ok(svg.includes("A3 · P.2 / 5 · Pump &lt;A&gt; &amp; B"), "label escaped");
  assert.ok(!/<script|on\w+=/i.test(svg));
  assert.ok(svg.includes('stroke="#334155"'), "light plot style colours");
});

test("reorder list: move, clamp, no-op", () => {
  assert.deepStrictEqual(plain(W.simideReorderList(["a", "b", "c", "d"], 3, 0)), ["d", "a", "b", "c"]);
  assert.deepStrictEqual(plain(W.simideReorderList(["a", "b", "c"], 0, 99)), ["b", "c", "a"]);
  assert.deepStrictEqual(plain(W.simideReorderList(["a", "b"], 1, 1)), ["a", "b"]);
});

test("duplicate page plan: copies devices + internal conductors, new ids, no manual tag, no cut flag", () => {
  const schem = {
    parts: [
      { id: "k1", schemPageId: "page_2", attrs: { deviceTag: "-K7", schemPageId: "page_2" }, label: "Relay" },
      { id: "s1", schemPageId: "page_2", attrs: { schemPageId: "page_2" } },
      { id: "k1_p2", schemPageId: "page_1", attrs: {} },
      { id: "mcu", schemPageId: "page_1", attrs: {} },
    ],
    connections: [
      ["s1:1", "k1:A1", "#fff", [], { id: "w1", cut: true }],
      ["mcu:7", "k1:A2", "#fff", [], { id: "w2" }],
    ],
  };
  const plan = W.simidePlanDuplicatePage(schem, "page_2", "page_3", (p) => p.schemPageId);
  assert.deepStrictEqual(plain(plan.parts.map((p) => p.id)), ["k1_p3", "s1_p2"], "k1_p2 already taken -> k1_p3");
  assert.ok(plan.parts.every((p) => p.schemPageId === "page_3" && p.attrs.schemPageId === "page_3"));
  assert.strictEqual(plan.parts[0].attrs.deviceTag, undefined, "manual device tag dropped");
  assert.strictEqual(plan.parts[0].label, "Relay (k1_p3)");
  assert.strictEqual(plan.connections.length, 1, "only the conductor with both ends on the page");
  assert.deepStrictEqual(plain(plan.connections[0].slice(0, 2)), ["s1_p2:1", "k1_p3:A1"]);
  assert.strictEqual(plan.connections[0][4].id, "w1_page_3");
  assert.strictEqual(plan.connections[0][4].cut, undefined);
  assert.strictEqual(schem.parts[0].attrs.deviceTag, "-K7", "source untouched");
});

function checkPdf(bytes) {
  const txt = Buffer.from(bytes).toString("latin1");
  const pos = txt.lastIndexOf("\nxref\n") + 1;
  const lines = txt.slice(pos).split("\n");
  const size = parseInt(lines[1].split(" ")[1], 10);
  for (let i = 1; i < size; i++) {
    const off = parseInt(lines[2 + i].slice(0, 10), 10);
    assert.strictEqual(txt.slice(off, off + `${i} 0 obj`.length), `${i} 0 obj`, `object ${i} offset`);
  }
  const sx = parseInt(txt.slice(txt.lastIndexOf("startxref\n") + 10), 10);
  assert.strictEqual(txt.slice(sx, sx + 5), "xref\n");
  assert.ok(txt.startsWith("%PDF-1.4\n") && txt.endsWith("%%EOF\n"));
  return txt;
}

test("PDF assembler: one page, valid xref, no outline when disabled", () => {
  const txt = checkPdf(W.simidePdfAssemble([{ content: "0 0 m 10 10 l S\n", ptW: 1190.55, ptH: 841.89 }], { outline: false }));
  assert.ok(/\/Count 1/.test(txt) && !/\/Outlines/.test(txt));
  assert.ok(/\/MediaBox \[0 0 1190\.55 841\.89\]/.test(txt));
});

test("PDF assembler: three pages with bookmarks (UTF-16 titles) pointing at each page", () => {
  const pages = [1, 2, 3].map((n) => ({
    content: `BT /F1 12 Tf 10 10 Td (PAGE ${n}/3) Tj ET\n`,
    ptW: 1190.55,
    ptH: 841.89,
    title: `P.${n} Pompa — ${n}`,
  }));
  const txt = checkPdf(W.simidePdfAssemble(pages, { outline: true }));
  assert.ok(/\/Kids \[7 0 R 9 0 R 11 0 R\] \/Count 3/.test(txt));
  assert.ok(/\/PageMode \/UseOutlines/.test(txt));
  assert.strictEqual((txt.match(/\/Dest \[(7|9|11) 0 R \/Fit\]/g) || []).length, 3);
  assert.ok(txt.includes("/Title <FEFF0050002E003100200050006F006D007000610020201400200031>"), "UTF-16BE title with em dash");
  ["PAGE 1/3", "PAGE 2/3", "PAGE 3/3"].forEach((t) => assert.ok(txt.includes(t), t));
  assert.throws(() => W.simidePdfAssemble([], {}), /no pages/);
});

test("title block: project fields normalised like the bridge (known keys, no control chars or <>, 80 chars)", () => {
  const t = W.simideNormalizeTitleBlock({ project: "Pump <b>house</b>\u0007 " + "p".repeat(100), drawn_by: null, revision: 3, extra: "x" });
  assert.deepStrictEqual(Object.keys(t).sort(), ["drawn_by", "project", "revision"]);
  assert.ok(!/[<>\u0007]/.test(t.project));
  assert.strictEqual(t.project.length, 80);
  assert.deepStrictEqual([t.drawn_by, t.revision], ["", "3"]);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(W.simideNormalizeTitleBlock(null))), { project: "", drawn_by: "", revision: "" });
});

test("title block cells: page sheet vs layout sheet, format size, empty fields shown as '-'", () => {
  const cells = W.simideTitleBlockCells({
    project: { project: "Pump house", drawn_by: "", revision: "B" },
    drawing: "Main circuit",
    description: "I2C bus",
    node: "Mega 1",
    format: "a3",
    pageNum: 3,
    pageTotal: 7,
    date: "2026-11-21",
  });
  const by = Object.fromEntries(cells.map((c) => [c.key, c]));
  assert.deepStrictEqual(JSON.parse(JSON.stringify(cells.map((c) => c.key))), [
    "project",
    "date",
    "drawing",
    "node",
    "drawn_by",
    "revision",
    "format",
    "page",
  ]);
  assert.deepStrictEqual(
    [
      by.project.value,
      by.drawn_by.value,
      by.revision.value,
      by.format.value,
      by.page.value,
      by.page.label,
      by.drawing.label,
      by.drawing.detail,
    ],
    ["Pump house", "-", "B", "A3 420x297 mm", "3 / 7", "PAGE", "PAGE TITLE", "I2C bus"],
  );
  // every row of the 4-column grid is filled exactly once
  for (let row = 0; row < 3; row++)
    assert.strictEqual(
      cells.filter((c) => c.row === row).reduce((s, c) => s + c.span, 0),
      4,
      "row " + row,
    );
  const lay = Object.fromEntries(
    W.simideTitleBlockCells({ project: {}, drawing: "Layout 2", format: "A2", widthMm: 420, heightMm: 594, sheet: "2 / 3" }).map((c) => [
      c.key,
      c,
    ]),
  );
  assert.deepStrictEqual(
    [lay.page.label, lay.page.value, lay.drawing.label, lay.format.value, lay.project.value],
    ["SHEET", "2 / 3", "DRAWING", "A2 420x594 mm", "-"],
  );
});

test("title block SVG: one drawing for frame / screen / PDF — escaped text, long values shrink before they are shortened", () => {
  const cells = W.simideTitleBlockCells({
    project: { project: "A & B <plant>" },
    drawing: "X".repeat(30),
    node: "N".repeat(300),
    format: "A3",
    pageNum: 1,
    pageTotal: 1,
    date: "2026-11-21",
  });
  const svg = W.simideTitleBlockSvg(cells, { w: 450, h: 108, plotStyle: "white" });
  assert.ok(
    svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg" data-simide-title-block="1" width="450" height="108" viewBox="0 0 450 108">'),
  );
  assert.ok(svg.includes(">A &amp; B plant<"), "control chars / <> stripped, & escaped");
  const sizeOf = (key) => parseFloat(svg.match(new RegExp(`font-size="([0-9.]+)"[^>]*data-tb-key="${key}"`))[1]);
  const textOf = (key) => svg.match(new RegExp(`data-tb-key="${key}">([^<]*)<`))[1];
  assert.ok(sizeOf("drawing") < sizeOf("revision") * 1.1, "30-char page title shrinks");
  assert.strictEqual(textOf("drawing"), "X".repeat(30), "and still fits completely");
  assert.ok(textOf("node").endsWith("...") && textOf("node").length < 300, "a 300-char node name is shortened");
  assert.ok(Math.abs(sizeOf("node") - sizeOf("revision") * 0.62) < 0.02, "after shrinking to the 62 % floor");
  assert.ok(
    svg.includes('fill="#ffffff"') && W.simideTitleBlockSvg(cells, { w: 450, h: 108, plotStyle: "blueprint" }).includes('fill="#0b1220"'),
    "paper colour follows the plot style",
  );
});

test("page frame: title block replaces the one-line label, bottom-right inside the zone strips (180 x 30 mm on A3)", () => {
  const frame = W.simidePageFrameOf({});
  const r = W.simideTitleBlockRect(frame, 10000, 7500);
  const fr = W.simidePageFrameRect(frame, 10000, 7500);
  assert.deepStrictEqual([r.w, r.h], [1440, 240], "8 units per mm");
  assert.strictEqual(r.x + r.w, fr.x + fr.w - frame.zone);
  assert.strictEqual(r.y + r.h, fr.y + fr.h - frame.zone);
  const cells = W.simideTitleBlockCells({
    project: { project: "P" },
    drawing: "Main",
    node: "N1",
    format: "A3",
    pageNum: 2,
    pageTotal: 5,
    date: "2026-11-21",
  });
  const withTb = W.simidePageFrameSvg(frame, { padX: 10000, padY: 7500, pageNum: 2, pageCount: 5, pageTitle: "Main", titleBlock: cells });
  assert.ok(withTb.includes('data-simide-layer="title-block"') && withTb.includes('data-tb-key="page">2 / 5<'));
  assert.ok(!withTb.includes("A3 · P.2"), "no second page label");
  const label = W.simidePageFrameSvg(frame, { padX: 10000, padY: 7500, pageNum: 2, pageCount: 5, pageTitle: "Main" });
  assert.ok(label.includes("A3 · P.2 / 5") && !label.includes("title-block"), "without cells the old label stays");
  const small = W.simidePageFrameOf({ pageFrame: { width: 1680, height: 1188 } });
  const rs = W.simideTitleBlockRect(small, 0, 0);
  assert.deepStrictEqual([rs.w, rs.h], [720, 120], "scales with the frame");
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exitCode = failed ? 1 : 0;
