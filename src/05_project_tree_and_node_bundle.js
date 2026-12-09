import "./04f_avr_emulator.js";
import { WOKWI_BOARDS, closeSubAssemblyView, createDefaultSchematic, currentSchematic, openSubAssemblyView, simState, simideSet__currentSchematic } from "./02_boards_and_subassembly_presets.js";
import { WOKWI_DIRECT_NATURAL_SIZES, WOKWI_NATIVE_PIN_INFO } from "./02c_wokwi_pin_catalog_and_layout.js";
import { parseAndCompileInoInBrowser } from "./02e_ino_parser_and_wire_roles.js";
import { CANVAS_PAD_X, CANVAS_PAD_Y, appendSerialLog, copyTextSafe, getExpectedConnectionsForPreset, isRoleConnected, showToast } from "./03_canvas_svg_and_wiring.js";
import { renderIecSchematicSymbolSvg } from "./03b2_board_svgs_and_iec_symbols.js";
import { renderSchematicCanvas, simideRenderPartVisualDetailed } from "./03b4_part_render_api_and_live_canvas.js";
import { renderSchematicWires } from "./03c_canvas_wire_router.js";
import { evaluateCircuitVerification, toggleWireCutState } from "./03e_canvas_erc_crossprobe.js";
import { SimIdeAvr8Engine, applyDiagramJsonStringToSchematic, closeCreateSubAssemblyModal, createNewCustomSubAssembly, drawOledScreen, executeSerialCommand, initBoardsDropdown, jumpToCodeEditorLine, pushTelemetryToLocalDashboard, renderClusterCards, renderMega2LampBanks, renderWokwiBoardElement, stepFirmwareSimulation, syncCodeEditorGutter, syncCodeErrorOverlayScroll, syncDiagramJsonTextFromSchematic, toggleFirmwareWindowMaximize, updateCodeAndConfigEditors, updateDashLinkUi, updateHardwareUI } from "./04_json_sync_and_firmware_sim.js";
import { PART_CATALOG_SPECS } from "./02d_schematic_pages_and_part_specs.js";
import { simideEscapeAttr, simideEscapeHtml } from "./00_simide_core_utils.js";
import { addComponentByTypeToCanvas, centerViewportOnSchematic, pushSchematicHistory, renderActiveCadLayout } from "./06_cad_paper_layout_and_custom_parts.js";
import { cancelActiveWireRouting, simideRenderShortcutSettings } from "./03d_canvas_component_popovers.js";
import { addOrUpdateNodeInoFile, ensureNodeInoFiles, handleSidebarTabClick, handleTreeSelectFile, renderProjectTreeSidebar, saveTreeToLocalStorage, syncFirmwareSourceDropdownFromTree } from "./05b_project_tree_sidebar.js";
import { simideRenderAnalyzerTab } from "./04c_scenario_runner.js";
import { renderServerTabWorkspace, toggleServerEditorMaximize } from "./05c_server_workspace_dashboard.js";
import { simidePaperLook, simideProjectSheetFormat } from "./03j_sheets_and_viewports.js";
import { simideRenderAbbrSettings, simideRenderCoverSettings } from "./03k_iec_annotations.js";
// FND-A2 M2 step C: names this module publishes on window, also exported (tools/refactor/promote_window_names.js)
export let setCanvasZoom, simide05Shared, simideApplyOsTitlebarMetrics, simideCloseSettings, simideGetHardwareCatalogList, simideHardwareCatalogKeys, simideInitDesktopTitlebar, simideOfferMissingLibraries, simideOfferToolchainSetup, simideOpenHardwarePartDoc, simideOpenLibraryManager, simideOpenProjectManager, simidePmBrowseDir, simidePmOpenFolder, simidePmPickFolder, simideRenderHardwareCatalog, simideRenderPageSettings, simideResolveHardwareDocKey, simideSelectHelpSection, simideSetWindowMaximized, simideShowSettingsCategory, simideSwitchPmTab, syncPlayPauseButtonUi;
function simideBind__(name, value) {
  switch (name) {
    case "setCanvasZoom":
      setCanvasZoom = value;
      break;
    case "simide05Shared":
      simide05Shared = value;
      break;
    case "simideApplyOsTitlebarMetrics":
      simideApplyOsTitlebarMetrics = value;
      break;
    case "simideCloseSettings":
      simideCloseSettings = value;
      break;
    case "simideGetHardwareCatalogList":
      simideGetHardwareCatalogList = value;
      break;
    case "simideHardwareCatalogKeys":
      simideHardwareCatalogKeys = value;
      break;
    case "simideInitDesktopTitlebar":
      simideInitDesktopTitlebar = value;
      break;
    case "simideOfferMissingLibraries":
      simideOfferMissingLibraries = value;
      break;
    case "simideOfferToolchainSetup":
      simideOfferToolchainSetup = value;
      break;
    case "simideOpenHardwarePartDoc":
      simideOpenHardwarePartDoc = value;
      break;
    case "simideOpenLibraryManager":
      simideOpenLibraryManager = value;
      break;
    case "simideOpenProjectManager":
      simideOpenProjectManager = value;
      break;
    case "simidePmBrowseDir":
      simidePmBrowseDir = value;
      break;
    case "simidePmOpenFolder":
      simidePmOpenFolder = value;
      break;
    case "simidePmPickFolder":
      simidePmPickFolder = value;
      break;
    case "simideRenderHardwareCatalog":
      simideRenderHardwareCatalog = value;
      break;
    case "simideRenderPageSettings":
      simideRenderPageSettings = value;
      break;
    case "simideResolveHardwareDocKey":
      simideResolveHardwareDocKey = value;
      break;
    case "simideSelectHelpSection":
      simideSelectHelpSection = value;
      break;
    case "simideSetWindowMaximized":
      simideSetWindowMaximized = value;
      break;
    case "simideShowSettingsCategory":
      simideShowSettingsCategory = value;
      break;
    case "simideSwitchPmTab":
      simideSwitchPmTab = value;
      break;
    case "syncPlayPauseButtonUi":
      syncPlayPauseButtonUi = value;
      break;
  }
  return value;
}
// SimIDE Studio v3.0 — Module 05: DOM Events, Project Explorer Tree & Master Node Bundle Loader
    // ========================================================================
    // 16. EVENT LISTENERS & INITIALIZATION
    // ========================================================================
    window.addEventListener("DOMContentLoaded", () => {
      if (window.__simideDomInitialized) return;
      window.__simideDomInitialized = true;

      // HTML escaping for every file/user-derived string inserted via innerHTML (src/00_simide_core_utils.js).
      const escH = (v) => simideEscapeHtml(v);
      const escA = (v) => simideEscapeAttr(v);
      // JS string literal that is safe inside an inline on*="..." attribute: JSON-quote, then attribute-escape.
      const jsArgA = (v) => simideEscapeAttr(JSON.stringify(String(v === null || v === undefined ? "" : v)));
      initBoardsDropdown();
      renderMega2LampBanks();
      renderClusterCards();
      renderSchematicCanvas();
      evaluateCircuitVerification();
      updateCodeAndConfigEditors();
      updateHardwareUI();
      drawOledScreen();
      setTimeout(() => {
        if (typeof centerViewportOnSchematic === "function") {
          centerViewportOnSchematic(false);
        }
      }, 25);

      appendSerialLog("BOOT", "SimIDE — Microcontroller & IoT Simulation & Interactive Schematic Editor initialized (SimIDE Engine v3.8)", "text-emerald-300");
      appendSerialLog("MEGA_1", "WATER PUMP MONITORING - MEGA #1 v22.8 (GROUND TANK + RADAR FAILOVER) READY", "text-cyan-300");

      // Track pointer down on schematicViewport so 1s timer never interrupts clicks
      document.getElementById("schematicViewport").addEventListener("mousedown", () => {
        simState.isCanvasPointerDown = true;
      }, true);

      // Close floating popovers or cancel wire routing when clicking empty schematic canvas
      document.getElementById("schematicViewport").addEventListener("click", (e) => {
        if (Date.now() - (simState._justFinishedWireSegDragAt || 0) < 280) return;
        if (Date.now() - (simState._justMarqueeAt || 0) < 300) return; // P107: end of a selection rectangle
        if (e.target.id === "schematicViewport" || e.target.id === "schematicPlaneSizer" || e.target.id === "schematicPlane" || e.target.id === "schematicSvgLayer") {
          if (simState.wiringFromPin && typeof cancelActiveWireRouting === "function") {
            cancelActiveWireRouting();
          }
          document.getElementById("componentPopover").classList.add("hidden");
          document.getElementById("wirePopover").classList.add("hidden");
          document.getElementById("inoAutoGenSettingsPopover")?.classList.add("hidden");
          simState.selectedPartId = null;
          simState.selectedPartIds = [];
          simState.selectedWireIdx = null;
          renderSchematicCanvas();
        }
      });

      document.getElementById("btnClosePartPopover").addEventListener("click", () => {
        // P107: closing the popover keeps the selection (Esc or a click on empty canvas ends it)
        document.getElementById("componentPopover").classList.add("hidden");
      });

      document.getElementById("btnCloseWirePopover").addEventListener("click", () => {
        document.getElementById("wirePopover").classList.add("hidden");
          document.getElementById("inoAutoGenSettingsPopover")?.classList.add("hidden");
        simState.selectedWireIdx = null;
        renderSchematicWires();
      });

      document.getElementById("btnToggleWireCut").addEventListener("click", () => {
        if (simState.selectedWireIdx !== null) {
          toggleWireCutState(simState.selectedWireIdx);
          document.getElementById("wirePopover").classList.add("hidden");
          document.getElementById("inoAutoGenSettingsPopover")?.classList.add("hidden");
        }
      });

      document.getElementById("btnDeleteWire").addEventListener("click", () => {
        if (simState.selectedWireIdx !== null) {
          if (typeof pushSchematicHistory === "function") pushSchematicHistory("Delete Conductor");
          const removed = currentSchematic.connections.splice(simState.selectedWireIdx, 1)[0];
          document.getElementById("wirePopover").classList.add("hidden");
          document.getElementById("inoAutoGenSettingsPopover")?.classList.add("hidden");
          simState.selectedWireIdx = null;
          if (removed) {
            const lbl = removed[4]?.label || `${removed[0]} ⇄ ${removed[1]}`;
            appendSerialLog("WIRE_DEL", `🗑️ CONDUCTOR DELETED: ${lbl} (${removed[0]} ↛ ${removed[1]})`, "text-rose-400");
            showToast(`🗑️ Deleted conductor "${lbl}" from schematic`, "warn");
          }
          syncDiagramJsonTextFromSchematic();
          renderSchematicCanvas();
          evaluateCircuitVerification();
          stepFirmwareSimulation(0.5);
          pushTelemetryToLocalDashboard();
        }
      });

      // Add Part to Schematic Canvas (Delegates to unified addComponentByTypeToCanvas)
      document.getElementById("btnAddPartCanvas").addEventListener("click", () => {
        const type = document.getElementById("addPartSelect").value;
        addComponentByTypeToCanvas(type);
      });

      // Verify Circuit, Reconnect All Wires & Reset Layout
      document.getElementById("btnVerifyCircuitNow").addEventListener("click", () => {
        evaluateCircuitVerification();
        if (typeof handleSidebarTabClick === "function") {
          handleSidebarTabClick("verify", false);
        }
        const cutCount = currentSchematic.connections.filter(c => c[4] && c[4].cut).length;
        if (cutCount === 0) {
          showToast(`✅ ERC PASSED: All ${currentSchematic.connections.length} netlist connections verified against firmware pinout!`, "success");
        } else {
          showToast(`⚠️ ERC ALERT: ${cutCount} open-circuit conductor(s) detected! Check the Verify tab.`, "warn");
        }
      });

      document.getElementById("btnReconnectAllWires").addEventListener("click", () => {
        if (typeof pushSchematicHistory === "function") pushSchematicHistory("Reconnect All Conductors");
        currentSchematic.connections.forEach(c => {
          if (c[4]) c[4].cut = false;
        });
        // Restore any deleted expected conductors as well
        getExpectedConnectionsForPreset().forEach(exp => {
          const role = exp[4]?.role;
          if (role && !isRoleConnected(role)) {
            const copyConn = JSON.parse(JSON.stringify(exp));
            copyConn[4].cut = false;
            currentSchematic.connections.push(copyConn);
          }
        });
        const chkTv = document.getElementById("chkTorenValid");
        if (chkTv) chkTv.checked = true;
        simState.mega1.toren_lt5_valid = 1;
        executeSerialCommand("RESET_FAILOVER");
        syncDiagramJsonTextFromSchematic();
        renderSchematicCanvas();
        evaluateCircuitVerification();
        stepFirmwareSimulation(0.2);
        pushTelemetryToLocalDashboard();
        showToast("🔌 All conductors (including deleted nets) restored & latches reset!", "success");
      });

      document.getElementById("btnResetSchematicLayout").addEventListener("click", () => {
        if (typeof pushSchematicHistory === "function") pushSchematicHistory("Reset Schematic Layout");
        simideSet__currentSchematic(createDefaultSchematic(simState.activePreset === "mega2" ? "mega2" : "mega1"));
        syncDiagramJsonTextFromSchematic();
        renderSchematicCanvas();
        evaluateCircuitVerification();
        showToast("↺ Schematic layout restored to default engineering arrangement", "info");
      });

      // Cursor-Centered Zoom Engine (Supports Touchpad Pinch-In/Out, Toolbar Buttons & Shortcuts)
      const PLANE_BASE_WIDTH = 24000;
      const PLANE_BASE_HEIGHT = 18000;
      let pinchAnchor = null;

      let _webkitSharpRasterTimer = null;
      window.applyZoom = applyZoom;
      function applyZoom() {
        const plane = document.getElementById("schematicPlane");
        const sizer = document.getElementById("schematicPlaneSizer");
        const lbl = document.getElementById("zoomLevelLabel");
        const z = simState.zoom || 1.0;
        if (sizer) {
          sizer.style.width = `${Math.round(PLANE_BASE_WIDTH * z)}px`;
          sizer.style.height = `${Math.round(PLANE_BASE_HEIGHT * z)}px`;
        }
        if (plane) {
          plane.style.willChange = "auto";
          plane.style.transformOrigin = "0px 0px";
          plane.style.transform = `scale(${z})`;
          clearTimeout(_webkitSharpRasterTimer);
          _webkitSharpRasterTimer = setTimeout(() => {
            if (plane) {
              plane.style.willChange = "auto";
              plane.style.transform = `scale(${simState.zoom || 1.0})`;
            }
          }, 90);
        }
        if (lbl) {
          lbl.textContent = `${Math.round(z * 100)}%`;
        }
      }

      window.setCanvasZoom = simideBind__("setCanvasZoom", function(rawTargetZoom, focalClientX = null, focalClientY = null, isContinuousPinch = false) {
        const vp = document.getElementById("schematicViewport");
        const oldZoom = simState.zoom || 1.0;
        const nextZoom = Math.max(0.18, Math.min(3.50, +Number(rawTargetZoom).toFixed(4)));
        if (!vp) {
          simState.zoom = nextZoom;
          applyZoom();
          return;
        }
        const vpRect = vp.getBoundingClientRect();
        const ptr = simState.lastCanvasPointer || {};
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
          pinchAnchor &&
          (now - pinchAnchor.ts < 260) &&
          Math.abs(cursorX - pinchAnchor.cursorX) < 14 &&
          Math.abs(cursorY - pinchAnchor.cursorY) < 14
        ) {
          worldX = pinchAnchor.worldX;
          worldY = pinchAnchor.worldY;
          pinchAnchor.cursorX = cursorX;
          pinchAnchor.cursorY = cursorY;
          pinchAnchor.ts = now;
        } else {
          worldX = (vp.scrollLeft + cursorX) / oldZoom;
          worldY = (vp.scrollTop + cursorY) / oldZoom;
          if (isContinuousPinch) {
            pinchAnchor = { worldX, worldY, cursorX, cursorY, ts: now };
          } else {
            pinchAnchor = null;
          }
        }

        simState.zoom = nextZoom;
        applyZoom();

        // Keep (worldX, worldY) locked directly beneath (cursorX, cursorY)!
        const targetScrollLeft = Math.max(0, Math.round(worldX * nextZoom - cursorX));
        const targetScrollTop = Math.max(0, Math.round(worldY * nextZoom - cursorY));
        vp.scrollLeft = targetScrollLeft;
        vp.scrollTop = targetScrollTop;
      });

      document.getElementById("btnZoomOut").addEventListener("click", () => {
        const pt = simState.lastCanvasPointer;
        setCanvasZoom(
          (simState.zoom || 1.0) - 0.1,
          pt && pt.inside ? pt.clientX : null,
          pt && pt.inside ? pt.clientY : null,
          false
        );
      });
      document.getElementById("btnZoomIn").addEventListener("click", () => {
        const pt = simState.lastCanvasPointer;
        setCanvasZoom(
          (simState.zoom || 1.0) + 0.1,
          pt && pt.inside ? pt.clientX : null,
          pt && pt.inside ? pt.clientY : null,
          false
        );
      });

      // Live diagram.json Drawer & Apply buttons
      document.getElementById("btnToggleLiveJson").addEventListener("click", () => {
        const drw = document.getElementById("liveJsonDrawer");
        drw.classList.toggle("hidden");
        syncDiagramJsonTextFromSchematic();
      });
      document.getElementById("btnApplyLiveJson").addEventListener("click", () => {
        applyDiagramJsonStringToSchematic(document.getElementById("liveDiagramJsonInput").value);
      });
      document.getElementById("btnCopyLiveJson").addEventListener("click", () => {
        copyTextSafe(document.getElementById("liveDiagramJsonInput").value, "diagram.json");
      });
      document.getElementById("jsonSheetSelect")?.addEventListener("change", (e) => {
        const val = e.target.value;
        if (val === "main") {
          if (simState.activeSubAssemblyId) closeSubAssemblyView();
          else syncDiagramJsonTextFromSchematic();
        } else {
          openSubAssemblyView(val);
        }
      });

      document.getElementById("btnApplyDiagramTab").addEventListener("click", () => {
        const targetVal = document.getElementById("jsonSheetSelect")?.value || "main";
        if (targetVal === "main" && simState.activeSubAssemblyId) {
          closeSubAssemblyView();
        } else if (targetVal !== "main" && simState.activeSubAssemblyId !== targetVal) {
          openSubAssemblyView(targetVal);
        }
        applyDiagramJsonStringToSchematic(document.getElementById("diagramJsonArea").value);
      });

      // Tab switching
      document.querySelectorAll(".tab-btn").forEach(btn => {
        btn.addEventListener("click", () => {
          const target = btn.getAttribute("data-tab");
          document.querySelectorAll(".tab-btn").forEach(b => {
            if (b.id === "btnHeaderHelp") return; // P91: keeps its own EPLAN-style look
            b.className = "tab-btn px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 transition";
          });
          if (btn.id !== "btnHeaderHelp") btn.className = "tab-btn px-3 py-1.5 rounded-lg text-xs font-semibold bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 transition";

          ["circuit", "cluster", "code", "server", "analyzer", "guide"].forEach(t => {
            const sec = document.getElementById(`tab-${t}`);
            if (sec) {
              if (t === target) {
                sec.classList.remove("hidden");
                if (t !== "circuit") sec.classList.add("flex");
              } else {
                sec.classList.add("hidden");
                sec.classList.remove("flex");
              }
            }
          });
          if (target === "layout" && typeof renderActiveCadLayout === "function") {
            renderActiveCadLayout();
          }
          window.simideAnalyzerVisible = (target === "analyzer");
          if (target === "analyzer" && typeof simideRenderAnalyzerTab === "function") simideRenderAnalyzerTab();
          if (target === "cluster") renderClusterCards();
          if (target === "code") updateCodeAndConfigEditors();
          if (target === "server" && typeof renderServerTabWorkspace === "function") {
            renderServerTabWorkspace();
          }
        });
      });

      // Preset / Active Node selector synced with Project Tree
      document.getElementById("presetSelect").addEventListener("change", (e) => {
        const val = e.target.value;
        document.getElementById("componentPopover").classList.add("hidden");
        document.getElementById("wirePopover").classList.add("hidden");
          document.getElementById("inoAutoGenSettingsPopover")?.classList.add("hidden");
        if (val === "cluster") {
          document.querySelector('[data-tab="cluster"]').click();
          return;
        }
        loadNodeIntoWorkspace(val, true);
      });

      // Board selector (27 boards)
      document.getElementById("boardSelect").addEventListener("change", (e) => {
        if (typeof pushSchematicHistory === "function") pushSchematicHistory("Change MCU Board");
        simState.activeBoardId = e.target.value;
        renderWokwiBoardElement(simState.activeBoardId);
        updateCodeAndConfigEditors();
        const b = WOKWI_BOARDS.find(x => x.id === simState.activeBoardId);
        if (b) showToast(`Target MCU board switched to ${b.name}`, "info");
      });

      // Play / Stop Canvas Button (Wokwi-style circular button to the left of +)
      function syncPlayPauseButtonUi() {
        const btn = document.getElementById("btnPlayPause");
        const svgStop = document.getElementById("svgStopSimIcon");
        const svgPlay = document.getElementById("svgPlaySimIcon");
        const pIcon = document.getElementById("playIcon");
        const pText = document.getElementById("playText");
        if (simState.firmwareCompileError) {
          if (pIcon) pIcon.textContent = "⛔";
          if (pText) pText.textContent = "Halted (.ino Error)";
          if (svgStop && svgPlay && btn) {
            svgStop.classList.add("hidden");
            svgPlay.classList.remove("hidden");
            btn.className = "w-11 h-11 rounded-full bg-rose-800 hover:bg-rose-700 border-2 border-rose-400 animate-pulse active:scale-95 text-white shadow-lg shadow-rose-950/80 flex items-center justify-center transition focus:outline-none cursor-not-allowed";
            btn.title = "⛔ Simulation Halted — Fix .ino Compile Errors First!";
          }
          return;
        }
        if (pIcon) pIcon.textContent = simState.running ? "⏸" : "▶";
        if (pText) pText.textContent = simState.running ? "Running" : "Stopped";
        if (svgStop && svgPlay && btn) {
          if (simState.running) {
            svgStop.classList.remove("hidden");
            svgPlay.classList.add("hidden");
            btn.className = "w-11 h-11 rounded-full bg-[#374151] hover:bg-[#dc2626] border-2 border-[#10b981] active:scale-95 text-white shadow-lg shadow-black/50 flex items-center justify-center transition focus:outline-none cursor-pointer";
            btn.title = "Stop Simulation (Currently Running)";
          } else {
            svgStop.classList.add("hidden");
            svgPlay.classList.remove("hidden");
            btn.className = "w-11 h-11 rounded-full bg-[#10b981] hover:bg-[#059669] active:scale-95 text-white shadow-lg shadow-black/50 flex items-center justify-center transition focus:outline-none cursor-pointer";
            btn.title = "Start Simulation (Currently Stopped)";
          }
        }
      }
      window.syncPlayPauseButtonUi = simideBind__("syncPlayPauseButtonUi", syncPlayPauseButtonUi);
      syncPlayPauseButtonUi();

      // P131: Start Simulation first compiles the firmware with arduino-cli (unchanged firmware comes from the
      // compile cache instantly). While a real compile runs, a progress panel next to ▶ shows the step, the
      // elapsed time and an estimate from the last compile on this board, so the button never looks frozen.
      const SIM_START_EST_KEY = "simide_last_compile_seconds_v1";
      function simStartEstimate(board) {
        try { const m = JSON.parse(localStorage.getItem(SIM_START_EST_KEY) || "{}"); return Number(m[board]) || 0; } catch (err) { return 0; }
      }
      function simStartRemember(board, sec) {
        try { const m = JSON.parse(localStorage.getItem(SIM_START_EST_KEY) || "{}"); m[board] = sec; localStorage.setItem(SIM_START_EST_KEY, JSON.stringify(m)); } catch (err) {}
      }
      function simStartProgressBegin(board, fname) {
        const host = document.getElementById("canvasTopLeftFloatingBtns");
        const btn = document.getElementById("btnPlayPause");
        if (!host) return () => {};
        let box = document.getElementById("simideSimStartProgress");
        if (!box) {
          box = document.createElement("div");
          box.id = "simideSimStartProgress";
          box.setAttribute("role", "progressbar");
          box.className = "simide-sim-progress hidden";
          box.innerHTML = '<div class="ssp-title">Starting simulation</div><div class="ssp-step" data-ssp-step></div><div class="ssp-bar"><i data-ssp-bar></i></div><div class="ssp-time" data-ssp-time></div>';
          host.appendChild(box);
        }
        const est = simStartEstimate(board);
        const t0 = Date.now();
        box.querySelector("[data-ssp-step]").textContent = "Compiling " + (fname || "firmware") + " (arduino-cli)\u2026";
        box.classList.toggle("ssp-indeterminate", !est);
        const tick = () => {
          const sec = (Date.now() - t0) / 1000;
          const bar = box.querySelector("[data-ssp-bar]");
          if (est) bar.style.width = Math.min(95, (sec / est) * 100).toFixed(1) + "%";
          box.querySelector("[data-ssp-time]").textContent = Math.floor(sec) + " s" + (est ? " / ~" + Math.round(est) + " s" : "") + " \u2014 unchanged firmware starts instantly next time";
        };
        // only appears when the compile really takes time (a cached result returns within a few ms)
        const showTimer = setTimeout(() => { box.classList.remove("hidden"); tick(); }, 250);
        const iv = setInterval(tick, 250);
        if (btn) { btn.disabled = true; btn.classList.add("simide-sim-busy"); btn.title = "Starting simulation \u2014 compiling firmware\u2026"; }
        return () => {
          clearTimeout(showTimer); clearInterval(iv);
          box.classList.add("hidden");
          if (btn) { btn.disabled = false; btn.classList.remove("simide-sim-busy"); }
        };
      }

      document.getElementById("btnPlayPause").addEventListener("click", async (e) => {
        e.stopPropagation();
        if (e.currentTarget.disabled) return;
        if (!simState.running) {
          // Interlock: Always verify active .ino code before allowing simulation to start!
          if (typeof window.verifyActiveInoCode === "function") {
            const key = document.getElementById("codeFileSelect")?.value;
            const fwInfo = (simState.firmwareFiles || {})[key] || {};
            const board = fwInfo.board_id || simState.activeBoardId || "";
            const done = simStartProgressBegin(board, fwInfo.filename || key);
            let report = null;
            try { report = await window.verifyActiveInoCode({ silentSuccessToast: true }); }
            finally { done(); }
            if (report && report.status === "success" && !report.cached && Number(report.compile_seconds) > 0) simStartRemember(board, Number(report.compile_seconds));
            if (report && (report.status !== "success" || (report.errors && report.errors.length > 0))) {
              simState.running = false;
              syncPlayPauseButtonUi();
              renderSchematicWires();
              const firstErr = report.errors && report.errors[0] ? `Line ${report.errors[0].line}: ${report.errors[0].message}` : "Syntax error";
              showToast(`⛔ Simulation blocked. Fix the firmware compile errors first (${firstErr}).`, "error");
              return;
            }
          }
          simState.running = true;
          syncPlayPauseButtonUi();
          renderSchematicWires();
          showToast("▶️ Simulation running (firmware compiled OK)", "info");
        } else {
          simState.running = false;
          syncPlayPauseButtonUi();
          renderSchematicWires();
          showToast("⏹️ Simulation Stopped", "info");
        }
      });

      document.getElementById("btnResetMcu").addEventListener("click", () => {
        simState.uptimeSec = 0;
        executeSerialCommand("RESET_FAILOVER");
        showToast("🔄 Hardware Watchdog MCU Reset executed", "info");
      });

      document.getElementById("speedSelect").addEventListener("change", (e) => {
        simState.speed = parseFloat(e.target.value) || 1;
        showToast(`⚡ Simulation clock multiplier: ${simState.speed}x`, "info");
      });

      // Sliders
      document.getElementById("sliderMega1Gl").addEventListener("input", (e) => {
        const v = parseFloat(e.target.value);
        simState.mega1.gl = v;
        simState.mega1.us1_level_cm = v;
        simState.mega1.us2_level_cm = v;
        updateHardwareUI();
        drawOledScreen();
        renderMega2LampBanks();
        renderSchematicCanvas();
      });

      document.getElementById("sliderMega2Gl").addEventListener("input", (e) => {
        const v = parseFloat(e.target.value);
        simState.mega2.gl = v;
        simState.mega2.us1_level_cm = v;
        simState.mega2.us2_level_cm = v;
        simState.mega1.toren_lt5_level = v;
        updateHardwareUI();
        drawOledScreen();
        renderMega2LampBanks();
        renderSchematicCanvas();
      });

      document.getElementById("sliderBoxTemp").addEventListener("input", (e) => {
        const v = parseFloat(e.target.value);
        simState.mega1.box_temp = v;
        simState.mega2.box_temp = v;
        updateHardwareUI();
        renderSchematicCanvas();
      });

      document.getElementById("sliderEspTemp").addEventListener("input", (e) => {
        const v = parseFloat(e.target.value);
        simState.mega1.esp32_temp = v;
        simState.mega2.esp32_temp = v;
        updateHardwareUI();
        renderSchematicCanvas();
      });

      document.getElementById("sliderRssi").addEventListener("input", (e) => {
        const v = parseInt(e.target.value, 10);
        simState.mega1.wifi_rssi = v;
        simState.mega2.wifi_rssi = v;
        updateHardwareUI();
        renderSchematicCanvas();
      });

      // Checkboxes
      document.getElementById("chkPhysics").addEventListener("change", (e) => { simState.physics = e.target.checked; });
      document.getElementById("chkAutoFlow").addEventListener("change", (e) => { simState.autoFlow = e.target.checked; });
      document.getElementById("chkTorenKosong").addEventListener("change", (e) => { simState.mega1.toren_kosong = e.target.checked ? 1 : 0; renderSchematicCanvas(); });
      document.getElementById("chkPressureSw").addEventListener("change", (e) => { simState.mega2.pressure_switch = e.target.checked ? 1 : 0; renderSchematicCanvas(); });
      document.getElementById("chkFlowA").addEventListener("change", (e) => { simState.autoFlow = false; document.getElementById("chkAutoFlow").checked = false; simState.mega1.flow_a = e.target.checked ? 1 : 0; renderSchematicCanvas(); });
      document.getElementById("chkFlowB").addEventListener("change", (e) => { simState.autoFlow = false; document.getElementById("chkAutoFlow").checked = false; simState.mega1.flow_b = e.target.checked ? 1 : 0; renderSchematicCanvas(); });
      document.getElementById("chkFlowC").addEventListener("change", (e) => { simState.autoFlow = false; document.getElementById("chkAutoFlow").checked = false; simState.mega1.flow_c = e.target.checked ? 1 : 0; renderSchematicCanvas(); });
      document.getElementById("chkTorenValid").addEventListener("change", (e) => {
        simState.mega1.manual_toren_invalid = !e.target.checked;
        simState.mega1.toren_lt5_valid = e.target.checked ? 1 : 0;
        stepFirmwareSimulation(0.2);
        pushTelemetryToLocalDashboard();
      });

      // Fault checkboxes
      document.getElementById("chkErrUs1").addEventListener("change", (e) => {
        const v = e.target.checked ? 1 : 0;
        simState.mega1.manual_fault_us1 = !!v;
        simState.mega2.manual_fault_us1 = !!v;
        simState.mega1.error_sensor1 = v;
        simState.mega2.error_sensor1 = v;
        if (!v) simState.mega1.us1_fail_streak = 0;
        stepFirmwareSimulation(0.1);
        renderSchematicCanvas();
      });
      document.getElementById("chkErrUs2").addEventListener("change", (e) => {
        const v = e.target.checked ? 1 : 0;
        simState.mega1.manual_fault_us2 = !!v;
        simState.mega2.manual_fault_us2 = !!v;
        simState.mega1.error_sensor2 = v;
        simState.mega2.error_sensor2 = v;
        if (!v) simState.mega1.us2_fail_streak = 0;
        stepFirmwareSimulation(0.1);
        renderSchematicCanvas();
      });
      document.getElementById("chkPermA").addEventListener("change", (e) => { simState.mega1.perm_a = e.target.checked ? 1 : 0; renderSchematicCanvas(); });
      document.getElementById("chkPermB").addEventListener("change", (e) => { simState.mega1.perm_b = e.target.checked ? 1 : 0; renderSchematicCanvas(); });
      document.getElementById("chkErrFlowC").addEventListener("change", (e) => { simState.mega1.error_flow_c = e.target.checked ? 1 : 0; renderSchematicCanvas(); });
      document.getElementById("chkSuspectA").addEventListener("change", (e) => { simState.mega1.flow_switch_a_suspect = e.target.checked ? 1 : 0; renderSchematicCanvas(); });

      document.getElementById("btnClearFaults").addEventListener("click", () => {
        currentSchematic.connections.forEach(c => { if (c[4]) c[4].cut = false; });
        executeSerialCommand("RESET_FAILOVER");
        evaluateCircuitVerification();
        renderSchematicCanvas();
        showToast("✅ All fault latches & open conductors reset", "success");
      });

      // Handler Tombol Fisik Panel di dalam Kanvas (A0..A4) dengan validasi koneksi kabel!
      simideSwap__triggerCanvasPanelButton(function(btnType) {
        const isMega2 = (simState.activePreset === "mega2");
        const node = isMega2 ? simState.mega2 : simState.mega1;
        const gndOk = isRoleConnected("btn_gnd");
        if (!gndOk) {
          showToast("⚠️ Operator Station Common GND conductor is open-circuit!", "error");
          return;
        }
        if (btnType === "oled") {
          if (!isRoleConnected("btn_oled")) {
            showToast("⚠️ OLED Pushbutton conductor (Pin A0) is open-circuit!", "error");
            return;
          }
          if (node.error_active && !node.alarm_ack) {
            node.alarm_ack = true;
            appendSerialLog("BTN_OLED", "Alarm acknowledged via physical OLED button (Pin A0), audible horn silenced.", "text-cyan-300");
          } else {
            node.oled_page = (node.oled_page + 1) % (isMega2 ? 2 : 3);
          }
          renderSchematicCanvas();
          updateHardwareUI();
          return;
        }
        if (btnType === "mode") {
          if (!isRoleConnected("btn_mode")) {
            showToast("⚠️ MODE Pushbutton conductor (Pin A1) is open-circuit!", "error");
            return;
          }
          const nextMode = simState.mega1.mode === "AUTO" ? "MANUAL" : "AUTO";
          simState.mega1.mode = nextMode;
          simState.mega2.mode = nextMode;
          appendSerialLog("BTN_MODE", `Physical MODE button (Pin A1) actuated -> ${nextMode}`, "text-amber-300");
          showToast(`🎛️ Control mode switched to ${nextMode}`, "info");
          renderSchematicCanvas();
          updateHardwareUI();
          return;
        }
        const relPumpsPwrOk = isRoleConnected("relay_pumps_vcc") && isRoleConnected("relay_pumps_gnd");
        if (btnType === "pump_a") {
          if (!isRoleConnected("btn_tra")) {
            showToast("Cannot actuate Pump A pushbutton: Button conductor (Pin A2/A3) is open-circuit!", "error");
            return;
          }
          if (node.mode !== "MANUAL") {
            showToast("Switch control mode (Pin A1) to MANUAL first before operating pumps manually.", "warn");
            return;
          }
          if (!relPumpsPwrOk || !isRoleConnected("pump_a")) {
            if (!isMega2) simState.mega1.pump_tr_a = 0;
            else simState.mega2.pump_tr_lab_a = 0;
            appendSerialLog("INTERLOCK", "⛔ Manual Pump A start failed: wire to Pump Contactor Panel (Pin 26 / VCC / GND) disconnected.", "text-rose-400");
            showToast("Cannot energize Pump A: Conductor to Pump Contactor Panel (Pin 26 / VCC / GND) is disconnected!", "error");
            renderSchematicCanvas();
            updateHardwareUI();
            return;
          }
          if (!isMega2) simState.mega1.pump_tr_a = simState.mega1.pump_tr_a ? 0 : 1;
          else simState.mega2.pump_tr_lab_a = simState.mega2.pump_tr_lab_a ? 0 : 1;
          renderSchematicCanvas();
          updateHardwareUI();
          return;
        }
        if (btnType === "pump_b") {
          if (!isRoleConnected("btn_trb")) {
            showToast("Cannot actuate Pump B pushbutton: Button conductor (Pin A3/A2) is open-circuit!", "error");
            return;
          }
          if (node.mode !== "MANUAL") {
            showToast("Switch control mode (Pin A1) to MANUAL first before operating pumps manually.", "warn");
            return;
          }
          if (!relPumpsPwrOk || !isRoleConnected("pump_b")) {
            if (!isMega2) simState.mega1.pump_tr_b = 0;
            else simState.mega2.pump_tr_lab_b = 0;
            appendSerialLog("INTERLOCK", "⛔ Manual Pump B start failed: wire to Pump Contactor Panel (Pin 27 / VCC / GND) disconnected.", "text-rose-400");
            showToast("Cannot energize Pump B: Conductor to Pump Contactor Panel (Pin 27 / VCC / GND) is disconnected!", "error");
            renderSchematicCanvas();
            updateHardwareUI();
            return;
          }
          if (!isMega2) simState.mega1.pump_tr_b = simState.mega1.pump_tr_b ? 0 : 1;
          else simState.mega2.pump_tr_lab_b = simState.mega2.pump_tr_lab_b ? 0 : 1;
          renderSchematicCanvas();
          updateHardwareUI();
          return;
        }
        if (btnType === "pump_sub") {
          if (!isRoleConnected("btn_sub")) {
            showToast("Cannot actuate Submersible pushbutton: Button conductor (Pin A4) is open-circuit!", "error");
            return;
          }
          if (node.mode !== "MANUAL") {
            showToast("Switch control mode (Pin A1) to MANUAL first before operating pumps manually.", "warn");
            return;
          }
          if (!relPumpsPwrOk || !isRoleConnected("pump_sub")) {
            simState.mega1.pump_sub = 0;
            appendSerialLog("INTERLOCK", "⛔ Manual Submersible start failed: wire to Pump Contactor Panel (Pin 28 / VCC / GND) disconnected.", "text-rose-400");
            showToast("Cannot energize Submersible Pump: Conductor to Pump Contactor Panel (Pin 28 / VCC / GND) is disconnected!", "error");
            renderSchematicCanvas();
            updateHardwareUI();
            return;
          }
          simState.mega1.pump_sub = simState.mega1.pump_sub ? 0 : 1;
          renderSchematicCanvas();
          updateHardwareUI();
          return;
        }
      });

      const btnBlank = document.getElementById("btnClearBlankCanvas");
      if (btnBlank) {
        btnBlank.addEventListener("click", () => {
          if (typeof pushSchematicHistory === "function") pushSchematicHistory("Clear Canvas");
          simideSet__currentSchematic(createDefaultSchematic("blank"));
          simState.selectedPartId = null;
          simState.selectedWireIdx = null;
          syncDiagramJsonTextFromSchematic();
          evaluateCircuitVerification();
          renderSchematicCanvas();
          showToast("🗑️ Schematic canvas cleared (0 components, 0 nets). Press Ctrl+Z to Undo.", "info");
        });
      }

      // Quick Scenarios
      document.querySelectorAll(".scenario-btn").forEach(btn => {
        btn.addEventListener("click", () => {
          const sc = btn.getAttribute("data-scenario");
          currentSchematic.connections.forEach(c => { if (c[4]) c[4].cut = false; });
          executeSerialCommand("RESET_FAILOVER");
          if (sc === "normal") {
            simState.mega1.gl = 165; simState.mega1.us1_level_cm = 165; simState.mega1.us2_level_cm = 165;
            simState.mega2.gl = 152; simState.mega2.us1_level_cm = 152; simState.mega2.us2_level_cm = 152;
            simState.mega1.toren_kosong = 0; simState.mega1.esp32_temp = 46.2;
            showToast("✅ Normal operating scenario activated", "success");
          } else if (sc === "radar_stuck_off") {
            simState.mega2.gl = 130; simState.mega2.us1_level_cm = 130; simState.mega2.us2_level_cm = 130;
            simState.mega1.toren_lt5_level = 130;
            simState.mega1.toren_kosong = 0;
            simState.mega1.radar_stuck_off_s = 98;
            showToast("⚠️ Float Switch Stuck OFF Scenario: Roof Tank at 130cm (<145cm) with no demand signal. Failover triggers in 2s!", "warn");
          } else if (sc === "radar_stuck_on") {
            simState.mega2.gl = 168; simState.mega2.us1_level_cm = 168; simState.mega2.us2_level_cm = 168;
            simState.mega1.toren_lt5_level = 168;
            simState.mega1.toren_kosong = 1;
            simState.mega1.radar_stuck_on_s = 58;
            showToast("⚠️ Float Switch Stuck ON Scenario: Roof Tank full at 168cm (>=160cm) while pump continues running!", "warn");
          } else if (sc === "collision") {
            simState.autoFlow = false;
            document.getElementById("chkAutoFlow").checked = false;
            simState.mega1.flow_a = 1;
            simState.mega1.flow_b = 1;
            document.getElementById("chkFlowA").checked = true;
            document.getElementById("chkFlowB").checked = true;
            showToast("🚨 Pump Collision Scenario: Simultaneous Flow A & B detected -> Emergency Stop!", "error");
          } else if (sc === "overheat") {
            simState.mega1.esp32_temp = 64.5;
            document.getElementById("sliderEspTemp").value = 64.5;
            showToast("🌡️ ESP32 Overtemperature Scenario (64.5°C >= 60°C): Cooling fan energized & Overheat Alarm active!", "warn");
          }
          document.getElementById("sliderMega1Gl").value = simState.mega1.gl;
          document.getElementById("sliderMega2Gl").value = simState.mega2.gl;
          evaluateCircuitVerification();
          stepFirmwareSimulation(1);
        });
      });

      // Serial Monitor Form & Quick Buttons
      document.getElementById("serialCmdForm").addEventListener("submit", (e) => {
        e.preventDefault();
        const inp = document.getElementById("serialCmdInput");
        executeSerialCommand(inp.value);
        inp.value = "";
      });

      document.querySelectorAll(".serial-quick-btn").forEach(btn => {
        btn.addEventListener("click", () => executeSerialCommand(btn.getAttribute("data-serialcmd")));
      });

      document.getElementById("btnClearSerial").addEventListener("click", () => {
        document.getElementById("serialMonitorOutput").innerHTML = "";
      });

      // Dual ERC / Recovery Architecture: Snapshot Mode vs Dynamic .ino Mode
      document.getElementById("ercModeSelect").addEventListener("change", (e) => {
        simState.ercMode = e.target.value;
        evaluateCircuitVerification();
        renderSchematicCanvas();
        const modeNames = {
          snapshot: "📸 Snapshot Mode (Referenced to diagram.json Baseline)",
          dynamic: "⚡ Dynamic .ino Mode (Referenced to #define pins in .ino firmware)",
          hybrid: "🔄 Hybrid Mode (Combined Snapshot Baseline + .ino Firmware)"
        };
        showToast(`ERC Reference Mode switched to: ${modeNames[simState.ercMode] || simState.ercMode}`, "info");
      });

      document.getElementById("btnSaveSnapshotBaseline").addEventListener("click", () => {
        simState.snapshotBaseline = JSON.parse(JSON.stringify(currentSchematic));
        simState.snapshotBaseline.connections.forEach(c => { if (c[4]) c[4].cut = false; });
        evaluateCircuitVerification();
        showToast(`📌 Current schematic (${currentSchematic.parts.length} components, ${currentSchematic.connections.length} nets) saved as Baseline Snapshot!`, "success");
      });

      // Toggle Hide/Show All Physical Board Pins (70+ Pins on Mega 2560, ESP32, Uno, Pico)
      document.getElementById("btnToggleFullPins").addEventListener("click", () => {
        simState.showAllBoardPins = !simState.showAllBoardPins;
        const btn = document.getElementById("btnToggleFullPins");
        const menuLbl = document.getElementById("menuLblTogglePins");
        if (simState.showAllBoardPins) {
          btn.textContent = "📌 Pinout: Full (70+ Pins)";
          btn.className = "px-2 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-bold text-[11px] transition shadow";
          if (menuLbl) menuLbl.textContent = "Pinout: Compact (Active Only)";
          showToast("📌 Full MCU Pinout Active: Showing all 70+ physical board terminals on canvas", "success");
        } else {
          btn.textContent = "📌 Pinout: Compact";
          btn.className = "px-2 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 text-[11px] font-semibold transition";
          if (menuLbl) menuLbl.textContent = "Show All Board Pins";
          showToast("👁️ Compact Pinout Active: Showing only connected MCU terminals", "info");
        }
        renderSchematicCanvas();
      });

      // Toggle Full Screen Canvas Mode
      function setCanvasFullscreen(enable) {
        simState.isCanvasFullscreen = enable;
        const card = document.getElementById("canvasStageCard");
        const vp = document.getElementById("schematicViewport");
        const btn = document.getElementById("btnToggleCanvasFullscreen");
        if (!card || !vp || !btn) return;
        if (enable) {
          card.classList.add("fixed", "inset-0", "z-50", "rounded-none", "h-screen", "w-screen", "overflow-hidden");
          vp.classList.remove("h-[670px]");
          vp.classList.add("flex-1", "h-[calc(100vh-120px)]");
          btn.textContent = "✕ Exit Full Screen (Esc)";
          btn.className = "px-3 py-1 rounded-lg bg-rose-500 hover:bg-rose-400 text-white text-xs font-bold transition shadow";
          if (card.requestFullscreen) {
            card.requestFullscreen().catch(() => {});
          }
        } else {
          card.classList.remove("fixed", "inset-0", "z-50", "rounded-none", "h-screen", "w-screen", "overflow-hidden");
          vp.classList.remove("flex-1", "h-[calc(100vh-120px)]");
          vp.classList.add("h-[670px]");
          btn.textContent = "⛶ Full Screen";
          btn.className = "px-2.5 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/40 text-xs font-bold transition";
          if (document.fullscreenElement && document.exitFullscreen) {
            document.exitFullscreen().catch(() => {});
          }
        }
        renderSchematicCanvas();
      }

      document.getElementById("btnToggleCanvasFullscreen").addEventListener("click", () => {
        setCanvasFullscreen(!simState.isCanvasFullscreen);
      });

      window.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && simState.isCanvasFullscreen) {
          setCanvasFullscreen(false);
        }
        if (e.key === "Escape" && simState.maximizedFirmwareWindow && typeof toggleFirmwareWindowMaximize === "function") {
          toggleFirmwareWindowMaximize(simState.maximizedFirmwareWindow);
        }
        if (e.key === "Escape" && simState.maximizedServerEditor && typeof toggleServerEditorMaximize === "function") {
          toggleServerEditorMaximize();
        }
      });

      // Bind scroll & input events on all 6 Firmware & Server code/config editors so Line Numbers Gutters stay 100% synchronized
      ["codeEditorArea", "diagramJsonArea", "wokwiTomlArea", "pioIniArea", "partLibraryJsonArea", "serverFileEditorArea"].forEach(edId => {
        const el = document.getElementById(edId);
        if (!el) return;
        el.addEventListener("scroll", () => {
          const gut = document.getElementById(`gutter-${edId}`);
          if (gut) gut.scrollTop = el.scrollTop;
          if (edId === "codeEditorArea" && typeof syncCodeErrorOverlayScroll === "function") {
            syncCodeErrorOverlayScroll();
          }
        });
        el.addEventListener("input", () => {
          if (edId === "codeEditorArea" && simState.compileErrorLines && simState.compileErrorLines.size > 0) {
            // Clear stale compile error highlights once user edits the code
            simState.compileErrorLines.clear();
          }
          if (typeof syncCodeEditorGutter === "function") {
            syncCodeEditorGutter(edId);
          }
        });
      });

      // Code Editor Live Save, Import .ino, Download .ino & Test Compile (.ino)
      document.getElementById("codeFileSelect").addEventListener("change", () => {
        if (simState.compileErrorLines instanceof Map) simState.compileErrorLines.clear();
        updateCodeAndConfigEditors();
      });
      document.getElementById("codeEditorArea").addEventListener("input", (e) => {
        const key = document.getElementById("codeFileSelect").value;
        if (!simState.firmwareFiles[key]) {
          simState.firmwareFiles[key] = { filename: `${key}.ino`, board_id: simState.activeBoardId, code: "" };
        }
        const newCode = e.target.value;
        simState.firmwareFiles[key].code = newCode;
        const fwEntry = simState.firmwareFiles[key];
        if (fwEntry && fwEntry.node_id && fwEntry.filename) {
          const node = (simState.projectTree?.nodes || []).find(n => n.id === fwEntry.node_id);
          if (node) {
            const inoList = ensureNodeInoFiles ? ensureNodeInoFiles(node) : (node.ino_files || []);
            const item = inoList.find(x => x.filename === fwEntry.filename);
            if (item) item.content = newCode;
            if (node.ino_file === fwEntry.filename) node.ino_content = newCode;
            if (node.companion_ino_file === fwEntry.filename) node.companion_ino_content = newCode;
            if (typeof saveTreeToLocalStorage === "function") saveTreeToLocalStorage();
          }
        }
        const lc = newCode.split("\n").length;
        document.getElementById("codeLineCountBadge").textContent = `${lc.toLocaleString()} lines (Modified)`;
        document.getElementById("compileStatusBadge").textContent = "MODIFIED — CLICK TEST COMPILE";
        document.getElementById("compileStatusBadge").className = "mono font-bold text-amber-300";
      });

      document.getElementById("btnImportInoTab").addEventListener("click", () => {
        document.getElementById("inputImportInoFile").click();
      });

      document.getElementById("inputImportInoFile").addEventListener("change", async (e) => {
        const files = Array.from(e.target.files || []);
        if (!files.length) return;
        const activeNode = (simState.projectTree?.nodes || []).find(n => n.id === simState.projectTree.active_node_id) || simState.projectTree?.nodes?.[0];
        let lastFwKey = null;
        for (const f of files) {
          const text = await f.text();
          if (activeNode && typeof addOrUpdateNodeInoFile === "function") {
            lastFwKey = await addOrUpdateNodeInoFile(activeNode.id, f.name, text, true);
          } else {
            const key = `imported_${f.name.replace(/[^a-zA-Z0-9]/g, "_")}`;
            const bId = f.name.toLowerCase().includes("esp32") ? "board-esp32-c3-devkitm-1" : simState.activeBoardId;
            simState.firmwareFiles[key] = { filename: f.name, board_id: bId, code: text };
            lastFwKey = key;
          }
        }
        if (typeof syncFirmwareSourceDropdownFromTree === "function") {
          syncFirmwareSourceDropdownFromTree(lastFwKey);
        }
        if (typeof renderProjectTreeSidebar === "function") {
          renderProjectTreeSidebar();
        }
        updateCodeAndConfigEditors();
        showToast(`📂 Imported ${files.map(x => x.name).join(", ")} into node '${activeNode ? activeNode.name : "Workspace"}'!`, "success");
      });

      document.getElementById("btnDownloadIno").addEventListener("click", () => {
        const key = document.getElementById("codeFileSelect").value;
        const fw = simState.firmwareFiles[key] || { filename: "sketch_simide.ino" };
        const content = document.getElementById("codeEditorArea").value;
        const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = fw.filename || "sketch_simide.ino";
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        showToast(`💾 Downloaded ${fw.filename}`, "success");
      });

      window.verifyActiveInoCode = async function(options = {}) {
        const key = document.getElementById("codeFileSelect").value;
        const fw = simState.firmwareFiles[key] || { filename: `${key}.ino`, board_id: simState.activeBoardId };
        const code = document.getElementById("codeEditorArea").value;
        fw.code = code;
        const outBox = document.getElementById("compilerOutputBox");
        const statusBadge = document.getElementById("compileStatusBadge");
        statusBadge.textContent = "⏳ ARDUINO CLI COMPILING...";
        statusBadge.className = "mono font-bold text-cyan-300 animate-pulse";
        if (outBox) {
          outBox.textContent = `Running Arduino CLI Compiler for ${fw.filename} (${fw.board_id || simState.activeBoardId})...`;
        }

        let report = null;
        const bridgeCandidates = Array.from(new Set([
          (simState.bridgeUrl || "").replace(/\/$/, ""),
          (typeof window !== "undefined" && window.location && /^https?:/i.test(window.location.origin)) ? window.location.origin.replace(/\/$/, "") : "",
          "http://127.0.0.1:5055",
          "http://localhost:5055"
        ].filter(Boolean)));

        let lastFetchErr = null;
        for (const baseUrl of bridgeCandidates) {
          try {
            const ctrl = new AbortController();
            const tid = setTimeout(() => ctrl.abort(), 60000); // 60s timeout for full Arduino CLI C++ compilation
            const resp = await fetch(`${baseUrl}/sim/compile`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              signal: ctrl.signal,
              body: JSON.stringify({
                filename: fw.filename,
                board_id: fw.board_id || simState.activeBoardId,
                code,
                node: simState.activePreset === "mega2" ? "mega2" : "mega1",
                connections: currentSchematic.connections,
                force: !!options.force // P131: otherwise unchanged firmware comes from the compile cache
              })
            });
            clearTimeout(tid);
            if (resp.ok) {
              report = await resp.json();
              simState.bridgeConnected = true;
              simState.bridgeUrl = baseUrl;
              break;
            } else {
              lastFetchErr = new Error(`HTTP ${resp.status}`);
            }
          } catch (err) {
            lastFetchErr = err;
          }
        }

        if (!report) {
          const meta = parseAndCompileInoInBrowser(fw.filename, fw.board_id || simState.activeBoardId, code);
          report = Object.assign({}, meta, {
            status: "error",
            errors: [{
              line: 1,
              message: `Arduino CLI bridge not reachable (${lastFetchErr ? lastFetchErr.message : "offline"}). Start SimIDE via start_simide.command (macOS) or start_simide.bat (Windows 11).`,
              code: ""
            }],
            compiler_output: `❌ Arduino CLI engine not reachable.\nStart SimIDE via the desktop launcher (start_simide.command / start_simide.bat) so that endpoint /sim/compile (port 5055) is active.`
          });
        }

        simState.lastCompileReport = report;
        if (outBox) outBox.textContent = report.compiler_output || "";
        document.getElementById("lblFlashUsage").textContent = `${report.flash_used?.toLocaleString() || 0} B (${report.flash_pct || 0}%)`;
        document.getElementById("lblRamUsage").textContent = `${report.ram_used?.toLocaleString() || 0} B (${report.ram_pct || 0}%)`;
        document.getElementById("lblExtractedPinCount").textContent = `${(report.extracted_pins || []).length} pin`;

        if (!(simState.compileErrorLines instanceof Map)) {
          simState.compileErrorLines = new Map();
        }
        simState.compileErrorLines.clear();

        if (report.status === "success" && (!report.errors || report.errors.length === 0)) {
          simState.firmwareCompileError = false;
          if (typeof syncCodeEditorGutter === "function") syncCodeEditorGutter("codeEditorArea");
          statusBadge.textContent = "✅ ARDUINO CLI PASSED";
          statusBadge.className = "mono font-bold text-emerald-400";
          if (report.dynamic_expected_connections && report.dynamic_expected_connections.length > 0) {
            simState.dynamicInoConnections = report.dynamic_expected_connections;
          }
          if (report.thresholds) {
            const targetNode = simState.activePreset === "mega2" ? simState.mega2 : simState.mega1;
            Object.assign(targetNode, report.thresholds);
          }
          if (report.esp32_qemu_info && SimIdeAvr8Engine && typeof SimIdeAvr8Engine.setEsp32QemuImageInfo === "function") {
            SimIdeAvr8Engine.setEsp32QemuImageInfo(report.esp32_qemu_info);
            appendSerialLog("QEMU_ESP32", `Prepared ESP32 QEMU Flash Image ${report.esp32_qemu_info.bin_filename} (${report.esp32_qemu_info.arch}, -machine ${report.esp32_qemu_info.machine})`, "text-emerald-300");
          }
          if (report.hex_content && SimIdeAvr8Engine && typeof SimIdeAvr8Engine.loadHexFirmware === "function") {
            SimIdeAvr8Engine.loadHexFirmware(
              report.hex_content,
              report.hex_filename || `${fw.filename}.hex`,
              "Arduino CLI"
            );
            appendSerialLog("AVR8JS", `Loaded compiled firmware image ${report.hex_filename || fw.filename + '.hex'} (${report.hex_records_count || 0} Intel HEX records) into ATmega2560 Flash.`, "text-cyan-300");
          } else if (SimIdeAvr8Engine && typeof SimIdeAvr8Engine.updateAvr8TelemetryUi === "function") {
            SimIdeAvr8Engine.updateAvr8TelemetryUi();
          }
          evaluateCircuitVerification();
          syncPlayPauseButtonUi();
          renderSchematicCanvas();
          appendSerialLog("COMPILER", `[Arduino CLI] Compiled ${fw.filename} (${report.fqbn || report.board_id}) SUCCESS -> ${(report.extracted_pins || []).length} pins mapped, Flash ${report.flash_pct}%`, "text-emerald-300");
          if (!options.silentSuccessToast) {
            showToast(`✅ Arduino CLI: ${fw.filename} compiled 100% OK!`, "success");
          }
        } else {
          // INTERLOCK: Immediately STOP hardware simulation when .ino fails Arduino CLI verification!
          simState.firmwareCompileError = true;
          simState.running = false;
          (report.errors || []).forEach(errItem => {
            const ln = parseInt(errItem.line, 10) || 1;
            const prevMsg = simState.compileErrorLines.get(ln);
            simState.compileErrorLines.set(ln, prevMsg ? `${prevMsg} | ${errItem.message}` : (errItem.message || "Compile Error"));
          });
          if (typeof syncCodeEditorGutter === "function") {
            syncCodeEditorGutter("codeEditorArea");
          }
          if (report.errors && report.errors[0] && typeof jumpToCodeEditorLine === "function") {
            jumpToCodeEditorLine(report.errors[0].line || 1, false);
          }
          syncPlayPauseButtonUi();
          renderSchematicWires();

          statusBadge.textContent = `❌ ${report.errors.length} ERROR (ARDUINO CLI)`;
          statusBadge.className = "mono font-bold text-rose-400";

          const ercBadge = document.getElementById("ercSummaryBadge");
          if (ercBadge) {
            const firstErr = report.errors[0] ? `Line ${report.errors[0].line}: ${report.errors[0].message}` : "Compile Error";
            ercBadge.textContent = `🚨 ARDUINO CLI ERROR (${report.errors.length}) — SIM HALTED`;
            ercBadge.title = firstErr;
            ercBadge.className = "px-2 py-0.5 rounded text-[10px] font-bold bg-rose-950/90 text-rose-300 border border-rose-500/80 animate-pulse cursor-pointer";
          }

          appendSerialLog("COMPILER", `⛔ [Arduino CLI] Compilation of ${fw.filename} FAILED (${report.errors.length} error(s)) -> SIMULATION HALTED!`, "text-rose-400");
          showToast(`❌ Arduino CLI compile failed (${report.errors.length} errors). Simulation stopped.`, "error");
          // P124: arduino-cli / board core missing → one-click setup dialog (installs only after the user clicks)
          if (report.toolchain && report.toolchain.action === "setup" && simState.bridgeConnected && typeof simideOfferToolchainSetup === "function") {
            simideOfferToolchainSetup(report.toolchain);
          } else
          // LIB-1 B (P123): offer missing libraries (installed only after the user confirms)
          if (!options.noLibraryOffer && !report.toolchain && simState.bridgeConnected && typeof simideOfferMissingLibraries === "function") {
            simideOfferMissingLibraries(code, report.missing_headers || []);
          }
        }
        return report;
      };

      // P124: one-click toolchain setup — arduino-cli (official release, SHA-256 checked) and/or the board's core.
      window.simideOfferToolchainSetup = simideBind__("simideOfferToolchainSetup", function(tc) {
        if (!tc || tc.action !== "setup") return null;
        document.getElementById("simideToolchainDialog")?.remove();
        const esc = simideEscapeHtml;
        const base = (simState.bridgeUrl || "http://127.0.0.1:5055").replace(/\/$/, "");
        const steps = [];
        if (!tc.cli) steps.push({ key: "cli", label: "arduino-cli (official Arduino compiler)" });
        steps.push({ key: "index", label: `Board index ${tc.core_title || tc.core}` });
        steps.push({ key: "core", label: `Core ${tc.core_title || tc.core} (${tc.core})` });
        const ov = document.createElement("div");
        ov.id = "simideToolchainDialog";
        ov.className = "fixed inset-0 flex items-center justify-center"; ov.style.zIndex = "10000";
        ov.innerHTML = `<div style="width:min(560px,94vw);max-height:86vh;display:flex;flex-direction:column">
          <div style="padding:6px 10px">🛠 Compile Toolchain Incomplete</div>
          <div style="padding:10px;overflow:auto;font-size:12px;color:#cbd5e1">
            <div style="margin-bottom:8px">${esc(tc.message || "")} For board <b>${esc(tc.board_id || "")}</b> SimIDE will install:</div>
            <ol data-tc-steps style="margin:0 0 8px 18px;padding:0;list-style:decimal">${steps.map(st => `<li data-tc-step="${st.key}" style="margin:2px 0"><span data-tc-mark>○</span> ${esc(st.label)}</li>`).join("")}</ol>
            <div style="color:#94a3b8;font-size:11px">Requires internet access and disk space (a core can be several hundred MB). Installed in the same Arduino folder as Arduino IDE. Simulation stays offline. The firmware is recompiled automatically when done.</div>
            <pre data-tc-log class="mono" style="display:none;margin-top:8px;max-height:170px;overflow:auto;background:#0b1220;color:#cbd5e1;padding:6px;font-size:10.5px;white-space:pre-wrap"></pre>
          </div>
          <div style="display:flex;justify-content:flex-end;gap:6px;padding:8px 10px;border-top:1px solid #334155">
            <button data-tc-cancel style="padding:3px 12px;border-radius:3px;border:1px solid #475569;background:#1e293b;color:#e2e8f0">Later</button>
            <button data-tc-install style="padding:3px 12px;border-radius:3px;border:1px solid #0e7490;background:#0e7490;color:#fff">🛠 Install & Recompile</button>
          </div></div>`;
        document.body.appendChild(ov);
        let polling = false;
        const close = () => { polling = false; ov.remove(); };
        ov.querySelector("[data-tc-cancel]").onclick = close;
        ov.addEventListener("keydown", e => { if (e.key === "Escape" && !polling) close(); });
        const mark = (key, sym, color) => { const li = ov.querySelector(`[data-tc-step="${key}"] [data-tc-mark]`); if (li) { li.textContent = sym; li.style.color = color || ""; } };
        ov.querySelector("[data-tc-install]").onclick = async (ev) => {
          const btn = ev.currentTarget, log = ov.querySelector("[data-tc-log]");
          btn.disabled = true; btn.textContent = "⏳ Installing…"; log.style.display = "block";
          ov.querySelector("[data-tc-cancel]").textContent = "Close (Continue in Background)";
          let start = null;
          try {
            const r = await fetch(`${base}/sim/toolchain/setup`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ board_id: tc.board_id }) });
            start = r.ok ? await r.json() : null;
          } catch (_) { start = null; }
          if (!start || !start.job_id) { log.textContent = "❌ " + ((start && start.message) || "Bridge not responding."); btn.disabled = false; btn.textContent = "Retry"; return; }
          polling = true;
          const order = steps.map(s2 => s2.key);
          let job = null;
          while (polling) {
            await new Promise(res => setTimeout(res, 1000));
            try { const r = await fetch(`${base}/sim/toolchain/job`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ job_id: start.job_id }) }); job = r.ok ? await r.json() : null; } catch (_) { job = null; }
            if (!job) continue;
            const cur = order.indexOf(job.step);
            order.forEach((k, i) => { if (i < cur || (job.state === "done" && job.ok)) mark(k, "✓", "#34d399"); else if (i === cur) mark(k, job.state === "done" ? "✗" : "◐", job.state === "done" ? "#f87171" : "#22d3ee"); });
            log.textContent = (job.lines || []).join("\n"); log.scrollTop = log.scrollHeight;
            if (job.state !== "running") break;
          }
          if (!job || !document.body.contains(ov)) {
            if (job && job.ok) await window.verifyActiveInoCode({ silentSuccessToast: false });
            return;
          }
          appendSerialLog("COMPILER", `[Toolchain] ${job.ok ? "ready" : "FAILED"} for ${tc.board_id}: ${job.message || ""}`, job.ok ? "text-emerald-300" : "text-rose-400");
          if (job.ok) {
            showToast("🛠 Compile toolchain installed. Recompiling…", "success");
            close();
            await window.verifyActiveInoCode({ silentSuccessToast: false });
          } else {
            log.textContent += `\n\n❌ ${job.message || "Failed"}`;
            btn.disabled = false; btn.textContent = "Retry";
            ov.querySelector("[data-tc-cancel]").textContent = "Close";
          }
        };
        ov.querySelector("[data-tc-install]").focus();
        return ov;
      });

      // LIB-1 B (P123): dependency dialog — detect libraries the firmware needs, user picks, arduino-cli installs, recompile.
      window.simideOfferMissingLibraries = simideBind__("simideOfferMissingLibraries", async function(code, reportedHeaders, opts = {}) {
        const base = (simState.bridgeUrl || "http://127.0.0.1:5055").replace(/\/$/, "");
        let res = null;
        try {
          const r = await fetch(`${base}/sim/lib/resolve`, { method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ code: code || "", missing_headers: reportedHeaders || [] }) });
          if (r.ok) res = await r.json();
        } catch (_) { res = null; }
        const missing = (res && res.missing) || [];
        if (!missing.length) {
          if (opts.manual) showToast("📚 All libraries used by the firmware are installed.", "success");
          return null;
        }
        document.getElementById("simideLibDialog")?.remove();
        const esc = simideEscapeHtml, escA = simideEscapeAttr;
        const blocked = (res.library_access_blocked || []).map(b => b.path);
        const rows = missing.map((m, i) => {
          const opts2 = (m.candidates || []).map(c => `<option value="${escA(c.name)}" ${c.name === m.suggested ? "selected" : ""}>${esc(c.name)} ${esc(c.version)}${c.author ? " — " + esc(c.author) : ""}</option>`).join("");
          const first = (m.candidates || [])[0];
          return `<tr data-lib-row="${i}" data-header="${escA(m.header)}">
            <td class="mono" style="padding:4px 6px;white-space:nowrap">${esc(m.header)}</td>
            <td style="padding:4px 6px">${(m.candidates || []).length
              ? `<select data-lib-select style="width:100%;background:#0f172a;color:#e2e8f0;border:1px solid #475569;border-radius:3px;font-size:11px;padding:2px">
                   <option value="" ${m.suggested ? "" : "selected"}>— Skip —</option>${opts2}</select>
                 <div data-lib-desc style="color:#94a3b8;font-size:10.5px;margin-top:2px">${esc((m.candidates.find(c => c.name === m.suggested) || first || {}).sentence || "")}</div>`
              : `<span style="color:#fbbf24">No candidate in Library Manager. Install it manually.</span>`}</td></tr>`;
        }).join("");
        const ov = document.createElement("div");
        ov.id = "simideLibDialog";
        ov.className = "fixed inset-0 flex items-center justify-center"; ov.style.zIndex = "10000";
        ov.innerHTML = `<div style="width:min(620px,94vw);max-height:86vh;display:flex;flex-direction:column">
          <div style="padding:6px 10px">📚 Missing Firmware Libraries</div>
          <div style="padding:10px;overflow:auto;font-size:12px">
            ${blocked.length ? `<div style="color:#fbbf24;margin-bottom:8px">⚠️ Library folder not readable: ${esc(blocked.join(", "))}. Grant Full Disk Access first; the library may already be installed.</div>` : ""}
            <div style="color:#cbd5e1;margin-bottom:8px">The firmware uses the following headers, but no providing library was found. Select the libraries to install (guessed from the header name; verify first). Installation uses <span class="mono">arduino-cli lib install</span> including dependencies (newest release; the library index is refreshed first) and requires internet access; simulation stays offline.</div>
            <table style="width:100%;border-collapse:collapse"><thead><tr style="color:#94a3b8;font-size:11px;text-align:left"><th style="padding:2px 6px">Header</th><th style="padding:2px 6px">Library</th></tr></thead><tbody>${rows}</tbody></table>
            <pre data-lib-log class="mono" style="display:none;margin-top:8px;max-height:160px;overflow:auto;background:#0b1220;color:#cbd5e1;padding:6px;font-size:10.5px;white-space:pre-wrap"></pre>
          </div>
          <div style="display:flex;justify-content:flex-end;gap:6px;padding:8px 10px;border-top:1px solid #334155">
            <button data-lib-cancel style="padding:3px 12px;border-radius:3px;border:1px solid #475569;background:#1e293b;color:#e2e8f0">Cancel</button>
            <button data-lib-install style="padding:3px 12px;border-radius:3px;border:1px solid #0e7490;background:#0e7490;color:#fff">Install & Recompile</button>
          </div></div>`;
        document.body.appendChild(ov);
        const close = () => ov.remove();
        ov.querySelector("[data-lib-cancel]").onclick = close;
        ov.addEventListener("keydown", e => { if (e.key === "Escape") close(); });
        ov.querySelectorAll("[data-lib-row]").forEach(tr => {
          const sel = tr.querySelector("[data-lib-select]");
          const m = missing[+tr.dataset.libRow];
          if (sel) sel.onchange = () => { const c = (m.candidates || []).find(x => x.name === sel.value); tr.querySelector("[data-lib-desc]").textContent = c ? c.sentence : ""; };
        });
        ov.querySelector("[data-lib-install]").onclick = async (ev) => {
          const picks = Array.from(ov.querySelectorAll("[data-lib-row]")).map(tr => ({ header: tr.dataset.header, name: tr.querySelector("[data-lib-select]")?.value || "" })).filter(p => p.name);
          if (!picks.length) { showToast("No library selected. Select at least one library, or click Cancel.", "warning"); return; }
          const btn = ev.currentTarget, log = ov.querySelector("[data-lib-log]");
          btn.disabled = true; btn.textContent = "⏳ Menginstal…"; log.style.display = "block";
          log.textContent = "arduino-cli lib update-index\n" + picks.map(p => `arduino-cli lib install "${p.name}"`).join("\n") + "\n";
          let out = null;
          try {
            const r = await fetch(`${base}/sim/lib/install`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ libraries: picks }) });
            out = r.ok ? await r.json() : null;
          } catch (_) { out = null; }
          const results = (out && out.results) || [];
          log.textContent += results.map(x => `${x.ok ? "✅" : "❌"} ${x.name}\n${x.output || ""}`).join("\n\n") || "❌ Bridge not responding.";
          // P187: index refresh + update check after install
          if (out && out.index) log.textContent += `\n⚠️ ${out.index}`;
          ((out && out.upgraded) || []).forEach(u => { log.textContent += `\n${u.ok ? "⬆️" : "❌"} ${u.name} ${u.installed} → ${u.latest}`; });
          const upd = (out && out.updates_available) || [];
          if (results.some(x => x.ok)) log.textContent += upd.length ? `\nℹ️ Updates available for other libraries: ${upd.map(u => `${u.name} ${u.installed} → ${u.latest}`).join(", ")}` : "\n✅ Installed libraries are the newest release.";
          if (results.some(x => x.ok)) appendSerialLog("COMPILER", `[Library] ${log.textContent.split("\n").filter(l => /^(⬆️|ℹ️|⚠️|✅ Installed)/.test(l)).join(" · ")}`, "text-sky-300");
          appendSerialLog("COMPILER", `[Library] ${results.map(x => (x.ok ? "installed " : "FAILED ") + x.name).join(", ") || "install failed"}`, results.length && results.every(x => x.ok) ? "text-emerald-300" : "text-rose-400");
          if (results.some(x => x.ok)) {
            showToast("📚 Libraries installed. Recompiling…", "success");
            close();
            await window.verifyActiveInoCode({ silentSuccessToast: false });
          } else {
            btn.disabled = false; btn.textContent = "Retry";
          }
        };
        ov.querySelector("[data-lib-install]").focus();
        return missing;
      });

      document.getElementById("btnCheckInoLibraries")?.addEventListener("click", () => {
        simideOpenLibraryManager();
      });

      // LIB-2 (P125): Library Manager — installed libraries, who uses them, remove the ones not needed (after confirmation).
      window.simideOpenLibraryManager = simideBind__("simideOpenLibraryManager", async function() {
        const base = (simState.bridgeUrl || "http://127.0.0.1:5055").replace(/\/$/, "");
        const esc = simideEscapeHtml, escA = simideEscapeAttr;
        const firmware = {};
        Object.values(simState.firmwareFiles || {}).forEach(fw => { if (fw && fw.filename && typeof fw.code === "string") firmware[fw.filename] = fw.code; });
        const activeKey = document.getElementById("codeFileSelect")?.value;
        const activeFw = (simState.firmwareFiles || {})[activeKey];
        const editorCode = document.getElementById("codeEditorArea")?.value || "";
        if (activeFw && activeFw.filename) firmware[activeFw.filename] = editorCode;
        else if (editorCode) firmware["(editor)"] = editorCode;
        document.getElementById("simideLibManager")?.remove();
        const ov = document.createElement("div");
        ov.id = "simideLibManager";
        ov.className = "fixed inset-0 flex items-center justify-center"; ov.style.zIndex = "10000";
        ov.innerHTML = `<div style="width:min(760px,95vw);max-height:88vh;display:flex;flex-direction:column">
          <div style="padding:6px 10px">📚 Library Manager</div>
          <div data-lm-body style="padding:10px;overflow:auto;font-size:12px;color:#cbd5e1;min-height:120px">⏳ Reading installed libraries…</div>
          <div data-lm-foot style="display:flex;align-items:center;gap:6px;padding:8px 10px;border-top:1px solid #334155">
            <button data-lm-missing style="padding:3px 10px;border-radius:3px;border:1px solid #475569;background:#1e293b;color:#e2e8f0">🔍 Check Missing Libraries</button>
            <button data-lm-pick-unused style="padding:3px 10px;border-radius:3px;border:1px solid #475569;background:#1e293b;color:#e2e8f0">Select Unused</button>
            <span style="flex:1"></span>
            <button data-lm-close style="padding:3px 12px;border-radius:3px;border:1px solid #475569;background:#1e293b;color:#e2e8f0">Close</button>
            <button data-lm-delete disabled style="padding:3px 12px;border-radius:3px;border:1px solid #9f1239;background:#9f1239;color:#fff;opacity:.5">🗑 Delete Selected</button>
          </div></div>`;
        document.body.appendChild(ov);
        const body = ov.querySelector("[data-lm-body]"), delBtn = ov.querySelector("[data-lm-delete]");
        const close = () => ov.remove();
        ov.querySelector("[data-lm-close]").onclick = close;
        ov.addEventListener("keydown", e => { if (e.key === "Escape") close(); });
        ov.querySelector("[data-lm-missing]").onclick = () => { close(); simideOfferMissingLibraries(editorCode, [], { manual: true }); };
        let libs = [];
        const selected = () => Array.from(body.querySelectorAll("[data-lm-check]:checked")).map(c => c.value);
        const syncDel = () => { const n = selected().length; delBtn.disabled = !n; delBtn.style.opacity = n ? "1" : ".5"; delBtn.textContent = n ? `🗑 Delete Selected (${n})` : "🗑 Delete Selected"; };
        const statusOf = l => l.used_by.length ? { t: "Used by: " + l.used_by.join(", "), c: "#34d399", used: true }
          : (l.used_via && l.used_via.length) ? { t: "Required by " + l.used_via.join(", ") + " (used by firmware)", c: "#34d399", used: true }
          : l.required_by.length ? { t: "Dependency of " + l.required_by.join(", "), c: "#fbbf24", used: false, dep: true }
          : { t: "Not used by this project's firmware", c: "#94a3b8", used: false };
        const render = (data) => {
          libs = (data && data.libraries) || [];
          if (!data || data.status !== "ok") { body.innerHTML = `<div style="color:#f87171">❌ ${esc((data && data.message) || "Bridge not responding.")}</div>`; return; }
          const scanned = (data.firmware_scanned || []).join(", ") || "—";
          body.innerHTML = `<div style="color:#94a3b8;margin-bottom:6px">${libs.length} libraries in the Arduino library folder (shared with Arduino IDE). "Used" status checked against firmware: <span class="mono">${esc(scanned)}</span>. Libraries bundled with the board core are not shown and cannot be deleted here.</div>
            <table style="width:100%;border-collapse:collapse"><thead><tr style="color:#94a3b8;font-size:11px;text-align:left;border-bottom:1px solid #334155">
              <th style="padding:3px 4px;width:22px"></th><th style="padding:3px 6px">Library</th><th style="padding:3px 6px">Version</th><th style="padding:3px 6px">Header</th><th style="padding:3px 6px">Status</th></tr></thead>
            <tbody>${libs.map(l => { const st = statusOf(l); return `<tr data-lm-row="${escA(l.name)}" style="border-bottom:1px solid #1e293b" title="${escA(l.sentence || "")}">
              <td style="padding:3px 4px"><input type="checkbox" data-lm-check value="${escA(l.name)}" data-lm-used="${st.used ? 1 : 0}" data-lm-dep="${st.dep ? 1 : 0}"></td>
              <td style="padding:3px 6px">${esc(l.name)}</td><td class="mono" style="padding:3px 6px">${esc(l.version)}</td>
              <td class="mono" style="padding:3px 6px;font-size:10.5px;color:#94a3b8">${esc((l.headers || []).join(", "))}</td>
              <td style="padding:3px 6px;color:${st.c}">${esc(st.t)}</td></tr>`; }).join("") || `<tr><td colspan="5" style="padding:8px;color:#94a3b8">No libraries in the user folder.</td></tr>`}</tbody></table>`;
          body.querySelectorAll("[data-lm-check]").forEach(c => c.onchange = syncDel);
          syncDel();
        };
        const load = async () => {
          let data = null;
          try { const r = await fetch(`${base}/sim/lib/list`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ firmware }) }); data = r.ok ? await r.json() : null; } catch (_) { data = null; }
          render(data);
        };
        ov.querySelector("[data-lm-pick-unused]").onclick = () => {
          body.querySelectorAll("[data-lm-check]").forEach(c => { c.checked = c.dataset.lmUsed !== "1" && c.dataset.lmDep !== "1"; });
          syncDel();
        };
        delBtn.onclick = async () => {
          const names = selected();
          if (!names.length) return;
          const risky = names.filter(n => { const c = body.querySelector(`[data-lm-check][value="${CSS.escape(n)}"]`); return c && (c.dataset.lmUsed === "1" || c.dataset.lmDep === "1"); });
          const conf = document.createElement("div");
          conf.setAttribute("data-lm-confirm", "");
          conf.style.cssText = "margin-top:10px;padding:8px;border:1px solid #9f1239;border-radius:3px;background:#1f1115";
          conf.innerHTML = `<div style="color:#fecaca;margin-bottom:6px">Delete ${names.length} libraries permanently from the Arduino library folder: <b>${esc(names.join(", "))}</b>? The library folders are removed. This cannot be undone (reinstall via 🔍 Check Missing Libraries). Arduino IDE also uses this folder.</div>
            ${risky.length ? `<div style="color:#fbbf24;margin-bottom:6px">⚠️ Still used by firmware / other libraries: ${esc(risky.join(", "))}. Compile will fail until reinstalled.</div>` : ""}
            <div style="display:flex;justify-content:flex-end;gap:6px"><button data-lm-no style="padding:3px 12px;border-radius:3px;border:1px solid #475569;background:#1e293b;color:#e2e8f0">Cancel</button>
            <button data-lm-yes style="padding:3px 12px;border-radius:3px;border:1px solid #9f1239;background:#9f1239;color:#fff">Delete Permanently</button></div>`;
          body.querySelector("[data-lm-confirm]")?.remove();
          body.appendChild(conf);
          conf.scrollIntoView({ block: "nearest" });
          conf.querySelector("[data-lm-no]").onclick = () => conf.remove();
          conf.querySelector("[data-lm-yes]").onclick = async (ev) => {
            ev.currentTarget.disabled = true; ev.currentTarget.textContent = "⏳ Deleting…";
            let out = null;
            try { const r = await fetch(`${base}/sim/lib/uninstall`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ names }) }); out = r.ok ? await r.json() : null; } catch (_) { out = null; }
            const res = (out && out.results) || [];
            const okN = res.filter(x => x.ok).map(x => x.name), bad = res.filter(x => !x.ok);
            appendSerialLog("COMPILER", `[Library] removed: ${okN.join(", ") || "-"}${bad.length ? " | FAILED: " + bad.map(x => x.name).join(", ") : ""}`, bad.length ? "text-rose-400" : "text-emerald-300");
            showToast(bad.length ? `❌ Delete failed: ${bad.map(x => x.name).join(", ")}` : `🗑 ${okN.length} libraries deleted`, bad.length ? "error" : "success");
            await load();
          };
        };
        await load();
        return ov;
      });

      document.getElementById("btnCompileIno").addEventListener("click", async () => {
        // P131: the explicit Verify / Compile command always rebuilds (Start Simulation reuses the project's compile status)
        await window.verifyActiveInoCode({ silentSuccessToast: false, force: true });
      });

      // Wire Create Sub-Assembly Modal events
      document.getElementById("inputNewSubTitle")?.addEventListener("input", (e) => {
        const slug = (e.target.value || "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "") || "custom_panel";
        const fnInp = document.getElementById("inputNewSubFilename");
        if (fnInp) fnInp.value = `sub_${slug}.json`;
      });
      document.getElementById("btnCloseCreateSubModal")?.addEventListener("click", () => closeCreateSubAssemblyModal());
      document.getElementById("btnCancelCreateSubModal")?.addEventListener("click", () => closeCreateSubAssemblyModal());
      document.getElementById("btnConfirmCreateSubModal")?.addEventListener("click", () => createNewCustomSubAssembly());

      document.getElementById("btnImportDiagramTab").addEventListener("click", () => {
        document.getElementById("inputImportDiagramTab").click();
      });
      document.getElementById("inputImportDiagramTab").addEventListener("change", async (e) => {
        const f = e.target.files?.[0];
        if (!f) return;
        const text = await f.text();
        document.getElementById("diagramJsonArea").value = text;
        applyDiagramJsonStringToSchematic(text);
        simState.snapshotBaseline = JSON.parse(JSON.stringify(currentSchematic));
        showToast(`📐 Imported schematic ${f.name} & saved as Baseline Snapshot!`, "success");
      });

      
      // Direct Tab 3 buttons for importing Dashboard (.py) and Config (.json)
      document.getElementById("btnTabImportDashPy")?.addEventListener("click", () => {
        document.getElementById("inputTabDashPy").click();
      });
      document.getElementById("inputTabDashPy")?.addEventListener("change", async (e) => {
        const f = e.target.files?.[0];
        if (!f) return;
        const content = await f.text();
        simState.pendingDashPy = { name: f.name, content };
        const statusLbl = document.getElementById("tabDashStatusLabel");
        statusLbl.textContent = `⏳ Loading & starting ${f.name}...`;
        try {
          const resp = await fetch(`${simState.bridgeUrl}/sim/project/load`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ dashboard_py_name: f.name, dashboard_py_content: content })
          });
          if (resp.ok) {
            const resData = await resp.json();
            if (resData.loaded?.dashboard_url) {
              simState.dashboardUrl = resData.loaded.dashboard_url;
              updateDashLinkUi(simState.dashboardUrl);
            }
            statusLbl.textContent = `✅ Python Dashboard active: ${f.name} -> ${simState.dashboardUrl}/dashboard`;
            statusLbl.className = "text-[11px] text-emerald-300 mono font-semibold";
            appendSerialLog("PROJECT", `🐍 Python Dashboard '${f.name}' imported & running at ${simState.dashboardUrl}`, "text-emerald-300");
            showToast(`🐍 ${f.name} imported & running at ${simState.dashboardUrl}!`, "success");
          } else {
            throw new Error("HTTP " + resp.status);
          }
        } catch (err) {
          statusLbl.textContent = `ℹ️ Selected ${f.name} (${content.length.toLocaleString()} bytes). Run start_simide.bat/command to launch the local Flask server.`;
          showToast(`🐍 ${f.name} staged (Ensure simide_bridge.py is running to host the Flask server)`, "info");
        }
      });

      document.getElementById("btnTabImportConfigJson")?.addEventListener("click", () => {
        document.getElementById("inputTabConfigJson").click();
      });
      document.getElementById("inputTabConfigJson")?.addEventListener("change", async (e) => {
        const f = e.target.files?.[0];
        if (!f) return;
        const content = await f.text();
        simState.pendingConfigJson = { name: f.name, content };
        const statusLbl = document.getElementById("tabDashStatusLabel");
        try {
          JSON.parse(content);
        } catch (err) {
          showToast(`❌ ${f.name} is not valid JSON: ${err.message}`, "error");
          return;
        }
        try {
          const resp = await fetch(`${simState.bridgeUrl}/sim/project/load`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ config_json_name: f.name, config_json_content: content })
          });
          if (resp.ok) {
            statusLbl.textContent = `✅ Configuration '${f.name}' imported & applied to workspace.`;
            statusLbl.className = "text-[11px] text-emerald-300 mono font-semibold";
            appendSerialLog("PROJECT", `⚙️ Configuration '${f.name}' imported.`, "text-cyan-300");
            showToast(`⚙️ Configuration ${f.name} imported!`, "success");
            return;
          }
        } catch (err) {}
        statusLbl.textContent = `✅ Configuration '${f.name}' (${content.length.toLocaleString()} bytes) loaded.`;
        showToast(`⚙️ Configuration ${f.name} loaded!`, "success");
      });

      async function startPythonDashboardNow(openTabAfter = true) {
        const btnTop = document.getElementById("btnStartPythonDashboardTop");
        const btnTab = document.getElementById("btnStartPythonDashboardTab");
        const statusLbl = document.getElementById("tabDashStatusLabel");
        if (btnTop) btnTop.textContent = "⏳ Starting Dashboard...";
        if (btnTab) btnTab.textContent = "⏳ Starting Python Dashboard...";

        try {
          const startBody = { port: 5050 };
          if (simState.pendingDashPy) {
            startBody.dashboard_py_name = simState.pendingDashPy.name;
            startBody.dashboard_py_content = simState.pendingDashPy.content;
          }
          if (simState.pendingConfigJson) {
            startBody.config_json_name = simState.pendingConfigJson.name;
            startBody.config_json_content = simState.pendingConfigJson.content;
          }
          const resp = await fetch(`${simState.bridgeUrl}/sim/dashboard/start`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(startBody)
          });
          const data = await resp.json().catch(() => ({}));
          if (resp.ok && data.dashboard_running) {
            simState.dashboardUrl = data.dashboard_url || "http://127.0.0.1:5050";
            updateDashLinkUi(simState.dashboardUrl);
            if (btnTop) {
              btnTop.textContent = "🟢 Dashboard Active (Port 5050)";
              btnTop.className = "px-3 py-1 rounded bg-emerald-500 text-slate-950 font-bold transition flex items-center gap-1 shadow";
            }
            if (btnTab) {
              btnTab.textContent = "🟢 Python Dashboard ON (Open Port 5050 ↗)";
            }
            if (statusLbl) {
              statusLbl.textContent = `✅ ${data.message || ('Python Dashboard running at ' + simState.dashboardUrl + '/dashboard')}`;
              statusLbl.className = "text-[11px] text-emerald-300 mono font-semibold";
            }
            appendSerialLog("DASHBOARD", `🟢 Python Dashboard server active at ${simState.dashboardUrl}/dashboard`, "text-emerald-300");
            showToast(`✅ Python Dashboard active at ${simState.dashboardUrl}/dashboard (PIN: 1029)`, "success");
            if (openTabAfter) {
              window.open(`${simState.dashboardUrl}/dashboard`, "_blank");
            }
          } else {
            if (btnTop) btnTop.textContent = "▶️ Start Python Dashboard";
            if (btnTab) btnTab.textContent = "▶️ Start Python Dashboard (Port 5050)";
            // Jika file .py belum dipilih, buka dialog pemilihan file .py!
            showToast(data.message || "Please select a Python Dashboard (.py) file first", "warn");
            simState.projectTree.sidebar_open = true; applySidebarVisibility(); handleTreeSelectFile("", "dashboard_py", ".py");
          }
        } catch (err) {
          if (btnTop) btnTop.textContent = "▶️ Start Python Dashboard";
          if (btnTab) btnTab.textContent = "▶️ Start Python Dashboard (Port 5050)";
          showToast("⚠️ Ensure start_simide.bat or start_simide.command is running on your machine!", "error");
        }
      }

      document.getElementById("btnStartPythonDashboardTop")?.addEventListener("click", () => startPythonDashboardNow(true));
      document.getElementById("btnStartPythonDashboardTab")?.addEventListener("click", () => startPythonDashboardNow(true));


      // P143 MOD-4: the rest of this DOMContentLoaded handler lives in src/05b (project tree) and src/05c
      // (server workspace + dashboard); they run here, in the original order.
      // P144 MOD-6: shared-name contract. Each part declares what it provides and what it uses from the other
      // parts; QA S5.18 checks the lists against the code and simide05.verify() checks them at load.
      const simide05 = window.simide05Shared = simideBind__("simide05Shared", {
        providedBy: {}, usedBy: {},
        provide(file, names) { this.providedBy[file] = Object.keys(names); Object.assign(this, names); },
        uses(file, list) { this.usedBy[file] = list.slice(); },
        verify() {
          const missing = [];
          Object.keys(this.usedBy).forEach((f) => this.usedBy[f].forEach((n) => { if (typeof this[n] !== "function") missing.push(f + ":" + n); }));
          if (missing.length) console.error("[simide05Shared] used but not provided: " + missing.join(", "));
          return missing;
        }
      });
      simide05.uses("05", ["applySidebarVisibility", "loadNodeIntoWorkspace"]);
      simide05.provide("05", {
        escH, escA, jsArgA, startPythonDashboardNow,
        // src/05c re-points startPythonDashboardNow (legacy redirect); this keeps every part on the same function.
        // eslint-disable-next-line no-func-assign -- the one sanctioned re-point (see comment above)
        setStartPythonDashboardNow: (f) => { startPythonDashboardNow = f; simide05.startPythonDashboardNow = f; }
      });
      function applySidebarVisibility(...a) { return simide05.applySidebarVisibility(...a); }
      function loadNodeIntoWorkspace(...a) { return simide05.loadNodeIntoWorkspace(...a); }
      window.simide05InitProjectTree();
      window.simide05InitServerWorkspace();
      simide05.verify();
    });


