import "./05c_server_workspace_dashboard.js";
import { WOKWI_BOARDS, buildCustomSubAssemblySchematic, closeSubAssemblyView, createDefaultSubAssemblySchematic, currentSchematic, ensureSubAssembliesInitializedOnSchematic, getRootMainSchematic, getSubAssemblyMetaForPart, isPartSubAssembly, openSubAssemblyView, simState } from "./02_boards_and_subassembly_presets.js";
import { buildFullMcuPins, getBoardProportionalSpec, getPartModeLeft, getPartModeTop } from "./02c_wokwi_pin_catalog_and_layout.js";
import { PART_CATALOG_SPECS, ensureSchematicModePositionsInitialized, getActiveSchemPageId, getActiveSchemPageObj, getEffectivePartLayout, getPartSchemPageId, getSchematicPages, getVisiblePartsForSchematicMode } from "./02d_schematic_pages_and_part_specs.js";
import { CANVAS_PAD_X, CANVAS_PAD_Y, SIMIDE_WIRE_STYLE, appendSerialLog, copyTextSafe, getPinCoordinates, showToast, simideApplyProIconsIfNeeded, simideClaimRenderedNodes, simideNotifySchematicChanged, simideRequestPaperRefresh } from "./03_canvas_svg_and_wiring.js";
import { sanitizeSimIdeType, sanitizeTreeDataRemovingWokwi } from "./03b_canvas_part_renderers.js";
import { arrangeSchematicWiresAndParts, buildSvgPathFromPolylineWithJumpBridges, computeAllArrangedWirePolylines, computeOrthogonalWirePath, getArrangeConfig, simideConductorStroke, simideConductorStyle, syncArrangeControlsUi } from "./03c_canvas_wire_router.js";
import { evaluateCircuitVerification, getConnSchemDisplayMode, getSchemWireDisplayMode, isSchematicSymbolMode, renderSchematicTargetPortFlagsSvg, setCanvasViewMode, simideIsConnectionHighlightEnabled, simideSetConnectionHighlightEnabled, toggleCanvasViewMode } from "./03e_canvas_erc_crossprobe.js";
import { openCreateSubAssemblyModal, pushTelemetryToLocalDashboard, renderClusterCards, saveAllNodeJsonFiles, serializeCleanSchematicObject, stepFirmwareSimulation, syncDiagramJsonTextFromSchematic, syncPartLibraryJsonEditor } from "./04_json_sync_and_firmware_sim.js";
import { renderSchematicCanvas, simideComputeCutPinSet, simideGetPartPdfSource, simideRenderPartElementHtml } from "./03b4_part_render_api_and_live_canvas.js";
import { WOKWI_WIRE_COLOR_PALETTE, cancelActiveWireRouting, deleteSchematicPartById, duplicateSchematicPartById, openComponentPopover, rotateSchematicPartById, setSelectedWireColor, simideToggleCanvasSelectMode } from "./03d_canvas_component_popovers.js";
import { simideEscapeAttr, simideEscapeHtml, simideScopeSvgIds } from "./00_simide_core_utils.js";
import { simideDisplayPageInfo } from "./03h_schematic_tree.js";
import { simideEditTitleBlock, simideGetProjectTitleBlock, simideRenderPageFrameSvg, simideTitleBlockDate, simideTitleBlockNodeName, simideWithSchemPage } from "./03g_schematic_pages_eplan.js";
import { simideGetTitleBlockTemplate, simideOpenTitleBlockEditor } from "./03i_title_block_editor.js";
import { simideRenderIecAnnotationsSvg } from "./03k_iec_annotations.js";
import { classifyInoRoleAndBoard, ensureNodeInoFiles, handleSidebarTabClick, handleTreeNodeClick, saveTreeToLocalStorage, setSimIdeDisplayTheme, setSimIdeSimulationEngine } from "./05b_project_tree_sidebar.js";
import { simideApplyTextScale, simidePageBackgroundHtml, simidePageBackgroundOf, simidePageSheetFormat, simideViewportContentFor, simideViewportLayerHtml } from "./03j_sheets_and_viewports.js";
import { setCanvasZoom } from "./05_project_tree_and_node_bundle.js";
// FND-A2 M2 step C: names this module publishes on window, also exported (tools/refactor/promote_window_names.js)
export let SimIdeProIcons, addComponentByTypeToCanvas, applyNodeMasterBundleObjectToNode, buildNodeMasterBundleObject, centerViewportOnSchematic, fitLayoutPaperToScreen, fitSchematicToViewport, getActiveCadLayout, getActiveCadLayoutForQa, handleCanvasMenuAction, placeCustomPartMacroOnCanvas, redoSchematicAction, renderActiveCadLayout, rotateEntireSchematicLayout, saveActiveCanvasSheetAsCustomPart, saveComponentToCustomPartLibrary, selectCadLayout, setLayoutPaperZoom, simideBuildViewportCapture, simideCaptureCanvasHtml, simideClearPrintSheets, simideExportAllPagesPdf, simideExportPagePdf, simideLayoutTitleBlockCells, simidePlotActiveNodePages, simidePlotPageSheets, simidePrintPages, simideSavePdfBytes, switchCanvasSpaceMode, toggleBottomLayoutBarCollapse, toggleCanvasGrid, undoSchematicAction, writeTextToMountedFolder;
function simideBind__(name, value) {
  switch (name) {
    case "SimIdeProIcons":
      SimIdeProIcons = value;
      break;
    case "addComponentByTypeToCanvas":
      addComponentByTypeToCanvas = value;
      break;
    case "applyNodeMasterBundleObjectToNode":
      applyNodeMasterBundleObjectToNode = value;
      break;
    case "buildNodeMasterBundleObject":
      buildNodeMasterBundleObject = value;
      break;
    case "centerViewportOnSchematic":
      centerViewportOnSchematic = value;
      break;
    case "fitLayoutPaperToScreen":
      fitLayoutPaperToScreen = value;
      break;
    case "fitSchematicToViewport":
      fitSchematicToViewport = value;
      break;
    case "getActiveCadLayout":
      getActiveCadLayout = value;
      break;
    case "getActiveCadLayoutForQa":
      getActiveCadLayoutForQa = value;
      break;
    case "handleCanvasMenuAction":
      handleCanvasMenuAction = value;
      break;
    case "placeCustomPartMacroOnCanvas":
      placeCustomPartMacroOnCanvas = value;
      break;
    case "redoSchematicAction":
      redoSchematicAction = value;
      break;
    case "renderActiveCadLayout":
      renderActiveCadLayout = value;
      break;
    case "rotateEntireSchematicLayout":
      rotateEntireSchematicLayout = value;
      break;
    case "saveActiveCanvasSheetAsCustomPart":
      saveActiveCanvasSheetAsCustomPart = value;
      break;
    case "saveComponentToCustomPartLibrary":
      saveComponentToCustomPartLibrary = value;
      break;
    case "selectCadLayout":
      selectCadLayout = value;
      break;
    case "setLayoutPaperZoom":
      setLayoutPaperZoom = value;
      break;
    case "simideBuildViewportCapture":
      simideBuildViewportCapture = value;
      break;
    case "simideCaptureCanvasHtml":
      simideCaptureCanvasHtml = value;
      break;
    case "simideClearPrintSheets":
      simideClearPrintSheets = value;
      break;
    case "simideExportAllPagesPdf":
      simideExportAllPagesPdf = value;
      break;
    case "simideExportPagePdf":
      simideExportPagePdf = value;
      break;
    case "simideLayoutTitleBlockCells":
      simideLayoutTitleBlockCells = value;
      break;
    case "simidePlotActiveNodePages":
      simidePlotActiveNodePages = value;
      break;
    case "simidePlotPageSheets":
      simidePlotPageSheets = value;
      break;
    case "simidePrintPages":
      simidePrintPages = value;
      break;
    case "simideSavePdfBytes":
      simideSavePdfBytes = value;
      break;
    case "switchCanvasSpaceMode":
      switchCanvasSpaceMode = value;
      break;
    case "toggleBottomLayoutBarCollapse":
      toggleBottomLayoutBarCollapse = value;
      break;
    case "toggleCanvasGrid":
      toggleCanvasGrid = value;
      break;
    case "undoSchematicAction":
      undoSchematicAction = value;
      break;
    case "writeTextToMountedFolder":
      writeTextToMountedFolder = value;
      break;
  }
  return value;
}
// SimIDE Studio v3.0 — Module 06: AutoCAD Paper Space Layout, PDF Plotter, Pinch-Zoom & EPLAN Custom Parts
    window.addEventListener("DOMContentLoaded", () => {
      // ======================================================================
      // AUTOCAD-STYLE PAPER SPACE LAYOUT, MULTI-VIEWPORT & OFFLINE PDF ENGINE
      // ======================================================================
      // Escaping for user / file-derived strings inserted via innerHTML (layout names, page names,
      // title block fields, custom-part library fields, viewport source labels).
      const simideH6 = (v) => (typeof simideEscapeHtml === "function") ? simideEscapeHtml(v) : String(v ?? "").replace(/[&<>"'`]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;", "`": "&#96;" }[ch]));
      const simideA6 = (v) => (typeof simideEscapeAttr === "function") ? simideEscapeAttr(v) : simideH6(v);
      const simideJs6 = (v) => simideA6(JSON.stringify(v === null || v === undefined ? "" : String(v)));
      document.getElementById("layoutPaperSheet")?.setAttribute("data-simide-paper-root", "1");
      window.getActiveCadLayoutForQa = simideBind__("getActiveCadLayoutForQa", () => getActiveCadLayout());
      window.getDefaultCadLayouts = getDefaultCadLayouts;
      window.ensureCadLayoutsInitialized = ensureCadLayoutsInitialized;
      window.renderBottomFloatingLayoutTabs = renderBottomFloatingLayoutTabs;
      const PAPER_SIZES_SPECS = {
        A4: { name: "ISO A4", widthMm: 297, heightMm: 210, pxW: 1122, pxH: 794 },
        A3: { name: "ISO A3", widthMm: 420, heightMm: 297, pxW: 1400, pxH: 990 },
        A2: { name: "ISO A2", widthMm: 594, heightMm: 420, pxW: 1680, pxH: 1188 },
        A1: { name: "ISO A1", widthMm: 841, heightMm: 594, pxW: 1960, pxH: 1386 },
        A0: { name: "ISO A0", widthMm: 1189, heightMm: 841, pxW: 2378, pxH: 1682 },
        LETTER: { name: "ANSI Letter", widthMm: 279, heightMm: 216, pxW: 1100, pxH: 850 },
        TABLOID: { name: "ANSI Tabloid", widthMm: 432, heightMm: 279, pxW: 1450, pxH: 936 }
      };

      const PAPER_PAD_X = 180;
      const PAPER_PAD_Y = 120;

      simState.canvasSpaceMode = "model"; // "model" | "paper"
      simState.bottomLayoutBarOpen = true;
      simState.layoutPaperZoom = 0.78;
      simState.selectedViewportId = null;
      simState.lastPaperPointer = { clientX: null, clientY: null, inside: false };
      let paperPinchAnchor = null;

      function getDefaultCadLayouts(presetKey = null) {
      window.getDefaultCadLayouts = getDefaultCadLayouts;
        const isM2 = (presetKey || simState.activePreset) === "mega2";
        const sub2Key = isM2 ? "active:sub:uln_bank" : "active:sub:relay_pumps";
        const sub3Key = isM2 ? "active:sub:lvl1" : "active:sub:relay_failover";
        const sub2Title = isM2 ? "VP-3: ULN2003 15-Lamp Bank (sub_uln_bank.json)" : "VP-3: MCC Pump Contactors (sub_relay_pumps.json)";
        const sub3Title = isM2 ? "VP-4: UART Logic Shifter (sub_lvl1.json)" : "VP-4: 3x Failover Matrix (sub_relay_failover.json)";
        return [
          {
            id: "layout_1",
            name: "Layout 1 (Main A3)",
            paperSize: "A3",
            orientation: "landscape",
            plotStyle: "blueprint",
            showTitleBlock: true,
            drawingTitle: "MAIN CONTROLLER & TELEMETRY SCHEMATIC",
            viewports: [
              {
                id: "vp_main_1",
                title: "VP-1: Main Assembly Schematic (diagram.json)",
                sourceKey: "active:main",
                x: 18,
                y: 18,
                w: 1330,
                h: 810,
                scaleMode: "fit",
                customScale: 1.0,
                showHeader: true,
                showGrid: true
              }
            ]
          },
          {
            id: "layout_2",
            name: "Layout 2 (All Sheets A2)",
            paperSize: "A2",
            orientation: "landscape",
            plotStyle: "blueprint",
            showTitleBlock: true,
            drawingTitle: "COMPLETE SYSTEM HIERARCHY (MAIN + SUB-ASSEMBLIES)",
            viewports: [
              {
                id: "vp_q1",
                title: "VP-1: Main Assembly (diagram.json)",
                sourceKey: "active:main",
                x: 18,
                y: 18,
                w: 800,
                h: 545,
                scaleMode: "fit",
                customScale: 1.0,
                showHeader: true,
                showGrid: true
              },
              {
                id: "vp_q2",
                title: "VP-2: Operator Station (sub_operator_panel.json)",
                sourceKey: "active:sub:btn_panel",
                x: 834,
                y: 18,
                w: 795,
                h: 545,
                scaleMode: "fit",
                customScale: 1.0,
                showHeader: true,
                showGrid: true
              },
              {
                id: "vp_q3",
                title: sub2Title,
                sourceKey: sub2Key,
                x: 18,
                y: 578,
                w: 800,
                h: 550,
                scaleMode: "fit",
                customScale: 1.0,
                showHeader: true,
                showGrid: true
              },
              {
                id: "vp_q4",
                title: sub3Title,
                sourceKey: sub3Key,
                x: 834,
                y: 578,
                w: 795,
                h: 415,
                scaleMode: "fit",
                customScale: 1.0,
                showHeader: true,
                showGrid: true
              }
            ]
          },
          {
            id: "layout_3",
            name: "Layout 3 (White Print A3)",
            paperSize: "A3",
            orientation: "landscape",
            plotStyle: "white",
            showTitleBlock: true,
            drawingTitle: "ISO CLEAN PRINT SCHEMATIC SHEET",
            viewports: [
              {
                id: "vp_w1",
                title: "VP-1: Main Schematic Print View",
                sourceKey: "active:main",
                x: 18,
                y: 18,
                w: 660,
                h: 810,
                scaleMode: "fit",
                customScale: 1.0,
                showHeader: true,
                showGrid: false
              },
              {
                id: "vp_w2",
                title: "VP-2: Operator Station Internal Wiring",
                sourceKey: "active:sub:btn_panel",
                x: 692,
                y: 18,
                w: 655,
                h: 810,
                scaleMode: "fit",
                customScale: 1.0,
                showHeader: true,
                showGrid: false
              }
            ]
          }
        ];
      }

      function ensureCadLayoutsInitialized() {
      window.ensureCadLayoutsInitialized = ensureCadLayoutsInitialized;
        if (!simState.projectTree) return;
        const actNode = (simState.projectTree.nodes || []).find(n => n.id === simState.projectTree.active_node_id);
        const presetKey = actNode ? (actNode.target_key === "mega2" ? "mega2" : "mega1") : simState.activePreset;
        if (actNode) {
          if (!Array.isArray(actNode.layouts) || actNode.layouts.length === 0) {
            actNode.layouts = (Array.isArray(simState.projectTree.layouts) && simState.projectTree.layouts.length > 0)
              ? JSON.parse(JSON.stringify(simState.projectTree.layouts))
              : getDefaultCadLayouts(presetKey);
          }
          if (!actNode.active_layout_id || !actNode.layouts.some(l => l.id === actNode.active_layout_id)) {
            actNode.active_layout_id = actNode.layouts[0].id;
          }
          actNode.layouts_file = actNode.layouts_file || "layouts.json";
          actNode.layouts_content = JSON.stringify({
            version: 1,
            node_id: actNode.id,
            node_name: actNode.name,
            active_layout_id: actNode.active_layout_id,
            layouts: actNode.layouts
          }, null, 2);
          simState.projectTree.layouts = actNode.layouts;
          simState.projectTree.active_layout_id = actNode.active_layout_id;
        } else {
          if (!Array.isArray(simState.projectTree.layouts) || simState.projectTree.layouts.length === 0) {
            simState.projectTree.layouts = getDefaultCadLayouts(presetKey);
          }
          if (!simState.projectTree.active_layout_id || !simState.projectTree.layouts.some(l => l.id === simState.projectTree.active_layout_id)) {
            simState.projectTree.active_layout_id = simState.projectTree.layouts[0].id;
          }
        }
      }

      function syncLayoutsToActiveNode() {
        if (!simState.projectTree) return;
        const actNode = (simState.projectTree.nodes || []).find(n => n.id === simState.projectTree.active_node_id);
        if (actNode && Array.isArray(simState.projectTree.layouts)) {
          actNode.layouts = simState.projectTree.layouts;
          actNode.active_layout_id = simState.projectTree.active_layout_id || (actNode.layouts[0]?.id || "layout_1");
          actNode.layouts_file = actNode.layouts_file || "layouts.json";
          actNode.layouts_content = JSON.stringify({
            version: 1,
            node_id: actNode.id,
            node_name: actNode.name,
            active_layout_id: actNode.active_layout_id,
            layouts: actNode.layouts
          }, null, 2);
          // Paper Layout replaced by pages (Request 35): layouts are never attached to the schematic / diagram.json again
        }
      }

      function getActiveCadLayout() {
        ensureCadLayoutsInitialized();
        return simState.projectTree.layouts.find(l => l.id === simState.projectTree.active_layout_id) || simState.projectTree.layouts[0];
      }

      function getPaperDimensionsPx(layout) {
        // custom sheet (Request 35): mm given by the page, ~3.33 px per mm like the ISO entries
        const cm = layout && layout.customMm;
        const spec = (cm && cm.w > 0 && cm.h > 0)
          ? { name: `Custom ${Math.round(cm.w)}x${Math.round(cm.h)} mm`, widthMm: Math.max(cm.w, cm.h), heightMm: Math.min(cm.w, cm.h), pxW: Math.round(Math.max(cm.w, cm.h) * 10 / 3), pxH: Math.round(Math.min(cm.w, cm.h) * 10 / 3) }
          : (PAPER_SIZES_SPECS[layout?.paperSize || "A3"] || PAPER_SIZES_SPECS.A3);
        const isPortrait = (layout?.orientation === "portrait");
        return {
          spec,
          w: isPortrait ? spec.pxH : spec.pxW,
          h: isPortrait ? spec.pxW : spec.pxH,
          widthMm: isPortrait ? spec.heightMm : spec.widthMm,
          heightMm: isPortrait ? spec.widthMm : spec.heightMm
        };
      }

      // 1-Click Collapse / Expand Bottom-Left Floating Layout Bar to the Left (Just Like Sidebar!)
      window.toggleBottomLayoutBarCollapse = simideBind__("toggleBottomLayoutBarCollapse", function(forceState = null) {
        if (typeof forceState === "boolean") {
          simState.bottomLayoutBarOpen = forceState;
        } else {
          simState.bottomLayoutBarOpen = !(simState.bottomLayoutBarOpen !== false);
        }
        const isOpen = (simState.bottomLayoutBarOpen !== false);
        const bodyEl = document.getElementById("layoutBottomBarCollapsibleBody");
        const arrowEl = document.getElementById("lblBottomLayoutBarArrow");
        const collapsedTxt = document.getElementById("lblBottomLayoutCollapsedText");
        ensureCadLayoutsInitialized();
        const count = (simState.projectTree?.layouts || []).length;

        if (bodyEl) {
          if (isOpen) {
            bodyEl.classList.remove("hidden");
            bodyEl.classList.add("flex");
          } else {
            bodyEl.classList.add("hidden");
            bodyEl.classList.remove("flex");
          }
        }
        if (arrowEl) {
          arrowEl.textContent = isOpen ? "«" : "»";
        }
        if (collapsedTxt) {
          if (isOpen) {
            collapsedTxt.classList.add("hidden");
          } else {
            collapsedTxt.classList.remove("hidden");
            collapsedTxt.textContent = simState.canvasSpaceMode === "paper"
              ? `📄 ${getActiveCadLayout()?.name || 'Layout'}`
              : `📐 Layouts (${count})`;
          }
        }
      });

      // Switch between Interactive Model Space (Schematic Canvas) and AutoCAD Paper Space Layout inside #canvasStageCard
      window.switchCanvasSpaceMode = simideBind__("switchCanvasSpaceMode", function(mode = "model", layoutId = null) {
        // Paper Layout was replaced by pages = sheets (Request 35): paper space can no longer be entered.
        if (mode === "paper") {
          showToast("Paper Layout was replaced by pages: every page is a sheet. Add Wiring to a page with + Viewport.", "info");
          mode = "model";
        }
        ensureCadLayoutsInitialized();
        if (layoutId) {
          simState.projectTree.active_layout_id = layoutId;
        }
        const wasPaper = (simState.canvasSpaceMode === "paper");
        simState.canvasSpaceMode = (mode === "paper") ? "paper" : "model";

        const schemVp = document.getElementById("schematicViewport");
        const paperVp = document.getElementById("layoutPaperDeskViewport");
        const crumbBar = document.getElementById("subAssemblyBreadcrumbBar");
        const topLeftBtns = document.getElementById("canvasTopLeftFloatingBtns");
        const topRightBtns = document.getElementById("canvasTopRightFloatingBtns");
        const schemBottomBar = document.getElementById("schemBottomFloatingBar");
        const badgeMode = document.getElementById("sidebarLayoutModeBadge");
        const btnSideModel = document.getElementById("btnSidebarSwitchModel");
        const btnSidePaper = document.getElementById("btnSidebarSwitchPaper");

        if (simState.canvasSpaceMode === "paper") {
          schemVp?.classList.add("hidden");
          crumbBar?.classList.add("hidden");
          topLeftBtns?.classList.add("hidden");
          topRightBtns?.classList.add("hidden");
          schemBottomBar?.classList.add("hidden");
          document.getElementById("componentPopover")?.classList.add("hidden");
          document.getElementById("wirePopover")?.classList.add("hidden");
          paperVp?.classList.remove("hidden");

          if (badgeMode) {
            badgeMode.textContent = "PAPER SPACE";
            badgeMode.className = "px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 mono text-[9px] font-bold";
          }
          if (btnSideModel) btnSideModel.className = "px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 font-semibold text-[11px] transition cursor-pointer";
          if (btnSidePaper) btnSidePaper.className = "px-2.5 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-bold text-[11px] transition cursor-pointer shadow";

          renderActiveCadLayout();
          if (!wasPaper) {
            // Fit & center paper sheet smoothly so top/bottom/left/right margins are 100% visible
            setTimeout(() => fitLayoutPaperToScreen(true), 20);
          }
        } else {
          paperVp?.classList.add("hidden");
          schemVp?.classList.remove("hidden");
          crumbBar?.classList.remove("hidden");
          topLeftBtns?.classList.remove("hidden");
          topRightBtns?.classList.remove("hidden");
          schemBottomBar?.classList.remove("hidden");

          if (badgeMode) {
            badgeMode.textContent = "MODEL SPACE";
            badgeMode.className = "px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 mono text-[9px] font-bold";
          }
          if (btnSideModel) btnSideModel.className = "px-2.5 py-1.5 rounded-lg bg-cyan-500 text-slate-950 font-bold text-[11px] transition cursor-pointer shadow";
          if (btnSidePaper) btnSidePaper.className = "px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 border border-amber-500/40 font-bold text-[11px] transition cursor-pointer";

          renderSchematicCanvas();
          renderBottomFloatingLayoutTabs();
        }
        toggleBottomLayoutBarCollapse(simState.bottomLayoutBarOpen !== false);
      });

      // Build list of all selectable Canvas sources (Active Node Main + Active Node Sub-Assemblies + All Other Nodes)
      function getAvailableCanvasSourcesForViewport() {
        const rootSchem = getRootMainSchematic();
        ensureSubAssembliesInitializedOnSchematic(rootSchem, simState.activePreset === "mega2" ? "mega2" : "mega1");
        const actNode = (simState.projectTree?.nodes || []).find(n => n.id === simState.projectTree?.active_node_id);
        const actNodeName = actNode ? actNode.name : "Active Node";

        const sources = [
          {
            key: "active:main",
            label: `📐 [Active Node] Main Schematic — diagram.json (${actNodeName})`,
            shortLabel: `Main Schematic (diagram.json)`,
            schematic: rootSchem
          }
        ];

        const subParts = (rootSchem?.parts || []).filter(p => isPartSubAssembly(p));
        subParts.forEach(sp => {
          const m = getSubAssemblyMetaForPart(sp);
          sources.push({
            key: `active:sub:${sp.id}`,
            label: `${m.icon} [Sub-Assembly] ${m.title} (${sp.sub_file || m.filename})`,
            shortLabel: `${m.shortTitle} (${sp.sub_file || m.filename})`,
            schematic: sp.sub_schematic || createDefaultSubAssemblySchematic(sp.id, simState.activePreset)
          });
        });

        (simState.projectTree?.nodes || []).forEach(n => {
          if (n.id === actNode?.id) return;
          if (n.diagram_content) {
            try {
              const parsedN = ensureSubAssembliesInitializedOnSchematic(
                JSON.parse(n.diagram_content),
                n.target_key === "mega2" ? "mega2" : "mega1"
              );
              sources.push({
                key: `node:${n.id}:main`,
                label: `📁 [${n.name}] Main Schematic (${n.diagram_file || 'diagram.json'})`,
                shortLabel: `${n.name} — Main`,
                schematic: parsedN
              });
              (parsedN.parts || []).filter(p => isPartSubAssembly(p)).forEach(sp => {
                const m = getSubAssemblyMetaForPart(sp);
                sources.push({
                  key: `node:${n.id}:sub:${sp.id}`,
                  label: `📁 [${n.name}] Sub: ${m.shortTitle} (${sp.sub_file || m.filename})`,
                  shortLabel: `${n.name} — ${m.shortTitle}`,
                  schematic: sp.sub_schematic
                });
              });
            } catch (e) {}
          }
        });

        return sources;
      }

      function resolveSchematicBySourceKey(sourceKey) {
        const sources = getAvailableCanvasSourcesForViewport();
        let found = sources.find(s => s.key === sourceKey);
        if (!found && sourceKey && sourceKey.startsWith("active:sub:")) {
          const subId = sourceKey.split(":")[2];
          const defSub = createDefaultSubAssemblySchematic(subId, simState.activePreset);
          if (defSub) {
            return {
              key: sourceKey,
              label: `Sub-Assembly (${subId})`,
              shortLabel: `Sub: ${subId}`,
              schematic: defSub
            };
          }
        }
        return found || sources[0];
      }

      // Compute exact Bounding Box of ALL components & wires with generous padding on all sides so top & target port flags are NEVER clipped!
      function computeSchematicBoundingBox(schem) {
        const isSchem = (typeof isSchematicSymbolMode === "function" && isSchematicSymbolMode());
        if (isSchem && typeof ensureSchematicModePositionsInitialized === "function") {
          ensureSchematicModePositionsInitialized(schem);
        }
        const parts = (isSchem && typeof getVisiblePartsForSchematicMode === "function")
          ? getVisiblePartsForSchematicMode(schem, "schematic")
          : (schem?.parts || []);
        if (parts.length === 0) {
          return { minX: CANVAS_PAD_X, minY: CANVAS_PAD_Y, maxX: CANVAS_PAD_X + 800, maxY: CANVAS_PAD_Y + 500, width: 800, height: 500 };
        }
        const padX = isSchem ? 96 : 65;
        const padY = isSchem ? 75 : 65;
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        parts.forEach(p => {
          const eff = getEffectivePartLayout(p);
          const pLeft = (typeof getPartModeLeft === "function") ? getPartModeLeft(p) : (p.left || 0);
          const pTop = (typeof getPartModeTop === "function") ? getPartModeTop(p) : (p.top || 0);
          const x1 = pLeft + CANVAS_PAD_X - padX;
          const y1 = pTop + CANVAS_PAD_Y - padY;
          const x2 = pLeft + CANVAS_PAD_X + (eff.w || 200) + padX;
          const y2 = pTop + CANVAS_PAD_Y + (eff.h || 120) + padY;
          if (x1 < minX) minX = x1;
          if (y1 < minY) minY = y1;
          if (x2 > maxX) maxX = x2;
          if (y2 > maxY) maxY = y2;
        });
        if (isSchem && typeof window.simidePageFrameOf === "function") {
          const fr = window.simidePageFrameOf(schem);
          if (fr.show) {
            const r = window.simidePageFrameRect(fr, CANVAS_PAD_X, CANVAS_PAD_Y);
            minX = Math.min(minX, r.x - 8); minY = Math.min(minY, r.y - 8);
            maxX = Math.max(maxX, r.x + r.w + 8); maxY = Math.max(maxY, r.y + r.h + 8);
          }
        }
        const width = Math.max(360, maxX - minX);
        const height = Math.max(260, maxY - minY);
        return { minX, minY, maxX, maxY, width, height };
      }

      // Page shown by a viewport: its own lock, else the page being plotted ("PDF: all pages"), else the active page.
      function viewportPageId(lay, vp) {
        return (vp && vp.pageId) || (lay && lay.__plotPageId && (!vp || !vp.sourceKey || vp.sourceKey === "active:main") ? lay.__plotPageId : null) || null;
      }
      // { id, num, total, title } of the page a layout shows (schematic view only)
      function layoutPageInfo(lay) {
        if (!(typeof isSchematicSymbolMode === "function" && isSchematicSymbolMode())) return null;
        const root = getRootMainSchematic();
        const pages = (typeof getSchematicPages === "function") ? getSchematicPages(root) : [];
        if (!pages.length) return null;
        const vpLocked = ((lay && lay.viewports) || []).find(v => v && v.pageId && (!v.sourceKey || v.sourceKey === "active:main"));
        const id = (lay && lay.__plotPageId) || (vpLocked && vpLocked.pageId) || getActiveSchemPageId(root);
        const pg = pages.find(x => x.id === id) || pages[0];
        const info = (typeof simideDisplayPageInfo === "function") ? simideDisplayPageInfo(root, pg, pages.length) : { num: pg.num, total: pages.length };
        return { id: pg.id, num: info.num, total: info.total, title: pg.title || "" };
      }
      window.simideLayoutPageInfo = layoutPageInfo;
      window.simideCaptureCanvasHtml = simideBind__("simideCaptureCanvasHtml", buildViewportCapturedCanvasHtml); // src/03j page viewports
      window.getPaperDimensionsPx = getPaperDimensionsPx;
      // Title block cells of a Paper Layout: project fields from the project title block (old per-layout values still
      // win until the title block is edited once), drawing title, page shown, format, sheet x / N.
      function layoutTitleBlockCells(lay) {
        const dim = getPaperDimensionsPx(lay);
        const P = simideGetProjectTitleBlock();
        const pi = layoutPageInfo(lay);
        const all = (simState.projectTree && simState.projectTree.layouts) || [];
        const idx = all.findIndex(l => l.id === lay.id) + 1;
        return window.simideTitleBlockCells({
          project: { project: lay.projectTitle || P.project, drawn_by: lay.drawnBy || P.drawn_by, revision: lay.revision || P.revision },
          drawing: lay.drawingTitle || lay.name, description: pi ? `P.${pi.num} ${pi.title}`.trim() : "",
          node: simideTitleBlockNodeName(getRootMainSchematic()), format: lay.paperSize || "A3", widthMm: dim.widthMm, heightMm: dim.heightMm,
          pageNum: pi ? pi.num : null, pageTotal: pi ? pi.total : null, sheet: idx > 0 ? `${idx} / ${all.length}` : "", date: simideTitleBlockDate()
        });
      }
      window.simideLayoutTitleBlockCells = simideBind__("simideLayoutTitleBlockCells", layoutTitleBlockCells);
      // Title block of a Paper Layout: the project template (src/03i) at its real size in mm on this paper.
      function layoutTitleBlockBox(lay) {
        const dim = getPaperDimensionsPx(lay);
        const tpl = simideGetTitleBlockTemplate();
        const pxPerMm = dim.w / dim.widthMm;
        const w = Math.min(dim.w - 48, tpl.w * pxPerMm), h = Math.min(dim.h - 48, tpl.h * pxPerMm);
        return { w: Math.round(w * 100) / 100, h: Math.round(h * 100) / 100, tpl };
      }
      function layoutTitleBlockSvg(lay, box) {
        const values = window.simideTitleBlockValuesFromCells(layoutTitleBlockCells(lay), simideGetProjectTitleBlock().extra);
        return window.simideTitleBlockTemplateSvg(box.tpl, values, { w: box.w, h: box.h, plotStyle: lay.plotStyle || "blueprint" });
      }

      // Render a complete, self-contained HTML+SVG snapshot of any schematic scaled to fit (innerW, innerH).
      // Parts come from the ONE shared part renderer of src/03 (simideRenderPartElementHtml), wires use
      // window.SIMIDE_WIRE_STYLE. opts.view = "paper-<viewportId>" scopes every SVG id per instance.
      // Returns { fitScale, bbox, offsetX, offsetY, html, layers: { wires, partIds } } — the PDF writer
      // consumes layers.wires directly (tagged data-simide-layer="wires"), never regex on the html.
      // opts.pageId: show that schematic page instead of the active one (viewport page lock / plot all pages).
      function buildViewportCapturedCanvasHtml(schem, innerW, innerH, plotStyle = "blueprint", showGrid = true, opts = {}) {
        const run = () => buildViewportCapturedCanvasHtmlForPage(schem, innerW, innerH, plotStyle, showGrid, opts);
        const isSchem = (typeof isSchematicSymbolMode === "function" && isSchematicSymbolMode());
        return (isSchem && opts && opts.pageId && typeof simideWithSchemPage === "function") ? simideWithSchemPage(schem, opts.pageId, run) : run();
      }
      function buildViewportCapturedCanvasHtmlForPage(schem, innerW, innerH, plotStyle = "blueprint", showGrid = true, opts = {}) {
        const view = String(opts.view || "paper");
        const WS = SIMIDE_WIRE_STYLE || {};
        // opts.fitFrame (schematic view): the page frame fills the box exactly — a fixed frame -> paper scale with no
        // margin ("Halaman = Lembar", Request 30). Otherwise the content bounding box is fitted with a margin.
        // opts.fitRect (plane rect: viewport content of a page, Request 35) fits that area exactly, like fitFrame.
        const fitFrameRect = (opts.fitRect && opts.fitRect.w > 0 && opts.fitRect.h > 0) ? opts.fitRect
          : ((opts.fitFrame && typeof window.simidePageFrameOf === "function" && typeof isSchematicSymbolMode === "function" && isSchematicSymbolMode())
            ? window.simidePageFrameRect(window.simidePageFrameOf(schem), CANVAS_PAD_X, CANVAS_PAD_Y) : null);
        const bbox = fitFrameRect
          ? { minX: fitFrameRect.x, minY: fitFrameRect.y, maxX: fitFrameRect.x + fitFrameRect.w, maxY: fitFrameRect.y + fitFrameRect.h, width: fitFrameRect.w, height: fitFrameRect.h }
          : computeSchematicBoundingBox(schem);
        const fitScale = fitFrameRect
          ? Math.min(innerW / bbox.width, innerH / bbox.height)
          : Math.min(Math.max(0.12, (innerW - 24) / bbox.width), Math.max(0.12, (innerH - 24) / bbox.height), 1.3);

        const scaledW = bbox.width * fitScale;
        const scaledH = bbox.height * fitScale;
        const offsetX = Math.round((innerW - scaledW) / 2 - bbox.minX * fitScale);
        const offsetY = Math.round((innerH - scaledH) / 2 - bbox.minY * fitScale);

        const partsMap = {};
        (schem?.parts || []).forEach(p => { partsMap[p.id] = p; });

        const arrCfg = (typeof getArrangeConfig === "function") ? getArrangeConfig() : { wireSpacing: 12, partClearance: 26, showJumpBridges: true, jumpRadius: 5.5 };
        const arrRes = (typeof computeAllArrangedWirePolylines === "function")
          ? computeAllArrangedWirePolylines(schem, arrCfg)
          : { polylines: [], netKeyByIdx: [], usedH: [], usedV: [] };

        const isSchemMode = (typeof isSchematicSymbolMode === "function" && isSchematicSymbolMode());
        const schemWireMode = (typeof getSchemWireDisplayMode === "function") ? getSchemWireDisplayMode() : "both";
        const plotColor = (c) => {
          if (plotStyle === "monochrome") return "#0f172a";
          if (plotStyle === "white" && c === WS.defaultColor) return "#0284c7";
          return c;
        };
        let wiresSvg = "";
        (schem?.connections || []).forEach((conn, idx) => {
          const isCutConn = !!(conn[4] && conn[4].cut);
          const wireDisp = (typeof getConnSchemDisplayMode === "function") ? getConnSchemDisplayMode(conn) : schemWireMode;
          if (isSchemMode && wireDisp === "ports" && !isCutConn) return;
          const [fromRef, toRef, color, , metaObj] = conn;
          const meta = metaObj || {};
          const [fromId, fromPin] = String(fromRef).split(":");
          const [toId, toPin] = String(toRef).split(":");
          const partA = partsMap[fromId];
          const partB = partsMap[toId];
          if (!partA || !partB) return;
          if (opts.onlyPartIds && opts.onlyPartIds.length && (opts.onlyPartIds.indexOf(fromId) === -1 || opts.onlyPartIds.indexOf(toId) === -1)) return;
          if (isSchemMode && typeof getPartSchemPageId === "function" && typeof getActiveSchemPageId === "function") {
            const actPg = getActiveSchemPageId(schem);
            if (getPartSchemPageId(partA, schem) !== actPg || getPartSchemPageId(partB, schem) !== actPg) return;
          }

          const pt1 = getPinCoordinates(partA, fromPin);
          const pt2 = getPinCoordinates(partB, toPin);
          const pts = arrRes.polylines[idx] || [[pt1.x, pt1.y], [pt2.x, pt2.y]];
          const netKey = arrRes.netKeyByIdx[idx];
          const hops = isSchemMode && typeof simideConductorStyle === "function" ? simideConductorStyle().hops : (arrCfg.showJumpBridges !== false);
          const d = (typeof buildSvgPathFromPolylineWithJumpBridges === "function")
            ? buildSvgPathFromPolylineWithJumpBridges(pts, idx, netKey, arrRes.usedV || [], hops, arrCfg.jumpRadius || 5.5)
            : computeOrthogonalWirePath(pt1, pt2, idx);
          const isCut = !!meta.cut;
          let strokeColor = isCut ? WS.cutColor : (color || WS.defaultColor);
          if (isSchemMode && typeof simideConductorStroke === "function") strokeColor = simideConductorStroke(color, plotStyle === "blueprint" ? null : plotStyle, isCut); // Request 52: same as the canvas
          else if (plotStyle === "monochrome") strokeColor = isCut ? "#dc2626" : "#0f172a";
          else strokeColor = isCut ? strokeColor : plotColor(strokeColor);
          let midX = Math.round((pt1.x + pt2.x) / 2);
          let midY = Math.round((pt1.y + pt2.y) / 2);
          if (pts.length >= 2) {
            let bestLen = -1;
            for (let k = 0; k < pts.length - 1; k++) {
              const segLen = Math.hypot(pts[k + 1][0] - pts[k][0], pts[k + 1][1] - pts[k][1]);
              if (segLen > bestLen) {
                bestLen = segLen;
                midX = Math.round((pts[k][0] + pts[k + 1][0]) / 2);
                midY = Math.round((pts[k][1] + pts[k + 1][1]) / 2);
              }
            }
          }
          wiresSvg += `
            <path d="${d}" fill="none" stroke="${strokeColor}" stroke-width="${WS.strokeWidth}" stroke-linecap="${WS.linecap}" stroke-linejoin="${WS.linejoin}" ${isCut ? `stroke-dasharray="${WS.cutDash}" opacity="${WS.cutOpacity}"` : ''}></path>
            ${isCut ? `
              <circle cx="${midX}" cy="${midY}" r="${WS.cutMarkerRadius}" fill="${WS.cutMarkerFill}" stroke="${WS.cutColor}" stroke-width="${WS.cutMarkerStrokeWidth}"></circle>
              <text x="${midX}" y="${midY + 3.5}" text-anchor="middle" fill="${WS.cutColor}" font-size="${WS.cutMarkerFontSize}" font-family="monospace" font-weight="bold">X</text>
            ` : `
              <circle cx="${pt1.x}" cy="${pt1.y}" r="${pt1.isExactXY ? WS.endpointRadiusExact : WS.endpointRadius}" fill="${strokeColor}"></circle>
              <circle cx="${pt2.x}" cy="${pt2.y}" r="${pt2.isExactXY ? WS.endpointRadiusExact : WS.endpointRadius}" fill="${strokeColor}"></circle>
            `}
          `;
        });

        // CAD electrical T-junction dots on shared-net intersections (skip in ports-only schematic mode)
        const jKeySet = new Set();
        const usedHList = arrRes.usedH || [];
        const usedVList = arrRes.usedV || [];
        (arrRes.polylines || []).forEach((pts, idx) => {
          if (!pts || pts.length < 2) return;
          const conn = (schem?.connections || [])[idx];
          if (!conn || (conn[4] && conn[4].cut)) return;
          const wireDisp = (typeof getConnSchemDisplayMode === "function") ? getConnSchemDisplayMode(conn) : schemWireMode;
          if (isSchemMode && wireDisp === "ports") return;
          if (isSchemMode && typeof simideConductorStyle === "function" && !simideConductorStyle().dots) return;
          const net = (arrRes.netKeyByIdx || [])[idx];
          const jColor = (isSchemMode && typeof simideConductorStroke === "function") ? simideConductorStroke(conn[2], plotStyle === "blueprint" ? null : plotStyle, false) : plotColor(conn[2] || WS.defaultColor);
          const addDot = (px, py) => {
            const k = `${Math.round(px)}_${Math.round(py)}`;
            if (jKeySet.has(k)) return;
            jKeySet.add(k);
            wiresSvg += `<circle cx="${Math.round(px)}" cy="${Math.round(py)}" r="${WS.junctionRadius}" fill="${jColor}" stroke="${WS.junctionStroke}" stroke-width="${WS.junctionStrokeWidth}"></circle>`;
          };
          for (const [px, py] of pts) {
            for (const h of usedHList) {
              if (h.idx !== idx && h.net === net && Math.abs(py - h.y) < 1 && px > h.x1 + 3 && px < h.x2 - 3) addDot(px, py);
            }
            for (const v of usedVList) {
              if (v.idx !== idx && v.net === net && Math.abs(px - v.x) < 1 && py > v.y1 + 3 && py < v.y2 - 3) addDot(px, py);
            }
          }
        });

        if (opts.textScale && typeof window.simideScaleSvgText === "function") wiresSvg = window.simideScaleSvgText(wiresSvg, opts.textScale); // annotative text
        if (isSchemMode && !opts.noPageFrame && typeof simideRenderPageFrameSvg === "function") {
          wiresSvg = simideRenderPageFrameSvg(schem, plotStyle, { titleBlock: opts.frameTitleBlock !== false }) + wiresSvg; // same page frame as the canvas (src/03g)
        }
        if (isSchemMode && typeof renderSchematicTargetPortFlagsSvg === "function") {
          const flagsSvg = renderSchematicTargetPortFlagsSvg(schem, plotStyle);
          wiresSvg += (opts.textScale && typeof window.simideScaleSvgText === "function") ? window.simideScaleSvgText(flagsSvg, opts.textScale) : flagsSvg; // annotative (P49 fix)
        }
        if (isSchemMode && typeof simideRenderIecAnnotationsSvg === "function") {
          const annSvg = simideRenderIecAnnotationsSvg(schem, plotStyle); // P68 (src/03k), same renderer as the canvas
          wiresSvg += (opts.textScale && typeof window.simideScaleSvgText === "function") ? window.simideScaleSvgText(annSvg, opts.textScale) : annSvg;
        }
        if (typeof simideScopeSvgIds === "function") {
          wiresSvg = simideScopeSvgIds(wiresSvg, `${view}-wires`.replace(/[^A-Za-z0-9_-]/g, "_"));
        }

        const onlyIds = (opts.onlyPartIds && opts.onlyPartIds.length) ? new Set(opts.onlyPartIds) : null; // viewport "Selected devices"
        const visiblePartsCap = ((isSchemMode && typeof getVisiblePartsForSchematicMode === "function")
          ? getVisiblePartsForSchematicMode(schem, "schematic")
          : (schem?.parts || [])).filter(p => !onlyIds || onlyIds.has(p.id));
        const cutPins = (!opts.wiresOnly && typeof simideComputeCutPinSet === "function") ? simideComputeCutPinSet(schem) : null;
        const partsHtml = opts.wiresOnly ? "" : visiblePartsCap.map(part =>
          simideRenderPartElementHtml(part, { view, interactive: false, plotStyle, cutPins })
        ).join("");

        const bgClass = (plotStyle === "blueprint")
          ? (showGrid ? "canvas-grid" : "bg-[#0d131f]")
          : (plotStyle === "white" ? "bg-[#f8fafc]" : "bg-white");

        const filterStyle = (plotStyle === "monochrome") ? "filter: grayscale(100%) contrast(115%);" : "";
        const planeW = 24000;
        const planeH = 18000;

        return {
          fitScale,
          bbox,
          offsetX,
          offsetY,
          layers: { wires: `<svg xmlns="http://www.w3.org/2000/svg" data-simide-layer="wires" width="${planeW}" height="${planeH}" viewBox="0 0 ${planeW} ${planeH}">${wiresSvg}</svg>`, plane: { w: planeW, h: planeH }, partIds: visiblePartsCap.map(p => p.id) },
          html: `
            <div class="w-full h-full relative overflow-hidden ${bgClass}" style="${filterStyle}" data-simide-view="${simideA6(view)}">
              <div data-vp-scale="${fitScale.toFixed(4)}" style="position:absolute; left:${offsetX}px; top:${offsetY}px; width:${planeW}px; height:${planeH}px; transform:scale(${fitScale.toFixed(4)}); transform-origin:0px 0px; pointer-events:none;">
                <div class="absolute inset-0" data-simide-layer="parts">${partsHtml}</div>
                <svg data-simide-layer="wires" width="${planeW}" height="${planeH}" viewBox="0 0 ${planeW} ${planeH}" class="absolute inset-0 pointer-events-none" style="z-index:25;">${wiresSvg}</svg>
              </div>
            </div>
          `
        };
      }
      window.simideBuildViewportCapture = simideBind__("simideBuildViewportCapture", buildViewportCapturedCanvasHtml);

      function applyPaperZoomTransform() {
        const layout = getActiveCadLayout();
        if (!layout) return;
        const dim = getPaperDimensionsPx(layout);
        const z = simState.layoutPaperZoom || 0.78;
        const planeW = dim.w + PAPER_PAD_X * 2;
        const planeH = dim.h + PAPER_PAD_Y * 2;

        const sizer = document.getElementById("layoutPaperZoomSizer");
        const plane = document.getElementById("layoutPaperPlane");
        const sheet = document.getElementById("layoutPaperSheet");
        const lblZoom = document.getElementById("lblLayoutPaperZoom");

        if (sizer) {
          sizer.style.width = `${Math.round(planeW * z)}px`;
          sizer.style.height = `${Math.round(planeH * z)}px`;
        }
        if (plane) {
          plane.style.width = `${planeW}px`;
          plane.style.height = `${planeH}px`;
          plane.style.transformOrigin = "0px 0px";
          plane.style.transform = `scale(${z})`;
        }
        if (sheet) {
          sheet.style.left = `${PAPER_PAD_X}px`;
          sheet.style.top = `${PAPER_PAD_Y}px`;
          sheet.style.width = `${dim.w}px`;
          sheet.style.height = `${dim.h}px`;
        }
        if (lblZoom) {
          lblZoom.textContent = `${Math.round(z * 100)}%`;
        }
      }

      // Cursor-Centered Pinch-In/Out Zoom on Paper Space (#layoutPaperDeskViewport)
      window.setLayoutPaperZoom = simideBind__("setLayoutPaperZoom", function(rawTargetZoom, focalClientX = null, focalClientY = null, isContinuousPinch = false) {
        const vp = document.getElementById("layoutPaperDeskViewport");
        const oldZoom = simState.layoutPaperZoom || 0.78;
        const nextZoom = Math.max(0.35, Math.min(1.85, +Number(rawTargetZoom).toFixed(4)));
        if (!vp) {
          simState.layoutPaperZoom = nextZoom;
          applyPaperZoomTransform();
          return;
        }
        const vpRect = vp.getBoundingClientRect();
        const ptr = simState.lastPaperPointer || {};
        const effClientX = (typeof focalClientX === "number") ? focalClientX : (ptr.inside && typeof ptr.clientX === "number" ? ptr.clientX : null);
        const effClientY = (typeof focalClientY === "number") ? focalClientY : (ptr.inside && typeof ptr.clientY === "number" ? ptr.clientY : null);
        const hasClientPt = (typeof effClientX === "number" && typeof effClientY === "number");

        let cursorX = hasClientPt ? (effClientX - vpRect.left) : (vp.clientWidth / 2);
        let cursorY = hasClientPt ? (effClientY - vpRect.top) : (vp.clientHeight / 2);
        cursorX = Math.max(0, Math.min(vp.clientWidth, cursorX));
        cursorY = Math.max(0, Math.min(vp.clientHeight, cursorY));

        const now = performance.now();
        let worldX, worldY;
        if (
          isContinuousPinch &&
          paperPinchAnchor &&
          (now - paperPinchAnchor.ts < 260) &&
          Math.abs(cursorX - paperPinchAnchor.cursorX) < 14 &&
          Math.abs(cursorY - paperPinchAnchor.cursorY) < 14
        ) {
          worldX = paperPinchAnchor.worldX;
          worldY = paperPinchAnchor.worldY;
          paperPinchAnchor.cursorX = cursorX;
          paperPinchAnchor.cursorY = cursorY;
          paperPinchAnchor.ts = now;
        } else {
          worldX = (vp.scrollLeft + cursorX) / oldZoom;
          worldY = (vp.scrollTop + cursorY) / oldZoom;
          if (isContinuousPinch) {
            paperPinchAnchor = { worldX, worldY, cursorX, cursorY, ts: now };
          } else {
            paperPinchAnchor = null;
          }
        }

        simState.layoutPaperZoom = nextZoom;
        applyPaperZoomTransform();

        vp.scrollLeft = Math.max(0, Math.round(worldX * nextZoom - cursorX));
        vp.scrollTop = Math.max(0, Math.round(worldY * nextZoom - cursorY));
      });

      window.renderActiveCadLayout = simideBind__("renderActiveCadLayout", function() {
        ensureCadLayoutsInitialized();
        const layout = getActiveCadLayout();
        if (!layout) return;

        // Sync Sidebar Layout controls
        const selPaper = document.getElementById("layoutPaperSizeSelect");
        if (selPaper) selPaper.value = layout.paperSize || "A3";
        const selOrient = document.getElementById("layoutOrientationSelect");
        if (selOrient) selOrient.value = layout.orientation || "landscape";
        const selPlot = document.getElementById("layoutPlotStyleSelect");
        if (selPlot) selPlot.value = layout.plotStyle || "blueprint";
        const chkTb = document.getElementById("chkLayoutShowTitleBlock");
        if (chkTb) chkTb.checked = (layout.showTitleBlock !== false);

        const selActiveLay = document.getElementById("sidebarActiveLayoutSelect");
        if (selActiveLay) {
          selActiveLay.innerHTML = (simState.projectTree.layouts || []).map(l =>
            `<option value="${simideA6(l.id)}" ${l.id === layout.id ? 'selected' : ''}>📄 ${simideH6(l.name)} (${simideH6(l.paperSize || 'A3')} · ${(l.viewports || []).length} VP)</option>`
          ).join("");
        }

        applyPaperZoomTransform();

        const sheet = document.getElementById("layoutPaperSheet");
        const frame = document.getElementById("layoutPrintableFrame");
        const vpContainer = document.getElementById("layoutViewportsContainer");
        const tbEl = document.getElementById("layoutIsoTitleBlock");

        if (!sheet || !vpContainer) return;
        // Stable QA / export hooks: the sheet is the Paper Layout root, the container holds the viewports.
        sheet.setAttribute("data-simide-paper-root", "1");
        vpContainer.setAttribute("data-simide-layer", "viewports");
        simState.paperRenderSeq = (simState.paperRenderSeq || 0) + 1;

        const isDark = (layout.plotStyle === "blueprint");
        sheet.style.backgroundColor = isDark ? "#080d16" : "#ffffff";
        sheet.style.border = isDark ? "2px solid #334155" : "2px solid #0f172a";

        if (frame) {
          frame.style.borderColor = isDark ? "#38bdf8" : "#0f172a";
          frame.style.borderStyle = "dashed";
        }

        // Render Viewports inside #layoutViewportsContainer
        const availableSources = getAvailableCanvasSourcesForViewport();
        const vps = layout.viewports || [];

        let vpMarkup = "";
        if (vps.length === 0) {
          vpMarkup = `
            <div class="w-full h-full flex flex-col items-center justify-center text-center p-8">
              <div class="bg-slate-900/95 border border-slate-700 rounded-2xl p-6 max-w-md shadow-2xl space-y-3">
                <div class="text-2xl">📐</div>
                <div class="text-sm font-bold text-white">No Viewports on This Layout Sheet</div>
                <p class="text-xs text-slate-400">Click <strong>➕ Add New Viewport to Sheet</strong> in the <strong>Layout Sidebar</strong> on the left to capture a schematic canvas.</p>
                <button type="button" onclick="window.addLayoutViewport()" class="px-4 py-2 rounded-lg bg-emerald-500 text-slate-950 font-bold text-xs cursor-pointer">➕ Add Viewport Now</button>
              </div>
            </div>
          `;
        } else {
          vpMarkup = vps.map((vp, idx) => {
            const resolved = resolveSchematicBySourceKey(vp.sourceKey);
            const schem = resolved ? resolved.schematic : getRootMainSchematic();
            const headerH = 30;
            const innerW = Math.max(120, (vp.w || 600) - 4);
            const innerH = Math.max(90, (vp.h || 400) - headerH - 4);
            const cap = buildViewportCapturedCanvasHtml(schem, innerW, innerH, layout.plotStyle || "blueprint", vp.showGrid !== false, { view: `paper-${vp.id}`, pageId: viewportPageId(layout, vp), fitFrame: !!vp.fitFrame, frameTitleBlock: layout.showTitleBlock === false });
            const vpPages = (typeof getSchematicPages === "function") ? getSchematicPages(schem) : [];
            const pageOptionsHtml = `<option value="">Page: active</option>` + vpPages.map(pg =>
              `<option value="${simideA6(pg.id)}" ${pg.id === vp.pageId ? 'selected' : ''}>P.${simideH6(pg.num)} ${simideH6(String(pg.title || '').slice(0, 18))}</option>`).join("");
            const isSelected = (simState.selectedViewportId === vp.id);
            const borderCls = isSelected
              ? "border-2 border-amber-400 shadow-lg shadow-amber-500/20"
              : (isDark ? "border-2 border-cyan-500/60" : "border-2 border-slate-800");

            const optionsHtml = availableSources.map(src =>
              `<option value="${simideA6(src.key)}" ${src.key === vp.sourceKey ? 'selected' : ''}>${simideH6(src.label)}</option>`
            ).join("");

            const partsCnt = schem?.parts?.length || 0;
            const netsCnt = schem?.connections?.length || 0;

            return `
              <div id="cad-vp-${simideA6(vp.id)}" data-vp-id="${simideA6(vp.id)}" style="position:absolute; left:${vp.x}px; top:${vp.y}px; width:${vp.w}px; height:${vp.h}px;" class="rounded-lg overflow-hidden flex flex-col bg-slate-950 ${borderCls} transition-shadow">
                <!-- Viewport Header Bar (Drag to move + Canvas Selector Dropdown + Fit + Delete) -->
                <div data-vp-drag="${simideA6(vp.id)}" class="h-[30px] px-2 bg-slate-900/95 border-b border-slate-800 flex items-center justify-between gap-1.5 cursor-move shrink-0 z-30">
                  <div class="flex items-center gap-1.5 min-w-0 flex-1">
                    <span class="px-1.5 py-0.2 rounded bg-cyan-500/20 text-cyan-300 font-bold mono text-[9px] shrink-0">VP-${idx + 1}</span>
                    <select data-vp-source="${simideA6(vp.id)}" onmousedown="event.stopPropagation()" onchange="window.handleViewportSourceChange(${simideJs6(vp.id)}, this.value)" class="bg-slate-950 border border-slate-700 rounded px-1.5 py-0.5 text-[10px] text-amber-300 font-semibold mono truncate max-w-[290px] cursor-pointer" title="Choose Which Canvas or Sub-Assembly to Capture in This Viewport">
                      ${optionsHtml}
                    </select>
                    <select data-vp-page="${simideA6(vp.id)}" onmousedown="event.stopPropagation()" onchange="window.handleViewportPageChange(${simideJs6(vp.id)}, this.value)" class="bg-slate-950 border border-slate-700 rounded px-1 py-0.5 text-[9px] mono text-amber-200 max-w-[120px]" title="Schematic page shown by this viewport (Schematic view)">
                      ${pageOptionsHtml}
                    </select>
                    <span class="text-[9px] mono text-slate-400 shrink-0 hidden sm:inline">(${partsCnt} parts · ${netsCnt} nets · Scale 1:${(1 / cap.fitScale).toFixed(1)})</span>
                  </div>
                  <div class="flex items-center gap-1 shrink-0" onmousedown="event.stopPropagation()">
                    <button type="button" onclick="window.toggleViewportGrid(${simideJs6(vp.id)})" class="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[9px] mono ${vp.showGrid !== false ? 'text-cyan-300' : 'text-slate-500'} cursor-pointer" title="Toggle Viewport Grid">▦</button>
                    <button type="button" onclick="window.openViewportSourceInCanvas(${simideJs6(vp.id)})" class="px-1.5 py-0.5 rounded bg-cyan-500/15 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/30 text-[9px] font-bold cursor-pointer" title="Open This Schematic in Model Space (Canvas)">Edit ↗</button>
                    <button type="button" onclick="window.deleteLayoutViewport(${simideJs6(vp.id)})" class="px-1.5 py-0.5 rounded bg-rose-500/20 hover:bg-rose-500/35 text-rose-300 border border-rose-500/40 text-[9px] font-bold cursor-pointer" title="Delete Viewport">✕</button>
                  </div>
                </div>

                <!-- Captured Full-Canvas Schematic Content -->
                <div class="flex-1 min-h-0 relative overflow-hidden" onclick="window.selectCadViewport(${simideJs6(vp.id)})">
                  ${cap.html}
                </div>

                <!-- Bottom-Right Corner Resize Handle -->
                <div data-vp-resize="${simideA6(vp.id)}" class="w-4 h-4 absolute right-0 bottom-0 bg-amber-500/80 hover:bg-amber-400 text-slate-950 flex items-center justify-center text-[9px] font-bold cursor-se-resize z-40 rounded-tl" title="Drag to Resize Viewport">◢</div>
              </div>
            `;
          }).join("");
        }
        vpContainer.innerHTML = vpMarkup;
        // The viewports normalise their own icons right away (same result as the page-wide observer in
        // this file) and claim their nodes, so the observer does not re-scan the captured canvases.
        if (typeof simideClaimRenderedNodes === "function") simideClaimRenderedNodes(vpContainer.childNodes);
        if (typeof simideApplyProIconsIfNeeded === "function") simideApplyProIconsIfNeeded(vpContainer, vpMarkup);

        // Title block at bottom-right (ISO 7200 position)
        if (tbEl) {
          if (layout.showTitleBlock === false) {
            tbEl.classList.add("hidden");
          } else {
            tbEl.classList.remove("hidden");
            // ONE title block (src/03g simideTitleBlockSvg): same cells and drawing as the PDF writer below.
            const tbBox = layoutTitleBlockBox(layout);
            tbEl.className = "absolute right-6 bottom-6 z-30 pointer-events-auto shadow-xl";
            tbEl.style.backgroundColor = "";
            tbEl.style.width = `${tbBox.w}px`;
            tbEl.innerHTML = `<div class="relative" style="width:${tbBox.w}px;height:${tbBox.h}px">${layoutTitleBlockSvg(layout, tbBox)}
              <button type="button" onclick="window.promptEditTitleBlock()" class="absolute top-1 right-1 px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-amber-300 text-[8px] cursor-pointer" title="Edit title block (project fields apply to every page and layout)">✏️</button></div>`;
          }
        }

        // Mirror live OLED bitmaps: each viewport copy is matched to the Model canvas copy of the SAME
        // Device tag (queried inside the part element, never by a global id).
        vpContainer.querySelectorAll('canvas[data-simide-oled]').forEach(cv => {
          try {
            const partEl = cv.closest("[data-part-id]");
            const pid = partEl ? partEl.getAttribute("data-part-id") : "";
            const esc = (window.CSS && CSS.escape) ? CSS.escape(pid) : pid;
            const srcOled = (pid && document.querySelector(`#schematicPartsLayer [data-part-id="${esc}"] canvas[data-simide-oled]`))
              || document.querySelector("#schematicPartsLayer canvas[data-simide-oled]");
            if (srcOled && srcOled.width && srcOled.height) {
              const ctx = cv.getContext("2d");
              ctx.drawImage(srcOled, 0, 0, cv.width, cv.height);
            }
          } catch (e) {}
        });

        renderBottomFloatingLayoutTabs();
        if (typeof saveTreeToLocalStorage === "function") saveTreeToLocalStorage();
      });

      window.scrollBottomLayoutTabs = function(deltaX) {
        const wrap = document.getElementById("layoutBottomTabsScrollWrap");
        if (!wrap) return;
        wrap.scrollLeft += deltaX;
      };

      // Enable mouse-wheel horizontal scrolling on #layoutBottomTabsScrollWrap
      (function bindBottomLayoutTabsWheelScroll() {
        const wrap = document.getElementById("layoutBottomTabsScrollWrap");
        if (!wrap || wrap._wheelBound) return;
        wrap._wheelBound = true;
        wrap.addEventListener("wheel", (e) => {
          if (Math.abs(e.deltaY) > 0 || Math.abs(e.deltaX) > 0) {
            e.preventDefault();
            e.stopPropagation();
            wrap.scrollLeft += (e.deltaY !== 0 ? e.deltaY : e.deltaX);
          }
        }, { passive: false });
      })();

      function renderSidebarLayoutsList() {
        const container = document.getElementById("sidebarLayoutsListContainer");
        const countLbl = document.getElementById("lblSidebarLayoutsCount");
        const selActiveLay = document.getElementById("sidebarActiveLayoutSelect");
        ensureCadLayoutsInitialized();
        const layouts = simState.projectTree.layouts || [];
        const activeId = simState.projectTree.active_layout_id;
        const inPaperMode = (simState.canvasSpaceMode === "paper");

        if (countLbl) countLbl.textContent = String(layouts.length);
        if (selActiveLay) {
          selActiveLay.innerHTML = layouts.map(l =>
            `<option value="${simideA6(l.id)}" ${l.id === activeId ? 'selected' : ''}>📄 ${simideH6(l.name)} (${simideH6(l.paperSize || 'A3')} · ${(l.viewports || []).length} VP)</option>`
          ).join("");
        }
        if (!container) return;

        container.innerHTML = layouts.map((lay, idx) => {
          const isSelected = (lay.id === activeId);
          const isPaperActive = (inPaperMode && isSelected);
          const vpCount = (lay.viewports || []).length;
          return `
            <div data-sidebar-layout-item="${simideA6(lay.id)}" onclick="window.selectCadLayout(${simideJs6(lay.id)})" class="px-2 py-1.5 rounded-lg border transition flex items-center justify-between gap-1.5 cursor-pointer ${isPaperActive ? 'bg-amber-500/20 border-amber-400 text-amber-200 shadow-sm' : (isSelected ? 'bg-slate-800/90 border-cyan-500/50 text-slate-100' : 'bg-slate-950/80 hover:bg-slate-800/70 border-slate-800 text-slate-300')}">
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-1">
                  <span class="text-[10px]">📄</span>
                  <span class="font-bold mono text-[10px] truncate">${simideH6(lay.name)}</span>
                  ${isPaperActive ? '<span class="px-1 py-0.2 rounded bg-amber-500 text-slate-950 font-extrabold text-[8px] mono shrink-0">ACTIVE</span>' : ''}
                </div>
                <div class="text-[9px] mono text-cyan-300/90 pl-4">${simideH6(lay.paperSize || 'A3')} (${simideH6(lay.orientation || 'landscape')}) · ${vpCount} Viewport${vpCount === 1 ? '' : 's'}</div>
              </div>
              <div class="flex items-center gap-0.5 shrink-0" onclick="event.stopPropagation()">
                <button type="button" onclick="window.selectCadLayout(${simideJs6(lay.id)})" class="px-1.5 py-0.5 rounded bg-cyan-500/20 hover:bg-cyan-500/35 text-cyan-300 border border-cyan-500/30 font-bold text-[8px] mono cursor-pointer" title="Open Layout in Paper Space">Open</button>
                <button type="button" onclick="window.renameCadLayout(${simideJs6(lay.id)})" class="px-1 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-amber-300 text-[9px] cursor-pointer" title="Rename Layout">✏️</button>
                <button type="button" onclick="window.deleteCadLayout(${simideJs6(lay.id)})" class="px-1 py-0.5 rounded bg-rose-500/20 hover:bg-rose-500/35 text-rose-300 text-[9px] font-bold cursor-pointer" title="Delete Layout">✕</button>
              </div>
            </div>
          `;
        }).join("");
      }

      function renderBottomFloatingLayoutTabs() {
        if (document.getElementById("layoutBottomFloatingBar")?.getAttribute("data-removed") === "paper-layout") return; // bar removed (Request 35)
      window.renderBottomFloatingLayoutTabs = renderBottomFloatingLayoutTabs;
        const listEl = document.getElementById("layoutBottomTabsList");
        const btnModel = document.getElementById("btnBottomSwitchModel");
        ensureCadLayoutsInitialized();
        syncLayoutsToActiveNode();
        renderSidebarLayoutsList();
        if (typeof renderProjectTreeSidebar === "function") renderProjectTreeSidebar();
        if (!listEl) return;

        const layouts = simState.projectTree.layouts || [];
        const activeId = simState.projectTree.active_layout_id;
        const inPaperMode = (simState.canvasSpaceMode === "paper");

        if (btnModel) {
          btnModel.className = !inPaperMode
            ? "px-2.5 py-1 rounded-lg bg-cyan-500 text-slate-950 font-bold text-[11px] mono shrink-0 cursor-pointer transition shadow"
            : "px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-cyan-300 border border-cyan-500/30 font-semibold text-[11px] mono shrink-0 cursor-pointer transition";
        }

        listEl.innerHTML = layouts.map((lay) => {
          const isAct = (inPaperMode && lay.id === activeId);
          const vpCount = (lay.viewports || []).length;
          return `
            <div data-bottom-layout-tab="${simideA6(lay.id)}" onclick="window.selectCadLayout(${simideJs6(lay.id)})" ondblclick="window.renameCadLayout(${simideJs6(lay.id)})" class="px-2.5 py-1 rounded-lg border transition flex items-center gap-1.5 cursor-pointer shrink-0 ${isAct ? 'bg-amber-500 text-slate-950 border-amber-300 font-bold shadow-md' : 'bg-slate-900 hover:bg-slate-800 text-slate-200 border-slate-700'}">
              <span class="text-xs">📄</span>
              <span class="text-[11px] mono whitespace-nowrap">${simideH6(lay.name)}</span>
              <span class="px-1 py-0.2 rounded text-[9px] mono whitespace-nowrap ${isAct ? 'bg-slate-950/20 text-slate-950 font-bold' : 'bg-slate-800 text-cyan-300'}">${simideH6(lay.paperSize || 'A3')}·${vpCount}VP</span>
              <button type="button" onclick="event.stopPropagation(); window.renameCadLayout(${simideJs6(lay.id)})" class="px-1 rounded hover:bg-black/20 text-[9px] ${isAct ? 'text-slate-900' : 'text-amber-300'} cursor-pointer" title="Rename Layout Tab">✏️</button>
              <button type="button" onclick="event.stopPropagation(); window.deleteCadLayout(${simideJs6(lay.id)})" class="px-1 rounded hover:bg-rose-500/30 text-[10px] ${isAct ? 'text-slate-950 font-extrabold' : 'text-rose-400'} cursor-pointer" title="Delete Layout Tab">✕</button>
            </div>
          `;
        }).join("");
      }

      // Layout Tab Actions (Select, Add, Clone, Rename, Delete)
      window.selectCadLayout = simideBind__("selectCadLayout", function(layoutId) {
        ensureCadLayoutsInitialized();
        simState.projectTree.active_layout_id = layoutId;
        syncLayoutsToActiveNode();
        // Automatically switch canvas view to Paper Space and open the Layout sidebar tab!
        switchCanvasSpaceMode("paper", layoutId);
        if (simState.activeSidebarTab !== "layout") {
          simState.activeSidebarTab = "layout";
          simState.projectTree.active_sidebar_tab = "layout";
          applySidebarVisibility();
        }
        setTimeout(() => {
          const activeTabEl = document.querySelector(`[data-bottom-layout-tab="${layoutId}"]`);
          if (activeTabEl && typeof activeTabEl.scrollIntoView === "function") {
            activeTabEl.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
          }
        }, 25);
      });

      window.addNewCadLayout = function(customName = null, paperSize = "A3") {
        ensureCadLayoutsInitialized();
        const layouts = simState.projectTree.layouts;
        const idx = layouts.length + 1;
        const name = customName || `Layout ${idx} (${paperSize})`;
        const newId = `layout_${Date.now()}_${idx}`;
        const dim = PAPER_SIZES_SPECS[paperSize] || PAPER_SIZES_SPECS.A3;

        const newLayout = {
          id: newId,
          name,
          paperSize,
          orientation: "landscape",
          plotStyle: "blueprint",
          showTitleBlock: true,
          drawingTitle: name.toUpperCase(),
          viewports: [
            {
              id: `vp_${Date.now()}`,
              title: "VP-1: Main Assembly Schematic",
              sourceKey: simState.activeSubAssemblyId ? `active:sub:${simState.activeSubAssemblyId}` : "active:main",
              x: 18,
              y: 18,
              w: dim.pxW - 72,
              h: dim.pxH - 175,
              scaleMode: "fit",
              customScale: 1.0,
              showHeader: true,
              showGrid: true
            }
          ]
        };
        layouts.push(newLayout);
        selectCadLayout(newId);
        showToast(`➕ Created new layout '${name}'`, "success");
        return newLayout;
      };

      window.cloneActiveCadLayout = function() {
        const cur = getActiveCadLayout();
        if (!cur) return;
        const copy = JSON.parse(JSON.stringify(cur));
        copy.id = `layout_${Date.now()}`;
        copy.name = `${cur.name} (Copy)`;
        simState.projectTree.layouts.push(copy);
        selectCadLayout(copy.id);
        showToast(`📑 Duplicated layout '${copy.name}'`, "success");
      };

      window.renameCadLayout = function(layoutId) {
        const lay = (simState.projectTree?.layouts || []).find(l => l.id === layoutId);
        if (!lay) return;
        const nextName = window.prompt("Enter new name for this CAD Layout tab:", lay.name);
        if (!nextName || !nextName.trim()) return;
        lay.name = nextName.trim();
        lay.drawingTitle = nextName.trim().toUpperCase();
        renderActiveCadLayout();
        showToast(`✏️ Renamed layout to '${lay.name}'`, "info");
      };

      window.deleteCadLayout = function(layoutId) {
        ensureCadLayoutsInitialized();
        const layouts = simState.projectTree.layouts;
        const target = layouts.find(l => l.id === layoutId);
        if (!target) return;
        if (layouts.length <= 1) {
          simState.projectTree.layouts = [getDefaultCadLayouts()[0]];
          simState.projectTree.active_layout_id = simState.projectTree.layouts[0].id;
          renderActiveCadLayout();
          showToast("🔄 Reset last remaining layout to default Layout 1", "info");
          return;
        }
        simState.projectTree.layouts = layouts.filter(l => l.id !== layoutId);
        if (simState.projectTree.active_layout_id === layoutId) {
          simState.projectTree.active_layout_id = simState.projectTree.layouts[0].id;
        }
        renderActiveCadLayout();
        showToast(`🗑️ Deleted layout '${target.name}'`, "warn");
      };

      // ======================================================================
      // NODE MASTER BUNDLE (node_project.simide.json) & FOLDER LOAD/SAVE ENGINE
      // ======================================================================
      window.downloadNodeLayoutsFile = function(nodeId = null) {
        syncDiagramJsonTextFromSchematic();
        syncLayoutsToActiveNode();
        const lookupId = nodeId || simState.projectTree?.active_node_id;
        const node = (simState.projectTree?.nodes || []).find(n => n.id === lookupId);
        if (!node) return;
        const payloadObj = {
          version: 1,
          editor: "simide",
          node_id: node.id,
          node_name: node.name,
          folder: node.folder || node.name,
          active_layout_id: node.active_layout_id || (node.layouts?.[0]?.id || "layout_1"),
          layouts: node.layouts || getDefaultCadLayouts(node.target_key === "mega2" ? "mega2" : "mega1")
        };
        const jsonStr = JSON.stringify(payloadObj, null, 2);
        node.layouts_file = node.layouts_file || "layouts.json";
        node.layouts_content = jsonStr;
        saveTreeToLocalStorage();
        fetch(`${simState.bridgeUrl}/sim/save_disk_file`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ rel_path: `projects/${node.folder || node.name}/${node.layouts_file}`, content: jsonStr })
        }).catch(() => {});

        const blob = new Blob([jsonStr], { type: "application/json;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = node.layouts_file || "layouts.json";
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        showToast(`💾 Saved & downloaded ${node.layouts_file} (${payloadObj.layouts.length} layouts) for '${node.name}'`, "success");
      };

      window.buildNodeMasterBundleObject = simideBind__("buildNodeMasterBundleObject", function(nodeId = null) {
        syncDiagramJsonTextFromSchematic();
        syncLayoutsToActiveNode();
        const lookupId = nodeId || simState.projectTree?.active_node_id;
        const node = (simState.projectTree?.nodes || []).find(n => n.id === lookupId);
        if (!node) return null;

        let diagObj = null;
        if (node.id === simState.projectTree.active_node_id) {
          const rootSchem = getRootMainSchematic();
          rootSchem.layouts = node.layouts;
          rootSchem.active_layout_id = node.active_layout_id;
          diagObj = serializeCleanSchematicObject(rootSchem, true);
        } else {
          try {
            diagObj = JSON.parse(node.diagram_content || '{"parts":[],"connections":[]}');
          } catch (e) {
            diagObj = { version: 1, editor: "simide", parts: [], connections: [] };
          }
          diagObj.layouts = node.layouts || [];
          diagObj.active_layout_id = node.active_layout_id || (node.layouts?.[0]?.id || "layout_1");
        }

        const subFilesMap = {};
        (diagObj.parts || []).filter(p => p.sub_file && p.sub_schematic).forEach(p => {
          subFilesMap[p.sub_file] = p.sub_schematic;
        });

        return {
          simide_bundle_version: "2.9",
          generated_at: new Date().toISOString(),
          node_id: node.id,
          node_name: node.name,
          folder: node.folder || node.name,
          target_key: node.target_key || "mega1",
          board_id: node.board_id || "simide-arduino-mega",
          manifest: {
            master_bundle_file: node.master_bundle_file || "node_project.simide.json",
            ino_file: node.ino_file || "",
            companion_ino_file: node.companion_ino_file || "",
            diagram_file: node.diagram_file || "diagram.json",
            layouts_file: node.layouts_file || "layouts.json",
            sub_assembly_files: Object.keys(subFilesMap),
            pio_file: node.pio_file || "platformio.ini",
            toml_file: node.toml_file || "simide.toml"
          },
          files: {
            ino_content: node.ino_content || "",
            companion_ino_content: node.companion_ino_content || "",
            ino_files: (typeof ensureNodeInoFiles === "function") ? ensureNodeInoFiles(node) : (node.ino_files || []),
            deleted_ino_files: node.deleted_ino_files || [],
            diagram: diagObj,
            sub_files: subFilesMap,
            layouts: node.layouts || [],
            active_layout_id: node.active_layout_id || (node.layouts?.[0]?.id || "layout_1"),
            pio_content: node.pio_content || "",
            toml_content: node.toml_content || ""
          }
        };
      });

      window.downloadNodeMasterBundle = function(nodeId = null) {
        const bundle = buildNodeMasterBundleObject(nodeId);
        if (!bundle) return;
        const jsonStr = JSON.stringify(bundle, null, 2);
        const filename = bundle.manifest?.master_bundle_file || "node_project.simide.json";
        fetch(`${simState.bridgeUrl}/sim/save_disk_file`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ rel_path: `projects/${bundle.folder || bundle.node_name}/${filename}`, content: jsonStr })
        }).catch(() => {});
        const blob = new Blob([jsonStr], { type: "application/json;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        showToast(`💾 Downloaded Master Node Bundle '${filename}' (Includes .ino, diagram.json, ${bundle.manifest.sub_assembly_files.length} sub-assemblies & ${bundle.files.layouts.length} CAD layouts)`, "success");
      };

      window.applyNodeMasterBundleObjectToNode = simideBind__("applyNodeMasterBundleObjectToNode", function(targetNodeId, parsedObj, sourceFilename = "node_project.simide.json") {
        let node = (simState.projectTree?.nodes || []).find(n => n.id === targetNodeId);
        if (!node) {
          node = (simState.projectTree?.nodes || []).find(n => n.id === simState.projectTree.active_node_id) || simState.projectTree.nodes[0];
        }
        if (!node) return;

        // Case A: Full node_project.simide.json bundle
        if (parsedObj && parsedObj.simide_bundle_version && parsedObj.files) {
          const mf = parsedObj.manifest || {};
          const fl = parsedObj.files || {};
          if (parsedObj.node_name) node.name = parsedObj.node_name;
          if (parsedObj.folder) node.folder = parsedObj.folder;
          if (parsedObj.target_key) node.target_key = parsedObj.target_key;
          if (parsedObj.board_id) node.board_id = parsedObj.board_id;

          node.master_bundle_file = sourceFilename;
          if (mf.ino_file) node.ino_file = mf.ino_file;
          if (typeof fl.ino_content === "string" && fl.ino_content.length > 0) node.ino_content = fl.ino_content;
          if (mf.companion_ino_file) node.companion_ino_file = mf.companion_ino_file;
          if (typeof fl.companion_ino_content === "string" && fl.companion_ino_content.length > 0) node.companion_ino_content = fl.companion_ino_content;
          if (Array.isArray(fl.deleted_ino_files)) node.deleted_ino_files = fl.deleted_ino_files;
          if (Array.isArray(fl.ino_files)) node.ino_files = fl.ino_files;
          if (mf.pio_file) node.pio_file = mf.pio_file;
          if (typeof fl.pio_content === "string" && fl.pio_content.length > 0) node.pio_content = fl.pio_content;
          if (mf.toml_file) node.toml_file = mf.toml_file;
          if (typeof fl.toml_content === "string" && fl.toml_content.length > 0) node.toml_content = fl.toml_content;

          if (fl.sub_files && typeof fl.sub_files === "object") {
            node.sub_files_content = {};
            Object.entries(fl.sub_files).forEach(([k, v]) => {
              node.sub_files_content[k] = typeof v === "string" ? v : JSON.stringify(v, null, 2);
            });
          }

          if (Array.isArray(fl.layouts) && fl.layouts.length > 0) {
            node.layouts = fl.layouts;
            node.active_layout_id = fl.active_layout_id || fl.layouts[0].id;
            node.layouts_file = mf.layouts_file || "layouts.json";
          }

          if (fl.diagram && Array.isArray(fl.diagram.parts)) {
            node.diagram_file = mf.diagram_file || "diagram.json";
            fl.diagram.layouts = node.layouts;
            fl.diagram.active_layout_id = node.active_layout_id;
            node.diagram_content = JSON.stringify(fl.diagram, null, 2);
          }

          saveTreeToLocalStorage();
          loadNodeIntoWorkspace(node.id, true);
          showToast(`📦 Loaded Master Node '${node.name}' from '${sourceFilename}' (.ino + diagram.json + ${Object.keys(node.sub_files_content || {}).length} sub-assemblies + ${(node.layouts || []).length} layouts)!`, "success");
          return;
        }

        // Case B: Enhanced diagram.json (containing parts, sub_schematic, layouts, and optional node_manifest)
        if (parsedObj && Array.isArray(parsedObj.parts)) {
          node.diagram_file = sourceFilename;
          if (Array.isArray(parsedObj.layouts) && parsedObj.layouts.length > 0) {
            node.layouts = parsedObj.layouts;
            node.active_layout_id = parsedObj.active_layout_id || parsedObj.layouts[0].id;
          }
          node.sub_files_content = node.sub_files_content || {};
          parsedObj.parts.forEach(p => {
            if (p.sub_file && p.sub_schematic) {
              node.sub_files_content[p.sub_file] = JSON.stringify(p.sub_schematic, null, 2);
            }
          });
          node.diagram_content = JSON.stringify(parsedObj, null, 2);
          saveTreeToLocalStorage();
          loadNodeIntoWorkspace(node.id, true);
          showToast(`📂 Loaded Node Schematic '${sourceFilename}' (${parsedObj.parts.length} parts, ${Object.keys(node.sub_files_content).length} sub-assemblies, ${(node.layouts || []).length} layouts)!`, "success");
          return;
        }

        // Case C: Standalone layouts.json
        if (parsedObj && Array.isArray(parsedObj.layouts)) {
          node.layouts = parsedObj.layouts;
          node.active_layout_id = parsedObj.active_layout_id || parsedObj.layouts[0]?.id;
          node.layouts_file = sourceFilename;
          saveTreeToLocalStorage();
          loadNodeIntoWorkspace(node.id, true);
          showToast(`📐 Loaded ${node.layouts.length} CAD Layouts from '${sourceFilename}'!`, "success");
        }
      });

      let pendingBundleNodeId = null;
      const bundleInputEl = document.getElementById("treeHiddenNodeBundleInput");
      window.triggerLoadNodeBundleFile = function(nodeId = null) {
        pendingBundleNodeId = nodeId || simState.projectTree?.active_node_id || "node_mega1";
        if (!bundleInputEl) return;
        bundleInputEl.value = "";
        bundleInputEl.click();
      };
      if (bundleInputEl) {
        bundleInputEl.addEventListener("change", async (ev) => {
          const f = ev.target.files?.[0];
          if (!f) return;
          try {
            const txt = await f.text();
            const parsed = JSON.parse(txt);
            applyNodeMasterBundleObjectToNode(pendingBundleNodeId, parsed, f.name);
          } catch (err) {
            showToast(`❌ Could not parse JSON file '${f.name}': ${err.message}`, "error");
          }
        });
      }

      let pendingFolderNodeId = null;
      const folderInputEl = document.getElementById("treeHiddenNodeFolderInput");
      window.triggerLoadNodeFolder = function(nodeId = null) {
        pendingFolderNodeId = nodeId || simState.projectTree?.active_node_id || "node_mega1";
        if (!folderInputEl) return;
        folderInputEl.value = "";
        folderInputEl.click();
      };
      if (folderInputEl) {
        folderInputEl.addEventListener("change", async (ev) => {
          const fileList = Array.from(ev.target.files || []);
          if (fileList.length === 0) return;
          const targetId = pendingFolderNodeId || simState.projectTree?.active_node_id;
          let node = (simState.projectTree?.nodes || []).find(n => n.id === targetId) || simState.projectTree.nodes[0];
          if (!node) return;

          // If node_project.simide.json is present in the folder, load it first as base!
          const masterFile = fileList.find(f => f.name === "node_project.simide.json" || f.name.endsWith(".simide.json"));
          if (masterFile) {
            try {
              const masterObj = JSON.parse(await masterFile.text());
              applyNodeMasterBundleObjectToNode(node.id, masterObj, masterFile.name);
            } catch (e) {}
          }

          node.sub_files_content = node.sub_files_content || {};
          let loadedCount = 0;

          for (const f of fileList) {
            const fname = f.name;
            const low = fname.toLowerCase();
            const text = await f.text();
            if (low.endsWith(".ino")) {
              node.deleted_ino_files = (node.deleted_ino_files || []).filter(x => x !== fname);
              node.ino_files = Array.isArray(node.ino_files) ? node.ino_files : [];
              const meta = (typeof classifyInoRoleAndBoard === "function")
                ? classifyInoRoleAndBoard(fname, text, node.board_id)
                : { role: low.includes("esp32") ? "bridge" : "mcu", board_id: low.includes("esp32") ? "board-esp32-c3-devkitm-1" : (node.board_id || "simide-arduino-mega"), chip_label: low.includes("esp32") ? "ESP32-C3" : "Mega 2560" };
              const ex = node.ino_files.find(x => x && x.filename === fname);
              if (ex) {
                ex.content = text;
                ex.role = meta.role;
                ex.board_id = meta.board_id;
                ex.chip_label = meta.chip_label;
              } else {
                node.ino_files.push({
                  filename: fname,
                  role: meta.role,
                  board_id: meta.board_id,
                  chip_label: meta.chip_label,
                  content: text,
                  active: false
                });
              }
              if (meta.role === "bridge") {
                if (!masterFile || !node.companion_ino_file) {
                  node.companion_ino_file = fname;
                  node.companion_ino_content = text;
                }
              } else {
                if (!masterFile || !node.ino_file) {
                  node.ino_file = fname;
                  node.ino_content = text;
                }
              }
              loadedCount++;
            } else if (low === "diagram.json") {
              node.diagram_file = fname;
              node.diagram_content = text;
              try {
                const dObj = JSON.parse(text);
                if (Array.isArray(dObj.layouts) && dObj.layouts.length > 0) {
                  node.layouts = dObj.layouts;
                  node.active_layout_id = dObj.active_layout_id || dObj.layouts[0].id;
                }
              } catch (e) {}
              loadedCount++;
            } else if (low === "layouts.json") {
              try {
                const lObj = JSON.parse(text);
                const arr = Array.isArray(lObj) ? lObj : lObj.layouts;
                if (Array.isArray(arr) && arr.length > 0) {
                  node.layouts_file = fname;
                  node.layouts = arr;
                  node.active_layout_id = lObj.active_layout_id || arr[0].id;
                  loadedCount++;
                }
              } catch (e) {}
            } else if (low.startsWith("sub_") && low.endsWith(".json")) {
              node.sub_files_content[fname] = text;
              loadedCount++;
            } else if (low === "platformio.ini") {
              node.pio_file = fname;
              node.pio_content = text;
              loadedCount++;
            } else if (low.endsWith(".toml")) {
              node.toml_file = fname;
              node.toml_content = text;
              loadedCount++;
            }
          }

          saveTreeToLocalStorage();
          loadNodeIntoWorkspace(node.id, true);
          showToast(`📁 Auto-loaded ${loadedCount} files from folder into node '${node.name}'!`, "success");
        });
      }

      // Viewport Management (Add, Change Source, Presets, Delete, Drag & Resize)
      window.addLayoutViewport = function(sourceKey = null) {
        if (simState.canvasSpaceMode !== "paper") {
          switchCanvasSpaceMode("paper");
        }
        const lay = getActiveCadLayout();
        if (!lay) return;
        lay.viewports = lay.viewports || [];
        const sources = getAvailableCanvasSourcesForViewport();
        const chosenSource = sourceKey || (sources[lay.viewports.length % sources.length]?.key || "active:main");
        const offset = (lay.viewports.length % 5) * 32;
        const newVp = {
          id: `vp_${Date.now()}_${lay.viewports.length + 1}`,
          title: `VP-${lay.viewports.length + 1}`,
          sourceKey: chosenSource,
          x: 28 + offset,
          y: 28 + offset,
          w: 620,
          h: 430,
          scaleMode: "fit",
          customScale: 1.0,
          showHeader: true,
          showGrid: true
        };
        lay.viewports.push(newVp);
        simState.selectedViewportId = newVp.id;
        renderActiveCadLayout();
        showToast(`➕ Added new Viewport (VP-${lay.viewports.length}) capturing '${chosenSource}'`, "success");
        return newVp;
      };

      window.handleViewportPageChange = function(vpId, pageId) {
        const lay = getActiveCadLayout();
        const vp = (lay?.viewports || []).find(v => v.id === vpId);
        if (!vp) return;
        if (pageId) vp.pageId = String(pageId); else delete vp.pageId;
        renderActiveCadLayout();
        showToast(pageId ? `📐 Viewport locked to page ${pageId}` : "📐 Viewport follows the active page", "info");
      };

      window.handleViewportSourceChange = function(vpId, newSourceKey) {
        const lay = getActiveCadLayout();
        const vp = (lay?.viewports || []).find(v => v.id === vpId);
        if (!vp) return;
        vp.sourceKey = newSourceKey;
        renderActiveCadLayout();
        const resolved = resolveSchematicBySourceKey(newSourceKey);
        showToast(`📐 Viewport now capturing entire canvas: ${resolved?.shortLabel || newSourceKey}`, "info");
      };

      window.deleteLayoutViewport = function(vpId) {
        const lay = getActiveCadLayout();
        if (!lay) return;
        lay.viewports = (lay.viewports || []).filter(v => v.id !== vpId);
        if (simState.selectedViewportId === vpId) simState.selectedViewportId = null;
        renderActiveCadLayout();
        showToast("🗑️ Removed viewport from layout sheet", "info");
      };

      window.selectCadViewport = function(vpId) {
        simState.selectedViewportId = vpId;
        renderActiveCadLayout();
      };

      window.toggleViewportGrid = function(vpId) {
        const lay = getActiveCadLayout();
        const vp = (lay?.viewports || []).find(v => v.id === vpId);
        if (!vp) return;
        vp.showGrid = (vp.showGrid === false);
        renderActiveCadLayout();
      };

      window.openViewportSourceInCanvas = function(vpId) {
        const lay = getActiveCadLayout();
        const vp = (lay?.viewports || []).find(v => v.id === vpId);
        if (!vp) return;
        const sk = vp.sourceKey || "active:main";
        switchCanvasSpaceMode("model");
        if (sk === "active:main") {
          if (simState.activeSubAssemblyId) closeSubAssemblyView();
        } else if (sk.startsWith("active:sub:")) {
          const subId = sk.split(":")[2];
          openSubAssemblyView(subId);
        } else if (sk.startsWith("node:")) {
          const parts = sk.split(":");
          const nId = parts[1];
          if (typeof handleTreeNodeClick === "function") handleTreeNodeClick(nId);
          if (parts[2] === "sub" && parts[3]) {
            openSubAssemblyView(parts[3]);
          }
        }
      };

      window.applyLayoutViewportPreset = function(presetType) {
        if (simState.canvasSpaceMode !== "paper") {
          switchCanvasSpaceMode("paper");
        }
        const lay = getActiveCadLayout();
        if (!lay) return;
        const dim = getPaperDimensionsPx(lay);
        const usableW = dim.w - 48;
        const usableH = dim.h - (lay.showTitleBlock === false ? 48 : 165);

        if (presetType === "single") {
          lay.viewports = [
            {
              id: `vp_single_${Date.now()}`,
              title: "VP-1: Full Sheet Schematic",
              sourceKey: "active:main",
              x: 12,
              y: 12,
              w: usableW - 12,
              h: usableH - 12,
              scaleMode: "fit",
              customScale: 1.0,
              showHeader: true,
              showGrid: true
            }
          ];
          renderActiveCadLayout();
          showToast("🔲 Applied Single Full-Sheet Viewport layout", "success");
          return;
        }

        const sources = getAvailableCanvasSourcesForViewport().filter(s => s.key.startsWith("active:"));
        const count = Math.max(1, sources.length);
        const cols = count === 1 ? 1 : 2;
        const rows = Math.ceil(count / cols);
        const cellW = Math.floor((usableW - 24) / cols);
        const cellH = Math.floor((dim.h - 64) / rows);

        lay.viewports = sources.map((src, i) => {
          const r = Math.floor(i / cols);
          const c = i % cols;
          const isBottomRight = (r === rows - 1 && c === cols - 1 && lay.showTitleBlock !== false);
          return {
            id: `vp_grid_${i + 1}`,
            title: `VP-${i + 1}: ${src.shortLabel}`,
            sourceKey: src.key,
            x: 12 + c * (cellW + 10),
            y: 12 + r * (cellH + 10),
            w: cellW - 6,
            h: isBottomRight ? Math.max(220, cellH - 135) : (cellH - 6),
            scaleMode: "fit",
            customScale: 1.0,
            showHeader: true,
            showGrid: true
          };
        });
        renderActiveCadLayout();
        showToast(`⊞ Arranged ${lay.viewports.length} Viewports (Main Schematic + All Sub-Assemblies) on sheet!`, "success");
      };

      window.toggleLayoutTitleBlock = function(show) {
        const lay = getActiveCadLayout();
        if (!lay) return;
        lay.showTitleBlock = Boolean(show);
        renderActiveCadLayout();
      };

      window.promptEditTitleBlock = function() {
        const lay = getActiveCadLayout();
        if (!lay) return;
        if (typeof simideOpenTitleBlockEditor === "function") simideOpenTitleBlockEditor({ layout: lay });
        else { simideEditTitleBlock({ layout: lay }); renderActiveCadLayout(); }
      };

      window.adjustLayoutPaperZoom = function(delta) {
        const ptr = simState.lastPaperPointer || {};
        setLayoutPaperZoom(
          (simState.layoutPaperZoom || 0.78) + delta,
          ptr.inside ? ptr.clientX : null,
          ptr.inside ? ptr.clientY : null,
          false
        );
      };

      window.fitLayoutPaperToScreen = simideBind__("fitLayoutPaperToScreen", function(centerSheet = true) {
        const desk = document.getElementById("layoutPaperDeskViewport");
        const lay = getActiveCadLayout();
        if (!desk || !lay) return;
        const dim = getPaperDimensionsPx(lay);
        const availW = Math.max(600, (desk.clientWidth || 1200) - 60);
        const availH = Math.max(420, (desk.clientHeight || 680) - 70);
        const fitZ = Math.min(availW / dim.w, availH / dim.h, 1.1);
        simState.layoutPaperZoom = Math.max(0.42, +fitZ.toFixed(2));
        applyPaperZoomTransform();

        if (centerSheet) {
          const planeW = dim.w + PAPER_PAD_X * 2;
          const centerX = (planeW / 2) * simState.layoutPaperZoom;
          desk.scrollLeft = Math.max(0, Math.round(centerX - (desk.clientWidth || 1200) / 2));
          // Position scrollTop so the top margin of the paper sheet is comfortably in view!
          desk.scrollTop = Math.max(0, Math.round((PAPER_PAD_Y - 24) * simState.layoutPaperZoom));
        }
      });

      window.fitAllViewportsInActiveLayout = function() {
        renderActiveCadLayout();
        showToast("🎯 All viewports fitted to capture 100% of their schematic canvases!", "success");
      };

      // Interactive Drag & Resize for CAD Viewports + Paper Desk Panning & Cursor-Centered Pinch-In/Out Zoom!
      (function initCadViewportDragResizeAndPaperPinchPan() {
        let vpDragState = null;
        let paperPanState = null;
        const paperDesk = document.getElementById("layoutPaperDeskViewport");

        if (paperDesk) {
          paperDesk.addEventListener("mousemove", (e) => {
            simState.lastPaperPointer.clientX = e.clientX;
            simState.lastPaperPointer.clientY = e.clientY;
            simState.lastPaperPointer.inside = true;
          });
          paperDesk.addEventListener("mouseenter", (e) => {
            simState.lastPaperPointer.clientX = e.clientX;
            simState.lastPaperPointer.clientY = e.clientY;
            simState.lastPaperPointer.inside = true;
          });
          paperDesk.addEventListener("mouseleave", () => {
            simState.lastPaperPointer.inside = false;
          });

          // Cursor-Centered Pinch-In / Pinch-Out Zoom on Paper Space
          paperDesk.addEventListener("wheel", (e) => {
            if (e.ctrlKey || e.metaKey) {
              e.preventDefault();
              simState.lastPaperPointer.clientX = e.clientX;
              simState.lastPaperPointer.clientY = e.clientY;
              simState.lastPaperPointer.inside = true;
              const clampedDelta = Math.max(-60, Math.min(60, e.deltaY));
              const zoomFactor = Math.exp(-clampedDelta * 0.0085);
              const targetZoom = (simState.layoutPaperZoom || 0.78) * zoomFactor;
              setLayoutPaperZoom(targetZoom, e.clientX, e.clientY, true);
            }
          }, { passive: false });

          let paperGestureBaseZoom = 0.78;
          paperDesk.addEventListener("gesturestart", (e) => {
            e.preventDefault();
            paperGestureBaseZoom = simState.layoutPaperZoom || 0.78;
          });
          paperDesk.addEventListener("gesturechange", (e) => {
            e.preventDefault();
            if (typeof e.scale === "number") {
              const fx = (typeof e.clientX === "number" && e.clientX > 0) ? e.clientX : simState.lastPaperPointer.clientX;
              const fy = (typeof e.clientY === "number" && e.clientY > 0) ? e.clientY : simState.lastPaperPointer.clientY;
              setLayoutPaperZoom(paperGestureBaseZoom * e.scale, fx, fy, true);
            }
          });

          // Click-and-Drag Panning on Paper Space Desk
          paperDesk.addEventListener("mousedown", (e) => {
            if (e.button !== 0 && e.button !== 1) return;
            if (e.target.closest("[data-vp-resize]") || e.target.closest("[data-vp-drag]") || e.target.closest("select") || e.target.closest("button")) {
              return;
            }
            paperPanState = {
              startX: e.clientX,
              startY: e.clientY,
              origScrollLeft: paperDesk.scrollLeft,
              origScrollTop: paperDesk.scrollTop,
              moved: false
            };
          });
        }

        window.addEventListener("mousedown", (e) => {
          const resizeEl = e.target?.closest("[data-vp-resize]");
          const dragEl = e.target?.closest("[data-vp-drag]");
          if (!resizeEl && !dragEl) return;
          if (e.target?.tagName === "SELECT" || e.target?.tagName === "BUTTON") return;

          const lay = getActiveCadLayout();
          if (!lay) return;
          const vpId = (resizeEl || dragEl).getAttribute(resizeEl ? "data-vp-resize" : "data-vp-drag");
          const vp = (lay.viewports || []).find(v => v.id === vpId);
          if (!vp) return;

          e.preventDefault();
          e.stopPropagation();
          simState.selectedViewportId = vpId;
          vpDragState = {
            mode: resizeEl ? "resize" : "move",
            vp,
            startX: e.clientX,
            startY: e.clientY,
            origX: vp.x,
            origY: vp.y,
            origW: vp.w,
            origH: vp.h
          };
        });

        window.addEventListener("mousemove", (e) => {
          if (vpDragState) {
            const z = simState.layoutPaperZoom || 0.78;
            const dx = (e.clientX - vpDragState.startX) / z;
            const dy = (e.clientY - vpDragState.startY) / z;
            const vp = vpDragState.vp;
            const domEl = document.getElementById(`cad-vp-${vp.id}`);

            if (vpDragState.mode === "move") {
              vp.x = Math.max(0, Math.round(vpDragState.origX + dx));
              vp.y = Math.max(0, Math.round(vpDragState.origY + dy));
              if (domEl) {
                domEl.style.left = `${vp.x}px`;
                domEl.style.top = `${vp.y}px`;
              }
            } else {
              vp.w = Math.max(220, Math.round(vpDragState.origW + dx));
              vp.h = Math.max(160, Math.round(vpDragState.origH + dy));
              if (domEl) {
                domEl.style.width = `${vp.w}px`;
                domEl.style.height = `${vp.h}px`;
              }
            }
            return;
          }
          if (paperPanState && paperDesk) {
            const dx = e.clientX - paperPanState.startX;
            const dy = e.clientY - paperPanState.startY;
            if (Math.abs(dx) > 3 || Math.abs(dy) > 3) paperPanState.moved = true;
            if (paperPanState.moved) {
              paperDesk.scrollLeft = paperPanState.origScrollLeft - dx;
              paperDesk.scrollTop = paperPanState.origScrollTop - dy;
            }
          }
        });

        window.addEventListener("mouseup", () => {
          paperPanState = null;
          if (!vpDragState) return;
          vpDragState = null;
          renderActiveCadLayout();
        });
      })();

      // Sidebar Layout Paper Size / Orientation / Plot Style change listeners
      document.getElementById("layoutPaperSizeSelect")?.addEventListener("change", (e) => {
        const lay = getActiveCadLayout();
        if (!lay) return;
        lay.paperSize = e.target.value;
        if (simState.canvasSpaceMode !== "paper") switchCanvasSpaceMode("paper");
        fitLayoutPaperToScreen(true);
        renderActiveCadLayout();
        showToast(`📐 Paper size set to ${PAPER_SIZES_SPECS[lay.paperSize]?.name || lay.paperSize}`, "info");
      });

      document.getElementById("layoutOrientationSelect")?.addEventListener("change", (e) => {
        const lay = getActiveCadLayout();
        if (!lay) return;
        lay.orientation = e.target.value;
        if (simState.canvasSpaceMode !== "paper") switchCanvasSpaceMode("paper");
        fitLayoutPaperToScreen(true);
        renderActiveCadLayout();
        showToast(`🔄 Paper orientation set to ${lay.orientation.toUpperCase()}`, "info");
      });

      document.getElementById("layoutPlotStyleSelect")?.addEventListener("change", (e) => {
        const lay = getActiveCadLayout();
        if (!lay) return;
        lay.plotStyle = e.target.value;
        if (simState.canvasSpaceMode !== "paper") switchCanvasSpaceMode("paper");
        renderActiveCadLayout();
      });

      // Initialize the Bottom Floating Layout Tabs immediately on startup
      renderBottomFloatingLayoutTabs();

      // ======================================================================
      // 100% UNIFIED TRUE VECTOR PDF 1.4 COMPILER (DIRECT FROM #layoutPaperSheet DOM + SVG)
      // - Uses the exact same renderer as Layout View (renderActiveCadLayout -> buildViewportCapturedCanvasHtml)
      // - Exports 100% crisp Vector Paths, Vector Boards/Sensors, Arranged Wires, Jump Bridges (⌒), Junction Dots (●), and Selectable Vector Text
      // - Supports User-Selectable Save Directory Picker (Native macOS/Windows Dialog + Browser Save File Picker)
      // ======================================================================
      const SVG_DEF_FILL_MAP = {
        "url(#wokwiMegaPcb)": "#005c7a",
        "url(#wokwiMetalShell)": "#cbd5e1",
        "url(#wokwiCanBezel)": "#cbd5e1",
        "url(#wokwiHcMesh)": "#1e293b",
        "url(#lm2596-pcb-bg)": "#044391",
        "url(#lm2596-cap-can)": "#cbd5e1",
        "url(#lm2596-pad-silver)": "#cbd5e1",
        "url(#lm2596-trim-blue)": "#0284c7",
        "url(#lm2596-brass-screw)": "#eab308",
        "url(#lls-pcb-bg)": "#044b6c",
        "url(#lls-pad-ring)": "#cbd5e1",
        "url(#rs485-pcb-bg)": "#034470",
        "url(#rs485-silver)": "#cbd5e1",
        "url(#rs485-melf-glass)": "#ea580c",
        "url(#aj-pcb-blue)": "#033974",
        "url(#aj-can-silver)": "#cbd5e1",
        "url(#aj-cap-alu)": "#cbd5e1",
        "url(#aj-xtal-steel)": "#cbd5e1",
        "url(#aj-probe-bezel)": "#94a3b8",
        "url(#ajProbeMetal)": "#94a3b8",
        "url(#rly8PcbGrad)": "#0079a8",
        "url(#rly8CubeGrad)": "#2596d4",
        "url(#rly8TermGrad)": "#0284c7",
        "url(#rly8ScrewGrad)": "#cbd5e1",
        "url(#authored-a-pad-face)": "#d4af37",
        "var(--bg-input)": "#0f172a",
        "var(--err)": "#f43f5e"
      };

      function _parseColorRgba(rawStr) {
        if (!rawStr) return null;
        let s = String(rawStr).trim();
        if (!s || s === "none" || s === "transparent") return null;
        if (SVG_DEF_FILL_MAP[s]) s = SVG_DEF_FILL_MAP[s];
        if (s.startsWith("#")) {
          const hex = s.slice(1);
          if (hex.length === 3) {
            return [
              parseInt(hex[0] + hex[0], 16) / 255,
              parseInt(hex[1] + hex[1], 16) / 255,
              parseInt(hex[2] + hex[2], 16) / 255,
              1
            ];
          }
          if (hex.length >= 6) {
            return [
              parseInt(hex.slice(0, 2), 16) / 255,
              parseInt(hex.slice(2, 4), 16) / 255,
              parseInt(hex.slice(4, 6), 16) / 255,
              hex.length === 8 ? (parseInt(hex.slice(6, 8), 16) / 255) : 1
            ];
          }
        }
        const m = s.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\/\s]+([\d.]+))?\s*\)/i);
        if (m) {
          const a = m[4] !== undefined ? parseFloat(m[4]) : 1;
          if (a <= 0.01) return null;
          return [
            Math.max(0, Math.min(255, parseFloat(m[1]))) / 255,
            Math.max(0, Math.min(255, parseFloat(m[2]))) / 255,
            Math.max(0, Math.min(255, parseFloat(m[3]))) / 255,
            Math.max(0, Math.min(1, a))
          ];
        }
        if (s === "white") return [1, 1, 1, 1];
        if (s === "black") return [0, 0, 0, 1];
        return null;
      }

      function _blendRgbWithBg(rgba, bgRgb, isMono = false) {
        if (!rgba) return null;
        const [r, g, b, a] = rgba;
        const br = bgRgb ? bgRgb[0] : 0.031;
        const bg = bgRgb ? bgRgb[1] : 0.051;
        const bb = bgRgb ? bgRgb[2] : 0.086;
        let outR = r * a + br * (1 - a);
        let outG = g * a + bg * (1 - a);
        let outB = b * a + bb * (1 - a);
        if (isMono) {
          const lum = 0.299 * outR + 0.587 * outG + 0.114 * outB;
          outR = outG = outB = lum;
        }
        return [
          +outR.toFixed(3),
          +outG.toFixed(3),
          +outB.toFixed(3)
        ];
      }

      function _sanitizePdfDisplayText(raw) {
        if (!raw) return "";
        let s = String(raw)
          .replace(/&gt;/gi, ">")
          .replace(/&lt;/gi, "<")
          .replace(/&amp;/gi, "&")
          .replace(/&quot;/gi, '"')
          .replace(/&#39;/gi, "'")
          .replace(/⇄|↔/g, "<->")
          .replace(/↛/g, "-X->")
          .replace(/→/g, "->")
          .replace(/←/g, "<-")
          .replace(/↗|↑/g, "^")
          .replace(/●/g, "*")
          .replace(/✕/g, "X")
          .replace(/Ω/g, "Ohm")
          .replace(/⟳/g, "")
          .replace(/×/g, "x")
          .replace(/·|•/g, "-")
          .replace(/°/g, " deg")
          .replace(/[⚡🔋🔀📡🎛️🕒🔒🔴🔊🔇📄✏️▦◢➕]/gu, "")
          .replace(/\s+/g, " ")
          .trim();
        let out = "";
        for (let i = 0; i < s.length; i++) {
          const code = s.charCodeAt(i);
          if (code >= 32 && code <= 126) {
            out += s[i];
          }
        }
        return out;
      }

      function _escapePdfStringLiteral(s) {
        let out = "";
        for (let i = 0; i < s.length; i++) {
          const ch = s[i];
          if (ch === "(" || ch === ")" || ch === "\\") out += "\\" + ch;
          else out += ch;
        }
        return out;
      }

      function _svgArcToPoints(x1, y1, rxIn, ryIn, phiDeg, largeArcFlag, sweepFlag, x2, y2, segments = 16) {
        if (Math.abs(x1 - x2) < 1e-5 && Math.abs(y1 - y2) < 1e-5) return [];
        let rx = Math.abs(rxIn);
        let ry = Math.abs(ryIn);
        if (rx < 1e-5 || ry < 1e-5) return [[x2, y2]];

        const phi = (phiDeg % 360) * (Math.PI / 180);
        const cosPhi = Math.cos(phi);
        const sinPhi = Math.sin(phi);

        const dx2 = (x1 - x2) / 2;
        const dy2 = (y1 - y2) / 2;
        const x1p = cosPhi * dx2 + sinPhi * dy2;
        const y1p = -sinPhi * dx2 + cosPhi * dy2;

        let rxSq = rx * rx;
        let rySq = ry * ry;
        const x1pSq = x1p * x1p;
        const y1pSq = y1p * y1p;

        const lam = (x1pSq / rxSq) + (y1pSq / rySq);
        if (lam > 1) {
          const s = Math.sqrt(lam);
          rx *= s;
          ry *= s;
          rxSq = rx * rx;
          rySq = ry * ry;
        }

        const sign = (largeArcFlag === sweepFlag) ? -1 : 1;
        const num = Math.max(0, rxSq * rySq - rxSq * y1pSq - rySq * x1pSq);
        const den = rxSq * y1pSq + rySq * x1pSq;
        const coef = sign * Math.sqrt(den > 0 ? (num / den) : 0);
        const cxp = coef * ((rx * y1p) / ry);
        const cyp = coef * (-(ry * x1p) / rx);

        const cx = cosPhi * cxp - sinPhi * cyp + (x1 + x2) / 2;
        const cy = sinPhi * cxp + cosPhi * cyp + (y1 + y2) / 2;

        function vecAngle(ux, uy, vx, vy) {
          const dot = ux * vx + uy * vy;
          const len = Math.hypot(ux, uy) * Math.hypot(vx, vy);
          const ang = Math.acos(Math.max(-1, Math.min(1, len > 0 ? (dot / len) : 1)));
          return (ux * vy - uy * vx < 0) ? -ang : ang;
        }

        const theta1 = vecAngle(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry);
        let dTheta = vecAngle((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry);
        if (!sweepFlag && dTheta > 0) dTheta -= 2 * Math.PI;
        else if (sweepFlag && dTheta < 0) dTheta += 2 * Math.PI;

        const pts = [];
        for (let i = 1; i <= segments; i++) {
          const t = theta1 + (dTheta * i) / segments;
          const cosT = Math.cos(t);
          const sinT = Math.sin(t);
          const px = cosPhi * rx * cosT - sinPhi * ry * sinT + cx;
          const py = sinPhi * rx * cosT + cosPhi * ry * sinT + cy;
          pts.push([px, py]);
        }
        return pts;
      }

      // Lightweight Pure-JS XML/SVG AST Parser for 100% Deterministic Vector PDF Plotting (Works in Browser, PyWebView & Headless Node!)
      function _parseSvgXmlToAst(svgStr) {
        const root = { tag: "root", attrs: {}, children: [], text: "" };
        if (!svgStr) return null;
        const stack = [root];
        const tokenRe = /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][a-zA-Z0-9_:\-]*)([^>]*?)(\/?)>|([^<]+)/g;
        let m;
        while ((m = tokenRe.exec(svgStr)) !== null) {
          if (m[0].startsWith("<!--")) continue;
          if (m[5] !== undefined) {
            const txt = m[5];
            if (txt.trim() && stack.length > 0) {
              stack[stack.length - 1].text += txt;
            }
            continue;
          }
          const isClose = m[1] === "/";
          const tag = m[2].toLowerCase();
          const attrStr = m[3] || "";
          if (isClose) {
            if (stack.length > 1) stack.pop();
            continue;
          }
          const attrs = {};
          const attrRe = /([a-zA-Z0-9_:\-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
          let am;
          while ((am = attrRe.exec(attrStr)) !== null) {
            attrs[am[1]] = am[2] !== undefined ? am[2] : am[3];
          }
          const node = { tag, attrs, children: [], text: "", parent: stack[stack.length - 1] };
          stack[stack.length - 1].children.push(node);
          if (m[4] !== "/" && !["br", "hr", "img", "input"].includes(tag)) {
            stack.push(node);
          }
        }
        function findFirstSvg(n) {
          if (n.tag === "svg") return n;
          for (const ch of n.children) {
            const found = findFirstSvg(ch);
            if (found) return found;
          }
          return null;
        }
        return findFirstSvg(root);
      }

      function buildTrueVectorPdfBytesFromLayoutDom(layout, buildOpts = {}) {
        const lay = layout || getActiveCadLayout();
        const dim = getPaperDimensionsPx(lay);
        const ptW = +((dim.widthMm / 25.4) * 72).toFixed(2);
        const ptH = +((dim.heightMm / 25.4) * 72).toFixed(2);
        const sScale = ptW / dim.w;

        const isDark = (lay.plotStyle === "blueprint");
        const isMono = (lay.plotStyle === "monochrome");
        const baseBgRgb = isDark && !isMono ? [0.031, 0.051, 0.086] : [1, 1, 1];

        function pdfX(sheetX) {
          return +((sheetX / dim.w) * ptW).toFixed(2);
        }
        function pdfY(sheetY) {
          return +((1 - (sheetY / dim.h)) * ptH).toFixed(2);
        }
        function pdfLen(sheetLen) {
          return +(sheetLen * sScale).toFixed(2);
        }

        const ops = [];
        function pushOp(s) {
          ops.push(s);
        }

        function emitPdfRoundedRectPath(x, y, w, h, r) {
          const rad = Math.max(0, Math.min(r || 0, w / 2, h / 2));
          if (rad < 0.4) {
            pushOp(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re`);
            return;
          }
          const k = +(rad * 0.55228475).toFixed(2);
          const x0 = x, y0 = y, x1 = x + w, y1 = y + h;
          pushOp(`${(x0 + rad).toFixed(2)} ${y0.toFixed(2)} m`);
          pushOp(`${(x1 - rad).toFixed(2)} ${y0.toFixed(2)} l`);
          pushOp(`${(x1 - rad + k).toFixed(2)} ${y0.toFixed(2)} ${x1.toFixed(2)} ${(y0 + rad - k).toFixed(2)} ${x1.toFixed(2)} ${(y0 + rad).toFixed(2)} c`);
          pushOp(`${x1.toFixed(2)} ${(y1 - rad).toFixed(2)} l`);
          pushOp(`${x1.toFixed(2)} ${(y1 - rad + k).toFixed(2)} ${(x1 - rad + k).toFixed(2)} ${y1.toFixed(2)} ${(x1 - rad).toFixed(2)} ${y1.toFixed(2)} c`);
          pushOp(`${(x0 + rad).toFixed(2)} ${y1.toFixed(2)} l`);
          pushOp(`${(x0 + rad - k).toFixed(2)} ${y1.toFixed(2)} ${x0.toFixed(2)} ${(y1 - rad + k).toFixed(2)} ${x0.toFixed(2)} ${(y1 - rad).toFixed(2)} c`);
          pushOp(`${x0.toFixed(2)} ${(y0 + rad).toFixed(2)} l`);
          pushOp(`${x0.toFixed(2)} ${(y0 + rad - k).toFixed(2)} ${(x0 + rad - k).toFixed(2)} ${y0.toFixed(2)} ${(x0 + rad).toFixed(2)} ${y0.toFixed(2)} c`);
          pushOp("h");
        }

        function emitSheetBox(sx, sy, sw, sh, fillRgb, strokeRgb, strokeWidthPt = 1, radiusPt = 0, dashArr = null) {
          const x = pdfX(sx);
          const y = pdfY(sy + sh);
          const w = pdfLen(sw);
          const h = pdfLen(sh);
          if (w <= 0.2 || h <= 0.2) return;
          pushOp("q");
          if (fillRgb) pushOp(`${fillRgb[0]} ${fillRgb[1]} ${fillRgb[2]} rg`);
          if (strokeRgb && strokeWidthPt > 0) {
            pushOp(`${strokeRgb[0]} ${strokeRgb[1]} ${strokeRgb[2]} RG`);
            pushOp(`${Math.max(0.25, strokeWidthPt).toFixed(2)} w`);
            if (dashArr && dashArr.length > 0) {
              pushOp(`[${dashArr.map(n => n.toFixed(2)).join(" ")}] 0 d`);
            }
          }
          emitPdfRoundedRectPath(x, y, w, h, radiusPt);
          if (fillRgb && strokeRgb && strokeWidthPt > 0) pushOp("B");
          else if (fillRgb) pushOp("f");
          else if (strokeRgb && strokeWidthPt > 0) pushOp("S");
          else pushOp("n");
          pushOp("Q");
        }

        function emitPdfText(textStr, bx, by, fontSizePt, rgb, fontAlias = "/F1", rotRad = 0, horizTz = 86) {
          const clean = _sanitizePdfDisplayText(textStr);
          if (!clean || fontSizePt < 1.1) return;
          const c = rgb || (isDark && !isMono ? [0.9, 0.94, 0.98] : [0.06, 0.09, 0.16]);
          const sz = Math.max(1.4, +fontSizePt.toFixed(2));
          pushOp("q");
          pushOp("BT");
          pushOp(`${fontAlias} 1 Tf`);
          if (horizTz && horizTz !== 100) pushOp(`${horizTz} Tz`);
          pushOp(`${c[0]} ${c[1]} ${c[2]} rg`);
          if (Math.abs(rotRad) < 1e-4) {
            pushOp(`${sz} 0 0 ${sz} ${bx.toFixed(2)} ${by.toFixed(2)} Tm`);
          } else {
            const cosA = +(Math.cos(rotRad) * sz).toFixed(3);
            const sinA = +(Math.sin(rotRad) * sz).toFixed(3);
            const nSinA = +(-Math.sin(rotRad) * sz).toFixed(3);
            pushOp(`${cosA} ${sinA} ${nSinA} ${cosA} ${bx.toFixed(2)} ${by.toFixed(2)} Tm`);
          }
          pushOp(`(${_escapePdfStringLiteral(clean)}) Tj`);
          pushOp("ET");
          pushOp("Q");
        }

        // 2D Affine Matrix helpers: [a, b, c, d, e, f]
        function matMul(m1, m2) {
          return [
            m1[0] * m2[0] + m1[2] * m2[1],
            m1[1] * m2[0] + m1[3] * m2[1],
            m1[0] * m2[2] + m1[2] * m2[3],
            m1[1] * m2[2] + m1[3] * m2[3],
            m1[0] * m2[4] + m1[2] * m2[5] + m1[4],
            m1[1] * m2[4] + m1[3] * m2[5] + m1[5]
          ];
        }

        function parseTransformAttrToMatrix(trStr) {
          let m = [1, 0, 0, 1, 0, 0];
          if (!trStr) return m;
          const re = /(translate|rotate|scale|matrix)\s*\(([^)]*)\)/gi;
          let match;
          while ((match = re.exec(trStr)) !== null) {
            const fn = match[1].toLowerCase();
            const nums = match[2].trim().split(/[\s,]+/).map(Number).filter(n => !isNaN(n));
            if (fn === "translate") {
              const tx = nums[0] || 0;
              const ty = nums.length > 1 ? nums[1] : 0;
              m = matMul(m, [1, 0, 0, 1, tx, ty]);
            } else if (fn === "rotate") {
              const deg = nums[0] || 0;
              const rad = (deg * Math.PI) / 180;
              const cosA = Math.cos(rad);
              const sinA = Math.sin(rad);
              const rcx = nums.length > 1 ? nums[1] : 0;
              const rcy = nums.length > 2 ? nums[2] : 0;
              if (rcx !== 0 || rcy !== 0) {
                m = matMul(m, [1, 0, 0, 1, rcx, rcy]);
                m = matMul(m, [cosA, sinA, -sinA, cosA, 0, 0]);
                m = matMul(m, [1, 0, 0, 1, -rcx, -rcy]);
              } else {
                m = matMul(m, [cosA, sinA, -sinA, cosA, 0, 0]);
              }
            } else if (fn === "scale") {
              const sx = nums[0] !== undefined ? nums[0] : 1;
              const sy = nums.length > 1 ? nums[1] : sx;
              m = matMul(m, [sx, 0, 0, sy, 0, 0]);
            } else if (fn === "matrix" && nums.length >= 6) {
              m = matMul(m, nums.slice(0, 6));
            }
          }
          return m;
        }

        function applyMat(mat, lx, ly) {
          return [
            mat[0] * lx + mat[2] * ly + mat[4],
            mat[1] * lx + mat[3] * ly + mat[5]
          ];
        }

        // Render an SVG XML string into a target Sheet Rectangle (boxLeft, boxTop, boxW, boxH)
        function renderSvgXmlStringToSheetBox(svgStr, boxLeft, boxTop, boxW, boxH, partRotDeg = 0, parentBgRgb = baseBgRgb) {
          const svgAst = _parseSvgXmlToAst(svgStr);
          if (!svgAst || boxW < 0.5 || boxH < 0.5) return;

          const localGradMap = {};
          const defsMap = {};
          function indexDefs(n) {
            if (!n) return;
            if (n.attrs && n.attrs.id) {
              defsMap[n.attrs.id] = n;
            }
            if (n.tag === "lineargradient" || n.tag === "radialgradient") {
              const gid = n.attrs && n.attrs.id;
              const stops = (n.children || []).filter(c => c.tag === "stop");
              if (gid && stops.length > 0) {
                const midStop = stops[Math.floor(stops.length / 2)] || stops[0];
                const sc = midStop.attrs && midStop.attrs["stop-color"];
                if (sc) localGradMap[`url(#${gid})`] = sc;
              }
            }
            for (const ch of (n.children || [])) indexDefs(ch);
          }
          indexDefs(svgAst);

          function resolveSvgColor(rawStr) {
            if (!rawStr) return null;
            const s = String(rawStr).trim();
            if (localGradMap[s]) return _parseColorRgba(localGradMap[s]);
            return _parseColorRgba(s);
          }

          let vb = { x: 0, y: 0, width: boxW, height: boxH };
          if (svgAst.attrs && svgAst.attrs.viewBox) {
            const p = svgAst.attrs.viewBox.trim().split(/[\s,]+/).map(Number);
            if (p.length === 4 && p[2] > 0 && p[3] > 0) {
              vb = { x: p[0], y: p[1], width: p[2], height: p[3] };
            }
          } else {
            const wA = parseFloat(svgAst.attrs?.width);
            const hA = parseFloat(svgAst.attrs?.height);
            if (wA > 0 && hA > 0 && !String(svgAst.attrs?.width).includes("%")) {
              vb = { x: 0, y: 0, width: wA, height: hA };
            }
          }

          const rot = ((partRotDeg % 360) + 360) % 360;
          const unrotW = (rot === 90 || rot === 270) ? boxH : boxW;
          const unrotH = (rot === 90 || rot === 270) ? boxW : boxH;
          const cxSheet = boxLeft + boxW / 2;
          const cySheet = boxTop + boxH / 2;
          const localToSheetScale = unrotW / vb.width;
          const localToPdfScale = localToSheetScale * sScale;

          function mapLocalToPdf(lx, ly, mat) {
            const [gx, gy] = applyMat(mat, lx, ly);
            if (rot === 0) {
              const sx = boxLeft + ((gx - vb.x) / vb.width) * boxW;
              const sy = boxTop + ((gy - vb.y) / vb.height) * boxH;
              return [pdfX(sx), pdfY(sy)];
            }
            const dx = ((gx - vb.x) / vb.width - 0.5) * unrotW;
            const dy = ((gy - vb.y) / vb.height - 0.5) * unrotH;
            let sx = cxSheet, sy = cySheet;
            if (rot === 90) { sx = cxSheet - dy; sy = cySheet + dx; }
            else if (rot === 180) { sx = cxSheet - dx; sy = cySheet - dy; }
            else if (rot === 270) { sx = cxSheet + dy; sy = cySheet - dx; }
            return [pdfX(sx), pdfY(sy)];
          }

          function walkAst(node, parentMat = [1, 0, 0, 1, 0, 0], inhFill = null, inhStroke = null, inhSw = null, inhFontFam = null, inhFontWeight = null, inhFontSize = null, inhTextAnchor = null, depth = 0, inhOpacity = 1) {
            if (!node || depth > 24) return;
            const tag = node.tag;
            if (["defs", "pattern", "lineargradient", "radialgradient", "stop", "title", "style", "clippath", "mask", "symbol", "marker", "filter", "metadata"].includes(tag)) return;
            if (node.attrs?.display === "none" || node.attrs?.visibility === "hidden") return;
            const cls = node.attrs?.class || "";
            if (cls.includes("wire-hit")) return;

            const ownTr = node.attrs?.transform;
            let curMat = ownTr ? matMul(parentMat, parseTransformAttrToMatrix(ownTr)) : parentMat;
            // Nested <svg x y width height viewBox preserveAspectRatio> (vectorised HTML cards embed the
            // part's own SVG this way): map its viewBox into its viewport box.
            if (tag === "svg" && depth > 0) {
              const nx = parseFloat(node.attrs?.x) || 0;
              const ny = parseFloat(node.attrs?.y) || 0;
              const nw = parseFloat(node.attrs?.width);
              const nh = parseFloat(node.attrs?.height);
              const vbp = String(node.attrs?.viewBox || node.attrs?.viewbox || "").trim().split(/[\s,]+/).map(Number);
              if (vbp.length === 4 && vbp[2] > 0 && vbp[3] > 0 && nw > 0 && nh > 0) {
                const par = String(node.attrs?.preserveAspectRatio || node.attrs?.preserveaspectratio || "xMidYMid meet").trim();
                let sx = nw / vbp[2], sy = nh / vbp[3], tx = nx, ty = ny;
                if (!/^none/i.test(par)) {
                  const sc = /slice/i.test(par) ? Math.max(sx, sy) : Math.min(sx, sy);
                  sx = sy = sc;
                  const ax = /xMin/.test(par) ? 0 : (/xMax/.test(par) ? 1 : 0.5);
                  const ay = /YMin/.test(par) ? 0 : (/YMax/.test(par) ? 1 : 0.5);
                  tx = nx + (nw - vbp[2] * sc) * ax;
                  ty = ny + (nh - vbp[3] * sc) * ay;
                }
                curMat = matMul(curMat, [sx, 0, 0, sy, tx - vbp[0] * sx, ty - vbp[1] * sy]);
              } else if (nx || ny) {
                curMat = matMul(curMat, [1, 0, 0, 1, nx, ny]);
              }
            }
            const groupOpacity = (tag === "g" || tag === "svg") && node.attrs?.opacity !== undefined
              ? inhOpacity * Math.max(0, Math.min(1, parseFloat(node.attrs.opacity)))
              : inhOpacity;
            if (groupOpacity < 0.01) return;

            const nFill = (node.attrs && node.attrs.fill !== undefined) ? node.attrs.fill : inhFill;
            const nStroke = (node.attrs && node.attrs.stroke !== undefined) ? node.attrs.stroke : inhStroke;
            const nSw = (node.attrs && node.attrs["stroke-width"] !== undefined) ? node.attrs["stroke-width"] : inhSw;
            const nFontFam = (node.attrs && node.attrs["font-family"] !== undefined) ? node.attrs["font-family"] : inhFontFam;
            const nFontWeight = (node.attrs && node.attrs["font-weight"] !== undefined) ? node.attrs["font-weight"] : inhFontWeight;
            const nFontSize = (node.attrs && node.attrs["font-size"] !== undefined) ? node.attrs["font-size"] : inhFontSize;
            const nAnchor = (node.attrs && node.attrs["text-anchor"] !== undefined) ? node.attrs["text-anchor"] : inhTextAnchor;

            if (tag === "use") {
              const rawHref = (node.attrs?.href || node.attrs?.["xlink:href"] || "").trim();
              if (rawHref.startsWith("#")) {
                const refEl = defsMap[rawHref.slice(1)];
                if (refEl) {
                  const ux = parseFloat(node.attrs?.x) || 0;
                  const uy = parseFloat(node.attrs?.y) || 0;
                  const useMat = (ux !== 0 || uy !== 0) ? matMul(curMat, [1, 0, 0, 1, ux, uy]) : curMat;
                  walkAst(refEl, useMat, nFill, nStroke, nSw, nFontFam, nFontWeight, nFontSize, nAnchor, depth + 1, inhOpacity);
                }
              }
              return;
            }

            if (tag === "g" || tag === "svg") {
              for (const ch of (node.children || [])) {
                walkAst(ch, curMat, nFill, nStroke, nSw, nFontFam, nFontWeight, nFontSize, nAnchor, depth + 1, groupOpacity);
              }
              return;
            }

            const rawFillOp = node.attrs?.["fill-opacity"] ?? node.attrs?.opacity ?? null;
            if (rawFillOp !== null && parseFloat(rawFillOp) === 0 && (!nStroke || nStroke === "none")) return;

            let fillRgba = null;
            if (tag !== "line") {
              if (nFill === "none" || cls.includes("wire-path")) {
                fillRgba = null;
              } else if (nFill) {
                fillRgba = resolveSvgColor(nFill);
              } else {
                fillRgba = [0, 0, 0, 1];
              }
              if (fillRgba && rawFillOp !== null) {
                fillRgba = fillRgba.slice();
                fillRgba[3] *= Math.max(0, Math.min(1, parseFloat(rawFillOp) || 1));
              }
            }
            let strokeRgba = nStroke ? resolveSvgColor(nStroke) : null;
            const rawStrokeOp = node.attrs?.["stroke-opacity"];
            if (strokeRgba && rawStrokeOp !== undefined) {
              strokeRgba = strokeRgba.slice();
              strokeRgba[3] *= Math.max(0, Math.min(1, parseFloat(rawStrokeOp) || 1));
            }
            // Element opacity also applies to the stroke (e.g. opened conductors: SIMIDE_WIRE_STYLE.cutOpacity),
            // and inherited <g>/<svg> opacity applies to both paints.
            const rawElOp = node.attrs?.opacity;
            if (strokeRgba && rawElOp !== undefined && node.attrs?.["stroke-opacity"] === undefined) {
              strokeRgba = strokeRgba.slice();
              strokeRgba[3] *= Math.max(0, Math.min(1, parseFloat(rawElOp)));
            }
            if (inhOpacity < 0.999) {
              if (fillRgba) { fillRgba = fillRgba.slice(); fillRgba[3] *= inhOpacity; }
              if (strokeRgba) { strokeRgba = strokeRgba.slice(); strokeRgba[3] *= inhOpacity; }
            }

            const fillRgb = fillRgba ? _blendRgbWithBg(fillRgba, parentBgRgb, isMono) : null;
            const strokeRgb = strokeRgba ? _blendRgbWithBg(strokeRgba, parentBgRgb, isMono) : null;
            const matScale = Math.hypot(curMat[0], curMat[1]) || 1;
            const WSP = SIMIDE_WIRE_STYLE || {};
            const localSw = nSw ? parseFloat(nSw) : (cls.includes("wire-path") ? (WSP.strokeWidth || 3.2) : 1);
            const strokeW = Math.max(0.25, localSw * matScale * localToPdfScale);

            const rawDash = node.attrs?.["stroke-dasharray"];
            let dashPt = null;
            if (rawDash && rawDash !== "none") {
              dashPt = rawDash.split(/[,\s]+/).map(v => Math.max(0.5, (parseFloat(v) || 2) * matScale * localToPdfScale));
            } else if (cls.includes("wire-cut-dash")) {
              dashPt = String(WSP.cutDash || "5 6").split(/[,\s]+/).map(v => Math.max(0.5, (parseFloat(v) || 2) * matScale * localToPdfScale));
            }

            function finishPaint() {
              if (fillRgb && strokeRgb) pushOp("B");
              else if (fillRgb) pushOp("f");
              else if (strokeRgb) pushOp("S");
              else pushOp("n");
            }

            function beginPaint() {
              pushOp("q");
              pushOp("1 J 1 j");
              if (fillRgb) pushOp(`${fillRgb[0]} ${fillRgb[1]} ${fillRgb[2]} rg`);
              if (strokeRgb) {
                pushOp(`${strokeRgb[0]} ${strokeRgb[1]} ${strokeRgb[2]} RG`);
                pushOp(`${strokeW.toFixed(2)} w`);
                if (dashPt && dashPt.length > 0) {
                  pushOp(`[${dashPt.map(n => n.toFixed(2)).join(" ")}] 0 d`);
                }
              }
            }

            if (tag === "rect") {
              const x = parseFloat(node.attrs?.x) || 0;
              const y = parseFloat(node.attrs?.y) || 0;
              const w = parseFloat(node.attrs?.width) || 0;
              const h = parseFloat(node.attrs?.height) || 0;
              const rx = parseFloat(node.attrs?.rx) || 0;
              if (w <= 0 || h <= 0) return;
              beginPaint();
              if (Math.abs(curMat[1]) > 1e-3 || Math.abs(curMat[2]) > 1e-3) {
                const c1 = mapLocalToPdf(x, y, curMat);
                const c2 = mapLocalToPdf(x + w, y, curMat);
                const c3 = mapLocalToPdf(x + w, y + h, curMat);
                const c4 = mapLocalToPdf(x, y + h, curMat);
                pushOp(`${c1[0].toFixed(2)} ${c1[1].toFixed(2)} m ${c2[0].toFixed(2)} ${c2[1].toFixed(2)} l ${c3[0].toFixed(2)} ${c3[1].toFixed(2)} l ${c4[0].toFixed(2)} ${c4[1].toFixed(2)} l h`);
              } else {
                const [p1x, p1y] = mapLocalToPdf(x, y, curMat);
                const [p3x, p3y] = mapLocalToPdf(x + w, y + h, curMat);
                const bx = Math.min(p1x, p3x);
                const by = Math.min(p1y, p3y);
                const bw = Math.abs(p3x - p1x);
                const bh = Math.abs(p3y - p1y);
                emitPdfRoundedRectPath(bx, by, bw, bh, rx * matScale * localToPdfScale);
              }
              finishPaint();
              pushOp("Q");
              return;
            }

            if (tag === "circle" || tag === "ellipse") {
              const cx = parseFloat(node.attrs?.cx) || 0;
              const cy = parseFloat(node.attrs?.cy) || 0;
              const r = parseFloat(node.attrs?.r || node.attrs?.rx) || 0;
              if (r <= 0) return;
              beginPaint();
              const [pcx, pcy] = mapLocalToPdf(cx, cy, curMat);
              const pr = r * matScale * localToPdfScale;
              emitPdfRoundedRectPath(pcx - pr, pcy - pr, pr * 2, pr * 2, pr);
              finishPaint();
              pushOp("Q");
              return;
            }

            if (tag === "line") {
              const x1 = parseFloat(node.attrs?.x1) || 0;
              const y1 = parseFloat(node.attrs?.y1) || 0;
              const x2 = parseFloat(node.attrs?.x2) || 0;
              const y2 = parseFloat(node.attrs?.y2) || 0;
              if (!strokeRgb) return;
              beginPaint();
              const [px1, py1] = mapLocalToPdf(x1, y1, curMat);
              const [px2, py2] = mapLocalToPdf(x2, y2, curMat);
              pushOp(`${px1.toFixed(2)} ${py1.toFixed(2)} m ${px2.toFixed(2)} ${py2.toFixed(2)} l S`);
              pushOp("Q");
              return;
            }

            if (tag === "polygon" || tag === "polyline") {
              const ptsRaw = (node.attrs?.points || "").trim();
              if (!ptsRaw) return;
              const nums = ptsRaw.split(/[\s,]+/).map(Number).filter(n => !isNaN(n));
              if (nums.length < 4) return;
              beginPaint();
              for (let k = 0; k < nums.length - 1; k += 2) {
                const [px, py] = mapLocalToPdf(nums[k], nums[k + 1], curMat);
                pushOp(`${px.toFixed(2)} ${py.toFixed(2)} ${k === 0 ? 'm' : 'l'}`);
              }
              if (tag === "polygon") pushOp("h");
              finishPaint();
              pushOp("Q");
              return;
            }

            if (tag === "path") {
              const dStr = (node.attrs?.d || "").trim();
              if (!dStr) return;
              const tokens = dStr.match(/[a-df-zA-DF-Z]|[-+]?(?:\d*\.\d+|\d+)(?:[eE][-+]?\d+)?/g);
              if (!tokens || tokens.length === 0) return;
              beginPaint();
              let i = 0, cmd = "", curX = 0, curY = 0, startX = 0, startY = 0, hasSubpath = false;
              function nextNum() { return parseFloat(tokens[i++]) || 0; }
              while (i < tokens.length) {
                const tok = tokens[i];
                if (/^[a-df-zA-DF-Z]$/.test(tok)) { cmd = tok; i++; }
                if (cmd === "M" || cmd === "m") {
                  const nx = nextNum(), ny = nextNum();
                  curX = (cmd === "m") ? curX + nx : nx;
                  curY = (cmd === "m") ? curY + ny : ny;
                  startX = curX; startY = curY;
                  const [px, py] = mapLocalToPdf(curX, curY, curMat);
                  pushOp(`${px.toFixed(2)} ${py.toFixed(2)} m`);
                  hasSubpath = true;
                  cmd = (cmd === "m") ? "l" : "L";
                } else if (cmd === "L" || cmd === "l") {
                  const nx = nextNum(), ny = nextNum();
                  curX = (cmd === "l") ? curX + nx : nx;
                  curY = (cmd === "l") ? curY + ny : ny;
                  const [px, py] = mapLocalToPdf(curX, curY, curMat);
                  pushOp(`${px.toFixed(2)} ${py.toFixed(2)} l`);
                } else if (cmd === "H" || cmd === "h") {
                  const nx = nextNum();
                  curX = (cmd === "h") ? curX + nx : nx;
                  const [px, py] = mapLocalToPdf(curX, curY, curMat);
                  pushOp(`${px.toFixed(2)} ${py.toFixed(2)} l`);
                } else if (cmd === "V" || cmd === "v") {
                  const ny = nextNum();
                  curY = (cmd === "v") ? curY + ny : ny;
                  const [px, py] = mapLocalToPdf(curX, curY, curMat);
                  pushOp(`${px.toFixed(2)} ${py.toFixed(2)} l`);
                } else if (cmd === "C" || cmd === "c") {
                  const x1 = (cmd === "c") ? curX + nextNum() : nextNum();
                  const y1 = (cmd === "c") ? curY + nextNum() : nextNum();
                  const x2 = (cmd === "c") ? curX + nextNum() : nextNum();
                  const y2 = (cmd === "c") ? curY + nextNum() : nextNum();
                  const x = (cmd === "c") ? curX + nextNum() : nextNum();
                  const y = (cmd === "c") ? curY + nextNum() : nextNum();
                  curX = x; curY = y;
                  const [px1, py1] = mapLocalToPdf(x1, y1, curMat);
                  const [px2, py2] = mapLocalToPdf(x2, y2, curMat);
                  const [px, py] = mapLocalToPdf(x, y, curMat);
                  pushOp(`${px1.toFixed(2)} ${py1.toFixed(2)} ${px2.toFixed(2)} ${py2.toFixed(2)} ${px.toFixed(2)} ${py.toFixed(2)} c`);
                } else if (cmd === "Q" || cmd === "q") {
                  const x1 = (cmd === "q") ? curX + nextNum() : nextNum();
                  const y1 = (cmd === "q") ? curY + nextNum() : nextNum();
                  const x = (cmd === "q") ? curX + nextNum() : nextNum();
                  const y = (cmd === "q") ? curY + nextNum() : nextNum();
                  curX = x; curY = y;
                  const [px1, py1] = mapLocalToPdf(x1, y1, curMat);
                  const [px, py] = mapLocalToPdf(x, y, curMat);
                  pushOp(`${px1.toFixed(2)} ${py1.toFixed(2)} ${px1.toFixed(2)} ${py1.toFixed(2)} ${px.toFixed(2)} ${py.toFixed(2)} c`);
                } else if (cmd === "A" || cmd === "a") {
                  const rx = nextNum(), ry = nextNum(), xAxisRot = nextNum();
                  const largeArc = nextNum() ? 1 : 0, sweep = nextNum() ? 1 : 0;
                  const ex = (cmd === "a") ? curX + nextNum() : nextNum();
                  const ey = (cmd === "a") ? curY + nextNum() : nextNum();
                  const arcPts = _svgArcToPoints(curX, curY, rx, ry, xAxisRot, largeArc, sweep, ex, ey, 14);
                  for (const [ax, ay] of arcPts) {
                    const [px, py] = mapLocalToPdf(ax, ay, curMat);
                    pushOp(`${px.toFixed(2)} ${py.toFixed(2)} l`);
                  }
                  curX = ex; curY = ey;
                } else if (cmd === "Z" || cmd === "z") {
                  pushOp("h");
                  curX = startX; curY = startY; cmd = "";
                } else {
                  i++;
                }
              }
              if (hasSubpath) finishPaint();
              pushOp("Q");
              return;
            }

            if (tag === "text") {
              const rawTxt = _sanitizePdfDisplayText(node.text || "");
              if (!rawTxt) return;
              const lx = parseFloat(node.attrs?.x) || 0;
              const ly = parseFloat(node.attrs?.y) || 0;
              const localFs = parseFloat(nFontSize) || 6.5;
              const anchor = String(nAnchor || "start").toLowerCase();
              const weight = String(nFontWeight || "").toLowerCase();
              const isBold = weight === "bold" || parseInt(weight, 10) >= 600;

              let adjLx = lx;
              const estLocalWidth = rawTxt.length * localFs * 0.51;
              if (anchor === "middle") adjLx -= estLocalWidth / 2;
              else if (anchor === "end") adjLx -= estLocalWidth;

              const [bx, by] = mapLocalToPdf(adjLx, ly, curMat);
              const pdfFs = localFs * matScale * localToPdfScale;
              const matAng = Math.atan2(curMat[1], curMat[0]);
              const rotRad = (-rot * Math.PI) / 180 - matAng;
              emitPdfText(rawTxt, bx, by, pdfFs, fillRgb || [0.95, 0.97, 1], isBold ? "/F2" : "/F1", rotRad);
            }
          }

          walkAst(svgAst);
        }

        // Map a box measured in the UNROTATED part frame (unrotW x unrotH) to sheet coordinates, applying the
        // same 0/90/180/270 rotation used by renderSvgXmlStringToSheetBox.
        function mapUnrotatedPartBoxToSheet(b, src, px, py, pw, ph) {
          const rot = ((src.rot || 0) % 360 + 360) % 360;
          const uw = src.unrotW || src.w;
          const uh = src.unrotH || src.h;
          const k = (rot === 90 || rot === 270) ? (ph / uw) : (pw / uw);
          let x = b.x, y = b.y, w = b.w, h = b.h;
          if (rot === 90) { x = uh - (b.y + b.h); y = b.x; w = b.h; h = b.w; }
          else if (rot === 180) { x = uw - (b.x + b.w); y = uh - (b.y + b.h); }
          else if (rot === 270) { x = b.y; y = uw - (b.x + b.w); w = b.h; h = b.w; }
          return { x: px + x * k, y: py + y * k, w: w * k, h: h * k };
        }

        // Helper to render the SH1106 128x64 OLED screen at exact sheet coordinates (sx, sy, sw, sh)
        function renderVectorOledAtSheetBox(sx, sy, sw, sh) {
          if (sw < 2 || sh < 2) return;
          emitSheetBox(sx, sy, sw, sh, _blendRgbWithBg([0.02, 0.03, 0.05, 1], baseBgRgb, isMono), _blendRgbWithBg([0.2, 0.25, 0.33, 1], baseBgRgb, isMono), 0.6, pdfLen(2));
          const ox = pdfX(sx);
          const oyTop = pdfY(sy);
          const ow = pdfLen(sw);
          const oh = pdfLen(sh);
          const scaleX = ow / 128;
          const scaleY = oh / 64;
          const cyanRgb = _blendRgbWithBg([0.22, 0.74, 0.97, 1], baseBgRgb, isMono);
          const isMega2 = (simState.activePreset === "mega2");
          const m1 = simState.mega1;
          const m2 = simState.mega2;

          function oledBox(lx, ly, lw, lh, filled) {
            const bx = ox + lx * scaleX;
            const by = oyTop - (ly + lh) * scaleY;
            const bw = lw * scaleX;
            const bh = lh * scaleY;
            pushOp("q");
            pushOp(`${cyanRgb[0]} ${cyanRgb[1]} ${cyanRgb[2]} rg ${cyanRgb[0]} ${cyanRgb[1]} ${cyanRgb[2]} RG ${Math.max(0.35, 0.8 * scaleX).toFixed(2)} w`);
            pushOp(`${bx.toFixed(2)} ${by.toFixed(2)} ${bw.toFixed(2)} ${bh.toFixed(2)} re ${filled ? 'B' : 'S'} Q`);
          }

          const fs = Math.max(1.5, 7.4 * scaleY);
          if (!isMega2) {
            emitPdfText("GROUNDTANK (page-1)", ox + 2 * scaleX, oyTop - 10 * scaleY, fs, cyanRgb, "/F2");
            emitPdfText(`GL:${m1.gl.toFixed(1)}cm.`, ox + 2 * scaleX, oyTop - 22 * scaleY, fs, cyanRgb, "/F2");
            emitPdfText(m1.mode === "AUTO" ? "AUTOMATIC" : "MANUAL", ox + 70 * scaleX, oyTop - 22 * scaleY, fs, cyanRgb, "/F2");
            emitPdfText("POMPA: A   B   C", ox + 2 * scaleX, oyTop - 34 * scaleY, fs, cyanRgb, "/F2");
            oledBox(49, 25, 8, 8, !!(m1.pump_tr_a || m1.relay_paralel_a_closed));
            oledBox(73, 25, 8, 8, !!(m1.pump_tr_b || m1.relay_paralel_b_closed));
            oledBox(97, 25, 8, 8, !!m1.pump_sub);
            emitPdfText("FLOW:  A   B   C", ox + 2 * scaleX, oyTop - 46 * scaleY, fs, cyanRgb, "/F2");
            oledBox(49, 37, 8, 8, !!m1.flow_a);
            oledBox(73, 37, 8, 8, !!m1.flow_b);
            oledBox(97, 37, 8, 8, !!m1.flow_c);
            emitPdfText(`TOREN LT5: ${m1.toren_kosong ? 'KOSONG' : 'PENUH'}`, ox + 2 * scaleX, oyTop - 58 * scaleY, fs, cyanRgb, "/F2"); // simide-allow-id
          } else {
            emitPdfText("TOREN LANTAI 5", ox + 2 * scaleX, oyTop - 10 * scaleY, fs, cyanRgb, "/F2");
            emitPdfText(`TL:${m2.gl.toFixed(1)}cm. ${m2.mode}`, ox + 2 * scaleX, oyTop - 24 * scaleY, fs, cyanRgb, "/F2");
            emitPdfText(`PRESS: ${m2.pressure_switch ? 'HIGH' : 'LOW'}`, ox + 2 * scaleX, oyTop - 42 * scaleY, fs, cyanRgb, "/F2");
          }
        }

        // Viewports of a page sheet (Request 35): frame -> sheet transform of the page, then each viewport's own model
        // (Wiring or Schematic) plotted into its rectangle with the same part renderer.
        function plotPageViewports(schem, pageId, m, dimS) {
          const pg = (schem.schemPages || []).find(p => p && p.id === pageId);
          if (!pg || !Array.isArray(pg.viewports) || !pg.viewports.length || typeof window.simideNormalizeViewport !== "function") return;
          const frm = window.simidePageFrameOf(schem, pageId);
          const fr = window.simidePageFrameRect(frm, CANVAS_PAD_X, CANVAS_PAD_Y);
          const boxW = dimS.w - 2 * m, boxH = dimS.h - 2 * m;
          const k = Math.min(boxW / fr.w, boxH / fr.h);
          const ox = m + (boxW - fr.w * k) / 2, oy = m + (boxH - fr.h * k) / 2;
          pg.viewports.forEach((raw, i) => {
            const vp = window.simideNormalizeViewport(raw, i);
            const r = window.simideViewportPlaneRect(fr, vp, frm.scale);
            const sx = ox + (r.x - fr.x) * k, sy = oy + (r.y - fr.y) * k, sw = r.w * k, sh = r.h * k;
            const head = vp.show_title ? Math.min(sh * 0.25, 46 * k) : 0;
            const vpBdr = [0.28, 0.33, 0.41];
            const vpFill = vp.background === "page" ? ((typeof window.simidePageBackgroundRgb === "function" && window.simidePageBackgroundRgb(simidePageBackgroundOf(schem, pageId))) || null) : [1, 1, 1];
            emitSheetBox(sx, sy, sw, sh, vp.background === "page" ? null : vpFill, vp.show_border ? vpBdr : null, vp.show_border ? 0.9 : 0, 0);
            if (head > 0) {
              emitSheetBox(sx, sy, sw, head, [0.886, 0.91, 0.941], vpBdr, 0.5, 0);
              emitPdfText(vp.title || (vp.mode === "wiring" ? "Wiring" : "Schematic"), pdfX(sx + 6 * k), pdfY(sy + head * 0.68), pdfLen(Math.max(6, head * 0.55)), [0.06, 0.09, 0.16], "/F2");
            }
            const prevMode = simState.canvasViewMode;
            simState.canvasViewMode = vp.mode === "schematic" ? "schematic" : "physical";
            try {
              const c = simideViewportContentFor(vp);
              const src = (vp.source.type === "sub") ? (((schem.parts || []).find(p => p && p.id === vp.source.id) || {}).sub_schematic || null) : schem;
              if (src && !c.empty) {
                plotCaptureInto(src, sx + 2 * k, sy + head + 2 * k, Math.max(4, sw - 4 * k), Math.max(4, sh - head - 4 * k), vp.show_grid, vpFill || [1, 1, 1],
                  { view: `pdf-vp-${pageId}-${vp.id}`, pageId: vp.content.pageId || null, wiresOnly: true, fitRect: c.rect || null, frameTitleBlock: false, noPageFrame: true,
                    onlyPartIds: vp.content.kind === "parts" ? vp.content.partIds : null });
              } else {
                emitPdfText(c.warning || "Source missing", pdfX(sx + 8 * k), pdfY(sy + head + 20 * k), pdfLen(10 * k + 4), [0.7, 0.33, 0.04], "/F1");
              }
            } finally { simState.canvasViewMode = prevMode; }
          });
        }

        // Content of one viewport (or of a whole page sheet) inside the box innerX/innerY/innerW/innerH (sheet px).
        function plotCaptureInto(schem, innerX, innerY, innerW, innerH, showGrid, vpBg, capOpts) {
          const capSchem = (typeof isSchematicSymbolMode === "function" && isSchematicSymbolMode());
          const cap = buildViewportCapturedCanvasHtml(schem, innerW, innerH, lay.plotStyle || "blueprint", showGrid, capOpts);
          const fitScale = cap.fitScale;
          const bbox = cap.bbox;
          const scaledW = bbox.width * fitScale;
          const scaledH = bbox.height * fitScale;
          const offsetX = Math.round((innerW - scaledW) / 2 - bbox.minX * fitScale);
          const offsetY = Math.round((innerH - scaledH) / 2 - bbox.minY * fitScale);

          // Clip to Viewport Content Area
          const clipX = pdfX(innerX);
          const clipY = pdfY(innerY + innerH);
          const clipW = pdfLen(innerW);
          const clipH = pdfLen(innerH);
          pushOp("q");
          pushOp(`${clipX.toFixed(2)} ${clipY.toFixed(2)} ${clipW.toFixed(2)} ${clipH.toFixed(2)} re W n`);

          // Draw Blueprint Grid if active
          if (showGrid && isDark && !isMono) {
            const gridStepPt = Math.max(6, pdfLen(18));
            pushOp("q 0.075 0.114 0.192 RG 0.35 w");
            for (let gx = clipX + gridStepPt; gx < clipX + clipW; gx += gridStepPt) {
              pushOp(`${gx.toFixed(2)} ${clipY.toFixed(2)} m ${gx.toFixed(2)} ${(clipY + clipH).toFixed(2)} l`);
            }
            for (let gy = clipY + gridStepPt; gy < clipY + clipH; gy += gridStepPt) {
              pushOp(`${clipX.toFixed(2)} ${gy.toFixed(2)} m ${(clipX + clipW).toFixed(2)} ${gy.toFixed(2)} l`);
            }
            pushOp("S Q");
          }

          // Parts: the ONE shared part renderer (src/03 simideGetPartPdfSource) — same markup as the Model
          // canvas and the Paper viewport, vectorised to pure SVG (HTML cards included). Paint order matches
          // the canvas stacking: part visuals (z 10) -> conductors (z 25) -> connection points + labels (z 40/60).
          const onlyPdf = (capOpts && capOpts.onlyPartIds && capOpts.onlyPartIds.length) ? new Set(capOpts.onlyPartIds) : null;
          const visiblePartsPdf = ((capSchem && typeof getVisiblePartsForSchematicMode === "function")
            ? getVisiblePartsForSchematicMode(schem, "schematic")
            : (schem?.parts || [])).filter(p => !onlyPdf || onlyPdf.has(p.id));
          const cutPinsPdf = (typeof simideComputeCutPinSet === "function") ? simideComputeCutPinSet(schem) : null;
          const pendingPinLayers = [];
          visiblePartsPdf.forEach(part => {
            const src = simideGetPartPdfSource(part, { plotStyle: lay.plotStyle || "blueprint", cutPins: cutPinsPdf });
            const pLeft = ((typeof getPartModeLeft === "function") ? getPartModeLeft(part) : (part.left || 0)) + CANVAS_PAD_X;
            const pTop = ((typeof getPartModeTop === "function") ? getPartModeTop(part) : (part.top || 0)) + CANVAS_PAD_Y;
            const sheetPartX = innerX + offsetX + pLeft * fitScale;
            const sheetPartY = innerY + offsetY + pTop * fitScale;
            const sheetPartW = (src.w || 180) * fitScale;
            const sheetPartH = (src.h || 110) * fitScale;
            const tsPdf = (capOpts && capOpts.textScale && typeof window.simideScaleSvgText === "function") ? (x => window.simideScaleSvgText(x, capOpts.textScale)) : (x => x);
            renderSvgXmlStringToSheetBox(tsPdf(src.svg), sheetPartX, sheetPartY, sheetPartW, sheetPartH, src.rot, vpBg);

            // Live OLED screens (<canvas data-simide-oled>) are re-drawn as vector text at their measured box.
            if (!capSchem && Array.isArray(src.oledBoxes)) {
              src.oledBoxes.forEach(b => {
                const sb = mapUnrotatedPartBoxToSheet(b, src, sheetPartX, sheetPartY, sheetPartW, sheetPartH);
                renderVectorOledAtSheetBox(sb.x, sb.y, sb.w, sb.h);
              });
            }
            if (src.pins && src.pins.svg) {
              pendingPinLayers.push({
                svg: tsPdf(src.pins.svg),
                x: sheetPartX + src.pins.x * fitScale,
                y: sheetPartY + src.pins.y * fitScale,
                w: src.pins.w * fitScale,
                h: src.pins.h * fitScale
              });
            }
          });

          // Conductors + jump bridges + T-junctions + target port flags: the tagged wires layer of the capture.
          if (cap.layers && cap.layers.wires) {
            renderSvgXmlStringToSheetBox(
              cap.layers.wires,
              innerX + offsetX,
              innerY + offsetY,
              cap.layers.plane.w * fitScale,
              cap.layers.plane.h * fitScale,
              0,
              vpBg
            );
          }
          pendingPinLayers.forEach(pl => renderSvgXmlStringToSheetBox(pl.svg, pl.x, pl.y, pl.w, pl.h, 0, vpBg));

          pushOp("Q");
        }

        // 1. Sheet Background & Printable Frame (16px inset)
        pushOp("q");
        pushOp(`${baseBgRgb[0]} ${baseBgRgb[1]} ${baseBgRgb[2]} rg 0 0 ${ptW} ${ptH} re f Q`);
        const frameStroke = isDark && !isMono ? [0.22, 0.74, 0.97] : [0.06, 0.09, 0.16];
        if (!lay.__sheet) emitSheetBox(16, 16, dim.w - 32, dim.h - 32, null, frameStroke, 1.2, 0, [5, 3.5]);
        const isSchemMode = (typeof isSchematicSymbolMode === "function" && isSchematicSymbolMode());

        // 1b. Page sheet ("Halaman = Lembar"): the page frame fills the paper at a fixed scale and its title block is
        //     the sheet's title block — no viewports, no layout title block.
        if (lay.__sheet) {
          const m = sheetMarginPx(dim);
          const sheetSchem = lay.__sheet.schematic || getRootMainSchematic();
          const pageBg = (typeof window.simidePageBackgroundRgb === "function") ? window.simidePageBackgroundRgb(simidePageBackgroundOf(sheetSchem, lay.__sheet.pageId)) : null;
          if (pageBg) { // Request 48: the page background fills the whole page frame
            const frmB = window.simidePageFrameOf(sheetSchem, lay.__sheet.pageId);
            const frB = window.simidePageFrameRect(frmB, CANVAS_PAD_X, CANVAS_PAD_Y);
            const bw = dim.w - 2 * m, bh = dim.h - 2 * m, kb = Math.min(bw / frB.w, bh / frB.h);
            emitSheetBox(m + (bw - frB.w * kb) / 2, m + (bh - frB.h * kb) / 2, frB.w * kb, frB.h * kb, pageBg, null, 0, 0);
          }
          plotCaptureInto(sheetSchem, m, m, dim.w - 2 * m, dim.h - 2 * m, false, pageBg || baseBgRgb,
            { view: "pdf-sheet", pageId: lay.__sheet.pageId, wiresOnly: true, fitFrame: true, frameTitleBlock: true,
              // annotative text: frame scale, and the 5 mm print margin that shrinks the frame slightly (P49: ISO sizes on paper)
              textScale: (((window.simidePageFrameOf && window.simidePageFrameOf(sheetSchem, lay.__sheet.pageId)) || {}).scale || 1) / Math.min((dim.w - 2 * m) / dim.w, (dim.h - 2 * m) / dim.h) });
          plotPageViewports(sheetSchem, lay.__sheet.pageId, m, dim);
        }

        // 2. Render Every Viewport Deterministically
        const vps = lay.__sheet ? [] : (lay.viewports || []);
        vps.forEach(vp => {
          const srcObj = resolveSchematicBySourceKey(vp.sourceKey);
          const schem = srcObj ? srcObj.schematic : currentSchematic;
          const vx = 16 + (Number(vp.x) || 18);
          const vy = 16 + (Number(vp.y) || 18);
          const vw = Number(vp.w) || 800;
          const vh = Number(vp.h) || 540;
          const headerH = vp.showHeader !== false ? 28 : 0;

          const vpBg = isDark && !isMono ? [0.05, 0.075, 0.12] : [0.98, 0.99, 1];
          const vpBdr = isDark && !isMono ? [0.05, 0.65, 0.91] : [0.12, 0.16, 0.23];
          emitSheetBox(vx, vy, vw, vh, vpBg, vpBdr, 1.3, pdfLen(6));

          if (headerH > 0) {
            const hdrBg = isDark && !isMono ? [0.035, 0.055, 0.095] : [0.91, 0.94, 0.97];
            emitSheetBox(vx, vy, vw, headerH, hdrBg, vpBdr, 0.8, pdfLen(5));
            const actPgObj = (isSchemMode && typeof getActiveSchemPageObj === "function") ? getActiveSchemPageObj(schem) : null;
            const modeTag = isSchemMode ? `[SCHEMATIC IEC 60617 — P.${actPgObj ? actPgObj.num : 1}: ${actPgObj ? actPgObj.title : 'Page 1'}]` : "[PHYSICAL WIRING 1:1]";
            emitPdfText(`${vp.title || 'Viewport'}  ${modeTag}`, pdfX(vx + 10), pdfY(vy + 19), pdfLen(10), isDark && !isMono ? [0.98, 0.82, 0.25] : [0.06, 0.09, 0.16], "/F2");
          }

          const innerX = vx + 2;
          const innerY = vy + headerH + 2;
          const innerW = Math.max(120, vw - 4);
          const innerH = Math.max(80, vh - headerH - 4);

          plotCaptureInto(schem, innerX, innerY, innerW, innerH, vp.showGrid !== false, vpBg,
            { view: `pdf-${vp.id}`, pageId: viewportPageId(lay, vp), wiresOnly: true, fitFrame: !!vp.fitFrame, frameTitleBlock: lay.showTitleBlock === false });
        });

        // 3. Title block (bottom-right, the project template at its size in mm): the ONE title block SVG, vectorised — the same
        //    drawing the screen shows (no second implementation to keep in sync).
        if (!lay.__sheet && lay.showTitleBlock !== false) {
          const tbBox = layoutTitleBlockBox(lay);
          const tbX = dim.w - 24 - tbBox.w, tbY = dim.h - 24 - tbBox.h;
          renderSvgXmlStringToSheetBox(layoutTitleBlockSvg(lay, tbBox), tbX, tbY, tbBox.w, tbBox.h, 0, baseBgRgb);
        }

        // 4. Assemble Standard PDF 1.4 Document with Vector Stream & 4 Type1 Font Resources
        const contentStream = ops.join("\n") + "\n";
        if (buildOpts && buildOpts.contentOnly) return { content: contentStream, ptW, ptH, dim }; // multi-page plot (src/03g simidePdfAssemble)
        const enc = new TextEncoder();
        const streamBytes = enc.encode(contentStream);

        const chunks = [];
        let offset = 0;
        const offsets = [0];

        function pushStr(s) {
          const b = enc.encode(s);
          chunks.push(b);
          offset += b.length;
        }
        function pushBytes(b) {
          chunks.push(b);
          offset += b.length;
        }
        function startObj() {
          offsets.push(offset);
        }

        pushStr("%PDF-1.4\n");
        startObj();
        pushStr("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");
        startObj();
        pushStr("2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n");
        startObj();
        pushStr(
          `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${ptW} ${ptH}] ` +
          `/Resources << /Font << /F1 4 0 R /F2 5 0 R /F3 6 0 R /F4 7 0 R >> >> ` +
          `/Contents 8 0 R >>\nendobj\n`
        );
        startObj();
        pushStr("4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>\nendobj\n");
        startObj();
        pushStr("5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold /Encoding /WinAnsiEncoding >>\nendobj\n");
        startObj();
        pushStr("6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n");
        startObj();
        pushStr("7 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n");
        startObj();
        pushStr(`8 0 obj\n<< /Length ${streamBytes.length} >>\nstream\n`);
        pushBytes(streamBytes);
        pushStr("endstream\nendobj\n");

        const xrefOffset = offset;
        pushStr(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);
        for (let i = 1; i < offsets.length; i++) {
          pushStr(String(offsets[i]).padStart(10, "0") + " 00000 n \n");
        }
        pushStr(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`);

        const totalLen = chunks.reduce((acc, c) => acc + c.length, 0);
        const out = new Uint8Array(totalLen);
        let pos = 0;
        for (const c of chunks) {
          out.set(c, pos);
          pos += c.length;
        }
        return { pdfBytes: out, dim };
      }
      window.buildTrueVectorPdfBytesFromLayoutDom = buildTrueVectorPdfBytesFromLayoutDom;
      window.getActiveCadLayout = simideBind__("getActiveCadLayout", getActiveCadLayout);

      function uint8ArrayToBase64(bytes) {
        let binary = "";
        const chunkSize = 0x8000;
        for (let i = 0; i < bytes.length; i += chunkSize) {
          binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
        }
        return btoa(binary);
      }

      window.buildTrueVectorPdfBytesFromLayoutDom = buildTrueVectorPdfBytesFromLayoutDom;
      window.getActiveCadLayout = simideBind__("getActiveCadLayout", getActiveCadLayout);
      // Save PDF bytes: bridge (native save dialog) -> browser save picker -> download. Returns meta or null (cancelled).
      async function simideSavePdfBytes(pdfBytes, pdfFilename, lay, options = {}) {
        const actNode = (simState.projectTree?.nodes || []).find(n => n.id === simState.projectTree?.active_node_id);
        const nodeName = actNode ? actNode.name : (simState.activePreset === "mega2" ? "mega2_toren_lantai5_v26" : "mega1_groundtank_v22_8");
        const askDirectory = options.askDirectory !== false;

        // 1. Save via simide_bridge.py with Native OS Save File / Directory Picker Dialog!
        let savedViaBridge = false;
        let savedRelFolder = "";
        let savedFilename = pdfFilename;
        try {
          const b64Pdf = uint8ArrayToBase64(pdfBytes);
          const resp = await fetch(`${simState.bridgeUrl}/sim/layout/save_pdf`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              filename: pdfFilename,
              node_name: nodeName,
              pdf_base64: b64Pdf,
              ask_directory: askDirectory,
              reveal_in_finder: true
            })
          });
          if (resp.ok) {
            const j = await resp.json();
            if (j && j.status === "cancelled") {
              showToast("Vector PDF save cancelled.", "info");
              return null;
            }
            if (j && j.status === "success") {
              savedViaBridge = true;
              savedFilename = j.filename || pdfFilename;
              savedRelFolder = j.rel_folder || j.export_path || `projects/${nodeName}/ & exports_pdf/`;
            }
          }
        } catch (e) {}

        // 2. Fallback Browser Save File Picker / Download if not running inside native desktop bridge
        if (!savedViaBridge) {
          if (askDirectory && typeof window.showSaveFilePicker === "function") {
            try {
              const handle = await window.showSaveFilePicker({
                suggestedName: pdfFilename,
                types: [{ description: "Vector PDF Schematic", accept: { "application/pdf": [".pdf"] } }]
              });
              const writable = await handle.createWritable();
              await writable.write(pdfBytes);
              await writable.close();
              savedFilename = handle.name || pdfFilename;
              savedRelFolder = handle.name || "Selected Folder";
              savedViaBridge = true;
            } catch (err) {
              if (err && err.name === "AbortError") {
                showToast("Vector PDF save cancelled.", "info");
                return null;
              }
            }
          }
          if (!savedViaBridge) {
            const blob = new Blob([pdfBytes], { type: "application/pdf" });
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = pdfFilename;
            document.body.appendChild(a);
            a.click();
            a.remove();
            URL.revokeObjectURL(url);
          }
        }

        simState.lastExportedPdfMeta = {
          filename: savedFilename,
          bytes: pdfBytes.length,
          vector: true,
          paperSize: lay.paperSize,
          viewportsCount: (lay.viewports || []).length,
          pages: options.pages || 1,
          savedFolder: savedViaBridge ? savedRelFolder : "~/Downloads/"
        };
        if (savedViaBridge) {
          appendSerialLog("PDF_PLOT", `Saved 100% Vector PDF '${savedFilename}' to ${savedRelFolder}`, "text-emerald-300");
          showToast(`Saved Vector PDF '${savedFilename}' → ${savedRelFolder}`, "success");
        } else {
          showToast(`Converted & downloaded Vector PDF '${savedFilename}'`, "success");
        }
        return simState.lastExportedPdfMeta;
      }

      window.simideSavePdfBytes = simideBind__("simideSavePdfBytes", simideSavePdfBytes); // used by src/03h (project / group / node PDF)

      window.exportActiveLayoutToPdf = async function(options = {}) {
        const lay = getActiveCadLayout();
        if (!lay) return;
        const { pdfBytes } = buildTrueVectorPdfBytesFromLayoutDom(lay);
        const cleanName = lay.name.replace(/[^a-zA-Z0-9_\-]/g, "_");
        const pdfFilename = `SimIDE_${cleanName}_${lay.paperSize || 'A3'}.pdf`;
        return simideSavePdfBytes(pdfBytes, pdfFilename, lay, options);
      };

      // "PDF: all pages": every schematic page of the root schematic is plotted through the active layout (viewports
      // that follow the active page show that page; viewports locked to a page keep it) into ONE PDF with one
      // bookmark per page. options.save === false returns { bytes, pages } without saving (QA).
      // ---- "Halaman = Lembar" (Request 30): a schematic page prints by itself. Its frame fills the paper at a fixed
      // scale (frame -> paper, no margin) and its title block is the sheet's title block; no Paper Layout is needed.
      // 5 mm white margin around the frame so printers do not clip it (same for PDF and Print).
      const SHEET_MARGIN_MM = 5;
      function sheetMarginPx(dim) { return Math.round(dim.w / dim.widthMm * SHEET_MARGIN_MM * 100) / 100; }
      window.simideSheetMarginMm = SHEET_MARGIN_MM;
      function pageSheetLayout(schem, pageId, plotStyle) {
        // paper of THIS page (its own sheet or the project default): ISO sizes by name, anything else as custom mm
        const fmt = (typeof simidePageSheetFormat === "function") ? simidePageSheetFormat(schem, pageId) : null;
        const fr = window.simidePageFrameOf(schem, pageId);
        const size = fmt ? fmt.size : String(fr.format || "A3").toUpperCase();
        const iso = size !== "custom" && PAPER_SIZES_SPECS[size];
        return {
          id: "__page_sheet", name: `Page sheet ${pageId || ""}`.trim(), paperSize: iso ? size : "A3",
          customMm: iso ? null : { w: fmt ? fmt.w_mm : fr.width / 8, h: fmt ? fmt.h_mm : fr.height / 8 },
          orientation: fr.width >= fr.height ? "landscape" : "portrait", plotStyle: plotStyle || "white", showTitleBlock: false,
          viewports: [], __sheet: { pageId, schematic: schem }
        };
      }
      // Runs fn(root, pages) in the Schematic (IEC) view without re-rendering the screen (the builders read
      // simState.canvasViewMode), always restoring the view mode.
      function withSchematicView(fn, schemOverride) {
        const root = schemOverride || getRootMainSchematic();
        const prevViewMode = simState.canvasViewMode;
        simState.canvasViewMode = "schematic";
        try {
          if (typeof ensureSchematicModePositionsInitialized === "function") ensureSchematicModePositionsInitialized(root);
          return fn(root, (typeof getSchematicPages === "function") ? getSchematicPages(root) : []);
        } finally {
          simState.canvasViewMode = prevViewMode;
        }
      }
      const pickPages = (pages, pageIds) => (Array.isArray(pageIds) && pageIds.length) ? pages.filter(p => pageIds.indexOf(p.id) !== -1) : pages;
      const displayInfo = (root, pg, n) => (typeof simideDisplayPageInfo === "function") ? simideDisplayPageInfo(root, pg, n) : { num: pg.num, total: n };

      // [{ content, ptW, ptH, title, pageId }] (PDF content streams) of pages of the active node; all when pageIds is empty.
      // opts.schematic: plot the pages of that schematic (a sub-assembly of the active node, Request 56) instead of the root
      window.simidePlotPageSheets = simideBind__("simidePlotPageSheets", function(pageIds, opts = {}) {
        return withSchematicView((root, pages) => pickPages(pages, pageIds).map(pg => {
          const r = buildTrueVectorPdfBytesFromLayoutDom(pageSheetLayout(root, pg.id, opts.plotStyle), { contentOnly: true });
          return { content: r.content, ptW: r.ptW, ptH: r.ptH, title: `P.${displayInfo(root, pg, pages.length).num} ${pg.title || ""}`.trim(), pageId: pg.id };
        }), opts.schematic || null);
      });

      // PDF of one page, several pages or "all" pages of the active node (page sheets, bookmarks per page).
      // options.save === false returns { bytes, pages, titles } without saving (QA).
      window.simideExportPagePdf = simideBind__("simideExportPagePdf", async function(pageIds, options = {}) {
        const ids = (pageIds == null || pageIds === "all") ? [] : [].concat(pageIds);
        const out = simidePlotPageSheets(ids, options);
        if (!out.length) { showToast("No schematic pages to plot.", "warning"); return null; }
        const bytes = window.simidePdfAssemble(out, { outline: true });
        if (options.save === false) return { bytes, pages: out.length, titles: out.map(p => p.title) };
        const node = simideTitleBlockNodeName(getRootMainSchematic()) || "node";
        const what = out.length === 1 ? out[0].title : `all_${out.length}_pages`;
        const name = `SimIDE_${node}_${what}.pdf`.replace(/[^A-Za-z0-9_.\-]/g, "_");
        return simideSavePdfBytes(bytes, name, { name: node }, Object.assign({}, options, { pages: out.length }));
      });

      // Print pages through the browser / desktop print dialog (same DOM route as "Print layout sheet"): each page is
      // drawn by the Paper renderer at the frame's fixed scale into a print-only container, @page = the frame's paper.
      // options.print === false builds the container without opening the dialog (QA); simideClearPrintSheets() removes it.
      window.simideClearPrintSheets = simideBind__("simideClearPrintSheets", function() {
        document.getElementById("simidePrintSheets")?.remove();
        document.getElementById("simidePrintPageStyle")?.remove();
        document.body.classList.remove("simide-printing-sheets");
      });
      window.simidePrintPages = simideBind__("simidePrintPages", function(pageIds, options = {}) {
        simideClearPrintSheets();
        const built = withSchematicView((root, pages) => pickPages(pages, pageIds).map(pg => {
          // each page prints on its own paper size (named @page per size, Request 35)
          const lay = pageSheetLayout(root, pg.id, options.plotStyle);
          const dim = getPaperDimensionsPx(lay);
          const cssScale = (dim.widthMm / 25.4 * 96) / dim.w; // sheet px -> CSS px at the paper's real size
          const m = sheetMarginPx(dim);
          const textScale = (((window.simidePageFrameOf && window.simidePageFrameOf(root, pg.id)) || {}).scale || 1) / Math.min((dim.w - 2 * m) / dim.w, (dim.h - 2 * m) / dim.h); // annotative text (P38) + print margin (P49)
          const cap = buildViewportCapturedCanvasHtml(root, dim.w - 2 * m, dim.h - 2 * m, lay.plotStyle, false, { view: `print-${pg.id}`, pageId: pg.id, fitFrame: true, frameTitleBlock: true, textScale });
          const vpLayer = ((typeof simidePageBackgroundHtml === "function") ? simidePageBackgroundHtml(root, pg.id) : "") +
            ((typeof simideViewportLayerHtml === "function") ? simideViewportLayerHtml(root, pg.id, { interactive: false, plotStyle: "white" }) : "");
          const html = vpLayer ? cap.html.replace('<div class="absolute inset-0" data-simide-layer="parts">', `<div data-simide-layer="page-viewports" style="position:absolute;left:0;top:0;width:24000px;height:18000px">${vpLayer}</div><div class="absolute inset-0" data-simide-layer="parts">`) : cap.html;
          const pageName = `simide_${Math.round(dim.widthMm)}x${Math.round(dim.heightMm)}`;
          return { pageName, dim, textScale, html: `<section class="simide-print-sheet" data-print-page="${simideA6(pg.id)}" data-text-scale="${textScale}" style="page:${pageName};width:${dim.widthMm}mm;height:${dim.heightMm}mm;background:#ffffff">` +
            `<div style="position:relative;overflow:hidden;width:${dim.w}px;height:${dim.h}px;transform:scale(${cssScale.toFixed(5)});transform-origin:0 0;background:#ffffff">` +
            `<div style="position:absolute;left:${m}px;top:${m}px;width:${dim.w - 2 * m}px;height:${dim.h - 2 * m}px">${html}</div></div></section>` };
        }));
        if (!built.length) { showToast("No schematic pages to print.", "warning"); return null; }
        const box = document.createElement("div");
        box.id = "simidePrintSheets";
        box.innerHTML = built.map(b => b.html).join("");
        document.body.appendChild(box);
        if (typeof simideApplyTextScale === "function") box.querySelectorAll(".simide-print-sheet").forEach(sec => {
          const k = Number(sec.getAttribute("data-text-scale")) || 1;
          sec.querySelectorAll('[data-simide-layer="parts"]').forEach(el => simideApplyTextScale(el, k));
        });
        const sizes = new Map(built.map(b => [b.pageName, b.dim]));
        const st = document.createElement("style");
        st.id = "simidePrintPageStyle";
        st.textContent = `@page { size: ${built[0].dim.widthMm}mm ${built[0].dim.heightMm}mm; margin: 0; }\n` +
          Array.from(sizes.entries()).map(([n, d]) => `@page ${n} { size: ${d.widthMm}mm ${d.heightMm}mm; margin: 0; }`).join("\n");
        document.head.appendChild(st);
        document.body.classList.add("simide-printing-sheets");
        const result = { pages: built.length, widthMm: built[0].dim.widthMm, heightMm: built[0].dim.heightMm, sizes: Array.from(sizes.keys()) };
        if (options.print === false) return result;
        window.addEventListener("afterprint", simideClearPrintSheets, { once: true });
        window.print();
        return result;
      });

      // New Paper Layout from a page: one viewport locked to the page at the frame's fixed scale; the layout has no
      // title block of its own, so the page's title block is shown (use it to add more viewports / notes to the sheet).
      window.simideCreateLayoutFromPage = function(pageId) {
        ensureCadLayoutsInitialized();
        // pages exist in the Schematic (IEC) view only; Paper viewports follow the canvas view
        if (simState.canvasViewMode !== "schematic" && typeof setCanvasViewMode === "function") setCanvasViewMode("schematic");
        const made = withSchematicView((root, pages) => {
          const pg = pages.find(p => p.id === pageId) || pages.find(p => p.id === getActiveSchemPageId(root)) || pages[0];
          if (!pg) return null;
          const base = pageSheetLayout(root, pg.id, "white");
          const dim = getPaperDimensionsPx(base);
          const num = displayInfo(root, pg, pages.length).num;
          const stamp = Date.now();
          return {
            id: `layout_${stamp}_page`, name: `P.${num} ${pg.title || ""}`.trim(), paperSize: base.paperSize, orientation: base.orientation,
            plotStyle: "white", showTitleBlock: false, drawingTitle: pg.title || "",
            viewports: [{ id: `vp_${stamp}_page`, title: `P.${num} ${pg.title || ""}`.trim(), sourceKey: "active:main", pageId: pg.id, fitFrame: true,
              x: 8, y: 8, w: dim.w - 48, h: dim.h - 48, scaleMode: "fit", customScale: 1.0, showHeader: true, showGrid: false }]
          };
        });
        if (!made) { showToast("No schematic page to place on a layout.", "warning"); return null; }
        simState.projectTree.layouts.push(made);
        selectCadLayout(made.id);
        if (simState.canvasSpaceMode !== "paper" && typeof switchCanvasSpaceMode === "function") switchCanvasSpaceMode("paper");
        showToast(`Layout '${made.name}' created from the page`, "success");
        return made;
      };

      // Pages of the active node for the project / group / node PDF of the Schematic Tree (src/03h): page sheets by
      // default; through layout `lay` when opts.via === "layout" (viewports that follow the active page show each page).
      window.simidePlotActiveNodePages = simideBind__("simidePlotActiveNodePages", function(lay, opts = {}) {
        if (!lay || opts.via !== "layout") return simidePlotPageSheets([], opts);
        return withSchematicView((root, pages) => {
          const out = [];
          try {
            pages.forEach(pg => {
              lay.__plotPageId = pg.id;
              const r = buildTrueVectorPdfBytesFromLayoutDom(lay, { contentOnly: true });
              out.push({ content: r.content, ptW: r.ptW, ptH: r.ptH, title: `P.${displayInfo(root, pg, pages.length).num} ${pg.title || ""}`.trim(), pageId: pg.id });
            });
          } finally {
            delete lay.__plotPageId;
          }
          return out;
        });
      });

      // "PDF: all pages" of the active node: page sheets (no layout needed). options.via === "layout" plots every page
      // through the active Paper Layout instead. options.save === false returns { bytes, pages, titles } (QA).
      window.simideExportAllPagesPdf = simideBind__("simideExportAllPagesPdf", async function(options = {}) {
        if (options.via !== "layout") return simideExportPagePdf("all", options);
        const lay = getActiveCadLayout();
        if (!lay) { showToast("No Paper Layout to plot with — create one in the Layout tab first.", "warning"); return null; }
        const out = simidePlotActiveNodePages(lay, { via: "layout" });
        if (typeof renderActiveCadLayout === "function" && simState.canvasSpaceMode === "paper") renderActiveCadLayout();
        if (!out.length) { showToast("No schematic pages to plot.", "warning"); return null; }
        const bytes = window.simidePdfAssemble(out, { outline: true });
        if (options.save === false) return { bytes, pages: out.length, titles: out.map(p => p.title) };
        const cleanName = lay.name.replace(/[^a-zA-Z0-9_\-]/g, "_");
        return simideSavePdfBytes(bytes, `SimIDE_${cleanName}_${lay.paperSize || 'A3'}_all_${out.length}_pages.pdf`, lay, Object.assign({}, options, { pages: out.length }));
      });

      window.printActiveLayoutSheet = function() {
        if (simState.canvasSpaceMode !== "paper") {
          switchCanvasSpaceMode("paper");
        }
        renderActiveCadLayout();
        window.print();
      };

      // ======================================================================
      // UNDO/REDO HISTORY, FIT TO SCREEN, GRID TOGGLE, PINCH ZOOM & PART SEARCH
      // ======================================================================
      // Undo/redo is kept PER EDITING CONTEXT "<active node id>::<main | sub-assembly id>". Every snapshot
      // carries its context id and a restore into another context is refused. Restores are applied IN
      // PLACE, so the page object stays the one its parent references (sub_schematic /
      // failover_sub_schematic of the relay module) and edits keep writing back to the parent.
      // simState.historyUndo / historyRedo remain as aliases of the active context's stacks.
      simState.historyByContext = {};
      simState.historyUndo = [];
      simState.historyRedo = [];
      simState.gridVisible = true;

      function getHistoryContextId() {
        const nodeId = simState.projectTree?.active_node_id || "node";
        return `${nodeId}::${simState.activeSubAssemblyId || "main"}`;
      }
      function getHistoryStacks() {
        const ctxId = getHistoryContextId();
        let rec = simState.historyByContext[ctxId];
        if (!rec) {
          rec = simState.historyByContext[ctxId] = { ctxId, undo: [], redo: [], ref: currentSchematic };
        } else if (rec.ref !== currentSchematic) {
          // A sub-assembly page that was re-created is a new document: its old snapshots are stale.
          // The main page object may be replaced legitimately (e.g. generate from .ino): keep its history.
          if (simState.activeSubAssemblyId) { rec.undo = []; rec.redo = []; }
          rec.ref = currentSchematic;
        }
        simState.historyUndo = rec.undo;
        simState.historyRedo = rec.redo;
        return rec;
      }
      window.getSchematicHistoryContext = () => {
        const rec = getHistoryStacks();
        return { ctxId: rec.ctxId, undo: rec.undo.length, redo: rec.redo.length, labels: rec.undo.map(x => x.label) };
      };
      function restoreSchematicInPlace(target, snapObj, preserveSubSheets) {
        const keep = {};
        if (preserveSubSheets) {
          (target.parts || []).forEach(p => {
            if (p && p.id && (p.sub_schematic || p.failover_sub_schematic)) keep[p.id] = { sub: p.sub_schematic, fail: p.failover_sub_schematic };
          });
        }
        Object.keys(target).forEach(k => { delete target[k]; });
        Object.assign(target, snapObj);
        if (preserveSubSheets) {
          // Sub-assembly pages have their own history: a main-page undo must not revert or detach them.
          (target.parts || []).forEach(p => {
            const k = p && keep[p.id];
            if (!k) return;
            if (k.sub) p.sub_schematic = k.sub;
            if (k.fail) p.failover_sub_schematic = k.fail;
          });
        }
      }
      function applyHistorySnapshot(fromStack, toStack, rec, verbLabel) {
        const snap = fromStack[fromStack.length - 1];
        if (!snap || snap.ctx !== rec.ctxId) {
          showToast(`ℹ️ ${verbLabel} refused: the snapshot belongs to another page (${snap ? snap.ctx : "none"})`, "warn");
          return false;
        }
        fromStack.pop();
        toStack.push({ ctx: rec.ctxId, label: snap.label, json: JSON.stringify(currentSchematic) });
        restoreSchematicInPlace(currentSchematic, JSON.parse(snap.json), !simState.activeSubAssemblyId);
        if (simState.selectedPartId && !currentSchematic.parts.some(p => p.id === simState.selectedPartId)) {
          simState.selectedPartId = null;
          document.getElementById("componentPopover")?.classList.add("hidden");
        }
        document.getElementById("wirePopover")?.classList.add("hidden");
        if (!simState.activeSubAssemblyId) simState.mainSchematicRef = currentSchematic;
        syncDiagramJsonTextFromSchematic();
        evaluateCircuitVerification();
        if (typeof simideNotifySchematicChanged === "function") simideNotifySchematicChanged(verbLabel.toLowerCase(), { sync: true });
        else renderSchematicCanvas();
        const actNode = (simState.projectTree?.nodes || []).find(n => n.id === simState.projectTree?.active_node_id);
        if (actNode && typeof saveAllNodeJsonFiles === "function") saveAllNodeJsonFiles(actNode.id, false);
        if (typeof renderProjectTreeSidebar === "function") renderProjectTreeSidebar();
        // An open part popover holds the pre-restore part object: rebind it to the restored one.
        const compPop = document.getElementById("componentPopover");
        if (compPop && !compPop.classList.contains("hidden") && simState.selectedPartId && typeof openComponentPopover === "function") {
          try { openComponentPopover(simState.selectedPartId, null, true); } catch (e) { compPop.classList.add("hidden"); }
        }
        return true;
      }

      function updateUndoRedoMenuState() {
        getHistoryStacks();
        const btnU = document.getElementById("menuBtnUndo");
        const btnR = document.getElementById("menuBtnRedo");
        if (btnU) {
          btnU.classList.toggle("opacity-40", simState.historyUndo.length === 0);
        }
        if (btnR) {
          btnR.classList.toggle("opacity-40", simState.historyRedo.length === 0);
        }
        const badgeRev = document.getElementById("menuBadgeReverseScroll");
        if (badgeRev) {
          const isRev = !!simState.reverseScrollDirection;
          badgeRev.textContent = isRev ? "ON" : "OFF";
          badgeRev.className = isRev
            ? "text-[10px] px-1.5 py-0.5 rounded mono bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 font-bold"
            : "text-[10px] px-1.5 py-0.5 rounded mono bg-slate-800 text-slate-400";
        }
        const badgeConnHl = document.getElementById("menuBadgeConnectionHighlight");
        if (badgeConnHl) {
          const isConnHl = (typeof simideIsConnectionHighlightEnabled === "function") ? simideIsConnectionHighlightEnabled() : true;
          badgeConnHl.textContent = isConnHl ? "ON" : "OFF";
          badgeConnHl.className = isConnHl
            ? "text-[10px] px-1.5 py-0.5 rounded mono bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 font-bold"
            : "text-[10px] px-1.5 py-0.5 rounded mono bg-slate-800 text-slate-400";
        }
        const isActual = (simState.pinPlacementMode || "actual") === "actual";
        const lblPinMode = document.getElementById("menuLblPinPlacementMode");
        if (lblPinMode) {
          lblPinMode.textContent = isActual ? "Pin: Actual Part" : "Pin: Bounding Box";
        }
        const badgePinMode = document.getElementById("menuBadgePinPlacementMode");
        if (badgePinMode) {
          badgePinMode.textContent = isActual ? "WOKWI" : "BBOX";
          badgePinMode.className = isActual
            ? "text-[10px] px-1.5 py-0.5 rounded mono bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 font-bold"
            : "text-[10px] px-1.5 py-0.5 rounded mono bg-amber-500/20 text-amber-300 border border-amber-500/40 font-bold";
        }
      }

      simideSwap__pushSchematicHistory(function(actionLabel = "Edit") {
        try {
          const rec = getHistoryStacks();
          const json = JSON.stringify(currentSchematic);
          const last = rec.undo[rec.undo.length - 1];
          if (last && last.json === json) return;
          rec.undo.push({ ctx: rec.ctxId, label: String(actionLabel || "Edit"), json });
          if (rec.undo.length > 40) rec.undo.shift();
          rec.redo.length = 0;
          updateUndoRedoMenuState();
        } catch (e) {}
      });

      window.undoSchematicAction = simideBind__("undoSchematicAction", function() {
        const rec = getHistoryStacks();
        if (rec.undo.length === 0) {
          showToast("ℹ️ Nothing to undo on this page", "info");
          return;
        }
        const label = rec.undo[rec.undo.length - 1].label;
        if (applyHistorySnapshot(rec.undo, rec.redo, rec, "Undo")) showToast(`↩️ Undo applied: ${label}`, "info");
        updateUndoRedoMenuState();
      });

      window.redoSchematicAction = simideBind__("redoSchematicAction", function() {
        const rec = getHistoryStacks();
        if (rec.redo.length === 0) {
          showToast("ℹ️ Nothing to redo on this page", "info");
          return;
        }
        const label = rec.redo[rec.redo.length - 1].label;
        if (applyHistorySnapshot(rec.redo, rec.undo, rec, "Redo")) showToast(`↪️ Redo applied: ${label}`, "info");
        updateUndoRedoMenuState();
      });

      // Opening / closing a sub-assembly switches to that page's own stacks (02 owns the navigation).
      ["openSubAssemblyView", "closeSubAssemblyView"].forEach(fnName => {
        const orig = window[fnName];
        if (typeof orig !== "function" || orig.__simideHistoryWrapped) return;
        const wrapped = function() {
          const out = orig.apply(this, arguments);
          try { updateUndoRedoMenuState(); } catch (e) {}
          if (typeof simideRequestPaperRefresh === "function") simideRequestPaperRefresh(fnName);
          return out;
        };
        wrapped.__simideHistoryWrapped = true;
        window[fnName] = wrapped;
      });

      window.centerViewportOnSchematic = simideBind__("centerViewportOnSchematic", function(resetZoomToFit = false) {
        const vp = document.getElementById("schematicViewport");
        if (!vp) return;
        if (!currentSchematic.parts || currentSchematic.parts.length === 0) {
          vp.scrollLeft = Math.max(0, (CANVAS_PAD_X - 100) * simState.zoom);
          vp.scrollTop = Math.max(0, (CANVAS_PAD_Y - 80) * simState.zoom);
          return;
        }
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        currentSchematic.parts.forEach(p => {
          const eff = getEffectivePartLayout(p);
          const lx = (p.left || 0) + CANVAS_PAD_X;
          const ty = (p.top || 0) + CANVAS_PAD_Y;
          minX = Math.min(minX, lx);
          minY = Math.min(minY, ty);
          maxX = Math.max(maxX, lx + (eff.w || 180));
          maxY = Math.max(maxY, ty + (eff.h || 120));
        });
        const bboxW = Math.max(400, maxX - minX + 120);
        const bboxH = Math.max(300, maxY - minY + 120);
        const vpW = vp.clientWidth || 1150;
        const vpH = vp.clientHeight || 700;
        if (resetZoomToFit) {
          const fitZ = Math.min(vpW / bboxW, vpH / bboxH, 1.15);
          simState.zoom = Math.max(0.55, Math.min(1.35, +fitZ.toFixed(2)));
          applyZoom();
        }
        const centerX = ((minX + maxX) / 2) * simState.zoom;
        const centerY = ((minY + maxY) / 2) * simState.zoom;
        vp.scrollLeft = Math.max(0, Math.round(centerX - vpW / 2));
        vp.scrollTop = Math.max(0, Math.round(centerY - vpH / 2));
      });

      window.fitSchematicToViewport = simideBind__("fitSchematicToViewport", function() {
        centerViewportOnSchematic(true);
        showToast(`🔲 Fit to viewport (${Math.round(simState.zoom * 100)}%)`, "info");
      });

      // Make #componentPopover and #wirePopover freely draggable anywhere inside #canvasStageCard!
      (function initDraggablePopoversAndCanvasPan() {
        let popDrag = null;
        ["componentPopover", "wirePopover"].forEach(popId => {
          const popEl = document.getElementById(popId);
          if (!popEl) return;
          popEl.addEventListener("mousedown", (e) => {
            const tag = (e.target?.tagName || "").toUpperCase();
            if (tag === "INPUT" || tag === "BUTTON" || tag === "SELECT" || tag === "TEXTAREA" || e.target?.closest("button")) {
              return;
            }
            e.stopPropagation();
            const card = document.getElementById("canvasViewportStageWrap") || document.getElementById("canvasStageCard");
            if (!card) return;
            const cardRect = card.getBoundingClientRect();
            const popRect = popEl.getBoundingClientRect();
            popDrag = {
              el: popEl,
              card,
              startX: e.clientX,
              startY: e.clientY,
              origLeft: popRect.left - cardRect.left,
              origTop: popRect.top - cardRect.top
            };
          });
        });

        // Empty-canvas click-and-drag panning so user can drag/pan left, right, up, and down effortlessly
        let panState = null;
        const vp = document.getElementById("schematicViewport");
        if (vp) {
          vp.addEventListener("mousedown", (e) => {
            if (e.button !== 0 && e.button !== 1) return;
            if (e.button === 0 && simState.canvasSelectMode) return; // P108: select mode — left drag draws a selection rectangle (middle button still pans)
            if (e.target.closest(".schem-part") || e.target.closest(".wire-seg-handle") || e.target.closest(".wire-group") || e.target.closest("#componentPopover") || e.target.closest("#wirePopover") || e.target.closest("#btnPlayPause") || e.target.closest("#btnFloatingAddPart") || e.target.closest("#btnFloatingThreeDot") || e.target.closest("#floatingAddPartMenu") || e.target.closest("#floatingThreeDotMenu") || e.target.tagName === "path" || e.target.tagName === "circle") {
              return;
            }
            panState = {
              startX: e.clientX,
              startY: e.clientY,
              origScrollLeft: vp.scrollLeft,
              origScrollTop: vp.scrollTop,
              moved: false
            };
          });
        }

        window.addEventListener("mousemove", (e) => {
          if (popDrag) {
            const dx = e.clientX - popDrag.startX;
            const dy = e.clientY - popDrag.startY;
            const maxL = Math.max(20, (popDrag.card.clientWidth || 1100) - (popDrag.el.offsetWidth || 300) - 8);
            const maxT = Math.max(20, (popDrag.card.clientHeight || 700) - (popDrag.el.offsetHeight || 180) - 8);
            popDrag.el.style.left = `${Math.max(8, Math.min(maxL, Math.round(popDrag.origLeft + dx)))}px`;
            popDrag.el.style.top = `${Math.max(8, Math.min(maxT, Math.round(popDrag.origTop + dy)))}px`;
            return;
          }
          if (panState && vp) {
            const dx = e.clientX - panState.startX;
            const dy = e.clientY - panState.startY;
            if (Math.abs(dx) > 3 || Math.abs(dy) > 3) panState.moved = true;
            if (panState.moved) {
              vp.scrollLeft = panState.origScrollLeft - dx;
              vp.scrollTop = panState.origScrollTop - dy;
            }
          }
        });

        window.addEventListener("mouseup", () => {
          popDrag = null;
          panState = null;
        });
      })();

      window.toggleCanvasGrid = simideBind__("toggleCanvasGrid", function() {
        const vp = document.getElementById("schematicViewport");
        const plane = document.getElementById("schematicPlane");
        if (!vp) return;
        simState.gridVisible = !simState.gridVisible;
        vp.classList.toggle("canvas-grid", simState.gridVisible);
        if (plane) plane.classList.toggle("canvas-grid", simState.gridVisible);
        showToast(simState.gridVisible ? "▦ Schematic Grid: ON" : "▢ Schematic Grid: OFF", "info");
      });

      window.addComponentByTypeToCanvas = simideBind__("addComponentByTypeToCanvas", function(type) {
        if (typeof type === "string" && type.startsWith("macro:")) {
          return placeCustomPartMacroOnCanvas(type.slice(6));
        }
        if (type === "part-sub-assembly") {
          document.getElementById("floatingAddPartMenu")?.classList.add("hidden");
          openCreateSubAssemblyModal();
          return;
        }
        pushSchematicHistory("Add Component");
        const spec = PART_CATALOG_SPECS[type];
        const boardSpec = WOKWI_BOARDS.find(b => b.id === type);
        const isMcuBoard = Boolean(boardSpec) || /arduino|esp32|pico|nucleo|stm32|attiny/i.test(type);
        const hasMcu1 = currentSchematic.parts.some(p => p.id === "mcu1");
        const shortName = type.replace(/^(simide-|wokwi-|board-|part-)/i, "").replace(/[^a-z0-9]/gi, "_");
        const id = (isMcuBoard && !hasMcu1) ? "mcu1" : `${shortName}_${currentSchematic.parts.length + 1}`;
        const boardProp = (isMcuBoard && typeof getBoardProportionalSpec === "function")
          ? getBoardProportionalSpec(type)
          : { w: 264, h: 146 };
        const partW = spec ? spec.w : (isMcuBoard ? boardProp.w : 195);
        const partH = spec ? spec.h : (isMcuBoard ? boardProp.h : 105);
        const defaultPins = spec
          ? JSON.parse(JSON.stringify(spec.pins))
          : (isMcuBoard ? buildFullMcuPins(type, partW, partH) : [
              { name: "VCC", side: "left", offset: 25, desc: "DC Supply (+VCC)" },
              { name: "GND", side: "left", offset: 65, desc: "Common Ground (0V)" },
              { name: "SIG", side: "right", offset: 45, desc: "I/O Signal Terminal" }
            ]);
        const cleanLabel = spec
          ? `${spec.label} (${id})`
          : (boardSpec ? `${boardSpec.name} (${id})` : `${sanitizeSimIdeType(type)} (${id})`);
        currentSchematic.parts.push({
          type,
          id,
          label: cleanLabel,
          top: 140 + (currentSchematic.parts.length % 6) * 34,
          left: 320 + (currentSchematic.parts.length % 6) * 38,
          w: partW,
          h: partH,
          attrs: spec ? JSON.parse(JSON.stringify(spec.attrs || {})) : {},
          pins: defaultPins
        });
        ensureSubAssembliesInitializedOnSchematic( getRootMainSchematic(), simState.activePreset === "mega2" ? "mega2" : "mega1" );
        syncDiagramJsonTextFromSchematic();
        renderSchematicCanvas();
        evaluateCircuitVerification();
        if (typeof renderProjectTreeSidebar === "function") renderProjectTreeSidebar();
        document.getElementById("floatingAddPartMenu")?.classList.add("hidden");
        showToast(`➕ Placed ${cleanLabel} on schematic`, "success");
      });

      // ======================================================================
      // EPLAN-STYLE CUSTOM PART & MACRO LIBRARY ENGINE (custom_parts_library.json)
      // + DIRECT DISK SYNC (PyWebView Native API & File System Access API)
      // ======================================================================
      const CUSTOM_PARTS_STORAGE_KEY = "simide_custom_parts_library_v3_0";

      function getBuiltInIndustrialCustomParts() {
        const pumpSubSchem = createDefaultSubAssemblySchematic("relay_pumps", "mega1");
        const failoverSubSchem = createDefaultSubAssemblySchematic("relay_failover", "mega1");
        const opPanelSubSchem = createDefaultSubAssemblySchematic("btn_panel", "mega1");
        const ulnBankSubSchem = createDefaultSubAssemblySchematic("uln_bank", "mega2");
        const lvlShifterSubSchem = createDefaultSubAssemblySchematic("lvl1", "mega1");
        const pwrSupplySubSchem = createDefaultSubAssemblySchematic("pwr1", "mega1");

        return [
          {
            macro_id: "macro-pump-contactor-module",
            name: "⚡ Pump Contactor Relay Module (TRA/TRB/SUB)",
            shortName: "Pump Contactor Module",
            category: "⭐ Custom Parts & Macros",
            base_type: "simide-relay-module",
            id_prefix: "relay_pumps",
            sub_file_default: "sub_relay_pumps.json",
            keywords: "pump contactor relay module tra trb sub motor starter overload mcc sub-assembly macro",
            w: 285,
            h: 165,
            builtin: true,
            attrs: { role: "pump_contactor_driver", channels: "3", coilVolt: "5VDC/220VAC", isCustomMacro: "1" },
            pins: [
              { name: "26_TRA", side: "left", offset: 28, desc: "Transfer Pump A Contactor Trigger (Pin 26)" },
              { name: "27_TRB", side: "left", offset: 64, desc: "Transfer Pump B Contactor Trigger (Pin 27)" },
              { name: "28_SUB", side: "left", offset: 100, desc: "Submersible Pump Contactor Trigger (Pin 28)" },
              { name: "GND", side: "left", offset: 136, desc: "Relay Driver Common Ground (0V)" }
            ],
            sub_schematic: pumpSubSchem
          },
          {
            macro_id: "macro-failover-relay-matrix",
            name: "🛡️ 3x Failover Interlock Relay Matrix (Pin 31/41/42)",
            shortName: "3x Failover Relay Matrix",
            category: "⭐ Custom Parts & Macros",
            base_type: "simide-relay-module",
            id_prefix: "relay_failover",
            sub_file_default: "sub_relay_failover.json",
            keywords: "failover interlock relay matrix series nc parallel no radar stuck override macro",
            w: 285,
            h: 165,
            builtin: true,
            attrs: { role: "failover_interlock_matrix", channels: "3", isCustomMacro: "1" },
            pins: [
              { name: "31_SERI", side: "left", offset: 28, desc: "Series NC Cut-Off Interlock Relay (Pin 31)" },
              { name: "41_PARA", side: "left", offset: 64, desc: "Parallel Backup Contactor A Relay (Pin 41)" },
              { name: "42_PARB", side: "left", offset: 100, desc: "Parallel Backup Contactor B Relay (Pin 42)" },
              { name: "GND", side: "left", offset: 136, desc: "Relay Matrix Common Ground (0V)" }
            ],
            sub_schematic: failoverSubSchem
          },
          {
            macro_id: "macro-custom-8ch-relay-module",
            name: "⚡ Customizable Multi-Channel Relay Module (1–16 Ch, Songle/Bestep 5VDC)",
            shortName: "8 Relay Module (Customizable)",
            category: "⭐ Custom Parts & Macros",
            base_type: "simide-relay-module",
            id_prefix: "relay_mod",
            sub_file_default: "sub_relay_pumps.json",
            keywords: "relay module 8ch 4ch 2ch 1ch 16ch songle bestep optocoupler customizable channels",
            w: 604,
            h: 236,
            builtin: true,
            attrs: {
              mode: "ACTIVE_LOW",
              channels: "8",
              unified8Ch: "1",
              pinLayoutVer: "4",
              channelLabels: "TRA (26),TRB (27),SUB (28),SERI (31),PARA (41),PARB (42),FAN (46),AUX (30)",
              isCustomMacro: "1"
            },
            pins: [
              { name: "GND", side: "bottom", offset: 170, desc: "8-Relay Module Common Ground (0V)" },
              { name: "TRA", side: "bottom", offset: 204, desc: "IN1: Pump Transfer A (Pin 26)" },
              { name: "TRB", side: "bottom", offset: 238, desc: "IN2: Pump Transfer B (Pin 27)" },
              { name: "SUB", side: "bottom", offset: 272, desc: "IN3: Pump Submersible (Pin 28)" },
              { name: "SERI", side: "bottom", offset: 306, desc: "IN4: Relay Seri NC Interlock (Pin 31)" },
              { name: "PARA", side: "bottom", offset: 340, desc: "IN5: Relay Paralel A NO (Pin 41)" },
              { name: "PARB", side: "bottom", offset: 374, desc: "IN6: Relay Paralel B NO (Pin 42)" },
              { name: "FAN", side: "bottom", offset: 408, desc: "IN7: Box Panel Cooling Fan Relay (Pin 46)" },
              { name: "IN8", side: "bottom", offset: 442, desc: "IN8: Spare / Aux Relay Channel 8 (Pin 30)" },
              { name: "VCC", side: "bottom", offset: 476, desc: "8-Relay Module VCC (+5V Opto Supply)" },
              { name: "NO1", side: "top", offset: 28, desc: "CH1 (TRA) Normally Open Contact" },
              { name: "COM1", side: "top", offset: 50, desc: "CH1 (TRA) Common Contact" },
              { name: "NC1", side: "top", offset: 72, desc: "CH1 (TRA) Normally Closed Contact" },
              { name: "NO2", side: "top", offset: 100, desc: "CH2 (TRB) Normally Open Contact" },
              { name: "COM2", side: "top", offset: 122, desc: "CH2 (TRB) Common Contact" },
              { name: "NC2", side: "top", offset: 144, desc: "CH2 (TRB) Normally Closed Contact" },
              { name: "NO3", side: "top", offset: 172, desc: "CH3 (SUB) Normally Open Contact" },
              { name: "COM3", side: "top", offset: 194, desc: "CH3 (SUB) Common Contact" },
              { name: "NC3", side: "top", offset: 216, desc: "CH3 (SUB) Normally Closed Contact" },
              { name: "NO4", side: "top", offset: 244, desc: "CH4 (SERI) Normally Open Contact" },
              { name: "COM4", side: "top", offset: 266, desc: "CH4 (SERI) Common Contact" },
              { name: "NC4", side: "top", offset: 288, desc: "CH4 (SERI) Normally Closed Contact" },
              { name: "NO5", side: "top", offset: 316, desc: "CH5 (PARA) Normally Open Contact" },
              { name: "COM5", side: "top", offset: 338, desc: "CH5 (PARA) Common Contact" },
              { name: "NC5", side: "top", offset: 360, desc: "CH5 (PARA) Normally Closed Contact" },
              { name: "NO6", side: "top", offset: 388, desc: "CH6 (PARB) Normally Open Contact" },
              { name: "COM6", side: "top", offset: 410, desc: "CH6 (PARB) Common Contact" },
              { name: "NC6", side: "top", offset: 432, desc: "CH6 (PARB) Normally Closed Contact" },
              { name: "NO7", side: "top", offset: 460, desc: "CH7 (FAN) Normally Open Contact" },
              { name: "COM7", side: "top", offset: 482, desc: "CH7 (FAN) Common Contact" },
              { name: "NC7", side: "top", offset: 504, desc: "CH7 (FAN) Normally Closed Contact" },
              { name: "NO8", side: "top", offset: 532, desc: "CH8 (AUX) Normally Open Contact" },
              { name: "COM8", side: "top", offset: 554, desc: "CH8 (AUX) Common Contact" },
              { name: "NC8", side: "top", offset: 576, desc: "CH8 (AUX) Normally Closed Contact" }
            ],
            sub_schematic: pumpSubSchem
          },
          {
            macro_id: "macro-custom-barrier-terminal",
            name: "🔩 Customizable Dual-Row Barrier Terminal Strip (+5V & GND Parallel Bus)",
            shortName: "Barrier Terminal Strip (+5V/GND)",
            category: "⭐ Custom Parts & Macros",
            base_type: "part-terminal-block",
            id_prefix: "tb_pwr_dist",
            sub_file_default: "sub_terminal_strip.json",
            keywords: "terminal block barrier strip screw parallel 5v gnd busbar customizable pins poles",
            w: 195,
            h: 132,
            builtin: true,
            attrs: {
              strip: "TB-5V/GND",
              poles: "12",
              busMode: "split_5v_gnd",
              busGroups: "V5_IN,V5_MCU,V5_RLY,V5_US1,V5_US2,V5_AUX;GND_IN,GND_MCU,GND_RLY,GND_US1,GND_US2,GND_SW",
              isCustomMacro: "1"
            },
            pins: [
              { name: "V5_IN", side: "left", offset: 36, desc: "+5V Bus Input (from LM2596 VOUT+)" },
              { name: "GND_IN", side: "left", offset: 92, desc: "0V GND Bus Input (from LM2596 VOUT-)" },
              { name: "V5_MCU", side: "bottom", offset: 18, desc: "+5V Parallel Out -> Mega 2560 VIN_5V" },
              { name: "V5_US1", side: "bottom", offset: 46, desc: "+5V Parallel Out -> US1 VCC" },
              { name: "V5_US2", side: "bottom", offset: 74, desc: "+5V Parallel Out -> US2 VCC" },
              { name: "V5_RLY", side: "bottom", offset: 102, desc: "+5V Parallel Out -> 8-Relay Module VCC" },
              { name: "GND_MCU", side: "bottom", offset: 124, desc: "0V GND Parallel Out -> Mega 2560 GND_IN" },
              { name: "GND_US1", side: "bottom", offset: 144, desc: "0V GND Parallel Out -> US1 GND" },
              { name: "GND_US2", side: "bottom", offset: 164, desc: "0V GND Parallel Out -> US2 GND" },
              { name: "GND_RLY", side: "bottom", offset: 182, desc: "0V GND Parallel Out -> 8-Relay & Switches GND" }
            ]
          },
          {
            macro_id: "macro-operator-station-vertical",
            name: "🎛️ Operator Pushbutton & Pilot Station — Vertical Door Panel (Actual)",
            shortName: "Operator Station (Vertical Door)",
            category: "⭐ Custom Parts & Macros",
            base_type: "part-operator-panel-vertical",
            id_prefix: "btn_panel_vert",
            sub_file_default: "sub_operator_panel.json",
            keywords: "operator pushbutton pilot station vertical door panel red led top button bottom actual",
            w: 235,
            h: 365,
            builtin: true,
            attrs: { node: "MEGA_1", layout: "vertical", isCustomMacro: "1" },
            pins: [
              { name: "A0", side: "top", offset: 28, desc: "OLED Page / Alarm ACK Pushbutton (Pin A0)" },
              { name: "A1", side: "top", offset: 66, desc: "AUTO / MANUAL Selector Pushbutton (Pin A1)" },
              { name: "A2", side: "top", offset: 104, desc: "Manual Pump A Pushbutton (Pin A2)" },
              { name: "A3", side: "top", offset: 142, desc: "Manual Pump B Pushbutton (Pin A3)" },
              { name: "A4", side: "top", offset: 180, desc: "Manual Submersible Pushbutton (Pin A4)" },
              { name: "GND", side: "top", offset: 212, desc: "Operator Station Common Ground (0V)" }
            ],
            sub_schematic: opPanelSubSchem
          },
          {
            macro_id: "macro-operator-station",
            name: "🎛️ Operator Pushbutton & Pilot Station — Horizontal Classic (v1)",
            shortName: "Operator Pushbutton Station (v1)",
            category: "⭐ Custom Parts & Macros",
            base_type: "part-operator-panel",
            id_prefix: "btn_panel",
            sub_file_default: "sub_operator_panel.json",
            keywords: "operator pushbutton pilot station panel a0 a1 a2 a3 a4 led buzzer macro",
            w: 300,
            h: 245,
            builtin: true,
            attrs: { node: "MEGA_1", isCustomMacro: "1" },
            pins: [
              { name: "A0", side: "top", offset: 32, desc: "OLED Page / Alarm ACK Pushbutton (Pin A0)" },
              { name: "A1", side: "top", offset: 80, desc: "AUTO / MANUAL Selector Pushbutton (Pin A1)" },
              { name: "A2", side: "top", offset: 128, desc: "Manual Pump A Pushbutton (Pin A2)" },
              { name: "A3", side: "top", offset: 176, desc: "Manual Pump B Pushbutton (Pin A3)" },
              { name: "A4", side: "top", offset: 224, desc: "Manual Submersible Pushbutton (Pin A4)" },
              { name: "GND", side: "top", offset: 270, desc: "Operator Station Common Ground (0V)" }
            ],
            sub_schematic: opPanelSubSchem
          },
          {
            macro_id: "macro-uln2003-lamp-bank",
            name: "💡 ULN2003 15-Lamp Level Annunciator Bank",
            shortName: "ULN2003 15-Lamp Bank",
            category: "⭐ Custom Parts & Macros",
            base_type: "part-sub-assembly",
            id_prefix: "uln_bank",
            sub_file_default: "sub_uln2003_lamps.json",
            keywords: "uln2003 15 lamp annunciator led bar graph darlington driver mega2 macro",
            w: 285,
            h: 185,
            builtin: true,
            attrs: { subModule: "uln_bank", isCustomMacro: "1" },
            pins: [
              { name: "P40_47", side: "left", offset: 34, desc: "Ground Tank Lamp Bus (Pins 40..47)" },
              { name: "P32_39", side: "left", offset: 68, desc: "Roof Tank L5 Lamp Bus (Pins 32..39)" },
              { name: "COM_24V", side: "left", offset: 102, desc: "+24VDC Lamp Common Anode Supply" },
              { name: "GND", side: "left", offset: 136, desc: "ULN2003 Emitter Common Ground (0V)" },
              { name: "LAMP_OK", side: "right", offset: 68, desc: "Annunciator Bus Status Output" }
            ],
            sub_schematic: ulnBankSubSchem
          },
          {
            macro_id: "macro-uart-level-shifter",
            name: "🔌 4-Ch BSS138 UART Logic Level Shifter Sub-Assembly",
            shortName: "UART Logic Shifter Sub-Assy",
            category: "⭐ Custom Parts & Macros",
            base_type: "part-logic-level-shifter",
            id_prefix: "lvl_uart",
            sub_file_default: "sub_uart_shifter.json",
            keywords: "logic level shifter bss138 uart 5v 3.3v esp32 mega interface macro",
            w: 235,
            h: 150,
            builtin: true,
            attrs: { hv: "5.0", lv: "3.3", mode: "BI-DIRECTIONAL BSS138", isCustomMacro: "1" },
            pins: [
              { name: "HV", side: "left", offset: 22, desc: "High Voltage Ref (5V Mega)" },
              { name: "HV1", side: "left", offset: 48, desc: "Channel 1 High Side (5V TX2)" },
              { name: "HV2", side: "left", offset: 72, desc: "Channel 2 High Side (5V RX2)" },
              { name: "HV3", side: "left", offset: 96, desc: "Channel 3 High Side (5V)" },
              { name: "HV4", side: "left", offset: 120, desc: "Channel 4 High Side (5V)" },
              { name: "GND", side: "bottom", offset: 115, desc: "Common Ground (GND)" },
              { name: "LV", side: "right", offset: 22, desc: "Low Voltage Ref (3.3V ESP32)" },
              { name: "LV1", side: "right", offset: 48, desc: "Channel 1 Low Side (3.3V RX)" },
              { name: "LV2", side: "right", offset: 72, desc: "Channel 2 Low Side (3.3V TX)" },
              { name: "LV3", side: "right", offset: 96, desc: "Channel 3 Low Side (3.3V)" },
              { name: "LV4", side: "right", offset: 120, desc: "Channel 4 Low Side (3.3V)" }
            ],
            sub_schematic: lvlShifterSubSchem
          },
          {
            macro_id: "macro-power-distribution-panel",
            name: "🔋 Industrial Multi-Rail DC Power Supply (24V/12V/5V/3.3V)",
            shortName: "Multi-Rail DC Power Panel",
            category: "⭐ Custom Parts & Macros",
            base_type: "part-power-supply",
            id_prefix: "pwr_panel",
            sub_file_default: "sub_power_supply.json",
            keywords: "power supply smps 24v 12v 5v 3.3v buck converter mcb emi filter macro",
            w: 225,
            h: 130,
            builtin: true,
            attrs: { v24: "24.0", v12: "12.0", v5: "5.0", isCustomMacro: "1" },
            pins: [
              { name: "AC_L", side: "left", offset: 40, desc: "220VAC Line Input" },
              { name: "AC_N", side: "left", offset: 80, desc: "220VAC Neutral Input" },
              { name: "24V+", side: "right", offset: 25, desc: "+24VDC Output Rail" },
              { name: "12V+", side: "right", offset: 50, desc: "+12VDC Output Rail" },
              { name: "5V+", side: "right", offset: 75, desc: "+5VDC Output Rail" },
              { name: "GND", side: "right", offset: 100, desc: "DC Common Ground (0V)" }
            ],
            sub_schematic: pwrSupplySubSchem
          }
        ];
      }

      function initCustomPartsLibrary() {
        const builtins = getBuiltInIndustrialCustomParts();
        let savedUserMacros = [];
        try {
          const raw = localStorage.getItem(CUSTOM_PARTS_STORAGE_KEY);
          if (raw) {
            const parsed = JSON.parse(raw);
            const arr = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.macros) ? parsed.macros : []);
            savedUserMacros = arr.filter(m => m && m.macro_id && !builtins.some(b => b.macro_id === m.macro_id));
          }
        } catch (e) {}
        simState.customPartLibrary = [...builtins, ...savedUserMacros];
        syncCustomPartsToSelectDropdown();
        if (typeof syncPartLibraryJsonEditor === "function") syncPartLibraryJsonEditor();
      }

      function persistCustomPartsLibrary() {
        if (!Array.isArray(simState.customPartLibrary)) return;
        const payload = {
          version: "3.0",
          editor: "simide",
          updated_at: new Date().toISOString(),
          total_macros: simState.customPartLibrary.length,
          macros: simState.customPartLibrary
        };
        const jsonStr = JSON.stringify(payload, null, 2);
        try {
          localStorage.setItem(CUSTOM_PARTS_STORAGE_KEY, jsonStr);
        } catch (e) {}
        fetch(`${simState.bridgeUrl}/sim/save_disk_file`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ rel_path: "custom_parts_library.json", content: jsonStr })
        }).catch(() => {});
        // Also persist to PyWebView desktop API or mounted local folder if active!
        if (window.pywebview && window.pywebview.api && typeof window.pywebview.api.save_custom_library === "function") {
          try { window.pywebview.api.save_custom_library(jsonStr); } catch (e) {}
        }
        if (simState.mountedDirHandle && typeof writeTextToMountedFolder === "function") {
          writeTextToMountedFolder("custom_parts_library.json", jsonStr).catch(() => {});
        }
        syncCustomPartsToSelectDropdown();
        if (typeof syncPartLibraryJsonEditor === "function") syncPartLibraryJsonEditor();
      }

      function syncCustomPartsToSelectDropdown() {
        const sel = document.getElementById("addPartSelect");
        const countLbl = document.getElementById("lblCustomPartsCount");
        const macros = simState.customPartLibrary || [];
        if (countLbl) countLbl.textContent = String(macros.length);
        if (!sel) return;

        let optGroup = sel.querySelector('optgroup[data-custom-macro-group="1"]');
        if (!optGroup) {
          optGroup = document.createElement("optgroup");
          optGroup.setAttribute("data-custom-macro-group", "1");
          optGroup.label = "⭐ Custom Parts & Macros (Reusable Sub-Assemblies)";
          sel.insertBefore(optGroup, sel.firstChild);
        }
        optGroup.innerHTML = macros.map(m => {
          const pCnt = m.sub_schematic?.parts?.length || 0;
          const nCnt = m.sub_schematic?.connections?.length || 0;
          return `<option value="macro:${simideA6(m.macro_id)}">${simideH6(m.name)} [${(m.pins || []).length} Pins · ${pCnt} Parts · ${nCnt} Nets]</option>`;
        }).join("");
      }

      // Instantiate an INDEPENDENT DEEP COPY of a Custom Part / Macro onto the active canvas!
      window.placeCustomPartMacroOnCanvas = simideBind__("placeCustomPartMacroOnCanvas", function(macroId) {
        if (!Array.isArray(simState.customPartLibrary)) initCustomPartsLibrary();
        const macro = (simState.customPartLibrary || []).find(m => m.macro_id === macroId);
        if (!macro) {
          showToast(`Custom Part '${macroId}' not found in library`, "warn");
          return null;
        }
        if (typeof pushSchematicHistory === "function") pushSchematicHistory(`Place Custom Part ${macro.shortName || macro.name}`);

        const existingIds = new Set((currentSchematic.parts || []).map(p => p.id));
        const basePrefix = (macro.id_prefix || macro.macro_id.replace(/^macro-/, "")).replace(/[^a-zA-Z0-9_]/g, "_");
        let newId = basePrefix;
        let suffix = 1;
        while (existingIds.has(newId)) {
          suffix++;
          newId = `${basePrefix}_${suffix}`;
        }

        const subFile = `sub_${newId}.json`;
        const clonedPins = JSON.parse(JSON.stringify(macro.pins || []));
        const clonedAttrs = Object.assign({}, JSON.parse(JSON.stringify(macro.attrs || {})), {
          macro_id: macro.macro_id,
          isCustomMacroInstance: "1"
        });

        let clonedSubSchem = null;
        if (macro.sub_schematic && Array.isArray(macro.sub_schematic.parts)) {
          clonedSubSchem = JSON.parse(JSON.stringify(macro.sub_schematic));
          clonedSubSchem.sub_id = newId;
          clonedSubSchem.sub_file = subFile;
        } else {
          clonedSubSchem = buildCustomSubAssemblySchematic(newId, macro.shortName || macro.name, subFile, clonedPins.map(p => p.name));
        }

        const newPart = {
          type: macro.base_type || "part-sub-assembly",
          id: newId,
          label: `${macro.shortName || macro.name.replace(/^[^\w]+/, "").trim()} (${newId})`,
          top: 150 + ((currentSchematic.parts || []).length % 6) * 36,
          left: 340 + ((currentSchematic.parts || []).length % 6) * 42,
          w: macro.w || 275,
          h: macro.h || 175,
          attrs: clonedAttrs,
          pins: clonedPins,
          sub_file: subFile,
          sub_schematic: clonedSubSchem
        };

        // Placed macros never inherit the Device tag stored with the macro (automatic numbering on this page).
        if (newPart.attrs && newPart.attrs.deviceTag !== undefined) delete newPart.attrs.deviceTag;
        currentSchematic.parts.push(newPart);
        simState.selectedPartId = newPart.id;
        syncDiagramJsonTextFromSchematic();
        renderSchematicCanvas();
        evaluateCircuitVerification();
        if (typeof renderProjectTreeSidebar === "function") renderProjectTreeSidebar();
        document.getElementById("floatingAddPartMenu")?.classList.add("hidden");
        showToast(`⭐ Placed Custom Part '${newPart.label}' (Independent copy ready to customize!)`, "success");
        return newPart;
      });

      // Save ANY selected Component or Sub-Assembly on the Canvas into the Custom Part Library
      window.saveComponentToCustomPartLibrary = simideBind__("saveComponentToCustomPartLibrary", function(partId, customTitleOverride = null) {
        if (!Array.isArray(simState.customPartLibrary)) initCustomPartsLibrary();
        const part = (currentSchematic.parts || []).find(p => p.id === partId);
        if (!part) {
          showToast("Select a component on the canvas first", "warn");
          return null;
        }
        const defaultName = customTitleOverride || part.label || part.id;
        const enteredName = customTitleOverride || window.prompt(
          "Enter name for this Custom Part in the Part Library (can be placed & modified anytime):",
          defaultName.startsWith("⭐") ? defaultName : `⭐ ${defaultName}`
        );
        if (!enteredName || !enteredName.trim()) return null;
        const cleanName = enteredName.trim();
        const slug = cleanName.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "") || `custom_part_${Date.now()}`;
        const macroId = `macro_user_${slug}_${Date.now().toString().slice(-4)}`;

        const eff = getEffectivePartLayout(part);
        const pinsCopy = JSON.parse(JSON.stringify(part.pins || eff.pins || []));
        let subSchemCopy = null;
        if (part.sub_schematic && Array.isArray(part.sub_schematic.parts)) {
          subSchemCopy = serializeCleanSchematicObject(part.sub_schematic, false);
        } else {
          // Automatically generate an internal sub-assembly schematic with TB_EXT and a copy of this part inside!
          subSchemCopy = buildCustomSubAssemblySchematic(slug, cleanName, `sub_${slug}.json`, pinsCopy.map(p => p.name));
        }

        const newMacro = {
          macro_id: macroId,
          name: cleanName.startsWith("⭐") || cleanName.startsWith("📦") || cleanName.startsWith("⚡") ? cleanName : `⭐ ${cleanName}`,
          shortName: cleanName.replace(/^[^\w]+/, "").trim().slice(0, 26),
          category: "⭐ Custom Parts & Macros",
          base_type: isPartSubAssembly(part) ? (part.type || "part-sub-assembly") : "part-sub-assembly",
          id_prefix: slug.slice(0, 18),
          sub_file_default: `sub_${slug}.json`,
          keywords: `custom macro user sub-assembly ${cleanName.toLowerCase()} ${part.type}`,
          w: eff.w || 265,
          h: eff.h || 175,
          builtin: false,
          attrs: Object.assign({}, JSON.parse(JSON.stringify(part.attrs || {})), { isCustomMacro: "1" }),
          pins: pinsCopy,
          sub_schematic: subSchemCopy
        };

        simState.customPartLibrary.unshift(newMacro);
        persistCustomPartsLibrary();
        renderSearchablePartLists(document.getElementById("drawPartSearchInput")?.value || "", "both");
        showToast(`⭐ Saved '${newMacro.name}' to Custom Part Library!`, "success");
        return newMacro;
      });

      // Save the ENTIRE Active Canvas Sheet (Main Schematic OR Active Sub-Assembly) as a reusable Custom Part Macro!
      window.saveActiveCanvasSheetAsCustomPart = simideBind__("saveActiveCanvasSheetAsCustomPart", function(customTitleOverride = null, customPinsCsvOverride = null) {
        if (!Array.isArray(simState.customPartLibrary)) initCustomPartsLibrary();
        syncDiagramJsonTextFromSchematic();

        const isSub = Boolean(simState.activeSubAssemblyId);
        const actNode = (simState.projectTree?.nodes || []).find(n => n.id === simState.projectTree?.active_node_id);
        const defaultSheetTitle = isSub
          ? (`Sub-Assembly ${simState.activeSubAssemblyId}`)
          : (`${actNode ? actNode.name : 'Main Schematic'} Assembly Macro`);

        const enteredTitle = customTitleOverride || window.prompt(
          `Save entire active schematic sheet as a reusable Custom Part Macro in Part Library:\n\nEnter Custom Part Name:`,
          `⭐ ${defaultSheetTitle}`
        );
        if (!enteredTitle || !enteredTitle.trim()) return null;
        const cleanTitle = enteredTitle.trim();

        // Detect existing TB_EXT terminal pins if present on the sheet
        const existingTb = (currentSchematic.parts || []).find(p => p.type === "part-terminal-block");
        const defaultPinsCsv = existingTb && Array.isArray(existingTb.pins) && existingTb.pins.length > 0
          ? existingTb.pins.map(p => p.name).join(", ")
          : "VCC_5V, GND_0V, IN_1, IN_2, OUT_1, OUT_2";

        const rawPinsCsv = customPinsCsvOverride || window.prompt(
          "External Harness Terminal Pins for this Custom Part (comma-separated, synced with internal TB_EXT):",
          defaultPinsCsv
        );
        if (rawPinsCsv === null) return null;
        const pinNames = rawPinsCsv.split(",").map(s => s.trim()).filter(Boolean);
        if (pinNames.length === 0) pinNames.push("VCC_5V", "GND_0V", "SIG_IO");

        const slug = cleanTitle.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "") || `sheet_macro_${Date.now()}`;
        const macroId = `macro_sheet_${slug}_${Date.now().toString().slice(-4)}`;

        // Deep clone currentSchematic as the internal sub_schematic of the new Custom Part!
        const clonedSheet = serializeCleanSchematicObject(currentSchematic, false);
        clonedSheet.sub_id = slug;
        clonedSheet.sub_file = `sub_${slug}.json`;

        // Ensure an interface terminal block (tb_ext) exists inside clonedSheet so external pins map 1:1
        let tbPart = (clonedSheet.parts || []).find(p => p.type === "part-terminal-block");
        const tbH = Math.max(180, pinNames.length * 36 + 45);
        const tbPins = pinNames.map((pName, idx) => ({
          name: pName,
          side: "right",
          offset: 34 + idx * 34,
          desc: `External Harness Pin ${pName}`
        }));
        if (!tbPart) {
          clonedSheet.parts.unshift({
            type: "part-terminal-block",
            id: "tb_ext",
            label: `TB_EXT (${cleanTitle.replace(/^[^\w]+/, "").trim()} Interface)`,
            top: 40,
            left: 35,
            w: 215,
            h: tbH,
            attrs: { strip: "X-EXT", poles: String(pinNames.length), isInterfaceStrip: "1" },
            pins: tbPins
          });
        } else {
          tbPart.h = tbH;
          tbPart.pins = tbPins;
        }

        // Build left/right external pins for the parent block symbol
        const half = Math.ceil(pinNames.length / 2);
        const blockH = Math.max(165, half * 36 + 48);
        const blockPins = pinNames.map((pName, idx) => {
          const isLeft = idx < half;
          const sideIdx = isLeft ? idx : (idx - half);
          return {
            name: pName,
            side: isLeft ? "left" : "right",
            offset: 34 + sideIdx * 34,
            desc: `Macro Terminal ${pName}`
          };
        });

        const newMacro = {
          macro_id: macroId,
          name: cleanTitle.startsWith("⭐") || cleanTitle.startsWith("📦") ? cleanTitle : `⭐ ${cleanTitle}`,
          shortName: cleanTitle.replace(/^[^\w]+/, "").trim().slice(0, 26),
          category: "⭐ Custom Parts & Macros",
          base_type: "part-sub-assembly",
          id_prefix: slug.slice(0, 18),
          sub_file_default: `sub_${slug}.json`,
          keywords: `custom sheet macro sub-assembly ${cleanTitle.toLowerCase()}`,
          w: 285,
          h: blockH,
          builtin: false,
          attrs: { subModule: slug, isCustomMacro: "1", sourceSheet: isSub ? simState.activeSubAssemblyId : "main" },
          pins: blockPins,
          sub_schematic: clonedSheet
        };

        simState.customPartLibrary.unshift(newMacro);
        persistCustomPartsLibrary();
        renderSearchablePartLists(document.getElementById("drawPartSearchInput")?.value || "", "both");
        showToast(`⭐ Saved entire sheet as Custom Part '${newMacro.name}' (${clonedSheet.parts.length} parts, ${clonedSheet.connections.length} nets)!`, "success");
        return newMacro;
      });

      window.deleteCustomPartMacro = function(macroId) {
        if (!Array.isArray(simState.customPartLibrary)) return;
        const target = simState.customPartLibrary.find(m => m.macro_id === macroId);
        if (!target) return;
        simState.customPartLibrary = simState.customPartLibrary.filter(m => m.macro_id !== macroId);
        persistCustomPartsLibrary();
        renderSearchablePartLists(document.getElementById("drawPartSearchInput")?.value || "", "both");
        showToast(`🗑️ Removed '${target.name}' from Custom Part Library`, "info");
      };

      window.downloadCustomPartsLibraryJson = function() {
        if (!Array.isArray(simState.customPartLibrary)) initCustomPartsLibrary();
        const payload = {
          version: "3.0",
          editor: "simide",
          updated_at: new Date().toISOString(),
          total_macros: simState.customPartLibrary.length,
          macros: simState.customPartLibrary
        };
        const jsonStr = JSON.stringify(payload, null, 2);
        const blob = new Blob([jsonStr], { type: "application/json;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "custom_parts_library.json";
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        showToast(`💾 Downloaded custom_parts_library.json (${simState.customPartLibrary.length} Custom Parts & Macros)`, "success");
      };

      window.triggerImportCustomPartsLibrary = function() {
        const inp = document.getElementById("hiddenImportCustomLibInput");
        if (!inp) return;
        inp.value = "";
        inp.click();
      };

      document.getElementById("hiddenImportCustomLibInput")?.addEventListener("change", async (e) => {
        const f = e.target.files?.[0];
        if (!f) return;
        try {
          const parsed = JSON.parse(await f.text());
          const arr = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.macros) ? parsed.macros : (parsed?.macro_id ? [parsed] : []));
          if (arr.length === 0) {
            showToast("❌ Invalid Custom Part Library JSON file", "error");
            return;
          }
          if (!Array.isArray(simState.customPartLibrary)) initCustomPartsLibrary();
          let added = 0;
          arr.forEach(m => {
            if (!m || !m.macro_id) return;
            const idx = simState.customPartLibrary.findIndex(x => x.macro_id === m.macro_id);
            if (idx >= 0) simState.customPartLibrary[idx] = m;
            else simState.customPartLibrary.unshift(m);
            added++;
          });
          persistCustomPartsLibrary();
          renderSearchablePartLists("", "both");
          showToast(`📂 Imported ${added} Custom Part Macro(s) from '${f.name}'!`, "success");
        } catch (err) {
          showToast(`❌ Failed to parse '${f.name}': ${err.message}`, "error");
        }
      });

      // Native File System Access API (showDirectoryPicker) + PyWebView Direct Disk Sync
      window.mountLocalWorkspaceFolder = async function() {
        if (window.pywebview && window.pywebview.api && typeof window.pywebview.api.select_workspace_folder === "function") {
          try {
            const res = await window.pywebview.api.select_workspace_folder();
            if (res && res.folder_path) {
              const lbl = document.getElementById("lblDirectDiskMountStatus");
              if (lbl) {
                lbl.textContent = `🟢 Desktop Native Disk Sync: ${res.folder_path}`;
                lbl.className = "text-[9px] text-emerald-300 font-bold truncate";
              }
              showToast(`🟢 Mounted native disk folder: ${res.folder_path}`, "success");
            }
            return;
          } catch (e) {}
        }
        if (typeof window.showDirectoryPicker === "function") {
          try {
            const dirHandle = await window.showDirectoryPicker({ mode: "readwrite" });
            simState.mountedDirHandle = dirHandle;
            const lbl = document.getElementById("lblDirectDiskMountStatus");
            if (lbl) {
              lbl.textContent = `🟢 Direct Disk Mounted: ${dirHandle.name}/ (Auto-saving files)`;
              lbl.className = "text-[9px] text-emerald-300 font-bold truncate";
            }
            // Immediately write custom_parts_library.json and active node bundle to the mounted folder
            persistCustomPartsLibrary();
            const actBundle = buildNodeMasterBundleObject(null);
            if (actBundle) {
              await writeTextToMountedFolder(`projects/${actBundle.folder}/node_project.simide.json`, JSON.stringify(actBundle, null, 2));
              await writeTextToMountedFolder(`projects/${actBundle.folder}/diagram.json`, JSON.stringify(actBundle.files.diagram, null, 2));
              await writeTextToMountedFolder(`projects/${actBundle.folder}/layouts.json`, JSON.stringify({ version: 1, layouts: actBundle.files.layouts }, null, 2));
            }
            showToast(`🟢 Direct Disk Sync active on folder '${dirHandle.name}/'! All saves now write directly to disk.`, "success");
          } catch (err) {
            if (err.name !== "AbortError") {
              showToast(`ℹ️ Could not mount folder: ${err.message}`, "warn");
            }
          }
        } else {
          showToast("ℹ️ Direct Folder Mount requires Chromium (Chrome/Edge) or running simide_desktop.py (PyWebView).", "info");
        }
      };

      window.writeTextToMountedFolder = simideBind__("writeTextToMountedFolder", async function(relPath, contentStr) {
        if (window.pywebview && window.pywebview.api && typeof window.pywebview.api.write_workspace_file === "function") {
          try {
            await window.pywebview.api.write_workspace_file(relPath, contentStr);
            return true;
          } catch (e) {}
        }
        if (!simState.mountedDirHandle) return false;
        const parts = String(relPath).split("/").filter(Boolean);
        let curDir = simState.mountedDirHandle;
        for (let i = 0; i < parts.length - 1; i++) {
          curDir = await curDir.getDirectoryHandle(parts[i], { create: true });
        }
        const fileHandle = await curDir.getFileHandle(parts[parts.length - 1], { create: true });
        const writable = await fileHandle.createWritable();
        await writable.write(contentStr);
        await writable.close();
        return true;
      });

      // Wokwi-style Visual Component Catalog with SVG Thumbnails & Search
      const VISUAL_COMPONENT_CATALOG = [
        { category: "Microcontrollers & IoT Bridges (Wokwi)", items: [
          { type: "simide-arduino-mega", name: "Arduino Mega 2560 R3 (wokwi-arduino-mega)", keywords: "arduino mega 2560 atmega2560 mcu board wokwi-arduino-mega", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><rect x="2" y="7" width="28" height="18" rx="2" fill="#0369a1" stroke="#38bdf8"/><rect x="11" y="11" width="8" height="8" fill="#090d16"/></svg>` },
          { type: "board-esp32-c3-devkitm-1", name: "ESP32-C3 SuperMini (16-Pin USB-C IoT Bridge)", keywords: "esp32 c3 supermini super mini usb-c wifi ble iot bridge groundtank", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><rect x="6" y="4" width="20" height="24" rx="2.5" fill="#18181b" stroke="#f59e0b"/><rect x="11" y="2" width="10" height="5" rx="1" fill="#cbd5e1"/><rect x="12" y="13" width="8" height="8" transform="rotate(45 16 17)" fill="#090d16" stroke="#64748b" stroke-width="0.8"/></svg>` },
          { type: "simide-esp32-devkit-v1", name: "ESP32 DevKit V1 (wokwi-esp32-devkit-v1)", keywords: "esp32 devkit v1 wroom wifi ble bridge wokwi-esp32-devkit-v1", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><rect x="3" y="7" width="26" height="18" rx="2" fill="#0f172a" stroke="#34d399"/><rect x="8" y="10" width="10" height="12" fill="#cbd5e1"/></svg>` },
          { type: "simide-arduino-uno", name: "Arduino Uno R3 (wokwi-arduino-uno)", keywords: "arduino uno r3 atmega328p wokwi-arduino-uno", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><rect x="4" y="7" width="24" height="18" rx="2" fill="#0284c7" stroke="#7dd3fc"/></svg>` },
          { type: "simide-arduino-nano", name: "Arduino Nano (wokwi-arduino-nano)", keywords: "arduino nano atmega328p dip30 wokwi-arduino-nano", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><rect x="4" y="10" width="24" height="12" rx="1.5" fill="#0369a1" stroke="#38bdf8"/></svg>` },
          { type: "simide-pi-pico", name: "Raspberry Pi Pico RP2040 (wokwi-pi-pico)", keywords: "raspberry pi pico rp2040 arm cortex m0+ wokwi-pi-pico", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><rect x="8" y="4" width="16" height="24" rx="1.5" fill="#15803d" stroke="#4ade80"/><rect x="13" y="12" width="6" height="6" fill="#090d16"/></svg>` },
          { type: "simide-nano-rp2040-connect", name: "Arduino Nano RP2040 Connect (wokwi-nano-rp2040-connect)", keywords: "arduino nano rp2040 connect wifi ble imu wokwi-nano-rp2040-connect", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><rect x="4" y="10" width="24" height="12" rx="1.5" fill="#0f172a" stroke="#38bdf8"/></svg>` },
          { type: "simide-attiny85", name: "ATtiny85 8-Pin MCU (wokwi-attiny85)", keywords: "attiny85 dip8 avr microcontroller wokwi-attiny85", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><rect x="9" y="9" width="14" height="14" rx="1.5" fill="#1e293b" stroke="#94a3b8"/></svg>` },
          { type: "simide-franzininho", name: "Franzininho DIY ATtiny85 Board (wokwi-franzininho)", keywords: "franzininho attiny85 board wokwi-franzininho", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><rect x="7" y="5" width="18" height="22" rx="2" fill="#854d0e" stroke="#facc15"/></svg>` }
        ]},
        { category: "Displays & LEDs (Wokwi Elements)", items: [
          { type: "simide-led", name: "LED 5mm (wokwi-led)", keywords: "led indicator lamp pilot light diode wokwi-led", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><path d="M11 16V10a5 5 0 0 1 10 0v6H11z" fill="#ef4444"/><rect x="9" y="16" width="14" height="3" rx="1" fill="#dc2626"/><line x1="13" y1="19" x2="13" y2="28" stroke="#94a3b8" stroke-width="2"/><line x1="19" y1="19" x2="21" y2="28" stroke="#94a3b8" stroke-width="2"/></svg>` },
          { type: "simide-rgb-led", name: "RGB LED 4-Pin (wokwi-rgb-led)", keywords: "rgb led tri color diode wokwi-rgb-led", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><path d="M11 15V9a5 5 0 0 1 10 0v6H11z" fill="#e2e8f0"/><line x1="11" y1="15" x2="9" y2="27" stroke="#94a3b8" stroke-width="1.5"/><line x1="14" y1="15" x2="14" y2="28" stroke="#94a3b8" stroke-width="1.5"/><line x1="18" y1="15" x2="18" y2="27" stroke="#94a3b8" stroke-width="1.5"/><line x1="21" y1="15" x2="23" y2="27" stroke="#94a3b8" stroke-width="1.5"/></svg>` },
          { type: "simide-neopixel", name: "NeoPixel WS2812B RGB LED (wokwi-neopixel)", keywords: "neopixel ws2812b addressable rgb led pixel wokwi-neopixel", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><rect x="7" y="7" width="18" height="18" rx="2" fill="#f8fafc" stroke="#94a3b8"/><circle cx="16" cy="16" r="6" fill="#ec4899"/></svg>` },
          { type: "simide-neopixel-matrix", name: "NeoPixel RGB LED Matrix (wokwi-neopixel-matrix)", keywords: "neopixel matrix ws2812b 8x8 rgb panel wokwi-neopixel-matrix", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><rect x="4" y="4" width="24" height="24" rx="2" fill="#0f172a" stroke="#38bdf8"/><circle cx="10" cy="10" r="2" fill="#ef4444"/><circle cx="16" cy="10" r="2" fill="#22c55e"/><circle cx="22" cy="10" r="2" fill="#3b82f6"/><circle cx="10" cy="16" r="2" fill="#eab308"/><circle cx="16" cy="16" r="2" fill="#a855f7"/><circle cx="22" cy="16" r="2" fill="#06b6d4"/></svg>` },
          { type: "simide-led-ring", name: "NeoPixel LED Ring (wokwi-led-ring)", keywords: "neopixel led ring ws2812b circular addressable wokwi-led-ring", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><circle cx="16" cy="16" r="11" fill="none" stroke="#38bdf8" stroke-width="3" stroke-dasharray="3 2"/></svg>` },
          { type: "simide-led-bar-graph", name: "10-Segment LED Bar Graph (wokwi-led-bar-graph)", keywords: "led bar graph 10 segment level indicator wokwi-led-bar-graph", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><rect x="4" y="9" width="24" height="14" rx="2" fill="#1e293b" stroke="#475569"/><rect x="7" y="11" width="3" height="10" fill="#22d3ee"/><rect x="12" y="11" width="3" height="10" fill="#34d399"/><rect x="17" y="11" width="3" height="10" fill="#f59e0b"/><rect x="22" y="11" width="3" height="10" fill="#334155"/></svg>` },
          { type: "simide-7segment", name: "7-Segment LED Display (wokwi-7segment)", keywords: "7segment 7-segment numeric digit display wokwi-7segment", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><rect x="7" y="4" width="18" height="24" rx="2" fill="#18181b" stroke="#475569"/><text x="16" y="21" text-anchor="middle" fill="#ef4444" font-size="14" font-family="monospace" font-weight="bold">8</text></svg>` },
          { type: "simide-tm1637-7segment", name: "TM1637 4-Digit 7-Segment Display", keywords: "tm1637 4 digit 7 segment clock display clk dio", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><rect x="2" y="8" width="28" height="16" rx="2" fill="#18181b" stroke="#ef4444"/><text x="16" y="19" text-anchor="middle" fill="#ef4444" font-size="9" font-family="monospace" font-weight="bold">88:88</text></svg>` },
          { type: "simide-ssd1306", name: "SSD1306 / SH1106 128x64 OLED (wokwi-ssd1306)", keywords: "oled display sh1106 ssd1306 i2c 128x64 screen wokwi-ssd1306", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><rect x="3" y="6" width="26" height="20" rx="2" fill="#0284c7"/><rect x="5" y="9" width="22" height="14" fill="#090d16"/><text x="7" y="18" fill="#e2e8f0" font-size="6" font-family="monospace">OLED</text></svg>` },
          { type: "simide-lcd1602", name: "LCD 16x2 Display (wokwi-lcd1602)", keywords: "lcd 16x2 i2c character display wokwi-lcd1602", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><rect x="2" y="9" width="28" height="14" rx="1.5" fill="#15803d"/><rect x="4" y="11" width="24" height="10" fill="#3f6212"/></svg>` },
          { type: "simide-lcd2004", name: "LCD 20x4 Display (wokwi-lcd2004)", keywords: "lcd 20x4 i2c character display wokwi-lcd2004", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><rect x="2" y="7" width="28" height="18" rx="1.5" fill="#15803d"/><rect x="4" y="9" width="24" height="14" fill="#3f6212"/></svg>` },
          { type: "simide-ili9341", name: "ILI9341 2.8\" Color TFT Display (wokwi-ili9341)", keywords: "ili9341 tft lcd spi 240x320 touch screen wokwi-ili9341", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><rect x="5" y="3" width="22" height="26" rx="2" fill="#991b1b" stroke="#f87171"/><rect x="7" y="6" width="18" height="20" fill="#090d16"/></svg>` },
          { type: "simide-max7219-matrix", name: "MAX7219 8x8 Dot Matrix Display (wokwi-max7219-matrix)", keywords: "max7219 dot matrix 8x8 led spi display wokwi-max7219-matrix", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><rect x="4" y="4" width="24" height="24" rx="2" fill="#18181b" stroke="#ef4444"/><circle cx="11" cy="11" r="2" fill="#ef4444"/><circle cx="16" cy="16" r="2" fill="#ef4444"/><circle cx="21" cy="21" r="2" fill="#ef4444"/></svg>` }
        ]},
        { category: "Basic, Switches, Keypads & Controls (Wokwi Elements)", items: [
          { type: "simide-pushbutton", name: "Pushbutton 12mm (wokwi-pushbutton)", keywords: "pushbutton switch momentary tactile button 12mm wokwi-pushbutton", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><rect x="6" y="8" width="20" height="16" rx="2" fill="#e2e8f0" stroke="#475569" stroke-width="1.5"/><circle cx="16" cy="16" r="5.5" fill="#16a34a"/></svg>` },
          { type: "simide-pushbutton-6mm", name: "Mini Pushbutton 6mm (wokwi-pushbutton-6mm)", keywords: "pushbutton 6mm mini tactile button wokwi-pushbutton-6mm", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><rect x="8" y="8" width="16" height="16" rx="2" fill="#cbd5e1" stroke="#475569"/><circle cx="16" cy="16" r="4" fill="#ef4444"/></svg>` },
          { type: "simide-slide-switch", name: "SPDT Slide / Float / Flow Switch (wokwi-slide-switch)", keywords: "slide switch float radar flow switch pressure switch spdt wokwi-slide-switch", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><rect x="6" y="10" width="20" height="12" rx="2" fill="#334155" stroke="#94a3b8"/><rect x="9" y="12" width="7" height="8" rx="1" fill="#38bdf8"/></svg>` },
          { type: "simide-dip-switch-8", name: "DIP Switch 8-Position (wokwi-dip-switch-8)", keywords: "dip switch 8 position config array wokwi-dip-switch-8", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><rect x="3" y="9" width="26" height="14" rx="2" fill="#dc2626" stroke="#fca5a5"/><rect x="6" y="11" width="2" height="10" fill="#ffffff"/><rect x="11" y="11" width="2" height="10" fill="#ffffff"/><rect x="16" y="11" width="2" height="10" fill="#ffffff"/><rect x="21" y="11" width="2" height="10" fill="#ffffff"/></svg>` },
          { type: "simide-resistor", name: "Resistor (wokwi-resistor)", keywords: "resistor ohm pullup pulldown current limit wokwi-resistor", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><line x1="4" y1="28" x2="28" y2="4" stroke="#94a3b8" stroke-width="2"/><rect x="9" y="12" width="14" height="8" rx="3" transform="rotate(-45 16 16)" fill="#d6b88c" stroke="#78350f"/></svg>` },
          { type: "simide-potentiometer", name: "Rotary Potentiometer (wokwi-potentiometer)", keywords: "potentiometer rotary analog variable resistor 10k wokwi-potentiometer", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><circle cx="16" cy="15" r="9" fill="#1e293b" stroke="#38bdf8" stroke-width="1.5"/><line x1="16" y1="15" x2="21" y2="10" stroke="#f8fafc" stroke-width="2"/></svg>` },
          { type: "simide-slide-potentiometer", name: "Slide Potentiometer (wokwi-slide-potentiometer)", keywords: "slide potentiometer linear fader analog wokwi-slide-potentiometer", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><rect x="3" y="12" width="26" height="8" rx="2" fill="#1e293b" stroke="#94a3b8"/><rect x="14" y="9" width="5" height="14" rx="1" fill="#38bdf8"/></svg>` },
          { type: "simide-ky-040", name: "KY-040 Rotary Encoder (wokwi-ky-040)", keywords: "ky-040 rotary encoder quadrature clk dt sw wokwi-ky-040", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><rect x="5" y="6" width="22" height="20" rx="2" fill="#0f172a" stroke="#64748b"/><circle cx="16" cy="16" r="6" fill="#94a3b8"/></svg>` },
          { type: "simide-analog-joystick", name: "Analog 2-Axis Thumb Joystick (wokwi-analog-joystick)", keywords: "analog joystick 2 axis vrx vry sw thumbstick wokwi-analog-joystick", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><rect x="6" y="8" width="20" height="18" rx="3" fill="#0f172a" stroke="#475569"/><circle cx="16" cy="16" r="7" fill="#334155"/></svg>` },
          { type: "simide-membrane-keypad", name: "4x4 Membrane Matrix Keypad (wokwi-membrane-keypad)", keywords: "membrane keypad 4x4 matrix keys 0-9 A-D wokwi-membrane-keypad", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><rect x="5" y="3" width="22" height="26" rx="2" fill="#1e293b" stroke="#38bdf8"/><rect x="8" y="6" width="4" height="4" fill="#38bdf8"/><rect x="14" y="6" width="4" height="4" fill="#38bdf8"/><rect x="20" y="6" width="4" height="4" fill="#ef4444"/></svg>` },
          { type: "simide-rotary-dialer", name: "Telephone Rotary Dialer (wokwi-rotary-dialer)", keywords: "rotary dialer pulse phone vintage wokwi-rotary-dialer", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><circle cx="16" cy="16" r="11" fill="#1e293b" stroke="#f59e0b" stroke-width="1.5"/><circle cx="16" cy="16" r="4" fill="#f8fafc"/></svg>` },
          { type: "simide-tilt-switch", name: "Tilt / Vibration Switch (wokwi-tilt-switch)", keywords: "tilt switch vibration mercury sensor wokwi-tilt-switch", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><rect x="4" y="10" width="24" height="12" rx="2" fill="#1e3a8a" stroke="#60a5fa"/></svg>` }
        ]},
        { category: "Sensors & Measurement (Wokwi Elements)", items: [
          { type: "simide-hc-sr04", name: "HC-SR04 Ultrasonic Distance Sensor (wokwi-hc-sr04)", keywords: "hc-sr04 jsn-sr04t ultrasonic distance water level sensor trig echo wokwi-hc-sr04", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><rect x="2" y="9" width="28" height="14" rx="2" fill="#0284c7"/><circle cx="10" cy="16" r="5" fill="#cbd5e1" stroke="#334155"/><circle cx="22" cy="16" r="5" fill="#cbd5e1" stroke="#334155"/></svg>` },
          { type: "simide-aj-sr04m", name: "AJ-SR04M Waterproof Ultrasonic (Separate Probe)", keywords: "aj-sr04m jsn-sr04t waterproof ultrasonic separate probe module distance water level sensor trig echo", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><rect x="2" y="9" width="15" height="14" rx="1.5" fill="#035388" stroke="#38bdf8" stroke-width="1"/><path d="M17 13 C20 10, 22 10, 25 13" fill="none" stroke="#94a3b8" stroke-width="1.5"/><circle cx="25" cy="18" r="5" fill="#cbd5e1" stroke="#38bdf8" stroke-width="1.2"/></svg>` },
          { type: "simide-dht22", name: "DHT22 Temp & Humidity Sensor (wokwi-dht22)", keywords: "dht22 temperature humidity sensor digital wokwi-dht22", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><rect x="8" y="5" width="16" height="18" rx="2" fill="#f8fafc" stroke="#38bdf8"/></svg>` },
          { type: "simide-ntc-temperature-sensor", name: "NTC Temperature Sensor Module (wokwi-ntc-temperature-sensor)", keywords: "ntc thermistor temperature sensor analog wokwi-ntc-temperature-sensor", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><rect x="4" y="10" width="24" height="12" rx="2" fill="#991b1b" stroke="#f87171"/></svg>` },
          { type: "board-ds18b20", name: "DS18B20 1-Wire Waterproof Temp Probe", keywords: "ds18b20 temperature probe 1-wire dallas", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><rect x="12" y="6" width="8" height="12" rx="3" fill="#1e293b" stroke="#94a3b8"/><line x1="16" y1="18" x2="16" y2="27" stroke="#f59e0b" stroke-width="2"/></svg>` },
          { type: "simide-pir-motion-sensor", name: "PIR Motion Sensor HC-SR501 (wokwi-pir-motion-sensor)", keywords: "pir motion sensor hc-sr501 infrared occupancy wokwi-pir-motion-sensor", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><rect x="5" y="6" width="22" height="20" rx="2" fill="#15803d" stroke="#4ade80"/><circle cx="16" cy="16" r="7" fill="#f8fafc"/></svg>` },
          { type: "simide-photoresistor-sensor", name: "LDR Photoresistor Light Sensor (wokwi-photoresistor-sensor)", keywords: "ldr photoresistor light ambient sensor lux wokwi-photoresistor-sensor", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><rect x="4" y="10" width="24" height="12" rx="2" fill="#1e3a8a" stroke="#38bdf8"/><circle cx="8" cy="16" r="3" fill="#f59e0b"/></svg>` },
          { type: "simide-flame-sensor", name: "IR Flame Sensor Module (wokwi-flame-sensor)", keywords: "flame fire infrared sensor module do ao wokwi-flame-sensor", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><rect x="4" y="10" width="24" height="12" rx="2" fill="#7f1d1d" stroke="#f87171"/><circle cx="8" cy="16" r="3" fill="#18181b"/></svg>` },
          { type: "simide-gas-sensor", name: "MQ Gas & Smoke Sensor (wokwi-gas-sensor)", keywords: "gas smoke lpg co sensor mq2 mq135 wokwi-gas-sensor", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><rect x="4" y="7" width="24" height="18" rx="2" fill="#1e293b" stroke="#94a3b8"/><circle cx="13" cy="16" r="6" fill="#cbd5e1"/></svg>` },
          { type: "simide-heart-beat-sensor", name: "Heart Beat / Pulse Sensor (wokwi-heart-beat-sensor)", keywords: "heart beat pulse sensor ppg optical wokwi-heart-beat-sensor", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><circle cx="16" cy="16" r="10" fill="#18181b" stroke="#f43f5e" stroke-width="1.5"/><path d="M12 15 C12 13, 16 13, 16 16 C16 13, 20 13, 20 15 C20 18, 16 21, 16 21 C16 21, 12 18, 12 15 Z" fill="#f43f5e"/></svg>` },
          { type: "simide-big-sound-sensor", name: "Big Sound Sensor KY-037 (wokwi-big-sound-sensor)", keywords: "big sound microphone audio sensor ky-037 wokwi-big-sound-sensor", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><rect x="4" y="10" width="24" height="12" rx="2" fill="#991b1b" stroke="#f87171"/><circle cx="9" cy="16" r="4" fill="#cbd5e1"/></svg>` },
          { type: "simide-small-sound-sensor", name: "Small Sound Sensor KY-038 (wokwi-small-sound-sensor)", keywords: "small sound microphone audio sensor ky-038 wokwi-small-sound-sensor", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><rect x="4" y="10" width="24" height="12" rx="2" fill="#1e3a8a" stroke="#60a5fa"/><circle cx="9" cy="16" r="3" fill="#cbd5e1"/></svg>` },
          { type: "simide-mpu6050", name: "MPU6050 6-Axis Accel & Gyro (wokwi-mpu6050)", keywords: "mpu6050 accelerometer gyroscope imu i2c wokwi-mpu6050", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><rect x="6" y="7" width="20" height="18" rx="2" fill="#0284c7" stroke="#7dd3fc"/><rect x="12" y="12" width="8" height="8" fill="#090d16"/></svg>` },
          { type: "simide-hx711", name: "HX711 Load Cell Scale Amplifier (wokwi-hx711)", keywords: "hx711 load cell weight scale strain gauge adc wokwi-hx711", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><rect x="4" y="8" width="24" height="16" rx="2" fill="#15803d" stroke="#4ade80"/></svg>` }
        ]},
        { category: "Actuators, Audio, Relays, RTC, IR & SD (Wokwi Elements)", items: [
          { type: "simide-buzzer", name: "Piezo Buzzer (wokwi-buzzer)", keywords: "buzzer alarm horn siren piezo audio wokwi-buzzer", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><circle cx="16" cy="16" r="10" fill="#0f172a" stroke="#f43f5e" stroke-width="1.5"/><circle cx="16" cy="16" r="3" fill="#94a3b8"/></svg>` },
          { type: "simide-servo", name: "Servo Motor SG90 / MG996R (wokwi-servo)", keywords: "servo motor pwm actuator sg90 mg996r wokwi-servo", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><rect x="6" y="10" width="16" height="14" rx="2" fill="#0284c7"/><circle cx="14" cy="17" r="4" fill="#f8fafc"/></svg>` },
          { type: "simide-stepper-motor", name: "Stepper Motor NEMA17 (wokwi-stepper-motor)", keywords: "stepper motor nema17 bipolar 4 wire wokwi-stepper-motor", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><rect x="5" y="5" width="22" height="22" rx="3" fill="#334155" stroke="#94a3b8"/><circle cx="16" cy="16" r="6" fill="#0f172a"/></svg>` },
          { type: "simide-biaxial-stepper", name: "Biaxial Stepper Motor (wokwi-biaxial-stepper)", keywords: "biaxial stepper motor dual shaft gauge wokwi-biaxial-stepper", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><circle cx="16" cy="16" r="11" fill="#f8fafc" stroke="#64748b"/><line x1="16" y1="16" x2="23" y2="11" stroke="#ef4444" stroke-width="2"/></svg>` },
          { type: "simide-a4988", name: "A4988 Stepper Motor Driver", keywords: "a4988 stepper driver step dir microstepping", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><rect x="6" y="5" width="20" height="22" rx="2" fill="#991b1b" stroke="#f87171"/></svg>` },
          { type: "simide-ks2e-m-dc5", name: "KS2E-M-DC5 DPDT 5V Relay (wokwi-ks2e-m-dc5)", keywords: "ks2e-m-dc5 dpdt 5v relay coil wokwi-ks2e-m-dc5", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><rect x="4" y="9" width="24" height="14" rx="2" fill="#eab308" stroke="#fef08a"/></svg>` },
          { type: "simide-ds1307", name: "DS1307 / DS3231 I2C RTC (wokwi-ds1307)", keywords: "ds3231 ds1307 rtc real time clock i2c wokwi-ds1307", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><rect x="4" y="6" width="24" height="20" rx="2" fill="#1e3a8a" stroke="#f59e0b"/><circle cx="21" cy="16" r="5" fill="#e2e8f0"/></svg>` },
          { type: "simide-microsd-card", name: "MicroSD Card SPI Module (wokwi-microsd-card)", keywords: "microsd sd card spi storage logger wokwi-microsd-card", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><rect x="4" y="7" width="24" height="18" rx="2" fill="#0369a1" stroke="#38bdf8"/><rect x="14" y="10" width="12" height="12" fill="#cbd5e1"/></svg>` },
          { type: "simide-ir-receiver", name: "IR Receiver 38kHz (wokwi-ir-receiver)", keywords: "ir infrared receiver tsop38238 remote sensor wokwi-ir-receiver", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><rect x="9" y="6" width="14" height="14" rx="2" fill="#18181b" stroke="#64748b"/><circle cx="16" cy="13" r="4" fill="#090d16"/></svg>` },
          { type: "simide-ir-remote", name: "IR Remote Control (wokwi-ir-remote)", keywords: "ir infrared remote control nec keypad wokwi-ir-remote", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><rect x="9" y="3" width="14" height="26" rx="2" fill="#18181b" stroke="#f43f5e"/></svg>` }
        ]},
        { category: "Industrial Power & Control", items: [
          { type: "part-industrial-contactor", name: "3-Phase AC Contactor + Aux NO/NC", keywords: "contactor 3 phase ac coil a1 a2 l1 l2 l3 t1 t2 t3 motor starter", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><rect x="5" y="4" width="22" height="24" rx="2" fill="#1e293b" stroke="#f59e0b" stroke-width="1.5"/><rect x="9" y="11" width="14" height="10" rx="1" fill="#0f172a"/><circle cx="11" cy="7" r="1.5" fill="#94a3b8"/><circle cx="16" cy="7" r="1.5" fill="#94a3b8"/><circle cx="21" cy="7" r="1.5" fill="#94a3b8"/></svg>` },
          { type: "simide-relay-module", name: "⚡ Customizable Relay Module (1–16 Ch, Songle/Bestep)", keywords: "relay module spdt no nc com interlock 8ch 4ch 2ch 1ch customizable", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><rect x="3" y="5" width="26" height="22" rx="2" fill="#0b1d48" stroke="#3b82f6"/><rect x="6" y="8" width="5" height="14" rx="1" fill="#1e68c6"/><rect x="13" y="8" width="5" height="14" rx="1" fill="#1e68c6"/><rect x="20" y="8" width="5" height="14" rx="1" fill="#1e68c6"/></svg>` },
          { type: "simide-pump-motor", name: "Centrifugal / Submersible Pump Motor", keywords: "pump motor water transfer submersible centrifugal", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><circle cx="16" cy="16" r="10" fill="#0f172a" stroke="#22d3ee" stroke-width="2"/><text x="12" y="20" fill="#22d3ee" font-size="11" font-weight="bold">M</text></svg>` },
          { type: "simide-solenoid-valve", name: "Solenoid Process Valve (24VDC/220VAC)", keywords: "solenoid valve water actuator", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><polygon points="6,10 16,16 6,22" fill="#38bdf8"/><polygon points="26,10 16,16 26,22" fill="#38bdf8"/><rect x="12" y="4" width="8" height="6" rx="1" fill="#f59e0b"/></svg>` },
          { type: "part-dc-dc-stepdown", name: "DC-DC Step-Down Buck (LM2596)", keywords: "dc dc buck converter step down lm2596 power supply", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><rect x="3" y="8" width="26" height="16" rx="2" fill="#1e3a8a" stroke="#60a5fa"/><circle cx="11" cy="16" r="4" fill="#334155"/><rect x="19" y="12" width="6" height="5" fill="#f59e0b"/></svg>` },
          { type: "part-lr7843-mosfet", name: "HW-532 / LR7843 Opto-Isolated MOSFET Driver (Black PCB)", keywords: "mosfet lr7843 hw-532 optocoupler el817 pc817 pwm fan driver switch", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><rect x="3" y="8" width="26" height="16" rx="2" fill="#050507" stroke="#52525b"/><rect x="4" y="9" width="6" height="14" rx="1" fill="#2563eb"/><rect x="12" y="11" width="7" height="8" rx="1" fill="#27272a" stroke="#71717a"/><rect x="23" y="12" width="5" height="8" rx="1" fill="#22c55e"/></svg>` },
          { type: "part-dc-cooling-fan", name: "12V DC Brushless Cooling Fan", keywords: "fan cooling 12v dc axial motor enclosure esp32", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><rect x="5" y="5" width="22" height="22" rx="3" fill="#090a0f" stroke="#22d3ee"/><circle cx="16" cy="16" r="8" fill="none" stroke="#38bdf8"/><circle cx="16" cy="16" r="3" fill="#f59e0b"/></svg>` },
          { type: "part-logic-level-shifter", name: "4-Ch Logic Level Shifter (5V ⇄ 3.3V)", keywords: "logic level shifter converter 5v 3.3v bss138 uart i2c", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><rect x="6" y="6" width="20" height="20" rx="2" fill="#581c87" stroke="#c084fc"/><text x="8" y="19" fill="#e9d5ff" font-size="7" font-family="monospace">5⇄3V</text></svg>` },
          { type: "part-rs485-max485", name: "MAX485 TTL-to-RS485 Transceiver", keywords: "rs485 max485 modbus transceiver differential bus a b", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><rect x="4" y="8" width="24" height="16" rx="2" fill="#172554" stroke="#38bdf8"/><text x="16" y="18" text-anchor="middle" fill="#67e8f9" font-size="6.5" font-family="monospace">485</text></svg>` },
          { type: "part-power-supply", name: "Industrial Multi-Rail PSU (24V/12V/5V)", keywords: "power supply psu smps 24v 12v 5v ac dc", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><rect x="4" y="6" width="24" height="20" rx="2" fill="#0f172a" stroke="#34d399"/><text x="16" y="18" text-anchor="middle" fill="#34d399" font-size="7" font-family="monospace">PSU</text></svg>` },
          { type: "part-sub-assembly", name: "📦 Custom Sub-Assembly Module (New Child Sheet)", keywords: "sub assembly module hierarchy child json sheet custom panel", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><rect x="3" y="5" width="26" height="22" rx="3" fill="#1e293b" stroke="#f59e0b" stroke-width="1.8"/><rect x="7" y="9" width="18" height="10" rx="1.5" fill="#0f172a" stroke="#38bdf8" stroke-width="1"/><text x="16" y="16" text-anchor="middle" fill="#fbbf24" font-size="6.5" font-family="monospace" font-weight="bold">SUB</text><circle cx="9" cy="23" r="1.5" fill="#34d399"/><circle cx="16" cy="23" r="1.5" fill="#38bdf8"/><circle cx="23" cy="23" r="1.5" fill="#f59e0b"/></svg>` },
          { type: "part-terminal-block", name: "🔩 Customizable Barrier Terminal Strip (1–24P, +5V/GND Bus)", keywords: "terminal block barrier strip screw parallel 5v gnd din rail connector harness", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><rect x="6" y="3" width="20" height="26" rx="2" fill="#0d1017" stroke="#94a3b8" stroke-width="1.5"/><circle cx="11" cy="10" r="2" fill="#e2e8f0"/><circle cx="21" cy="10" r="2" fill="#e2e8f0"/><circle cx="11" cy="16" r="2" fill="#e2e8f0"/><circle cx="21" cy="16" r="2" fill="#e2e8f0"/><circle cx="11" cy="22" r="2" fill="#e2e8f0"/><circle cx="21" cy="22" r="2" fill="#e2e8f0"/></svg>` },
          { type: "part-operator-panel-vertical", name: "🎛️ Operator Pushbutton & Pilot Station — Vertical Door (Actual)", keywords: "operator panel pushbutton led buzzer station vertical door red", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><rect x="8" y="2" width="16" height="28" rx="2" fill="#6b1414" stroke="#f43f5e" stroke-width="1.5"/><circle cx="13" cy="7" r="1.8" fill="#fbbf24"/><circle cx="19" cy="7" r="1.8" fill="#34d399"/><circle cx="16" cy="15" r="2.3" fill="#cbd5e1"/><circle cx="16" cy="21" r="2.3" fill="#cbd5e1"/><circle cx="16" cy="27" r="2.3" fill="#cbd5e1"/></svg>` },
          { type: "part-operator-panel", name: "🎛️ Operator Pushbutton & Pilot Panel — Horizontal (v1)", keywords: "operator panel pushbutton led buzzer station horizontal classic", icon: `<svg class="w-7 h-7" viewBox="0 0 32 32"><rect x="4" y="6" width="24" height="20" rx="2" fill="#0f172a" stroke="#34d399"/><circle cx="11" cy="13" r="2.5" fill="#34d399"/><circle cx="21" cy="13" r="2.5" fill="#f59e0b"/><circle cx="11" cy="20" r="2.5" fill="#38bdf8"/><circle cx="21" cy="20" r="2.5" fill="#ef4444"/></svg>` }
        ]}
      ];

      function renderSearchablePartLists(queryStr = "", targetContainerId = "both") {
        if (!Array.isArray(simState.customPartLibrary)) initCustomPartsLibrary();
        const q = (queryStr || "").trim().toLowerCase();
        const htmlBlocks = [];

        // 1. Render EPLAN Custom Parts & Macros Library at the very top!
        const matchedMacros = (simState.customPartLibrary || []).filter(m =>
          !q ||
          (m.name || "").toLowerCase().includes(q) ||
          (m.shortName || "").toLowerCase().includes(q) ||
          (m.keywords || "").toLowerCase().includes(q) ||
          (m.macro_id || "").toLowerCase().includes(q)
        );
        if (matchedMacros.length > 0) {
          htmlBlocks.push(`
            <div class="bg-amber-500/20 border-b border-amber-500/30 px-2.5 py-1 text-[10px] font-bold text-amber-300 tracking-wide flex items-center justify-between gap-2">
              <span class="truncate" style="white-space:nowrap;">⭐ Custom Parts &amp; Macros (${matchedMacros.length})</span>
              <span class="text-[8.5px] mono text-emerald-300 shrink-0" style="white-space:nowrap;">Sub-Assy</span>
            </div>
          `);
          matchedMacros.forEach(m => {
            const pCnt = m.sub_schematic?.parts?.length || 0;
            const nCnt = m.sub_schematic?.connections?.length || 0;
            const pinCnt = (m.pins || []).length;
            const cleanMacroTitle = String(m.name || "").replace(/^[⭐📦⚡🛡️🔧🎛️]+\s*/u, "");
            htmlBlocks.push(`
              <div style="display:flex; align-items:center; justify-content:space-between; gap:6px; width:100%; overflow:hidden;" class="px-2 py-1.5 hover:bg-[#383b40] transition text-left border-b border-slate-800/60">
                <button type="button" onclick="window.placeCustomPartMacroOnCanvas(${simideJs6(m.macro_id)})" style="flex:1 1 0%; min-width:0; overflow:hidden; display:flex; align-items:center; gap:8px;" class="text-left cursor-pointer" title="Click to place an independent editable copy of '${simideA6(cleanMacroTitle)}' onto the canvas">
                  <div class="w-7 h-7 shrink-0 rounded bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-xs">📦</div>
                  <div style="flex:1 1 0%; min-width:0; overflow:hidden;">
                    <div style="display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;" class="text-[11px] font-semibold text-amber-200">${simideH6(cleanMacroTitle)}</div>
                    <div style="display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;" class="text-[9px] mono text-cyan-300">${pinCnt} Pins · ${pCnt} Parts · ${nCnt} Nets</div>
                  </div>
                </button>
                <div class="flex items-center gap-1 shrink-0">
                  <button type="button" onclick="event.stopPropagation(); window.placeCustomPartMacroOnCanvas(${simideJs6(m.macro_id)})" style="white-space:nowrap;" class="px-1.5 py-0.5 rounded bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-300 border border-emerald-500/40 font-bold text-[8.5px] mono cursor-pointer" title="Place on Canvas">+ Add</button>
                  ${!m.builtin ? `<button type="button" onclick="event.stopPropagation(); window.deleteCustomPartMacro(${simideJs6(m.macro_id)})" class="px-1 py-0.5 rounded bg-rose-500/20 hover:bg-rose-500/35 text-rose-300 text-[8.5px] font-bold cursor-pointer" title="Delete Custom Macro">✕</button>` : ''}
                </div>
              </div>
            `);
          });
        }

        VISUAL_COMPONENT_CATALOG.forEach(group => {
          const matched = group.items.filter(it =>
            !q ||
            it.name.toLowerCase().includes(q) ||
            it.type.toLowerCase().includes(q) ||
            it.keywords.toLowerCase().includes(q) ||
            group.category.toLowerCase().includes(q)
          );
          if (matched.length === 0) return;
          htmlBlocks.push(`
            <div class="bg-[#1b1c1e] px-2.5 py-1 text-[10px] font-bold text-slate-200 tracking-wide uppercase">
              ${group.category}
            </div>
          `);
          matched.forEach(it => {
            const cleanItemName = String(it.name || "").replace(/^[⭐📦⚡🛡️🔧🎛️]+\s*/u, "");
            htmlBlocks.push(`
              <div style="display:flex; align-items:center; justify-content:space-between; gap:6px; width:100%; overflow:hidden;" class="px-2 py-1.5 hover:bg-[#383b40] transition text-left border-b border-slate-800/40 cursor-pointer" onclick="window.addComponentByTypeToCanvas('${it.type}')" title="Click to place ${cleanItemName} onto the canvas">
                <div style="flex:1 1 0%; min-width:0; overflow:hidden; display:flex; align-items:center; gap:8px;">
                  <div class="w-7 h-7 shrink-0 flex items-center justify-center">${it.icon}</div>
                  <div style="flex:1 1 0%; min-width:0; overflow:hidden;">
                    <div style="display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;" class="text-[11px] font-medium text-slate-100">${cleanItemName}</div>
                    <div style="display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;" class="text-[8.5px] mono text-slate-400">${it.type}</div>
                  </div>
                </div>
                <button type="button" onclick="event.stopPropagation(); window.addComponentByTypeToCanvas('${it.type}')" style="white-space:nowrap;" class="px-1.5 py-0.5 rounded bg-cyan-500/15 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/30 font-bold text-[8.5px] mono shrink-0 cursor-pointer">+ Add</button>
              </div>
            `);
          });
        });

        const finalHtml = htmlBlocks.length > 0
          ? htmlBlocks.join("")
          : `<div class="p-4 text-center text-xs text-slate-400">No matching components found for "${simideH6(queryStr)}".</div>`;

        if (targetContainerId === "both" || targetContainerId === "floating") {
          const fl = document.getElementById("floatingPartCatalogList");
          if (fl) fl.innerHTML = finalHtml;
        }
        if (targetContainerId === "both" || targetContainerId === "draw") {
          const dl = document.getElementById("drawPartCatalogList");
          if (dl) dl.innerHTML = finalHtml;

          // Also filter the <select id="addPartSelect"> options in the Draw tab!
          const sel = document.getElementById("addPartSelect");
          if (sel) {
            let firstVisibleVal = null;
            Array.from(sel.options).forEach(opt => {
              const match = !q || opt.textContent.toLowerCase().includes(q) || opt.value.toLowerCase().includes(q);
              opt.hidden = !match;
              if (match && !firstVisibleVal) firstVisibleVal = opt.value;
            });
            if (firstVisibleVal && sel.selectedOptions[0]?.hidden) {
              sel.value = firstVisibleVal;
            }
          }
        }
      }

      renderSearchablePartLists("", "both");

      document.getElementById("floatingPartSearchInput")?.addEventListener("input", (e) => {
        renderSearchablePartLists(e.target.value, "floating");
      });

      document.getElementById("drawPartSearchInput")?.addEventListener("input", (e) => {
        renderSearchablePartLists(e.target.value, "draw");
      });

      // Floating + and ⋮ Three-Dot Menu Toggles
      document.getElementById("btnFloatingAddPart")?.addEventListener("click", (e) => {
        e.stopPropagation();
        const addMenu = document.getElementById("floatingAddPartMenu");
        const dotMenu = document.getElementById("floatingThreeDotMenu");
        dotMenu?.classList.add("hidden");
        if (addMenu) {
          addMenu.classList.toggle("hidden");
          if (!addMenu.classList.contains("hidden")) {
            const inp = document.getElementById("floatingPartSearchInput");
            if (inp) {
              inp.value = "";
              renderSearchablePartLists("", "floating");
              setTimeout(() => inp.focus(), 30);
            }
          }
        }
      });

      document.getElementById("btnFloatingThreeDot")?.addEventListener("click", (e) => {
        e.stopPropagation();
        const addMenu = document.getElementById("floatingAddPartMenu");
        const dotMenu = document.getElementById("floatingThreeDotMenu");
        addMenu?.classList.add("hidden");
        updateUndoRedoMenuState();
        dotMenu?.classList.toggle("hidden");
        if (dotMenu && !dotMenu.classList.contains("hidden")) {
          const stage = document.getElementById("canvasViewportStageWrap");
          const pagesBar = document.getElementById("schemBottomFloatingBar");
          if (stage) {
            const sr = stage.getBoundingClientRect();
            const mr = dotMenu.getBoundingClientRect();
            const barClearance = (pagesBar && pagesBar.offsetParent) ? Math.max(46, sr.bottom - pagesBar.getBoundingClientRect().top) : 46;
            const avail = Math.max(160, Math.floor(sr.bottom - mr.top - barClearance - 12));
            dotMenu.style.maxHeight = `${avail}px`;
          }
        }
      });

      document.getElementById("floatingAddPartMenu")?.addEventListener("click", (e) => e.stopPropagation());
      document.getElementById("floatingThreeDotMenu")?.addEventListener("click", (e) => e.stopPropagation());

      window.addEventListener("click", () => {
        document.getElementById("floatingAddPartMenu")?.classList.add("hidden");
        document.getElementById("floatingThreeDotMenu")?.classList.add("hidden");
        document.getElementById("arrangeSettingsPopover")?.classList.add("hidden");
      });
      if (typeof syncArrangeControlsUi === "function") syncArrangeControlsUi();

      window.handleCanvasMenuAction = simideBind__("handleCanvasMenuAction", function(action) {
        document.getElementById("floatingThreeDotMenu")?.classList.add("hidden");
        document.getElementById("arrangeSettingsPopover")?.classList.add("hidden");
        if (action === "save_sheet_custom_part") {
          if (typeof saveActiveCanvasSheetAsCustomPart === "function") {
            saveActiveCanvasSheetAsCustomPart();
          }
          return;
        }
        if (action === "verify") {
          evaluateCircuitVerification();
          handleSidebarTabClick("verify", false);
          const badgeTxt = document.getElementById("ercSummaryBadge")?.textContent || "";
          const hasFault = badgeTxt.includes("FAULT") || badgeTxt.includes("ERROR");
          showToast(!hasFault ? `✅ ERC PASSED: ${badgeTxt}` : `⚠️ ERC ALERT: ${badgeTxt}`, !hasFault ? "success" : "warn");
        } else if (action === "undo") {
          undoSchematicAction();
        } else if (action === "redo") {
          redoSchematicAction();
        } else if (action === "arrange") {
          if (typeof arrangeSchematicWiresAndParts === "function") {
            arrangeSchematicWiresAndParts({ silent: false });
          }
        } else if (action === "rotate_all") {
          if (typeof rotateEntireSchematicLayout === "function") {
            rotateEntireSchematicLayout(90);
          }
        } else if (action === "toggle_reverse_scroll") {
          simState.reverseScrollDirection = !simState.reverseScrollDirection;
          try {
            localStorage.setItem("simide_reverse_scroll", simState.reverseScrollDirection ? "1" : "0");
          } catch (e) {}
          updateUndoRedoMenuState();
          showToast(simState.reverseScrollDirection ? "🔄 Reverse Scroll Direction: ON" : "🔄 Reverse Scroll Direction: OFF (Standard)", "info");
        } else if (action === "toggle_connection_highlight") {
          const nextState = (typeof simideIsConnectionHighlightEnabled === "function") ? !simideIsConnectionHighlightEnabled() : false;
          if (typeof simideSetConnectionHighlightEnabled === "function") simideSetConnectionHighlightEnabled(nextState);
          updateUndoRedoMenuState();
          showToast(nextState ? "🔗 Connection Highlight: ON (related devices and connections highlighted on selection)" : "🔗 Connection Highlight: OFF", "info");
        } else if (action === "fit") {
          fitSchematicToViewport();
        } else if (action === "zoom_in") {
          document.getElementById("btnZoomIn")?.click();
        } else if (action === "zoom_out") {
          document.getElementById("btnZoomOut")?.click();
        } else if (action === "toggle_canvas_view_mode") {
          if (typeof toggleCanvasViewMode === "function") {
            toggleCanvasViewMode();
          }
          return;
        }
        if (action === "toggle_pin_placement_mode") {
          const curMode = (simState.pinPlacementMode || "actual");
          simState.pinPlacementMode = (curMode === "actual") ? "bbox" : "actual";
          try {
            localStorage.setItem("simide_pin_placement_mode_v2", simState.pinPlacementMode);
          } catch (e) {}
          updateUndoRedoMenuState();
          simideNotifySchematicChanged("pin-mode", { canvas: "full", sync: true });
          showToast(
            simState.pinPlacementMode === "actual"
              ? "📌 Pin Mode: Actual Part (Wokwi direct, no bounding box)"
              : "▢ Pin Mode: Bounding Box (ECAD frame with symmetric 4-side margin)",
            "info"
          );
        } else if (action === "toggle_pins") {
          document.getElementById("btnToggleFullPins")?.click();
        } else if (action === "toggle_grid") {
          toggleCanvasGrid();
        } else if (action === "fullscreen") {
          document.getElementById("btnToggleCanvasFullscreen")?.click();
        } else if (action === "help") {
          document.querySelector('[data-tab="guide"]')?.click();
        }
      });

      // Track Cursor Position Inside Schematic Viewport & Handle Cursor-Centered Pinch-In / Pinch-Out Zoom
      simState.lastCanvasPointer = { clientX: null, clientY: null, inside: false };
      const schemVpEl = document.getElementById("schematicViewport");
      if (schemVpEl) {
        schemVpEl.addEventListener("mousemove", (e) => {
          simState.lastCanvasPointer.clientX = e.clientX;
          simState.lastCanvasPointer.clientY = e.clientY;
          simState.lastCanvasPointer.inside = true;
        });
        schemVpEl.addEventListener("mouseenter", (e) => {
          simState.lastCanvasPointer.clientX = e.clientX;
          simState.lastCanvasPointer.clientY = e.clientY;
          simState.lastCanvasPointer.inside = true;
        });
        schemVpEl.addEventListener("mouseleave", () => {
          simState.lastCanvasPointer.inside = false;
        });

        // Restore saved reverse scroll preference
        try {
          if (localStorage.getItem("simide_reverse_scroll") === "1") {
            simState.reverseScrollDirection = true;
          }
        } catch (e) {}

        schemVpEl.addEventListener("wheel", (e) => {
          if (e.ctrlKey || e.metaKey) {
            e.preventDefault();
            simState.lastCanvasPointer.clientX = e.clientX;
            simState.lastCanvasPointer.clientY = e.clientY;
            simState.lastCanvasPointer.inside = true;
            // Smooth exponential zoom factor so both fine trackpad pinch and Ctrl+MouseWheel feel natural
            const clampedDelta = Math.max(-60, Math.min(60, e.deltaY));
            const zoomFactor = Math.exp(-clampedDelta * 0.0085);
            const targetZoom = (simState.zoom || 1.0) * zoomFactor;
            setCanvasZoom(targetZoom, e.clientX, e.clientY, true);
          } else if (simState.reverseScrollDirection) {
            e.preventDefault();
            schemVpEl.scrollLeft -= e.deltaX;
            schemVpEl.scrollTop -= e.deltaY;
          }
        }, { passive: false });

        let gestureBaseZoom = 1.0;
        schemVpEl.addEventListener("gesturestart", (e) => {
          e.preventDefault();
          gestureBaseZoom = simState.zoom || 1.0;
        });
        schemVpEl.addEventListener("gesturechange", (e) => {
          e.preventDefault();
          if (typeof e.scale === "number") {
            const fx = (typeof e.clientX === "number" && e.clientX > 0) ? e.clientX : simState.lastCanvasPointer.clientX;
            const fy = (typeof e.clientY === "number" && e.clientY > 0) ? e.clientY : simState.lastCanvasPointer.clientY;
            setCanvasZoom(gestureBaseZoom * e.scale, fx, fy, true);
          }
        });
      }

      // Global Keyboard Shortcuts (⌘-Z, ⌘-Y, Del/Backspace, Esc, F, +, -, P, G, Alt-Enter, ?)
      window.addEventListener("keydown", (e) => {
        // a SimIDE dialog (title block editor / properties, viewport, save problem) owns the keyboard: never edit the canvas behind it
        if (document.querySelector("#simideTbEditor,#simideTbProps,#simideVpDialog,#simideSaveProblem,#simideVpDrawOverlay")) return;
        const tag = (e.target?.tagName || "").toUpperCase();
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
          if (e.key === "Escape") {
            e.target.blur();
            document.getElementById("floatingAddPartMenu")?.classList.add("hidden");
          }
          return;
        }

        if (e.key === "Escape") {
          if (simState.wiringFromPin && typeof cancelActiveWireRouting === "function") {
            cancelActiveWireRouting();
          }
          document.getElementById("floatingAddPartMenu")?.classList.add("hidden");
          document.getElementById("floatingThreeDotMenu")?.classList.add("hidden");
          document.getElementById("componentPopover")?.classList.add("hidden");
          document.getElementById("wirePopover")?.classList.add("hidden");
          simState.selectedPartId = null;
          simState.selectedPartIds = [];
          simState.selectedWireIdx = null;
          if (simState.canvasSelectMode && typeof simideToggleCanvasSelectMode === "function") simideToggleCanvasSelectMode(false); // P108: Esc = back to pan mode
          renderSchematicCanvas();
          return;
        }

        if (e.key === "Delete" || e.key === "Backspace") {
          if (simState.selectedPartId) {
            e.preventDefault();
            deleteSchematicPartById(simState.selectedPartId);
            return;
          }
          if (simState.selectedWireIdx !== null) {
            e.preventDefault();
            document.getElementById("btnDeleteWire")?.click();
            return;
          }
        }

        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
          e.preventDefault();
          if (e.shiftKey) redoSchematicAction();
          else undoSchematicAction();
          return;
        }
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "y") {
          e.preventDefault();
          redoSchematicAction();
          return;
        }
        if (e.altKey && e.key === "Enter") {
          e.preventDefault();
          document.getElementById("btnToggleCanvasFullscreen")?.click();
          return;
        }
        if (!e.metaKey && !e.ctrlKey && !e.altKey) {
          if (e.key === "f" || e.key === "F") {
            e.preventDefault();
            fitSchematicToViewport();
          } else if (e.key === "+" || e.key === "=") {
            e.preventDefault();
            document.getElementById("btnZoomIn")?.click();
          } else if (e.key === "-" || e.key === "_") {
            e.preventDefault();
            document.getElementById("btnZoomOut")?.click();
          } else if (e.key === "p" || e.key === "P") {
            e.preventDefault();
            document.getElementById("btnToggleFullPins")?.click();
          } else if ((e.key === "r" || e.key === "R") && simState.selectedPartId) {
            e.preventDefault();
            rotateSchematicPartById(simState.selectedPartId);
          } else if ((e.key === "d" || e.key === "D") && simState.selectedPartId) {
            e.preventDefault();
            duplicateSchematicPartById(simState.selectedPartId);
          } else if (/^[0-9]$/.test(e.key) && simState.selectedWireIdx !== null && Array.isArray(WOKWI_WIRE_COLOR_PALETTE)) {
            e.preventDefault();
            const sw = WOKWI_WIRE_COLOR_PALETTE.find(x => x.key === e.key);
            if (sw && typeof setSelectedWireColor === "function") {
              setSelectedWireColor(sw.hex);
            }
          } else if (e.key === "g" || e.key === "G") {
            e.preventDefault();
            toggleCanvasGrid();
          } else if (e.key === "?") {
            e.preventDefault();
            document.querySelector('[data-tab="guide"]')?.click();
          }
        }
      });

      // P127: the built-in tree is only a placeholder model — never show it as if it were the opened project.
      // The sidebar shows "Loading project…" until /sim/tree/state (the active project) has arrived.
      const treeSidebarEl = document.getElementById("projectTreeSidebar");
      if (treeSidebarEl) treeSidebarEl.classList.add("simide-tree-loading");
      applySidebarVisibility();
      renderProjectTreeSidebar();
      syncPresetSelectDropdownFromTree();

      // Initialize Project Tree from Backend (/sim/tree/state) or localStorage so SimIDE always remembers its exact last state!
      (async function initPersistentProjectTree() {
        let loadedFromBridge = false;
        try {
          const resp = await fetch(`${simState.bridgeUrl}/sim/tree/state`);
          if (resp.ok) {
            const treeData = await resp.json();
            if (treeData && Array.isArray(treeData.nodes)) {
              simState.projectTree = sanitizeTreeDataRemovingWokwi(treeData);
              saveTreeToLocalStorage();
              loadedFromBridge = true;
            }
          }
        } catch (e) {}

        if (!loadedFromBridge) {
          try {
            const rawLocal = localStorage.getItem(LOCAL_STORAGE_TREE_KEY);
            if (rawLocal) {
              const parsedLocal = JSON.parse(rawLocal);
              if (parsedLocal && Array.isArray(parsedLocal.nodes)) {
                simState.projectTree = sanitizeTreeDataRemovingWokwi(parsedLocal);
              }
            }
          } catch (e) {}
        }

        if (simState.projectTree.active_sidebar_tab) {
          simState.activeSidebarTab = simState.projectTree.active_sidebar_tab;
        }
        let savedTheme = "";
        try { savedTheme = localStorage.getItem("simide_display_theme_v1") || ""; } catch (e) {}
        if (!savedTheme && simState.projectTree.display_theme) {
          savedTheme = simState.projectTree.display_theme;
        }
        if (savedTheme && typeof setSimIdeDisplayTheme === "function") {
          setSimIdeDisplayTheme(savedTheme, false);
        }
        let savedEngine = "";
        try { savedEngine = localStorage.getItem("simide_sim_engine_v1") || ""; } catch (e) {}
        if (!savedEngine && simState.projectTree.sim_engine) {
          savedEngine = simState.projectTree.sim_engine;
        }
        if (savedEngine && typeof setSimIdeSimulationEngine === "function") {
          setSimIdeSimulationEngine(savedEngine, false);
        }
        applySidebarVisibility();
        try { await loadNodeIntoWorkspace(simState.projectTree.active_node_id, false); }
        finally { if (treeSidebarEl) treeSidebarEl.classList.remove("simide-tree-loading"); }
      })();

      document.getElementById("btnCopyCode").addEventListener("click", () => copyTextSafe(document.getElementById("codeEditorArea").value, "Firmware Code"));
      document.getElementById("btnCopyDiagram").addEventListener("click", () => copyTextSafe(document.getElementById("diagramJsonArea").value, "diagram.json"));
      document.getElementById("btnCopyToml").addEventListener("click", () => copyTextSafe(document.getElementById("wokwiTomlArea").value, "simide.toml"));
      document.getElementById("btnCopyPio").addEventListener("click", () => copyTextSafe(document.getElementById("pioIniArea").value, "platformio.ini"));

      // Bridge Modal & Push Now
      document.getElementById("btnBridgeModal").addEventListener("click", () => {
        document.getElementById("bridgeModal").classList.remove("hidden");
        document.getElementById("bridgeModal").classList.add("flex");
      });
      document.getElementById("btnCloseBridgeModal").addEventListener("click", () => {
        document.getElementById("bridgeModal").classList.add("hidden");
        document.getElementById("bridgeModal").classList.remove("flex");
      });
      document.getElementById("btnSaveBridgeCfg").addEventListener("click", () => {
        simState.dashboardUrl = document.getElementById("inputDashboardUrl").value.trim().replace(/\/$/, "");
        simState.bridgeUrl = document.getElementById("inputBridgeUrl").value.trim().replace(/\/$/, "");
        simState.autoPushHttp = document.getElementById("chkAutoPushHttp").checked;
        document.getElementById("bridgeModal").classList.add("hidden");
        document.getElementById("bridgeModal").classList.remove("flex");
        pushTelemetryToLocalDashboard();
        showToast("Saved HIL Bridge URL configuration", "success");
      });
      document.getElementById("btnTestBridgeConn").addEventListener("click", async () => {
        await pushTelemetryToLocalDashboard();
        showToast(simState.bridgeConnected ? "✅ Connected to simide_bridge.py!" : "ℹ️ Running in Browser Mode (Run start_simide.bat/command for HIL bridge mode)", "info");
      });
      document.getElementById("btnPushDashboardNow").addEventListener("click", async () => {
        await pushTelemetryToLocalDashboard();
        const m1 = simState.mega1;
        appendSerialLog("HTTP_POST", `POST /api/data -> {"node_id":"${m1.node_id}","location":"${m1.location}","gl":${m1.gl},"override_state":"${m1.override_state}"}`, "text-cyan-300");
        showToast("📤 Transmitted JSON telemetry payload for all nodes to /api/data", "success");
      });
      document.getElementById("btnAllNodesOnline").addEventListener("click", async () => {
        await pushTelemetryToLocalDashboard();
        renderClusterCards();
        showToast("✅ Synchronized all 7 nodes to SCADA Dashboard", "success");
      });

      // Main 1-second simulation loop
      setInterval(() => {
        if (!simState.running) return;
        simState.uptimeSec++;
        const hh = String(Math.floor(simState.uptimeSec / 3600)).padStart(2, "0");
        const mm = String(Math.floor((simState.uptimeSec % 3600) / 60)).padStart(2, "0");
        const ss = String(simState.uptimeSec % 60).padStart(2, "0");
        document.getElementById("simUptime").textContent = `${hh}:${mm}:${ss}`;

        stepFirmwareSimulation(1.0);

        if (simState.uptimeSec % 5 === 0) {
          const n = simState.activePreset === "mega2" ? simState.mega2 : simState.mega1;
          if (n.uart_connected) {
            appendSerialLog("UART_TX", JSON.stringify({
              node_id: n.node_id,
              location: n.location,
              gl: n.gl,
              sensor_active: n.sensor_active,
              mode: n.mode,
              override_state: n.override_state || "N/A",
              error_active: n.error_active,
              error_messages: n.error_messages
            }), "text-slate-400");
          } else {
            appendSerialLog("UART_ERR", "⚠️ UART TX2/RX2 link (Pins 16/17) open-circuit! ESP32 is not receiving JSON frames from Mega.", "text-rose-400");
          }
        }

        if (simState.autoPushHttp && simState.uptimeSec % 3 === 0) {
          pushTelemetryToLocalDashboard();
        }
      }, 1000);
    });

