import "./03i_title_block_editor.js";
import { simideEsmPublish } from "./00b_esm_core.js";
import { currentSchematic, getRootMainSchematic, openSubAssemblyView, simState } from "./02_boards_and_subassembly_presets.js";
import { getActiveSchemPageId, getEffectivePartLayout, getPartSchemPageId, getVisiblePartsForSchematicMode, setActiveSchemPageId } from "./02d_schematic_pages_and_part_specs.js";
import { CANVAS_PAD_X, CANVAS_PAD_Y, getIecDesignatorForPart, showToast, simideNotifySchematicChanged } from "./03_canvas_svg_and_wiring.js";
import { saveAllNodeJsonFiles, syncDiagramJsonTextFromSchematic } from "./04_json_sync_and_firmware_sim.js";
import { getPartModeLeft, getPartModeTop } from "./02c_wokwi_pin_catalog_and_layout.js";
import { setCanvasViewMode, simideInterruptionFlagRects } from "./03e_canvas_erc_crossprobe.js";
import { renderSchematicCanvas, simideSwap__renderSchematicCanvas } from "./03b4_part_render_api_and_live_canvas.js";
import { simideEscapeAttr, simideEscapeHtml } from "./00_simide_core_utils.js";
import { renderProjectSchematicSubTab, saveTreeToLocalStorage } from "./05b_project_tree_sidebar.js";
import { centerViewportOnSchematic, pushSchematicHistory, simideCaptureCanvasHtml } from "./06_cad_paper_layout_and_custom_parts.js";
import { simideGetTitleBlockTemplate } from "./03i_title_block_editor.js";
import { simideWithSchemPage } from "./03g_schematic_pages_eplan.js";
import { setCanvasZoom } from "./05_project_tree_and_node_bundle.js";
import { simideCurrent__pushSchematicHistory, simideSwap__pushSchematicHistory } from "./06_cad_paper_layout_and_custom_parts.js";
// FND-A2 M2 step C: names this module publishes on window, also exported (tools/refactor/promote_window_names.js)
export let simideAddViewport, simideApplyTextScale, simideCanvasTextScale, simideDeleteViewport, simideFitFrameToContent, simideGoToNamedView, simideIsDiagramDirty, simideJumpToViewportSource, simideMarkDiagramDirty, simideOnPageSheetSelect, simideOpenNamedViewsPanel, simideOpenViewportDialog, simideOpenViewportProperties, simidePageBackgroundHtml, simidePageBackgroundOf, simidePageFitIssues, simidePageSheetFormat, simidePaperLook, simideProjectSheetFormat, simideRefreshSaveButton, simideRenderPageViewports, simideResetFrame, simideSaveNamedView, simideSaveNow, simideSaveViewport, simideSetFrameAdjust, simideSetPageBackground, simideSetPageSheetFormat, simideSetProjectSheetFormat, simideViewportContentFor, simideViewportLayerHtml, simideZoomToPlaneRect;
function simideBind__(name, value) {
  switch (name) {
    case "simideAddViewport":
      simideAddViewport = value;
      break;
    case "simideApplyTextScale":
      simideApplyTextScale = value;
      break;
    case "simideCanvasTextScale":
      simideCanvasTextScale = value;
      break;
    case "simideDeleteViewport":
      simideDeleteViewport = value;
      break;
    case "simideFitFrameToContent":
      simideFitFrameToContent = value;
      break;
    case "simideGoToNamedView":
      simideGoToNamedView = value;
      break;
    case "simideIsDiagramDirty":
      simideIsDiagramDirty = value;
      break;
    case "simideJumpToViewportSource":
      simideJumpToViewportSource = value;
      break;
    case "simideMarkDiagramDirty":
      simideMarkDiagramDirty = value;
      break;
    case "simideOnPageSheetSelect":
      simideOnPageSheetSelect = value;
      break;
    case "simideOpenNamedViewsPanel":
      simideOpenNamedViewsPanel = value;
      break;
    case "simideOpenViewportDialog":
      simideOpenViewportDialog = value;
      break;
    case "simideOpenViewportProperties":
      simideOpenViewportProperties = value;
      break;
    case "simidePageBackgroundHtml":
      simidePageBackgroundHtml = value;
      break;
    case "simidePageBackgroundOf":
      simidePageBackgroundOf = value;
      break;
    case "simidePageFitIssues":
      simidePageFitIssues = value;
      break;
    case "simidePageSheetFormat":
      simidePageSheetFormat = value;
      break;
    case "simidePaperLook":
      simidePaperLook = value;
      break;
    case "simideProjectSheetFormat":
      simideProjectSheetFormat = value;
      break;
    case "simideRefreshSaveButton":
      simideRefreshSaveButton = value;
      break;
    case "simideRenderPageViewports":
      simideRenderPageViewports = value;
      break;
    case "simideResetFrame":
      simideResetFrame = value;
      break;
    case "simideSaveNamedView":
      simideSaveNamedView = value;
      break;
    case "simideSaveNow":
      simideSaveNow = value;
      break;
    case "simideSaveViewport":
      simideSaveViewport = value;
      break;
    case "simideSetFrameAdjust":
      simideSetFrameAdjust = value;
      break;
    case "simideSetPageBackground":
      simideSetPageBackground = value;
      break;
    case "simideSetPageSheetFormat":
      simideSetPageSheetFormat = value;
      break;
    case "simideSetProjectSheetFormat":
      simideSetProjectSheetFormat = value;
      break;
    case "simideViewportContentFor":
      simideViewportContentFor = value;
      break;
    case "simideViewportLayerHtml":
      simideViewportLayerHtml = value;
      break;
    case "simideZoomToPlaneRect":
      simideZoomToPlaneRect = value;
      break;
  }
  return value;
}
// SimIDE Studio v3.0 — Module 03j: Pages as sheets, viewports, named views, diagram migration (Request 35, Paket A)
// ---------------------------------------------------------------------------------------------
// Purpose: a schematic PAGE is the sheet (EPLAN): it has its own paper size (project default + per-page override),
//   a frame sized from that paper, the project title block, and VIEWPORTS that show the Wiring (physical) model or a
//   schematic inside the page. There is no separate Paper Layout any more: old layouts are converted into pages.
//   Viewports are read-only pictures (no devices): they never count for device tags, BOM, netlist or Check run.
// Data (diagram.json schema_version 2):
//   schemPages[i].sheet     = { size: A4|A3|A2|A1|A0|custom, orientation, w_mm?, h_mm? }   (optional; else project default)
//   schemPages[i].viewports = [{ id, x_mm, y_mm, w_mm, h_mm (relative to the page frame), mode: wiring|schematic,
//                                source: {type: main|sub, id?}, content: {kind: all|parts|named_view, partIds, padding_mm,
//                                viewId, pageId?}, scale: "fit", title, show_title, show_border, show_grid }]
//   namedViews = [{ id, name, mode, source, rect: {x, y, w, h} (canvas plane coordinates of that mode) }]
//   legacy_layouts = the converted Paper Layouts (kept untouched for two releases, never shown)
//   projectTree.sheet_format = project default { size, orientation, w_mm?, h_mm? } (bridge _sanitize_sheet_format)
// Layout: @@SIMIDE_SHEETS_BEGIN / _END is pure (formats, frames, viewports, named views, migration) and is loaded by
//   tests_js/test_sheets_viewports.js; the browser glue (canvas viewport layer, editing, named views panel) follows.
// Main globals (pure): SIMIDE_DIAGRAM_SCHEMA, simideNormalizeSheetFormat, simideSheetFormatOf, simideFrameForSheet,
//   simideNormalizeViewport, simideNormalizeNamedView, simideViewportPlaneRect, simideViewportContentRect,
//   simideMigrateDiagram, simideReorderPagesAfterMigration.
// Main globals (browser): simideProjectSheetFormat, simideSetProjectSheetFormat, simideSetPageSheetFormat,
//   simideRenderPageViewports, simideViewportLayerHtml, simideAddViewport (draw mode), simideOpenViewportDialog,
//   simideJumpToViewportSource, simideSaveNamedView, simideOpenNamedViewsPanel, simideZoomToPlaneRect,
//   simideSetPaperLook.
// Depends on: src/02 (page model), src/03 (CANVAS_PAD_X/Y), src/03g (frame, title block), src/06
//   (buildViewportCapturedCanvasHtml, exposed as window.simideCaptureCanvasHtml); runtime only.

    // @@SIMIDE_SHEETS_BEGIN
    simideEsmPublish("sheets_viewports"); // pure core: src/modules/sheets_viewports.mjs (P148 CLEAN-4b)
    // @@SIMIDE_SHEETS_END

    // ========================================================================
    // Browser glue
    // ========================================================================
    (function () {
      if (typeof window === "undefined" || typeof document === "undefined") return;
      const H = v => (typeof simideEscapeHtml === "function" ? simideEscapeHtml(v) : String(v == null ? "" : v).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])));
      const A = v => (typeof simideEscapeAttr === "function" ? simideEscapeAttr(v) : H(v));
      const toast = (m, t) => { if (typeof showToast === "function") showToast(m, t || "info"); };
      // Request 56: the page being shown — the root schematic, or an open sub-assembly (its own pages are treated exactly
      // like the other pages: frame, Paper look, page background, viewports, fit).
      const rootSchem = () => {
        if (simState.activeSubAssemblyId && currentSchematic && Array.isArray(currentSchematic.schemPages) && currentSchematic.schemPages.length) return currentSchematic;
        return (typeof getRootMainSchematic === "function" && getRootMainSchematic()) || currentSchematic;
      };
      const isPagesView = () => simState.canvasViewMode === "schematic";
      const activePageId = s => (typeof getActiveSchemPageId === "function") ? getActiveSchemPageId(s) : null;
      const pageObj = (s, id) => (s.schemPages || []).find(p => p && p.id === id) || null;
      const btnCss = "padding:3px 8px;border-radius:5px;border:1px solid #334155;background:#1e293b;color:#e2e8f0;font:11px monospace;cursor:pointer";
      const onCss = "padding:3px 8px;border-radius:5px;border:1px solid #f59e0b;background:#78350f;color:#fde68a;font:11px monospace;cursor:pointer";
      const inpCss = "width:100%;box-sizing:border-box;background:#020617;border:1px solid #334155;border-radius:4px;color:#e2e8f0;font:11px monospace;padding:2px 4px;user-select:text;-webkit-user-select:text";
      const afterEdit = () => {
        if (typeof syncDiagramJsonTextFromSchematic === "function") syncDiagramJsonTextFromSchematic();
        if (typeof simideNotifySchematicChanged === "function") simideNotifySchematicChanged("sheet");
        if (typeof renderSchematicCanvas === "function") renderSchematicCanvas();
        if (typeof renderProjectSchematicSubTab === "function") renderProjectSchematicSubTab();
      };
      const history = label => { if (typeof pushSchematicHistory === "function") pushSchematicHistory(label); };

      // project default sheet for the pure frame code of src/03g (read live from the project tree)
      try { Object.defineProperty(window, "__simideProjectSheetFormat", { configurable: true, get() { return (simState.projectTree && simState.projectTree.sheet_format) || null; } }); } catch (e) { /* ignore */ }
      // viewports follow every full canvas render (never the simulation tick, which uses simideRenderLiveCanvas)
      (function wrapCanvasRender() {
        let base = null;
        const wrapped = function () { const r = base.apply(this, arguments); try { simideRenderPageViewports(); if (simideCanvasTextScale) simideCanvasTextScale(); if (simideRefreshSaveButton) simideRefreshSaveButton(); } catch (e) { /* never break the canvas */ } return r; };
        wrapped.__simideViewports = true;
        base = simideSwap__renderSchematicCanvas(wrapped);
      })();

      // ---- sheet formats
      window.simideProjectSheetFormat = simideBind__("simideProjectSheetFormat", function () {
        return window.simideNormalizeSheetFormat((simState.projectTree || {}).sheet_format);
      });
      window.simideSetProjectSheetFormat = simideBind__("simideSetProjectSheetFormat", function (fmt) {
        const clean = window.simideNormalizeSheetFormat(fmt);
        (simState.projectTree || (simState.projectTree = {})).sheet_format = clean;
        if (typeof saveTreeToLocalStorage === "function") saveTreeToLocalStorage();
        try { fetch(`${simState.bridgeUrl}/sim/tree/save_state`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sheet_format: clean }) }).catch(() => {}); } catch (e) { /* offline */ }
        afterEdit();
        return clean;
      });
      // null / "default" -> follow the project default
      window.simideSetPageSheetFormat = simideBind__("simideSetPageSheetFormat", function (pageId, fmt) {
        const s = rootSchem();
        const pg = pageObj(s, pageId);
        if (!pg) return null;
        history("Sheet format");
        if (!fmt || fmt === "default") delete pg.sheet;
        else pg.sheet = window.simideNormalizeSheetFormat(fmt);
        afterEdit();
        return pg.sheet || null;
      });
      window.simidePageSheetFormat = simideBind__("simidePageSheetFormat", function (schem, pageId) {
        const s = schem || rootSchem();
        return window.simideSheetFormatOf(pageObj(s, pageId || activePageId(s)), simideProjectSheetFormat());
      });

      window.simideOnPageSheetSelect = simideBind__("simideOnPageSheetSelect", function (pageId, value) {
        if (value === "default") return simideSetPageSheetFormat(pageId, null);
        if (value === "custom") {
          const cur = simidePageSheetFormat(rootSchem(), pageId);
          const ans = window.prompt("Custom paper size in mm (width x height), e.g. 1000x500:", `${Math.round(cur.w_mm)}x${Math.round(cur.h_mm)}`);
          const m = ans && ans.match(/(\d+(?:\.\d+)?)\s*[x×*]\s*(\d+(?:\.\d+)?)/i);
          if (!m) { if (typeof renderProjectSchematicSubTab === "function") renderProjectSchematicSubTab(); return null; }
          const w = Number(m[1]), h = Number(m[2]);
          return simideSetPageSheetFormat(pageId, { size: "custom", orientation: w >= h ? "landscape" : "portrait", w_mm: w, h_mm: h });
        }
        const [size, orientation] = String(value).split("|");
        return simideSetPageSheetFormat(pageId, { size, orientation });
      });
      window.simidePromptProjectSheet = function () {
        const cur = simideProjectSheetFormat();
        const ans = window.prompt("Project default paper for pages without their own size.\nA4 / A3 / A2 / A1 / A0, add 'portrait' if needed, or WIDTHxHEIGHT in mm:", cur.size === "custom" ? `${cur.w_mm}x${cur.h_mm}` : `${cur.size}${cur.orientation === "portrait" ? " portrait" : ""}`);
        if (ans === null) return null;
        const m = ans.match(/(\d+(?:\.\d+)?)\s*[x×*]\s*(\d+(?:\.\d+)?)/i);
        if (m) { const w = Number(m[1]), h = Number(m[2]); return simideSetProjectSheetFormat({ size: "custom", orientation: w >= h ? "landscape" : "portrait", w_mm: w, h_mm: h }); }
        const size = (ans.match(/A[0-4]/i) || ["A3"])[0].toUpperCase();
        return simideSetProjectSheetFormat({ size, orientation: /portrait/i.test(ans) ? "portrait" : "landscape" });
      };

      // ---- paper look (canvas option, per viewer)
      let paperLook = false;
      try { paperLook = localStorage.getItem("simide_paper_look") === "1"; } catch (e) { paperLook = false; }
      window.simidePaperLook = simideBind__("simidePaperLook", () => paperLook);
      window.simideSetPaperLook = function (on) {
        paperLook = !!on;
        try { localStorage.setItem("simide_paper_look", paperLook ? "1" : "0"); } catch (e) { /* ignore */ }
        if (typeof renderSchematicCanvas === "function") renderSchematicCanvas();
        if (typeof renderProjectSchematicSubTab === "function") renderProjectSchematicSubTab();
        return paperLook;
      };

      // ---- content of a viewport
      function sourceSchem(vp) {
        const r = rootSchem();
        if (!vp.source || vp.source.type !== "sub") return r;
        const p = (r.parts || []).find(x => x && x.id === vp.source.id);
        return (p && p.sub_schematic && Array.isArray(p.sub_schematic.parts)) ? p.sub_schematic : null;
      }
      function withViewMode(mode, fn) {
        const prev = simState.canvasViewMode;
        simState.canvasViewMode = mode === "schematic" ? "schematic" : "physical";
        try { return fn(); } finally { simState.canvasViewMode = prev; }
      }
      function partPlaneBox(p) {
        const l = (typeof getPartModeLeft === "function") ? getPartModeLeft(p) : (p.left || 0);
        const t = (typeof getPartModeTop === "function") ? getPartModeTop(p) : (p.top || 0);
        const eff = (typeof getEffectivePartLayout === "function") ? getEffectivePartLayout(p) : { w: p.w || 180, h: p.h || 110 };
        return { x: l + CANVAS_PAD_X, y: t + CANVAS_PAD_Y, w: eff.w || p.w || 180, h: eff.h || p.h || 110 };
      }
      function contentFor(vp, src) {
        const r = rootSchem();
        return window.simideViewportContentRect(vp, {
          partBox: id => { const p = (src.parts || []).find(x => x && x.id === id); return p ? partPlaneBox(p) : null; },
          namedView: id => (Array.isArray(r.namedViews) ? r.namedViews : []).find(v => v && v.id === id) || null
        });
      }
      window.simideViewportContentFor = simideBind__("simideViewportContentFor", function (vp) {
        const src = sourceSchem(vp);
        if (!src) return { rect: null, missing: [], warning: "Source missing", empty: true };
        return withViewMode(vp.mode, () => contentFor(vp, src));
      });

      // HTML of one viewport in plane units (used by the canvas layer and by print). Static picture: no live values.
      function viewportHtml(vp, rect, opts) {
        const o = opts || {};
        const src = sourceSchem(vp);
        const head = vp.show_title ? Math.min(rect.h * 0.25, 46) : 0;
        const innerW = Math.max(20, rect.w - 4), innerH = Math.max(20, rect.h - head - 4);
        let inner = "", warn = "";
        if (!src) { inner = ""; warn = "Source missing"; }
        else {
          const res = withViewMode(vp.mode, () => {
            const c = contentFor(vp, src);
            if (c.empty) return { html: "", warn: c.warning };
            const cap = simideCaptureCanvasHtml(src, innerW, innerH, o.plotStyle || "white", vp.show_grid,
              { view: `sheet-${o.pageId || "p"}-${vp.id}`, fitRect: c.rect || null, pageId: vp.content && vp.content.pageId, frameTitleBlock: false, noPageFrame: true,
                onlyPartIds: vp.content && vp.content.kind === "parts" ? vp.content.partIds : null });
            return { html: cap.html, warn: c.warning };
          });
          // the copy must never be mistaken for the real part by canvas code that looks parts up by attribute
          inner = String(res.html || "").replace(/ data-part-id="/g, ' data-vp-part-id="').replace(/ data-pin-anchor=/g, " data-vp-pin-anchor="); // svg ids are already scoped per view
          warn = res.warn;
        }
        const sel = o.selected ? "outline:6px solid #f59e0b;outline-offset:2px;" : "";
        const border = vp.show_border ? "border:3px solid #475569;" : "border:3px dashed rgba(100,116,139,0.35);";
        const fs = Math.max(14, Math.min(28, head * 0.55));
        const label = H(vp.title || (vp.mode === "wiring" ? "Wiring" : "Schematic"));
        return `<div class="simide-sheet-vp" data-vp-id="${A(vp.id)}" style="position:absolute;left:${rect.x}px;top:${rect.y}px;width:${rect.w}px;height:${rect.h}px;box-sizing:border-box;${border}${sel}background:${vp.background === "page" ? "transparent" : "#ffffff"};overflow:hidden;pointer-events:auto;cursor:${o.interactive ? "move" : "default"}">
          ${head ? `<div data-vp-head="1" style="height:${head}px;display:flex;align-items:center;gap:10px;padding:0 10px;background:#e2e8f0;color:#0f172a;font:bold ${fs}px monospace;border-bottom:2px solid #94a3b8;overflow:hidden;white-space:nowrap">${o.interactive ? `<span data-vp-props="${A(vp.id)}" title="Viewport properties (or right-click the viewport)" style="cursor:pointer;pointer-events:auto;padding:0 6px;border:2px solid #64748b;border-radius:6px;background:#f8fafc">⚙</span>` : ""}${label}${warn ? `<span style="color:#b45309;font-weight:normal"> — ${H(warn)}</span>` : ""}</div>` : ""}
          <div style="position:relative;width:${innerW}px;height:${innerH}px;pointer-events:none">${inner || `<div style="display:flex;align-items:center;justify-content:center;height:100%;color:#b45309;font:${fs}px monospace">${H(warn || "Empty")}</div>`}</div>
          ${o.interactive && o.selected ? `<div data-vp-resize="1" style="position:absolute;right:0;bottom:0;width:28px;height:28px;background:#f59e0b;cursor:nwse-resize"></div>` : ""}
        </div>`;
      }
      // ---- page background (Request 48): fills the page frame on the canvas, in the PDF and in print
      window.simidePageBackgroundOf = simideBind__("simidePageBackgroundOf", function (schem, pageId) {
        const pg = pageObj(schem || rootSchem(), pageId);
        return pg ? window.simideNormalizePageBackground(pg.background) : "";
      });
      window.simidePageBackgroundHtml = simideBind__("simidePageBackgroundHtml", function (schem, pageId) {
        const s = schem || rootSchem();
        const bg = simidePageBackgroundOf(s, pageId);
        const frm = window.simidePageFrameOf(s, pageId);
        if (!bg || !frm || frm.show === false) return "";
        const fr = window.simidePageFrameRect(frm, CANVAS_PAD_X, CANVAS_PAD_Y);
        return `<div data-page-bg="${A(bg)}" style="position:absolute;left:${fr.x}px;top:${fr.y}px;width:${fr.w}px;height:${fr.h}px;background:${bg}"></div>`;
      });
      window.simideSetPageBackground = simideBind__("simideSetPageBackground", function (pageId, color, opts) {
        const s = rootSchem();
        const o = opts || {};
        const bg = window.simideNormalizePageBackground(color);
        const pages = o.allPages ? (s.schemPages || []) : [pageObj(s, pageId || activePageId(s))].filter(Boolean);
        if (!pages.length) return null;
        history(o.allPages ? "Page background (all pages)" : "Page background");
        pages.forEach(pg => { if (bg) pg.background = bg; else delete pg.background; });
        afterEdit();
        if (typeof renderSchematicCanvas === "function") renderSchematicCanvas(); // frame + title block colours
        return bg;
      });
      window.simideOpenPageBackgroundDialog = function () {
        document.getElementById("simidePageBgDialog")?.remove();
        const s = rootSchem(); const pid = activePageId(s); const pg = pageObj(s, pid);
        if (!pg) return null;
        const cur = window.simideNormalizePageBackground(pg.background);
        const btn = "padding:4px 8px;border:1px solid #334155;border-radius:4px;background:#1e293b;color:#e2e8f0;cursor:pointer";
        const div = document.createElement("div");
        div.id = "simidePageBgDialog";
        div.setAttribute("style", "position:fixed;inset:0;z-index:99996;background:rgba(2,6,23,0.6);display:flex;align-items:center;justify-content:center;font:11px monospace");
        div.innerHTML = `<div style="background:#0f172a;border:1px solid #334155;border-radius:8px;width:360px;color:#cbd5e1">
          <div style="padding:8px 10px;border-bottom:1px solid #1e293b;color:#38bdf8;font:bold 13px monospace">Page background — ${H(pg.title || pg.name || pid)}</div>
          <div style="padding:10px;display:flex;flex-direction:column;gap:8px">
            <div style="display:flex;flex-wrap:wrap;gap:6px">
              ${window.SIMIDE_PAGE_BG_PRESETS.map(p => `<button type="button" data-bg-preset="${A(p.color)}" style="${btn};display:flex;gap:6px;align-items:center${cur === p.color ? ";outline:2px solid #f59e0b" : ""}"><span style="width:14px;height:14px;border:1px solid #64748b;background:${p.color}"></span>${H(p.label)}</button>`).join("")}
              <button type="button" data-bg-preset="" style="${btn}${cur ? "" : ";outline:2px solid #f59e0b"}">None (canvas)</button>
            </div>
            <label style="display:flex;gap:8px;align-items:center">Custom colour <input data-bgf="color" type="color" value="${A(cur || "#ffffff")}"></label>
            <label style="display:flex;gap:6px;align-items:center"><input data-bgf="all" type="checkbox"> Apply to all pages</label>
            <div style="color:#64748b">Fills the whole page frame on the canvas, in the PDF and in print. Frame and title block colours follow it. Viewports stay white unless their Background is "Page".</div>
          </div>
          <div style="display:flex;justify-content:flex-end;gap:6px;padding:8px 10px;border-top:1px solid #1e293b">
            <button type="button" data-bgcmd="cancel" style="${btn}">Cancel</button>
            <button type="button" data-bgcmd="ok" style="${btn};background:#0369a1">Apply</button>
          </div></div>`;
        let chosen = cur;
        div.addEventListener("click", e => {
          if (e.target === div) { div.remove(); return; }
          const pb = e.target.closest && e.target.closest("[data-bg-preset]");
          if (pb) { chosen = pb.getAttribute("data-bg-preset"); div.querySelectorAll("[data-bg-preset]").forEach(b => { b.style.outline = b === pb ? "2px solid #f59e0b" : ""; }); if (chosen) div.querySelector('[data-bgf="color"]').value = chosen; return; }
          const c = e.target.closest && e.target.closest("[data-bgcmd]");
          if (!c) return;
          if (c.getAttribute("data-bgcmd") === "ok") simideSetPageBackground(pid, chosen, { allPages: div.querySelector('[data-bgf="all"]').checked });
          div.remove();
        });
        div.querySelector('[data-bgf="color"]').addEventListener("input", e => { chosen = e.target.value; div.querySelectorAll("[data-bg-preset]").forEach(b => { b.style.outline = ""; }); });
        document.body.appendChild(div);
        return div;
      };

      // All viewports of a page, in plane units (frame of that page). plotStyle "white" (paper).
      window.simideViewportLayerHtml = simideBind__("simideViewportLayerHtml", function (schem, pageId, opts) {
        const s = schem || rootSchem();
        const pg = pageObj(s, pageId);
        if (!pg || !Array.isArray(pg.viewports) || !pg.viewports.length) return "";
        const frm = window.simidePageFrameOf(s, pageId);
        const fr = window.simidePageFrameRect(frm, CANVAS_PAD_X, CANVAS_PAD_Y);
        return pg.viewports.map((v, i) => {
          const vp = window.simideNormalizeViewport(v, i);
          return viewportHtml(vp, window.simideViewportPlaneRect(fr, vp, frm.scale), Object.assign({ pageId }, opts || {}));
        }).join("");
      });

      // ---- canvas layer (Pages view, root schematic only). Rebuilt on structural renders, never per tick.
      const st = { key: "", sel: null, drag: null, draw: null };
      function layerEl() {
        let el = document.getElementById("schematicViewportLayer");
        const plane = document.getElementById("schematicPlane");
        if (!el && plane) {
          el = document.createElement("div");
          el.id = "schematicViewportLayer";
          el.setAttribute("style", "position:absolute;left:0;top:0;width:24000px;height:18000px;z-index:6;pointer-events:none");
          plane.insertBefore(el, plane.firstChild);
        }
        return el;
      }
      function sourceSignature(vps) {
        const r = rootSchem();
        const srcs = new Set(vps.map(v => (v.source && v.source.type === "sub") ? v.source.id : "__main"));
        let sig = "";
        srcs.forEach(k => {
          const s = k === "__main" ? r : ((r.parts || []).find(p => p && p.id === k) || {}).sub_schematic;
          if (!s) { sig += k + ":-;"; return; }
          sig += k + ":" + JSON.stringify((s.parts || []).map(p => [p.id, p.type, p.left, p.top, p.schemLeft, p.schemTop, p.w, p.h, p.attrs && p.attrs.rotation, p.attrs && p.attrs.deviceTag])) +
            JSON.stringify((s.connections || []).map(c => [c[0], c[1], c[2], c[3], c[4] && c[4].cut, c[4] && c[4].schemWaypoints])) + ";";
        });
        return sig + JSON.stringify(r.namedViews || []);
      }
      window.simideRenderPageViewports = simideBind__("simideRenderPageViewports", function (force) {
        const el = layerEl();
        if (!el) return;
        const s = rootSchem();
        if (!isPagesView() || simState.canvasSpaceMode === "paper") { if (el.innerHTML) { el.innerHTML = ""; st.key = ""; } renderFrameHandles(null); return; }
        const pid = activePageId(s);
        const pg = pageObj(s, pid) || {};
        const vps = Array.isArray(pg.viewports) ? pg.viewports : [];
        const frm = window.simidePageFrameOf(s, pid);
        const fr = window.simidePageFrameRect(frm, CANVAS_PAD_X, CANVAS_PAD_Y);
        const paper = simidePageBackgroundHtml(s, pid) ||
          (paperLook && window.simidePageFrameOf(s, pid).show ? `<div data-paper-look="1" style="position:absolute;left:${fr.x}px;top:${fr.y}px;width:${fr.w}px;height:${fr.h}px;background:#f8fafc;opacity:0.96"></div>` : "");
        renderFrameHandles(frm, fr);
        const key = [pid, paperLook, pg.background || "", st.sel, JSON.stringify(vps), JSON.stringify(fr), vps.length ? sourceSignature(vps) : ""].join("|");
        if (!force && key === st.key) return;
        st.key = key;
        el.innerHTML = paper + simideViewportLayerHtml(s, pid, { interactive: true, selected: false }).replace(`data-vp-id="${st.sel}" style="`, `data-vp-id="${st.sel}" style="outline:6px solid #f59e0b;outline-offset:2px;`) +
          (st.sel && vps.some(v => v && v.id === st.sel) ? (() => { const v = window.simideNormalizeViewport(vps.find(x => x.id === st.sel)); const r = window.simideViewportPlaneRect(fr, v, frm.scale); return `<div data-vp-resize="${A(v.id)}" style="position:absolute;left:${r.x + r.w - 28}px;top:${r.y + r.h - 28}px;width:28px;height:28px;background:#f59e0b;cursor:nwse-resize;pointer-events:auto"></div>`; })() : "");
      });

      // ---- annotative text on the canvas / print: drawing text x k (frame scale) so it prints at one size on every page.
      // The page frame and the title block are skipped (they already scale with the frame). Original sizes kept in data-fs0.
      window.simideApplyTextScale = simideBind__("simideApplyTextScale", function (rootEl, k) {
        if (!rootEl) return 0;
        const f = Number(k) > 0 ? Number(k) : 1;
        let n = 0;
        const skip = el => el.closest('[data-simide-layer="page-frame"],[data-simide-layer="title-block"],#schematicViewportLayer,#schematicFrameHandleLayer,.simide-sheet-vp');
        rootEl.querySelectorAll("text, tspan").forEach(el => {
          if (skip(el)) return;
          let fs0 = el.getAttribute("data-fs0");
          if (fs0 === null) {
            if (Math.abs(f - 1) < 1e-6) return;
            const a = el.getAttribute("font-size") || (el.style && el.style.fontSize) || "";
            fs0 = String(parseFloat(a) || "");
            if (!fs0) return;
            el.setAttribute("data-fs0", fs0);
          }
          const v = Math.round(parseFloat(fs0) * f * 100) / 100;
          el.setAttribute("font-size", String(v));
          if (el.style && el.style.fontSize) el.style.fontSize = v + "px";
          n++;
        });
        rootEl.querySelectorAll('[class*="text-["], [style*="font-size"], .pin-label-badge').forEach(el => {
          if (el.tagName.toLowerCase() === "text" || el.tagName.toLowerCase() === "tspan" || skip(el)) return;
          let fs0 = el.getAttribute("data-fs0");
          if (fs0 === null) {
            if (Math.abs(f - 1) < 1e-6) return;
            fs0 = String(parseFloat(getComputedStyle(el).fontSize) || "");
            if (!fs0) return;
            el.setAttribute("data-fs0", fs0);
          }
          el.style.setProperty("font-size", (Math.round(parseFloat(fs0) * f * 100) / 100) + "px", "important"); // beats !important badge CSS
          n++;
        });
        return n;
      });
      function canvasTextScale() {
        const plane = document.getElementById("schematicPlane");
        if (!plane) return;
        const s = rootSchem();
        const k = (isPagesView() && simState.canvasSpaceMode !== "paper") ? ((window.simidePageFrameOf(s, activePageId(s)) || {}).scale || 1) : 1;
        if (Math.abs(k - 1) < 1e-6 && !plane.querySelector("[data-fs0]")) return;
        simideApplyTextScale(document.getElementById("schematicPartsLayer"), k);
        simideApplyTextScale(document.getElementById("schematicSvgLayer"), k);
      }
      window.simideCanvasTextScale = simideBind__("simideCanvasTextScale", canvasTextScale);

      // ---- page frame: move + proportional resize on the canvas, Fit to content, Reset (Request 38)
      function frameHandleLayer() {
        let el = document.getElementById("schematicFrameHandleLayer");
        const plane = document.getElementById("schematicPlane");
        if (!el && plane) {
          el = document.createElement("div");
          el.id = "schematicFrameHandleLayer";
          el.setAttribute("style", "position:absolute;left:0;top:0;width:24000px;height:18000px;z-index:27;pointer-events:none");
          plane.appendChild(el);
        }
        return el;
      }
      function renderFrameHandles(frm, fr) {
        const el = frameHandleLayer();
        if (!el) return;
        if (!frm || !frm.show) { if (el.innerHTML) el.innerHTML = ""; return; }
        const z = Math.max(0.05, simState.zoom || 1);
        const u = 1 / z; // 1 screen px in plane units
        const pct = Math.round((1 / (frm.scale || 1)) * 100);
        el.innerHTML = `<div data-frame-handle="move" title="Drag to move the page frame over the drawing (the paper does not change)" style="position:absolute;left:${fr.x}px;top:${fr.y - 26 * u}px;height:${22 * u}px;padding:0 ${8 * u}px;display:flex;align-items:center;gap:${6 * u}px;background:rgba(15,23,42,.92);border:${1.5 * u}px solid #f59e0b;border-radius:${6 * u}px;color:#fde68a;font:bold ${12 * u}px monospace;cursor:move;pointer-events:auto;white-space:nowrap">⠿ Frame · Drawing ${pct}%
            ${(() => { let iss = null; try { iss = simidePageFitIssues(); } catch (e) { iss = null; }
              const n = iss ? iss.outside.length + iss.overlaps.length : 0;
              if (!n) return "";
              const tip = [iss.outside.length ? `Outside the drawing area / on the title block: ${iss.outside.join(", ")}` : "", iss.overlaps.length ? `Overlapping: ${iss.overlaps.map(p => p.join("↔")).join(", ")}` : ""].filter(Boolean).join(" · ");
              return `<span data-frame-fit-warning="${n}" title="${A(tip + " — move devices, use Fit, a larger sheet, or split the page")}" style="padding:0 ${5 * u}px;border:${1 * u}px solid #f43f5e;border-radius:${4 * u}px;color:#fda4af;cursor:help">⚠ ${n}</span>`; })()}
            <span data-frame-handle="fit" title="Fit the frame around the devices of this page" style="padding:0 ${5 * u}px;border:${1 * u}px solid #38bdf8;border-radius:${4 * u}px;color:#7dd3fc;cursor:pointer">Fit</span>
            <span data-frame-handle="reset" title="Back to 100% at the standard position" style="padding:0 ${5 * u}px;border:${1 * u}px solid #64748b;border-radius:${4 * u}px;color:#cbd5e1;cursor:pointer">Reset</span></div>
          <div data-frame-handle="resize" title="Drag to resize the frame proportionally (smaller frame = bigger print)" style="position:absolute;left:${fr.x + fr.w - 9 * u}px;top:${fr.y + fr.h - 9 * u}px;width:${18 * u}px;height:${18 * u}px;background:#f59e0b;border:${1.5 * u}px solid #78350f;cursor:nwse-resize;pointer-events:auto"></div>`;
      }
      window.simideSetFrameAdjust = simideBind__("simideSetFrameAdjust", function (pageId, adj, opts) {
        const s = rootSchem(); const pg = pageObj(s, pageId || activePageId(s));
        if (!pg) return null;
        if (!(opts && opts.noHistory)) history("Page frame");
        const clean = window.simideNormalizeFrameAdjust(adj);
        if (clean.dx === 0 && clean.dy === 0 && clean.scale === 1) delete pg.frameAdjust; else pg.frameAdjust = clean;
        if (!(opts && opts.live)) afterEdit(); else if (typeof renderSchematicCanvas === "function") renderSchematicCanvas();
        return clean;
      });
      window.simideResetFrame = simideBind__("simideResetFrame", pageId => simideSetFrameAdjust(pageId, null));
      // Page fit check (Request 49): with IEC symbol sizes a page can overflow. Devices whose symbol leaves the drawing
      // area (frame inside the zone strips) or covers the title block, and pairs of overlapping symbols.
      window.simidePageFitIssues = simideBind__("simidePageFitIssues", function (pageId) {
        const s = rootSchem(); const pid = pageId || activePageId(s);
        const frm = window.simidePageFrameOf(s, pid);
        if (!frm || frm.show === false) return { outside: [], overlaps: [] };
        const fr = window.simidePageFrameRect(frm, CANVAS_PAD_X, CANVAS_PAD_Y);
        const z = frm.zone, inner = { x: fr.x + z, y: fr.y + z, w: fr.w - 2 * z, h: fr.h - 2 * z };
        let tb = null; try { tb = window.simideTitleBlockRect(frm, CANVAS_PAD_X, CANVAS_PAD_Y, simideGetTitleBlockTemplate ? simideGetTitleBlockTemplate() : undefined); } catch (e) { tb = null; }
        const boxes = withViewMode("schematic", () => ((typeof getVisiblePartsForSchematicMode === "function")
          ? getVisiblePartsForSchematicMode(s, "schematic") : (s.parts || [])).filter(p => getPartSchemPageId(p, s) === pid).map(p => Object.assign({ id: p.id }, partPlaneBox(p))));
        const hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
        const outside = boxes.filter(b => b.x < inner.x || b.y < inner.y || b.x + b.w > inner.x + inner.w || b.y + b.h > inner.y + inner.h || (tb && hit(b, tb))).map(b => b.id);
        const overlaps = [];
        for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) if (hit(boxes[i], boxes[j])) overlaps.push([boxes[i].id, boxes[j].id]);
        return { outside, overlaps };
      });

      // Fit: smallest proportional frame that holds every device of the page above the title block, centred.
      window.simideFitFrameToContent = simideBind__("simideFitFrameToContent", function (pageId, opts) {
        const s = rootSchem(); const pid = pageId || activePageId(s); const pg = pageObj(s, pid);
        if (!pg) return null;
        const parts = withViewMode("schematic", () => ((typeof getVisiblePartsForSchematicMode === "function")
          ? getVisiblePartsForSchematicMode(s, "schematic") : (s.parts || [])).filter(p => getPartSchemPageId(p, s) === pid).map(partPlaneBox));
        if (!parts.length) { toast("No devices on this page to fit.", "warning"); return null; }
        // Request 70: interruption-point labels and contact mirrors belong to the drawing too
        try {
          if (typeof simideInterruptionFlagRects === "function") withViewMode("schematic", () => simideWithSchemPage ? simideWithSchemPage(s, pid, () => simideInterruptionFlagRects(s)) : simideInterruptionFlagRects(s))
            .forEach(r => { if (r && Number.isFinite(r.x1)) parts.push({ x: r.x1, y: r.y1, w: r.x2 - r.x1, h: r.y2 - r.y1 }); });
        } catch (e) { /* devices only */ }
        const m = 60;
        const bx = Math.min(...parts.map(b => b.x)) - m, by = Math.min(...parts.map(b => b.y)) - m;
        const bw = Math.max(...parts.map(b => b.x + b.w)) + m - bx, bh = Math.max(...parts.map(b => b.y + b.h)) + m - by;
        const cur = window.simidePageFrameOf(s, pid);
        const base = { w: cur.width / cur.scale, h: cur.height / cur.scale, z: cur.zone / cur.scale, x0: cur.originX - cur.dx, y0: cur.originY - cur.dy };
        const tb = window.simideTitleBlockRect(Object.assign({}, cur, { width: base.w, height: base.h, zone: base.z, mmScale: cur.mmScale / cur.scale }), 0, 0, simideGetTitleBlockTemplate ? simideGetTitleBlockTemplate() : null);
        const iw = base.w - 2 * base.z, ih = base.h - 2 * base.z - tb.h;
        // opts.scale: one drawing scale for several pages (same symbol size on every page, as EPLAN); never smaller than needed
        const kNeed = Math.max(bw / iw, bh / ih);
        const k = Math.max(0.2, Math.min(5, Math.max(kNeed, Number(opts && opts.scale) || 0)));
        const fx = bx - (iw * k - bw) / 2 - base.z * k, fy = by - (ih * k - bh) / 2 - base.z * k;
        const res = simideSetFrameAdjust(pid, { dx: Math.round(fx - CANVAS_PAD_X - base.x0), dy: Math.round(fy - CANVAS_PAD_Y - base.y0), scale: k }, opts && opts.noHistory ? { noHistory: true } : undefined);
        if (!(opts && opts.silent)) toast(`Frame fitted: print ${Math.round(100 / k)}% of the drawing size.`, "success");
        return Object.assign({}, res || {}, { scale: k, needed: kNeed });
      });
      document.addEventListener("pointerdown", ev => {
        const h = ev.target && ev.target.closest ? ev.target.closest("[data-frame-handle]") : null;
        if (!h || !isPagesView()) return;
        ev.preventDefault(); ev.stopPropagation();
        const kind = h.getAttribute("data-frame-handle");
        if (kind === "fit") { simideFitFrameToContent(); return; }
        if (kind === "reset") { simideResetFrame(); return; }
        const s = rootSchem(); const pid = activePageId(s);
        const cur = window.simidePageFrameOf(s, pid);
        st.fdrag = { kind, pid, start: toPlane(ev), orig: { dx: cur.dx, dy: cur.dy, scale: cur.scale, w: cur.width }, pushed: false, raf: 0 };
      }, true);
      document.addEventListener("pointermove", ev => {
        const d = st.fdrag;
        if (!d) return;
        const p = toPlane(ev);
        const ddx = p.x - d.start.x, ddy = p.y - d.start.y;
        if (!d.pushed && Math.abs(ddx) < 2 && Math.abs(ddy) < 2) return;
        if (!d.pushed) { history(d.kind === "move" ? "Move page frame" : "Resize page frame"); d.pushed = true; }
        let next;
        if (d.kind === "move") next = { dx: Math.round(d.orig.dx + ddx), dy: Math.round(d.orig.dy + ddy), scale: d.orig.scale };
        else { const k = d.orig.scale * Math.max(0.05, (d.orig.w + Math.max(ddx, ddy * Math.SQRT2)) / d.orig.w); next = { dx: d.orig.dx, dy: d.orig.dy, scale: Math.round(k * 1000) / 1000 }; }
        d.next = next;
        if (!d.raf) d.raf = requestAnimationFrame(() => { d.raf = 0; if (st.fdrag === d && d.next) simideSetFrameAdjust(d.pid, d.next, { noHistory: true, live: true }); });
      }, true);
      document.addEventListener("pointerup", () => {
        const d = st.fdrag;
        if (!d) return;
        st.fdrag = null;
        if (d.pushed && d.next) simideSetFrameAdjust(d.pid, d.next, { noHistory: true });
      }, true);

      // ---- editing: select, move, resize, delete, properties, jump
      const toPlane = ev => { const p = document.getElementById("schematicPlane"); const r = p.getBoundingClientRect(); return { x: (ev.clientX - r.left) * 24000 / r.width, y: (ev.clientY - r.top) * 18000 / r.height }; };
      function vpById(id) { const s = rootSchem(); const pg = pageObj(s, activePageId(s)); return pg && Array.isArray(pg.viewports) ? pg.viewports.find(v => v && v.id === id) : null; }
      window.simideSelectViewport = function (id) { st.sel = id || null; simideRenderPageViewports(true); };
      window.simideSelectedViewport = () => st.sel;
      // Properties of an existing viewport: the ⚙ in its title bar or a right-click on it (Request 48)
      window.simideOpenViewportProperties = simideBind__("simideOpenViewportProperties", function (id) { if (!vpById(id)) return null; st.sel = id; simideRenderPageViewports(true); return simideOpenViewportDialog(id); });
      document.addEventListener("pointerdown", ev => {
        const g = isPagesView() && ev.target && ev.target.closest && ev.target.closest("#schematicViewportLayer [data-vp-props]");
        if (!g) return;
        ev.preventDefault(); ev.stopPropagation();
        simideOpenViewportProperties(g.getAttribute("data-vp-props"));
      }, true);
      document.addEventListener("contextmenu", ev => {
        if (!isPagesView() || !ev.target || !ev.target.closest) return;
        const box = ev.target.closest("#schematicViewportLayer .simide-sheet-vp");
        if (!box) return;
        ev.preventDefault(); ev.stopPropagation();
        simideOpenViewportProperties(box.getAttribute("data-vp-id"));
      }, true);
      document.addEventListener("pointerdown", ev => {
        if (!isPagesView() || !ev.target || !ev.target.closest) return;
        if (ev.button === 2) return; // right-click = Properties
        const rz = ev.target.closest("[data-vp-resize]");
        const box = ev.target.closest("#schematicViewportLayer .simide-sheet-vp");
        if (!rz && !box) { if (st.sel && ev.target.closest("#schematicPlane")) { st.sel = null; simideRenderPageViewports(true); } return; }
        ev.preventDefault(); ev.stopPropagation();
        const id = rz ? rz.getAttribute("data-vp-resize") : box.getAttribute("data-vp-id");
        const vp = vpById(id);
        if (!vp) return;
        if (st.sel !== id) { st.sel = id; simideRenderPageViewports(true); }
        st.drag = { id, mode: rz ? "resize" : "move", start: toPlane(ev), orig: { x: vp.x_mm, y: vp.y_mm, w: vp.w_mm, h: vp.h_mm }, pushed: false };
      }, true);
      document.addEventListener("pointermove", ev => {
        if (!st.drag) return;
        const vp = vpById(st.drag.id);
        if (!vp) { st.drag = null; return; }
        const p = toPlane(ev);
        const kmm = 8 * ((window.simidePageFrameOf(rootSchem(), activePageId(rootSchem())) || {}).scale || 1);
        const dx = Math.round((p.x - st.drag.start.x) / kmm), dy = Math.round((p.y - st.drag.start.y) / kmm);
        if (!dx && !dy && !st.drag.pushed) return;
        if (!st.drag.pushed) { history(st.drag.mode === "move" ? "Move viewport" : "Resize viewport"); st.drag.pushed = true; }
        if (st.drag.mode === "move") { vp.x_mm = st.drag.orig.x + dx; vp.y_mm = st.drag.orig.y + dy; }
        else { vp.w_mm = Math.max(10, st.drag.orig.w + dx); vp.h_mm = Math.max(10, st.drag.orig.h + dy); }
        simideRenderPageViewports(true);
      }, true);
      document.addEventListener("pointerup", () => {
        if (!st.drag) return;
        const moved = st.drag.pushed;
        st.drag = null;
        if (moved) afterEdit();
      }, true);
      document.addEventListener("dblclick", ev => {
        if (!isPagesView() || !ev.target || !ev.target.closest) return;
        const box = ev.target.closest("#schematicViewportLayer .simide-sheet-vp");
        if (!box) return;
        ev.preventDefault(); ev.stopPropagation();
        simideJumpToViewportSource(box.getAttribute("data-vp-id"));
      }, true);
      window.addEventListener("keydown", ev => {
        if (!st.sel || !isPagesView() || document.querySelector("#simideVpDialog,#simideTbEditor,#simideTbProps,#simideSaveProblem")) return;
        if (!vpById(st.sel)) { st.sel = null; return; }
        if (ev.target && /^(INPUT|SELECT|TEXTAREA)$/.test(ev.target.tagName)) return;
        if (ev.key === "Delete" || ev.key === "Backspace") {
          ev.preventDefault(); ev.stopPropagation();
          simideDeleteViewport(st.sel);
        } else if (ev.key === "Escape") { st.sel = null; simideRenderPageViewports(true); }
      }, true);
      window.simideDeleteViewport = simideBind__("simideDeleteViewport", function (id) {
        const s = rootSchem(); const pg = pageObj(s, activePageId(s));
        if (!pg || !Array.isArray(pg.viewports) || !pg.viewports.some(v => v.id === id)) return false;
        history("Delete viewport");
        pg.viewports = pg.viewports.filter(v => v.id !== id);
        if (st.sel === id) st.sel = null;
        afterEdit();
        return true;
      });

      // ---- zoom / jump
      window.simideZoomToPlaneRect = simideBind__("simideZoomToPlaneRect", function (rect, margin) {
        const vpEl = document.getElementById("schematicViewport");
        if (!vpEl || !rect) return;
        const m = margin == null ? 0.88 : margin;
        const z = Math.max(0.18, Math.min(3.5, Math.min(vpEl.clientWidth / rect.w, vpEl.clientHeight / rect.h) * m));
        if (typeof setCanvasZoom === "function") setCanvasZoom(z);
        const zz = simState.zoom || z;
        vpEl.scrollLeft = Math.max(0, Math.round((rect.x + rect.w / 2) * zz - vpEl.clientWidth / 2));
        vpEl.scrollTop = Math.max(0, Math.round((rect.y + rect.h / 2) * zz - vpEl.clientHeight / 2));
      });
      window.simideJumpToViewportSource = simideBind__("simideJumpToViewportSource", function (id) {
        const raw = vpById(id);
        if (!raw) return false;
        const vp = window.simideNormalizeViewport(raw);
        const c = simideViewportContentFor(vp);
        if (vp.source.type === "sub" && typeof openSubAssemblyView === "function") openSubAssemblyView(vp.source.id);
        if (typeof setCanvasViewMode === "function") setCanvasViewMode(vp.mode === "schematic" ? "schematic" : "physical");
        if (vp.mode === "schematic" && vp.content.pageId && typeof setActiveSchemPageId === "function") setActiveSchemPageId(vp.content.pageId, currentSchematic, true);
        setTimeout(() => {
          if (c.rect) simideZoomToPlaneRect(c.rect);
          else if (typeof centerViewportOnSchematic === "function") centerViewportOnSchematic(true);
        }, 60);
        return true;
      });

      // ---- add viewport: drag a rectangle on the page, then the properties dialog
      window.simideAddViewport = simideBind__("simideAddViewport", function () {
        if (!isPagesView() && typeof setCanvasViewMode === "function") setCanvasViewMode("schematic");
        const vpEl = document.getElementById("schematicViewport");
        if (!vpEl) return false;
        document.getElementById("simideVpDrawOverlay")?.remove();
        const ov = document.createElement("div");
        ov.id = "simideVpDrawOverlay";
        ov.setAttribute("style", "position:absolute;inset:0;z-index:60;cursor:crosshair;background:rgba(14,165,233,0.04)");
        ov.innerHTML = `<div style="position:absolute;left:50%;top:10px;transform:translateX(-50%);background:#0f172a;border:1px solid #38bdf8;border-radius:6px;padding:4px 10px;color:#e2e8f0;font:11px monospace;pointer-events:none">Drag a rectangle on the page for the viewport · Esc cancels</div><div data-draw-box="1" style="position:absolute;border:2px dashed #0ea5e9;display:none"></div>`;
        const host = vpEl.parentElement || vpEl;
        if (getComputedStyle(host).position === "static") host.style.position = "relative";
        host.appendChild(ov);
        const boxEl = ov.querySelector("[data-draw-box]");
        let start = null;
        const cancel = () => { ov.remove(); window.removeEventListener("keydown", onKey, true); };
        const onKey = e => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); cancel(); } };
        window.addEventListener("keydown", onKey, true);
        ov.addEventListener("pointerdown", e => { start = { cx: e.clientX, cy: e.clientY, p: toPlane(e) }; e.preventDefault(); });
        ov.addEventListener("pointermove", e => {
          if (!start) return;
          const hr = ov.getBoundingClientRect();
          boxEl.style.display = "block";
          boxEl.style.left = (Math.min(start.cx, e.clientX) - hr.left) + "px"; boxEl.style.top = (Math.min(start.cy, e.clientY) - hr.top) + "px";
          boxEl.style.width = Math.abs(e.clientX - start.cx) + "px"; boxEl.style.height = Math.abs(e.clientY - start.cy) + "px";
        });
        ov.addEventListener("pointerup", e => {
          if (!start) return;
          const end = toPlane(e);
          cancel();
          const s = rootSchem(); const pid = activePageId(s);
          const frm = window.simidePageFrameOf(s, pid), kmm = 8 * (frm.scale || 1);
          const fr = window.simidePageFrameRect(frm, CANVAS_PAD_X, CANVAS_PAD_Y);
          let x = (Math.min(start.p.x, end.x) - fr.x) / kmm, y = (Math.min(start.p.y, end.y) - fr.y) / kmm;
          let w = Math.abs(end.x - start.p.x) / kmm, h = Math.abs(end.y - start.p.y) / kmm;
          if (w < 10 || h < 10) { x = 20; y = 20; w = 160; h = 100; }
          simideOpenViewportDialog(null, { x_mm: Math.round(x), y_mm: Math.round(y), w_mm: Math.round(w), h_mm: Math.round(h) });
        });
        return true;
      });
      // Create (id = null, geometry given) or edit (id) a viewport of the active page.
      window.simideOpenViewportDialog = simideBind__("simideOpenViewportDialog", function (id, geom, draft) {
        document.getElementById("simideVpDialog")?.remove();
        const s = rootSchem(); const pid = activePageId(s); const pg = pageObj(s, pid);
        if (!pg) return null;
        const existing = id ? (pg.viewports || []).find(v => v.id === id) : null;
        const vp = window.simideNormalizeViewport(Object.assign({}, existing || Object.assign({ id: "new", mode: "wiring", content: { kind: simState.selectedPartId ? "parts" : "all", partIds: simState.selectedPartId ? [simState.selectedPartId] : [] } }, geom || {}), draft || {}));
        const subs = (s.parts || []).filter(p => p && p.sub_schematic);
        const srcSchem = sourceSchem(vp) || s;
        const parts = (srcSchem.parts || []).filter(p => p && p.id);
        const tag = p => { try { return getIecDesignatorForPart(p, srcSchem).code; } catch (e) { return p.id; } };
        const views = (Array.isArray(s.namedViews) ? s.namedViews : []).map((v, i) => window.simideNormalizeNamedView(v, i));
        const sel = new Set(vp.content.kind === "parts" ? vp.content.partIds : []);
        const radio = (v, l) => `<label style="display:flex;gap:6px;align-items:center;color:#cbd5e1"><input type="radio" name="vpkind" value="${v}"${vp.content.kind === v ? " checked" : ""}> ${l}</label>`;
        const div = document.createElement("div");
        div.id = "simideVpDialog";
        div.setAttribute("style", "position:fixed;inset:0;z-index:99996;background:rgba(2,6,23,0.6);display:flex;align-items:center;justify-content:center;font:11px monospace");
        div.innerHTML = `<div style="width:min(560px,94vw);max-height:90vh;display:flex;flex-direction:column;background:#0f172a;border:1px solid #38bdf8;border-radius:10px;overflow:hidden">
          <div style="padding:8px 10px;border-bottom:1px solid #1e293b;color:#38bdf8;font:bold 13px monospace">${existing ? "Viewport properties" : "New viewport"} <span style="color:#94a3b8;font:11px monospace">— read-only picture on this page</span></div>
          <div style="overflow:auto;padding:8px 10px;display:grid;gap:6px">
            <label style="color:#94a3b8">Title<input data-vpf="title" type="text" value="${A(vp.title)}" style="${inpCss}"></label>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">
              <label style="color:#94a3b8">Model<select data-vpf="mode" style="${inpCss}"><option value="wiring"${vp.mode === "wiring" ? " selected" : ""}>Wiring (physical)</option><option value="schematic"${vp.mode === "schematic" ? " selected" : ""}>Schematic</option></select></label>
              <label style="color:#94a3b8">Source<select data-vpf="source" style="${inpCss}"><option value="main">Main</option>${subs.map(p => `<option value="sub:${A(p.id)}"${vp.source.type === "sub" && vp.source.id === p.id ? " selected" : ""}>Sub-assembly: ${H(p.label || p.id)}</option>`).join("")}</select></label>
            </div>
            <div style="color:#94a3b8;margin-top:4px">Content</div>
            ${radio("all", "Whole view")}${radio("parts", "Selected devices")}${radio("named_view", "Named view")}
            <div data-vp-panel="parts" style="max-height:170px;overflow:auto;border:1px solid #1e293b;border-radius:6px;padding:4px 6px">${parts.map(p => `<label style="display:flex;gap:6px;align-items:center;color:#e2e8f0"><input type="checkbox" data-vp-part="${A(p.id)}"${sel.has(p.id) ? " checked" : ""}> <span style="color:#fbbf24">${H(tag(p))}</span> ${H(p.label || p.type || "")}</label>`).join("") || `<span style="color:#64748b">No devices in this source.</span>`}</div>
            <label data-vp-panel="named_view" style="color:#94a3b8">Named view<select data-vpf="view" style="${inpCss}">${views.map(v => `<option value="${A(v.id)}"${vp.content.viewId === v.id ? " selected" : ""}>${H(v.name)} (${H(v.mode)})</option>`).join("") || `<option value="">— none saved yet (Wiring view → Views → Save view) —</option>`}</select></label>
            <div style="display:flex;gap:14px;flex-wrap:wrap;color:#cbd5e1;margin-top:4px">
              <label><input data-vpf="show_title" type="checkbox"${vp.show_title ? " checked" : ""}> Title bar</label>
              <label><input data-vpf="show_border" type="checkbox"${vp.show_border ? " checked" : ""}> Border</label>
              <label><input data-vpf="show_grid" type="checkbox"${vp.show_grid ? " checked" : ""}> Grid</label>
              <label>Background <select data-vpf="background" style="background:#020617;color:#e2e8f0;border:1px solid #334155"><option value="white"${vp.background !== "page" ? " selected" : ""}>White</option><option value="page"${vp.background === "page" ? " selected" : ""}>Page (transparent)</option></select></label>
            </div>
            <div data-vp-msg style="display:none;color:#fda4af"></div>
            <div style="color:#64748b">Scale: Fit. Position ${H(vp.x_mm)}, ${H(vp.y_mm)} mm · size ${H(vp.w_mm)} × ${H(vp.h_mm)} mm (drag the viewport on the page to move, the orange corner to resize).</div>
          </div>
          <div style="display:flex;gap:6px;justify-content:flex-end;padding:8px 10px;border-top:1px solid #1e293b">
            ${existing ? `<button type="button" data-vpcmd="delete" style="${btnCss};margin-right:auto;color:#fda4af">Delete</button>` : ""}
            <button type="button" data-vpcmd="cancel" style="${btnCss}">Cancel</button>
            <button type="button" data-vpcmd="ok" style="${onCss}">OK</button>
          </div></div>`;
        document.body.appendChild(div);
        const sync = () => { const k = (div.querySelector('input[name="vpkind"]:checked') || {}).value || "all"; div.querySelectorAll("[data-vp-panel]").forEach(p => { p.style.display = p.getAttribute("data-vp-panel") === k ? "" : "none"; }); };
        div.addEventListener("change", sync);
        sync();
        // UX-1: another Source -> rebuild the dialog so the device list belongs to that source (other fields kept)
        div.querySelector('[data-vpf="source"]').addEventListener("change", e => {
          const v = e.target.value;
          const kind = (div.querySelector('input[name="vpkind"]:checked') || {}).value || "all";
          const keep = {
            title: div.querySelector('[data-vpf="title"]').value, mode: div.querySelector('[data-vpf="mode"]').value,
            source: v.indexOf("sub:") === 0 ? { type: "sub", id: v.slice(4) } : { type: "main" },
            show_title: div.querySelector('[data-vpf="show_title"]').checked, show_border: div.querySelector('[data-vpf="show_border"]').checked,
            show_grid: div.querySelector('[data-vpf="show_grid"]').checked, background: div.querySelector('[data-vpf="background"]').value,
            content: kind === "parts" ? { kind: "parts", partIds: [] } : (kind === "named_view" ? { kind: "named_view", viewId: div.querySelector('[data-vpf="view"]').value } : { kind: "all" })
          };
          simideOpenViewportDialog(existing ? existing.id : null, existing ? null : { x_mm: vp.x_mm, y_mm: vp.y_mm, w_mm: vp.w_mm, h_mm: vp.h_mm }, keep);
        });
        div.addEventListener("click", e => {
          const b = e.target.closest && e.target.closest("[data-vpcmd]");
          if (!b) return;
          const cmd = b.getAttribute("data-vpcmd");
          if (cmd === "cancel") { div.remove(); return; }
          if (cmd === "delete") { div.remove(); simideDeleteViewport(existing.id); return; }
          const kind = (div.querySelector('input[name="vpkind"]:checked') || {}).value || "all";
          const srcVal = div.querySelector('[data-vpf="source"]').value;
          const next = Object.assign({}, vp, {
            title: div.querySelector('[data-vpf="title"]').value,
            mode: div.querySelector('[data-vpf="mode"]').value,
            source: srcVal.indexOf("sub:") === 0 ? { type: "sub", id: srcVal.slice(4) } : { type: "main" },
            show_title: div.querySelector('[data-vpf="show_title"]').checked, show_border: div.querySelector('[data-vpf="show_border"]').checked, show_grid: div.querySelector('[data-vpf="show_grid"]').checked,
            background: div.querySelector('[data-vpf="background"]').value
          });
          if (kind === "parts") {
            const ids = Array.from(div.querySelectorAll("[data-vp-part]:checked")).map(x => x.getAttribute("data-vp-part"));
            if (!ids.length) { const m = div.querySelector("[data-vp-msg]"); m.textContent = "Select at least one device, or choose Whole view."; m.style.display = ""; return; } // UX-1
            next.content = { kind: "parts", partIds: ids, padding_mm: 5 };
          }
          else if (kind === "named_view") next.content = { kind: "named_view", viewId: div.querySelector('[data-vpf="view"]').value };
          else next.content = Object.assign({ kind: "all" }, vp.content && vp.content.pageId ? { pageId: vp.content.pageId } : {});
          div.remove();
          simideSaveViewport(existing ? existing.id : null, next);
        });
        return div;
      });
      window.simideSaveViewport = simideBind__("simideSaveViewport", function (id, data) {
        const s = rootSchem(); const pg = pageObj(s, activePageId(s));
        if (!pg) return null;
        history(id ? "Edit viewport" : "Add viewport");
        pg.viewports = Array.isArray(pg.viewports) ? pg.viewports : [];
        let vid = id;
        if (!vid) { let n = pg.viewports.length + 1; vid = `vp${n}`; while (pg.viewports.some(v => v.id === vid)) vid = `vp${++n}`; }
        const clean = window.simideNormalizeViewport(Object.assign({}, data, { id: vid }));
        const at = pg.viewports.findIndex(v => v.id === vid);
        if (at >= 0) pg.viewports[at] = clean; else pg.viewports.push(clean);
        st.sel = vid;
        afterEdit();
        return clean;
      });

      // "Views" button next to the Pages | Wiring toggle (named views are made in Wiring, used by page viewports)
      function ensureViewsButton() {
        const tog = document.getElementById("btnFloatingViewModeToggle");
        if (!tog || document.getElementById("btnSimideNamedViews")) return;
        const b = document.createElement("button");
        b.id = "btnSimideNamedViews"; b.type = "button"; b.textContent = "Views";
        b.title = "Named views: save the visible area or a device; page viewports can show them";
        b.setAttribute("style", "margin-left:6px;height:32px;padding:0 10px;border-radius:999px;border:1px solid #38bdf8;background:rgba(15,23,42,.92);color:#7dd3fc;font:bold 11px monospace;cursor:pointer");
        b.addEventListener("click", e => { e.stopPropagation(); simideOpenNamedViewsPanel(); });
        tog.insertAdjacentElement("afterend", b);
      }
      if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", ensureViewsButton); else ensureViewsButton();
      setTimeout(ensureViewsButton, 1500);

      // ---- manual Save (Request 36): button + Ctrl/Cmd+S + "unsaved" marker. Auto-save keeps working as before;
      // the marker shows edits that have not reached diagram.json yet (bridge offline, refused save, read-only node).
      simState.diagramDirty = simState.diagramDirty || {};
      const activeNodeId = () => (simState.projectTree || {}).active_node_id;
      window.simideIsDiagramDirty = simideBind__("simideIsDiagramDirty", () => !!simState.diagramDirty[activeNodeId()]);
      window.simideMarkDiagramDirty = simideBind__("simideMarkDiagramDirty", function (dirty, nodeId) {
        const id = nodeId || activeNodeId();
        if (!id) return;
        simState.diagramDirty[id] = !!dirty;
        simideRefreshSaveButton();
      });
      window.simideRefreshSaveButton = simideBind__("simideRefreshSaveButton", function () {
        const b = document.getElementById("btnSimideSave");
        if (!b) return;
        const dirty = simideIsDiagramDirty();
        const ro = !!(simState.readOnlyNodes && simState.readOnlyNodes[activeNodeId()]);
        const srLbl = document.getElementById("simideSaveSrLabel");
        const dot = document.getElementById("simideSaveDirtyDot");
        const lock = document.getElementById("simideSaveRoLock");
        const hdrInd = document.getElementById("hdrActiveSaveIndicator");
        const label = ro ? "Read-only" : (dirty ? "Save •" : "Saved");
        if (srLbl) srLbl.textContent = label;
        else b.textContent = label;
        if (dot) dot.classList.toggle("hidden", !dirty || ro);
        if (lock) lock.classList.toggle("hidden", !ro);
        if (hdrInd) {
          hdrInd.classList.toggle("hidden", !dirty && !ro);
          hdrInd.textContent = ro ? "Read-only" : "•";
        }
        b.setAttribute("data-dirty", dirty ? "1" : "0");
        b.style.borderColor = ro ? "#64748b" : (dirty ? "#f59e0b" : "#22c55e");
        b.style.color = ro ? "#94a3b8" : (dirty ? "#fde68a" : "#86efac");
        b.style.backgroundColor = ro ? "rgba(100,116,139,0.12)" : (dirty ? "rgba(245,158,11,0.14)" : "rgba(34,197,94,0.10)");
        b.title = ro ? "Opened read-only (saved by a newer SimIDE)" : (dirty ? "Unsaved changes — click or press Ctrl/Cmd+S to save diagram.json now" : "diagram.json is saved (Ctrl/Cmd+S saves again)");
      });
      window.simideSaveNow = simideBind__("simideSaveNow", async function () {
        const id = activeNodeId();
        if (!id || typeof saveAllNodeJsonFiles !== "function") return null;
        const b = document.getElementById("btnSimideSave");
        const srLbl = document.getElementById("simideSaveSrLabel");
        if (b) {
          if (srLbl) srLbl.textContent = "Saving…";
          else b.textContent = "Saving…";
          b.disabled = true;
        }
        let res = null;
        try { res = await saveAllNodeJsonFiles(id, false, false); } finally { if (b) b.disabled = false; simideRefreshSaveButton(); }
        return res || { status: simideIsDiagramDirty() ? "not_saved" : "ok" };
      });
      function ensureSaveButton() {
        const existing = document.getElementById("btnSimideSave");
        if (existing) {
          simideRefreshSaveButton();
          return;
        }
        const anchor = document.getElementById("btnSimideNamedViews") || document.getElementById("btnFloatingViewModeToggle");
        if (!anchor) return;
        const b = document.createElement("button");
        b.id = "btnSimideSave"; b.type = "button";
        b.setAttribute("style", "margin-left:6px;height:32px;padding:0 10px;border-radius:999px;border:1px solid #22c55e;background:rgba(15,23,42,.92);color:#86efac;font:bold 11px monospace;cursor:pointer");
        b.addEventListener("click", e => { e.stopPropagation(); simideSaveNow(); });
        anchor.insertAdjacentElement("afterend", b);
        simideRefreshSaveButton();
      }
      // every model edit goes through pushSchematicHistory first -> mark unsaved (auto-save clears it on success)
      function hookHistory() {
        const base = simideCurrent__pushSchematicHistory();
        if (typeof base !== "function" || base.__simideDirty) return !!(base && base.__simideDirty);
        const wrapped = function () { const r = base.apply(this, arguments); try { simideMarkDiagramDirty(true); } catch (e) { /* ignore */ } return r; };
        wrapped.__simideDirty = true;
        simideSwap__pushSchematicHistory(wrapped);
        return true;
      }
      const boot = () => { ensureViewsButton(); ensureSaveButton(); hookHistory(); };
      if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(boot, 0)); else setTimeout(boot, 0);
      setTimeout(boot, 1600);
      window.addEventListener("keydown", ev => {
        if (!(ev.ctrlKey || ev.metaKey) || ev.altKey || String(ev.key).toLowerCase() !== "s") return;
        ev.preventDefault(); // never the browser's "save page"
        ev.stopPropagation();
        simideSaveNow();
      }, true);

      // ---- named views (Wiring and Schematic): save the visible area or the selected device
      function visiblePlaneRect() {
        const vpEl = document.getElementById("schematicViewport"), plane = document.getElementById("schematicPlane");
        if (!vpEl || !plane) return null;
        const v = vpEl.getBoundingClientRect(), p = plane.getBoundingClientRect();
        const k = 24000 / p.width;
        return { x: (v.left - p.left) * k, y: (v.top - p.top) * k, w: v.width * k, h: v.height * k };
      }
      window.simideSaveNamedView = simideBind__("simideSaveNamedView", function (name, fromSelection) {
        const s = rootSchem();
        let rect = null;
        if (fromSelection) {
          const p = (currentSchematic.parts || []).find(x => x && x.id === simState.selectedPartId);
          if (!p) { toast("Select a device first.", "warning"); return null; }
          const b = partPlaneBox(p); const pad = 40;
          rect = { x: b.x - pad, y: b.y - pad, w: b.w + 2 * pad, h: b.h + 2 * pad };
        } else rect = visiblePlaneRect();
        if (!rect) return null;
        history("Save named view");
        s.namedViews = Array.isArray(s.namedViews) ? s.namedViews : [];
        let n = s.namedViews.length + 1, id = `nv${n}`;
        while (s.namedViews.some(v => v.id === id)) id = `nv${++n}`;
        const nv = window.simideNormalizeNamedView({ id, name: name || `View ${n}`, mode: isPagesView() ? "schematic" : "wiring",
          source: simState.activeSubAssemblyId ? { type: "sub", id: simState.activeSubAssemblyId } : { type: "main" }, rect }, n - 1);
        s.namedViews.push(nv);
        afterEdit();
        toast(`Named view "${nv.name}" saved.`, "success");
        return nv;
      });
      window.simideGoToNamedView = simideBind__("simideGoToNamedView", function (id) {
        const s = rootSchem();
        const nv = (s.namedViews || []).find(v => v.id === id);
        if (!nv) return false;
        if (nv.source.type === "sub" && typeof openSubAssemblyView === "function") openSubAssemblyView(nv.source.id);
        if (typeof setCanvasViewMode === "function") setCanvasViewMode(nv.mode === "schematic" ? "schematic" : "physical");
        setTimeout(() => simideZoomToPlaneRect(nv.rect, 0.98), 60);
        return true;
      });
      window.simideOpenNamedViewsPanel = simideBind__("simideOpenNamedViewsPanel", function () {
        document.getElementById("simideNvPanel")?.remove();
        const s = rootSchem();
        const views = (Array.isArray(s.namedViews) ? s.namedViews : []).map((v, i) => window.simideNormalizeNamedView(v, i));
        const div = document.createElement("div");
        div.id = "simideNvPanel";
        div.setAttribute("style", "position:fixed;right:16px;top:120px;z-index:99990;width:300px;background:#0f172a;border:1px solid #38bdf8;border-radius:10px;font:11px monospace;box-shadow:0 12px 40px rgba(0,0,0,.5)");
        div.classList.add("simide-pop"); // P91 EPLAN-style popover frame
        div.innerHTML = `<div style="display:flex;align-items:center;padding:6px 8px;border-bottom:1px solid #1e293b"><span style="color:#38bdf8;font-weight:bold;flex:1">Named views</span><button type="button" data-nv="close" style="${btnCss}">✕</button></div>
          <div style="padding:6px 8px;display:flex;gap:4px;flex-wrap:wrap"><button type="button" data-nv="save" style="${onCss}">Save view</button><button type="button" data-nv="save-sel" style="${btnCss}" title="Area around the selected device">Save view from selection</button></div>
          <div style="max-height:300px;overflow:auto;padding:0 8px 8px">${views.map(v => `<div style="display:flex;align-items:center;gap:4px;padding:3px 0;border-bottom:1px solid #1e293b"><span style="flex:1;color:#e2e8f0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${H(v.name)} <span style="color:#64748b">${H(v.mode)}${v.source.type === "sub" ? " · " + H(v.source.id) : ""}</span></span>
            <button type="button" data-nv="go" data-nv-id="${A(v.id)}" style="${btnCss}">Go</button><button type="button" data-nv="ren" data-nv-id="${A(v.id)}" style="${btnCss}">Ren</button><button type="button" data-nv="del" data-nv-id="${A(v.id)}" style="${btnCss}">Del</button></div>`).join("") || `<div style="color:#64748b;padding:4px 0">No named views yet.</div>`}</div>`;
        document.body.appendChild(div);
        div.addEventListener("click", e => {
          const b = e.target.closest && e.target.closest("[data-nv]");
          if (!b) return;
          const act = b.getAttribute("data-nv"), id = b.getAttribute("data-nv-id");
          if (act === "close") return div.remove();
          if (act === "save" || act === "save-sel") { const name = window.prompt("Name of the view:", ""); if (name === null) return; simideSaveNamedView(name, act === "save-sel"); return simideOpenNamedViewsPanel(); }
          if (act === "go") return simideGoToNamedView(id);
          const nv = (s.namedViews || []).find(v => v.id === id);
          if (!nv) return;
          if (act === "ren") { const name = window.prompt("New name:", nv.name); if (name === null) return; history("Rename named view"); nv.name = String(name).slice(0, 60); afterEdit(); return simideOpenNamedViewsPanel(); }
          if (act === "del") { if (!window.confirm(`Delete the named view "${nv.name}"? Viewports that use it show "Named view missing".`)) return; history("Delete named view"); s.namedViews = s.namedViews.filter(v => v.id !== id); afterEdit(); return simideOpenNamedViewsPanel(); }
        });
        return div;
      });
    })();
