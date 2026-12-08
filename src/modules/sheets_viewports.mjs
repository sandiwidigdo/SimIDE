// SimIDE ES module (P148 CLEAN-4b): sheet formats, frames, viewports, named views, migration (pure)
// Pure core moved verbatim from src/03j_sheets_and_viewports.js (block @@SIMIDE_SHEETS_BEGIN/_END). Bundled by esbuild through src/00b_esm_core.js (FND-A2); src/03j_sheets_and_viewports.js publishes SIMIDE_GLOBALS on window at its old load position via simideEsmPublish.

import { migrateNetsToV3 } from "./nets.mjs";

export const SCHEMA = 3;
export const SIZES = { A4: [297, 210], A3: [420, 297], A2: [594, 420], A1: [841, 594], A0: [1189, 841] };
// Old Paper Layout sheets: pixels per paper (landscape) -> used to convert viewport positions to mm.
const LEGACY_PX = { A4: [1122, 794], A3: [1400, 990], A2: [1680, 1188], A1: [1960, 1386], LETTER: [1100, 850], TABLOID: [1450, 936] };
const LEGACY_MM = { A4: [297, 210], A3: [420, 297], A2: [594, 420], A1: [841, 594], LETTER: [279, 216], TABLOID: [432, 279] };
const UNITS_PER_MM = 8;
const num = (v, d, lo, hi) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
const r2 = v => Math.round(v * 100) / 100;
const clean = (v, max) => String(v == null ? "" : v).replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, max);
const clone = o => JSON.parse(JSON.stringify(o));
const ID_RE = /^[A-Za-z0-9_\-]{1,40}$/;

// { size, orientation, w_mm, h_mm } with w >= h for landscape. Unknown sizes fall back to `fallback` (or A3).
export function normalizeSheetFormat(f, fallback) {
  const fb = fallback || { size: "A3", orientation: "landscape" };
  const o = (f && typeof f === "object") ? f : fb;
  let size = String(o.size || fb.size || "A3").toUpperCase();
  if (size === "CUSTOM") size = "custom";
  if (size !== "custom" && !SIZES[size]) size = String(fb.size || "A3").toUpperCase();
  if (size !== "custom" && !SIZES[size]) size = "A3";
  const orientation = o.orientation === "portrait" ? "portrait" : "landscape";
  let w, h;
  if (size === "custom") { w = r2(num(o.w_mm, 420, 100, 5000)); h = r2(num(o.h_mm, 297, 100, 5000)); }
  else { const s = SIZES[size]; w = s[0]; h = s[1]; if (orientation === "portrait") { w = s[1]; h = s[0]; } }
  return { size, orientation, w_mm: w, h_mm: h };
}
export function sheetFormatOf(page, projectDefault) {
  const def = normalizeSheetFormat(projectDefault);
  return (page && page.sheet && typeof page.sheet === "object") ? normalizeSheetFormat(page.sheet, def) : def;
}
// Frame of a sheet at 8 units per mm. A3 landscape stays exactly 10 columns x 6 rows (3360 x 2376).
export function frameForSheet(fmt) {
  const f = normalizeSheetFormat(fmt);
  const a3 = f.size === "A3" && f.orientation === "landscape";
  const cols = a3 ? 10 : Math.max(4, Math.round(f.w_mm / 42));
  const rows = a3 ? 6 : Math.max(3, Math.round(f.h_mm / 50));
  const label = f.size === "custom" ? `${Math.round(f.w_mm)}x${Math.round(f.h_mm)}` : (f.orientation === "portrait" ? f.size + " portrait" : f.size);
  return { format: label, paper: f.size, orientation: f.orientation, w_mm: f.w_mm, h_mm: f.h_mm,
    width: Math.round(f.w_mm * UNITS_PER_MM), height: Math.round(f.h_mm * UNITS_PER_MM), cols, rows };
}

