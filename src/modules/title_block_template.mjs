// SimIDE ES module (P148 CLEAN-4b): title block template: defaults, normalisation, values, SVG renderer, hit test (pure)
// Pure core moved verbatim from src/03i_title_block_editor.js (block @@SIMIDE_TB_TEMPLATE_BEGIN/_END). Linked into src/00b_esm_modules.gen.js by
// tools/build_esm_modules.py; src/03i_title_block_editor.js publishes SIMIDE_GLOBALS on window at its old load position via simideEsmPublish.


/** @typedef {{id: string, type: string, x: number, y: number, w: number, h: number, [extra: string]: any}} TemplateItem rect / text / attr box in mm */
export const BUILTIN = [
  { key: "project", label: "Project" }, { key: "drawing", label: "Page / drawing title" }, { key: "description", label: "Page description" },
  { key: "node", label: "System (=)" }, { key: "drawn_by", label: "Drawn by" }, { key: "revision", label: "Revision" },
  { key: "date", label: "Date" }, { key: "format", label: "Paper format" }, { key: "page", label: "Page x / N (or sheet)" },
  { key: "doc_type", label: "Document type (automatic)" } // Permintaan 73: Circuit diagram / Table of contents
];
const BUILTIN_KEYS = BUILTIN.map(a => a.key);
const KEY_RE = /^[a-z][a-z0-9_]{0,31}$/;
const ID_RE = /^[A-Za-z0-9_]{1,24}$/;
const ALIGN = ["left", "center", "right"], VALIGN = ["top", "middle", "bottom"], COLORS = ["normal", "muted", "accent"];
const num = (v, d, lo, hi) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
const r2 = v => Math.round(v * 100) / 100;
const clean = (v, max) => String(v == null ? "" : v).replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, max);
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// Permintaan 73: default title block per ISO 7200 (referenced by IEC 61082-1) in the EPLAN arrangement, 180 x 32 mm.
// Row 1: owner | project | project / document number.  Row 2: page title | document type | = system | + location.
// Row 3: created | approved | date | revision | language | format | page x / N.
// Project-level values the user fills in (title block editor): owner, doc_no, location, approved, lang.
export function defaultTemplate() {
  /** @type {TemplateItem[]} */
  const items = [{ id: "frame", type: "rect", x: 0, y: 0, w: 180, h: 32, lw: 0.5 }];
  /** @type {Array<[string, string, number, number, number, number, {bold?: boolean, size?: number, color?: string}]>} */
  const cells = [
    ["owner", "OWNER / COMPANY", 0, 0, 45, 8, {}], ["project", "PROJECT", 45, 0, 95, 8, { bold: true, color: "accent" }], ["doc_no", "PROJECT / DOC. NO.", 140, 0, 40, 8, {}],
    ["drawing", "TITLE (PAGE DESCRIPTION)", 0, 8, 90, 12, { bold: true, size: 3.96 }], ["doc_type", "DOCUMENT TYPE", 90, 8, 40, 12, {}],
    ["node", "SYSTEM (=)", 130, 8, 25, 12, { bold: true }], ["location", "LOCATION (+)", 155, 8, 25, 12, { bold: true }],
    ["drawn_by", "CREATED", 0, 20, 30, 12, {}], ["approved", "APPROVED", 30, 20, 30, 12, {}], ["date", "DATE", 60, 20, 25, 12, {}],
    ["revision", "REV", 85, 20, 17, 12, {}], ["lang", "LANG", 102, 20, 13, 12, {}], ["format", "FORMAT", 115, 20, 35, 12, {}],
    ["page", "PAGE", 150, 20, 30, 12, { bold: true, color: "accent" }]
  ];
  cells.forEach(([key, label, x, y, w, h, o]) => {
    items.push({ id: `r_${key}`, type: "rect", x, y, w, h, lw: 0.25 });
    items.push({ id: `l_${key}`, type: "text", x, y, w, h, text: label, size: 1.8, align: "left", valign: "top", bold: false, color: "muted" });
    items.push({ id: `a_${key}`, type: "attr", x, y, w, h, key, size: o.size || (h < 10 ? 2.8 : 3.2), align: "left", valign: "bottom", bold: !!o.bold, color: o.color || "normal" });
  });
  return { version: 1, w: 180, h: 32, items, attributes: [
    { key: "owner", label: "Owner / company" }, { key: "doc_no", label: "Project / document number" }, { key: "location", label: "Location (+)" },
    { key: "approved", label: "Approved by" }, { key: "lang", label: "Language" }
  ] };
}

