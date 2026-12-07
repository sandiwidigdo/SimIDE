import "./03f_design_export_and_checks.js";
import { simideEsmPublish } from "./00b_esm_core.js";
import { currentSchematic, getRootMainSchematic, simState } from "./02_boards_and_subassembly_presets.js";
import { CANVAS_PAD_X, CANVAS_PAD_Y, getIecDesignatorForPart, getPinCoordinates, showToast, simideNotifySchematicChanged } from "./03_canvas_svg_and_wiring.js";
import { computeLiveErcSummary, isSchematicSymbolMode, simideClearErcHighlight, simideFocusErcMessage, syncSynchronizedViewToolbarUi } from "./03e_canvas_erc_crossprobe.js";
import { ensureSchematicPagesInitialized, getActiveSchemPageId, getPartSchemPageId, getSchemPageNumber, getSchematicPages, setActiveSchemPageId } from "./02d_schematic_pages_and_part_specs.js";
import { syncDiagramJsonTextFromSchematic } from "./04_json_sync_and_firmware_sim.js";
import { renderSchematicCanvas } from "./03b4_part_render_api_and_live_canvas.js";
import { renderProjectSchematicSubTab, saveTreeToLocalStorage } from "./05b_project_tree_sidebar.js";
import { pushSchematicHistory, renderActiveCadLayout } from "./06_cad_paper_layout_and_custom_parts.js";
import { SIMIDE_REPORT_PAGE_ORDER, simideReportDocType } from "./03k_iec_annotations.js";
import { simideDisplayPageInfo, simideDisplayPageNumber } from "./03h_schematic_tree.js";
import { simidePageBackgroundOf, simidePaperLook } from "./03j_sheets_and_viewports.js";
import { simideGetTitleBlockTemplate } from "./03i_title_block_editor.js";
// FND-A2 M2 step C: names this module publishes on window, also exported (tools/refactor/promote_window_names.js)
export let simideDuplicatePage, simideEditPageDescription, simideEditTitleBlock, simideGetProjectTitleBlock, simideGotoDevice, simideGotoXref, simideMovePage, simidePageCheckCounts, simidePageTitleBlockCells, simideRenderPageFrameSvg, simideReorderPage, simideSetProjectTitleBlock, simideTitleBlockDate, simideTitleBlockNodeName, simideWithSchemPage, simideXrefForPin;
function simideBind__(name, value) {
  switch (name) {
    case "simideDuplicatePage":
      simideDuplicatePage = value;
      break;
    case "simideEditPageDescription":
      simideEditPageDescription = value;
      break;
    case "simideEditTitleBlock":
      simideEditTitleBlock = value;
      break;
    case "simideGetProjectTitleBlock":
      simideGetProjectTitleBlock = value;
      break;
    case "simideGotoDevice":
      simideGotoDevice = value;
      break;
    case "simideGotoXref":
      simideGotoXref = value;
      break;
    case "simideMovePage":
      simideMovePage = value;
      break;
    case "simidePageCheckCounts":
      simidePageCheckCounts = value;
      break;
    case "simidePageTitleBlockCells":
      simidePageTitleBlockCells = value;
      break;
    case "simideRenderPageFrameSvg":
      simideRenderPageFrameSvg = value;
      break;
    case "simideReorderPage":
      simideReorderPage = value;
      break;
    case "simideSetProjectTitleBlock":
      simideSetProjectTitleBlock = value;
      break;
    case "simideTitleBlockDate":
      simideTitleBlockDate = value;
      break;
    case "simideTitleBlockNodeName":
      simideTitleBlockNodeName = value;
      break;
    case "simideWithSchemPage":
      simideWithSchemPage = value;
      break;
    case "simideXrefForPin":
      simideXrefForPin = value;
      break;
  }
  return value;
}
// SimIDE Studio v3.0 — Module 03g: EPLAN-style schematic pages (Phase 1)
// ---------------------------------------------------------------------------------------------
// Purpose: page frame with numbered columns / lettered rows drawn on every schematic (IEC) page, EPLAN cross-
//   references "/page.column" for interruption points, "go to counterpart" (double-click an interruption point),
//   PageUp / PageDown page navigation, Check run messages that jump to the device, page navigator operations
//   (reorder, duplicate, description, Check run counts per page), page override for Paper viewports and a
//   multi-page PDF assembler with bookmarks ("plot all pages", used by src/06).
// Pages are a concept of the Schematic (IEC) view only; the Wiring view stays the physical / panel layout that
//   shows every device (decision of Request 28).
// Layout: @@SIMIDE_PAGES_BEGIN / _END is pure (frame geometry, columns, cross-reference text, page reordering,
//   page duplication plan, PDF assembly) and is loaded by tests_js/test_schematic_pages.js; browser glue follows.
// Main globals: simidePageFrameOf, simidePageFrameRect, simidePageColumnAt, simidePageRowAt, simideFormatXref,
//   simidePageFrameSvg, simideReorderList, simidePlanDuplicatePage, simidePdfAssemble, simideNormalizeTitleBlock,
//   simideTitleBlockCells, simideTitleBlockSvg, simideTitleBlockGroup, simideTitleBlockRect (pure);
//   window.simideGetProjectTitleBlock, window.simideSetProjectTitleBlock, window.simideEditTitleBlock,
//   window.simidePageTitleBlockCells (title block: ONE source for canvas frame, Paper Layout and PDF);
//   window.simideRenderPageFrameSvg, window.simideXrefForPin, window.simideGotoXref, window.simideGotoDevice,
//   window.simideWithSchemPage, window.simideMovePage, window.simideReorderPage, window.simideDuplicatePage,
//   window.simideEditPageDescription, window.simidePageCheckCounts, window.simideSetPageFrameVisible (browser).
// Depends on: src/02 (page model: getSchematicPages, getPartSchemPageId, setActiveSchemPageId, ...), src/03
//   (getPinCoordinates, CANVAS_PAD_X/Y, getIecDesignatorForPart), src/03e (Check run); runtime: src/05, src/06.

    // @@SIMIDE_PAGES_BEGIN
    simideEsmPublish("schematic_pages"); // pure core: src/modules/schematic_pages.mjs (P148 CLEAN-4b)
    // @@SIMIDE_PAGES_END

    // ========================================================================
    // Browser glue
    // ========================================================================
    (function () {
      if (typeof window === "undefined" || typeof document === "undefined") return;
      const toast = (m, t) => { if (typeof showToast === "function") showToast(m, t || "info"); };
      const isSchemMode = () => (typeof isSchematicSymbolMode === "function" && isSchematicSymbolMode());
      const rootSchem = () => (typeof getRootMainSchematic === "function" && getRootMainSchematic()) || currentSchematic;
      const pagesOf = s => (typeof getSchematicPages === "function") ? getSchematicPages(s) : [];
      const pageOfPart = (p, s) => (typeof getPartSchemPageId === "function") ? getPartSchemPageId(p, s) : "page_1";

      // Temporarily make pageId the active page of schem (Paper viewports locked to a page, "plot all pages").
      window.simideWithSchemPage = simideBind__("simideWithSchemPage", function (schem, pageId, fn) {
        if (!schem || !pageId) return fn();
        const pages = pagesOf(schem);
        if (!pages.some(pg => pg.id === pageId)) return fn();
        const prevSchem = schem.activeSchemPageId;
        const prevSim = simState.activeSchemPageId;
        schem.activeSchemPageId = pageId;
        simState.activeSchemPageId = pageId;
        try { return fn(); } finally { schem.activeSchemPageId = prevSchem; simState.activeSchemPageId = prevSim; }
      });

      // ---- title block: project-level fields (projectTree.title_block) + page / node / format / date
      // Older projects kept project title / drawn by / revision on each Paper Layout: until the project title block
      // is saved once, the first layout that has values is used, so nothing changes visually.
      window.simideGetProjectTitleBlock = simideBind__("simideGetProjectTitleBlock", function () {
        const t = simState.projectTree || {};
        if (t.title_block && typeof t.title_block === "object") return window.simideNormalizeTitleBlock(t.title_block);
        // Paper Layouts were converted into pages (schema v2): their old title block values live in legacy_layouts
        const legacy = (() => { try { const r = (typeof getRootMainSchematic === "function" && getRootMainSchematic()) || currentSchematic; return (r && r.legacy_layouts && Array.isArray(r.legacy_layouts.layouts)) ? r.legacy_layouts.layouts : []; } catch (e) { return []; } })();
        const lay = (Array.isArray(t.layouts) ? t.layouts : []).concat(legacy).find(l => l && (l.projectTitle || l.drawnBy || l.revision));
        return window.simideNormalizeTitleBlock(lay ? { project: lay.projectTitle, drawn_by: lay.drawnBy, revision: lay.revision } : {});
      });
      // Saves the project title block and removes the old per-layout copies, so every page and layout shows the same.
      window.simideSetProjectTitleBlock = simideBind__("simideSetProjectTitleBlock", function (obj) {
        const clean = window.simideNormalizeTitleBlock(obj);
        const t = simState.projectTree || (simState.projectTree = { nodes: [] });
        t.title_block = clean;
        const strip = l => { if (l && typeof l === "object") { delete l.projectTitle; delete l.drawnBy; delete l.revision; } };
        (Array.isArray(t.layouts) ? t.layouts : []).forEach(strip);
        (Array.isArray(t.nodes) ? t.nodes : []).forEach(n => (Array.isArray(n.layouts) ? n.layouts : []).forEach(strip));
        if (typeof saveTreeToLocalStorage === "function") saveTreeToLocalStorage();
        try {
          fetch(`${simState.bridgeUrl}/sim/tree/save_state`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title_block: clean }) }).catch(() => {});
        } catch (e) { /* offline: localStorage keeps it */ }
        if (typeof renderSchematicCanvas === "function") renderSchematicCanvas();
        if (simState.canvasSpaceMode === "paper" && typeof renderActiveCadLayout === "function") renderActiveCadLayout();
        return clean;
      });
      // Prompts for the project fields (and, from a layout, its drawing title). Returns the saved fields or null.
      window.simideEditTitleBlock = simideBind__("simideEditTitleBlock", function (opts) {
        const o = opts || {};
        const cur = simideGetProjectTitleBlock();
        const project = window.prompt("Project title (shown on every page and layout):", cur.project);
        if (project === null) return null;
        const drawnBy = window.prompt("Drawn by:", cur.drawn_by);
        if (drawnBy === null) return null;
        const revision = window.prompt("Revision:", cur.revision);
        if (revision === null) return null;
        if (o.layout) {
          const d = window.prompt("Drawing title of this layout:", o.layout.drawingTitle || o.layout.name || "");
          if (d !== null) o.layout.drawingTitle = d.trim();
        }
        const saved = simideSetProjectTitleBlock({ project, drawn_by: drawnBy, revision });
        toast("Title block updated for every page and layout.", "success");
        return saved;
      });
      const isoDate = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
      window.simideTitleBlockDate = simideBind__("simideTitleBlockDate", isoDate);
      // Node (and sub-assembly) a schematic belongs to, for the NODE cell.
      window.simideTitleBlockNodeName = simideBind__("simideTitleBlockNodeName", function (schem) {
        const t = simState.projectTree || {};
        const n = (t.nodes || []).find(x => x.id === t.active_node_id);
        let name = n ? (n.name || n.id) : "";
        if (schem && schem !== rootSchem() && simState.activeSubAssemblyId) {
          const sp = (rootSchem().parts || []).find(p => p && p.id === simState.activeSubAssemblyId);
          name += (name ? " / " : "") + (sp ? (sp.label || sp.id) : simState.activeSubAssemblyId);
        }
        return name;
      });
      // Cells of the title block of page pg of schem (project-wide page numbers when the tree uses them).
      window.simidePageTitleBlockCells = simideBind__("simidePageTitleBlockCells", function (schem, pg, info) {
        const s = schem || currentSchematic;
        const frame = window.simidePageFrameOf(s);
        return window.simideTitleBlockCells({
          project: simideGetProjectTitleBlock(),
          drawing: (pg && pg.title) || "", description: (pg && pg.desc) || "",
          // Request 72/73: a project-level page (Whole-project ToC) belongs to the project itself — the PROJECT field already
          // names it, so the SYSTEM (=) field stays empty (EPLAN: no higher-level function on project documents)
          node: (pg && pg.kind === "toc" && pg.tocScope === "project") ? "" : simideTitleBlockNodeName(s), format: frame.format,
          pageNum: info ? info.num : (pg && pg.num) || 1, pageTotal: info ? info.total : null, date: isoDate()
        }).concat([{ key: "doc_type", label: "DOCUMENT TYPE", value: (typeof simideReportDocType === "function") ? simideReportDocType(pg) : ((pg && pg.kind === "toc") ? "Table of contents" : "Circuit diagram"), hidden: true }]); // P73
      });

      // opts.titleBlock === false: frame without the title block (a Paper Layout that has its own title block)
      window.simideRenderPageFrameSvg = simideBind__("simideRenderPageFrameSvg", function (schem, plotStyle, opts) {
        const s = schem || currentSchematic;
        const frame = window.simidePageFrameOf(s);
        if (!frame.show) return "";
        const pages = pagesOf(s);
        const actId = (typeof getActiveSchemPageId === "function") ? getActiveSchemPageId(s) : null;
        const pg = pages.find(p => p.id === actId) || pages[0] || {};
        // project-wide numbers when the Schematic Tree uses "project" numbering (src/03h)
        const info = (typeof simideDisplayPageInfo === "function") ? simideDisplayPageInfo(s, pg, pages.length || 1) : { num: pg.num || 1, total: pages.length || 1 };
        const withTb = !(opts && opts.titleBlock === false);
        // Request 48: frame + title block colours follow the page — a page background (light -> paper colours, dark ->
        // blueprint colours; title block filled with it) or, on the canvas, Paper look (paper colours, near-white fill).
        const pageBg = (typeof simidePageBackgroundOf === "function") ? simidePageBackgroundOf(s, pg.id) : "";
        if (pageBg && plotStyle !== "monochrome") plotStyle = window.simidePageBackgroundIsDark(pageBg) ? "blueprint" : "white";
        else if (!pageBg && plotStyle === "blueprint" && opts && opts.canvas && typeof simidePaperLook === "function" && simidePaperLook()) plotStyle = "white";
        const tbFill = pageBg || (plotStyle === "white" && opts && opts.canvas ? "#f8fafc" : "");
        let tbSvg = "";
        if (withTb && typeof window.simideRenderTitleBlockTemplate === "function") {
          const tpl = simideGetTitleBlockTemplate();
          const values = window.simideTitleBlockValuesFromCells(simidePageTitleBlockCells(s, pg, info), simideGetProjectTitleBlock().extra);
          tbSvg = window.simideRenderTitleBlockTemplate(tpl, values, Object.assign(window.simideTitleBlockRect(frame, CANVAS_PAD_X, CANVAS_PAD_Y, tpl), { plotStyle, fill: tbFill }));
        }
        return window.simidePageFrameSvg(frame, { padX: CANVAS_PAD_X, padY: CANVAS_PAD_Y, plotStyle, pageNum: info.num || 1, pageCount: info.total || 1, pageTitle: pg.title || "",
          titleBlockSvg: tbSvg, titleBlock: withTb && !tbSvg ? simidePageTitleBlockCells(s, pg, info) : null });
      });

      // EPLAN cross-reference of a connection point: { pageId, pageNum, col, row, text: "/3.4" }
      window.simideXrefForPin = simideBind__("simideXrefForPin", function (schem, part, pinName) {
        const s = schem || currentSchematic;
        if (!part) return null;
        const pageId = pageOfPart(part, s);
        const localNum = (typeof getSchemPageNumber === "function") ? getSchemPageNumber(pageId, s) : 1;
        const pageNum = (typeof simideDisplayPageNumber === "function") ? simideDisplayPageNumber(s, pageId, localNum) : localNum;
        const frame = window.simidePageFrameOf(s);
        const pt = (typeof getPinCoordinates === "function") ? getPinCoordinates(part, pinName) : { x: CANVAS_PAD_X, y: CANVAS_PAD_Y };
        const col = window.simidePageColumnAt(frame, pt.x, CANVAS_PAD_X);
        const row = window.simidePageRowAt(frame, pt.y, CANVAS_PAD_Y);
        return { pageId, pageNum, col, row, text: window.simideFormatXref(pageNum, col) };
      });

      function centerOn(pt) {
        const vp = document.getElementById("schematicViewport");
        if (!vp || !pt) return;
        const z = simState.zoom || 1;
        vp.scrollLeft = Math.max(0, pt.x * z - vp.clientWidth / 2);
        vp.scrollTop = Math.max(0, pt.y * z - vp.clientHeight / 2);
      }
      // Open the page of a connection point, select its device (cross-probe highlights the net) and centre the view.
      window.simideGotoXref = simideBind__("simideGotoXref", function (partId, pinName, pageId) {
        const s = currentSchematic;
        const part = (s.parts || []).find(p => p && String(p.id) === String(partId));
        if (!part) { toast(`Device '${partId}' is not on this schematic.`, "warning"); return false; }
        const target = pageId || pageOfPart(part, s);
        if (typeof setActiveSchemPageId === "function") setActiveSchemPageId(target, s, true);
        simState.selectedPartId = part.id;
        simState.selectedWireIdx = null;
        if (typeof simideNotifySchematicChanged === "function") simideNotifySchematicChanged("goto-xref", { sync: true });
        const pt = (typeof getPinCoordinates === "function") ? getPinCoordinates(part, pinName) : null;
        centerOn(pt);
        const x = simideXrefForPin(s, part, pinName);
        const d = (typeof getIecDesignatorForPart === "function") ? getIecDesignatorForPart(part, s).code : part.id;
        toast(`→ ${d}${pinName ? ":" + pinName : ""} ${x ? x.text : ""}`, "info");
        return true;
      });
      // Device by part id or device tag (Check run messages).
      window.simideGotoDevice = simideBind__("simideGotoDevice", function (ref) {
        const s = currentSchematic;
        const key = String(ref || "");
        const parts = s.parts || [];
        let part = parts.find(p => p && String(p.id) === key);
        if (!part && typeof getIecDesignatorForPart === "function") {
          const tag = key.startsWith("-") ? key : "-" + key;
          part = parts.find(p => p && getIecDesignatorForPart(p, s).code.toUpperCase() === tag.toUpperCase());
        }
        if (!part) { toast(`Device '${key}' is not on the shown page set.`, "warning"); return false; }
        if (!isSchemMode()) {
          simState.selectedPartId = part.id;
          if (typeof simideNotifySchematicChanged === "function") simideNotifySchematicChanged("goto-device", { sync: true });
          centerOn({ x: (Number(part.left) || 0) + CANVAS_PAD_X, y: (Number(part.top) || 0) + CANVAS_PAD_Y });
          return true;
        }
        return simideGotoXref(part.id, null, pageOfPart(part, s));
      });

      // ---- page navigator operations (undo + diagram.json sync + re-render)
      function afterPageEdit(reason) {
        if (typeof syncDiagramJsonTextFromSchematic === "function") syncDiagramJsonTextFromSchematic();
        if (typeof simideNotifySchematicChanged === "function") simideNotifySchematicChanged(reason, { sync: true });
        if (typeof syncSynchronizedViewToolbarUi === "function") syncSynchronizedViewToolbarUi();
        if (typeof renderProjectSchematicSubTab === "function") renderProjectSchematicSubTab();
      }
      function history(label) { if (typeof pushSchematicHistory === "function") pushSchematicHistory(label); }
      window.simideReorderPage = simideBind__("simideReorderPage", function (pageId, toIndex, opts) {
        const s = currentSchematic;
        const pages = pagesOf(s);
        const from = pages.findIndex(pg => pg.id === pageId);
        if (from < 0) return false;
        let to = Math.max(0, Math.min(pages.length - 1, toIndex));
        // P102: fixed places of the IEC 61355 document set — a report page (ToC, abbreviations, PLC overview, terminal
        // diagram, cable list, parts list) cannot be moved by the user; a circuit page stays between front and back matter.
        const RK = SIMIDE_REPORT_PAGE_ORDER;
        if (RK && !(opts && opts.system)) {
          if (pages[from].kind) {
            toast("This report page has a fixed place in the IEC document order (front / back matter) and cannot be moved.", "warning");
            return false;
          }
          const front = pages.filter(pg => pg.kind && (RK[pg.kind] || 0) < RK[""]).length;
          const back = pages.filter(pg => pg.kind && (RK[pg.kind] || 0) > RK[""]).length;
          const lo = front, hi = pages.length - 1 - back;
          if (to < lo || to > hi) { to = Math.max(lo, Math.min(hi, to)); toast("Circuit pages stay between the front matter (contents, abbreviations) and the reports.", "info"); }
        }
        if (from === to) return false;
        history("Reorder pages");
        s.schemPages = window.simideReorderList(pages, from, to);
        if (typeof ensureSchematicPagesInitialized === "function") ensureSchematicPagesInitialized(s);
        afterPageEdit("page-reorder");
        return true;
      });
      window.simideMovePage = simideBind__("simideMovePage", function (pageId, delta) {
        const pages = pagesOf(currentSchematic);
        const i = pages.findIndex(pg => pg.id === pageId);
        return i < 0 ? false : simideReorderPage(pageId, i + delta);
      });
      window.simideDuplicatePage = simideBind__("simideDuplicatePage", function (pageId) {
        const s = currentSchematic;
        const pages = pagesOf(s);
        const src = pages.find(pg => pg.id === pageId);
        if (!src) return null;
        history("Duplicate page");
        let k = pages.length + 1, newId = `page_${k}`;
        while (pages.some(pg => pg.id === newId)) newId = `page_${++k}`;
        const plan = window.simidePlanDuplicatePage(s, pageId, newId, p => pageOfPart(p, s));
        const idx = pages.findIndex(pg => pg.id === pageId);
        const copy = { id: newId, title: `${src.title || "Page"} (copy)`, desc: src.desc || "" };
        s.schemPages = pages.slice(0, idx + 1).concat([copy], pages.slice(idx + 1));
        s.parts.push(...plan.parts);
        s.connections = (s.connections || []).concat(plan.connections);
        if (typeof ensureSchematicPagesInitialized === "function") ensureSchematicPagesInitialized(s);
        if (typeof setActiveSchemPageId === "function") setActiveSchemPageId(newId, s, true);
        afterPageEdit("page-duplicate");
        toast(`Page duplicated: ${plan.parts.length} devices, ${plan.connections.length} conductors (new devices get automatic device tags)`, "success");
        return { pageId: newId, parts: plan.parts.length, connections: plan.connections.length };
      });
      window.simideEditPageDescription = simideBind__("simideEditPageDescription", function (pageId, text) {
        const s = currentSchematic;
        const pg = pagesOf(s).find(p => p.id === pageId);
        if (!pg) return false;
        let v = text;
        if (v === undefined && typeof window.prompt === "function") v = window.prompt(`Page description P.${pg.num}:`, pg.desc || "");
        if (v === null || v === undefined) return false;
        history("Page description");
        pg.desc = String(v).slice(0, 200);
        afterPageEdit("page-desc");
        return true;
      });
      window.simideSetPageFrameVisible = function (show) {
        const s = currentSchematic;
        history(show ? "Show page frame" : "Hide page frame");
        s.pageFrame = Object.assign({}, s.pageFrame || {}, { show: !!show });
        afterPageEdit("page-frame");
      };
      // Check run messages per page: { pageId: { errors, warnings, infos } }
      window.simidePageCheckCounts = simideBind__("simidePageCheckCounts", function (schem) {
        const s = schem || currentSchematic;
        const out = Object.create(null);
        let msgs = [];
        try { msgs = (typeof computeLiveErcSummary === "function") ? (computeLiveErcSummary(s).messages || []) : []; } catch (e) { msgs = []; }
        const parts = s.parts || [];
        msgs.forEach(m => {
          let part = m.partId ? parts.find(p => p && String(p.id) === String(m.partId)) : null;
          if (!part && m.deviceTag && typeof getIecDesignatorForPart === "function") {
            const tag = String(m.deviceTag);
            part = parts.find(p => p && getIecDesignatorForPart(p, s).code === (tag.startsWith("-") ? tag : "-" + tag));
          }
          if (!part) return;
          const pid = pageOfPart(part, s);
          const c = out[pid] || (out[pid] = { errors: 0, warnings: 0, infos: 0 });
          if (m.severity === "error") c.errors++; else if (m.severity === "warning") c.warnings++; else c.infos++;
        });
        return out;
      });

      // ---- events: double-click an interruption point, PageUp / PageDown, Check run message, page drag & drop
      document.addEventListener("dblclick", ev => {
        const flag = ev.target && ev.target.closest ? ev.target.closest(".iec-target-port-flag[data-xref-part]") : null;
        if (!flag) return;
        ev.preventDefault();
        ev.stopPropagation();
        document.getElementById("wirePopover")?.classList.add("hidden");
        simideGotoXref(flag.getAttribute("data-xref-part"), flag.getAttribute("data-xref-pin"), flag.getAttribute("data-xref-page"));
      }, true);
      window.addEventListener("keydown", ev => {
        if (ev.key === "Escape" && typeof simState !== "undefined" && simState && simState.ercHighlight && typeof simideClearErcHighlight === "function") {
          simideClearErcHighlight();
          return;
        }
        if (ev.key !== "PageUp" && ev.key !== "PageDown") return;
        const tag = (ev.target && ev.target.tagName || "").toUpperCase();
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (ev.target && ev.target.isContentEditable)) return;
        const circuit = document.getElementById("tab-circuit");
        if (!circuit || circuit.classList.contains("hidden") || !isSchemMode()) return;
        const s = currentSchematic;
        const pages = pagesOf(s);
        if (pages.length < 2) return;
        const i = pages.findIndex(pg => pg.id === getActiveSchemPageId(s));
        const next = ev.key === "PageDown" ? Math.min(pages.length - 1, i + 1) : Math.max(0, i - 1);
        ev.preventDefault();
        if (next !== i) setActiveSchemPageId(pages[next].id, s, true);
      });
      document.addEventListener("click", ev => {
        const msg = ev.target && ev.target.closest ? ev.target.closest("[data-simide-erc-messages] [data-erc-goto]") : null;
        if (msg) {
          if (typeof simideFocusErcMessage === "function") {
            simideFocusErcMessage({
              key: msg.getAttribute("data-erc-key") || "",
              severity: msg.getAttribute("data-erc-severity") || "warning",
              code: msg.getAttribute("data-erc-code") || "ERC",
              gotoRef: msg.getAttribute("data-erc-goto") || "",
              pin: msg.getAttribute("data-erc-pin") || ""
            });
          } else {
            simideGotoDevice(msg.getAttribute("data-erc-goto"));
          }
          return;
        }
        const cutCard = ev.target && ev.target.closest ? ev.target.closest("[data-erc-cut-from]") : null;
        if (cutCard && typeof simideFocusErcMessage === "function") {
          simideFocusErcMessage({
            key: cutCard.getAttribute("data-erc-key") || "",
            severity: "error",
            code: cutCard.getAttribute("data-erc-code") || "ERC-OPEN",
            cutFrom: cutCard.getAttribute("data-erc-cut-from") || "",
            cutTo: cutCard.getAttribute("data-erc-cut-to") || "",
            cutIdx: cutCard.getAttribute("data-erc-cut-idx") || ""
          });
          return;
        }
        if (typeof simState !== "undefined" && simState && simState.ercHighlight && ev.target && ev.target.closest) {
          const inViewport = ev.target.closest("#schematicViewport");
          const onTarget = ev.target.closest(".schem-part, .wire-group, .wire-seg-handle, .iec-target-port-flag, #wirePopover, #partPopover");
          if (inViewport && !onTarget && typeof simideClearErcHighlight === "function") {
            simideClearErcHighlight();
          }
        }
      });
      let dragPageId = null;
      document.addEventListener("dragstart", ev => {
        const card = ev.target && ev.target.closest ? ev.target.closest("[data-page-card]") : null;
        if (!card) return;
        dragPageId = card.getAttribute("data-page-card");
        try { ev.dataTransfer.effectAllowed = "move"; ev.dataTransfer.setData("text/plain", dragPageId); } catch (e) { /* older engines */ }
      });
      document.addEventListener("dragover", ev => {
        if (dragPageId && ev.target && ev.target.closest && ev.target.closest("[data-page-card]")) ev.preventDefault();
      });
      document.addEventListener("drop", ev => {
        const card = ev.target && ev.target.closest ? ev.target.closest("[data-page-card]") : null;
        if (!card || !dragPageId) return;
        ev.preventDefault();
        const pages = pagesOf(currentSchematic);
        const to = pages.findIndex(pg => pg.id === card.getAttribute("data-page-card"));
        const moving = dragPageId;
        dragPageId = null;
        if (to >= 0) simideReorderPage(moving, to);
      });
      document.addEventListener("dragend", () => { dragPageId = null; });
    })();