const asObject = (x) => (x && typeof x === "object") ? x : {};
// Which schematic a viewport / named view shows: the main circuit or one sub-assembly.
function normalizeSourceRef(src) {
  return src.type === "sub" && ID_RE.test(String(src.id || "")) ? { type: "sub", id: String(src.id) } : { type: "main" };
}
// What a viewport shows: everything, chosen parts (with padding) or a named view; optionally pinned to one page.
function normalizeViewportContent(c) {
  /** @type {{kind: string, partIds?: string[], padding_mm?: number, viewId?: string, pageId?: string}} */
  let content;
  if (c.kind === "parts") content = { kind: "parts", partIds: (Array.isArray(c.partIds) ? c.partIds : []).map(String).filter(x => ID_RE.test(x)).slice(0, 500), padding_mm: r2(num(c.padding_mm, 5, 0, 200)) };
  else if (c.kind === "named_view" && ID_RE.test(String(c.viewId || ""))) content = { kind: "named_view", viewId: String(c.viewId) };
  else content = { kind: "all" };
  if (c.pageId && ID_RE.test(String(c.pageId))) content.pageId = String(c.pageId);
  return content;
}
const flagOn = (v) => v === undefined ? true : !!v;   // missing = shown
const normalizeScale = (s) => (typeof s === "number" && Number.isFinite(s)) ? num(s, 1, 0.01, 100) : "fit";
export function normalizeViewport(vp, idx) {
  const v = asObject(vp);
  const id = ID_RE.test(String(v.id || "")) ? String(v.id) : `vp${(idx || 0) + 1}`;
  const out = {
    id, x_mm: r2(num(v.x_mm, 10, -5000, 5000)), y_mm: r2(num(v.y_mm, 10, -5000, 5000)),
    w_mm: r2(num(v.w_mm, 120, 10, 5000)), h_mm: r2(num(v.h_mm, 80, 10, 5000)),
    mode: v.mode === "schematic" ? "schematic" : "wiring", source: normalizeSourceRef(asObject(v.source)), content: normalizeViewportContent(asObject(v.content)),
    scale: normalizeScale(v.scale),
    title: clean(v.title, 80), show_title: flagOn(v.show_title),
    show_border: flagOn(v.show_border), show_grid: !!v.show_grid,
    background: v.background === "page" ? "page" : "white"
  };
  if (v.migrated_from && typeof v.migrated_from === "object") out.migrated_from = { layout: clean(v.migrated_from.layout, 60), viewport: clean(v.migrated_from.viewport, 60) };
  return out;
}
export function normalizeNamedView(nv, idx) {
  const v = asObject(nv);
  const r = asObject(v.rect);
  return {
    id: ID_RE.test(String(v.id || "")) ? String(v.id) : `nv${(idx || 0) + 1}`, name: clean(v.name, 60) || `View ${(idx || 0) + 1}`,
    mode: v.mode === "schematic" ? "schematic" : "wiring",
    source: normalizeSourceRef(asObject(v.source)),
    rect: { x: r2(num(r.x, 0, -1e6, 1e6)), y: r2(num(r.y, 0, -1e6, 1e6)), w: r2(num(r.w, 800, 10, 1e6)), h: r2(num(r.h, 500, 10, 1e6)) }
  };
}
// Viewport rectangle in canvas plane units of the page (frame rect = 8 units per mm).
export function viewportPlaneRect(frameRect, vp, frameScale) {
  const k = UNITS_PER_MM * (Number(frameScale) > 0 ? Number(frameScale) : 1); // frame scaled -> viewport keeps its paper position
  return { x: frameRect.x + vp.x_mm * k, y: frameRect.y + vp.y_mm * k, w: vp.w_mm * k, h: vp.h_mm * k };
}
// What a viewport shows. ctx: { bboxAll() -> rect|null, partBox(id) -> rect|null, namedView(id) -> view|null }
// -> { rect|null (null = fit everything), missing: [ids], warning: text|"" , empty: bool }
function namedViewContent(c, ctx) {
  const nv = ctx.namedView ? ctx.namedView(c.viewId) : null;
  return nv ? { rect: nv.rect, missing: [], warning: "", empty: false } : { rect: null, missing: [c.viewId], warning: "Named view missing", empty: true };
}
// Bounding box of several rectangles grown by pad on every side.
function paddedBounds(boxes, pad) {
  const x1 = Math.min(...boxes.map(b => b.x)) - pad, y1 = Math.min(...boxes.map(b => b.y)) - pad;
  const x2 = Math.max(...boxes.map(b => b.x + b.w)) + pad, y2 = Math.max(...boxes.map(b => b.y + b.h)) + pad;
  return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
}
function partsContent(c, ctx) {
  const boxes = [], missing = [];
  (c.partIds || []).forEach(id => { const b = ctx.partBox ? ctx.partBox(id) : null; if (b) boxes.push(b); else missing.push(id); });
  if (!boxes.length) return { rect: null, missing, warning: "Source missing", empty: true };
  const pad = (c.padding_mm || 0) * 4; // wiring units are ~3.8 per mm; a generous pad is fine
  return { rect: paddedBounds(boxes, pad), missing, warning: missing.length ? `${missing.length} part(s) no longer exist` : "", empty: false };
}
export function viewportContentRect(vp, ctx) {
  const c = vp.content || { kind: "all" };
  if (c.kind === "named_view") return namedViewContent(c, ctx);
  if (c.kind === "parts") return partsContent(c, ctx);
  return { rect: null, missing: [], warning: "", empty: false };
}