// Permintaan 74: the same ISO 7200 / EPLAN fields as a full-width strip for A4 landscape (user: "format a4 landscape
// saja"): 287 x 20 mm = the drawing width of an A4 landscape sheet (297 mm - 2 x 5 mm frame zone), two rows of 10 mm.
// Text per ISO 3098 / IEC 61082-1: labels 1.8 mm (minimum), values 2.5 mm, page title and document number 3.5 mm.
// fit "width": scaled uniformly to the frame's bottom row on any other paper.
export function stripTemplate() {
  /** @type {TemplateItem[]} */
  const items = [{ id: "frame", type: "rect", x: 0, y: 0, w: 287, h: 20, lw: 0.5 }];
  /** @type {Array<[string, string, number, number, number, {bold?: boolean, size?: number, color?: string}]>} */
  const cells = [
    ["owner", "OWNER / COMPANY", 0, 0, 42, {}], ["project", "PROJECT", 42, 0, 75, { bold: true, color: "accent" }],
    ["drawing", "TITLE (PAGE DESCRIPTION)", 117, 0, 90, { bold: true, size: 3.5 }], ["doc_type", "DOCUMENT TYPE", 207, 0, 34, {}],
    ["doc_no", "PROJECT / DOC. NO.", 241, 0, 46, { bold: true, size: 3.5 }],
    ["drawn_by", "CREATED", 0, 10, 30, {}], ["approved", "APPROVED", 30, 10, 30, {}], ["date", "DATE", 60, 10, 22, {}], ["revision", "REV", 82, 10, 20, {}],
    ["lang", "LANG", 102, 10, 15, {}], ["node", "SYSTEM (=)", 117, 10, 52, { bold: true }], ["location", "LOCATION (+)", 169, 10, 38, { bold: true }],
    ["format", "FORMAT", 207, 10, 34, {}], ["page", "PAGE", 241, 10, 46, { bold: true, color: "accent" }]
  ];
  cells.forEach(([key, label, x, y, w, o]) => {
    items.push({ id: `r_${key}`, type: "rect", x, y, w, h: 10, lw: 0.25 });
    items.push({ id: `l_${key}`, type: "text", x, y, w, h: 10, text: label, size: 1.8, align: "left", valign: "top", bold: false, color: "muted" });
    items.push({ id: `a_${key}`, type: "attr", x, y, w, h: 10, key, size: o.size || 2.5, align: "left", valign: "bottom", bold: !!o.bold, color: o.color || "normal" });
  });
  const attrs = defaultTemplate().attributes;
  return { version: 1, w: 287, h: 20, items, attributes: attrs, fit: "width" };
}

// Own attributes: valid, not a built-in key, no duplicates, at most 20.
function normalizeAttributes(list) {
  const attributes = [];
  (Array.isArray(list) ? list : []).slice(0, 20).forEach(a => {
    const key = String(a && a.key || "");
    if (!KEY_RE.test(key) || BUILTIN_KEYS.indexOf(key) !== -1 || attributes.some(x => x.key === key)) return;
    attributes.push({ key, label: clean(a.label, 40) || key });
  });
  return attributes;
}
// Keeps a valid unused id, otherwise i<index> (with "_" until unique); the id is reserved either way.
function claimItemId(it, i, ids) {
  let id = String(it.id || "");
  if (!ID_RE.test(id) || ids.has(id)) { id = `i${i}`; while (ids.has(id)) id += "_"; }
  ids.add(id);
  return id;
}
const oneOf = (v, allowed, fallback) => allowed.indexOf(v) !== -1 ? v : fallback;
// Position and size clamped inside the W x H block.
function itemBox(it, id, W, H) {
  const x = r2(num(it.x, 0, 0, W - 0.5)), y = r2(num(it.y, 0, 0, H - 0.5));
  return { id, type: it.type, x, y, w: r2(num(it.w, 10, 0.5, W - x)), h: r2(num(it.h, 5, 0.5, H - y)) };
}
function applyTextStyle(box, it) {
  box.size = r2(num(it.size, 2.5, 0.8, 20));
  box.align = oneOf(it.align, ALIGN, "left");
  box.valign = oneOf(it.valign, VALIGN, "middle");
  box.bold = !!it.bold;
  box.color = oneOf(it.color, COLORS, "normal");
  return box;
}
// One item -> clean item, or null when it is not a rect / text / attr (or an attr without a valid key).
function normalizeItem(it, i, ids, W, H) {
  if (!it || typeof it !== "object" || ["rect", "text", "attr"].indexOf(it.type) === -1) return null;
  const box = itemBox(it, claimItemId(it, i, ids), W, H);
  if (it.type === "rect") { box.lw = r2(num(it.lw, 0.25, 0.05, 3)); return box; }
  if (it.type === "text") box.text = clean(it.text, 120);
  else { const key = String(it.key || ""); if (!KEY_RE.test(key)) return null; box.key = key; }
  return applyTextStyle(box, it);
}
// Always returns a valid template (the default one when t is not a template). Sizes are clamped to the block.
export function normalizeTemplate(t) {
  if (!t || typeof t !== "object" || !Array.isArray(t.items)) return defaultTemplate();
  const W = r2(num(t.w, 180, 20, 400)), H = r2(num(t.h, 30, 5, 280));
  const attributes = normalizeAttributes(t.attributes);
  const ids = new Set();
  const items = t.items.slice(0, 200).map((it, i) => normalizeItem(it, i, ids, W, H)).filter(Boolean);
  return Object.assign({ version: 1, w: W, h: H, items, attributes }, t.fit === "width" ? { fit: "width" } : {}); // P74: fit "width" = full frame width
}

