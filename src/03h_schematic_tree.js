import "./03g_schematic_pages_eplan.js";
import { simideEsmPublish } from "./00b_esm_core.js";
import { currentSchematic, getRootMainSchematic, simState, simideNameSubAssemblyPages } from "./02_boards_and_subassembly_presets.js";
import { getIecDesignatorForPart, showToast } from "./03_canvas_svg_and_wiring.js";
import { syncDiagramJsonTextFromSchematic } from "./04_json_sync_and_firmware_sim.js";
import { deleteSchematicPage, getActiveSchemPageId, getWiringDerivedPartsOnPage, setActiveSchemPageId } from "./02d_schematic_pages_and_part_specs.js";
import { setCanvasViewMode } from "./03e_canvas_erc_crossprobe.js";
import { renderSchematicCanvas } from "./03b4_part_render_api_and_live_canvas.js";
import { simideEscapeAttr, simideEscapeHtml } from "./00_simide_core_utils.js";
import { simideDuplicatePage, simideEditPageDescription, simideGetProjectTitleBlock, simideMovePage, simidePageCheckCounts } from "./03g_schematic_pages_eplan.js";
import { simideCollectDesign, simideDesignCheckRule, simideSaveTextExport } from "./03f_design_export_and_checks.js";
import { handleRenameSchematicPageFromSidebar, handleTreeSubAssemblyClick, loadNodeIntoWorkspace, renderProjectSchematicSubTab, saveTreeToLocalStorage } from "./05b_project_tree_sidebar.js";
import { getActiveCadLayout, simideExportAllPagesPdf, simideExportPagePdf, simidePlotActiveNodePages, simidePlotPageSheets, simidePrintPages, simideSavePdfBytes, switchCanvasSpaceMode } from "./06_cad_paper_layout_and_custom_parts.js";
import { simideTocPdfPages } from "./03k_iec_annotations.js";
import { simideAddViewport, simideOnPageSheetSelect } from "./03j_sheets_and_viewports.js";
// FND-A2 M2 step C: names this module publishes on window, also exported (tools/refactor/promote_window_names.js)
export let simideDisplayPageInfo, simideDisplayPageNumber, simideExportTreeBom, simideExportTreePdf, simideGetTreeModel, simideRenderSchematicTree, simideSchematicIndex, simideSetPageNumbering, simideTreeDrop;
function simideBind__(name, value) {
  switch (name) {
    case "simideDisplayPageInfo":
      simideDisplayPageInfo = value;
      break;
    case "simideDisplayPageNumber":
      simideDisplayPageNumber = value;
      break;
    case "simideExportTreeBom":
      simideExportTreeBom = value;
      break;
    case "simideExportTreePdf":
      simideExportTreePdf = value;
      break;
    case "simideGetTreeModel":
      simideGetTreeModel = value;
      break;
    case "simideRenderSchematicTree":
      simideRenderSchematicTree = value;
      break;
    case "simideSchematicIndex":
      simideSchematicIndex = value;
      break;
    case "simideSetPageNumbering":
      simideSetPageNumbering = value;
      break;
    case "simideTreeDrop":
      simideTreeDrop = value;
      break;
  }
  return value;
}
// SimIDE Studio v3.0 — Module 03h: Schematic Tree (project > group > node > page / sub-assembly)
// ---------------------------------------------------------------------------------------------
// Purpose: one tree for the whole project in the Project > Schematic panel. It is a VIEW over data that already
//   exists (workspace_tree.json nodes, diagram.json, sub_*.json); only the user's choices are stored, as
//   projectTree.schematic_tree = { version, page_numbering, groups, root, open } (validated by the bridge).
//   T1 read-only tree (expand / collapse, open page / sub-assembly / node, Check run badges, search);
//   T2 groups, drag & drop ordering, project-wide page numbers; T3 project-wide page numbers in cross-references /
//   title block, and PDF / BOM exports per page set (node, group, project) with hierarchical bookmarks.
// Decisions (Request 28/29): pages belong to the Schematic (IEC) view; Wiring stays the physical layout; page
//   numbers default to project-wide ("project") and can be switched to per node. Conductors never span nodes, so
//   "cross-system cross-references" means project-wide page numbers (node-to-node UART / RS485 links are not modelled).
// Layout: @@SIMIDE_SCHEM_TREE_BEGIN / _END is pure (config, operations, index of one schematic, model + numbering,
//   filter, scopes) and is loaded by tests_js/test_schematic_tree.js; the browser glue follows.
// Main globals: simideNormalizeTreeConfig, simideTreeAddGroup, simideTreeRenameGroup, simideTreeDeleteGroup,
//   simideTreeMoveNode, simideTreeMoveGroup, simideTreeSetOpen, simideTreeSetNumbering, simideIndexNode,
//   simideBuildTreeModel, simideFilterTreeModel, simideTreeScopeNodes (pure); window.simideSchematicIndex,
//   window.simideGetTreeModel, window.simideRenderSchematicTree, window.simideDisplayPageNumber,
//   window.simideDisplayPageInfo, window.simideExportTreePdf, window.simideExportTreeBom (browser).
// Depends on: src/02 (simState, page model), src/03 (getIecDesignatorForPart), src/03f (design check rule + BOM),
//   src/03g (page ops, PDF assembler), src/05 (loadNodeIntoWorkspace), src/06 (plot helpers); runtime only.

    // @@SIMIDE_SCHEM_TREE_BEGIN
    simideEsmPublish("schematic_tree"); // pure core: src/modules/schematic_tree.mjs (P148 CLEAN-4b)
    // @@SIMIDE_SCHEM_TREE_END

    // ========================================================================
    // Browser glue
    // ========================================================================
    (function () {
      if (typeof window === "undefined" || typeof document === "undefined") return;
      const H = v => (typeof simideEscapeHtml === "function" ? simideEscapeHtml(v) : String(v == null ? "" : v).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])));
      const A = v => (typeof simideEscapeAttr === "function" ? simideEscapeAttr(v) : H(v));
      const toast = (m, t) => { if (typeof showToast === "function") showToast(m, t || "info"); };
      const tree = () => simState.projectTree || { nodes: [] };
      const nodesOf = () => (Array.isArray(tree().nodes) ? tree().nodes : []);
      const activeId = () => tree().active_node_id;
      const liveRoot = () => (typeof getRootMainSchematic === "function" && getRootMainSchematic()) || currentSchematic;
      const ui = { query: "" };

      // ---- inactive nodes: parse diagram_content once per content (sub-assemblies attached from sub_files_content)
      const parsed = new Map();
      function parseNodeSchem(n) {
        const src = n.diagram_content;
        if (!src || typeof src !== "string") return null;
        const subs = (n.sub_files_content && typeof n.sub_files_content === "object") ? n.sub_files_content : {};
        const key = src.length + "|" + Object.keys(subs).map(k => k + ":" + String(subs[k]).length).join(",");
        const hit = parsed.get(n.id);
        if (hit && hit.src === src && hit.key === key) return hit.schem;
        let schem = null;
        try { schem = JSON.parse(src); } catch (e) { schem = null; }
        if (schem && Array.isArray(schem.parts)) {
          schem.parts.forEach(p => {
            if (p && p.sub_file && !p.sub_schematic && subs[p.sub_file]) { try { p.sub_schematic = JSON.parse(subs[p.sub_file]); } catch (e) { /* skip */ } }
          });
        } else schem = null;
        parsed.set(n.id, { src, key, schem });
        return schem;
      }
      function schemOfNode(n) { return n.id === activeId() ? liveRoot() : parseNodeSchem(n); }
      const designator = (p, s) => (typeof getIecDesignatorForPart === "function") ? getIecDesignatorForPart(p, s).code : String(p.id);

      // Check counts: active node = full Check run per page; other nodes = design checks (ERC-CON/PWR/DRC/TAG) only.
      function applyCounts(entry, schem, isActive) {
        let byPage = {};
        try {
          if (isActive && typeof simidePageCheckCounts === "function") byPage = simidePageCheckCounts(schem);
          else if (typeof simideDesignCheckRule === "function") {
            const msgs = simideDesignCheckRule({ schematic: schem, isRoot: true }) || [];
            const pageIds = new Map();
            (schem.parts || []).forEach(p => { if (p) pageIds.set(designator(p, schem).toUpperCase(), p.schemPageId || (p.attrs && p.attrs.schemPageId) || (entry.pages[0] && entry.pages[0].id)); });
            msgs.forEach(m => {
              const tag = m.deviceTag ? String(m.deviceTag).toUpperCase() : "";
              let pid = pageIds.get(tag) || (entry.pages[0] && entry.pages[0].id);
              if (!entry.pages.some(pg => pg.id === pid)) pid = entry.pages[0] && entry.pages[0].id;
              if (!pid) return;
              const c = byPage[pid] || (byPage[pid] = { errors: 0, warnings: 0, infos: 0 });
              if (m.severity === "error") c.errors++; else if (m.severity === "warning") c.warnings++; else c.infos++;
            });
          }
        } catch (e) { byPage = {}; }
        let er = 0, wr = 0;
        entry.pages.forEach(pg => { const c = byPage[pg.id]; pg.errors = c ? c.errors : 0; pg.warnings = c ? c.warnings : 0; er += pg.errors; wr += pg.warnings; });
        entry.errors = er; entry.warnings = wr; entry.fullCheck = !!isActive;
      }

      window.simideSchematicIndex = simideBind__("simideSchematicIndex", function (opts) {
        const withCounts = !opts || opts.counts !== false;
        const nodes = nodesOf().map(n => {
          const schem = schemOfNode(n);
          const entry = window.simideIndexNode({ id: n.id, name: n.name, folder: n.folder }, schem, { designator });
          if (schem && withCounts) applyCounts(entry, schem, n.id === activeId());
          return entry;
        });
        return { nodes };
      });

      // ---- config persistence (localStorage + bridge)
      function cfgNow() { return window.simideNormalizeTreeConfig(tree().schematic_tree, nodesOf().map(n => n.id)); }
      let saveTimer = 0;
      function saveCfg(cfg) {
        tree().schematic_tree = cfg;
        if (typeof saveTreeToLocalStorage === "function") saveTreeToLocalStorage();
        clearTimeout(saveTimer);
        saveTimer = setTimeout(() => {
          try {
            fetch(`${simState.bridgeUrl}/sim/tree/save_state`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ schematic_tree: cfg }) }).catch(() => {});
          } catch (e) { /* offline: localStorage keeps it */ }
        }, 150);
      }
      window.simideSaveTreeConfigNow = function () { clearTimeout(saveTimer); const cfg = cfgNow(); tree().schematic_tree = cfg; return fetch(`${simState.bridgeUrl}/sim/tree/save_state`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ schematic_tree: cfg }) }); };

      window.simideGetTreeModel = simideBind__("simideGetTreeModel", function (opts) {
        const index = simideSchematicIndex(opts);
        return window.simideBuildTreeModel(index, tree().schematic_tree);
      });

      // ---- project-wide display numbers (used by src/03g cross-references and src/06 title block)
      let numCache = { sig: "", model: null };
      function numberingModel() {
        const cfg = cfgNow();
        const act = activeId();
        const sig = JSON.stringify(cfg) + "|" + nodesOf().map(n => {
          const s = schemOfNode(n);
          const raw = s && Array.isArray(s.schemPages) && s.schemPages.length ? s.schemPages.map(p => p && (p.id + (p.kind === "toc" && p.tocScope === "project" ? "@P" : "") + (p.kind ? "#" + p.kind : ""))).join(",") : (s ? "page_1" : "-"); // P76: project-level pages
          const subIds = s && Array.isArray(s.parts) ? s.parts.filter(p => p && p.sub_schematic && Array.isArray(p.sub_schematic.parts)).map(p => p.id + "(" + ((p.sub_schematic.schemPages || []).length || 1) + ")").join(",") : "";
          return n.id + ":" + raw + "/" + subIds;
        }).join(";");
        if (numCache.sig === sig && numCache.model) return numCache.model;
        const index = { nodes: nodesOf().map(n => {
          const s = schemOfNode(n);
          const pages = s && Array.isArray(s.parts) ? ((Array.isArray(s.schemPages) && s.schemPages.length) ? s.schemPages.map((p, i) => Object.assign({ id: String((p && p.id) || `page_${i + 1}`), title: "", desc: "", devices: 0, tags: [] }, (p && p.kind === "toc" && p.tocScope === "project") ? { project: true } : {}, ["iolist", "terminals", "cables", "partslist"].indexOf(p && p.kind) >= 0 ? { back: true } : {})) : [{ id: "page_1", title: "", desc: "", devices: 0, tags: [] }]) : [];
          const subs = s && Array.isArray(s.parts) ? s.parts.filter(p => p && p.sub_schematic && Array.isArray(p.sub_schematic.parts)).map(p => ({ id: String(p.id), title: String(p.label || p.id), file: String(p.sub_file || ""), devices: p.sub_schematic.parts.length, connections: (p.sub_schematic.connections || []).length,
            pages: (Array.isArray(p.sub_schematic.schemPages) && p.sub_schematic.schemPages.length ? p.sub_schematic.schemPages : [{ id: "page_1" }]).map(pg => ({ id: String(pg.id) })) })) : [];
          return { id: n.id, name: n.name, folder: n.folder, hasDiagram: pages.length > 0, pages, subs, devices: 0, connections: 0, errors: null, warnings: null };
        }) };
        void act;
        numCache = { sig, model: window.simideBuildTreeModel(index, cfg) };
        return numCache.model;
      }
      // Number to print for a page of schem: project-wide for the active node's root schematic in "project" mode.
      // Request 56: key of a page in the numbering model — root page or a page of the open sub-assembly
      function pageKey(schem, pageId) {
        if (schem === liveRoot()) return `${activeId()}|${pageId}`;
        const root = liveRoot();
        const host = root && Array.isArray(root.parts) ? root.parts.find(p => p && p.sub_schematic === schem) : null;
        return host ? `${activeId()}|sub:${host.id}|${pageId}` : null;
      }
      window.simideDisplayPageNumber = simideBind__("simideDisplayPageNumber", function (schem, pageId, localNum) {
        try {
          const k = pageKey(schem, pageId);
          if (!k) return localNum;
          const e = numberingModel().numbers[k];
          return e ? e.num : localNum;
        } catch (err) { return localNum; }
      });
      // { num, total } of a root page for the frame label / title block
      window.simideDisplayPageInfo = simideBind__("simideDisplayPageInfo", function (schem, pg, localTotal) {
        try {
          const k = pageKey(schem, pg.id);
          if (k) {
            const m = numberingModel(), e = m.numbers[k];
            if (e) return m.mode === "project" ? { num: e.num, total: m.totalPages } : { num: e.local, total: Object.keys(m.numbers).filter(x => x.indexOf(`${activeId()}|`) === 0).length };
          }
        } catch (err) { /* fall back to local numbers */ }
        return { num: pg.num, total: localTotal };
      });

      // ---- navigation
      async function openPage(nodeId, pageId) {
        const sw = nodeId !== activeId();
        if (sw && typeof syncDiagramJsonTextFromSchematic === "function") syncDiagramJsonTextFromSchematic();
        if (sw || simState.activeSubAssemblyId) loadNodeIntoWorkspace(nodeId, true);
        if (pageId && typeof setActiveSchemPageId === "function") setActiveSchemPageId(pageId, currentSchematic, true);
      }
      window.simideOpenTreePage = openPage;
      function openSub(nodeId, subId) {
        if (nodeId !== activeId()) { if (typeof syncDiagramJsonTextFromSchematic === "function") syncDiagramJsonTextFromSchematic(); loadNodeIntoWorkspace(nodeId, true); }
        if (typeof handleTreeSubAssemblyClick === "function") handleTreeSubAssemblyClick(nodeId, subId);
      }

      // ---- rendering
      const btn = "px-1 py-0 rounded bg-slate-800 hover:bg-slate-700 text-[9px] text-slate-300 cursor-pointer shrink-0";
      function badge(e, w, full) {
        if (!(e || w)) return "";
        return `<span class="${e ? "text-rose-300" : "text-amber-300"} text-[9px] shrink-0" title="${full ? "Check run messages" : "Design check messages (open the node for the full Check run)"}">${e ? e + "E" : ""}${e && w ? " " : ""}${w ? w + "W" : ""}</span>`;
      }
      function pageRow(pg, activePage, isActiveNode, totalInNode) {
        const on = isActiveNode && pg.id === activePage;
        return `<div data-stree-row="page" data-stree-node="${A(pg.nodeId)}" data-stree-page="${A(pg.id)}" class="flex items-center gap-1 px-1 py-0.5 rounded cursor-pointer text-[10px] mono ${on ? "bg-amber-500/20 text-amber-200" : "hover:bg-slate-800 text-slate-300"}" style="padding-left:34px" title="${A(pg.desc || pg.title)}">
          <span class="px-1 rounded bg-amber-500/20 text-amber-200 text-[9px] shrink-0">P.${H(pg.num)}</span>
          <span class="truncate flex-1 min-w-0">${H(pg.title)}</span>
          ${badge(pg.errors, pg.warnings, isActiveNode)}
          <span class="text-slate-500 text-[9px] shrink-0">${H(pg.devices)}</span>
          <button type="button" data-stree-action="page-menu" data-stree-node="${A(pg.nodeId)}" data-stree-page="${A(pg.id)}" data-stree-local="${H(pg.local)}" data-stree-total="${H(totalInNode || 1)}" class="${btn}" title="Page actions: move up/down, duplicate, description, rename, delete, add viewport, paper size, PDF, print">⋮</button>
        </div>`;
      }
      function nodeRow(n, pad, isActiveNode, activePage) {
        const key = n.id;
        const subRows = n.subs.map(s => `<div data-stree-row="sub" data-stree-node="${A(n.id)}" data-stree-sub="${A(s.id)}" class="flex items-center gap-1 px-1 py-0.5 rounded cursor-pointer text-[10px] mono hover:bg-slate-800 text-slate-400" style="padding-left:34px" title="Sub-assembly ${A(s.file)}">
            ${s.num ? `<span class="px-1 rounded bg-amber-500/15 text-amber-300 text-[9px] shrink-0">P.${H(s.num)}</span>` : ""}<span class="px-1 rounded bg-purple-500/20 text-purple-300 text-[9px] shrink-0">SUB</span><span class="truncate flex-1 min-w-0">${H(s.title)}</span><span class="text-slate-500 text-[9px] shrink-0">${H(s.devices)}</span></div>`).join("");
        return `<div data-stree-row="node-wrap">
          <div data-stree-row="node" data-stree-node="${A(n.id)}" data-stree-drag="node:${A(n.id)}" data-stree-drop="node:${A(n.id)}" draggable="true" class="flex items-center gap-1 px-1 py-0.5 rounded cursor-pointer text-[10px] mono ${isActiveNode ? "bg-cyan-500/15 text-cyan-200" : "hover:bg-slate-800 text-slate-200"}" style="padding-left:${pad}px">
            <button type="button" data-stree-action="toggle" data-stree-key="${A(key)}" class="${btn}" title="Expand / collapse">${n.open ? "▾" : "▸"}</button>
            <span class="px-1 rounded bg-cyan-500/20 text-cyan-200 text-[9px] shrink-0">SYSTEM</span>
            <span class="truncate flex-1 min-w-0 font-semibold" title="${A(n.folder)}">${H(n.name)}</span>
            ${badge(n.errors, n.warnings, !!isActiveNode)}
            <span class="text-slate-500 text-[9px] shrink-0">${n.hasDiagram ? (n.pageCount !== undefined ? n.pageCount : n.pages.length) + "P·" + n.devices + "d" : "no schematic"}</span>
            ${n.hasDiagram ? `<button type="button" data-stree-action="pdf" data-stree-scope="node:${A(n.id)}" class="${btn}" title="PDF of this system (all pages)">PDF</button><button type="button" data-stree-action="bom" data-stree-scope="node:${A(n.id)}" class="${btn}" title="BOM (CSV) of this node">BOM</button>` : ""}
          </div>
          ${n.open ? (n.hasDiagram ? `<div data-stree-row="wiring" data-stree-node="${A(n.id)}" class="flex items-center gap-1 px-1 py-0.5 rounded cursor-pointer text-[10px] mono hover:bg-slate-800 text-slate-300" style="padding-left:34px" title="Physical wiring layout of this node (shown on pages through viewports)"><span class="px-1 rounded bg-cyan-500/20 text-cyan-200 text-[9px] shrink-0">WIRING</span><span class="truncate flex-1 min-w-0">Wiring (physical layout)</span></div>` : "") + n.pages.filter(pg => !pg.back).map(pg => pageRow(pg, activePage, isActiveNode, n.pageCount !== undefined ? n.pageCount : n.pages.length)).join("") + subRows + n.pages.filter(pg => pg.back).map(pg => pageRow(pg, activePage, isActiveNode, n.pageCount !== undefined ? n.pageCount : n.pages.length)).join("") : ""}
        </div>`;
      }
      // Request 72: project-level documents (Whole-project table of contents) above every system
      function projectDocsRow(r, activeNode, activePage) {
        return `<div data-stree-row="project-docs">
          <div class="flex items-center gap-1 px-1 py-0.5 rounded text-[10px] mono bg-slate-800/60 text-slate-200">
            <span class="px-1 rounded bg-amber-500/25 text-amber-200 text-[9px] shrink-0">PROJECT</span>
            <span class="truncate flex-1 min-w-0 font-bold">Project documents</span>
          </div>
          ${r.pages.map(pg => `<div style="padding-left:12px">${pageRow(pg, activePage, pg.nodeId === activeNode, r.pages.length)}</div>`).join("")}
        </div>`;
      }
      function groupRow(g, activeNode, activePage) {
        const e = g.counts.errors, w = g.counts.warnings;
        return `<div data-stree-row="group-wrap">
          <div data-stree-row="group" data-stree-group="${A(g.id)}" data-stree-drag="group:${A(g.id)}" data-stree-drop="group:${A(g.id)}" draggable="true" class="flex items-center gap-1 px-1 py-0.5 rounded cursor-pointer text-[10px] mono bg-slate-900 border border-slate-800 text-emerald-200" style="margin-top:2px">
            <button type="button" data-stree-action="toggle" data-stree-key="grp:${A(g.id)}" class="${btn}" title="Expand / collapse">${g.open ? "▾" : "▸"}</button>
            <span class="px-1 rounded bg-emerald-500/20 text-emerald-200 text-[9px] shrink-0">GRP</span>
            <span class="truncate flex-1 min-w-0 font-bold">${H(g.name)}</span>
            ${badge(e, w, false)}
            <span class="text-slate-500 text-[9px] shrink-0">${g.counts.nodes}N·${g.counts.pages}P</span>
            <button type="button" data-stree-action="rename-group" data-stree-group="${A(g.id)}" class="${btn}" title="Rename group">Ren</button>
            <button type="button" data-stree-action="delete-group" data-stree-group="${A(g.id)}" class="${btn}" title="Ungroup (nodes are kept)">Del</button>
            <button type="button" data-stree-action="pdf" data-stree-scope="group:${A(g.id)}" class="${btn}" title="PDF of every page in this group, bookmarks follow the tree">PDF</button>
            <button type="button" data-stree-action="bom" data-stree-scope="group:${A(g.id)}" class="${btn}" title="BOM (CSV) of this group">BOM</button>
          </div>
          ${g.open ? (g.children.length ? g.children.map(n => nodeRow(n, 16, n.id === activeNode, activePage)).join("") : `<div class="text-[9px] text-slate-500 italic" style="padding-left:24px">Empty group — drag nodes here</div>`) : ""}
        </div>`;
      }
      function renderBody(host) {
        let model = simideGetTreeModel();
        const full = model;
        if (ui.query) model = window.simideFilterTreeModel(model, ui.query);
        const act = activeId();
        const actPage = (typeof getActiveSchemPageId === "function" && simState.activeSubAssemblyId == null) ? getActiveSchemPageId(liveRoot()) : null;
        const body = model.roots.length
          ? model.roots.map(r => r.kind === "group" ? groupRow(r, act, actPage) : (r.kind === "project-docs" ? projectDocsRow(r, act, actPage) : nodeRow(r, 4, r.id === act, actPage))).join("")
          : `<div class="text-[10px] text-slate-500 italic px-1 py-2">${ui.query ? "Nothing matches “" + H(ui.query) + "”." : "No nodes in this project."}</div>`;
        host.innerHTML = `<div data-stree-drop="root" data-stree-body="1" class="space-y-1">${body}</div>
          <div class="text-[9px] text-slate-500 mono px-1 pt-1">${full.nodeOrder.length} nodes · ${full.totalPages} pages · numbering: ${full.mode === "project" ? "continuous" : "per system"}${ui.query ? ` · ${model.hits} hit(s)` : ""}</div>`;
        return full;
      }
      window.simideRenderSchematicTree = simideBind__("simideRenderSchematicTree", function (hostId) {
        const host = document.getElementById(hostId || "schematicTreeHost");
        if (!host) return null;
        const cfg = cfgNow();
        if (!host.querySelector("[data-stree-toolbar]")) {
          host.innerHTML = `<div data-stree-toolbar="1" class="flex flex-wrap items-center gap-1 pb-1">
              <input id="schemTreeSearch" type="text" placeholder="Search page, system, device tag…" value="${A(ui.query)}" class="flex-1 min-w-0 bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-[10px] mono text-slate-200" style="user-select:text;-webkit-user-select:text">
              <button type="button" data-stree-action="add-group" class="${btn}" title="New group (drop nodes into it)">+ Group</button>
              <button type="button" data-stree-action="expand-all" class="${btn}" title="Expand everything">Expand</button>
              <button type="button" data-stree-action="collapse-all" class="${btn}" title="Collapse everything">Collapse</button>
              <button type="button" data-stree-action="numbering" id="schemTreeNumbering" class="${btn}" title="Page numbering (EPLAN): Continuous (1..N across project) or Per System (reset per =System)"></button>
              <button type="button" data-stree-action="export-menu" id="schemTreeExportBtn" class="${btn}" title="Export PDF or BOM (This Page, Active System, or Whole Project)">Export ▾</button>
            </div><div data-stree-content="1"></div>`;
        }
        const num = host.querySelector("#schemTreeNumbering");
        if (num) num.textContent = cfg.page_numbering === "project" ? "No.: Continuous" : "No.: Per System";
        return renderBody(host.querySelector("[data-stree-content]"));
      });
      function rerender() {
        if (typeof renderProjectSchematicSubTab === "function") renderProjectSchematicSubTab();
        else simideRenderSchematicTree();
      }
      function setCfg(next) { saveCfg(next); numCache.sig = ""; rerender(); }
      // Request 77: page numbering set from outside the tree (ToC mode pairs with it): "project" | "node" (per system)
      window.simideSetPageNumbering = simideBind__("simideSetPageNumbering", function (mode) { const cfg = cfgNow(); const want = mode === "project" ? "project" : "node"; if (cfg.page_numbering !== want) setCfg(window.simideTreeSetNumbering(cfg, want)); return want; });
      window.simidePageNumberingMode = function () { return cfgNow().page_numbering; };

      // ---- exports (T3)
      const scopeFrom = s => { const m = String(s || "project").split(":"); return m[0] === "project" ? { type: "project" } : { type: m[0], id: m.slice(1).join(":") }; };
      window.simideExportTreePdf = simideBind__("simideExportTreePdf", async function (scope, options) {
        const o = options || {};
        if (typeof simidePlotActiveNodePages !== "function") { toast("PDF export is not available.", "error"); return null; }
        const model = simideGetTreeModel({ counts: false });
        const wanted = window.simideTreeScopeNodes(model, scopeFrom(typeof scope === "string" ? scope : scope && (scope.type === "project" ? "project" : scope.type + ":" + scope.id)));
        const withPages = wanted.filter(id => { const n = nodesOf().find(x => x.id === id); return n && schemOfNode(n); });
        if (!withPages.length) { toast("No schematic pages in this selection.", "warning"); return null; }
        const origNode = activeId();
        const origPage = (typeof getActiveSchemPageId === "function" && simState.activeSubAssemblyId == null) ? getActiveSchemPageId(liveRoot()) : null;
        const origView = simState.canvasViewMode, origSpace = simState.canvasSpaceMode;
        if (typeof syncDiagramJsonTextFromSchematic === "function") syncDiagramJsonTextFromSchematic();
        const entries = [];
        const notes = [];
        try {
          for (const id of withPages) {
            if (id !== activeId() || simState.activeSubAssemblyId) loadNodeIntoWorkspace(id, false);
            // page sheets by default (no layout needed, Request 30); options.via === "layout" plots through each node's layout
            const viaLayout = o.via === "layout";
            const lay = (viaLayout && getActiveCadLayout) ? getActiveCadLayout() : null;
            if (viaLayout && !lay) { notes.push(`${id}: no Paper Layout`); continue; }
            const path = window.simideTreePathOfNode(model, id);
            simidePlotActiveNodePages(lay, { via: o.via, plotStyle: o.plotStyle }).forEach(p => entries.push(Object.assign(p, { path })));
            // Request 56: sub-assembly pages follow their node's pages (same numbering as the tree)
            if (!viaLayout && typeof simidePlotPageSheets === "function") {
              (liveRoot().parts || []).filter(p => p && p.sub_schematic && Array.isArray(p.sub_schematic.parts)).forEach(host => {
                if (typeof simideNameSubAssemblyPages === "function") simideNameSubAssemblyPages(host);
                simidePlotPageSheets([], { plotStyle: o.plotStyle, schematic: host.sub_schematic }).forEach(p => entries.push(Object.assign(p, { path: path.concat([String(host.label || host.id)]) })));
              });
            }
          }
        } finally {
          if (activeId() !== origNode || simState.activeSubAssemblyId) loadNodeIntoWorkspace(origNode, false);
          if (origPage && typeof setActiveSchemPageId === "function") setActiveSchemPageId(origPage, currentSchematic, origView === "schematic");
          simState.canvasViewMode = origView;
          if (origSpace && origSpace !== simState.canvasSpaceMode && typeof switchCanvasSpaceMode === "function") switchCanvasSpaceMode(origSpace);
          if (typeof renderSchematicCanvas === "function") renderSchematicCanvas();
        }
        if (!entries.length) { toast("Nothing to plot" + (notes.length ? " (" + notes.join("; ") + ")" : "") + ".", "warning"); return null; }
        // Request 68 (BENCH-2): table of contents in front of the pages (options.toc === false: none)
        const hasTocPage = (((liveRoot() || {}).schemPages) || []).some(p => p && p.kind === "toc");
        const toc = (o.toc !== false && !hasTocPage && entries.length > 1 && typeof simideTocPdfPages === "function")
          ? simideTocPdfPages(entries, { title: "Table of contents", subtitle: String((simideGetProjectTitleBlock && simideGetProjectTitleBlock().project) || "") }) : [];
        const bytes = window.simidePdfAssemble(toc.concat(entries), { outline: true });
        const info = { pages: entries.length, tocPages: toc.length, nodes: withPages.length, paths: toc.concat(entries).map(e => (e.path || []).concat([e.title]).join(" > ")), notes };
        if (o.save === false) return Object.assign({ bytes }, info);
        const lay = getActiveCadLayout();
        const tag = scopeFrom(typeof scope === "string" ? scope : "project");
        const name = `SimIDE_${tag.type === "project" ? "project" : tag.id}_${entries.length}_pages.pdf`.replace(/[^A-Za-z0-9_.\-]/g, "_");
        const meta = await simideSavePdfBytes(bytes, name, lay || {}, Object.assign({}, o, { pages: entries.length }));
        if (notes.length) toast("Skipped: " + notes.join("; "), "warning");
        return meta ? Object.assign({ meta }, info) : null;
      });
      window.simideExportTreeBom = simideBind__("simideExportTreeBom", async function (scope, options) {
        const o = options || {};
        const model = simideGetTreeModel({ counts: false });
        const ids = window.simideTreeScopeNodes(model, scopeFrom(typeof scope === "string" ? scope : "project"));
        const pages = [];
        const used = [];
        ids.forEach(id => {
          const n = nodesOf().find(x => x.id === id);
          const schem = n && schemOfNode(n);
          if (!schem) return;
          const d = simideCollectDesign({ schematic: schem, title: n.name });
          if (!d) return;
          used.push(n.name);
          d.pages.forEach(pg => pages.push({ netlist: pg.netlist, assembly: [n.name, pg.assembly].filter(Boolean).join(" / ") }));
        });
        if (!pages.length) { toast("No devices in this selection.", "warning"); return null; }
        const text = window.simideDesignBomCsv(pages);
        const sc = scopeFrom(typeof scope === "string" ? scope : "project");
        const filename = `SimIDE_${sc.type === "project" ? "project" : sc.id}_BOM_${new Date().toISOString().slice(0, 10)}.csv`.replace(/[^A-Za-z0-9_.\-]/g, "_");
        const result = { filename, text, nodes: used.length, rows: window.simideDesignBomRows(pages).length };
        if (o.save === false) return result;
        const where = await simideSaveTextExport(filename, text, "text/csv;charset=utf-8");
        result.saved = where.saved; result.path = where.rel;
        toast(where.saved ? `BOM saved to ${where.rel} (${used.length} node(s), ${result.rows} rows)` : `BOM downloaded: ${filename}`, "success");
        return result;
      });

      // ---- three-dots (⋮) page action menu (all Page Navigator options in Schematic Tree)
      function closePageActionMenu() {
        document.getElementById("simideStreePageMenu")?.remove();
      }
      function pageSheetMeta(nodeId, pageId) {
        const n = nodesOf().find(x => x.id === nodeId);
        const schem = n ? schemOfNode(n) : null;
        const pg = schem && Array.isArray(schem.schemPages) ? schem.schemPages.find(x => x && x.id === pageId) : null;
        const cur = (pg && pg.sheet && typeof window.simideNormalizeSheetFormat === "function") ? window.simideNormalizeSheetFormat(pg.sheet) : null;
        const val = !cur ? "default" : (cur.size === "custom" ? "custom" : cur.size + "|" + cur.orientation);
        let wiringCount = 0;
        if (schem && Array.isArray(schem.parts)) {
          if (typeof getWiringDerivedPartsOnPage === "function") {
            wiringCount = getWiringDerivedPartsOnPage(pageId, schem).length;
          } else {
            const firstId = (Array.isArray(schem.schemPages) && schem.schemPages[0] && schem.schemPages[0].id) || "page_1";
            wiringCount = schem.parts.filter(p => p && ((p.schemPageId || (p.attrs && p.attrs.schemPageId) || firstId) === pageId)).length;
          }
        }
        return { cur, val, wiringCount };
      }
      function openPageActionMenu(anchorEl, nodeId, pageId, localNum, totalPages) {
        const existing = document.getElementById("simideStreePageMenu");
        if (existing && existing.getAttribute("data-node") === nodeId && existing.getAttribute("data-page") === pageId) {
          existing.remove();
          return null;
        }
        closePageActionMenu();
        const { cur, val, wiringCount } = pageSheetMeta(nodeId, pageId);
        const opts = [["default", "Default"]].concat(["A4", "A3", "A2", "A1", "A0"].flatMap(sz => [[sz + "|landscape", sz], [sz + "|portrait", sz + " ⟂"]])).concat([["custom", "Custom…"]]);
        const itemCss = "width:100%;text-align:left;padding:5px 8px;border:none;border-radius:4px;background:transparent;color:#e2e8f0;font:10.5px monospace;cursor:pointer;display:flex;align-items:center;gap:6px";
        const disCss = "width:100%;text-align:left;padding:5px 8px;border:none;border-radius:4px;background:transparent;color:#475569;font:10.5px monospace;cursor:not-allowed;display:flex;align-items:center;gap:6px";
        const menu = document.createElement("div");
        menu.id = "simideStreePageMenu";
        menu.setAttribute("data-node", nodeId);
        menu.setAttribute("data-page", pageId);
        menu.setAttribute("style", "position:fixed;z-index:99995;min-width:210px;background:#0f172a;border:1px solid #38bdf8;border-radius:8px;padding:4px;box-shadow:0 12px 32px rgba(0,0,0,.65);display:flex;flex-direction:column;gap:1px;font:10.5px monospace");
        menu.classList.add("simide-pop"); // P91 EPLAN-style popover frame
        const canUp = localNum > 1;
        const canDown = localNum < totalPages;
        const canDel = totalPages > 1 && wiringCount === 0;
        const delTitle = totalPages <= 1
          ? "At least one schematic page is required"
          : (wiringCount > 0 ? `Cannot delete: page contains ${wiringCount} schematic device(s) derived from Wiring (move or delete them first)` : "Delete page (empty or contains only a viewport)");
        menu.innerHTML = `
          <button type="button" data-stree-page-cmd="up"${canUp ? "" : " disabled"} style="${canUp ? itemCss : disCss}">▲ Move page up</button>
          <button type="button" data-stree-page-cmd="down"${canDown ? "" : " disabled"} style="${canDown ? itemCss : disCss}">▼ Move page down</button>
          <button type="button" data-stree-page-cmd="duplicate" style="${itemCss}">⧉ Duplicate page</button>
          <button type="button" data-stree-page-cmd="desc" style="${itemCss}">≡ Page description</button>
          <button type="button" data-stree-page-cmd="rename" style="${itemCss};color:#fcd34d">✏️ Rename page</button>
          <button type="button" data-stree-page-cmd="delete"${canDel ? "" : " disabled"} title="${A(delTitle)}" style="${canDel ? itemCss + ";color:#fda4af" : disCss}">🗑️ Delete page</button>
          <div style="border-top:1px solid #1e293b;margin:3px 0"></div>
          <button type="button" data-stree-page-cmd="add-viewport" style="${itemCss};color:#38bdf8">🖼️ + Add viewport</button>
          <label style="padding:4px 8px;display:flex;align-items:center;justify-content:space-between;gap:6px;color:#94a3b8;font:10px monospace">
            <span>📐 Paper size</span>
            <select data-stree-page-sheet="1" style="background:#020617;border:1px solid #334155;border-radius:4px;color:#e2e8f0;font:10px monospace;padding:2px 4px">
              ${opts.map(([v, l]) => `<option value="${v}"${v === val ? " selected" : ""}>${l}${v === "custom" && cur && cur.size === "custom" ? " " + Math.round(cur.w_mm) + "x" + Math.round(cur.h_mm) : ""}</option>`).join("")}
            </select>
          </label>
          <div style="border-top:1px solid #1e293b;margin:3px 0"></div>
          <button type="button" data-stree-page-cmd="pdf" style="${itemCss};color:#7dd3fc">📄 Export to PDF</button>
          <button type="button" data-stree-page-cmd="print" style="${itemCss};color:#86efac">🖨️ Print</button>
        `;
        document.body.appendChild(menu);
        const rect = anchorEl.getBoundingClientRect();
        const mw = menu.offsetWidth || 215, mh = menu.offsetHeight || 290;
        const left = Math.max(8, Math.min(window.innerWidth - mw - 8, rect.right - mw));
        const top = (rect.bottom + mh + 8 <= window.innerHeight) ? rect.bottom + 4 : Math.max(8, rect.top - mh - 4);
        menu.style.left = Math.round(left) + "px";
        menu.style.top = Math.round(top) + "px";
        menu.addEventListener("mouseover", ev => {
          const b = ev.target.closest && ev.target.closest("[data-stree-page-cmd]");
          if (b && !b.disabled) b.style.background = "#1e293b";
        });
        menu.addEventListener("mouseout", ev => {
          const b = ev.target.closest && ev.target.closest("[data-stree-page-cmd]");
          if (b) b.style.background = "transparent";
        });
        return menu;
      }
      async function runTreePageCmd(nodeId, pageId, cmd, extraVal) {
        if (nodeId !== activeId() || simState.activeSubAssemblyId) {
          await openPage(nodeId, pageId);
        }
        if (cmd === "up" && typeof simideMovePage === "function") simideMovePage(pageId, -1);
        else if (cmd === "down" && typeof simideMovePage === "function") simideMovePage(pageId, 1);
        else if (cmd === "duplicate" && typeof simideDuplicatePage === "function") simideDuplicatePage(pageId);
        else if (cmd === "desc" && typeof simideEditPageDescription === "function") simideEditPageDescription(pageId);
        else if (cmd === "rename" && typeof handleRenameSchematicPageFromSidebar === "function") handleRenameSchematicPageFromSidebar(pageId);
        else if (cmd === "delete" && typeof deleteSchematicPage === "function") deleteSchematicPage(pageId);
        else if (cmd === "add-viewport") {
          if (typeof setActiveSchemPageId === "function") setActiveSchemPageId(pageId, currentSchematic, true);
          if (typeof simideAddViewport === "function") simideAddViewport();
        }
        else if (cmd === "sheet" && typeof simideOnPageSheetSelect === "function") simideOnPageSheetSelect(pageId, extraVal);
        else if (cmd === "pdf" && typeof simideExportPagePdf === "function") await simideExportPagePdf(pageId);
        else if (cmd === "print" && typeof simidePrintPages === "function") simidePrintPages([pageId]);
      }
      document.addEventListener("click", async ev => {
        const cmdBtn = ev.target && ev.target.closest ? ev.target.closest("#simideStreePageMenu [data-stree-page-cmd]") : null;
        if (cmdBtn) {
          ev.stopPropagation();
          if (cmdBtn.disabled) return;
          const menu = document.getElementById("simideStreePageMenu");
          const nodeId = menu && menu.getAttribute("data-node");
          const pageId = menu && menu.getAttribute("data-page");
          const cmd = cmdBtn.getAttribute("data-stree-page-cmd");
          closePageActionMenu();
          try { await runTreePageCmd(nodeId, pageId, cmd); } catch (err) { toast(`Page action: ${(err && err.message) || err}`, "error"); }
          return;
        }
        if (document.getElementById("simideStreePageMenu") && !(ev.target && ev.target.closest && (ev.target.closest("#simideStreePageMenu") || ev.target.closest('[data-stree-action="page-menu"]')))) {
          closePageActionMenu();
        }
      });
      document.addEventListener("change", async ev => {
        const sel = ev.target && ev.target.closest ? ev.target.closest("#simideStreePageMenu [data-stree-page-sheet]") : null;
        if (!sel) return;
        ev.stopPropagation();
        const menu = document.getElementById("simideStreePageMenu");
        const nodeId = menu && menu.getAttribute("data-node");
        const pageId = menu && menu.getAttribute("data-page");
        const val = sel.value;
        closePageActionMenu();
        try { await runTreePageCmd(nodeId, pageId, "sheet", val); } catch (err) { toast(`Paper size: ${(err && err.message) || err}`, "error"); }
      });
      // ---- UX-4b: Unified Export popover menu (This Page / Active System / Whole Project)
      function closeExportMenu() {
        const prev = document.getElementById("simideStreeExportMenu");
        if (prev) prev.remove();
      }
      function openExportMenu(anchorEl) {
        if (document.getElementById("simideStreeExportMenu")) { closeExportMenu(); return null; }
        closePageActionMenu();
        const actNodeId = activeId();
        const actNode = nodesOf().find(n => n && n.id === actNodeId);
        const sysLabel = (actNode && (actNode.name || actNode.label || actNode.id)) || actNodeId || "Active System"; // systems carry `name` (P86 review fix)
        const rootSchem = (typeof getRootMainSchematic === "function") ? getRootMainSchematic() : (typeof currentSchematic !== "undefined" ? currentSchematic : null);
        const activePgId = (rootSchem && typeof getActiveSchemPageId === "function") ? getActiveSchemPageId(rootSchem) : null;
        const activePgObj = (rootSchem && Array.isArray(rootSchem.schemPages)) ? rootSchem.schemPages.find(p => p && p.id === activePgId) : null;
        // P86 review fix: the page number shown is the display number (continuous / per system), as in the title block
        const pgNum = activePgObj ? ((typeof simideDisplayPageNumber === "function") ? simideDisplayPageNumber(rootSchem, activePgObj.id, activePgObj.num || 1) : (activePgObj.num || 1)) : 1;
        const pgTag = activePgObj ? `P.${pgNum}${activePgObj.title ? " — " + String(activePgObj.title).slice(0, 26) : ""}` : "Current Page";
        const itemCss = "width:100%;text-align:left;padding:5px 8px;border:0;background:transparent;color:#e2e8f0;font:10.5px monospace;border-radius:4px;cursor:pointer;display:flex;align-items:center;gap:6px;white-space:nowrap";
        const hdrCss = "padding:4px 8px 2px;font:9px monospace;font-weight:700;letter-spacing:0.05em;color:#64748b;text-transform:uppercase;display:flex;align-items:center;justify-content:space-between;gap:8px";
        const menu = document.createElement("div");
        menu.id = "simideStreeExportMenu";
        menu.setAttribute("role", "menu");
        menu.setAttribute("style", "position:fixed;z-index:99996;min-width:230px;background:#0f172a;border:1px solid #38bdf8;border-radius:8px;padding:4px;box-shadow:0 12px 32px rgba(0,0,0,.65);display:flex;flex-direction:column;gap:1px;font:10.5px monospace");
        menu.classList.add("simide-pop"); // P91 EPLAN-style popover frame
        menu.innerHTML = `
          <div style="${hdrCss}"><span>This Page</span><span style="color:#fcd34d;font-weight:600;max-width:130px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${A(pgTag)}">${H(pgTag)}</span></div>
          <button type="button" role="menuitem" data-stree-export-cmd="pdf-page" style="${itemCss};color:#7dd3fc">📄 PDF — This Page</button>
          <div style="border-top:1px solid #1e293b;margin:3px 0"></div>
          <div style="${hdrCss}"><span>Active System</span><span style="color:#38bdf8;font-weight:600;max-width:120px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${A(sysLabel)}">=${H(sysLabel)}</span></div>
          <button type="button" role="menuitem" data-stree-export-cmd="pdf-system" style="${itemCss};color:#7dd3fc">📄 PDF — Active System</button>
          <button type="button" role="menuitem" data-stree-export-cmd="bom-system" style="${itemCss};color:#86efac">📊 BOM (CSV) — Active System</button>
          <div style="border-top:1px solid #1e293b;margin:3px 0"></div>
          <div style="${hdrCss}"><span>Whole Project</span></div>
          <button type="button" role="menuitem" data-stree-export-cmd="pdf-project" style="${itemCss};color:#7dd3fc">📄 PDF — Whole Project</button>
          <button type="button" role="menuitem" data-stree-export-cmd="bom-project" style="${itemCss};color:#86efac">📊 BOM (CSV) — Whole Project</button>
        `;
        document.body.appendChild(menu);
        const rect = anchorEl && anchorEl.getBoundingClientRect ? anchorEl.getBoundingClientRect() : { left: 16, right: 250, top: 60, bottom: 84 };
        const mw = menu.offsetWidth || 240, mh = menu.offsetHeight || 220;
        const left = Math.max(8, Math.min(window.innerWidth - mw - 8, rect.left));
        const top = (rect.bottom + mh + 8 <= window.innerHeight) ? rect.bottom + 4 : Math.max(8, rect.top - mh - 4);
        menu.style.left = Math.round(left) + "px";
        menu.style.top = Math.round(top) + "px";
        menu.addEventListener("mouseover", ev => {
          const b = ev.target.closest && ev.target.closest("[data-stree-export-cmd]");
          if (b) b.style.background = "#1e293b";
        });
        menu.addEventListener("mouseout", ev => {
          const b = ev.target.closest && ev.target.closest("[data-stree-export-cmd]");
          if (b) b.style.background = "transparent";
        });
        return menu;
      }
      window.simideOpenExportPopover = openExportMenu;
      window.simideCloseExportPopover = closeExportMenu;
      async function runExportMenuCmd(cmd) {
        const actNodeId = activeId();
        const rootSchem = (typeof getRootMainSchematic === "function") ? getRootMainSchematic() : (typeof currentSchematic !== "undefined" ? currentSchematic : null);
        const activePgId = (rootSchem && typeof getActiveSchemPageId === "function") ? getActiveSchemPageId(rootSchem) : null;
        if (cmd === "pdf-page") {
          if (typeof simideExportPagePdf === "function") await simideExportPagePdf(activePgId);
        } else if (cmd === "pdf-system") {
          if (actNodeId && typeof simideExportTreePdf === "function") await simideExportTreePdf("node:" + actNodeId);
          else if (typeof simideExportAllPagesPdf === "function") await simideExportAllPagesPdf();
        } else if (cmd === "bom-system") {
          if (actNodeId && typeof simideExportTreeBom === "function") await simideExportTreeBom("node:" + actNodeId);
        } else if (cmd === "pdf-project") {
          if (typeof simideExportTreePdf === "function") await simideExportTreePdf("project");
        } else if (cmd === "bom-project") {
          if (typeof simideExportTreeBom === "function") await simideExportTreeBom("project");
        }
      }
      document.addEventListener("click", async ev => {
        const expBtn = ev.target && ev.target.closest ? ev.target.closest("#simideStreeExportMenu [data-stree-export-cmd]") : null;
        if (expBtn) {
          ev.stopPropagation();
          const cmd = expBtn.getAttribute("data-stree-export-cmd");
          closeExportMenu();
          try { await runExportMenuCmd(cmd); } catch (err) { toast(`Export: ${(err && err.message) || err}`, "error"); }
          return;
        }
        if (document.getElementById("simideStreeExportMenu") && !(ev.target && ev.target.closest && (ev.target.closest("#simideStreeExportMenu") || ev.target.closest('[data-stree-action="export-menu"]')))) {
          closeExportMenu();
        }
      });
      window.addEventListener("keydown", ev => {
        if (ev.key === "Escape") {
          if (document.getElementById("simideStreePageMenu")) closePageActionMenu();
          if (document.getElementById("simideStreeExportMenu")) closeExportMenu();
        }
      });

      // ---- events (delegated; no inline handlers)
      let dragKey = null;
      document.addEventListener("click", async ev => {
        const t = ev.target && ev.target.closest ? ev.target.closest("[data-stree-action],[data-stree-row]") : null;
        if (!t || !t.closest("#schematicTreeHost")) return;
        const act = t.getAttribute("data-stree-action");
        const cfg = cfgNow();
        try {
          if (act === "toggle") { ev.stopPropagation(); setCfg(window.simideTreeSetOpen(cfg, t.getAttribute("data-stree-key"), !isOpenKey(cfg, t.getAttribute("data-stree-key")))); return; }
          if (act === "page-menu") { ev.stopPropagation(); openPageActionMenu(t, t.getAttribute("data-stree-node"), t.getAttribute("data-stree-page"), Number(t.getAttribute("data-stree-local") || 1), Number(t.getAttribute("data-stree-total") || 1)); return; }
          if (act === "add-group") { const name = (typeof window.prompt === "function") ? window.prompt("Group name:", "New group") : "New group"; if (name === null) return; setCfg(window.simideTreeAddGroup(cfg, name, []).cfg); return; }
          if (act === "rename-group") { ev.stopPropagation(); const g = cfg.groups.find(x => x.id === t.getAttribute("data-stree-group")); const name = g && window.prompt ? window.prompt("Group name:", g.name) : null; if (name === null || name === undefined) return; setCfg(window.simideTreeRenameGroup(cfg, g.id, name)); return; }
          if (act === "delete-group") { ev.stopPropagation(); setCfg(window.simideTreeDeleteGroup(cfg, t.getAttribute("data-stree-group"))); return; }
          if (act === "expand-all" || act === "collapse-all") {
            const open = act === "expand-all";
            let next = cfg;
            cfg.groups.forEach(g => { next = window.simideTreeSetOpen(next, "grp:" + g.id, open); });
            nodesOf().forEach(n => { next = window.simideTreeSetOpen(next, n.id, open); });
            setCfg(next); return;
          }
          if (act === "numbering") { setCfg(window.simideTreeSetNumbering(cfg, cfg.page_numbering === "project" ? "node" : "project")); return; }
          if (act === "export-menu") { ev.stopPropagation(); openExportMenu(t); return; }
          if (act === "pdf") { ev.stopPropagation(); await simideExportTreePdf(t.getAttribute("data-stree-scope")); return; }
          if (act === "bom") { ev.stopPropagation(); await simideExportTreeBom(t.getAttribute("data-stree-scope")); return; }
          const row = t.getAttribute("data-stree-row");
          if (row === "page") await openPage(t.getAttribute("data-stree-node"), t.getAttribute("data-stree-page"));
          else if (row === "sub") openSub(t.getAttribute("data-stree-node"), t.getAttribute("data-stree-sub"));
          else if (row === "wiring") { await openPage(t.getAttribute("data-stree-node"), null); if (typeof setCanvasViewMode === "function") setCanvasViewMode("physical"); }
          else if (row === "node") await openPage(t.getAttribute("data-stree-node"), null);
          else if (row === "group") setCfg(window.simideTreeSetOpen(cfg, "grp:" + t.getAttribute("data-stree-group"), !isOpenKey(cfg, "grp:" + t.getAttribute("data-stree-group"))));
        } catch (err) { toast(`Schematic tree: ${(err && err.message) || err}`, "error"); }
      });
      function isOpenKey(cfg, key) {
        if (key.indexOf("grp:") === 0) { const g = cfg.groups.find(x => x.id === key.slice(4)); return !g || g.expanded !== false; }
        return cfg.open[key] !== false;
      }
      document.addEventListener("input", ev => {
        if (!ev.target || ev.target.id !== "schemTreeSearch") return;
        ui.query = ev.target.value;
        const host = document.querySelector("#schematicTreeHost [data-stree-content]");
        if (host) renderBody(host);
      });
      document.addEventListener("dragstart", ev => {
        const el = ev.target && ev.target.closest ? ev.target.closest("[data-stree-drag]") : null;
        if (!el || !el.closest("#schematicTreeHost")) return;
        dragKey = el.getAttribute("data-stree-drag");
        try { ev.dataTransfer.effectAllowed = "move"; ev.dataTransfer.setData("text/plain", dragKey); } catch (e) { /* older engines */ }
      });
      document.addEventListener("dragover", ev => {
        if (dragKey && ev.target && ev.target.closest && ev.target.closest("#schematicTreeHost [data-stree-drop]")) ev.preventDefault();
      });
      document.addEventListener("drop", ev => {
        const el = ev.target && ev.target.closest ? ev.target.closest("#schematicTreeHost [data-stree-drop]") : null;
        if (!el || !dragKey) return;
        ev.preventDefault();
        const from = dragKey; dragKey = null;
        simideTreeDrop(from, el.getAttribute("data-stree-drop"));
      });
      document.addEventListener("dragend", () => { dragKey = null; });
      // from / to: "node:<id>" | "group:<id>" | "root". Dropping a node on a group appends it to the group;
      // on another node it is placed before that node (same container); on root it is ungrouped at the end.
      window.simideTreeDrop = simideBind__("simideTreeDrop", function (from, to) {
        const cfg = cfgNow();
        const [fk, fid] = String(from).split(/:(.*)/s);
        const [tk, tid] = String(to).split(/:(.*)/s);
        if (fk === "node") {
          if (tk === "group") return setCfg(window.simideTreeMoveNode(cfg, fid, { groupId: tid }));
          if (tk === "node") { if (fid === tid) return; const grp = cfg.groups.find(g => g.children.indexOf(tid) !== -1); return setCfg(window.simideTreeMoveNode(cfg, fid, { groupId: grp ? grp.id : null, beforeId: tid })); }
          return setCfg(window.simideTreeMoveNode(cfg, fid, { groupId: null }));
        }
        if (fk === "group") {
          if (tk === "group" && fid !== tid) return setCfg(window.simideTreeMoveGroup(cfg, fid, tid));
          if (tk === "node") { const inRoot = cfg.root.indexOf(tid) !== -1; return setCfg(window.simideTreeMoveGroup(cfg, fid, inRoot ? tid : null)); }
          return setCfg(window.simideTreeMoveGroup(cfg, fid, null));
        }
      });
    })();