// ============================================================================
// EXTERNAL PROJECT FOLDER MANAGER (EPLAN STYLE — Paket A-PROJ) & HELP DOCS
// ============================================================================
(function () {
  var _pmState = {
    active_project_dir: "",
    active_project_name: "SimIDE Projects (default)",
    is_external: false,
    is_default: true,
    layout: "flat",
    default_project_dir: "",
    home_dir: "",
    recent_projects: [],
    available_templates: [],
    browseTargetId: "",
    browseCurrent: "",
    browseParent: ""
  };

  function _escH(v) {
    return typeof simideEscapeHtml === "function" ? simideEscapeHtml(v) : String(v || "").replace(/[&<>"]/g, "");
  }
  function _escA(v) {
    return typeof simideEscapeAttr === "function" ? simideEscapeAttr(v) : String(v || "").replace(/[&<>"']/g, "");
  }
  function _bridgeBase() {
    return (typeof simState !== "undefined" && simState.bridgeUrl) ? simState.bridgeUrl : location.origin;
  }

  async function refreshProjectWorkspaceMeta() {
    try {
      var r = await fetch(_bridgeBase() + "/sim/project/workspace");
      if (!r.ok) return null;
      var d = await r.json();
      if (!d || d.status !== "ok") return null;
      _pmState.active_project_dir = d.active_project_dir || "";
      _pmState.active_project_name = d.active_project_name || "SimIDE Projects (default)";
      _pmState.project_file = d.project_file || "";
      _pmState.is_external = !!d.is_external;
      _pmState.is_default = !!d.is_default;
      _pmState.layout = d.layout || "flat";
      _pmState.default_project_dir = d.default_project_dir || "";
      _pmState.home_dir = d.home_dir || "";
      _pmState.recent_projects = Array.isArray(d.recent_projects) ? d.recent_projects : [];
      _pmState.available_templates = Array.isArray(d.available_templates) ? d.available_templates : [];
      var hdrLbl = document.getElementById("hdrActiveProjectName");
      if (hdrLbl) hdrLbl.textContent = _pmState.active_project_name;
      renderProjectManagerUi();
      return d;
    } catch (e) {
      return null;
    }
  }

  function renderProjectManagerUi() {
    var nameEl = document.getElementById("pmActiveProjectName");
    var pathEl = document.getElementById("pmActiveProjectPath");
    var badgeEl = document.getElementById("pmActiveProjectBadge");
    if (nameEl) nameEl.textContent = _pmState.active_project_name || "SimIDE Projects (default)";
    if (pathEl) pathEl.textContent = _pmState.project_file || _pmState.active_project_dir || "-";
    if (badgeEl) {
      // Request 51: a project folder holds only the user's files; the default one is <SimIDE>/projects
      badgeEl.textContent = (_pmState.is_default ? "Default" : (_pmState.is_external ? "External Folder" : "Project Folder")) +
        (_pmState.layout === "nested" ? " · old layout" : "");
      badgeEl.className = _pmState.is_external
        ? "px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[10px] mono"
        : "px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 text-[10px] mono";
    }
    var parentInput = document.getElementById("pmNewProjParent");
    if (parentInput && !parentInput.value && _pmState.home_dir) {
      parentInput.value = _pmState.home_dir;
    }
    var tplSel = document.getElementById("pmNewProjTemplate");
    if (tplSel && _pmState.available_templates.length) {
      var prev = tplSel.value;
      tplSel.innerHTML = _pmState.available_templates.map(function (t) {
        return '<option value="' + _escA(t.id) + '">' + _escH(t.name) + "</option>";
      }).join("");
      if (prev && _pmState.available_templates.some(function (t) { return t.id === prev; })) tplSel.value = prev;
    }
    var recentHost = document.getElementById("pmRecentList");
    if (recentHost) {
      // The default project folder is always offered first (Request 51)
      var recentList = _pmState.recent_projects.slice();
      if (_pmState.default_project_dir && !recentList.some(function (it) { return it.path === _pmState.default_project_dir; })) {
        recentList.unshift({ path: _pmState.default_project_dir, name: "SimIDE Projects (default)" });
      }
      if (!recentList.length) {
        recentHost.innerHTML = '<div class="text-slate-500 italic p-3 bg-slate-950 border border-slate-800 rounded-lg">No recent projects. Use the <strong>New Project</strong> or <strong>Open Folder</strong> tab to select a project folder.</div>';
      } else {
        recentHost.innerHTML = recentList.map(function (it) {
          var isCur = it.path === _pmState.active_project_dir;
          var btn = isCur
            ? '<span class="px-2 py-1 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">Active</span>'
            : '<button type="button" data-pm-open="' + _escA(it.project_file || it.path) + '" onclick="window.simidePmOpenFolder(this.dataset.pmOpen)" class="px-2.5 py-1 rounded bg-cyan-600/80 hover:bg-cyan-500 text-white font-semibold text-[11px] cursor-pointer">Open</button>';
          return '<div class="flex items-center justify-between gap-2 p-2.5 bg-slate-950 border border-slate-800 rounded-lg">' +
            '<div class="min-w-0"><div class="font-semibold text-slate-100 truncate">' + _escH(it.name) + '</div>' +
            '<div class="mono text-[10px] text-slate-400 truncate" title="' + _escA(it.project_file || it.path) + '">' + _escH(it.project_file || it.path) + '</div></div>' + btn + '</div>';
        }).join("");
      }
    }
  }

  window.simideRefreshProjectWorkspaceMeta = refreshProjectWorkspaceMeta;

  window.simideOpenProjectManager = simideBind__("simideOpenProjectManager", async function (initialTab) {
    var modal = document.getElementById("projectManagerModal");
    if (!modal) return;
    modal.classList.remove("hidden");
    modal.classList.add("flex");
    var st = document.getElementById("pmStatusMsg");
    if (st) st.textContent = "";
    if (initialTab) simideSwitchPmTab(initialTab);
    await refreshProjectWorkspaceMeta();
  });

  window.simideCloseProjectManager = function () {
    var modal = document.getElementById("projectManagerModal");
    if (!modal) return;
    modal.classList.add("hidden");
    modal.classList.remove("flex");
    var fb = document.getElementById("pmFsBrowserBox");
    if (fb) fb.classList.add("hidden");
  };

  window.simideSwitchPmTab = simideBind__("simideSwitchPmTab", function (tab) {
    ["recent", "new", "open"].forEach(function (t) {
      var p = document.getElementById("pmPane-" + t);
      if (p) p.classList.toggle("hidden", t !== tab);
    });
    document.querySelectorAll(".pm-tab-btn").forEach(function (b) {
      var active = b.getAttribute("data-pm-tab") === tab;
      b.className = active
        ? "pm-tab-btn px-3 py-1.5 rounded-lg bg-cyan-500/20 text-cyan-200 border border-cyan-500/40 font-semibold cursor-pointer"
        : "pm-tab-btn px-3 py-1.5 rounded-lg text-slate-300 hover:bg-slate-800 border border-transparent cursor-pointer";
    });
  });

  window.simidePmPickFolder = simideBind__("simidePmPickFolder", async function (targetInputId) {
    var inp = document.getElementById(targetInputId);
    var startDir = (inp && inp.value.trim()) || _pmState.home_dir || "";
    if (window.pywebview && window.pywebview.api && typeof window.pywebview.api.pick_project_folder === "function") {
      try {
        var r = await window.pywebview.api.pick_project_folder(startDir);
        if (r && r.ok && !r.cancelled && r.folder_path && inp) {
          inp.value = r.folder_path;
          return;
        }
      } catch (e) {}
    }
    // P127: native OS folder dialog (Finder / Windows Explorer) through the local bridge; in-app browser only as fallback
    try {
      var st = document.getElementById("pmStatusMsg");
      if (st) st.textContent = "Select a folder in the system dialog\u2026";
      var pr = await fetch(_bridgeBase() + "/sim/fs/pick_folder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ start_dir: startDir, prompt: targetInputId === "pmOpenProjPath" ? "Select the SimIDE project folder" : "Select the parent folder for the new project" })
      });
      var pd = await pr.json();
      if (st) st.textContent = "";
      if (pd && pd.status === "success" && pd.path) { if (inp) inp.value = pd.path; return; }
      if (pd && pd.status === "cancelled") return;
    } catch (e) {}
    _pmState.browseTargetId = targetInputId;
    var box = document.getElementById("pmFsBrowserBox");
    if (box) box.classList.remove("hidden");
    await simidePmBrowseDir(startDir);
  });

  // PROJ-FILE-1 (P129): open a project by its .sim file — native OS file dialog, in-app folder browser as fallback
  window.simidePmPickProjectFile = async function (targetInputId) {
    var inp = document.getElementById(targetInputId);
    var st = document.getElementById("pmStatusMsg");
    var startDir = (inp && inp.value.trim()) || _pmState.active_project_dir || _pmState.home_dir || "";
    try {
      if (st) st.textContent = "Select a project file (.sim) in the system dialog\u2026";
      var pr = await fetch(_bridgeBase() + "/sim/fs/pick_project_file", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ start_dir: startDir, prompt: "Open SimIDE project file (.sim)" })
      });
      var pd = await pr.json();
      if (st) st.textContent = "";
      if (pd && pd.status === "success" && pd.path) {
        if (inp) inp.value = pd.path;
        return simidePmOpenFolder(pd.path);
      }
      if (pd && pd.status === "cancelled") return;
    } catch (e) {}
    return simidePmPickFolder(targetInputId);
  };

  // File association (P129): a .sim double-clicked in Finder / Explorer is queued by the OS handler;
  // the bridge switches to it here and the workspace reloads.
  async function simidePollOpenRequest() {
    try {
      var r = await fetch(_bridgeBase() + "/sim/project/open_request", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
      var d = await r.json();
      if (d && d.status === "success") { location.reload(); return; }
      if (d && d.status === "error" && typeof showToast === "function") showToast("Cannot open project file: " + (d.message || ""), "error");
    } catch (e) {}
  }
  window.simidePollOpenRequest = simidePollOpenRequest;
  window.addEventListener("DOMContentLoaded", function () {
    setTimeout(simidePollOpenRequest, 600);
    setInterval(simidePollOpenRequest, 2000);
  });

  window.simidePmBrowseDir = simideBind__("simidePmBrowseDir", async function (dirPath) {
    var listEl = document.getElementById("pmFsDirList");
    var curEl = document.getElementById("pmFsCurrentPath");
    try {
      var r = await fetch(_bridgeBase() + "/sim/project/browse_fs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: dirPath || "" })
      });
      var d = await r.json();
      if (!r.ok || d.status !== "ok") return;
      _pmState.browseCurrent = d.current_path || "";
      _pmState.browseParent = d.parent_path || "";
      if (curEl) curEl.textContent = _pmState.browseCurrent;
      if (listEl) {
        var dirs = Array.isArray(d.dirs) ? d.dirs : [];
        if (!dirs.length) {
          listEl.innerHTML = '<div class="text-slate-500 italic p-2">(no subfolders)</div>';
        } else {
          listEl.innerHTML = dirs.map(function (it) {
            var icon = it.is_simide_project ? "📘" : "📁";
            return '<button type="button" data-dir-path="' + _escA(it.path) + '" onclick="window.simidePmBrowseDir(this.dataset.dirPath)" class="text-left px-2 py-1 rounded hover:bg-slate-800 text-slate-200 truncate cursor-pointer text-[11px]">' + icon + " " + _escH(it.name) + "</button>";
          }).join("");
        }
      }
    } catch (e) {}
  });

  window.simidePmBrowseUp = function () {
    if (_pmState.browseParent) simidePmBrowseDir(_pmState.browseParent);
  };

  window.simidePmSelectBrowsedDir = function () {
    var inp = document.getElementById(_pmState.browseTargetId);
    if (inp && _pmState.browseCurrent) inp.value = _pmState.browseCurrent;
    var box = document.getElementById("pmFsBrowserBox");
    if (box) box.classList.add("hidden");
  };

  window.simidePmOpenFolder = simideBind__("simidePmOpenFolder", async function (folderPath) {
    var st = document.getElementById("pmStatusMsg");
    if (!folderPath || !String(folderPath).trim()) {
      if (st) st.textContent = "Enter the project file (.sim) or project folder path first.";
      return;
    }
    if (st) st.textContent = "Opening project\u2026 reading project files (a cloud folder that is not available offline can take longer the first time).";
    try {
      var r = await fetch(_bridgeBase() + "/sim/project/open", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: String(folderPath).trim() })
      });
      var d = await r.json();
      if (!r.ok || d.status !== "success") {
        if (st) st.textContent = "Failed: " + (d.message || r.status);
        return;
      }
      if (st) st.textContent = "Project opened: " + d.active_project_name + ". Loading workspace\u2026";
      location.reload(); // P127: no extra wait — the bridge has already read (warmed) the project files
    } catch (e) {
      if (st) st.textContent = "Error: " + e;
    }
  });

  window.simidePmCreateProject = async function () {
    var st = document.getElementById("pmStatusMsg");
    var pname = (document.getElementById("pmNewProjName")?.value || "").trim();
    var fname = (document.getElementById("pmNewProjFolder")?.value || "").trim() || pname.replace(/[^A-Za-z0-9._-]+/g, "_");
    var parentDir = (document.getElementById("pmNewProjParent")?.value || "").trim();
    var template = (document.getElementById("pmNewProjTemplate")?.value || "blank").trim();
    if (!fname || !parentDir) {
      if (st) st.textContent = "Folder Name and Parent Directory required.";
      return;
    }
    if (st) st.textContent = "Creating project folder...";
    try {
      var r = await fetch(_bridgeBase() + "/sim/project/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ parent_dir: parentDir, folder_name: fname, project_name: pname || fname, template: template })
      });
      var d = await r.json();
      if (!r.ok || d.status !== "success") {
        if (st) st.textContent = "Failed: " + (d.message || r.status);
        return;
      }
      if (st) st.textContent = "Project created: " + d.active_project_name + ". Loading workspace\u2026";
      location.reload();
    } catch (e) {
      if (st) st.textContent = "Error: " + e;
    }
  };

  // Wokwi-Style Help Docs Controller
  window.simideSelectHelpSection = simideBind__("simideSelectHelpSection", function (secId) {
    document.querySelectorAll(".help-doc-panel").forEach(function (p) {
      p.classList.toggle("hidden", p.getAttribute("data-help-panel") !== secId);
    });
    document.querySelectorAll(".help-nav-btn").forEach(function (b) {
      var active = b.getAttribute("data-help-sec") === secId;
      b.className = active
        ? "help-nav-btn w-full text-left px-2.5 py-1.5 rounded-lg bg-cyan-500/20 text-cyan-200 border border-cyan-500/40 font-semibold cursor-pointer"
        : "help-nav-btn w-full text-left px-2.5 py-1.5 rounded-lg text-slate-300 hover:bg-slate-800 border border-transparent cursor-pointer";
    });
    if (secId === "supported-hardware" && typeof simideRenderHardwareCatalog === "function") {
      if (!window.__simideHwCatalogRendered) {
        simideRenderHardwareCatalog();
      }
    }
    var host = document.getElementById("helpDocsContent");
    if (host) host.scrollTop = 0;
  });

  // ========================================================================
  // SUPPORTED HARDWARE CATALOG & PART REFERENCE DOCS (WOKWI-STYLE, OFFLINE)
  // ========================================================================
  var SIMIDE_HW_CAT_LABELS = {
    mcu: "Microcontrollers",
    display: "Displays",
    sensor: "Sensors",
    actuator: "Actuators & LEDs",
    power: "Power & Industrial",
    input: "Inputs & Storage"
  };

  var SIMIDE_HW_ALIAS_MAP = {
    "simide-arduino-mega": "wokwi-arduino-mega",
    "simide-arduino-uno": "wokwi-arduino-uno",
    "simide-arduino-nano": "wokwi-arduino-nano",
    "simide-attiny85": "wokwi-attiny85",
    "board-esp32-c3-devkitm-1": "wokwi-esp32-c3-supermini",
    "simide-esp32-c3-supermini": "wokwi-esp32-c3-supermini",
    "simide-esp32-devkit-v1": "wokwi-esp32-devkit-v1",
    "simide-pi-pico": "wokwi-pi-pico",
    "simide-hc-sr04": "wokwi-hc-sr04",
    "simide-oled-sh1106": "wokwi-ssd1306",
    "simide-oled-ssd1306": "wokwi-ssd1306",
    "simide-rtc-ds3231": "wokwi-ds1307",
    "simide-relay-4ch": "wokwi-ks2e-m-dc5",
    "simide-relay-1ch": "wokwi-ks2e-m-dc5",
    "simide-hw532-mosfet": "simide-lr7843-mosfet",
    "simide-buck-lm2596": "simide-lm2596-buck",
    "simide-rs485-max485": "simide-ttl-to-rs485"
  };

  var SIMIDE_HW_DOCS_META = {
    "wokwi-arduino-uno": {
      name: "Arduino Uno R3",
      cat: "mcu",
      voltage: "5V Logic (7–12V VIN)",
      iface: "14 Digital (6 PWM), 6 Analog, UART, SPI, I2C",
      desc: "Classic ATmega328P microcontroller board (16 MHz, 32 KB Flash, 2 KB SRAM). Suited to sensor, PWM, LCD and 5V actuator prototypes with 100% offline AVR simulation (avr8js).",
      attrs: {},
      code: "// Arduino Uno R3 — Blink & Serial Telemetry\nconst int LED_PIN = 13;\nvoid setup() {\n  pinMode(LED_PIN, OUTPUT);\n  Serial.begin(115200);\n  Serial.println(F(\"Arduino Uno R3 Ready\"));\n}\nvoid loop() {\n  digitalWrite(LED_PIN, HIGH);\n  delay(500);\n  digitalWrite(LED_PIN, LOW);\n  delay(500);\n}"
    },
    "wokwi-arduino-mega": {
      name: "Arduino Mega 2560",
      cat: "mcu",
      voltage: "5V Logic (7–12V VIN)",
      iface: "54 Digital (15 PWM), 16 Analog, 4x UART, SPI, I2C",
      desc: "ATmega2560 microcontroller board (256 KB Flash, 8 KB SRAM) with 4 hardware serial ports (Serial0–Serial3). Used as main controller for pump panels, multi-channel relays and redundant ultrasonic sensors.",
      attrs: {},
      code: "// Arduino Mega 2560 — Multi-UART & Relay Control\nconst int RELAY_PIN = 22;\nvoid setup() {\n  pinMode(RELAY_PIN, OUTPUT);\n  Serial.begin(115200);\n  Serial1.begin(9600); // RS485 / Bridge UART\n  Serial.println(F(\"Mega 2560 Controller Booted\"));\n}\nvoid loop() {\n  digitalWrite(RELAY_PIN, HIGH);\n  delay(1000);\n  digitalWrite(RELAY_PIN, LOW);\n  delay(1000);\n}"
    },
    "wokwi-arduino-nano": {
      name: "Arduino Nano",
      cat: "mcu",
      voltage: "5V Logic (7–12V VIN)",
      iface: "14 Digital (6 PWM), 8 Analog (A0–A7), UART, SPI, I2C",
      desc: "Compact breadboard-friendly ATmega328P board with two extra analog inputs (A6, A7).",
      attrs: {},
      code: "// Arduino Nano — Analog Sensor Read\nvoid setup() {\n  Serial.begin(9600);\n}\nvoid loop() {\n  int raw = analogRead(A0);\n  Serial.println(raw);\n  delay(250);\n}"
    },
    "wokwi-esp32-c3-supermini": {
      name: "ESP32-C3 SuperMini",
      cat: "mcu",
      voltage: "3.3V Logic (5V USB-C)",
      iface: "RISC-V 160MHz, Wi-Fi/BLE, I2C, SPI, UART (GPIO 20/21)",
      desc: "Ultra-compact ESP32-C3 RISC-V module for Wi-Fi/IoT bridges. Note: GPIO 8 drives the onboard LED (active-low); do not pull GPIO 2/8/9 during boot strapping.",
      attrs: {},
      code: "// ESP32-C3 SuperMini — Hardware Serial Bridge + Onboard LED\n#define LED_BUILTIN_C3 8\nvoid setup() {\n  pinMode(LED_BUILTIN_C3, OUTPUT);\n  Serial.begin(115200);\n  Serial1.begin(115200, SERIAL_8N1, 20, 21); // RX=20, TX=21\n  Serial.println(\"ESP32-C3 SuperMini Ready\");\n}\nvoid loop() {\n  digitalWrite(LED_BUILTIN_C3, LOW);  // ON (active-low)\n  delay(300);\n  digitalWrite(LED_BUILTIN_C3, HIGH); // OFF\n  delay(700);\n}"
    },
    "wokwi-esp32-devkit-v1": {
      name: "ESP32 DevKit V1",
      cat: "mcu",
      voltage: "3.3V Logic (5V VIN)",
      iface: "Dual-Core 240MHz, Wi-Fi/BT, 30 Pin, 3x UART, 2x I2C, ADC/DAC",
      desc: "Standard 30-pin ESP32-WROOM-32 development board for IoT, MQTT, HTTP dashboards and multi-sensor control.",
      attrs: {},
      code: "// ESP32 DevKit V1 — Built-in LED (GPIO 2) + Telemetry\nvoid setup() {\n  pinMode(2, OUTPUT);\n  Serial.begin(115200);\n}\nvoid loop() {\n  digitalWrite(2, !digitalRead(2));\n  Serial.printf(\"Uptime: %lu ms\\n\", millis());\n  delay(1000);\n}"
    },
    "wokwi-pi-pico": {
      name: "Raspberry Pi Pico (RP2040)",
      cat: "mcu",
      voltage: "3.3V Logic (1.8–5.5V VSYS)",
      iface: "Dual Cortex-M0+ 133MHz, 26 GPIO, 3 ADC, PIO",
      desc: "RP2040 microcontroller board with Programmable I/O (PIO) and 26 GPIO pins (3.3V).",
      attrs: {},
      code: "// Raspberry Pi Pico — LED Blink (GP25)\nvoid setup() {\n  pinMode(LED_BUILTIN, OUTPUT);\n}\nvoid loop() {\n  digitalWrite(LED_BUILTIN, HIGH);\n  delay(500);\n  digitalWrite(LED_BUILTIN, LOW);\n  delay(500);\n}"
    },
    "wokwi-hc-sr04": {
      name: "HC-SR04 Ultrasonic Sensor",
      cat: "sensor",
      voltage: "5V DC",
      iface: "Digital TRIG (10us pulse) & ECHO",
      desc: "Ultrasonic distance sensor, 2–400 cm. A 10 µs trigger pulse starts a measurement; echo pulse width gives the distance.",
      attrs: { distance: "120" },
      code: "// HC-SR04 Ultrasonic Distance Measurement\nconst int TRIG = 9, ECHO = 10;\nvoid setup() {\n  pinMode(TRIG, OUTPUT);\n  pinMode(ECHO, INPUT);\n  Serial.begin(115200);\n}\nvoid loop() {\n  digitalWrite(TRIG, LOW); delayMicroseconds(2);\n  digitalWrite(TRIG, HIGH); delayMicroseconds(10);\n  digitalWrite(TRIG, LOW);\n  long dur = pulseIn(ECHO, HIGH, 30000);\n  float cm = dur * 0.0343f / 2.0f;\n  Serial.print(F(\"Distance: \")); Serial.print(cm); Serial.println(F(\" cm\"));\n  delay(250);\n}"
    },
    "simide-aj-sr04m": {
      name: "AJ-SR04M Waterproof Ultrasonic",
      cat: "sensor",
      voltage: "5V DC (3.3–5V)",
      iface: "TRIG / ECHO (or UART Mode)",
      desc: "Industrial waterproof ultrasonic sensor for water tank level measurement (Ground Tank / Roof Tank), range 25–450 cm.",
      attrs: { distance: "85" },
      code: "// AJ-SR04M Waterproof Level Transmitter\nconst int TRIG_PIN = 24, ECHO_PIN = 25;\nvoid setup() {\n  pinMode(TRIG_PIN, OUTPUT);\n  pinMode(ECHO_PIN, INPUT);\n  Serial.begin(115200);\n}\nvoid loop() {\n  digitalWrite(TRIG_PIN, LOW); delayMicroseconds(5);\n  digitalWrite(TRIG_PIN, HIGH); delayMicroseconds(15);\n  digitalWrite(TRIG_PIN, LOW);\n  long us = pulseIn(ECHO_PIN, HIGH, 35000);\n  float cm = us / 58.2f;\n  Serial.print(F(\"Tank Distance: \")); Serial.print(cm, 1); Serial.println(F(\" cm\"));\n  delay(500);\n}"
    },
    "wokwi-ssd1306": {
      name: "OLED Display 128×64 (SSD1306 / SH1106)",
      cat: "display",
      voltage: "3.3V–5V DC",
      iface: "I2C (Addr 0x3C / 0x3D)",
      desc: "128×64 monochrome OLED display, I2C interface (DATA/SDA & CLK/SCL), for tank status, alarms and real-time graphs.",
      attrs: { i2cAddress: "0x3c" },
      code: "// OLED 128x64 I2C (Adafruit_SSD1306)\n#include <Wire.h>\n#include <Adafruit_GFX.h>\n#include <Adafruit_SSD1306.h>\nAdafruit_SSD1306 oled(128, 64, &Wire, -1);\nvoid setup() {\n  oled.begin(SSD1306_SWITCHCAPVCC, 0x3C);\n  oled.clearDisplay();\n  oled.setTextSize(1);\n  oled.setTextColor(SSD1306_WHITE);\n  oled.setCursor(0, 0);\n  oled.println(F(\"SimIDE OLED Ready\"));\n  oled.display();\n}\nvoid loop() {}"
    },
    "wokwi-ds1307": {
      name: "RTC Module (DS1307 / DS3231)",
      cat: "sensor",
      voltage: "5V DC (+ CR2032 Backup)",
      iface: "I2C (Addr 0x68)",
      desc: "I2C real-time clock for pump log timestamps, operating schedules and offline time keeping.",
      attrs: {},
      code: "// DS1307 / DS3231 RTC via RTClib\n#include <Wire.h>\n#include <RTClib.h>\nRTC_DS1307 rtc;\nvoid setup() {\n  Serial.begin(115200);\n  rtc.begin();\n}\nvoid loop() {\n  DateTime now = rtc.now();\n  Serial.print(now.hour()); Serial.print(':'); Serial.println(now.minute());\n  delay(1000);\n}"
    },
    "wokwi-dht22": {
      name: "DHT22 Temperature & Humidity",
      cat: "sensor",
      voltage: "3.3V–5V DC",
      iface: "Single-Wire Digital (SDA)",
      desc: "Temperature (-40°C to 80°C) and humidity (0–100% RH) sensor, 0.1 resolution.",
      attrs: { temperature: "28.5", humidity: "65" },
      code: "// DHT22 Sensor Reading\n#include <DHT.h>\nDHT dht(2, DHT22);\nvoid setup() {\n  Serial.begin(115200);\n  dht.begin();\n}\nvoid loop() {\n  Serial.print(F(\"T=\")); Serial.print(dht.readTemperature());\n  Serial.print(F(\"C H=\")); Serial.print(dht.readHumidity()); Serial.println('%');\n  delay(2000);\n}"
    },
    "wokwi-ks2e-m-dc5": {
      name: "Relay Module (5V DC Coil)",
      cat: "actuator",
      voltage: "5V Coil / 250VAC Contacts",
      iface: "Digital IN (NO / COM / NC)",
      desc: "Electromechanical relay module for isolating and switching AC/DC loads such as pump contactors, solenoid valves or alarms.",
      attrs: {},
      code: "// Relay Module Control\nconst int RELAY_IN = 7;\nvoid setup() {\n  pinMode(RELAY_IN, OUTPUT);\n}\nvoid loop() {\n  digitalWrite(RELAY_IN, HIGH);\n  delay(2000);\n  digitalWrite(RELAY_IN, LOW);\n  delay(2000);\n}"
    },
    "simide-lr7843-mosfet": {
      name: "HW-532 / LR7843 Isolated MOSFET Driver",
      cat: "power",
      voltage: "3.3V–12V PWM Input / Up to 30V Load",
      iface: "Opto-isolated PWM, DC+/-, LOAD+/-",
      desc: "High-power opto-isolated MOSFET driver for DC motors, 12V/24V indicator lamps or solenoids, driven by MCU PWM.",
      attrs: {},
      code: "// HW-532 / LR7843 PWM Load Control\nconst int MOSFET_PWM = 6;\nvoid setup() {\n  pinMode(MOSFET_PWM, OUTPUT);\n}\nvoid loop() {\n  analogWrite(MOSFET_PWM, 192); // 75% duty cycle\n  delay(1000);\n  analogWrite(MOSFET_PWM, 0);\n  delay(1000);\n}"
    },
    "simide-lm2596-buck": {
      name: "LM2596 DC-DC Step-Down Buck Converter",
      cat: "power",
      voltage: "IN 4.5–40V DC -> OUT 1.25–35V DC (3A)",
      iface: "IN+, IN-, OUT+, OUT-",
      desc: "High-efficiency step-down switching regulator converting 12V/24V DC panel supply to a stable 5V rail for MCUs and sensors.",
      attrs: { vout: "5.0" },
      code: "// LM2596 is a passive power module (no firmware).\n// Set OUT+ to 5.0V with a multimeter before connecting it to the MCU 5V rail,\n// and connect GND (OUT-) to system GND."
    },
    "simide-ttl-to-rs485": {
      name: "MAX485 TTL-to-RS485 Transceiver",
      cat: "power",
      voltage: "5V DC",
      iface: "UART (DI/RO) + DE/RE -> Differential A/B",
      desc: "Half-duplex RS-485 differential transceiver for long-distance links (Modbus RTU / inter-panel Mega #1 ↔ Mega #2) up to 1200 m.",
      attrs: {},
      code: "// MAX485 Half-Duplex TX/RX Example\nconst int DE_RE = 4;\nvoid setup() {\n  pinMode(DE_RE, OUTPUT);\n  digitalWrite(DE_RE, LOW); // Receive mode\n  Serial1.begin(9600);\n}\nvoid sendRs485(const char* msg) {\n  digitalWrite(DE_RE, HIGH); // Transmit mode\n  Serial1.println(msg);\n  Serial1.flush();\n  digitalWrite(DE_RE, LOW);  // Back to receive\n}\nvoid loop() {\n  sendRs485(\"PING:MEGA1\");\n  delay(1000);\n}"
    },
    "simide-logic-level-shifter-4ch": {
      name: "4-Channel Bi-Directional Logic Level Shifter",
      cat: "power",
      voltage: "HV (5V) <-> LV (3.3V)",
      iface: "4x Bi-directional Channels (UART / I2C)",
      desc: "4-channel BSS138 logic level converter to connect 5V boards (Arduino Mega/Uno) safely to 3.3V modules (ESP32-C3).",
      attrs: {},
      code: "// Logic Level Shifter works in hardware, no firmware needed.\n// Connect HV to 5V, LV to 3.3V and a common GND.\n// Suitable for UART TX/RX and I2C SDA/SCL lines."
    },
    "wokwi-servo": {
      name: "Standard Micro Servo (SG90 / MG996R)",
      cat: "actuator",
      voltage: "5V DC",
      iface: "PWM 50Hz (1–2ms pulse)",
      desc: "Aktuator servo sudut 0°–180° dikendalikan melalui sinyal PWM pin tunggal.",
      attrs: {},
      code: "// Servo Sweep Example\n#include <Servo.h>\nServo s;\nvoid setup() { s.attach(9); }\nvoid loop() {\n  s.write(0); delay(1000);\n  s.write(90); delay(1000);\n  s.write(180); delay(1000);\n}"
    },
    "wokwi-led": {
      name: "Standard LED (5mm)",
      cat: "actuator",
      voltage: "2.0–3.2V Vf (use 220–330Ω resistor)",
      iface: "Anode (A) / Cathode (C)",
      desc: "Standard LED indicator. Always use a series resistor (e.g. 220Ω) to limit MCU pin current.",
      attrs: { color: "red" },
      code: "// LED Blink via Digital Pin 8\nvoid setup() { pinMode(8, OUTPUT); }\nvoid loop() {\n  digitalWrite(8, HIGH); delay(500);\n  digitalWrite(8, LOW);  delay(500);\n}"
    },
    "wokwi-pushbutton": {
      name: "Tactile Pushbutton (12mm)",
      cat: "input",
      voltage: "Passive Switch",
      iface: "2x Paired Terminals (1.l/1.r & 2.l/2.r)",
      desc: "Momentary push button. Use INPUT_PULLUP on the MCU pin to avoid a floating input.",
      attrs: { color: "green" },
      code: "// Pushbutton with Internal Pull-Up\nconst int BTN = 2;\nvoid setup() {\n  pinMode(BTN, INPUT_PULLUP);\n  Serial.begin(115200);\n}\nvoid loop() {\n  if (digitalRead(BTN) == LOW) {\n    Serial.println(F(\"Button Pressed\"));\n    delay(200);\n  }\n}"
    },
    "wokwi-buzzer": {
      name: "Piezo Buzzer",
      cat: "actuator",
      voltage: "3.3V–5V DC",
      iface: "Digital / PWM tone()",
      desc: "Piezo buzzer for critical tank level alarms, sensor fault warnings or UI click sounds.",
      attrs: {},
      code: "// Piezo Buzzer Alarm Tone\nconst int BUZ = 8;\nvoid setup() { pinMode(BUZ, OUTPUT); }\nvoid loop() {\n  tone(BUZ, 2000, 200);\n  delay(1000);\n}"
    },
    "wokwi-nano-rp2040-connect": {
      name: "Arduino Nano RP2040 Connect",
      cat: "mcu",
      voltage: "3.3V Logic (5V USB / 4.5\u201321V VIN)",
      iface: "RP2040 Dual-Core + Wi-Fi/BLE (u-blox NINA) + IMU",
      desc: "RP2040 board with integrated Wi-Fi/BLE module, 6-axis accelerometer/gyroscope and MEMS microphone in Nano form factor.",
      attrs: {},
      code: "// Arduino Nano RP2040 Connect \u2014 Built-in LED & Serial\nvoid setup() {\n  pinMode(LED_BUILTIN, OUTPUT);\n  Serial.begin(115200);\n}\nvoid loop() {\n  digitalWrite(LED_BUILTIN, !digitalRead(LED_BUILTIN));\n  delay(500);\n}"
    },
    "wokwi-attiny85": {
      name: "ATtiny85 (8-Pin AVR MCU)",
      cat: "mcu",
      voltage: "2.7V\u20135.5V DC",
      iface: "6 GPIO (PB0\u2013PB5), 2 PWM, 4 ADC, USI (I2C/SPI)",
      desc: "Ultra-compact 8-pin AVR microcontroller (8 KB Flash, 512 B SRAM) for small sensor nodes, LED drivers and simple control.",
      attrs: {},
      code: "// ATtiny85 \u2014 Blink on PB0\n#define LED_PIN 0\nvoid setup() { pinMode(LED_PIN, OUTPUT); }\nvoid loop() {\n  digitalWrite(LED_PIN, HIGH); delay(500);\n  digitalWrite(LED_PIN, LOW);  delay(500);\n}"
    },
    "wokwi-franzininho": {
      name: "Franzininho DIY (ATtiny85)",
      cat: "mcu",
      voltage: "5V USB / DC",
      iface: "6 GPIO (PB0\u2013PB5), Micronucleus USB Bootloader",
      desc: "Open-source ATtiny85 learning board with reset button and onboard indicator LED on PB1.",
      attrs: {},
      code: "// Franzininho DIY \u2014 Onboard LED (PB1)\nvoid setup() { pinMode(1, OUTPUT); }\nvoid loop() {\n  digitalWrite(1, HIGH); delay(400);\n  digitalWrite(1, LOW);  delay(400);\n}"
    },
    "wokwi-lcd1602": {
      name: "LCD 16\u00d72 Character Display (I2C / Parallel)",
      cat: "display",
      voltage: "5V DC",
      iface: "I2C (Addr 0x27) or 4/8-bit Parallel (HD44780)",
      desc: "16 \u00d7 2 character display (HD44780 controller) for system status, parameter menus and sensor values.",
      attrs: {"pins": "i2c", "i2cAddress": "0x27"},
      code: "// LCD 16x2 I2C (LiquidCrystal_I2C)\n#include <Wire.h>\n#include <LiquidCrystal_I2C.h>\nLiquidCrystal_I2C lcd(0x27, 16, 2);\nvoid setup() {\n  lcd.init();\n  lcd.backlight();\n  lcd.setCursor(0, 0);\n  lcd.print(\"SimIDE LCD 16x2\");\n  lcd.setCursor(0, 1);\n  lcd.print(\"Status: ONLINE\");\n}\nvoid loop() {}"
    },
    "wokwi-lcd2004": {
      name: "LCD 20\u00d74 Character Display (I2C / Parallel)",
      cat: "display",
      voltage: "5V DC",
      iface: "I2C (Addr 0x27) or 4/8-bit Parallel",
      desc: "20 \u00d7 4 character display for control panels needing multi-line output (tank level, pump status, alarms).",
      attrs: {"pins": "i2c", "i2cAddress": "0x27"},
      code: "// LCD 20x4 I2C Multi-Line Status\n#include <Wire.h>\n#include <LiquidCrystal_I2C.h>\nLiquidCrystal_I2C lcd(0x27, 20, 4);\nvoid setup() {\n  lcd.init(); lcd.backlight();\n  lcd.setCursor(0, 0); lcd.print(\"GROUND TANK MONITOR\");\n  lcd.setCursor(0, 1); lcd.print(\"Level : 185 cm\");\n  lcd.setCursor(0, 2); lcd.print(\"Pump  : AUTO RUN\");\n}\nvoid loop() {}"
    },
    "wokwi-ili9341": {
      name: "ILI9341 2.8\" TFT Color Display (240\u00d7320)",
      cat: "display",
      voltage: "3.3V\u20135V DC",
      iface: "SPI (SCK, MOSI, MISO, CS, D/C, RST)",
      desc: "High-speed 16-bit colour TFT display, 240\u00d7320 px, SPI bus, for trend graphs, HMI and local dashboards.",
      attrs: {},
      code: "// ILI9341 SPI TFT (Adafruit_ILI9341)\n#include <SPI.h>\n#include <Adafruit_GFX.h>\n#include <Adafruit_ILI9341.h>\nAdafruit_ILI9341 tft(10, 9); // CS=10, DC=9\nvoid setup() {\n  tft.begin();\n  tft.fillScreen(ILI9341_NAVY);\n  tft.setTextColor(ILI9341_CYAN);\n  tft.setTextSize(2);\n  tft.setCursor(20, 40);\n  tft.println(\"SimIDE TFT Ready\");\n}\nvoid loop() {}"
    },
    "wokwi-max7219-matrix": {
      name: "MAX7219 8\u00d78 LED Dot Matrix",
      cat: "display",
      voltage: "5V DC",
      iface: "SPI 3-Wire (DIN, CLK, CS)",
      desc: "8\u00d78 LED matrix module (daisy-chainable) with MAX7219 serial driver for scrolling text or icon indicators.",
      attrs: {"chain": "1"},
      code: "// MAX7219 LED Matrix (MD_MAX72XX)\n#include <MD_MAX72xx.h>\nMD_MAX72XX mx(MD_MAX72XX::PAROLA_HW, 10, 1);\nvoid setup() {\n  mx.begin();\n  mx.clear();\n  mx.setPoint(3, 3, true);\n  mx.setPoint(4, 4, true);\n}\nvoid loop() {}"
    },
    "wokwi-slide-switch": {
      name: "SPDT Slide Switch",
      cat: "input",
      voltage: "Passive Switch",
      iface: "3 Pin (Terminal 1, Common 2, Terminal 3)",
      desc: "2-position SPDT slide switch for operating mode selection (e.g. AUTO / MANUAL or LOCAL / REMOTE).",
      attrs: {},
      code: "// SPDT Slide Switch Mode Selector\nconst int SW_PIN = 4;\nvoid setup() {\n  pinMode(SW_PIN, INPUT_PULLUP);\n  Serial.begin(115200);\n}\nvoid loop() {\n  Serial.println(digitalRead(SW_PIN) == LOW ? \"MODE: AUTO\" : \"MODE: MANUAL\");\n  delay(500);\n}"
    },
    "wokwi-dip-switch-8": {
      name: "8-Position DIP Switch",
      cat: "input",
      voltage: "Passive 8x SPST",
      iface: "8 Pasang Pin (1a..8a \u2194 1b..8b)",
      desc: "8-position DIP switch for node address (Modbus ID), threshold presets or hardware options.",
      attrs: {},
      code: "// Read 4-bit Node Address from DIP Switch (Pins 2..5)\nvoid setup() {\n  for (int p = 2; p <= 5; p++) pinMode(p, INPUT_PULLUP);\n  Serial.begin(115200);\n}\nvoid loop() {\n  uint8_t addr = 0;\n  for (int i = 0; i < 4; i++) if (digitalRead(2 + i) == LOW) addr |= (1 << i);\n  Serial.print(\"DIP Address: \"); Serial.println(addr);\n  delay(1000);\n}"
    },
    "wokwi-pushbutton-6mm": {
      name: "Mini Tactile Pushbutton (6mm)",
      cat: "input",
      voltage: "Passive Switch",
      iface: "2x Paired Terminals (1.l/1.r & 2.l/2.r)",
      desc: "Space-saving 6 mm micro push button for reset, alarm acknowledge or OLED page navigation.",
      attrs: {"color": "blue"},
      code: "// 6mm Pushbutton with Debounce\nconst int BTN = 3;\nvoid setup() { pinMode(BTN, INPUT_PULLUP); Serial.begin(115200); }\nvoid loop() {\n  if (digitalRead(BTN) == LOW) { Serial.println(\"ACK Pressed\"); delay(250); }\n}"
    },
    "wokwi-rgb-led": {
      name: "RGB LED (5mm Common Cathode/Anode)",
      cat: "actuator",
      voltage: "2.0\u20133.2V Vf per Channel",
      iface: "3x PWM (R, G, B) + COM",
      desc: "3-colour LED (red, green, blue) for multi-colour status indication (Normal=green, Warning=yellow, Fault=red).",
      attrs: {"common": "cathode"},
      code: "// RGB LED Status Indicator (Common Cathode)\nvoid setRgb(uint8_t r, uint8_t g, uint8_t b) {\n  analogWrite(9, r); analogWrite(10, g); analogWrite(11, b);\n}\nvoid setup() { pinMode(9, OUTPUT); pinMode(10, OUTPUT); pinMode(11, OUTPUT); }\nvoid loop() {\n  setRgb(0, 255, 0); delay(800); // Normal\n  setRgb(255, 0, 0); delay(800); // Alarm\n}"
    },
    "wokwi-neopixel": {
      name: "WS2812B Addressable RGB LED (NeoPixel)",
      cat: "actuator",
      voltage: "5V DC",
      iface: "Single-Wire Data (DIN \u2192 DOUT)",
      desc: "Single addressable WS2812B RGB LED, chainable on one digital data pin.",
      attrs: {},
      code: "// Single NeoPixel (Adafruit_NeoPixel)\n#include <Adafruit_NeoPixel.h>\nAdafruit_NeoPixel px(1, 6, NEO_GRB + NEO_KHZ800);\nvoid setup() {\n  px.begin();\n  px.setPixelColor(0, px.Color(0, 180, 255));\n  px.show();\n}\nvoid loop() {}"
    },
    "wokwi-neopixel-matrix": {
      name: "WS2812B NeoPixel LED Matrix",
      cat: "display",
      voltage: "5V DC",
      iface: "Single-Wire Data (DIN)",
      desc: "Addressable RGB LED matrix for colour output, level animations and low-resolution visual indicators.",
      attrs: {"rows": "8", "cols": "8"},
      code: "// 8x8 NeoPixel Matrix Fill\n#include <Adafruit_NeoPixel.h>\nAdafruit_NeoPixel mat(64, 6, NEO_GRB + NEO_KHZ800);\nvoid setup() {\n  mat.begin();\n  for (int i = 0; i < 64; i++) mat.setPixelColor(i, mat.Color(0, 40, 80));\n  mat.show();\n}\nvoid loop() {}"
    },
    "wokwi-led-ring": {
      name: "NeoPixel LED Ring (16 LEDs)",
      cat: "actuator",
      voltage: "5V DC",
      iface: "Single-Wire Data (DIN \u2192 DOUT)",
      desc: "16-LED WS2812B RGB ring for circular gauges, tank percentage indication or loading effects.",
      attrs: {"pixels": "16"},
      code: "// 16-LED NeoPixel Ring Gauge\n#include <Adafruit_NeoPixel.h>\nAdafruit_NeoPixel ring(16, 6, NEO_GRB + NEO_KHZ800);\nvoid setup() { ring.begin(); }\nvoid loop() {\n  for (int i = 0; i < 16; i++) {\n    ring.clear(); ring.setPixelColor(i, ring.Color(0, 255, 120)); ring.show(); delay(80);\n  }\n}"
    },
    "wokwi-led-bar-graph": {
      name: "10-Segment LED Bar Graph",
      cat: "actuator",
      voltage: "2.0V Vf per Segment",
      iface: "10 Pasang Anoda (A1\u2013A10) & Katoda (C1\u2013C10)",
      desc: "10-segment LED bar graph for tank level percentage (0\u2013100%) or instantaneous current load.",
      attrs: {"color": "lime"},
      code: "// 10-Segment LED Bar Graph Level Meter (Pins 2..11)\nvoid setup() { for (int p = 2; p <= 11; p++) pinMode(p, OUTPUT); }\nvoid loop() {\n  int bars = map(analogRead(A0), 0, 1023, 0, 10);\n  for (int i = 0; i < 10; i++) digitalWrite(2 + i, i < bars ? HIGH : LOW);\n  delay(100);\n}"
    },
    "wokwi-7segment": {
      name: "7-Segment Numeric LED Display",
      cat: "display",
      voltage: "2.0V Vf per Segment (220\u03a9 resistor)",
      iface: "Segmen A\u2013G, DP + Common (COM)",
      desc: "7-segment numeric display (1 or 4 digits) for values such as temperature, pressure or error codes.",
      attrs: {"digits": "1", "common": "cathode"},
      code: "// 7-Segment Display Digit '8' Test (Pins 2..8 = A..G)\nvoid setup() { for (int p = 2; p <= 8; p++) { pinMode(p, OUTPUT); digitalWrite(p, HIGH); } }\nvoid loop() {}"
    },
    "wokwi-resistor": {
      name: "Axial Through-Hole Resistor",
      cat: "power",
      voltage: "Passive (1/4W Default)",
      iface: "2 Terminal Non-Polar (1, 2)",
      desc: "Passive resistor for LED current limiting (220\u2013330\u03a9), I2C pull-up (4.7k\u03a9) or ADC voltage dividers.",
      attrs: {"value": "220"},
      code: "// Resistor is a passive component (no firmware).\n// Set the resistance in diagram.json -> \"attrs\": { \"value\": \"1000\" } (in ohms)."
    },
    "wokwi-microsd-card": {
      name: "MicroSD Card Module (SPI)",
      cat: "input",
      voltage: "3.3V\u20135V DC",
      iface: "SPI (CS, SCK, MOSI/DI, MISO/DO)",
      desc: "MicroSD card module for long-term CSV data logging (tank level history, pump runtime and alarm log).",
      attrs: {},
      code: "// MicroSD CSV Data Logger (SD.h)\n#include <SPI.h>\n#include <SD.h>\nvoid setup() {\n  Serial.begin(115200);\n  if (SD.begin(10)) {\n    File f = SD.open(\"log.csv\", FILE_WRITE);\n    if (f) { f.println(\"ms,level_cm\"); f.close(); }\n  }\n}\nvoid loop() {}"
    },
    "wokwi-ntc-temperature-sensor": {
      name: "NTC Thermistor Temperature Sensor",
      cat: "sensor",
      voltage: "3.3V\u20135V DC",
      iface: "Analog Output (OUT \u2192 ADC)",
      desc: "NTC 10k\u03a9 thermistor temperature sensor (Beta 3950) with analog voltage output for motor or panel temperature monitoring.",
      attrs: {"temperature": "27.5"},
      code: "// NTC 10k Thermistor (Beta = 3950)\nconst float BETA = 3950.0;\nvoid setup() { Serial.begin(115200); }\nvoid loop() {\n  int adc = analogRead(A0);\n  float celsius = 1.0 / (log(1.0 / (1023.0 / adc - 1.0)) / BETA + 1.0 / 298.15) - 273.15;\n  Serial.print(\"Temp: \"); Serial.print(celsius, 1); Serial.println(\" C\");\n  delay(1000);\n}"
    },
    "wokwi-potentiometer": {
      name: "Rotary Potentiometer (10k\u03a9)",
      cat: "input",
      voltage: "3.3V\u20135V DC",
      iface: "Analog Wiper (SIG \u2192 ADC)",
      desc: "Rotary potentiometer for simulating 0\u20135V analog signals, threshold setpoints or PWM speed control.",
      attrs: {},
      code: "// Rotary Potentiometer Setpoint Read\nvoid setup() { Serial.begin(115200); }\nvoid loop() {\n  int pct = map(analogRead(A0), 0, 1023, 0, 100);\n  Serial.print(\"Setpoint: \"); Serial.print(pct); Serial.println('%');\n  delay(200);\n}"
    },
    "wokwi-slide-potentiometer": {
      name: "Linear Slide Potentiometer",
      cat: "input",
      voltage: "3.3V\u20135V DC",
      iface: "Analog Wiper (SIG \u2192 ADC)",
      desc: "Linear slide potentiometer for simulating manual tank level, valve position or a PWM fader.",
      attrs: {},
      code: "// Linear Slide Potentiometer Valve Position\nvoid setup() { Serial.begin(115200); }\nvoid loop() {\n  Serial.println(analogRead(A1));\n  delay(200);\n}"
    },
    "wokwi-stepper-motor": {
      name: "Bipolar Stepper Motor (NEMA 17)",
      cat: "actuator",
      voltage: "5V\u201324V (via A4988 / L298N Driver)",
      iface: "4-Wire Bipolar Coils (A-, A+, B+, B-)",
      desc: "Precision bipolar stepper motor (200 steps/rev) for precision valve actuators, conveyors or CNC mechanisms.",
      attrs: {},
      code: "// Stepper Motor via Stepper.h (Pins 8,9,10,11)\n#include <Stepper.h>\nStepper motor(200, 8, 9, 10, 11);\nvoid setup() { motor.setSpeed(60); }\nvoid loop() {\n  motor.step(200); delay(500);\n  motor.step(-200); delay(500);\n}"
    },
    "wokwi-biaxial-stepper": {
      name: "Dual-Axis Biaxial Stepper Motor",
      cat: "actuator",
      voltage: "5V DC",
      iface: "2x 4-Wire Stepper Coils (Inner & Outer Shaft)",
      desc: "Coaxial dual-needle stepper motor (like clock hands or a dual industrial gauge) on one shared shaft.",
      attrs: {},
      code: "// Biaxial Stepper \u2014 Dual Gauge Drive\n#include <Stepper.h>\nStepper innerAxis(200, 2, 3, 4, 5);\nvoid setup() { innerAxis.setSpeed(30); }\nvoid loop() { innerAxis.step(50); delay(1000); }"
    },
    "wokwi-membrane-keypad": {
      name: "4\u00d74 Matrix Membrane Keypad",
      cat: "input",
      voltage: "Passive Matrix",
      iface: "4 Row (R1\u2013R4) + 4 Column (C1\u2013C4)",
      desc: "16-key membrane keypad (0\u20139, A\u2013D, *, #) for panel access PIN, level setpoints or service menus.",
      attrs: {},
      code: "// 4x4 Membrane Keypad (Keypad.h)\n#include <Keypad.h>\nchar keys[4][4] = {{'1','2','3','A'},{'4','5','6','B'},{'7','8','9','C'},{'*','0','#','D'}};\nbyte rowPins[4] = {9, 8, 7, 6}, colPins[4] = {5, 4, 3, 2};\nKeypad kp(makeKeymap(keys), rowPins, colPins, 4, 4);\nvoid setup() { Serial.begin(115200); }\nvoid loop() { char k = kp.getKey(); if (k) Serial.println(k); }"
    },
    "wokwi-ky-040": {
      name: "KY-040 Rotary Encoder Module",
      cat: "input",
      voltage: "3.3V\u20135V DC",
      iface: "Quadrature (CLK, DT) + Push Switch (SW)",
      desc: "Incremental rotary encoder with push button for OLED menu navigation and precise parameter adjustment.",
      attrs: {},
      code: "// KY-040 Rotary Encoder Polling\nconst int CLK = 2, DT = 3, SW = 4;\nint lastClk = HIGH, counter = 0;\nvoid setup() {\n  pinMode(CLK, INPUT); pinMode(DT, INPUT); pinMode(SW, INPUT_PULLUP);\n  Serial.begin(115200);\n}\nvoid loop() {\n  int clk = digitalRead(CLK);\n  if (clk != lastClk && clk == LOW) {\n    counter += (digitalRead(DT) != clk) ? 1 : -1;\n    Serial.println(counter);\n  }\n  lastClk = clk;\n}"
    },
    "wokwi-pir-motion-sensor": {
      name: "HC-SR501 PIR Motion Sensor",
      cat: "sensor",
      voltage: "5V DC",
      iface: "Digital OUT (HIGH saat gerakan terdeteksi)",
      desc: "Passive infrared (PIR) sensor for operator presence detection in pump rooms or room security systems.",
      attrs: {},
      code: "// PIR Motion Sensor Detection\nconst int PIR = 2;\nvoid setup() { pinMode(PIR, INPUT); Serial.begin(115200); }\nvoid loop() {\n  if (digitalRead(PIR) == HIGH) Serial.println(\"Motion Detected!\");\n  delay(300);\n}"
    },
    "wokwi-photoresistor-sensor": {
      name: "LDR Photoresistor Light Sensor Module",
      cat: "sensor",
      voltage: "3.3V\u20135V DC",
      iface: "Analog (AO) & Digital Threshold (DO)",
      desc: "LDR light intensity sensor for panel room lighting automation or cabinet door open/close detection.",
      attrs: {},
      code: "// Photoresistor (LDR) Light Level\nvoid setup() { Serial.begin(115200); }\nvoid loop() {\n  Serial.print(\"Lux raw: \"); Serial.println(analogRead(A0));\n  delay(500);\n}"
    },
    "wokwi-flame-sensor": {
      name: "IR Flame Detection Sensor",
      cat: "sensor",
      voltage: "3.3V\u20135V DC",
      iface: "Digital (DO) & Analog (AO)",
      desc: "Infrared flame detection sensor (760\u20131100 nm) for fire protection in electrical panel rooms.",
      attrs: {},
      code: "// Flame Sensor Safety Interlock\nconst int FLAME_DO = 7;\nvoid setup() { pinMode(FLAME_DO, INPUT); Serial.begin(115200); }\nvoid loop() {\n  if (digitalRead(FLAME_DO) == LOW) Serial.println(\"ALARM: FLAME DETECTED!\");\n  delay(250);\n}"
    },
    "wokwi-gas-sensor": {
      name: "MQ-2 Combustible Gas & Smoke Sensor",
      cat: "sensor",
      voltage: "5V DC",
      iface: "Analog (AOUT) & Digital (DOUT)",
      desc: "Combustible gas sensor (LPG, methane, smoke) with analog output and digital threshold comparator.",
      attrs: {},
      code: "// MQ-2 Gas & Smoke Monitor\nvoid setup() { Serial.begin(115200); }\nvoid loop() {\n  int ppm = analogRead(A0);\n  Serial.print(\"Gas ADC: \"); Serial.println(ppm);\n  delay(500);\n}"
    },
    "wokwi-heart-beat-sensor": {
      name: "Pulse / Heartbeat Sensor",
      cat: "sensor",
      voltage: "3.3V\u20135V DC",
      iface: "Analog Pulse Signal (SIG)",
      desc: "Analog photoplethysmography (PPG) sensor for heart rate detection (BPM).",
      attrs: {},
      code: "// Heartbeat Analog Pulse Read\nvoid setup() { Serial.begin(115200); }\nvoid loop() {\n  Serial.println(analogRead(A0));\n  delay(20);\n}"
    },
    "wokwi-big-sound-sensor": {
      name: "KY-037 High-Sensitivity Sound Sensor",
      cat: "sensor",
      voltage: "3.3V\u20135V DC",
      iface: "Analog (A0) & Digital Threshold (D0)",
      desc: "High-sensitivity condenser microphone sensor for monitoring abnormal noise or acoustic pump vibration.",
      attrs: {},
      code: "// KY-037 Sound Level Monitor\nvoid setup() { pinMode(7, INPUT); Serial.begin(115200); }\nvoid loop() {\n  Serial.print(\"Sound: \"); Serial.println(analogRead(A0));\n  delay(200);\n}"
    },
    "wokwi-small-sound-sensor": {
      name: "KY-038 Compact Sound Sensor",
      cat: "sensor",
      voltage: "3.3V\u20135V DC",
      iface: "Analog (A0) & Digital Threshold (D0)",
      desc: "Compact sound sensor module with potentiometer for calibrating the digital trigger threshold.",
      attrs: {},
      code: "// KY-038 Sound Trigger\nvoid setup() { pinMode(7, INPUT); Serial.begin(115200); }\nvoid loop() {\n  if (digitalRead(7) == HIGH) Serial.println(\"Noise Threshold Exceeded\");\n  delay(150);\n}"
    },
    "wokwi-mpu6050": {
      name: "MPU-6050 6-Axis Accelerometer & Gyroscope",
      cat: "sensor",
      voltage: "3.3V\u20135V DC",
      iface: "I2C (Addr 0x68 / 0x69) + INT",
      desc: "6-axis IMU (3-axis accelerometer + 3-axis gyroscope) via I2C for pump bearing vibration or tilt monitoring.",
      attrs: {},
      code: "// MPU-6050 I2C Read (Adafruit_MPU6050)\n#include <Wire.h>\n#include <Adafruit_MPU6050.h>\nAdafruit_MPU6050 mpu;\nvoid setup() {\n  Serial.begin(115200);\n  mpu.begin();\n}\nvoid loop() {\n  sensors_event_t a, g, t;\n  mpu.getEvent(&a, &g, &t);\n  Serial.print(\"Ax:\"); Serial.print(a.acceleration.x);\n  Serial.print(\" Ay:\"); Serial.println(a.acceleration.y);\n  delay(250);\n}"
    },
    "wokwi-hx711": {
      name: "HX711 24-Bit Load Cell Amplifier",
      cat: "sensor",
      voltage: "2.7V\u20135V DC",
      iface: "2-Wire Serial (DT / SCK)",
      desc: "24-bit precision ADC for strain gauges / load cells, for chemical tank weighing or industrial scales.",
      attrs: {},
      code: "// HX711 Load Cell Scale (HX711.h)\n#include \"HX711.h\"\nHX711 scale;\nvoid setup() {\n  Serial.begin(115200);\n  scale.begin(3, 2); // DT=3, SCK=2\n}\nvoid loop() {\n  if (scale.is_ready()) Serial.println(scale.read());\n  delay(300);\n}"
    },
    "wokwi-ir-receiver": {
      name: "VS1838B Infrared (IR) Receiver",
      cat: "sensor",
      voltage: "3.3V\u20135V DC",
      iface: "Digital Demodulated 38kHz (DAT)",
      desc: "38 kHz infrared remote receiver (NEC protocol) for contactless panel control.",
      attrs: {},
      code: "// IR Receiver Decode (IRremote.hpp)\n#include <IRremote.hpp>\nvoid setup() {\n  Serial.begin(115200);\n  IrReceiver.begin(2, ENABLE_LED_FEEDBACK);\n}\nvoid loop() {\n  if (IrReceiver.decode()) {\n    Serial.println(IrReceiver.decodedIRData.command, HEX);\n    IrReceiver.resume();\n  }\n}"
    },
    "wokwi-ir-remote": {
      name: "NEC Infrared Remote Control",
      cat: "input",
      voltage: "Wireless IR Transmitter (38kHz)",
      iface: "Paired with wokwi-ir-receiver",
      desc: "Virtual 21-key infrared remote control (NEC protocol) for sending test commands to wokwi-ir-receiver.",
      attrs: {},
      code: "// Gunakan wokwi-ir-remote bersama wokwi-ir-receiver.\n// Setiap tombol mengirim kode perintah NEC standar (misal Power=0xA2, Play=0xA8)."
    },
    "wokwi-analog-joystick": {
      name: "2-Axis Analog Joystick + Push Switch",
      cat: "input",
      voltage: "3.3V\u20135V DC",
      iface: "2x Analog (VERT, HORZ) + Digital SEL",
      desc: "2-axis joystick (two potentiometers and a centre push button) for manual X/Y actuator control.",
      attrs: {},
      code: "// 2-Axis Analog Joystick Read\nvoid setup() { pinMode(2, INPUT_PULLUP); Serial.begin(115200); }\nvoid loop() {\n  Serial.print(\"X:\"); Serial.print(analogRead(A0));\n  Serial.print(\" Y:\"); Serial.print(analogRead(A1));\n  Serial.print(\" SW:\"); Serial.println(digitalRead(2) == LOW ? \"PRESSED\" : \"UP\");\n  delay(200);\n}"
    },
    "wokwi-rotary-dialer": {
      name: "Rotary Pulse Dialer",
      cat: "input",
      voltage: "Passive Contact Pulses",
      iface: "Pulse & Ready Contacts",
      desc: "Classic rotary pulse dialer input for simulating pulse counting or digit entry.",
      attrs: {},
      code: "// Rotary Dialer Pulse Counter\nconst int PULSE_PIN = 2;\nvoid setup() { pinMode(PULSE_PIN, INPUT_PULLUP); Serial.begin(115200); }\nvoid loop() {\n  if (digitalRead(PULSE_PIN) == LOW) { Serial.println(\"Pulse\"); delay(80); }\n}"
    },
    "wokwi-tilt-switch": {
      name: "SW-520D Tilt / Vibration Switch",
      cat: "input",
      voltage: "Passive Switch",
      iface: "2 Terminal (1, 2)",
      desc: "Metal-ball tilt/vibration switch for float position (float tilt) or mechanical vibration detection.",
      attrs: {},
      code: "// Tilt Switch Monitor\nconst int TILT = 4;\nvoid setup() { pinMode(TILT, INPUT_PULLUP); Serial.begin(115200); }\nvoid loop() {\n  Serial.println(digitalRead(TILT) == LOW ? \"TILTED\" : \"LEVEL\");\n  delay(300);\n}"
    }
  };

  function inferHardwareCategory(key) {
    if (SIMIDE_HW_DOCS_META[key] && SIMIDE_HW_DOCS_META[key].cat) return SIMIDE_HW_DOCS_META[key].cat;
    var k = String(key || "").toLowerCase();
    if (/arduino|esp32|pico|attiny|franzininho|rp2040/.test(k)) return "mcu";
    if (/ssd1306|lcd|ili9341|max7219|7segment|neopixel-matrix/.test(k)) return "display";
    if (/sr04|dht|ntc|pir|photoresistor|flame|gas|heart|sound|mpu6050|hx711|ir-receiver|ds1307/.test(k)) return "sensor";
    if (/lm2596|mosfet|level-shifter|rs485|resistor|power-supply|buck|contactor/.test(k)) return "power";
    if (/led|servo|stepper|buzzer|ks2e|relay|neopixel|pump|motor|fan/.test(k)) return "actuator";
    return "input";
  }

  function prettifyPartKey(key) {
    if (SIMIDE_HW_DOCS_META[key] && SIMIDE_HW_DOCS_META[key].name) return SIMIDE_HW_DOCS_META[key].name;
    return String(key || "")
      .replace(/^(wokwi|simide)-/i, "")
      .split("-")
      .map(function (w) { return w ? (w.length <= 3 ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1)) : ""; })
      .join(" ");
  }

  // Help reads parts from the PART LIBRARY only (Request 49): WOKWI_NATIVE_PIN_INFO / WOKWI_DIRECT_NATURAL_SIZES for
  // Wokwi-family parts, otherwise PART_CATALOG_SPECS (src/02). A part added to the library appears in Help with its
  // real Wiring drawing, IEC symbol and pin table — no Help code change needed.
  function hwPartSource(partKey) {
    var nat = (typeof WOKWI_DIRECT_NATURAL_SIZES !== "undefined") ? WOKWI_DIRECT_NATURAL_SIZES[partKey] : null;
    var pins = (typeof WOKWI_NATIVE_PIN_INFO !== "undefined") ? WOKWI_NATIVE_PIN_INFO[partKey] : null;
    var spec = (PART_CATALOG_SPECS || {})[partKey] || null;
    return {
      w: (nat && nat.w) || (spec && spec.w) || 170,
      h: (nat && nat.h) || (spec && spec.h) || 105,
      pins: pins || (spec && spec.pins) || [],
      inLibrary: !!(pins || spec)
    };
  }
  window.simideHwPartSource = hwPartSource;

  function buildSyntheticDocPart(partKey) {
    var src = hwPartSource(partKey);
    var nat = { w: src.w, h: src.h };
    var rawPins = src.pins;
    var padX = (typeof CANVAS_PAD_X !== "undefined") ? CANVAS_PAD_X : 0;
    var padY = (typeof CANVAS_PAD_Y !== "undefined") ? CANVAS_PAD_Y : 0;
    return {
      id: "hwdoc_" + String(partKey).replace(/[^a-z0-9]/gi, "_"),
      type: partKey,
      label: prettifyPartKey(partKey),
      left: -padX,
      top: -padY,
      w: nat.w,
      h: nat.h,
      rotate: 0,
      attrs: (SIMIDE_HW_DOCS_META[partKey] && SIMIDE_HW_DOCS_META[partKey].attrs) ? Object.assign({}, SIMIDE_HW_DOCS_META[partKey].attrs) : {},
      pins: rawPins.map(function (p, idx) {
        return {
          name: p.name || ("P" + (idx + 1)),
          side: p.side || "bottom",
          offset: (typeof p.x === "number") ? p.x : (16 + idx * 14),
          x: p.x,
          y: p.y,
          desc: p.desc || "",
          isExactXY: (typeof p.x === "number" && typeof p.y === "number")
        };
      })
    };
  }

  function inferPinDescription(partKey, pinName, existingDesc) {
    if (existingDesc && String(existingDesc).trim()) return String(existingDesc).trim();
    var p = String(pinName || "").trim();
    var u = p.toUpperCase();
    var k = String(partKey || "").toLowerCase();
    if (/^GND(\.\d+)?$/i.test(p)) return "Ground Reference (0V)";
    if (/^VCC$/i.test(p)) return "Supply Voltage Input (VCC)";
    if (/^5V(\.\d+)?$/i.test(p)) return "Regulated 5V Power Rail";
    if (/^3\.?3V|3V3$/i.test(p)) return "Regulated 3.3V Power Rail";
    if (/^VIN$/i.test(p)) return "External DC Input Voltage (7–12V)";
    if (/^VBUS|VSYS$/i.test(p)) return "USB / System Power Rail";
    if (/^AREF$/i.test(p)) return "Analog Reference Voltage (AREF)";
    if (/^IOREF$/i.test(p)) return "I/O Logic Reference Voltage";
    if (/^RESET|RST|RUN|EN$/i.test(p)) return "Active-Low Reset / Enable Pin";
    if (/^SCL$/i.test(p)) return "I2C Serial Clock (SCL)";
    if (/^SDA$/i.test(p)) return "I2C Serial Data (SDA)";
    if (/^TRIG$/i.test(p)) return "Ultrasonic Trigger Pulse Input (10µs HIGH)";
    if (/^ECHO$/i.test(p)) return "Ultrasonic Echo Pulse Width Output";
    if (/^TX|TXD|DI$/i.test(p)) return "UART Transmit / Driver Input";
    if (/^RX|RXD|RO$/i.test(p)) return "UART Receive / Receiver Output";
    if (/^DE|RE$/i.test(p)) return "RS-485 Driver/Receiver Enable";
    if (/^MOSI|DIN|SI$/i.test(p)) return "SPI Master-Out Slave-In (MOSI)";
    if (/^MISO|DOUT|SO$/i.test(p)) return "SPI Master-In Slave-Out (MISO)";
    if (/^SCK|CLK|SCLK$/i.test(p)) return "SPI / Shift Register Clock";
    if (/^CS|SS$/i.test(p)) return "SPI Chip Select (Active-Low)";
    if (/^PWM$/i.test(p)) return "PWM Control Input Signal";
    if (/^COM\d*$/i.test(p)) return "Relay Common Terminal (COM)";
    if (/^NO\d*$/i.test(p)) return "Relay Normally Open Contact (NO)";
    if (/^NC\d*$/i.test(p)) return "Relay Normally Closed Contact (NC)";
    if (/^IN\+|OUT\+$/i.test(p)) return "Positive DC Power Terminal (" + p + ")";
    if (/^IN-|OUT-$/i.test(p)) return "Negative DC / Ground Terminal (" + p + ")";
    if (/^A(\d+)$/i.test(p)) return "Analog Input " + u + " / Digital I/O";
    if (/^GP(\d+)$/i.test(p)) return "RP2040 General Purpose I/O " + u;
    if (/^D?(\d+)$/i.test(p)) {
      var num = parseInt(p.replace(/^D/i, ""), 10);
      if (k.indexOf("arduino-uno") !== -1 || k.indexOf("arduino-nano") !== -1) {
        if (num === 0) return "Digital Pin 0 / UART RX";
        if (num === 1) return "Digital Pin 1 / UART TX";
        if (num === 2 || num === 3) return "Digital Pin " + num + " / External Interrupt" + (num === 3 ? " / PWM (~)" : "");
        if ([5, 6, 9, 10, 11].indexOf(num) !== -1) return "Digital Pin " + num + " / PWM (~)" + (num === 10 ? " / SPI SS" : num === 11 ? " / SPI MOSI" : "");
        if (num === 12) return "Digital Pin 12 / SPI MISO";
        if (num === 13) return "Digital Pin 13 / SPI SCK / Built-in LED";
      }
      return "Digital I/O Pin " + p;
    }
    if (p === "A") return "Anode (+) / Differential A+";
    if (p === "C") return "Cathode (-) / Common";
    return "Terminal " + p;
  }

  function renderOfflineFallbackCardSvg(partKey, synth) {
    var escH = simideEscapeHtml;
    var w = Math.max(120, Math.min(280, Math.round(synth.w || 160)));
    var h = Math.max(76, Math.min(180, Math.round(synth.h || 100)));
    var cat = inferHardwareCategory(partKey);
    var bodyFill = cat === "mcu" ? "#0f4c81" : (cat === "display" ? "#0f172a" : (cat === "sensor" ? "#1e3a5f" : (cat === "power" ? "#14532d" : "#1e293b")));
    var strokeCol = cat === "mcu" ? "#38bdf8" : (cat === "power" ? "#4ade80" : (cat === "display" ? "#60a5fa" : "#94a3b8"));
    var pins = synth.pins || [];
    var pinDots = "";
    var maxPins = Math.min(pins.length, 24);
    for (var i = 0; i < maxPins; i++) {
      var px = 14 + (i % 12) * Math.max(8, Math.floor((w - 28) / Math.min(12, Math.max(1, maxPins))));
      var py = (i < 12) ? (h - 9) : 9;
      pinDots += '<circle cx="' + px + '" cy="' + py + '" r="2.6" fill="#fbbf24" stroke="#0f172a" stroke-width="0.8"/>';
    }
    var shortTitle = prettifyPartKey(partKey).slice(0, 22);
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '">' +
      '<rect x="3" y="3" width="' + (w - 6) + '" height="' + (h - 6) + '" rx="7" fill="' + bodyFill + '" stroke="' + strokeCol + '" stroke-width="1.8"/>' +
      '<rect x="12" y="18" width="' + (w - 24) + '" height="' + Math.max(24, h - 36) + '" rx="4" fill="rgba(15,23,42,0.55)" stroke="rgba(148,163,184,0.35)" stroke-width="1"/>' +
      '<text x="' + (w / 2) + '" y="' + (h / 2 - 2) + '" text-anchor="middle" fill="#f8fafc" font-family="ui-sans-serif,system-ui,sans-serif" font-size="10.5" font-weight="700">' + escH(shortTitle) + '</text>' +
      '<text x="' + (w / 2) + '" y="' + (h / 2 + 12) + '" text-anchor="middle" fill="#94a3b8" font-family="ui-monospace,monospace" font-size="8.5">' + escH(partKey) + '</text>' +
      pinDots +
    '</svg>';
  }

  function renderPartPreviewThumb(partKey, maxW, maxH, mode) {
    var synth = buildSyntheticDocPart(partKey);
    var prevMode = (typeof simState !== "undefined") ? simState.canvasMode : "wiring";
    try {
      if (mode === "iec" && typeof renderIecSchematicSymbolSvg === "function") {
        var svgHtml = renderIecSchematicSymbolSvg(synth, null, 200, null);
        return '<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;overflow:hidden;">' +
          '<div style="max-width:' + maxW + 'px;max-height:' + maxH + 'px;display:flex;align-items:center;justify-content:center;">' + svgHtml + '</div></div>';
      }
      if (typeof simState !== "undefined") simState.canvasMode = "wiring";
      if (typeof simideRenderPartVisualDetailed === "function") {
        var det = simideRenderPartVisualDetailed(synth, { view: "help-doc-" + (mode || "wiring") });
        var htmlStr = String(det.html || "");
        if (htmlStr.trim()) { // the real part markup: SVG drawing or a live status card (P49) — never a generic placeholder
          var w = Math.max(24, (det.eff && det.eff.w) || synth.w || 160);
          var h = Math.max(24, (det.eff && det.eff.h) || synth.h || 100);
          var scale = Math.min((maxW / w), (maxH / h), 1.35);
          return '<div style="width:' + Math.round(w * scale) + 'px;height:' + Math.round(h * scale) + 'px;position:relative;overflow:visible;flex-shrink:0;">' +
            '<div style="width:' + w + 'px;height:' + h + 'px;transform:scale(' + scale.toFixed(4) + ');transform-origin:top left;pointer-events:none;">' + htmlStr + '</div></div>';
        }
      }
      return renderOfflineFallbackCardSvg(partKey, synth);
    } catch (e) {
      return renderOfflineFallbackCardSvg(partKey, synth);
    } finally {
      if (typeof simState !== "undefined") simState.canvasMode = prevMode;
    }
  }

  // Code example generated from the part's OWN pins (Request 49): power pins are listed as wiring notes, every
  // signal pin gets a constant + pinMode by role (inputs read, outputs driven, buses noted) so a new library part has a
  // part-specific example without new Help code.
  function buildFallbackCodeExample(partKey, pins) {
    var name = prettifyPartKey(partKey);
    var list = (pins || []).map(function (p) { return String(p.name || ""); }).filter(Boolean);
    var isPwr = function (n) { return /^(GND|VCC|VDD|VSS|5V|3V3|3\.3V|VIN|VBUS|VSYS|AREF|IOREF|V\+|V-|V_PLUS|VIN_PLUS|VIN_GND|VOUT|VOUT_\w+|GND_\w+|\w+_GND|24V\+|12V\+|5V\+|AC_L|AC_N|PE|L\d|T\d|L|N)(\.\d+)?$/i.test(n); };
    var isBus = function (n) { return /^(SDA|SCL|TX\d*|RX\d*|TXD|RXD|MOSI|MISO|SCK|CS|SS|DIN|DOUT|CLK|A|B|BUS_A|BUS_B|D\+|D-)$/i.test(n); };
    var isOut = function (n) { return /(PWM|IN\d*$|^IN|EN|DE|RE|TRIG|COIL|A1|A2|CTRL|STEP|DIR|LED|R$|G$|B$|DI)/i.test(n) && !/^(DIN)$/i.test(n); };
    var sig = list.filter(function (n) { return !isPwr(n) && !isBus(n); });
    var ident = function (n) { return n.toUpperCase().replace(/[^A-Z0-9]+/g, "_").replace(/^(\d)/, "P$1") + "_PIN"; };
    var lines = ["// " + name + " (" + partKey + ") — pin map generated from the SimIDE part library", "// Pins: " + (list.join(", ") || "(none)")];
    var pw = list.filter(isPwr), bus = list.filter(isBus);
    if (pw.length) lines.push("// Power / ground: " + pw.join(", ") + " — wire to the matching supply rails");
    if (bus.length) lines.push("// Bus pins: " + bus.join(", ") + " — use the board's hardware bus pins (Wire / Serial / SPI)");
    var n = 2;
    sig.forEach(function (p) { lines.push("const int " + ident(p) + " = " + (n++) + "; // " + partKey + ":" + p + (isOut(p) ? " (output from the MCU)" : " (input to the MCU)")); });
    lines.push("", "void setup() {", "  Serial.begin(115200);");
    sig.forEach(function (p) { lines.push("  pinMode(" + ident(p) + ", " + (isOut(p) ? "OUTPUT" : "INPUT") + ");"); });
    lines.push("  Serial.println(F(\"" + name.replace(/"/g, "'") + " ready\"));", "}", "", "void loop() {");
    sig.forEach(function (p) { lines.push(isOut(p) ? "  digitalWrite(" + ident(p) + ", !digitalRead(" + ident(p) + "));" : "  Serial.print(F(\"" + p + "=\")); Serial.println(digitalRead(" + ident(p) + "));"); });
    lines.push("  delay(500);", "}");
    return lines.join("\n");
  }


  // Every part type in the library, one entry per physical part: "simide-x" aliases of a "wokwi-x" part are merged.
  window.simideHardwareCatalogKeys = simideBind__("simideHardwareCatalogKeys", function () {
    var specs = PART_CATALOG_SPECS || {};
    var keys = Object.keys(specs);
    if (typeof WOKWI_NATIVE_PIN_INFO !== "undefined") Object.keys(WOKWI_NATIVE_PIN_INFO).forEach(function (k) { if (keys.indexOf(k) < 0) keys.push(k); });
    return keys.filter(function (k) {
      if (/^simide-/.test(k)) {
        var w = k.replace(/^simide-/, "wokwi-");
        if (keys.indexOf(w) >= 0 && (specs[k] === specs[w] || (typeof WOKWI_NATIVE_PIN_INFO !== "undefined" && WOKWI_NATIVE_PIN_INFO[w]))) return false;
      }
      return true;
    });
  });

  window.simideGetHardwareCatalogList = simideBind__("simideGetHardwareCatalogList", function () {
    var keys = simideHardwareCatalogKeys();
    return keys.map(function (k) {
      var meta = SIMIDE_HW_DOCS_META[k] || {};
      var pins = hwPartSource(k).pins;
      var cat = inferHardwareCategory(k);
      return {
        key: k,
        name: prettifyPartKey(k),
        cat: cat,
        catLabel: SIMIDE_HW_CAT_LABELS[cat] || "Hardware",
        pinCount: pins.length,
        voltage: meta.voltage || "3.3V / 5V Compatible",
        iface: meta.iface || (pins.length + " pins"),
        desc: meta.desc || ("Component " + prettifyPartKey(k) + " (" + k + ") fully supported offline in SimIDE Wiring (1:1) and IEC 60617 Schematic.")
      };
    });
  });

  window.__simideHwActiveCat = "all";
  window.__simideHwSearchQuery = "";

  window.simideSelectHardwareCategory = function (cat) {
    window.__simideHwActiveCat = cat || "all";
    document.querySelectorAll(".hw-cat-btn").forEach(function (b) {
      var active = b.getAttribute("data-hw-cat") === window.__simideHwActiveCat;
      b.className = active
        ? "hw-cat-btn px-2.5 py-1 rounded-full bg-cyan-500/20 text-cyan-200 border border-cyan-500/40 font-semibold cursor-pointer"
        : "hw-cat-btn px-2.5 py-1 rounded-full bg-slate-900 text-slate-300 border border-slate-700 hover:bg-slate-800 cursor-pointer";
    });
    simideRenderHardwareCatalog();
  };

  window.simideFilterHardwareCatalog = function (q) {
    window.__simideHwSearchQuery = String(q || "").trim().toLowerCase();
    simideRenderHardwareCatalog();
  };

  window.simideRenderHardwareCatalog = simideBind__("simideRenderHardwareCatalog", function () {
    var grid = document.getElementById("hwCatalogGrid");
    if (!grid) return;
    window.__simideHwCatalogRendered = true;
    var list = simideGetHardwareCatalogList();
    var cat = window.__simideHwActiveCat || "all";
    var q = window.__simideHwSearchQuery || "";
    var filtered = list.filter(function (item) {
      if (cat !== "all" && item.cat !== cat) return false;
      if (!q) return true;
      return (item.key + " " + item.name + " " + item.catLabel + " " + item.desc).toLowerCase().includes(q);
    });
    var badge = document.getElementById("hwCatalogCountBadge");
    if (badge) badge.textContent = filtered.length + " / " + list.length + " Parts";

    if (!filtered.length) {
      grid.innerHTML = '<div class="col-span-full text-center py-8 text-xs text-slate-400 bg-slate-900/60 rounded-xl border border-slate-800">No hardware matches the filter.</div>';
      return;
    }

    var escH = simideEscapeHtml;
    var escA = simideEscapeAttr;
    grid.innerHTML = filtered.map(function (item) {
      var thumb = renderPartPreviewThumb(item.key, 170, 84, "thumb");
      return '<button type="button" data-hw-key="' + escA(item.key) + '" onclick="window.simideOpenHardwarePartDoc(this.dataset.hwKey)" ' +
        'class="hw-catalog-card group text-left bg-slate-900/80 hover:bg-slate-900 border border-slate-800 hover:border-cyan-500/50 rounded-xl p-3 transition flex flex-col gap-2 cursor-pointer">' +
        '<div class="h-24 w-full rounded-lg bg-slate-950/80 border border-slate-800/80 flex items-center justify-center overflow-hidden p-1.5">' + thumb + '</div>' +
        '<div class="flex items-start justify-between gap-2">' +
          '<div class="font-bold text-xs text-white group-hover:text-cyan-300 leading-snug">' + escH(item.name) + '</div>' +
          '<span class="px-1.5 py-0.5 rounded bg-slate-800 text-[9px] text-slate-300 mono shrink-0">' + item.pinCount + ' pins</span>' +
        '</div>' +
        '<div class="flex items-center justify-between text-[10px]">' +
          '<code class="mono text-cyan-400/90 truncate">' + escH(item.key) + '</code>' +
          '<span class="text-slate-500 shrink-0">' + escH(item.catLabel) + '</span>' +
        '</div>' +
      '</button>';
    }).join("");
  });

  window.simideResolveHardwareDocKey = simideBind__("simideResolveHardwareDocKey", function (partType) {
    var raw = String(partType || "").trim().toLowerCase();
    if (typeof WOKWI_NATIVE_PIN_INFO !== "undefined" && WOKWI_NATIVE_PIN_INFO[raw]) return raw;
    if ((PART_CATALOG_SPECS || {})[raw] && simideHardwareCatalogKeys().indexOf(raw) >= 0) return raw;
    if (SIMIDE_HW_ALIAS_MAP[raw]) return SIMIDE_HW_ALIAS_MAP[raw];
    var asWokwi = raw.replace(/^simide-/, "wokwi-");
    if (typeof WOKWI_NATIVE_PIN_INFO !== "undefined" && WOKWI_NATIVE_PIN_INFO[asWokwi]) return asWokwi;
    return raw;
  });

  window.simideCloseHardwarePartDoc = function () {
    var catView = document.getElementById("hwCatalogView");
    var detView = document.getElementById("hwPartDetailView");
    if (detView) detView.classList.add("hidden");
    if (catView) catView.classList.remove("hidden");
    if (!window.__simideHwCatalogRendered) simideRenderHardwareCatalog();
  };

  window.simideOpenHardwarePartDoc = simideBind__("simideOpenHardwarePartDoc", function (partTypeOrKey, livePartObj) {
    // Switch to Help (?) tab if not active
    var guideBtn = document.querySelector('[data-tab="guide"]');
    var guideTab = document.getElementById("tab-guide");
    if (guideBtn && guideTab && guideTab.classList.contains("hidden")) {
      guideBtn.click();
    }
    if (typeof simideSelectHelpSection === "function") {
      simideSelectHelpSection("supported-hardware");
    }

    var key = simideResolveHardwareDocKey(partTypeOrKey);
    var srcLib = hwPartSource(key);
    var pins = srcLib.inLibrary ? srcLib.pins : ((livePartObj && Array.isArray(livePartObj.pins)) ? livePartObj.pins : []);
    var meta = SIMIDE_HW_DOCS_META[key] || {};
    var cat = inferHardwareCategory(key);
    var title = meta.name || (livePartObj && livePartObj.label) || prettifyPartKey(key);
    var desc = meta.desc || ("Hardware reference for " + title + " (" + key + ") in SimIDE. Supports offline simulation, 1:1 Wiring view and IEC 60617 schematic symbols.");
    var nat = srcLib.inLibrary ? { w: srcLib.w, h: srcLib.h } : { w: (livePartObj && livePartObj.w) || 170, h: (livePartObj && livePartObj.h) || 105 };

    var catView = document.getElementById("hwCatalogView");
    var detView = document.getElementById("hwPartDetailView");
    if (catView) catView.classList.add("hidden");
    if (detView) detView.classList.remove("hidden");

    var escH = simideEscapeHtml;
    var elTitle = document.getElementById("hwDetailTitle");
    var elDesc = document.getElementById("hwDetailDesc");
    var elType = document.getElementById("hwDetailTypeBadge");
    var elCat = document.getElementById("hwDetailCatBadge");
    var elDim = document.getElementById("hwDetailDimBadge");
    var elSpecs = document.getElementById("hwDetailSpecsRow");
    var elPinCount = document.getElementById("hwDetailPinCount");
    var elPinBody = document.getElementById("hwDetailPinTableBody");
    var elWiringPrev = document.getElementById("hwDetailWiringPreview");
    var elIecPrev = document.getElementById("hwDetailIecPreview");
    var elDiag = document.getElementById("hwDetailDiagramJson");
    var elCode = document.getElementById("hwDetailCodeExample");

    if (elTitle) elTitle.textContent = title;
    if (elDesc) elDesc.textContent = desc;
    if (elType) elType.textContent = key;
    if (elCat) elCat.textContent = SIMIDE_HW_CAT_LABELS[cat] || "Hardware";
    if (elDim) elDim.textContent = Math.round(nat.w) + " × " + Math.round(nat.h) + " px";
    if (elSpecs) {
      elSpecs.innerHTML =
        '<span class="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-300">⚡ ' + escH(meta.voltage || "3.3V / 5V") + '</span>' +
        '<span class="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-300">🔌 ' + escH(meta.iface || (pins.length + " pins")) + '</span>';
    }
    if (elWiringPrev) elWiringPrev.innerHTML = renderPartPreviewThumb(key, 320, 195, "wiring");
    if (elIecPrev) elIecPrev.innerHTML = renderPartPreviewThumb(key, 300, 195, "iec");

    if (elPinCount) elPinCount.textContent = pins.length + " pins";
    if (elPinBody) {
      if (!pins.length) {
        elPinBody.innerHTML = '<tr><td colspan="4" class="px-3 py-3 text-center text-slate-500">No pin metadata registered for this component.</td></tr>';
      } else {
        elPinBody.innerHTML = pins.map(function (p, idx) {
          return '<tr class="hover:bg-slate-800/40">' +
            '<td class="px-3 py-1.5 mono text-slate-500">' + (idx + 1) + '</td>' +
            '<td class="px-3 py-1.5 mono font-bold text-cyan-300">' + escH(p.name || "-") + '</td>' +
            '<td class="px-3 py-1.5 mono text-[11px] text-slate-400">' + escH(p.side || "custom") + '</td>' +
            '<td class="px-3 py-1.5 text-slate-200">' + escH(inferPinDescription(key, p.name, p.desc)) + '</td>' +
          '</tr>';
        }).join("");
      }
    }

    var diagObj = {
      type: key,
      id: key.replace(/^(wokwi|simide)-/, "").replace(/[^a-z0-9]/gi, "") + "1",
      top: 120,
      left: 160,
      attrs: meta.attrs || {}
    };
    if (elDiag) elDiag.textContent = JSON.stringify(diagObj, null, 2);
    if (elCode) elCode.textContent = meta.code || buildFallbackCodeExample(key, pins);

    var host = document.getElementById("helpDocsContent");
    if (host) host.scrollTop = 0;
  });

  window.simideFilterHelpDocs = function (query) {
    var q = String(query || "").trim().toLowerCase();
    var firstMatch = null;
    document.querySelectorAll(".help-nav-btn").forEach(function (b) {
      var sec = b.getAttribute("data-help-sec");
      var panel = document.querySelector('.help-doc-panel[data-help-panel="' + sec + '"]');
      var text = ((b.textContent || "") + " " + (panel ? panel.textContent : "")).toLowerCase();
      var match = !q || text.includes(q);
      b.classList.toggle("hidden", !match);
      if (match && !firstMatch) firstMatch = sec;
    });
    if (q && firstMatch) simideSelectHelpSection(firstMatch);
  };

  window.simideCopyHelpCode = function (btn) {
    var card = btn && btn.closest ? btn.closest(".bg-slate-900") : null;
    var pre = card ? card.querySelector("pre") : null;
    if (!pre) return;
    var txt = pre.textContent || "";
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      navigator.clipboard.writeText(txt).catch(function () {});
    }
    var orig = btn.textContent;
    btn.textContent = "Copied ✓";
    setTimeout(function () { btn.textContent = orig; }, 1200);
  };

  // Desktop OS-Adaptive Titlebar / Menu Bar Adapter (macOS AppKit live traffic lights + Windows Win32/DWM Segoe Fluent/MDL2 + Snap Layouts, Request 57 & 58)
  window.simideSetWindowMaximized = simideBind__("simideSetWindowMaximized", function (isMaximized) {
    try {
      var bMax = document.getElementById("btnWinMax");
      var gMax = document.getElementById("winGlyphMax");
      var flag = !!isMaximized;
      if (bMax) {
        bMax.dataset.maximized = flag ? "1" : "0";
        bMax.title = flag ? "Restore Down" : "Maximize";
      }
      if (gMax) {
        gMax.textContent = flag ? "\uE923" : "\uE922";
      }
    } catch (e) {}
  });

  window.simideApplyOsTitlebarMetrics = simideBind__("simideApplyOsTitlebarMetrics", function (metrics) {
    try {
      if (!metrics || !metrics.platform) return;
      var row1 = document.getElementById("simideMenuBarRow1");
      var sp = document.getElementById("simideMacTrafficSpacer");
      var sep = document.getElementById("simideMacTrafficSep");
      var wc = document.getElementById("simideWinControls");

      if (metrics.platform === "Darwin" && metrics.macos_transparent_titlebar !== false) {
        if (wc) wc.classList.add("hidden");
        // Request 59: in full screen macOS hides the traffic lights — no spacer then
        if (metrics.fullscreen) {
          if (sp) sp.classList.add("hidden");
          if (sep) sep.classList.add("hidden");
          if (row1) { row1.dataset.osAdaptive = "macos-fullscreen"; row1.style.height = ""; }
          return;
        }
        if (sp) {
          sp.classList.remove("hidden");
          var tw = Number(metrics.traffic_lights_width_px);
          if (isFinite(tw) && tw >= 54 && tw <= 120) {
            sp.style.width = Math.round(tw) + "px";
          }
        }
        if (sep) sep.classList.remove("hidden");
        if (row1) {
          var th = Number(metrics.titlebar_height_px);
          if (isFinite(th) && th >= 30 && th <= 44) {
            row1.style.height = Math.max(38, Math.round(th)) + "px"; // P62: never shorter than the 28px quick-access buttons + padding
          }
          row1.dataset.osAdaptive = "macos";
          row1.dataset.adaptiveSource = String(metrics.adaptive_source || "appkit");
        }
      } else if (metrics.platform === "Windows" && (metrics.native_nc_frame || metrics.frameless)) {
        if (sp) sp.classList.add("hidden");
        if (sep) sep.classList.add("hidden");
        if (wc) {
          wc.classList.remove("hidden");
          var bw = Number(metrics.button_width_px);
          if (isFinite(bw) && bw >= 36 && bw <= 60) {
            wc.style.setProperty("--simide-win-btn-w", Math.round(bw) + "px");
          }
          if (metrics.icon_font_family) {
            wc.style.fontFamily = String(metrics.icon_font_family);
          }
          var hasWinFont = true;
          try {
            if (document.fonts && typeof document.fonts.check === "function") {
              hasWinFont = document.fonts.check("10px 'Segoe Fluent Icons'") || document.fonts.check("10px 'Segoe MDL2 Assets'");
            }
          } catch (_fe) {}
          var glyphs = wc.querySelectorAll(".win-os-glyph");
          var svgs = wc.querySelectorAll(".win-svg-fallback");
          for (var i = 0; i < glyphs.length; i++) glyphs[i].classList.toggle("hidden", !hasWinFont);
          for (var j = 0; j < svgs.length; j++) svgs[j].classList.toggle("hidden", hasWinFont);
        }
        if (row1) {
          var ch = Number(metrics.caption_height_px);
          if (isFinite(ch) && ch >= 32 && ch <= 44) {
            row1.style.height = Math.round(ch) + "px";
          }
          row1.dataset.osAdaptive = "windows";
          row1.dataset.snapLayouts = metrics.snap_layouts_supported ? "1" : "0";
          row1.dataset.adaptiveSource = String(metrics.adaptive_source || "win32");
        }
        simideSetWindowMaximized(!!metrics.is_maximized);
      }
    } catch (e) {}
  });

  window.simideInitDesktopTitlebar = simideBind__("simideInitDesktopTitlebar", async function () {
    try {
      var api = window.pywebview && window.pywebview.api;
      if (!api || typeof api.get_runtime_info !== "function") return;
      var info = await api.get_runtime_info();
      if (!info || !info.platform) return;
      var metrics = info.os_titlebar || (typeof api.get_os_titlebar_metrics === "function" ? await api.get_os_titlebar_metrics() : null);
      if (!metrics) {
        metrics = {
          platform: info.platform,
          macos_transparent_titlebar: !!info.macos_transparent_titlebar,
          frameless: !!info.frameless,
          native_nc_frame: !!info.frameless
        };
      }
      simideApplyOsTitlebarMetrics(metrics);

      if (info.platform === "Windows") {
        window.__simideNativeShell = "windows-pywebview"; // Request 60: Row 1 drag / double-click below
        var bMin = document.getElementById("btnWinMin");
        var bMax = document.getElementById("btnWinMax");
        var bCls = document.getElementById("btnWinClose");
        if (bMin && !bMin._simideBound) {
          bMin._simideBound = true;
          bMin.addEventListener("click", function () { api.window_minimize && api.window_minimize(); });
        }
        if (bMax && !bMax._simideBound) {
          bMax._simideBound = true;
          bMax.addEventListener("click", async function () {
            if (!api.window_toggle_maximize) return;
            var res = await api.window_toggle_maximize();
            if (res && typeof res.maximized === "boolean") simideSetWindowMaximized(res.maximized);
          });
        }
        if (bCls && !bCls._simideBound) {
          bCls._simideBound = true;
          bCls.addEventListener("click", function () { api.window_close && api.window_close(); });
        }
      }
    } catch (e) {}
  });

  window.addEventListener("keydown", function (e) {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && String(e.key || "").toLowerCase() === "o") {
      var tag = (e.target && e.target.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select") return;
      e.preventDefault();
      if (typeof simideOpenProjectManager === "function") simideOpenProjectManager();
    }
  });

  // Request 59: native macOS shell (SimIDE.app, WKWebView). The window's title bar is transparent and full-size, so
  // Row 1 IS the title bar: the app pushes live traffic-light metrics here and Row 1 asks the window to drag / zoom.
  function nativeWin(cmd) {
    try { window.webkit.messageHandlers.simideWindow.postMessage({ cmd: cmd }); return true; } catch (e) { return false; }
  }
  window.simideNativeTitlebar = function (metrics) {
    window.__simideNativeShell = "macos-wkwebview";
    simideApplyOsTitlebarMetrics(Object.assign({ platform: "Darwin", macos_transparent_titlebar: true }, metrics || {}));
  };
  function isDragSurface(target) {
    var row1 = document.getElementById("simideMenuBarRow1");
    if (!row1 || !target || !row1.contains(target)) return false;
    // controls stay clickable; everything else in Row 1 (empty space, project title, spacer) moves the window
    return !(target.closest && target.closest("button, a, input, select, textarea, label, [role='button'], [contenteditable='true'], [data-no-drag]"));
  }
  document.addEventListener("mousedown", function (e) {
    var shell = window.__simideNativeShell;
    if (e.button !== 0 || !shell || !isDragSurface(e.target)) return;
    var api = window.pywebview && window.pywebview.api;
    if (shell === "macos-wkwebview") {
      e.preventDefault();
      if (e.detail >= 2) nativeWin("zoom"); else nativeWin("drag"); // double-click title bar = Zoom (macOS)
    } else if (shell === "windows-pywebview" && api) {
      // Windows: start the native move loop only once the mouse really moves (a click / double-click stays a click)
      e.preventDefault();
      if (e.detail >= 2) {
        // double-click on the title bar = Maximize / Restore (Windows)
        winDrag = null;
        if (api.window_toggle_maximize) api.window_toggle_maximize().then(function (r) { if (r && typeof r.maximized === "boolean") simideSetWindowMaximized(r.maximized); });
        return;
      }
      winDrag = { x: e.screenX, y: e.screenY };
    }
  }, true);
  var winDrag = null;
  document.addEventListener("mousemove", function (e) {
    if (!winDrag) return;
    if (!(e.buttons & 1)) { winDrag = null; return; }
    if (Math.abs(e.screenX - winDrag.x) + Math.abs(e.screenY - winDrag.y) < 4) return;
    winDrag = null;
    var api = window.pywebview && window.pywebview.api;
    if (api && api.window_start_drag) api.window_start_drag();
  }, true);
  document.addEventListener("mouseup", function () { winDrag = null; }, true);


  window.addEventListener("pywebviewready", function () {
    simideInitDesktopTitlebar();
  });

  window.addEventListener("DOMContentLoaded", function () {
    setTimeout(refreshProjectWorkspaceMeta, 250);
    setTimeout(simideInitDesktopTitlebar, 300);
  });
})();


