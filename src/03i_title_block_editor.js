import "./03h_schematic_tree.js";
import { simideEsmPublish } from "./00b_esm_core.js";
import { currentSchematic, getRootMainSchematic, simState } from "./02_boards_and_subassembly_presets.js";
import { CANVAS_PAD_X, CANVAS_PAD_Y, showToast } from "./03_canvas_svg_and_wiring.js";
import { getActiveSchemPageId, getSchematicPages } from "./02d_schematic_pages_and_part_specs.js";
import { renderSchematicCanvas } from "./03b4_part_render_api_and_live_canvas.js";
import { simideEscapeAttr, simideEscapeHtml } from "./00_simide_core_utils.js";
import { saveTreeToLocalStorage } from "./05b_project_tree_sidebar.js";
import { getActiveCadLayoutForQa, renderActiveCadLayout, simideLayoutTitleBlockCells } from "./06_cad_paper_layout_and_custom_parts.js";
import { simideDisplayPageInfo } from "./03h_schematic_tree.js";
import { simideGetProjectTitleBlock, simideSetProjectTitleBlock, simideTitleBlockDate, simideTitleBlockNodeName } from "./03g_schematic_pages_eplan.js";
// FND-A2 M2 step C: names this module publishes on window, also exported (tools/refactor/promote_window_names.js)
export let simideCloseTitleBlockEditor, simideCloseTitleBlockProperties, simideGetTitleBlockTemplate, simideOpenTitleBlockEditor, simideOpenTitleBlockProperties, simideSetTitleBlockTemplate;
function simideBind__(name, value) {
  switch (name) {
    case "simideCloseTitleBlockEditor":
      simideCloseTitleBlockEditor = value;
      break;
    case "simideCloseTitleBlockProperties":
      simideCloseTitleBlockProperties = value;
      break;
    case "simideGetTitleBlockTemplate":
      simideGetTitleBlockTemplate = value;
      break;
    case "simideOpenTitleBlockEditor":
      simideOpenTitleBlockEditor = value;
      break;
    case "simideOpenTitleBlockProperties":
      simideOpenTitleBlockProperties = value;
      break;
    case "simideSetTitleBlockTemplate":
      simideSetTitleBlockTemplate = value;
      break;
  }
  return value;
}
// SimIDE Studio v3.0 — Module 03i: Title block template + editor (Request 31)
// ---------------------------------------------------------------------------------------------
// Purpose: the user draws the title block: rectangles of any size, normal text and attribute text (values that are
//   filled per sheet: project, page title, node, page x / N, date, ... and the user's own attributes) placed in a box
//   with a horizontal + vertical alignment. ONE template per project, in millimetres, stored as
//   projectTree.title_block_template (validated by the bridge, _sanitize_title_block_template). The same template is
//   drawn by the canvas page frame, the Paper Layout screen and every PDF (src/03g, src/06), so screen = paper.
// Template: { version: 1, w, h (mm), items: [
//     { id, type: "rect", x, y, w, h, lw }                                        (line width in mm)
//     { id, type: "text", x, y, w, h, text, size, align, valign, bold, color }    (size in mm)
//     { id, type: "attr", x, y, w, h, key,  size, align, valign, bold, color } ],
//   attributes: [{ key, label }] }   — the user's own attributes; their values live in projectTree.title_block.extra.
//   align: left | center | right; valign: top | middle | bottom; color: normal | muted | accent.
// Layout: @@SIMIDE_TB_TEMPLATE_BEGIN / _END is pure (default template, normalisation, values, SVG renderer, hit test)
//   and is loaded by tests_js/test_title_block_template.js; the editor dialog (browser glue) follows.
// Main globals: simideDefaultTitleBlockTemplate, simideNormalizeTitleBlockTemplate, simideTitleBlockValuesFromCells,
//   simideRenderTitleBlockTemplate, simideTitleBlockTemplateSvg, simideTitleBlockHitTest, SIMIDE_TB_BUILTIN_ATTRS (pure);
//   window.simideGetTitleBlockTemplate, window.simideSetTitleBlockTemplate, window.simideOpenTitleBlockEditor,
//   window.simideCloseTitleBlockEditor, window.simideOpenTitleBlockProperties (two-column Attribute | Value popup,
//   also on double-click of the title block), window.simideCloseTitleBlockProperties (browser).
// Depends on: src/03g (title block cells, project title block store), runtime only.

    // @@SIMIDE_TB_TEMPLATE_BEGIN
    simideEsmPublish("title_block_template"); // pure core: src/modules/title_block_template.mjs (P148 CLEAN-4b)
    // @@SIMIDE_TB_TEMPLATE_END

    // ========================================================================
    // Browser glue: template store + editor dialog
    // ========================================================================
    (function () {
      if (typeof window === "undefined" || typeof document === "undefined") return;
      const H = v => (typeof simideEscapeHtml === "function" ? simideEscapeHtml(v) : String(v == null ? "" : v).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])));
      const A = v => (typeof simideEscapeAttr === "function" ? simideEscapeAttr(v) : H(v));
      const toast = (m, t) => { if (typeof showToast === "function") showToast(m, t || "info"); };
      const clone = o => JSON.parse(JSON.stringify(o));

      window.simideGetTitleBlockTemplate = simideBind__("simideGetTitleBlockTemplate", function () {
        const t = simState.projectTree && simState.projectTree.title_block_template;
        return window.simideNormalizeTitleBlockTemplate(t);
      });
      window.simideSetTitleBlockTemplate = simideBind__("simideSetTitleBlockTemplate", function (tpl) {
        const clean = window.simideNormalizeTitleBlockTemplate(tpl);
        const tree = simState.projectTree || (simState.projectTree = { nodes: [] });
        tree.title_block_template = clean;
        if (typeof saveTreeToLocalStorage === "function") saveTreeToLocalStorage();
        try {
          fetch(`${simState.bridgeUrl}/sim/tree/save_state`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title_block_template: clean }) }).catch(() => {});
        } catch (e) { /* offline: localStorage keeps it */ }
        if (typeof renderSchematicCanvas === "function") renderSchematicCanvas();
        if (simState.canvasSpaceMode === "paper" && typeof renderActiveCadLayout === "function") renderActiveCadLayout();
        return clean;
      });
      // Values of the current sheet (active page of the active node) for the editor preview.
      function previewValues(project) {
        try {
          const rootS = (typeof getRootMainSchematic === "function" && getRootMainSchematic()) || currentSchematic;
          const pages = getSchematicPages(rootS);
          const pg = pages.find(p => p.id === getActiveSchemPageId(rootS)) || pages[0];
          const info = simideDisplayPageInfo ? simideDisplayPageInfo(rootS, pg, pages.length) : { num: pg.num, total: pages.length };
          const cells = window.simideTitleBlockCells({
            project, drawing: pg ? pg.title : "", description: pg ? pg.desc : "", node: simideTitleBlockNodeName(rootS),
            format: window.simidePageFrameOf(rootS).format, pageNum: info.num, pageTotal: info.total, date: simideTitleBlockDate()
          });
          return window.simideTitleBlockValuesFromCells(cells, project.extra);
        } catch (e) { return {}; }
      }

      // ------------------------------------------------------------------ editor state
      const ed = { open: false, tpl: null, project: null, layout: null, sel: null, tool: "select", pick: "all", hist: [], drag: null, libName: "" };
      const snap = (v, free) => free ? Math.round(v * 10) / 10 : Math.round(v);
      const item = id => ed.tpl.items.find(i => i.id === id);
      function pushHist() { ed.hist.push(JSON.stringify(ed.tpl)); if (ed.hist.length > 100) ed.hist.shift(); }
      function newId(prefix) { let n = ed.tpl.items.length + 1, id = `${prefix}${n}`; while (item(id)) id = `${prefix}${++n}`; return id; }
      function keyOptions(cur) {
        const all = window.SIMIDE_TB_BUILTIN_ATTRS.concat(ed.tpl.attributes.map(a => ({ key: a.key, label: a.label + " (own)" })));
        return all.map(a => `<option value="${A(a.key)}"${a.key === cur ? " selected" : ""}>${H(a.label)} — ${H(a.key)}</option>`).join("");
      }
      const css = {
        btn: "padding:3px 8px;border-radius:5px;border:1px solid #334155;background:#1e293b;color:#e2e8f0;font:11px monospace;cursor:pointer",
        on: "padding:3px 8px;border-radius:5px;border:1px solid #f59e0b;background:#78350f;color:#fde68a;font:11px monospace;cursor:pointer",
        inp: "width:100%;box-sizing:border-box;background:#020617;border:1px solid #334155;border-radius:4px;color:#e2e8f0;font:11px monospace;padding:2px 4px;user-select:text;-webkit-user-select:text",
        lbl: "display:block;color:#94a3b8;font:10px monospace;margin-top:4px"
      };

      function renderStage() {
        const svg = document.getElementById("tbEdSvg");
        if (!svg) return;
        const t = ed.tpl;
        svg.setAttribute("viewBox", `-2 -2 ${t.w + 4} ${t.h + 4}`);
        const grid = [];
        for (let x = 0; x <= t.w; x += 1) grid.push(`<line x1="${x}" y1="0" x2="${x}" y2="${t.h}" stroke="${x % 5 ? "#e2e8f0" : "#cbd5e1"}" stroke-width="${x % 5 ? 0.04 : 0.08}"/>`);
        for (let y = 0; y <= t.h; y += 1) grid.push(`<line x1="0" y1="${y}" x2="${t.w}" y2="${y}" stroke="${y % 5 ? "#e2e8f0" : "#cbd5e1"}" stroke-width="${y % 5 ? 0.04 : 0.08}"/>`);
        let selSvg = "";
        const s = ed.sel && item(ed.sel);
        if (s) {
          const hs = Math.max(0.8, Math.min(1.6, t.w / 120));
          selSvg = `<rect x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" fill="rgba(245,158,11,0.08)" stroke="#f59e0b" stroke-width="0.2" stroke-dasharray="0.8 0.5" pointer-events="none"/>` +
            [[s.x, s.y], [s.x + s.w, s.y], [s.x, s.y + s.h], [s.x + s.w, s.y + s.h]].map(([hx, hy]) => `<rect x="${hx - hs / 2}" y="${hy - hs / 2}" width="${hs}" height="${hs}" fill="#f59e0b" pointer-events="none"/>`).join("");
        }
        const drawBox = ed.drag && ed.drag.mode === "create" ? `<rect x="${ed.drag.box.x}" y="${ed.drag.box.y}" width="${ed.drag.box.w}" height="${ed.drag.box.h}" fill="none" stroke="#0ea5e9" stroke-width="0.25" pointer-events="none"/>` : "";
        svg.innerHTML = `<rect x="-2" y="-2" width="${t.w + 4}" height="${t.h + 4}" fill="#f1f5f9"/>` + grid.join("") +
          window.simideRenderTitleBlockTemplate(t, previewValues(projectDraft()), { x: 0, y: 0, w: t.w, h: t.h, plotStyle: "white", editor: true }) + selSvg + drawBox;
        const sz = document.getElementById("tbEdSizeInfo");
        if (sz) sz.textContent = `${t.items.length} items`;
      }
      function projectDraft() { return Object.assign({}, ed.project, { extra: ed.project.extra || {} }); }

      function renderProps() {
        const box = document.getElementById("tbEdProps");
        if (!box) return;
        const s = ed.sel && item(ed.sel);
        const n = (label, k, v, step) => `<label style="${css.lbl}">${label}<input data-tb-prop="${k}" type="number" step="${step || 0.5}" value="${A(v)}" style="${css.inp}"></label>`;
        let html = "";
        if (!s) html = `<div style="color:#94a3b8;font:11px monospace">Nothing selected. Choose a tool and drag on the block, or click an item.</div>`;
        else {
          html = `<div style="color:#fbbf24;font:bold 11px monospace">${s.type === "rect" ? "Rectangle" : (s.type === "text" ? "Text" : "Attribute")} · ${H(s.id)}</div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px">${n("X mm", "x", s.x)}${n("Y mm", "y", s.y)}${n("W mm", "w", s.w)}${n("H mm", "h", s.h)}</div>`;
          if (s.type === "rect") html += n("Line width mm", "lw", s.lw, 0.05);
          else {
            html += s.type === "text"
              ? `<label style="${css.lbl}">Text<input data-tb-prop="text" type="text" value="${A(s.text)}" style="${css.inp}"></label>`
              : `<label style="${css.lbl}">Attribute<select data-tb-prop="key" style="${css.inp}">${keyOptions(s.key)}</select></label>`;
            html += n("Text height mm", "size", s.size, 0.1);
            const seg = (prop, opts, cur) => `<div style="display:flex;gap:3px;margin-top:4px">` + opts.map(([v, l]) => `<button type="button" data-tb-set="${prop}" data-tb-val="${v}" style="${cur === v ? css.on : css.btn};flex:1">${l}</button>`).join("") + `</div>`;
            html += `<span style="${css.lbl}">Alignment</span>` + seg("align", [["left", "Left"], ["center", "Center"], ["right", "Right"]], s.align) + seg("valign", [["top", "Top"], ["middle", "Middle"], ["bottom", "Bottom"]], s.valign);
            html += `<span style="${css.lbl}">Style</span>` + seg("bold", [["false", "Normal"], ["true", "Bold"]], String(!!s.bold)) + seg("color", [["normal", "Normal"], ["muted", "Muted"], ["accent", "Accent"]], s.color);
          }
        }
        box.innerHTML = html;
      }
      function renderValues() {
        const box = document.getElementById("tbEdValues");
        if (!box) return;
        let html = `<div style="color:#38bdf8;font:bold 11px monospace;margin-top:8px">Attribute values</div>
          <button type="button" data-tb-cmd="props" style="${css.on};width:100%;margin-top:4px" title="Two-column table: attribute name and value">Fill values… (Properties)</button>
          <div style="color:#38bdf8;font:bold 11px monospace;margin-top:10px">Own attributes</div>`;
        ed.tpl.attributes.forEach(a => {
          html += `<div style="display:grid;grid-template-columns:1fr auto;gap:3px;align-items:end">
            <label style="${css.lbl}">Label <span style="color:#64748b">(${H(a.key)})</span><input data-tb-attr-label="${A(a.key)}" type="text" value="${A(a.label)}" style="${css.inp}"></label>
            <button type="button" data-tb-attr-del="${A(a.key)}" style="${css.btn}" title="Remove this attribute">✕</button></div>`;
        });
        html += `<button type="button" data-tb-cmd="add-attr" style="${css.btn};margin-top:6px">+ Attribute</button>
          <div style="color:#64748b;font:10px monospace;margin-top:6px">Place an attribute with the Attribute tool to show it on the sheet. Automatic: page title, description, node, date, paper format, page x / N.</div>`;
        box.innerHTML = html;
      }
      function renderToolbar() {
        document.querySelectorAll("#simideTbEditor [data-tb-tool]").forEach(b => { b.setAttribute("style", b.getAttribute("data-tb-tool") === ed.tool ? css.on : css.btn); });
        document.querySelectorAll("#simideTbEditor [data-tb-pick]").forEach(b => { b.setAttribute("style", b.getAttribute("data-tb-pick") === ed.pick ? css.on : css.btn); });
        const w = document.getElementById("tbEdW"), h = document.getElementById("tbEdH");
        if (w && document.activeElement !== w) w.value = ed.tpl.w;
        if (h && document.activeElement !== h) h.value = ed.tpl.h;
      }
      function refresh(all) { renderStage(); renderToolbar(); if (all !== false) { renderProps(); } }

      window.simideOpenTitleBlockEditor = simideBind__("simideOpenTitleBlockEditor", function (opts) {
        const o = opts || {};
        simideCloseTitleBlockEditor();
        ed.open = true;
        ed.tpl = clone(simideGetTitleBlockTemplate());
        const P = simideGetProjectTitleBlock();
        ed.project = { project: P.project, drawn_by: P.drawn_by, revision: P.revision, extra: Object.assign({}, P.extra || {}) };
        ed.layout = o.layout || null;
        ed.sel = null; ed.tool = "select"; ed.pick = "all"; ed.hist = []; ed.drag = null; ed.libName = "";
        const tools = [["select", "Select (V)"], ["rect", "Rectangle (R)"], ["text", "Text (T)"], ["attr", "Attribute (A)"]];
        const div = document.createElement("div");
        div.id = "simideTbEditor";
        div.setAttribute("tabindex", "-1");
        div.setAttribute("style", "position:fixed;inset:0;z-index:99990;background:rgba(2,6,23,0.78);display:flex;align-items:center;justify-content:center;font:11px monospace");
        div.innerHTML = `<div style="width:min(1200px,96vw);max-height:94vh;display:flex;flex-direction:column;background:#0f172a;border:1px solid #f59e0b;border-radius:10px;box-shadow:0 20px 60px rgba(0,0,0,.6);overflow:hidden">
          <div style="display:flex;align-items:center;gap:8px;padding:8px 10px;border-bottom:1px solid #1e293b">
            <div style="color:#fbbf24;font:bold 13px monospace;flex:1">Title block editor <span style="color:#94a3b8;font:11px monospace">— one template for every page, layout and PDF</span></div>
            <button type="button" data-tb-cmd="lib-load" style="${css.btn}" title="Load a template from the global library (assets/title_blocks)">Load…</button>
            <button type="button" data-tb-cmd="lib-save" style="${css.btn}" title="Save this template to the global library (assets/title_blocks) to reuse it in any project">Save as…</button>
            <button type="button" data-tb-cmd="reset" style="${css.btn}" title="Back to the standard title block">Reset to default</button>
            <button type="button" data-tb-cmd="cancel" style="${css.btn}">Cancel</button>
            <button type="button" data-tb-cmd="save" style="${css.on}">Save</button>
          </div>
          <div style="display:flex;flex-wrap:wrap;align-items:center;gap:5px;padding:6px 10px;border-bottom:1px solid #1e293b">
            ${tools.map(([k, l]) => `<button type="button" data-tb-tool="${k}" style="${css.btn}">${l}</button>`).join("")}
            <span style="color:#94a3b8;margin-left:6px" title="Selection filter: only this kind of item is picked by a click">Pick:</span>
            ${[["all", "All"], ["rect", "Rect"], ["text", "Text"], ["attr", "Attr"]].map(([k, l]) => `<button type="button" data-tb-pick="${k}" style="${css.btn}">${l}</button>`).join("")}
            <span style="width:10px"></span>
            <button type="button" data-tb-cmd="dup" style="${css.btn}">Duplicate</button>
            <button type="button" data-tb-cmd="del" style="${css.btn}">Delete</button>
            <button type="button" data-tb-cmd="undo" style="${css.btn}">Undo</button>
            <span style="width:10px"></span>
            <span style="color:#94a3b8">Block</span>
            <input id="tbEdW" type="number" step="1" min="20" max="400" style="${css.inp};width:62px"> ×
            <input id="tbEdH" type="number" step="1" min="5" max="280" style="${css.inp};width:56px"> mm
            <span id="tbEdSizeInfo" style="color:#64748b;margin-left:auto"></span>
          </div>
          <div style="display:flex;gap:0;min-height:0;flex:1">
            <div style="flex:1;min-width:0;padding:10px;overflow:auto;background:#020617;position:relative">
              <div id="tbEdLib" style="display:none;position:absolute;left:10px;right:10px;top:10px;z-index:5;background:#0f172a;border:1px solid #38bdf8;border-radius:8px;padding:8px;max-height:80%;overflow:auto"></div>
              <svg id="tbEdSvg" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;display:block;background:#f1f5f9;border-radius:6px;touch-action:none;cursor:crosshair"></svg>
              <div style="color:#64748b;margin-top:6px">Drag to draw · with Text / Attribute, click inside a rectangle to fill it · Pick: Rect / Text / Attr = a click selects only that kind · click a selected item again = the item underneath · drag an item to move it, a corner to resize · snap 1 mm (Alt = 0.1 mm) · arrows move 1 mm (Shift 5 mm) · Del deletes · Ctrl/Cmd+Z undo</div>
            </div>
            <div style="width:300px;flex-shrink:0;border-left:1px solid #1e293b;padding:8px 10px;overflow:auto">
              <div id="tbEdProps"></div>
              <div id="tbEdValues"></div>
            </div>
          </div>
        </div>`;
        document.body.appendChild(div);
        refresh();
        renderValues();
        try { div.focus(); } catch (e) { /* ignore */ }
        return true;
      });
      window.simideCloseTitleBlockEditor = simideBind__("simideCloseTitleBlockEditor", function () {
        document.getElementById("simideTbEditor")?.remove();
        ed.open = false; ed.drag = null;
      });
      window.simideTitleBlockEditorState = () => ed; // QA / debugging

      function save() {
        simideSetTitleBlockTemplate(ed.tpl);
        // values are edited in Title block properties; drop values of own attributes that were removed here
        const keep = new Set(ed.tpl.attributes.map(a => a.key));
        const P = simideGetProjectTitleBlock();
        const extra = {};
        Object.keys(P.extra || {}).forEach(k => { if (keep.has(k)) extra[k] = P.extra[k]; });
        simideSetProjectTitleBlock({ project: P.project, drawn_by: P.drawn_by, revision: P.revision, extra });
        simideCloseTitleBlockEditor();
        toast("Title block saved for every page and layout.", "success");
      }

      // ------------------------------------------------------------------ pointer: draw / move / resize
      function toMm(ev) {
        const svg = document.getElementById("tbEdSvg");
        const pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY;
        const m = svg.getScreenCTM();
        const p = m ? pt.matrixTransform(m.inverse()) : { x: 0, y: 0 };
        return { x: Math.max(0, Math.min(ed.tpl.w, p.x)), y: Math.max(0, Math.min(ed.tpl.h, p.y)) };
      }
      function cornerAt(it, p) {
        const tol = Math.max(0.9, ed.tpl.w / 150);
        const cs = [["nw", it.x, it.y], ["ne", it.x + it.w, it.y], ["sw", it.x, it.y + it.h], ["se", it.x + it.w, it.y + it.h]];
        const c = cs.find(([, cx, cy]) => Math.abs(cx - p.x) <= tol && Math.abs(cy - p.y) <= tol);
        return c ? c[0] : null;
      }
      document.addEventListener("pointerdown", ev => {
        if (!ed.open || !ev.target || !ev.target.closest || !ev.target.closest("#tbEdSvg")) return;
        ev.preventDefault();
        const p = toMm(ev), free = ev.altKey;
        const sp = { x: snap(p.x, free), y: snap(p.y, free) };
        if (ed.tool === "select") {
          const cur = ed.sel && item(ed.sel);
          const corner = (cur && (ed.pick === "all" || cur.type === ed.pick)) ? cornerAt(cur, p) : null;
          if (corner) { ed.drag = { mode: "resize", corner, start: sp, orig: clone(cur), pushed: false }; return; }
          // clicking the selected item again (without dragging) picks the next item underneath it (e.g. the outer frame)
          const under = window.simideTitleBlockHitTestAll(ed.tpl, p.x, p.y, ed.pick);
          const keep = ed.sel && under.indexOf(ed.sel) !== -1;
          const hit = keep ? ed.sel : (under[0] || null);
          ed.sel = hit;
          ed.drag = hit ? { mode: "move", start: sp, orig: clone(item(hit)), pushed: false, cycle: keep && under.length > 1 ? under : null } : null;
          refresh();
          return;
        }
        ed.drag = { mode: "create", start: sp, box: { x: sp.x, y: sp.y, w: 0, h: 0 }, startRaw: p };
        renderStage();
      });
      document.addEventListener("pointermove", ev => {
        if (!ed.open || !ed.drag) return;
        const p = toMm(ev), free = ev.altKey;
        const sp = { x: snap(p.x, free), y: snap(p.y, free) };
        const d = ed.drag;
        if (d.mode === "create") {
          d.box = { x: Math.min(d.start.x, sp.x), y: Math.min(d.start.y, sp.y), w: Math.abs(sp.x - d.start.x), h: Math.abs(sp.y - d.start.y) };
          renderStage();
          return;
        }
        const it = item(ed.sel);
        if (!it) return;
        const dx = sp.x - d.start.x, dy = sp.y - d.start.y;
        if (!dx && !dy) return;
        if (!d.pushed) { ed.hist.push(JSON.stringify(Object.assign(clone(ed.tpl), { items: ed.tpl.items.map(i => i.id === it.id ? d.orig : i) }))); d.pushed = true; }
        const o = d.orig, W = ed.tpl.w, Hh = ed.tpl.h;
        if (d.mode === "move") {
          it.x = Math.max(0, Math.min(W - o.w, o.x + dx));
          it.y = Math.max(0, Math.min(Hh - o.h, o.y + dy));
        } else {
          let x1 = o.x, y1 = o.y, x2 = o.x + o.w, y2 = o.y + o.h;
          if (d.corner.indexOf("w") !== -1) x1 = Math.min(x2 - 0.5, o.x + dx); else x2 = Math.max(x1 + 0.5, x2 + dx);
          if (d.corner.indexOf("n") !== -1) y1 = Math.min(y2 - 0.5, o.y + dy); else y2 = Math.max(y1 + 0.5, y2 + dy);
          it.x = Math.max(0, x1); it.y = Math.max(0, y1); it.w = Math.min(W, x2) - it.x; it.h = Math.min(Hh, y2) - it.y;
        }
        ["x", "y", "w", "h"].forEach(k => { it[k] = Math.round(it[k] * 100) / 100; });
        renderStage();
      });
      document.addEventListener("pointerup", ev => {
        if (!ed.open || !ed.drag) return;
        const d = ed.drag;
        ed.drag = null;
        if (d.mode !== "create") {
          if (d.mode === "move" && !d.pushed && d.cycle) ed.sel = d.cycle[(d.cycle.indexOf(ed.sel) + 1) % d.cycle.length];
          renderProps(); renderStage(); return;
        }
        const p = toMm(ev);
        const moved = Math.hypot(p.x - d.startRaw.x, p.y - d.startRaw.y) >= 1;
        let box = d.box;
        if (!moved || box.w < 0.5 || box.h < 0.5) {
          if (ed.tool === "rect") { renderStage(); return; }
          // a click with Text / Attribute: fill the rectangle under the pointer, else a 40 x 6 mm box
          const host = ed.tpl.items.filter(i => i.type === "rect" && p.x >= i.x && p.x <= i.x + i.w && p.y >= i.y && p.y <= i.y + i.h).sort((a, b) => a.w * a.h - b.w * b.h)[0];
          box = host ? { x: host.x, y: host.y, w: host.w, h: host.h } : { x: Math.min(d.start.x, ed.tpl.w - 40), y: Math.min(d.start.y, ed.tpl.h - 6), w: Math.min(40, ed.tpl.w), h: Math.min(6, ed.tpl.h) };
        }
        pushHist();
        const base = { x: box.x, y: box.y, w: box.w, h: box.h };
        let it;
        if (ed.tool === "rect") it = Object.assign({ id: newId("r"), type: "rect", lw: 0.25 }, base);
        else if (ed.tool === "text") it = Object.assign({ id: newId("t"), type: "text", text: "Text", size: Math.min(2.5, Math.max(0.8, base.h * 0.6)), align: "left", valign: "middle", bold: false, color: "normal" }, base);
        else it = Object.assign({ id: newId("a"), type: "attr", key: (ed.tpl.attributes[0] || {}).key || "project", size: Math.min(3.5, Math.max(0.8, base.h * 0.6)), align: "left", valign: "middle", bold: false, color: "normal" }, base);
        ed.tpl.items.push(it);
        ed.tpl = window.simideNormalizeTitleBlockTemplate(ed.tpl);
        ed.sel = it.id;
        ed.tool = "select";
        refresh();
      });

      // ------------------------------------------------------------------ buttons / inputs / keys
      document.addEventListener("click", ev => {
        if (!ed.open || !ev.target || !ev.target.closest) return;
        const el = ev.target.closest("#simideTbEditor [data-tb-tool],#simideTbEditor [data-tb-pick],#simideTbEditor [data-tb-cmd],#simideTbEditor [data-tb-set],#simideTbEditor [data-tb-attr-del],#simideTbEditor [data-tb-lib]");
        if (!el) return;
        if (el.hasAttribute("data-tb-tool")) { ed.tool = el.getAttribute("data-tb-tool"); renderToolbar(); return; }
        if (el.hasAttribute("data-tb-pick")) {
          ed.pick = el.getAttribute("data-tb-pick");
          ed.tool = "select";
          const cur = ed.sel && item(ed.sel);
          if (cur && ed.pick !== "all" && cur.type !== ed.pick) ed.sel = null;
          refresh(); return;
        }
        if (el.hasAttribute("data-tb-lib")) { libAction(el.getAttribute("data-tb-lib"), el.getAttribute("data-tb-file"), el.getAttribute("data-tb-name")); return; }
        if (el.hasAttribute("data-tb-set")) {
          const it = item(ed.sel); if (!it) return;
          pushHist();
          const k = el.getAttribute("data-tb-set"), v = el.getAttribute("data-tb-val");
          it[k] = k === "bold" ? v === "true" : v;
          refresh(); return;
        }
        if (el.hasAttribute("data-tb-attr-del")) {
          const key = el.getAttribute("data-tb-attr-del");
          pushHist();
          ed.tpl.attributes = ed.tpl.attributes.filter(a => a.key !== key);
          if (ed.project.extra) delete ed.project.extra[key];
          renderValues(); refresh(); return;
        }
        const cmd = el.getAttribute("data-tb-cmd");
        if (cmd === "save") return save();
        if (cmd === "lib-save") return libSave();
        if (cmd === "lib-load") return libOpen();
        if (cmd === "props") {
          return simideOpenTitleBlockProperties({
            layout: ed.layout, attributes: ed.tpl.attributes,
            onSaved: () => { const P = simideGetProjectTitleBlock(); ed.project = { project: P.project, drawn_by: P.drawn_by, revision: P.revision, extra: Object.assign({}, P.extra || {}) }; renderStage(); }
          });
        }
        if (cmd === "cancel") return simideCloseTitleBlockEditor();
        if (cmd === "reset") { pushHist(); ed.tpl = Object.assign(window.simideDefaultTitleBlockTemplate(), { attributes: ed.tpl.attributes }); ed.sel = null; refresh(); return; }
        if (cmd === "undo") return undo();
        if (cmd === "del") return delSel();
        if (cmd === "dup") {
          const it = item(ed.sel); if (!it) return;
          pushHist();
          const c = Object.assign(clone(it), { id: newId(it.type[0]), x: Math.min(ed.tpl.w - it.w, it.x + 2), y: Math.min(ed.tpl.h - it.h, it.y + 2) });
          ed.tpl.items.push(c); ed.sel = c.id; refresh(); return;
        }
        if (cmd === "add-attr") {
          const label = window.prompt("Name of the new attribute (e.g. Approved by, Customer, Drawing no.):", "");
          if (!label || !label.trim()) return;
          let key = label.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").replace(/^([^a-z])/, "a_$1").slice(0, 32) || "attr";
          const builtin = window.SIMIDE_TB_BUILTIN_ATTRS.map(a => a.key);
          let k2 = key, n = 2;
          while (builtin.indexOf(k2) !== -1 || ed.tpl.attributes.some(a => a.key === k2)) k2 = `${key}_${n++}`;
          pushHist();
          ed.tpl.attributes.push({ key: k2, label: label.trim().slice(0, 40) });
          renderValues(); refresh(); return;
        }
      });
      // ---- global template library (bridge: /sim/title_blocks, folder assets/title_blocks)
      const libUrl = path => `${simState.bridgeUrl}${path}`;
      async function libSave() {
        const name = window.prompt("Template name (saved in the global library, reusable in every project):", ed.libName || "");
        if (name === null || !name.trim()) return null;
        const post = overwrite => fetch(libUrl("/sim/title_blocks/save"), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: name.trim(), template: window.simideNormalizeTitleBlockTemplate(ed.tpl), overwrite }) });
        try {
          let r = await post(false);
          if (r.status === 409) {
            if (!window.confirm(`A template named "${name.trim()}" already exists in the library. Replace it?`)) return null;
            r = await post(true);
          }
          const j = await r.json();
          if (!r.ok) { toast(`Template not saved: ${j.message || r.status}`, "error"); return null; }
          ed.libName = j.name;
          toast(`Template saved: assets/title_blocks/${j.file}`, "success");
          if (document.getElementById("tbEdLib").style.display !== "none") renderLib(j.templates);
          return j;
        } catch (e) { toast("Bridge not reachable — the library needs the SimIDE bridge.", "error"); return null; }
      }
      function renderLib(list) {
        const box = document.getElementById("tbEdLib");
        if (!box) return;
        const rows = (list || []).map(t => `<div style="display:flex;align-items:center;gap:6px;padding:4px 0;border-bottom:1px solid #1e293b">
            <div style="flex:1;min-width:0"><div style="color:#e2e8f0;font:bold 11px monospace;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${H(t.name)}</div>
            <div style="color:#64748b;font:10px monospace">${H(t.w)} × ${H(t.h)} mm · ${H(t.items)} items${t.attributes ? " · " + H(t.attributes) + " own attr." : ""} · ${H(t.modified)} · ${H(t.file)}</div></div>
            <button type="button" data-tb-lib="load" data-tb-file="${A(t.file)}" data-tb-name="${A(t.name)}" style="${css.on}">Load</button>
            <button type="button" data-tb-lib="delete" data-tb-file="${A(t.file)}" data-tb-name="${A(t.name)}" style="${css.btn}">Delete</button></div>`).join("");
        box.innerHTML = `<div style="display:flex;align-items:center;gap:6px;margin-bottom:6px"><div style="color:#38bdf8;font:bold 12px monospace;flex:1">Title block library <span style="color:#64748b;font:10px monospace">assets/title_blocks — shared by every project</span></div>
          <button type="button" data-tb-lib="close" style="${css.btn}">Close</button></div>` +
          (rows || `<div style="color:#94a3b8">The library is empty. Use “Save as…” to add the current template.</div>`);
        box.style.display = "block";
      }
      async function libOpen() {
        try {
          const r = await fetch(libUrl("/sim/title_blocks"));
          const j = await r.json();
          if (!r.ok) { toast(`Library not available: ${j.message || r.status}`, "error"); return null; }
          renderLib(j.templates);
          return j.templates;
        } catch (e) { toast("Bridge not reachable — the library needs the SimIDE bridge.", "error"); return null; }
      }
      async function libAction(action, file, name) {
        const box = document.getElementById("tbEdLib");
        if (action === "close") { if (box) box.style.display = "none"; return; }
        try {
          if (action === "load") {
            const r = await fetch(libUrl(`/sim/title_blocks/get?file=${encodeURIComponent(file)}`));
            const j = await r.json();
            if (!r.ok) { toast(`Template not loaded: ${j.message || r.status}`, "error"); return; }
            pushHist();
            ed.tpl = window.simideNormalizeTitleBlockTemplate(j.template);
            ed.sel = null; ed.libName = j.name;
            if (box) box.style.display = "none";
            refresh(); renderValues();
            toast(`Loaded “${j.name}” — press Save to use it in this project.`, "info");
            return;
          }
          if (action === "delete") {
            if (!window.confirm(`Delete the template "${name}" from the global library? Every project loses it; this cannot be undone.`)) return;
            const r = await fetch(libUrl("/sim/title_blocks/delete"), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ file }) });
            const j = await r.json();
            if (!r.ok) { toast(`Template not deleted: ${j.message || r.status}`, "error"); return; }
            renderLib(j.templates);
            toast(`Deleted “${name}” from the library.`, "info");
          }
        } catch (e) { toast("Bridge not reachable — the library needs the SimIDE bridge.", "error"); }
      }
      window.simideTitleBlockLibrary = { save: libSave, open: libOpen, action: libAction }; // QA

      function undo() { const prev = ed.hist.pop(); if (!prev) return; ed.tpl = JSON.parse(prev); if (ed.sel && !item(ed.sel)) ed.sel = null; refresh(); renderValues(); }
      function delSel() { if (!ed.sel || !item(ed.sel)) return; pushHist(); ed.tpl.items = ed.tpl.items.filter(i => i.id !== ed.sel); ed.sel = null; refresh(); }
      document.addEventListener("change", ev => {
        if (!ed.open || !ev.target || !ev.target.closest || !ev.target.closest("#simideTbEditor")) return;
        const t = ev.target;
        if (t.id === "tbEdW" || t.id === "tbEdH") {
          pushHist();
          ed.tpl[t.id === "tbEdW" ? "w" : "h"] = Number(t.value);
          ed.tpl = window.simideNormalizeTitleBlockTemplate(ed.tpl);
          refresh(); return;
        }
        if (t.hasAttribute("data-tb-prop")) {
          const it = item(ed.sel); if (!it) return;
          pushHist();
          const k = t.getAttribute("data-tb-prop");
          it[k] = (k === "text" || k === "key") ? t.value : Number(t.value);
          ed.tpl = window.simideNormalizeTitleBlockTemplate(ed.tpl);
          refresh(); return;
        }
      });
      document.addEventListener("input", ev => {
        if (!ed.open || !ev.target || !ev.target.closest || !ev.target.closest("#simideTbEditor")) return;
        const t = ev.target;
        if (t.hasAttribute("data-tb-attr-label")) { const a = ed.tpl.attributes.find(x => x.key === t.getAttribute("data-tb-attr-label")); if (a) a.label = t.value.slice(0, 40); }
      });
      // ------------------------------------------------------------------ "Title block properties" (iProperties-like)
      // Two columns: attribute name | value. Project fields and the user's own attributes are editable; automatic values
      // (page title, node, date, format, page x / N) are shown read-only. OK saves once for every sheet.
      const pp = { open: false, opts: null };
      window.simideOpenTitleBlockProperties = simideBind__("simideOpenTitleBlockProperties", function (opts) {
        const o = opts || {};
        simideCloseTitleBlockProperties();
        pp.open = true; pp.opts = o;
        const P = simideGetProjectTitleBlock();
        const attrs = Array.isArray(o.attributes) ? o.attributes : simideGetTitleBlockTemplate().attributes;
        const auto = (o.layout && typeof simideLayoutTitleBlockCells === "function")
          ? window.simideTitleBlockValuesFromCells(simideLayoutTitleBlockCells(o.layout), {}) : previewValues(P);
        const cell = "padding:4px 6px;border-bottom:1px solid #1e293b;vertical-align:middle";
        const row = (label, key, value, kind) => `<tr><td style="${cell};color:#cbd5e1;width:42%">${H(label)}${kind === "own" ? ` <span style="color:#64748b">(${H(key)})</span>` : ""}</td>
          <td style="${cell}"><input data-tbp-${kind}="${A(key)}" type="text" maxlength="80" value="${A(value || "")}" style="${css.inp}"></td></tr>`;
        const ro = (label, value) => `<tr><td style="${cell};color:#64748b">${H(label)}</td><td style="${cell};color:#64748b">${H(value || "-")}</td></tr>`;
        let rows = row("Project", "project", P.project, "field") + row("Drawn by", "drawn_by", P.drawn_by, "field") + row("Revision", "revision", P.revision, "field");
        if (o.layout) rows += row("Drawing title (this layout)", "drawing_title", o.layout.drawingTitle || o.layout.name || "", "layout");
        attrs.forEach(a => { rows += row(a.label, a.key, (P.extra || {})[a.key], "own"); });
        if (!attrs.length) rows += `<tr><td colspan="2" style="${cell};color:#64748b">No own attributes yet — add them in the title block editor (+ Attribute).</td></tr>`;
        const autoRows = [["Page / drawing title", auto.drawing], ["System (=)", auto.node], ["Date", auto.date], ["Paper format", auto.format], ["Page", auto.page]].map(([l, v]) => ro(l, v)).join("");
        const div = document.createElement("div");
        div.id = "simideTbProps";
        div.setAttribute("style", "position:fixed;inset:0;z-index:99995;background:rgba(2,6,23,0.6);display:flex;align-items:center;justify-content:center;font:11px monospace");
        div.innerHTML = `<div style="width:min(560px,94vw);max-height:90vh;display:flex;flex-direction:column;background:#0f172a;border:1px solid #38bdf8;border-radius:10px;box-shadow:0 20px 60px rgba(0,0,0,.6);overflow:hidden">
          <div style="padding:8px 10px;border-bottom:1px solid #1e293b;color:#38bdf8;font:bold 13px monospace">Title block properties <span style="color:#94a3b8;font:11px monospace">— values for every page and layout</span></div>
          <div style="overflow:auto;padding:6px 10px">
            <table style="width:100%;border-collapse:collapse">
              <thead><tr><th style="${cell};text-align:left;color:#fbbf24">Attribute</th><th style="${cell};text-align:left;color:#fbbf24">Value</th></tr></thead>
              <tbody>${rows}</tbody>
              <tbody><tr><td colspan="2" style="${cell};color:#94a3b8;padding-top:10px">Automatic (read-only)</td></tr>${autoRows}</tbody>
            </table>
          </div>
          <div style="display:flex;gap:6px;justify-content:flex-end;padding:8px 10px;border-top:1px solid #1e293b">
            <button type="button" data-tbp-cmd="editor" style="${css.btn};margin-right:auto"${o.fromEditor === false || o.onSaved ? " hidden" : ""}>Edit layout of the title block…</button>
            <button type="button" data-tbp-cmd="cancel" style="${css.btn}">Cancel</button>
            <button type="button" data-tbp-cmd="ok" style="${css.on}">OK</button>
          </div></div>`;
        document.body.appendChild(div);
        const first = div.querySelector("input");
        if (first) { try { first.focus(); first.select(); } catch (e) { /* ignore */ } }
        return true;
      });
      window.simideCloseTitleBlockProperties = simideBind__("simideCloseTitleBlockProperties", function () {
        document.getElementById("simideTbProps")?.remove();
        pp.open = false;
      });
      function propsOk() {
        const box = document.getElementById("simideTbProps");
        if (!box) return null;
        const P = simideGetProjectTitleBlock();
        const next = { project: P.project, drawn_by: P.drawn_by, revision: P.revision, extra: Object.assign({}, P.extra || {}) };
        box.querySelectorAll("[data-tbp-field]").forEach(i => { next[i.getAttribute("data-tbp-field")] = i.value; });
        box.querySelectorAll("[data-tbp-own]").forEach(i => { next.extra[i.getAttribute("data-tbp-own")] = i.value; });
        const lay = pp.opts && pp.opts.layout;
        const dt = box.querySelector('[data-tbp-layout="drawing_title"]');
        if (lay && dt) lay.drawingTitle = dt.value.trim();
        const saved = simideSetProjectTitleBlock(next);
        const cb = pp.opts && pp.opts.onSaved;
        simideCloseTitleBlockProperties();
        if (typeof cb === "function") cb(saved);
        toast("Title block values saved for every page and layout.", "success");
        return saved;
      }
      document.addEventListener("click", ev => {
        if (!pp.open || !ev.target || !ev.target.closest) return;
        const b = ev.target.closest("#simideTbProps [data-tbp-cmd]");
        if (!b) return;
        const cmd = b.getAttribute("data-tbp-cmd");
        if (cmd === "ok") propsOk();
        else if (cmd === "cancel") simideCloseTitleBlockProperties();
        else if (cmd === "editor") { const lay = pp.opts && pp.opts.layout; simideCloseTitleBlockProperties(); simideOpenTitleBlockEditor({ layout: lay }); }
      });
      // window capture: runs before the editor's and the canvas' key handlers
      window.addEventListener("keydown", ev => {
        if (!pp.open) return;
        ev.stopPropagation();
        if (ev.key === "Escape") { ev.preventDefault(); simideCloseTitleBlockProperties(); }
        else if (ev.key === "Enter") { ev.preventDefault(); propsOk(); }
      }, true);
      // Double-click the title block: on the Paper Layout sheet, or on the page frame in the Schematic canvas.
      document.addEventListener("dblclick", ev => {
        if (!ev.target || !ev.target.closest || ed.open || pp.open) return;
        const lt = ev.target.closest("#layoutIsoTitleBlock");
        if (lt) {
          if (ev.target.closest("button")) return;
          const lay = typeof getActiveCadLayoutForQa === "function" ? getActiveCadLayoutForQa() : null;
          simideOpenTitleBlockProperties({ layout: lay });
          return;
        }
        const plane = ev.target.closest("#schematicPlane");
        if (!plane || ev.target.closest("[data-part-id]") || simState.canvasViewMode !== "schematic") return;
        const r = plane.getBoundingClientRect();
        if (!r.width || !r.height) return;
        const x = (ev.clientX - r.left) * 24000 / r.width, y = (ev.clientY - r.top) * 18000 / r.height;
        const schem = currentSchematic;
        const frame = window.simidePageFrameOf(schem);
        if (!frame.show) return;
        const tb = window.simideTitleBlockRect(frame, CANVAS_PAD_X, CANVAS_PAD_Y, simideGetTitleBlockTemplate());
        if (x >= tb.x && x <= tb.x + tb.w && y >= tb.y && y <= tb.y + tb.h) { ev.preventDefault(); ev.stopPropagation(); simideOpenTitleBlockProperties(); }
      }, true);

      document.addEventListener("keydown", ev => {
        if (!ed.open) return;
        const typing = ev.target && /^(INPUT|SELECT|TEXTAREA)$/.test(ev.target.tagName);
        ev.stopPropagation(); // the canvas shortcuts (delete part, PageUp, ...) must not act while the editor is open
        if (ev.key === "Escape") { if (ed.sel) { ed.sel = null; refresh(); } else simideCloseTitleBlockEditor(); ev.preventDefault(); return; }
        if (typing) return;
        if ((ev.ctrlKey || ev.metaKey) && (ev.key === "z" || ev.key === "Z")) { ev.preventDefault(); undo(); return; }
        if (ev.key === "Delete" || ev.key === "Backspace") { ev.preventDefault(); delSel(); return; }
        const tk = { v: "select", r: "rect", t: "text", a: "attr" }[String(ev.key).toLowerCase()];
        if (tk && !ev.ctrlKey && !ev.metaKey) { ed.tool = tk; renderToolbar(); ev.preventDefault(); return; }
        const mv = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[ev.key];
        const it = ed.sel && item(ed.sel);
        if (mv && it) {
          ev.preventDefault();
          const st = ev.shiftKey ? 5 : 1;
          pushHist();
          it.x = Math.max(0, Math.min(ed.tpl.w - it.w, it.x + mv[0] * st));
          it.y = Math.max(0, Math.min(ed.tpl.h - it.h, it.y + mv[1] * st));
          refresh();
        }
      }, true);
    })();