/* ==========================================================================
   PRO ICONS — display-layer emoji -> monochrome SVG icon normaliser
   Mechanism: after the DOM is rendered (and on every later DOM insertion, via MutationObserver)
   each text node containing a colour emoji is split; mapped emoji become inline <svg> icons that
   use currentColor, unmapped colour emoji are removed. Source strings, saved project data and
   JS logic (e.g. startsWith("⭐")) are NOT modified: only what is painted on screen changes.
   Not touched: <textarea>/<input> values, <script>/<style>, native alert()/prompt() dialogs.
   ========================================================================== */
(function () {
  const I = {
    check:'M5 12.5l4.5 4.5L19 7', x:'M6 6l12 12M18 6L6 18', warn:'M12 4l9 16H3zM12 10v4.5M12 17.2v.3',
    dot:'M7 12a5 5 0 1 0 10 0a5 5 0 1 0-10 0', ring:'M4 12a8 8 0 1 0 16 0a8 8 0 1 0-16 0',
    box:'M3 8l9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5M12 13v8', star:'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.5 2.9 1-6.1L3.2 9.5l6.1-.9z',
    trash:'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13', ruler:'M4 20V4l16 16zM8 16v-3M11 16v-2', save:'M5 4h12l3 3v13H5zM8 4v5h8V4M8 20v-6h8v6',
    file:'M6 3h8l4 4v14H6zM14 3v4h4', folder:'M3 6h6l2 2h10v11H3z', bolt:'M13 3L5 14h6l-1 7 8-11h-6z',
    plug:'M9 3v5M15 3v5M6 8h12v4a6 6 0 0 1-12 0zM12 18v3', plus:'M12 5v14M5 12h14', pencil:'M4 20l1-4L16 5l3 3L8 19z',
    refresh:'M20 11a8 8 0 0 0-14-4L4 9M4 4v5h5M4 13a8 8 0 0 0 14 4l2-2M20 20v-5h-5',
    target:'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M8 12a4 4 0 1 0 8 0a4 4 0 1 0-8 0',
    cut:'M8 7l12 10M8 17L20 7M4 6a2 2 0 1 0 4 0a2 2 0 1 0-4 0M4 18a2 2 0 1 0 4 0a2 2 0 1 0-4 0',
    code:'M9 8l-5 4 5 4M15 8l5 4-5 4', sliders:'M4 7h10M18 7h2M4 17h2M10 17h10M14 5v4M6 15v4', monitor:'M3 5h18v11H3zM8 20h8M12 16v4',
    gear:'M12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1',
    pin:'M9 3h6l-1 6 3 3H7l3-3zM12 12v9', stop:'M6 6h12v12H6z', ban:'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M5.6 5.6l12.8 12.8',
    glass:'M6 3h12M6 21h12M7 3c0 5 5 5 5 9s-5 4-5 9M17 3c0 5-5 5-5 9s5 4 5 9', search:'M4 11a7 7 0 1 0 14 0a7 7 0 1 0-14 0M16 16l5 5',
    clip:'M8 4h8v3H8zM6 5h12v16H6z', shield:'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z', wrench:'M15 5a4 4 0 0 0-4 5L4 17l3 3 7-7a4 4 0 0 0 5-4l-3 3-2-2z',
    link:'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
    bulb:'M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10c1 1 1 2 1 3h6c0-1 0-2 1-3a6 6 0 0 0-4-10z', wifi:'M2 9a15 15 0 0 1 20 0M5 13a10 10 0 0 1 14 0M8.5 16.5a5 5 0 0 1 7 0M12 20h.01',
    vol:'M4 9h4l5-4v14l-5-4H4zM16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11', mute:'M4 9h4l5-4v14l-5-4H4zM17 9l5 6M22 9l-5 6',
    thermo:'M10 4a2 2 0 0 1 4 0v9a4 4 0 1 1-4 0z', wave:'M2 9c3-3 5 3 8 0s5 3 8 0M2 15c3-3 5 3 8 0s5 3 8 0', batt:'M3 8h16v8H3zM21 11v2',
    sq:'M5 5h14v14H5z', fact:'M3 21V10l6 4v-4l6 4V6h6v15z', up:'M12 19V5M6 11l6-6 6 6', down:'M12 5v14M6 13l6 6 6-6'
  };
  // [emoji characters, icon, css modifier]
  const M = [['✅','check','ok'],['❌','x','err'],['⛔','ban','err'],['🚨','warn','err'],['⚠','warn','warn'],['🟢','dot','ok fill'],['⚪','ring','muted'],
    ['📦','box',''],['⭐','star',''],['🗑','trash',''],['📐','ruler',''],['💾','save',''],['📄📑📃','file',''],['📂📁','folder',''],['⚡','bolt','warn'],
    ['🔌','plug',''],['➕','plus',''],['✏','pencil',''],['🔄','refresh',''],['🎯','target',''],['✂','cut',''],['🐍','code',''],['🎛','sliders',''],
    ['🖥','monitor',''],['⚙','gear',''],['📌','pin',''],['⏹','stop','fill'],['⏳','glass',''],['🔍','search',''],['📋','clip',''],['🛡','shield',''],
    ['🛠🔨🔩','wrench',''],['🔗','link',''],['💡','bulb',''],['📶','wifi',''],['🔊','vol',''],['🔇','mute',''],['🌡','thermo',''],['🌊','wave',''],
    ['🔋','batt',''],['🔲🔘','sq',''],['🏭','fact',''],['⬆','up',''],['⬇','down','']];
  const MAP = {}; M.forEach(([chars, icon, cls]) => { for (const ch of chars) MAP[ch] = [icon, cls]; });
  const RE = /[\u{1F300}-\u{1FAFF}\u2705\u274C\u26A0\u26A1\u2B50\u270F\u2702\u2699\u26D4\u23F3\u23F9\u2B06\u2B07\u2795\u2B1B\u2B1C]\uFE0F?/gu;
  const HAS = /[\u{1F300}-\u{1FAFF}\u2705\u274C\u26A0\u26A1\u2B50\u270F\u2702\u2699\u26D4\u23F3\u23F9\u2B06\u2B07\u2795\u2B1B\u2B1C]/u;
  const strip = (s) => s.replace(/(?:[\u{1F300}-\u{1FAFF}\u2705\u274C\u26A0\u26A1\u2B50\u270F\u2702\u2699\u26D4\u23F3\u23F9\u2B06\u2B07\u2795\u2B1B\u2B1C]\uFE0F?)\s?/gu, '');
  // Opt-out: any element (and its subtree) with data-no-icons or data-simide-keep-emoji keeps its emoji
  // verbatim. The Server tab main-file indicator and the Set Main controls must show the exact
  // "🎯 Set Main" text, so they are exempt even before src/05 adds the attribute itself.
  const SKIP = 'script,style,textarea,[data-no-icons],[data-simide-keep-emoji],#serverMainPySelect,#btnServerEditorSetMain,[data-srv-action="set-main"]';
  function icon(name, cls) {
    const s = document.createElement('span'); s.className = 'pro-ico' + (cls ? ' pro-ico-' + cls.split(' ').join(' pro-ico-') : '');
    s.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + I[name] + '"/></svg>'; return s;
  }
  const BRAND_RE = /\s*\((?:Inventor Style|EPLAN Library|SolidWorks|AutoCAD)\)|\bEPLAN\s+(?=Macro)/gi;
  function cleanBrandText(str) {
    return String(str || "").replace(BRAND_RE, "");
  }
  function injectHangingIndentCss() {
    if (typeof document === "undefined" || !document.head || document.getElementById("simideProIcoLeadStyle")) return;
    const st = document.createElement("style");
    st.id = "simideProIcoLeadStyle";
    st.textContent = ".pro-ico { text-indent: 0 !important; } .pro-ico-lead { display: inline-block; padding-left: 1.45em; text-indent: -1.45em; } .hidden.pro-ico-lead { display: none !important; } .truncate.pro-ico-lead { display: block !important; padding-left: 0 !important; text-indent: 0 !important; }";
    document.head.appendChild(st);
  }
  function fixText(n) {
    const p = n.parentNode; if (!p) return;
    if (p.nodeType === 1 && (p.closest(SKIP))) return;
    if (BRAND_RE.test(n.nodeValue)) {
      n.nodeValue = cleanBrandText(n.nodeValue);
    }
    if (!HAS.test(n.nodeValue)) return;
    if (p.nodeName === 'OPTION' || p.nodeName === 'TITLE' || (p.namespaceURI && p.namespaceURI.indexOf('svg') >= 0)) { n.nodeValue = strip(n.nodeValue); return; }
    const txt = n.nodeValue, frag = document.createDocumentFragment(); let last = 0, m, hasLeadingIcon = false; RE.lastIndex = 0;
    while ((m = RE.exec(txt))) {
      if (m.index > last) frag.appendChild(document.createTextNode(txt.slice(last, m.index)));
      const hit = MAP[m[0].replace('\uFE0F', '')];
      if (hit) {
        if (txt.slice(0, m.index).trim() === "" && n === p.firstChild) hasLeadingIcon = true;
        frag.appendChild(icon(hit[0], hit[1]));
      }
      last = RE.lastIndex; if (!hit && txt[last] === ' ') last++;
      else if (hit && txt[last] === ' ') last++;
    }
    if (last < txt.length) frag.appendChild(document.createTextNode(txt.slice(last)));
    p.replaceChild(frag, n);
    if (hasLeadingIcon && p.nodeType === 1 && p.classList && /^(SPAN|DIV|LABEL|P|H[1-6]|STRONG|A)$/.test(p.nodeName)) {
      const clsStr = String(p.className || "");
      if (!/\b(flex|inline-flex|grid|truncate|pro-ico-lead)\b/.test(clsStr)) {
        p.classList.add("pro-ico-lead");
      }
    }
  }
  function fixAttrs(el) {
    if (el && el.closest && el.closest(SKIP)) return;
    ['title', 'placeholder', 'aria-label'].forEach(a => { const v = el.getAttribute && el.getAttribute(a); if (v && HAS.test(v)) el.setAttribute(a, strip(v)); });
  }
  function run(root) {
    if (!root || (root.nodeType === 1 && root.closest && root.closest(SKIP))) return;
    if (root.nodeType === 3) { fixText(root); return; }
    if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) return;
    injectHangingIndentCss();
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), list = []; let n;
    while ((n = w.nextNode())) if (HAS.test(n.nodeValue) || BRAND_RE.test(n.nodeValue)) list.push(n);
    list.forEach(fixText);
    if (root.querySelectorAll) { fixAttrs(root); root.querySelectorAll('[title],[placeholder],[aria-label]').forEach(fixAttrs); }
  }
  // Nodes inserted by renderers that normalise their own markup (Model canvas parts / conductors,
  // Paper viewports: see simideApplyProIconsIfNeeded in src/03) are claimed and never re-scanned here.
  const claimed = new WeakSet();
  function claim(nodes) {
    if (!nodes) return;
    if (nodes.nodeType) { claimed.add(nodes); return; }
    for (let i = 0; i < nodes.length; i++) if (nodes[i]) claimed.add(nodes[i]);
  }
  function needsFix(markup) {
    const s = String(markup || '');
    BRAND_RE.lastIndex = 0;
    const hit = HAS.test(s) || BRAND_RE.test(s);
    BRAND_RE.lastIndex = 0;
    return hit;
  }
  let queue = new Set(), sched = 0;
  const obs = new MutationObserver((muts) => {
    muts.forEach(m => { if (m.type === 'characterData') queue.add(m.target); else m.addedNodes.forEach(x => { if (!claimed.has(x)) queue.add(x); }); });
    if (!queue.size) return;
    if (!sched) sched = requestAnimationFrame(() => {
      sched = 0; const q = Array.from(queue); queue = new Set(); obs.disconnect();
      q.forEach(x => { if (x.isConnected) run(x); }); obs.observe(document.body, { childList: true, characterData: true, subtree: true });
    });
  });
  function start() { run(document.body); obs.observe(document.body, { childList: true, characterData: true, subtree: true }); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  window.SimIdeProIcons = simideBind__("SimIdeProIcons", { run, strip, claim, needsFix });
})();

    window.rotateEntireSchematicLayout = simideBind__("rotateEntireSchematicLayout", function(angleDeg = 90) {
      const targetSchem = (typeof getRootMainSchematic === "function" ? getRootMainSchematic() : null) || currentSchematic;
      if (!targetSchem || !Array.isArray(targetSchem.parts) || targetSchem.parts.length === 0) return;
      if (typeof pushSchematicHistory === "function") {
        pushSchematicHistory("Rotate Entire Canvas Layout");
      }

      // Compute bounding box center of all parts
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      targetSchem.parts.forEach(p => {
        const eff = getEffectivePartLayout(p);
        const l = p.left || 0;
        const t = p.top || 0;
        if (l < minX) minX = l;
        if (l + eff.w > maxX) maxX = l + eff.w;
        if (t < minY) minY = t;
        if (t + eff.h > maxY) maxY = t + eff.h;
      });
      const cx = (minX + maxX) / 2;
      const cy = (minY + maxY) / 2;

      // Rotate each part 90 degrees clockwise around (cx, cy)
      targetSchem.parts.forEach(p => {
        const eff = getEffectivePartLayout(p);
        const oldCenterPx = (p.left || 0) + eff.w / 2;
        const oldCenterPy = (p.top || 0) + eff.h / 2;
        // 90 deg clockwise: x' - cx = -(y - cy), y' - cy = (x - cx)
        const newCenterPx = cx - (oldCenterPy - cy);
        const newCenterPy = cy + (oldCenterPx - cx);

        // Rotate the individual component's orientation, width/height, and pins
        const oldW = p.w || eff.w;
        const oldH = p.h || eff.h;
        p.w = oldH;
        p.h = oldW;
        p.left = Math.round(newCenterPx - p.w / 2);
        p.top = Math.round(newCenterPy - p.h / 2);
        p.rotate = ((Number(p.rotate ?? p.attrs?.rotate) || 0) + 90) % 360;
        p.attrs = p.attrs || {};
        p.attrs.rotate = String(p.rotate);

        if (Array.isArray(p.pins)) {
          p.pins.forEach(pin => {
            const oldSide = pin.side || "top";
            const oldOff = Number(pin.offset) || 20;
            if (oldSide === "top") {
              pin.side = "right";
              pin.offset = Math.max(8, Math.min(p.h - 8, Math.round(oldOff)));
            } else if (oldSide === "right") {
              pin.side = "bottom";
              pin.offset = Math.max(8, Math.min(p.w - 8, Math.round(oldH - oldOff)));
            } else if (oldSide === "bottom") {
              pin.side = "left";
              pin.offset = Math.max(8, Math.min(p.h - 8, Math.round(oldOff)));
            } else {
              pin.side = "top";
              pin.offset = Math.max(8, Math.min(p.w - 8, Math.round(oldH - oldOff)));
            }
          });
        }
      });

      // Clear custom polyline waypoints so orthogonal auto-router immediately recalculates clean orthogonal paths
      if (Array.isArray(targetSchem.connections)) {
        targetSchem.connections.forEach(c => {
          c[3] = [];
          if (c[4] && c[4].customRoute) delete c[4].customRoute;
        });
      }

      syncDiagramJsonTextFromSchematic();
      renderSchematicCanvas();
      if (typeof centerViewportOnSchematic === "function") {
        centerViewportOnSchematic(false);
      }
      showToast("🔄 Rotated entire schematic layout 90° clockwise", "info");
    });

// FND-A2 M2: pushSchematicHistory is a late-bound hook (tools/refactor/window_hook.js). The implementation is installed by this module
// and may be wrapped by others through simideSwap__pushSchematicHistory; it lives on the hoisted dispatcher, so the hook can be imported
// and called before this module has run (it does nothing until an implementation is installed).
export function pushSchematicHistory(...args) {
  const impl = /** @type {any} */ (pushSchematicHistory).__impl;
  return typeof impl === "function" ? impl.apply(this, args) : undefined;
}
export function simideSwap__pushSchematicHistory(fn) {
  const prev = /** @type {any} */ (pushSchematicHistory).__impl;
  /** @type {any} */ (pushSchematicHistory).__impl = fn;
  return prev;
}
export function simideCurrent__pushSchematicHistory() {
  return /** @type {any} */ (pushSchematicHistory).__impl;
}
window.pushSchematicHistory = pushSchematicHistory;
