#!/usr/bin/env node
// SimIDE — Node tests for src/03j (pages as sheets, Request 35): sheet formats, frames per page (src/03g), viewport
// and named-view normalisation, viewport content, and the v1 -> v2 diagram migration that converts Paper Layouts into
// pages. No npm packages: `node tests_js/test_sheets_viewports.js`.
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
vm.runInContext(require("fs").readFileSync(require("./esm_core_script.js").esmCoreFile(), "utf8"), W, {
  filename: "esm_core_for_tests.js",
}); // CLEAN-4b: ES modules (published by the slices below)
vm.runInContext(slice(read("src/03j_sheets_and_viewports.js"), "// @@SIMIDE_SHEETS_BEGIN", "// @@SIMIDE_SHEETS_END"), W, {
  filename: "src03j_pure.js",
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
console.log("SimIDE sheets + viewports tests");

test("sheet format: ISO sizes, orientation, custom clamped, unknown -> fallback", () => {
  const n = (f) => plain(W.simideNormalizeSheetFormat(f));
  assert.deepStrictEqual(n(undefined), { size: "A3", orientation: "landscape", w_mm: 420, h_mm: 297 });
  assert.deepStrictEqual(n({ size: "a2", orientation: "portrait" }), { size: "A2", orientation: "portrait", w_mm: 420, h_mm: 594 });
  assert.deepStrictEqual(n({ size: "custom", w_mm: 99999, h_mm: 50 }), { size: "custom", orientation: "landscape", w_mm: 5000, h_mm: 100 });
  assert.strictEqual(n({ size: "B5" }).size, "A3");
  assert.strictEqual(n({ size: "B5" }, { size: "A1" }) && W.simideNormalizeSheetFormat({ size: "B5" }, { size: "A1" }).size, "A1");
  assert.deepStrictEqual(
    plain(W.simideSheetFormatOf({ sheet: null }, { size: "A4" })),
    { size: "A4", orientation: "landscape", w_mm: 297, h_mm: 210 },
    "page without sheet -> project default",
  );
  assert.strictEqual(W.simideSheetFormatOf({ sheet: { size: "A0" } }, { size: "A4" }).size, "A0", "page override wins");
});

test("frame for a sheet: 8 units per mm; A3 landscape exactly 10 x 6 (3360 x 2376); others ~42 x 50 mm zones", () => {
  const f = (s) => plain(W.simideFrameForSheet(s));
  const a3 = f({ size: "A3" });
  assert.deepStrictEqual([a3.width, a3.height, a3.cols, a3.rows, a3.format], [3360, 2376, 10, 6, "A3"]);
  const a2 = f({ size: "A2" });
  assert.deepStrictEqual([a2.width, a2.height, a2.cols, a2.rows], [4752, 3360, 14, 8]);
  const a4p = f({ size: "A4", orientation: "portrait" });
  assert.deepStrictEqual([a4p.width, a4p.height, a4p.cols, a4p.rows, a4p.format], [1680, 2376, 5, 6, "A4 portrait"]);
  const tiny = f({ size: "custom", w_mm: 100, h_mm: 100 });
  assert.deepStrictEqual([tiny.cols, tiny.rows, tiny.format], [4, 3, "100x100"], "minimum 4 x 3");
});

test("page frame (src/03g) follows the page's own sheet, then an explicit pageFrame, then the project default", () => {
  const schem = { activeSchemPageId: "p2", schemPages: [{ id: "p1" }, { id: "p2", sheet: { size: "A2" } }] };
  assert.deepStrictEqual(plain([W.simidePageFrameOf(schem).width, W.simidePageFrameOf(schem).cols]), [4752, 14], "active page p2 = A2");
  assert.strictEqual(W.simidePageFrameOf(schem, "p1").width, 3360, "p1 without sheet = A3 default");
  W.__simideProjectSheetFormat = { size: "A4" };
  try {
    assert.strictEqual(W.simidePageFrameOf(schem, "p1").width, 2376, "project default A4");
    assert.strictEqual(
      W.simidePageFrameOf(Object.assign({ pageFrame: { width: 1680, height: 1188 } }, schem), "p1").width,
      1680,
      "explicit pageFrame size beats the project default",
    );
    assert.strictEqual(
      W.simidePageFrameOf(Object.assign({ pageFrame: { width: 1680, height: 1188 } }, schem), "p2").width,
      4752,
      "page sheet beats everything",
    );
  } finally {
    delete W.__simideProjectSheetFormat;
  }
  const fr = W.simidePageFrameOf({ pageFrame: { show: false } }, "x");
  assert.strictEqual(fr.show, false, "frame visibility kept");
});

test("viewport normalisation: bounds, enums, source, content kinds, ids", () => {
  const v = plain(
    W.simideNormalizeViewport(
      {
        id: "../x",
        x_mm: "12.345",
        w_mm: 1,
        h_mm: 1e9,
        mode: "3d",
        source: { type: "sub", id: "btn panel" },
        content: { kind: "parts", partIds: ["mcu1", "bad id", 7], padding_mm: -4 },
        scale: 0,
        title: "<b>T</b>",
        show_title: 0,
        show_grid: 1,
      },
      2,
    ),
  );
  assert.deepStrictEqual(v, {
    id: "vp3",
    x_mm: 12.35,
    y_mm: 10,
    w_mm: 10,
    h_mm: 5000,
    mode: "wiring",
    source: { type: "main" },
    content: { kind: "parts", partIds: ["mcu1", "7"], padding_mm: 0 },
    scale: 0.01,
    title: "bT/b",
    show_title: false,
    show_border: true,
    show_grid: true,
    background: "white",
  });
  assert.deepStrictEqual(
    plain(
      W.simideNormalizeViewport({
        content: { kind: "named_view", viewId: "nv1" },
        mode: "schematic",
        source: { type: "sub", id: "btn_panel" },
      }).content,
    ),
    { kind: "named_view", viewId: "nv1" },
  );
  assert.deepStrictEqual(
    plain(W.simideNormalizeViewport({ content: { kind: "named_view" } }).content),
    { kind: "all" },
    "named view without id -> all",
  );
  assert.strictEqual(W.simideNormalizeViewport({ scale: "fit" }).scale, "fit");
});

test("viewport geometry and content: plane rect at 8 units/mm; parts bbox + missing parts; named view; source missing", () => {
  const r = plain(W.simideViewportPlaneRect({ x: 9880, y: 7380, w: 3360, h: 2376 }, { x_mm: 10, y_mm: 20, w_mm: 100, h_mm: 50 }));
  assert.deepStrictEqual(r, { x: 9960, y: 7540, w: 800, h: 400 });
  const ctx = {
    partBox: (id) => ({ a: { x: 0, y: 0, w: 10, h: 10 }, b: { x: 100, y: 50, w: 20, h: 20 } })[id] || null,
    namedView: (id) => (id === "nv1" ? { rect: { x: 1, y: 2, w: 3, h: 4 } } : null),
  };
  const c = W.simideViewportContentRect({ content: { kind: "parts", partIds: ["a", "b", "gone"], padding_mm: 0 } }, ctx);
  assert.deepStrictEqual(plain([c.rect, c.missing, c.empty]), [{ x: 0, y: 0, w: 120, h: 70 }, ["gone"], false]);
  assert.ok(/no longer exist/.test(c.warning));
  assert.strictEqual(W.simideViewportContentRect({ content: { kind: "parts", partIds: ["gone"] } }, ctx).warning, "Source missing");
  assert.deepStrictEqual(plain(W.simideViewportContentRect({ content: { kind: "named_view", viewId: "nv1" } }, ctx).rect), {
    x: 1,
    y: 2,
    w: 3,
    h: 4,
  });
  assert.strictEqual(W.simideViewportContentRect({ content: { kind: "named_view", viewId: "nv9" } }, ctx).warning, "Named view missing");
  assert.strictEqual(W.simideViewportContentRect({ content: { kind: "all" } }, ctx).rect, null, "all = fit everything");
});

const V1 = {
  version: 1,
  author: "x",
  parts: [{ id: "mcu1", type: "wokwi-arduino-mega" }],
  connections: [],
  schemPages: [{ id: "page_1", num: 1, title: "Page 1 — Main Circuit" }],
  futureKey: { keep: true },
  active_layout_id: "layout_2",
  layouts_file: "layouts.json",
  node_manifest: { layouts_file: "layouts.json", diagram_file: "diagram.json" },
  layouts: [
    {
      id: "layout_1",
      name: "Layout 1 (Main A3)",
      paperSize: "A3",
      drawingTitle: "MAIN",
      viewports: [{ id: "vp_a", sourceKey: "active:main", x: 18, y: 18, w: 1330, h: 810, title: "VP-1", showHeader: true }],
    },
    {
      id: "layout_2",
      name: "Layout 2 (A2)",
      paperSize: "A2",
      viewports: [{ id: "vp_b", sourceKey: "active:sub:btn_panel", x: 834, y: 18, w: 795, h: 545, pageId: "page_1", showHeader: false }],
    },
    { id: "layout_3", name: "Letter", paperSize: "LETTER", orientation: "portrait", viewports: [] },
  ],
};

test("migration v1 -> v2: every Paper Layout becomes a page (size, title, viewports in mm), layouts archived, unknown keys kept", () => {
  const before = JSON.stringify(V1);
  const m = W.simideMigrateDiagram(V1);
  assert.strictEqual(JSON.stringify(V1), before, "input untouched");
  const d = m.diagram;
  assert.deepStrictEqual(plain([m.changed, m.readOnly, m.from, d.schema_version, m.notes.length]), [
    true,
    false,
    1,
    W.SIMIDE_DIAGRAM_SCHEMA,
    3,
  ]);
  assert.deepStrictEqual(
    plain(d.schemPages.map((p) => [p.id, p.title, p.sheet && p.sheet.size, p.sheet && p.sheet.orientation, (p.viewports || []).length])),
    [
      ["page_1", "Page 1 — Main Circuit", null, null, 0],
      ["lay_1", "MAIN", "A3", "landscape", 1],
      ["lay_2", "Layout 2 (A2)", "A2", "landscape", 1],
      ["lay_3", "Letter", "custom", "portrait", 0],
    ],
  );
  const v1 = d.schemPages[1].viewports[0];
  assert.deepStrictEqual(
    plain([v1.x_mm, v1.y_mm, v1.w_mm, v1.h_mm, v1.mode, v1.source, v1.content, v1.show_title, v1.title]),
    [10.2, 10.2, 399, 243, "wiring", { type: "main" }, { kind: "all" }, true, "VP-1"],
    "A3 = 1400 px / 420 mm",
  );
  const v2 = d.schemPages[2].viewports[0];
  assert.deepStrictEqual(plain([v2.mode, v2.source, v2.content, v2.show_title, v2.migrated_from]), [
    "schematic",
    { type: "sub", id: "btn_panel" },
    { kind: "all", pageId: "page_1" },
    false,
    { layout: "layout_2", viewport: "vp_b" },
  ]);
  assert.deepStrictEqual(plain([d.schemPages[3].sheet.w_mm, d.schemPages[3].sheet.h_mm]), [216, 279], "Letter portrait as custom mm");
  assert.ok(!("layouts" in d) && !("active_layout_id" in d) && !("layouts_file" in d) && !("layouts_file" in d.node_manifest));
  assert.strictEqual(d.legacy_layouts.layouts.length, 3, "old layouts archived untouched");
  assert.strictEqual(d.legacy_layouts.active_layout_id, "layout_2");
  assert.deepStrictEqual(plain([d.futureKey, d.namedViews, d.parts.length]), [{ keep: true }, [], 1]);
});

test("migration is idempotent, keeps v2 files as they are, and a newer schema is read-only", () => {
  const once = W.simideMigrateDiagram(V1).diagram;
  const twice = W.simideMigrateDiagram(once);
  assert.deepStrictEqual(plain([twice.changed, twice.readOnly]), [false, false]);
  assert.strictEqual(JSON.stringify(twice.diagram), JSON.stringify(once));
  const newer = { schema_version: 7, parts: [], connections: [], layouts: [{ id: "x" }] };
  const r = W.simideMigrateDiagram(newer);
  assert.deepStrictEqual(plain([r.readOnly, r.changed, r.from]), [true, false, 7]);
  assert.strictEqual(r.diagram, newer, "untouched");
  const bare = W.simideMigrateDiagram({ parts: [], connections: [] }).diagram;
  assert.deepStrictEqual(
    plain([bare.schema_version, bare.schemPages.map((p) => p.id), "legacy_layouts" in bare]),
    [W.SIMIDE_DIAGRAM_SCHEMA, ["page_1"], false],
    "no layouts: only the page_1 default and v2",
  );
  const clash = W.simideMigrateDiagram({
    parts: [],
    connections: [],
    schemPages: [{ id: "lay_1" }],
    layouts: [{ id: "a", name: "A" }],
  }).diagram;
  assert.deepStrictEqual(plain(clash.schemPages.map((p) => p.id)), ["lay_1", "lay_1_"], "page ids stay unique");
});

test("frame adjust (Request 38): move + proportional scale, paper ratio kept, title block constant on paper", () => {
  const sheet = { size: "A3", orientation: "landscape", w_mm: 420, h_mm: 297 };
  const mk = (adj) => ({ schemPages: [{ id: "p1", name: "P1", sheet, frameAdjust: adj }], activeSchemPageId: "p1" });
  const f1 = W.simidePageFrameOf(mk(null), "p1");
  const f2 = W.simidePageFrameOf(mk({ dx: 40, dy: -16, scale: 0.5 }), "p1");
  assert.deepStrictEqual(plain([f1.width, f1.height, f1.scale]), [3360, 2376, 1]);
  assert.deepStrictEqual(
    plain([f2.width, f2.height, f2.originX - f1.originX, f2.originY - f1.originY, f2.scale, f2.mmScale]),
    [1680, 1188, 40, -16, 0.5, 0.5],
  );
  assert.ok(Math.abs(f2.width / f2.height - f1.width / f1.height) < 1e-9, "proportional");
  const r1 = W.simideTitleBlockRect(f1, 0, 0),
    r2 = W.simideTitleBlockRect(f2, 0, 0);
  assert.ok(
    Math.abs(r2.w / f2.width - r1.w / f1.width) < 1e-9 && Math.abs(r2.h / f2.height - r1.h / f1.height) < 1e-9,
    "same share of the paper -> same printed mm",
  );
  assert.deepStrictEqual(plain(W.simideNormalizeFrameAdjust({ dx: 1e9, dy: "x", scale: 99 })), { dx: 50000, dy: 0, scale: 5 });
  assert.strictEqual(W.simideNormalizeFrameAdjust({ scale: 0.01 }).scale, 0.2);
  const a2 = W.simidePageFrameOf({ schemPages: [{ id: "p", sheet: { size: "A2", orientation: "landscape", w_mm: 594, h_mm: 420 } }] }, "p");
  assert.ok(Math.abs(W.simideTitleBlockRect(a2, 0, 0).w - 180 * 8) < 1e-6, "A2 title block is 180 mm, not stretched with the paper");
});

test("viewport rect follows the frame scale; annotative SVG text = size x frame scale", () => {
  const vp = { x_mm: 10, y_mm: 20, w_mm: 100, h_mm: 50 };
  assert.deepStrictEqual(plain(W.simideViewportPlaneRect({ x: 0, y: 0 }, vp, 0.5)), { x: 40, y: 80, w: 400, h: 200 });
  assert.deepStrictEqual(plain(W.simideViewportPlaneRect({ x: 0, y: 0 }, vp)), { x: 80, y: 160, w: 800, h: 400 });
  const svg = '<text font-size="8">A</text><text style="font-size: 10px">B</text><text font-size="6px">C</text>';
  assert.strictEqual(
    W.simideScaleSvgText(svg, 0.5),
    '<text font-size="4">A</text><text style="font-size:5px">B</text><text font-size="3px">C</text>',
  );
  assert.strictEqual(W.simideScaleSvgText(svg, 1), svg, "scale 1 leaves markup untouched");
});

test("page background (Request 48): presets, hex, short hex, junk -> none; PDF rgb; dark test; viewport background white|page", () => {
  assert.deepStrictEqual(
    plain(["white", "cream", "blueprint", "#ABCDEF", "#abc", "red", "url(x)", null, "#12345"].map(W.simideNormalizePageBackground)),
    ["#ffffff", "#fdf6e3", "#0b2a4a", "#abcdef", "#aabbcc", "", "", "", ""],
  );
  assert.deepStrictEqual(plain(W.simidePageBackgroundRgb("#fdf6e3")), [0.992, 0.965, 0.89]);
  assert.strictEqual(W.simidePageBackgroundRgb(""), null);
  assert.deepStrictEqual(
    [W.simidePageBackgroundIsDark("#0b2a4a"), W.simidePageBackgroundIsDark("#fdf6e3"), W.simidePageBackgroundIsDark("")],
    [true, false, false],
  );
  assert.strictEqual(W.simideNormalizeViewport({ id: "v" }).background, "white", "default stays white (old files unchanged)");
  assert.strictEqual(W.simideNormalizeViewport({ id: "v", background: "page" }).background, "page");
  assert.strictEqual(W.simideNormalizeViewport({ id: "v", background: "pink" }).background, "white");
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exitCode = failed ? 1 : 0;