// ===================================================================================
// P91: Settings dialog (⚙ in the menu bar) — EPLAN style: category tree | settings | Close.
// Display theme + simulation engine (moved from the Adjust tab) and page/sheet settings
// (moved from the Page Navigator). Buttons keep their ids, so existing handlers still apply.
// ===================================================================================
(function () {
  const PATHS = { display: "User › Display", simulation: "User › Simulation", shortcuts: "User › Shortcuts", cover: "Project › Cover page", abbreviations: "Project › Abbreviations", pages: "Project › Pages & sheets" };
  function pageSettingsHtml() {
    const escH = simideEscapeHtml || String;
    const frameOn = (typeof window.simidePageFrameOf === "function" && typeof currentSchematic !== "undefined") ? window.simidePageFrameOf(currentSchematic).show : false;
    const sheet = (simideProjectSheetFormat ? simideProjectSheetFormat() : { size: "" }).size || "";
    const paperOn = !!(simidePaperLook && simidePaperLook());
    const row = (label, desc, btn) => `<div class="flex items-center justify-between gap-3 py-2 border-b border-slate-700/70"><div><div class="font-semibold text-slate-100">${label}</div><div class="text-[11px] text-slate-400">${desc}</div></div>${btn}</div>`;
    const b = "rounded cursor-pointer shrink-0\" style=\"min-width:72px;padding:3px 12px;background:#334155;border:1px solid #64748b;color:#f1f5f9;font-size:11.5px";
    return `<div class="text-[13px] font-semibold text-slate-100">Pages &amp; sheets</div>
      <div class="text-[11px] text-slate-400 -mt-1">Applies to every page of the project.</div>
      ${row("Page frame", "Numbered columns / lettered rows for cross-references /page.column.", `<button type="button" data-page-tool="frame" onclick="window.simideSetPageFrameVisible(${frameOn ? "false" : "true"}); window.simideRenderPageSettings()" class="${b}">${frameOn ? "ON" : "OFF"}</button>`)}
      ${row("Paper look", "Draw the page area like paper on the canvas.", `<button type="button" data-page-tool="paper-look" onclick="window.simideSetPaperLook && window.simideSetPaperLook(!(window.simidePaperLook && window.simidePaperLook())); window.simideRenderPageSettings()" class="${b}">${paperOn ? "ON" : "OFF"}</button>`)}
      ${row("Default sheet", "Paper for pages without their own size.", `<button type="button" data-page-tool="sheet-default" onclick="window.simidePromptProjectSheet && window.simidePromptProjectSheet(); setTimeout(window.simideRenderPageSettings, 300)" class="${b}">${escH(sheet || "Choose…")}</button>`)}
      ${row("Page background", "Colour that fills the page frame (canvas, PDF and print).", `<button type="button" data-page-tool="page-bg" onclick="window.simideOpenPageBackgroundDialog && window.simideOpenPageBackgroundDialog()" class="${b}">Edit…</button>`)}
      ${row("Title block layout", "Rectangles, text and attributes of the title block.", `<button type="button" data-page-tool="title-block" onclick="window.simideOpenTitleBlockEditor ? window.simideOpenTitleBlockEditor() : window.simideEditTitleBlock()" class="${b}">Edit…</button>`)}
      ${row("Title block properties", "Attribute | value: project, drawn by, revision …", `<button type="button" data-page-tool="title-props" onclick="window.simideOpenTitleBlockProperties && window.simideOpenTitleBlockProperties()" class="${b}">Edit…</button>`)}`;
  }
  window.simideRenderPageSettings = simideBind__("simideRenderPageSettings", function () {
    const box = document.getElementById("settingsPagesTools");
    if (box) box.innerHTML = pageSettingsHtml();
  });
  window.simideShowSettingsCategory = simideBind__("simideShowSettingsCategory", function (cat) {
    if (!PATHS[cat]) cat = "display";
    document.querySelectorAll("[data-settings-sec]").forEach(s => s.classList.toggle("hidden", s.getAttribute("data-settings-sec") !== cat));
    document.querySelectorAll("[data-settings-cat]").forEach(b => b.classList.toggle("is-active", b.getAttribute("data-settings-cat") === cat));
    const path = document.getElementById("simideSettingsPath");
    if (path) path.textContent = PATHS[cat];
    if (cat === "pages") simideRenderPageSettings();
    if (cat === "abbreviations" && typeof simideRenderAbbrSettings === "function") simideRenderAbbrSettings();
    if (cat === "cover" && typeof simideRenderCoverSettings === "function") simideRenderCoverSettings();
    if (cat === "shortcuts" && typeof simideRenderShortcutSettings === "function") simideRenderShortcutSettings();
    window.__simideSettingsCat = cat;
  });
  window.simideOpenSettings = function (cat) {
    const dlg = document.getElementById("simideSettingsDialog");
    if (!dlg) return;
    dlg.classList.remove("hidden"); dlg.classList.add("flex");
    simideShowSettingsCategory(cat || window.__simideSettingsCat || "display");
  };
  window.simideCloseSettings = simideBind__("simideCloseSettings", function () {
    const dlg = document.getElementById("simideSettingsDialog");
    if (dlg) { dlg.classList.add("hidden"); dlg.classList.remove("flex"); }
  });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape") { const d = document.getElementById("simideSettingsDialog"); if (d && !d.classList.contains("hidden")) simideCloseSettings(); }
  });
})();

// FND-A2 M2: triggerCanvasPanelButton is a late-bound hook (tools/refactor/window_hook.js). The implementation is installed by this module
// and may be wrapped by others through simideSwap__triggerCanvasPanelButton; it lives on the hoisted dispatcher, so the hook can be imported
// and called before this module has run (it does nothing until an implementation is installed).
export function triggerCanvasPanelButton(...args) {
  const impl = /** @type {any} */ (triggerCanvasPanelButton).__impl;
  return typeof impl === "function" ? impl.apply(this, args) : undefined;
}
export function simideSwap__triggerCanvasPanelButton(fn) {
  const prev = /** @type {any} */ (triggerCanvasPanelButton).__impl;
  /** @type {any} */ (triggerCanvasPanelButton).__impl = fn;
  return prev;
}
export function simideCurrent__triggerCanvasPanelButton() {
  return /** @type {any} */ (triggerCanvasPanelButton).__impl;
}
window.triggerCanvasPanelButton = triggerCanvasPanelButton;