// Converts one old Paper Layout into a page.
function uniquePageId(n, usedIds) {
  let id = `lay_${n}`;
  while (usedIds.has(id)) id = `${id}_`;
  usedIds.add(id);
  return id;
}
// Old paper names map to an ISO sheet, anything else to a custom sheet of the old millimetre size.
function legacySheet(paper, portrait) {
  const orientation = portrait ? "portrait" : "landscape";
  if (SIZES[paper]) return { size: paper, orientation };
  const mm = LEGACY_MM[paper] || LEGACY_MM.A3;
  return { size: "custom", orientation, w_mm: portrait ? mm[1] : mm[0], h_mm: portrait ? mm[0] : mm[1] };
}
function legacyPxPerMm(paper, portrait) {
  const px = LEGACY_PX[paper] || LEGACY_PX.A3, mm = LEGACY_MM[paper] || LEGACY_MM.A3;
  return (portrait ? px[1] : px[0]) / (portrait ? mm[1] : mm[0]);
}
// One old pixel-positioned layout viewport -> a millimetre viewport on the new page.
function legacyViewport(v, i, pxPerMm, layoutId) {
  const o = v || {};
  const key = String(o.sourceKey || "active:main");
  const sub = key.indexOf("active:sub:") === 0 ? key.slice(11) : null;
  const content = { kind: "all" };
  if (o.pageId) content.pageId = String(o.pageId);
  return normalizeViewport({
    id: `vp${i + 1}`, x_mm: (16 + (Number(o.x) || 18)) / pxPerMm, y_mm: (16 + (Number(o.y) || 18)) / pxPerMm,
    w_mm: (Number(o.w) || 800) / pxPerMm, h_mm: (Number(o.h) || 540) / pxPerMm,
    mode: o.pageId ? "schematic" : "wiring", source: sub ? { type: "sub", id: sub } : { type: "main" }, content,
    scale: "fit", title: o.title || "", show_title: o.showHeader !== false, show_border: true, show_grid: false,
    migrated_from: { layout: layoutId, viewport: String(o.id || "") }
  }, i);
}
export function layoutToPage(lay, n, usedIds) {
  const id = uniquePageId(n, usedIds);
  const paper = String(lay.paperSize || "A3").toUpperCase();
  const portrait = lay.orientation === "portrait";
  const pxPerMm = legacyPxPerMm(paper, portrait);
  const layoutId = String(lay.id || "");
  const viewports = (Array.isArray(lay.viewports) ? lay.viewports : []).map((v, i) => legacyViewport(v, i, pxPerMm, layoutId));
  return { id, title: clean(lay.drawingTitle || lay.name, 120) || `Sheet ${n}`, desc: `Converted from Paper Layout "${clean(lay.name, 60)}"`, sheet: legacySheet(paper, portrait), viewports };
}

// v1 -> v2: every Paper Layout becomes a page with viewports; the old layouts are kept aside, unused (mutates d).
function convertLegacyLayouts(d, notes) {
  const used = new Set(d.schemPages.map(p => String(p && p.id)));
  const layouts = Array.isArray(d.layouts) ? d.layouts : [];
  layouts.forEach((lay, i) => {
    if (!lay || typeof lay !== "object") return;
    const pg = layoutToPage(lay, i + 1, used);
    d.schemPages.push(pg);
    notes.push(`layout "${clean(lay.name, 60)}" -> page ${pg.id} (${pg.viewports.length} viewport(s))`);
  });
  if (!(layouts.length || d.active_layout_id || d.layouts_file)) return;
  d.legacy_layouts = { layouts: layouts, active_layout_id: d.active_layout_id || null, note: "Converted to pages by schema v2 (Request 35); kept for two releases, not used." };
  delete d.layouts; delete d.active_layout_id; delete d.layouts_file;
  if (d.node_manifest && typeof d.node_manifest === "object") delete d.node_manifest.layouts_file;
}

