// SimIDE ES module (P148 CLEAN-4b): EPLAN page frame geometry, columns, cross-references, page reordering (pure)
// Pure core moved verbatim from src/03g_schematic_pages_eplan.js (block @@SIMIDE_PAGES_BEGIN/_END). Linked into src/00b_esm_modules.gen.js by
// tools/build_esm_modules.py; src/03g_schematic_pages_eplan.js publishes SIMIDE_GLOBALS on window at its old load position via simideEsmPublish.

// Late-bound lookups of legacy runtime globals (the old IIFE parameter `root` was window).
const root = /** @type {any} */ (globalThis);


// A3 landscape at 8 px/mm (420 x 297 mm), 10 columns x 6 rows like the usual IEC 61082 / EPLAN A3 frame.
export const DEFAULT_PAGE_FRAME = Object.freeze({ format: "A3", width: 3360, height: 2376, cols: 10, rows: 6, originX: -120, originY: -120, zone: 40, show: true });
const num = (v, d, lo, hi) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };

// Frame of a page. Size: the page's own sheet (schemPages[i].sheet, Permintaan 35) > an explicit schem.pageFrame
// width/height > the project default sheet (root.__simideProjectSheetFormat) > A3. pageId defaults to the active page.
// The page's sheet (or the project default sheet when the frame has no explicit size) sets the frame size;
// the page's frameAdjust is kept for later. Mutates f.
function applyPageSheet(f, schem, pageId, own) {
  const pages = Array.isArray(schem.schemPages) ? schem.schemPages : [];
  const pid = pageId || schem.activeSchemPageId || (pages[0] && pages[0].id);
  const pg = pages.find(p => p && p.id === pid);
  const proj = root.__simideProjectSheetFormat || null;
  const explicit = own.width !== undefined || own.height !== undefined;
  if ((pg && pg.sheet) || (proj && !explicit)) {
    const fr = root.simideFrameForSheet(root.simideSheetFormatOf(pg, proj));
    f.format = fr.format; f.width = fr.width; f.height = fr.height; f.cols = fr.cols; f.rows = fr.rows;
    f.__sheet = true;
  }
  f.__adjust = pg && pg.frameAdjust;
}
export function pageFrameOf(schem, pageId) {
  const own = (schem && schem.pageFrame && typeof schem.pageFrame === "object") ? schem.pageFrame : {};
  const f = Object.assign({}, DEFAULT_PAGE_FRAME, own);
  if (schem && typeof root.simideFrameForSheet === "function") applyPageSheet(f, schem, pageId, own);
  const base = {
    format: String(f.format || "A3"),
    width: num(f.width, DEFAULT_PAGE_FRAME.width, 400, 20000),
    height: num(f.height, DEFAULT_PAGE_FRAME.height, 300, 20000),
    cols: Math.round(num(f.cols, 10, 1, 50)),
    rows: Math.round(num(f.rows, 6, 1, 26)),
    originX: num(f.originX, DEFAULT_PAGE_FRAME.originX, -20000, 20000),
    originY: num(f.originY, DEFAULT_PAGE_FRAME.originY, -20000, 20000),
    zone: num(f.zone, 40, 10, 200),
    show: f.show !== false
  };
  // Per-page frame position + proportional size (Permintaan 38): the frame is moved / scaled over the drawing,
  // the paper stays the same, so a smaller frame prints the content bigger. Zones and the title block scale with it.
  const adj = normalizeFrameAdjust(f.__adjust);
  const out = Object.assign(base, {
    originX: base.originX + adj.dx, originY: base.originY + adj.dy,
    width: base.width * adj.scale, height: base.height * adj.scale, zone: base.zone * adj.scale,
    scale: adj.scale, dx: adj.dx, dy: adj.dy,
    // plane units per paper mm / 8 for the title block: frames sized from a sheet keep the title block in real mm
    mmScale: f.__sheet ? adj.scale : Math.min(base.width / DEFAULT_PAGE_FRAME.width, base.height / DEFAULT_PAGE_FRAME.height) * adj.scale
  });
  return out;
}
// { dx, dy, scale } of a page frame: shift in plane units, proportional scale 0.2 .. 5 (1 = paper size at 8 units/mm)
export function normalizeFrameAdjust(a) {
  const o = (a && typeof a === "object") ? a : {};
  return { dx: Math.round(num(o.dx, 0, -50000, 50000) * 100) / 100, dy: Math.round(num(o.dy, 0, -50000, 50000) * 100) / 100,
    scale: Math.round(num(o.scale, 1, 0.2, 5) * 10000) / 10000 };
}
// Frame rectangle in plane coordinates (model + canvas padding)
export function pageFrameRect(frame, padX, padY) {
  return { x: (padX || 0) + frame.originX, y: (padY || 0) + frame.originY, w: frame.width, h: frame.height };
}
// Column 1..cols of a plane x coordinate (clamped: devices outside the frame use the nearest column)
export function pageColumnAt(frame, planeX, padX) {
  const r = pageFrameRect(frame, padX, 0);
  const c = Math.floor((Number(planeX) - r.x) / (frame.width / frame.cols)) + 1;
  return Math.max(1, Math.min(frame.cols, Number.isFinite(c) ? c : 1));
}
export function pageRowAt(frame, planeY, padY) {
  const r = pageFrameRect(frame, 0, padY);
  const i = Math.floor((Number(planeY) - r.y) / (frame.height / frame.rows));
  return String.fromCharCode(65 + Math.max(0, Math.min(frame.rows - 1, Number.isFinite(i) ? i : 0)));
}
// EPLAN cross-reference text: "/3.4" = page 3, column 4
export function formatXref(pageNum, col) { return `/${pageNum}.${col}`; }
export function isInsideFrame(frame, x, y, padX, padY) {
  const r = pageFrameRect(frame, padX, padY);
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
// Frame SVG: border, numbered column zones (top + bottom), lettered row zones (left + right), and the title block
// (o.titleBlock = cells) or, without cells, a one-line page label.
// o: { padX, padY, plotStyle, pageNum, pageCount, pageTitle, titleBlock }
const framePalette = plotStyle => {
  const light = plotStyle === "white" || plotStyle === "monochrome";
  return { stroke: light ? "#334155" : "#64748b", text: light ? "#0f172a" : "#94a3b8" };
};
// Numbered column zones along the top and bottom strip. st: { stroke, text, fs }
function columnZones(frame, r, z, st) {
  const out = [];
  const colW = r.w / frame.cols;
  for (let c = 0; c < frame.cols; c++) {
    const x0 = r.x + c * colW;
    if (c > 0) {
      out.push(`<line x1="${x0}" y1="${r.y}" x2="${x0}" y2="${r.y + z}" stroke="${st.stroke}" stroke-width="1"/>`);
      out.push(`<line x1="${x0}" y1="${r.y + r.h - z}" x2="${x0}" y2="${r.y + r.h}" stroke="${st.stroke}" stroke-width="1"/>`);
    }
    const cx = (x0 + colW / 2).toFixed(1);
    out.push(`<text x="${cx}" y="${(r.y + z / 2 + st.fs * 0.36).toFixed(1)}" fill="${st.text}" font-size="${st.fs}" text-anchor="middle">${c + 1}</text>`);
    out.push(`<text x="${cx}" y="${(r.y + r.h - z / 2 + st.fs * 0.36).toFixed(1)}" fill="${st.text}" font-size="${st.fs}" text-anchor="middle">${c + 1}</text>`);
  }
  return out;
}
// Lettered row zones along the left and right strip.
function rowZones(frame, r, z, st) {
  const out = [];
  const rowH = r.h / frame.rows;
  for (let i = 0; i < frame.rows; i++) {
    const y0 = r.y + i * rowH;
    if (i > 0) {
      out.push(`<line x1="${r.x}" y1="${y0}" x2="${r.x + z}" y2="${y0}" stroke="${st.stroke}" stroke-width="1"/>`);
      out.push(`<line x1="${r.x + r.w - z}" y1="${y0}" x2="${r.x + r.w}" y2="${y0}" stroke="${st.stroke}" stroke-width="1"/>`);
    }
    const cy = (y0 + rowH / 2 + st.fs * 0.36).toFixed(1);
    const letter = String.fromCharCode(65 + i);
    out.push(`<text x="${(r.x + z / 2).toFixed(1)}" y="${cy}" fill="${st.text}" font-size="${st.fs}" text-anchor="middle">${letter}</text>`);
    out.push(`<text x="${(r.x + r.w - z / 2).toFixed(1)}" y="${cy}" fill="${st.text}" font-size="${st.fs}" text-anchor="middle">${letter}</text>`);
  }
  return out;
}
// Title block: the template drawing, else the cell grid, else a one-line page label (or nothing).
function frameTitle(frame, r, opt, st) {
  if (opt.titleBlockSvg) return String(opt.titleBlockSvg); // template drawing (src/03i), already placed at simideTitleBlockRect
  if (Array.isArray(opt.titleBlock) && opt.titleBlock.length) return titleBlockGroup(opt.titleBlock, Object.assign(titleBlockRect(frame, opt.padX, opt.padY), { plotStyle: opt.plotStyle }));
  if (!opt.pageNum) return null;
  const z = frame.zone;
  const label = `${frame.format} · P.${opt.pageNum}${opt.pageCount ? " / " + opt.pageCount : ""}${opt.pageTitle ? " · " + opt.pageTitle : ""}`;
  return `<text x="${(r.x + r.w - z - 12).toFixed(1)}" y="${(r.y + r.h - z - 14).toFixed(1)}" fill="${st.text}" font-size="${(st.fs * 1.1).toFixed(1)}" text-anchor="end" font-weight="bold">${esc(label)}</text>`;
}
// Frame SVG: border, numbered column zones (top + bottom), lettered row zones (left + right), and the title block
// (o.titleBlock = cells) or, without cells, a one-line page label.
// o: { padX, padY, plotStyle, pageNum, pageCount, pageTitle, titleBlock }
export function pageFrameSvg(frame, o) {
  const opt = o || {};
  const r = pageFrameRect(frame, opt.padX, opt.padY);
  const z = frame.zone;
  const fsc = (frame.scale > 0) ? frame.scale : 1;
  const st = Object.assign(framePalette(opt.plotStyle), { fs: 28 * fsc }); // capitals 2.5 mm on paper at any frame scale (ISO 3098, P49)
  const parts = [`<g class="simide-page-frame" data-simide-layer="page-frame" pointer-events="none" font-family="monospace">`];
  parts.push(`<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" fill="none" stroke="${st.stroke}" stroke-width="2.4"/>`);
  parts.push(`<rect x="${r.x + z}" y="${r.y + z}" width="${r.w - 2 * z}" height="${r.h - 2 * z}" fill="none" stroke="${st.stroke}" stroke-width="1.4"/>`);
  parts.push(...columnZones(frame, r, z, st), ...rowZones(frame, r, z, st));
  const title = frameTitle(frame, r, opt, st);
  if (title !== null) parts.push(title);
  parts.push(`</g>`);
  return parts.join("");
}

// ------------------------------------------------------------------ title block (ONE source, Permintaan 30)
// The same cells and the same SVG are used by the page frame on the canvas, the Paper Layout title block on
// screen and every PDF (the PDF writer vectorises this SVG), so screen and paper cannot drift apart.
const TB_KEYS = ["project", "drawn_by", "revision"];
const FORMAT_MM = { A4: [297, 210], A3: [420, 297], A2: [594, 420], A1: [841, 594], A0: [1189, 841], LETTER: [279, 216], TABLOID: [432, 279] };
const cleanText = (v, max) => String(v == null ? "" : v).replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, max || 80);
// Project-level fields (stored as projectTree.title_block; the bridge applies the same rules).
export function normalizeTitleBlock(obj) {
  const o = (obj && typeof obj === "object") ? obj : {};
  const out = {};
  TB_KEYS.forEach(k => { out[k] = cleanText(o[k], 80); });
  // values of the user's own title block attributes (src/03i), max 20
  if (o.extra && typeof o.extra === "object" && !Array.isArray(o.extra)) {
    const extra = {};
    Object.keys(o.extra).filter(k => /^[a-z][a-z0-9_]{0,31}$/.test(k)).slice(0, 20).forEach(k => { extra[k] = cleanText(o.extra[k], 80); });
    if (Object.keys(extra).length) out.extra = extra;
  }
  return out;
}
// ctx: { project: {project, drawn_by, revision}, drawing, description, node, format, widthMm?, heightMm?, pageNum,
//   pageTotal, sheet, date }
// -> ordered cells [{ key, label, value, col, row, span, accent, strong }] on a 4-column x 3-row grid.
export function titleBlockCells(ctx) {
  const c = ctx || {};
  const p = normalizeTitleBlock(c.project);
  const v = x => cleanText(x, 120) || "-";
  const fmt = String(c.format || "").toUpperCase();
  const mm = (Number(c.widthMm) > 0 && Number(c.heightMm) > 0) ? [Number(c.widthMm), Number(c.heightMm)] : FORMAT_MM[fmt];
  const page = c.pageNum ? `${c.pageNum}${c.pageTotal ? " / " + c.pageTotal : ""}` : cleanText(c.sheet, 40);
  return [
    { key: "project", label: "PROJECT", value: v(p.project), col: 0, row: 0, span: 3, accent: true },
    { key: "date", label: "DATE", value: v(c.date), col: 3, row: 0, span: 1 },
    { key: "drawing", label: c.pageNum ? "PAGE TITLE" : "DRAWING", value: v(c.drawing), detail: cleanText(c.description, 120), col: 0, row: 1, span: 2, strong: true },
    { key: "node", label: "SYSTEM (=)", value: v(c.node), col: 2, row: 1, span: 2 },
    { key: "drawn_by", label: "DRAWN BY", value: v(p.drawn_by), col: 0, row: 2, span: 1 },
    { key: "revision", label: "REV", value: v(p.revision), col: 1, row: 2, span: 1 },
    { key: "format", label: "FORMAT", value: v(fmt ? fmt + (mm ? ` ${mm[0]}x${mm[1]} mm` : "") : ""), col: 2, row: 2, span: 1 },
    { key: "page", label: c.pageNum ? "PAGE" : "SHEET", value: v(page), col: 3, row: 2, span: 1, accent: true }
  ];
}
const fit = (t, maxChars) => { const s = String(t); return s.length > maxChars ? s.slice(0, Math.max(1, maxChars - 3)) + "..." : s; };
function titleBlockPalette(plotStyle) {
  const light = plotStyle === "white" || plotStyle === "monochrome";
  const mono = plotStyle === "monochrome";
  return { stroke: light ? "#334155" : "#64748b", text: light ? "#0f172a" : "#e2e8f0", sub: light ? "#475569" : "#94a3b8",
    acc: mono ? "#0f172a" : (light ? "#0369a1" : "#fbbf24"), bg: light ? "#ffffff" : "#0b1220" };
}
// One grid cell: border, small label on top, value at the bottom. Long values first shrink (down to 62 % of
// the base size), only then are they shortened with "...". g: { x, y, colW, rowH, lfs, vfs, pad }
function titleBlockCellSvg(cell, g, pal) {
  const cx = g.x + cell.col * g.colW, cy = g.y + cell.row * g.rowH, cw = g.colW * (cell.span || 1);
  const base = cell.strong ? g.vfs * 1.1 : g.vfs;
  const avail = cw - 2 * g.pad;
  const value = cell.detail ? `${cell.value} - ${cell.detail}` : cell.value;
  const fs = Math.floor(Math.max(base * 0.62, Math.min(base, avail / (Math.max(1, value.length) * 0.6))) * 100) / 100;
  const maxChars = Math.floor(avail / (fs * 0.6));
  return [`<rect x="${cx.toFixed(2)}" y="${cy.toFixed(2)}" width="${cw.toFixed(2)}" height="${g.rowH.toFixed(2)}" fill="none" stroke="${pal.stroke}" stroke-width="${(g.rowH * 0.015).toFixed(2)}"/>`,
    `<text x="${(cx + g.pad).toFixed(2)}" y="${(cy + g.pad + g.lfs).toFixed(2)}" fill="${pal.sub}" font-size="${g.lfs}">${esc(cell.label)}</text>`,
    `<text x="${(cx + g.pad).toFixed(2)}" y="${(cy + g.rowH - g.pad * 1.3).toFixed(2)}" fill="${cell.accent ? pal.acc : pal.text}" font-size="${fs}" font-weight="${cell.strong || cell.accent ? "bold" : "normal"}" data-tb-key="${esc(cell.key)}">${esc(fit(value, maxChars))}</text>`];
}
// o: { x, y, w, h, plotStyle } -> <g> drawn in the caller's units (frame plane units or sheet pixels).
export function titleBlockGroup(cells, o) {
  const x = Number(o.x) || 0, y = Number(o.y) || 0, w = Math.max(40, Number(o.w) || 450), h = Math.max(20, Number(o.h) || 108);
  const pal = titleBlockPalette(o.plotStyle);
  const rowH = h / 3;
  const g = { x, y, colW: w / 4, rowH, lfs: +(rowH * 0.2).toFixed(2), vfs: +(rowH * 0.36).toFixed(2), pad: +(rowH * 0.12).toFixed(2) };
  const out = [`<g data-simide-layer="title-block" font-family="monospace" style="cursor:pointer"><title>Double-click to edit Title Block properties</title>`,
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${pal.bg}" stroke="${pal.stroke}" stroke-width="${(rowH * 0.03).toFixed(2)}"/>`];
  (cells || []).filter(cell => cell && !cell.hidden).forEach(cell => out.push(...titleBlockCellSvg(cell, g, pal)));
  out.push(`</g>`);
  return out.join("");
}
// Stand-alone SVG (Paper Layout title block on screen and in the PDF): viewBox = w x h sheet pixels.
export function titleBlockSvg(cells, o) {
  const w = Math.max(40, Number(o && o.w) || 450), h = Math.max(20, Number(o && o.h) || 108);
  return `<svg xmlns="http://www.w3.org/2000/svg" data-simide-title-block="1" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${titleBlockGroup(cells, Object.assign({}, o, { x: 0, y: 0, w, h }))}</svg>`;
}
// Where the title block sits in a page frame: bottom-right inside the zone strips. Size = the template in mm
// (tpl: { w, h } mm, default 180 x 30) at the frame's 8 units per mm.
export function titleBlockRect(frame, padX, padY, tpl) {
  const r = pageFrameRect(frame, padX, padY);
  // sheet frames: the title block keeps its size in mm on any paper (only the frame scale changes it)
  const k = Number.isFinite(frame.mmScale) ? frame.mmScale : Math.min(frame.width / DEFAULT_PAGE_FRAME.width, frame.height / DEFAULT_PAGE_FRAME.height);
  const mmW = (tpl && Number(tpl.w) > 0) ? Number(tpl.w) : 180, mmH = (tpl && Number(tpl.h) > 0) ? Number(tpl.h) : 30;
  let w = Math.min(r.w - 2 * frame.zone, Math.round(mmW * 8 * k));
  let h = Math.min(r.h - 2 * frame.zone, Math.round(mmH * 8 * k));
  if (tpl && tpl.fit === "width") { w = r.w - 2 * frame.zone; h = Math.min(r.h - 2 * frame.zone, Math.round(w * mmH / mmW)); } // P74: full-width strip, uniform scale
  return { x: r.x + r.w - frame.zone - w, y: r.y + r.h - frame.zone - h, w, h };
}

// Move one item of a list: returns a new array (fromIdx -> toIdx, both clamped).
export function reorderList(list, fromIdx, toIdx) {
  const a = Array.isArray(list) ? list.slice() : [];
  if (!a.length) return a;
  const f = Math.max(0, Math.min(a.length - 1, fromIdx | 0));
  const t = Math.max(0, Math.min(a.length - 1, toIdx | 0));
  if (f === t) return a;
  const [it] = a.splice(f, 1);
  a.splice(t, 0, it);
  return a;
}

// Duplicate a page: every device on it gets a copy (new id, no manual device tag -> automatic numbering)
// and every conductor with BOTH ends on that page is copied between the copies.
// pageOf(part) -> pageId. Returns { parts, connections, idMap }.
// <base>_p2, _p3 … : first id not taken yet (reserved immediately).
function nextCopyId(id, taken) {
  const base = String(id).replace(/_p\d+$/, "");
  let n = 2, nid = `${base}_p${n}`;
  while (taken.has(nid)) nid = `${base}_p${++n}`;
  taken.add(nid);
  return nid;
}
// Deep copy of a device placed on the new page, without its manual device tag (automatic numbering).
function copyDevice(p, nid, newPageId) {
  const c = JSON.parse(JSON.stringify(p));
  c.id = nid;
  c.schemPageId = newPageId;
  c.attrs = c.attrs || {};
  c.attrs.schemPageId = newPageId;
  delete c.attrs.deviceTag;
  if (c.label) c.label = `${c.label} (${nid})`;
  return c;
}
// Copy of a conductor between two copied devices (null when an end is not on the page); its id gets the page suffix.
function copyConductor(c, idMap, newPageId) {
  if (!Array.isArray(c)) return null;
  const [a, b] = [String(c[0] || ""), String(c[1] || "")];
  const pa = a.split(":")[0], pb = b.split(":")[0];
  if (!idMap[pa] || !idMap[pb]) return null;
  const cc = JSON.parse(JSON.stringify(c));
  cc[0] = idMap[pa] + a.slice(pa.length);
  cc[1] = idMap[pb] + b.slice(pb.length);
  if (cc[4] && typeof cc[4] === "object") {
    if (cc[4].id) cc[4].id = `${cc[4].id}_${newPageId}`;
    delete cc[4].cut;
  }
  return cc;
}
export function planDuplicatePage(schem, pageId, newPageId, pageOf) {
  const parts = (schem && Array.isArray(schem.parts)) ? schem.parts : [];
  const conns = (schem && Array.isArray(schem.connections)) ? schem.connections : [];
  const taken = new Set(parts.map(p => p && String(p.id)));
  const idMap = Object.create(null);
  const outParts = [];
  parts.forEach(p => {
    if (!p || pageOf(p) !== pageId) return;
    const nid = nextCopyId(p.id, taken);
    idMap[p.id] = nid;
    outParts.push(copyDevice(p, nid, newPageId));
  });
  const outConns = conns.map(c => copyConductor(c, idMap, newPageId)).filter(Boolean);
  return { parts: outParts, connections: outConns, idMap };
}

// ------------------------------------------------------------------ multi-page PDF
// pages: [{ content (PDF content-stream text), ptW, ptH, title }]. Uses the same 4 Type1 fonts (/F1../F4) as
// the single-page writer of src/06. opts.outline: add a bookmark per page (UTF-16BE titles).
function utf16Hex(s) {
  let h = "FEFF";
  for (const ch of String(s || "")) {
    const cp = ch.codePointAt(0);
    if (cp > 0xffff) { const v = cp - 0x10000; h += (0xd800 + (v >> 10)).toString(16).padStart(4, "0") + (0xdc00 + (v & 0x3ff)).toString(16).padStart(4, "0"); }
    else h += cp.toString(16).padStart(4, "0");
  }
  return `<${h.toUpperCase()}>`;
}
// Bookmark tree: page.path = ["Group", "Node"] nests the page under those headings (a heading jumps to its first page).
function outlineTree(list) {
  const top = { children: [] };
  list.forEach((p, i) => {
    let cur = top;
    (Array.isArray(p.path) ? p.path : []).forEach(seg => {
      let ch = cur.children.find(x => !x.leaf && x.title === String(seg));
      if (!ch) { ch = { title: String(seg), children: [], page: i }; cur.children.push(ch); }
      cur = ch;
    });
    cur.children.push({ title: p.title || `Page ${i + 1}`, children: [], page: i, leaf: true });
  });
  return top;
}
const outlineCount = node => node.children.reduce((s, ch) => s + 1 + outlineCount(ch), 0);
// PDF object numbers after outlineRoot, breadth first per level as before; parent = outlineRoot for top entries.
function numberOutline(top, outlineRoot) {
  let nextNum = outlineRoot + 1;
  const assign = node => { node.children.forEach(ch => { ch.num = nextNum++; ch.parent = node === top ? outlineRoot : node.num; }); node.children.forEach(assign); };
  assign(top);
}
function outlineEntry(ch, idx, sibs, pageObj) {
  const prev = idx > 0 ? ` /Prev ${sibs[idx - 1].num} 0 R` : "";
  const next = idx < sibs.length - 1 ? ` /Next ${sibs[idx + 1].num} 0 R` : "";
  const kids = ch.children.length ? ` /First ${ch.children[0].num} 0 R /Last ${ch.children[ch.children.length - 1].num} 0 R /Count ${outlineCount(ch)}` : "";
  return `<< /Title ${utf16Hex(ch.title)} /Parent ${ch.parent} 0 R${prev}${next}` + `${kids} /Dest [${pageObj(ch.page)} 0 R /Fit] >>`;
}
// Writes the /Outlines root and every bookmark object through obj(n, body).
function writeOutline(list, outlineRoot, obj, pageObj) {
  const top = outlineTree(list);
  numberOutline(top, outlineRoot);
  obj(outlineRoot, `<< /Type /Outlines /First ${top.children[0].num} 0 R /Last ${top.children[top.children.length - 1].num} 0 R /Count ${outlineCount(top)} >>`);
  const emit = node => {
    node.children.forEach((ch, idx) => obj(ch.num, outlineEntry(ch, idx, node.children, pageObj)));
    node.children.forEach(emit);
  };
  emit(top);
}
export function pdfAssemble(pages, opts) {
  const o = opts || {};
  const list = (pages || []).filter(p => p && typeof p.content === "string");
  if (!list.length) throw new Error("no pages");
  const enc = new TextEncoder();
  const chunks = [];
  let offset = 0;
  const offsets = [0];
  const put = s => { const b = typeof s === "string" ? enc.encode(s) : s; chunks.push(b); offset += b.length; };
  const obj = (n, body) => { offsets[n] = offset; put(`${n} 0 obj\n${body}\nendobj\n`); };
  const n = list.length;
  const pageObj = i => 7 + i * 2;
  const contentObj = i => 8 + i * 2;
  const outlineRoot = 7 + n * 2;
  const withOutline = o.outline !== false;
  put("%PDF-1.4\n");
  obj(1, `<< /Type /Catalog /Pages 2 0 R${withOutline ? ` /Outlines ${outlineRoot} 0 R /PageMode /UseOutlines` : ""} >>`);
  obj(2, `<< /Type /Pages /Kids [${list.map((p, i) => `${pageObj(i)} 0 R`).join(" ")}] /Count ${n} >>`);
  obj(3, "<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>");
  obj(4, "<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold /Encoding /WinAnsiEncoding >>");
  obj(5, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  obj(6, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
  list.forEach((p, i) => {
    obj(pageObj(i), `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${p.ptW} ${p.ptH}] /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R /F4 6 0 R >> >> /Contents ${contentObj(i)} 0 R >>`);
    const bytes = enc.encode(p.content);
    offsets[contentObj(i)] = offset;
    put(`${contentObj(i)} 0 obj\n<< /Length ${bytes.length} >>\nstream\n`);
    put(bytes);
    put("\nendstream\nendobj\n");
  });
  if (withOutline) writeOutline(list, outlineRoot, obj, pageObj);
  const size = offsets.length;
  const xref = offset;
  put(`xref\n0 ${size}\n0000000000 65535 f \n`);
  for (let i = 1; i < size; i++) put(String(offsets[i] || 0).padStart(10, "0") + " 00000 n \n");
  put(`trailer\n<< /Size ${size} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  const out = new Uint8Array(chunks.reduce((s, c) => s + c.length, 0));
  let pos = 0;
  chunks.forEach(c => { out.set(c, pos); pos += c.length; });
  return out;
}

export const SIMIDE_GLOBALS = Object.freeze({
  SIMIDE_DEFAULT_PAGE_FRAME: DEFAULT_PAGE_FRAME,
  simidePageFrameOf: pageFrameOf,
  simidePageFrameRect: pageFrameRect,
  simidePageColumnAt: pageColumnAt,
  simidePageRowAt: pageRowAt,
  simideFormatXref: formatXref,
  simidePageIsInsideFrame: isInsideFrame,
  simidePageFrameSvg: pageFrameSvg,
  simideReorderList: reorderList,
  simidePlanDuplicatePage: planDuplicatePage,
  simidePdfAssemble: pdfAssemble,
  simideNormalizeFrameAdjust: normalizeFrameAdjust,
  simideNormalizeTitleBlock: normalizeTitleBlock,
  simideTitleBlockCells: titleBlockCells,
  simideTitleBlockSvg: titleBlockSvg,
  simideTitleBlockGroup: titleBlockGroup,
  simideTitleBlockRect: titleBlockRect
});