// Values for attribute items from the title block cells of src/03g (one context for every sheet) + own attributes.
export function valuesFromCells(cells, extra) {
  const v = {};
  (cells || []).forEach(c => {
    v[c.key] = c.detail ? `${c.value} - ${c.detail}` : c.value;
    if (c.key === "drawing") v.description = c.detail || "-";
  });
  if (extra && typeof extra === "object") Object.keys(extra).forEach(k => { if (KEY_RE.test(k)) v[k] = clean(extra[k], 80); });
  return v;
}

const fit = (t, maxChars) => { const s = String(t); return s.length > maxChars ? s.slice(0, Math.max(1, maxChars - 3)) + "..." : s; };
const TB_MIN_TEXT_EM_MM = 2.6; // font em in mm -> capitals >= 1.8 mm even after the 5 mm print margin shrinks the A3 frame to ~96.6 %
// Text placement inside its box (all in the caller's units; s = units per mm).
function textLayout(it, value, s, x0, y0) {
  const X = x0 + it.x * s, Y = y0 + it.y * s, W = it.w * s, H = it.h * s;
  const pad = Math.min(1.2 * s, W * 0.1, H * 0.15);
  const minEm = TB_MIN_TEXT_EM_MM * s; // ISO 3098: printed capitals never below 1.8 mm (Permintaan 49)
  const base = Math.max(it.size * s, minEm);
  const avail = Math.max(1, W - 2 * pad);
  const fs = Math.floor(Math.max(minEm, base * 0.62, Math.min(base, avail / (Math.max(1, value.length) * 0.6))) * 100) / 100;
  const tx = it.align === "center" ? X + W / 2 : (it.align === "right" ? X + W - pad : X + pad);
  const ty = it.valign === "top" ? Y + pad + fs * 0.75 : (it.valign === "bottom" ? Y + H - pad - fs * 0.2 : Y + H / 2 + fs * 0.35);
  return { x: tx, y: ty, fs, anchor: it.align === "center" ? "middle" : (it.align === "right" ? "end" : "start"), text: fit(value, Math.floor(avail / (fs * 0.6))) };
}
// Colours for the plot style: white / monochrome paper or the dark screen look; fill = page background (P48).
function plotPalette(opt) {
  const light = opt.plotStyle === "white" || opt.plotStyle === "monochrome";
  const mono = opt.plotStyle === "monochrome";
  return {
    stroke: light ? "#334155" : "#64748b",
    col: { normal: light ? "#0f172a" : "#e2e8f0", muted: light ? "#475569" : "#94a3b8", accent: mono ? "#0f172a" : (light ? "#0369a1" : "#fbbf24") },
    bg: /^#[0-9a-f]{6}$/i.test(String(opt.fill || "")) ? opt.fill : (light ? "#ffffff" : "#0b1220")
  };
}
// Shown text of an item: fixed text, or the attribute value ("-" when empty).
const itemText = (it, vals) => it.type === "text" ? it.text : (vals[it.key] != null && String(vals[it.key]).trim() ? String(vals[it.key]) : "-");
// frame: { s (units per mm), x0, y0, editor }
function renderItem(it, vals, frame, pal) {
  const { s, x0, y0 } = frame;
  const tag = frame.editor ? ` data-tb-item="${esc(it.id)}"` : "";
  if (it.type === "rect") {
    return `<rect x="${r2(x0 + it.x * s)}" y="${r2(y0 + it.y * s)}" width="${r2(it.w * s)}" height="${r2(it.h * s)}" fill="none" stroke="${pal.stroke}" stroke-width="${Math.max(0.01, r2(it.lw * s * 100) / 100)}"${tag}/>`;
  }
  const raw = itemText(it, vals);
  if (!raw) return null;
  const L = textLayout(it, raw, s, x0, y0);
  const key = it.type === "attr" ? ` data-tb-key="${esc(it.key)}"` : "";
  return `<text x="${r2(L.x)}" y="${r2(L.y)}" fill="${pal.col[it.color] || pal.col.normal}" font-size="${L.fs}" font-weight="${it.bold ? "bold" : "normal"}" text-anchor="${L.anchor}"${key}${tag}>${esc(L.text)}</text>`;
}
// o: { x, y, w, h, plotStyle, editor } -> <g>. The template keeps its aspect ratio inside the box.
export function renderTemplate(tpl, values, o) {
  const t = normalizeTemplate(tpl);
  const opt = o || {};
  const s = Math.min((Number(opt.w) || t.w) / t.w, (Number(opt.h) || t.h) / t.h);
  const frame = { s, x0: Number(opt.x) || 0, y0: Number(opt.y) || 0, editor: opt.editor };
  const pal = plotPalette(opt);
  const out = [`<g data-simide-layer="title-block" font-family="monospace" style="cursor:pointer"><title>Double-click to edit Title Block properties</title>`,
    `<rect x="${r2(frame.x0)}" y="${r2(frame.y0)}" width="${r2(t.w * s)}" height="${r2(t.h * s)}" fill="${pal.bg}" stroke="none"/>`];
  t.items.forEach(it => { const svg = renderItem(it, values || {}, frame, pal); if (svg) out.push(svg); });
  out.push(`</g>`);
  return out.join("");
}
// Stand-alone SVG (Paper Layout title block on screen and in the PDF): viewBox = w x h sheet units.
export function templateSvg(tpl, values, o) {
  const w = Math.max(10, Number(o && o.w) || 450), h = Math.max(5, Number(o && o.h) || 75);
  return `<svg xmlns="http://www.w3.org/2000/svg" data-simide-title-block="1" width="${r2(w)}" height="${r2(h)}" viewBox="0 0 ${r2(w)} ${r2(h)}">${renderTemplate(tpl, values, Object.assign({}, o, { x: 0, y: 0, w, h }))}</svg>`;
}
// Items under a point (mm), best first: texts / attributes before rectangles, then the smaller box, then the
// topmost. only = "rect" | "text" | "attr" keeps that kind only (editor Pick filter); anything else = all kinds.
export function hitTestAll(tpl, x, y, only) {
  const t = normalizeTemplate(tpl);
  const kind = ["rect", "text", "attr"].indexOf(only) !== -1 ? only : null;
  return t.items.map((it, idx) => ({ it, idx }))
    .filter(o => (!kind || o.it.type === kind) && x >= o.it.x && y >= o.it.y && x <= o.it.x + o.it.w && y <= o.it.y + o.it.h)
    .sort((a, b) => (Number(a.it.type === "rect") - Number(b.it.type === "rect")) || (a.it.w * a.it.h - b.it.w * b.it.h) || (b.idx - a.idx))
    .map(o => o.it.id);
}
export function hitTest(tpl, x, y, only) { return hitTestAll(tpl, x, y, only)[0] || null; }

export const SIMIDE_GLOBALS = Object.freeze({
  SIMIDE_TB_BUILTIN_ATTRS: BUILTIN,
  simideDefaultTitleBlockTemplate: defaultTemplate,
  simideStripTitleBlockTemplate: stripTemplate,
  simideNormalizeTitleBlockTemplate: normalizeTemplate,
  simideTitleBlockValuesFromCells: valuesFromCells,
  simideRenderTitleBlockTemplate: renderTemplate,
  simideTitleBlockTemplateSvg: templateSvg,
  simideTitleBlockHitTest: hitTest,
  simideTitleBlockHitTestAll: hitTestAll
});