// v1 -> v2: pages become sheets; Paper Layouts become pages with viewports (mutates d).
function migrateV1toV2(d, notes) {
  if (!Array.isArray(d.schemPages) || !d.schemPages.length) d.schemPages = [{ id: "page_1", title: "Page 1 — Main Circuit" }];
  convertLegacyLayouts(d, notes);
  if (!Array.isArray(d.namedViews)) d.namedViews = [];
}

// Pure migration, chained and idempotent. Never removes unknown data. Returns
// { diagram, changed, readOnly, from, notes }. A newer schema than SCHEMA is returned unchanged and read-only.
export function migrateDiagram(obj) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return { diagram: obj, changed: false, readOnly: false, from: 0, notes: [] };
  const from = Math.max(1, Math.round(Number(obj.schema_version) || 1));
  if (from > SCHEMA) return { diagram: obj, changed: false, readOnly: true, from, notes: [`schema_version ${from} is newer than ${SCHEMA}`] };
  if (from >= SCHEMA) return { diagram: obj, changed: false, readOnly: false, from, notes: [] };
  const d = clone(obj);
  const notes = [];
  if (from < 2) migrateV1toV2(d, notes);
  if (from < 3) migrateNetsToV3(d); // v2 -> v3 (P181, Package B1): first-class nets, `nets` is always a clean list
  d.schema_version = SCHEMA;
  return { diagram: d, changed: true, readOnly: false, from, notes };
}

// Annotative text (Request 38): when a page frame is scaled by k the drawing prints 1/k times bigger, so every
// text of the DRAWING is drawn k times its size to print at the same size on every page. SVG strings only.
export function scaleSvgText(str, k) {
  const f = Number(k);
  if (!str || !Number.isFinite(f) || Math.abs(f - 1) < 1e-6) return str;
  const sc = v => String(Math.round(parseFloat(v) * f * 100) / 100);
  return String(str)
    .replace(/font-size="([0-9.]+)(px)?"/g, (m, v, px) => `font-size="${sc(v)}${px || ""}"`)
    .replace(/font-size:\s*([0-9.]+)px/g, (m, v) => `font-size:${sc(v)}px`);
}

// Page background (Request 48): "" = none (canvas look) or a "#rrggbb" colour that fills the whole page frame.
export const PAGE_BG_PRESETS = [
  { id: "white", label: "White", color: "#ffffff" }, { id: "cream", label: "Cream paper", color: "#fdf6e3" },
  { id: "grey", label: "Light grey", color: "#f1f5f9" }, { id: "blueprint", label: "Blueprint blue", color: "#0b2a4a" }
];
export function normalizePageBackground(v) {
  const t = String(v == null ? "" : v).trim().toLowerCase();
  const pre = PAGE_BG_PRESETS.find(p => p.id === t);
  if (pre) return pre.color;
  if (/^#[0-9a-f]{6}$/.test(t)) return t;
  if (/^#[0-9a-f]{3}$/.test(t)) return "#" + t[1] + t[1] + t[2] + t[2] + t[3] + t[3];
  return "";
}
export function hexToRgb01(hex) {
  const h = normalizePageBackground(hex);
  if (!h) return null;
  return [1, 3, 5].map(i => Math.round(parseInt(h.slice(i, i + 2), 16) / 255 * 1000) / 1000);
}
export function isDarkBackground(hex) {
  const c = hexToRgb01(hex);
  return !!c && (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) < 0.5;
}

export const SIMIDE_GLOBALS = Object.freeze({
  simideNormalizePageBackground: normalizePageBackground,
  simidePageBackgroundRgb: hexToRgb01,
  simidePageBackgroundIsDark: isDarkBackground,
  SIMIDE_PAGE_BG_PRESETS: PAGE_BG_PRESETS,
  simideScaleSvgText: scaleSvgText,
  SIMIDE_DIAGRAM_SCHEMA: SCHEMA,
  SIMIDE_SHEET_SIZES: SIZES,
  simideNormalizeSheetFormat: normalizeSheetFormat,
  simideSheetFormatOf: sheetFormatOf,
  simideFrameForSheet: frameForSheet,
  simideNormalizeViewport: normalizeViewport,
  simideNormalizeNamedView: normalizeNamedView,
  simideViewportPlaneRect: viewportPlaneRect,
  simideViewportContentRect: viewportContentRect,
  simideLayoutToPage: layoutToPage,
  simideMigrateDiagram: migrateDiagram
});
