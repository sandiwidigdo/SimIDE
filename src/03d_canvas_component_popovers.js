import "./03c_canvas_wire_router.js";
import { WOKWI_BOARDS, currentSchematic, isPartSubAssembly, openSubAssemblyView, simState, simideSet__currentSchematic } from "./02_boards_and_subassembly_presets.js";
import { getPartModeLeft, getPartModeTop, setPartModeCoords } from "./02c_wokwi_pin_catalog_and_layout.js";
import { PART_CATALOG_SPECS, getActiveSchemPageId, getEffectivePartLayout, getPartSchemPageId, getSchemPageObjById, getSchematicPages, getVisiblePartsForSchematicMode, isConnectionCrossPageInSchematic, movePartToSchematicPage } from "./02d_schematic_pages_and_part_specs.js";
import { SELECTION_FIELDS, SIMILAR_BY, VARIES, commonField, groupLockTarget, setFieldOnParts, similarPartIds } from "./modules/selection.mjs";
import { isCircuitPage } from "./modules/design_export.mjs";
import { CANVAS_PAD_X, CANVAS_PAD_Y, appendSerialLog, getDynamicWireImpactForConnection, getExpectedConnectionsForPreset, getIecDesignatorForPart, isRoleConnected, setConnModeWaypoints, showToast, simideA, simideH, simideJsArg, simideNormalizeDeviceTag, simideNotifySchematicChanged, simideSetPartDeviceTag } from "./03_canvas_svg_and_wiring.js";
import { sanitizeSimIdeType } from "./03b_canvas_part_renderers.js";
import { arrangeSchematicWiresAndParts, isSchematicPartLocked, renderSchematicWires, syncWirePopoverLockUi } from "./03c_canvas_wire_router.js";
import { evaluateCircuitVerification, isSchematicSymbolMode, syncWirePopoverSchemModeUi } from "./03e_canvas_erc_crossprobe.js";
import { pushTelemetryToLocalDashboard, saveAllNodeJsonFiles, serializeCleanSchematicObject, stepFirmwareSimulation, syncDiagramJsonTextFromSchematic } from "./04_json_sync_and_firmware_sim.js";
import { simideSwap__showToast } from "./03_canvas_svg_and_wiring.js";
import { renderSchematicCanvas } from "./03b4_part_render_api_and_live_canvas.js";
import { simideFillConductorDataForm, simideSetPartAbbreviation, simideSetPartFunctionAndLink } from "./03k_iec_annotations.js";
import { simideEscapeHtml } from "./00_simide_core_utils.js";
import { simideOpenHardwarePartDoc } from "./05_project_tree_and_node_bundle.js";
import { SIMIDE_POPOVER_SECTIONS } from "./03d2_component_popover_sections.js";
import { centerViewportOnSchematic, pushSchematicHistory, saveComponentToCustomPartLibrary } from "./06_cad_paper_layout_and_custom_parts.js";
import { classifyInoRoleAndBoard, loadNodeIntoWorkspace, renderProjectTreeSidebar, saveTreeToLocalStorage } from "./05b_project_tree_sidebar.js";
import { simideSwap__pushSchematicHistory } from "./06_cad_paper_layout_and_custom_parts.js";
// FND-A2 M2 step C: names this module publishes on window, also exported (tools/refactor/promote_window_names.js)
export let cancelActiveWireRouting, deleteSchematicPartById, duplicateSchematicPartById, generateSchematicFromActiveIno, generateSchematicFromNodeIno, getInoAutoGenConfig, rotateSchematicPartById, saveInoAutoGenConfig, setSelectedWireColor, simideClearSelection, simideIsPartSelected, simidePartClick, simideRenderShortcutSettings, simideSaveShortcuts, simideSelectInRect, simideSelectedPartIds, simideSetSelection, simideShortcutMod, simideShortcuts, simideToggleCanvasSelectMode, syncInoAutoGenPopoverUi, toggleInoAutoGenPopover, toggleSchematicPartLock, updateComponentPopoverLockBtnUI, updateInoAutoGenConfig;
function simideBind__(name, value) {
  switch (name) {
    case "cancelActiveWireRouting":
      cancelActiveWireRouting = value;
      break;
    case "deleteSchematicPartById":
      deleteSchematicPartById = value;
      break;
    case "duplicateSchematicPartById":
      duplicateSchematicPartById = value;
      break;
    case "generateSchematicFromActiveIno":
      generateSchematicFromActiveIno = value;
      break;
    case "generateSchematicFromNodeIno":
      generateSchematicFromNodeIno = value;
      break;
    case "getInoAutoGenConfig":
      getInoAutoGenConfig = value;
      break;
    case "rotateSchematicPartById":
      rotateSchematicPartById = value;
      break;
    case "saveInoAutoGenConfig":
      saveInoAutoGenConfig = value;
      break;
    case "setSelectedWireColor":
      setSelectedWireColor = value;
      break;
    case "simideClearSelection":
      simideClearSelection = value;
      break;
    case "simideIsPartSelected":
      simideIsPartSelected = value;
      break;
    case "simidePartClick":
      simidePartClick = value;
      break;
    case "simideRenderShortcutSettings":
      simideRenderShortcutSettings = value;
      break;
    case "simideSaveShortcuts":
      simideSaveShortcuts = value;
      break;
    case "simideSelectInRect":
      simideSelectInRect = value;
      break;
    case "simideSelectedPartIds":
      simideSelectedPartIds = value;
      break;
    case "simideSetSelection":
      simideSetSelection = value;
      break;
    case "simideShortcutMod":
      simideShortcutMod = value;
      break;
    case "simideShortcuts":
      simideShortcuts = value;
      break;
    case "simideToggleCanvasSelectMode":
      simideToggleCanvasSelectMode = value;
      break;
    case "syncInoAutoGenPopoverUi":
      syncInoAutoGenPopoverUi = value;
      break;
    case "toggleInoAutoGenPopover":
      toggleInoAutoGenPopover = value;
      break;
    case "toggleSchematicPartLock":
      toggleSchematicPartLock = value;
      break;
    case "updateComponentPopoverLockBtnUI":
      updateComponentPopoverLockBtnUI = value;
      break;
    case "updateInoAutoGenConfig":
      updateInoAutoGenConfig = value;
      break;
  }
  return value;
}
Object.assign(window, { simideCommitPopoverDeviceTag, openComponentPopover, openWirePopover });
Object.defineProperties(window, {
  dragContext: { configurable: true, get: () => dragContext, set: (v) => { dragContext = v; } },
  WOKWI_WIRE_COLOR_PALETTE: { configurable: true, get: () => WOKWI_WIRE_COLOR_PALETTE, set: (v) => simideWindowValue("WOKWI_WIRE_COLOR_PALETTE", v) },
  INO_AUTOGEN_CONFIG_STORAGE_KEY: { configurable: true, get: () => INO_AUTOGEN_CONFIG_STORAGE_KEY, set: (v) => simideWindowValue("INO_AUTOGEN_CONFIG_STORAGE_KEY", v) },
});
// SimIDE Studio v3.0 — Module 03d: canvas interaction, component / wire popovers, .ino auto-generate
// --------------------------------------------------------------------------------------------------
// Purpose: part drag + pin-to-pin wiring (global mouse handlers), attachSchematicPartEvents, Wokwi-style component
//   popovers (slider renders coalesced per animation frame via simideRafThrottle), wire popover + colour palette,
//   part lock / rotate / duplicate / delete, Auto-Generate schematic from the active .ino.
// Main globals: dragContext, attachSchematicPartEvents, openComponentPopover, openWirePopover, handlePinTerminalClick,
//   window.WOKWI_WIRE_COLOR_PALETTE, window.generateSchematicFromActiveIno, window.toggleInoAutoGenPopover.
// Depends on: src/02, src/03 core, 03b (renderers), 03c (router), 03e (ERC), 04 (stepFirmwareSimulation,
//   syncDiagramJsonTextFromSchematic) — all at runtime.
    // ========================================================================
    // 7. DRAG-AND-DROP PARTS, PIN-TO-PIN WIRING & WOKWI POPOVERS
    // ========================================================================
    export let dragContext = null;

    // onlyEls: part elements just patched in by simideRenderLiveCanvas (default: the whole layer).
    export function attachSchematicPartEvents(onlyEls = null) {
      const layer = document.getElementById("schematicPartsLayer");
      if (!layer) return;
      const roots = Array.isArray(onlyEls) ? onlyEls : [layer];
      const queryAll = (sel) => {
        const out = [];
        roots.forEach(root => {
          if (root !== layer && root.matches && root.matches(sel)) out.push(root);
          root.querySelectorAll(sel).forEach(el => out.push(el));
        });
        return out;
      };

      // Pin click for drawing wires
      queryAll("[data-pin-key]").forEach(pinEl => {
        pinEl.addEventListener("mousedown", (e) => {
          e.stopPropagation();
        });
        pinEl.addEventListener("click", (e) => {
          e.stopPropagation();
          const key = pinEl.getAttribute("data-pin-key");
          handlePinTerminalClick(key);
        });
      });

      // Part drag, click for inspector popover, and double-click for Sub-Assembly drill-down
      queryAll(".schem-part").forEach(partEl => {
        partEl.addEventListener("dblclick", (e) => {
          e.stopPropagation();
          const partId = partEl.getAttribute("data-part-id");
          const part = currentSchematic.parts.find(p => p.id === partId);
          if (part && isPartSubAssembly(part) && !simState.activeSubAssemblyId) {
            openSubAssemblyView(part.id);
          }
        });
        partEl.addEventListener("mousedown", (e) => {
          if (e.target.hasAttribute("data-pin-key")) return;
          const partId = partEl.getAttribute("data-part-id");
          const part = currentSchematic.parts.find(p => p.id === partId);
          if (!part) return;

          dragContext = {
            part,
            partEl,
            startX: e.clientX,
            startY: e.clientY,
            origLeft: getPartModeLeft(part),
            origTop: getPartModeTop(part),
            moved: false
          };
        });
      });
    }

    window.cancelActiveWireRouting = simideBind__("cancelActiveWireRouting", function() {
      if (!simState.wiringFromPin) return;
      simState.wiringFromPin = null;
      simState.wiringPreviewPt = null;
      const indicator = document.getElementById("wiringModeIndicator");
      const statusTxt = document.getElementById("wiringStatusText");
      if (indicator) {
        indicator.textContent = "INTERACTIVE MODE";
        indicator.className = "px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-300 mono font-semibold";
      }
      if (statusTxt) {
        statusTxt.innerHTML = `Click any transmitter/switch (<span class="mono text-cyan-300">US1</span>, <span class="mono text-cyan-300">US2</span>, <span class="mono text-amber-300">RTC</span>, <span class="mono text-emerald-300">Flow/Float</span>) to adjust process parameters, or click any conductor to inject an open-circuit fault.`;
      }
      renderSchematicCanvas();
    });

    window.addEventListener("mousemove", (e) => {
      if (simState.activeWireSegDrag) {
        const dState = simState.activeWireSegDrag;
        const conn = currentSchematic.connections[dState.wireIdx];
        if (!conn) {
          simState.activeWireSegDrag = null;
          return;
        }
        const z = simState.zoom || 1.0;
        const dx = (e.clientX - dState.startClientX) / z;
        const dy = (e.clientY - dState.startClientY) / z;
        if (!dState.moved && Math.hypot(e.clientX - dState.startClientX, e.clientY - dState.startClientY) < 1.5) {
          return;
        }
        if (!dState.historyPushed) {
          if (typeof pushSchematicHistory === "function") {
            pushSchematicHistory("Drag Wire Segment");
          }
          dState.historyPushed = true;
        }
        dState.moved = true;

        const workPts = dState.basePts.map(pt => [pt[0], pt[1]]);
        const k = dState.segIdx;
        if (dState.isHoriz) {
          let newY = Math.round(dState.origCoord + dy);
          if (Math.abs(newY - workPts[k - 1][1]) <= 3) newY = workPts[k - 1][1];
          else if (Math.abs(newY - workPts[k + 2][1]) <= 3) newY = workPts[k + 2][1];
          workPts[k][1] = newY;
          workPts[k + 1][1] = newY;
          workPts[k][0] = workPts[k - 1][0];
          workPts[k + 1][0] = workPts[k + 2][0];
          dState.activeCoord = newY;
        } else {
          let newX = Math.round(dState.origCoord + dx);
          if (Math.abs(newX - workPts[k - 1][0]) <= 3) newX = workPts[k - 1][0];
          else if (Math.abs(newX - workPts[k + 2][0]) <= 3) newX = workPts[k + 2][0];
          workPts[k][0] = newX;
          workPts[k + 1][0] = newX;
          workPts[k][1] = workPts[k - 1][1];
          workPts[k + 1][1] = workPts[k + 2][1];
          dState.activeCoord = newX;
        }

        setConnModeWaypoints(conn, workPts.map(([x, y]) => [Math.round(x - CANVAS_PAD_X), Math.round(y - CANVAS_PAD_Y)]), true);
        renderSchematicWires();
        return;
      }

      if (simState.wiringFromPin && !dragContext) {
        const vp = document.getElementById("schematicViewport");
        if (vp) {
          const vpRect = vp.getBoundingClientRect();
          const z = simState.zoom || 1.0;
          simState.wiringPreviewPt = {
            x: Math.round((vp.scrollLeft + (e.clientX - vpRect.left)) / z),
            y: Math.round((vp.scrollTop + (e.clientY - vpRect.top)) / z)
          };
          renderSchematicWires();
        }
      }
      if (!dragContext) return;
      const dx = (e.clientX - dragContext.startX) / simState.zoom;
      const dy = (e.clientY - dragContext.startY) / simState.zoom;
      if (!dragContext.moved && (Math.abs(dx) > 4 || Math.abs(dy) > 4)) {
        // Capture Undo snapshot BEFORE mutating part.left / part.top!
        if (typeof pushSchematicHistory === "function") pushSchematicHistory("Move Part");
        dragContext.moved = true;
        // P107: dragging a member of a multi-selection moves the whole selection (one undo step)
        const ids = simideSelectedPartIds();
        if (ids.length > 1 && ids.indexOf(String(dragContext.part.id)) >= 0) {
          dragContext.group = ids.filter(id => id !== String(dragContext.part.id)).map(id => {
            const p = currentSchematic.parts.find(q => q && String(q.id) === id);
            const el = p && document.getElementById(`schem-part-${p.id}`);
            return p && !(typeof isSchematicPartLocked === "function" && isSchematicPartLocked(p)) ? { part: p, el, origLeft: getPartModeLeft(p), origTop: getPartModeTop(p) } : null;
          }).filter(Boolean);
        }
      }
      if (dragContext.moved) {
        const nextL = Math.max(-9600, Math.min(13200, Math.round((dragContext.origLeft + dx) / 5) * 5));
        const nextT = Math.max(-7100, Math.min(9800, Math.round((dragContext.origTop + dy) / 5) * 5));
        setPartModeCoords(dragContext.part, nextL, nextT);
        dragContext.partEl.style.left = `${nextL + CANVAS_PAD_X}px`;
        dragContext.partEl.style.top = `${nextT + CANVAS_PAD_Y}px`;
        (dragContext.group || []).forEach(g => {
          const gl = Math.max(-9600, Math.min(13200, g.origLeft + (nextL - dragContext.origLeft)));
          const gt = Math.max(-7100, Math.min(9800, g.origTop + (nextT - dragContext.origTop)));
          setPartModeCoords(g.part, gl, gt);
          if (g.el) { g.el.style.left = `${gl + CANVAS_PAD_X}px`; g.el.style.top = `${gt + CANVAS_PAD_Y}px`; }
        });
        renderSchematicWires();
      }
    });

    window.addEventListener("mouseup", (e) => {
      simState.isCanvasPointerDown = false;
      if (simState.activeWireSegDrag) {
        const dState = simState.activeWireSegDrag;
        simState.activeWireSegDrag = null;
        simState._justFinishedWireSegDragAt = Date.now();
        const pop = document.getElementById("wirePopover");
        if (pop) {
          pop.style.opacity = "";
          pop.style.pointerEvents = "";
        }
        if (dState.moved) {
          const conn = currentSchematic.connections[dState.wireIdx];
          if (conn && Array.isArray(simState._lastRenderedWirePolylines?.[dState.wireIdx])) {
            const finalCleanPts = simState._lastRenderedWirePolylines[dState.wireIdx];
            conn[3] = finalCleanPts.map(([x, y]) => [Math.round(x - CANVAS_PAD_X), Math.round(y - CANVAS_PAD_Y)]);
          }
          syncDiagramJsonTextFromSchematic();
          const actNode = (simState.projectTree?.nodes || []).find(n => n.id === simState.projectTree?.active_node_id);
          if (actNode && typeof saveAllNodeJsonFiles === "function") {
            saveAllNodeJsonFiles(actNode.id, false, true);
          }
          simideNotifySchematicChanged("conductor-drag", { canvas: "wires", sync: true });
        } else {
          renderSchematicWires();
        }
        return;
      }

      if (!dragContext) return;
      const { part, moved } = dragContext;
      dragContext = null;
      if (moved) {
        simState._justFinishedPartDragAt = Date.now();
        syncDiagramJsonTextFromSchematic();
        // Canvas already shows the dragged position; only the Paper Layout needs the refresh.
        simideNotifySchematicChanged("part-move", { canvas: false });
      } else {
        simidePartClick(part.id, e);
      }
    });

    export function handlePinTerminalClick(pinKey) {
      const indicator = document.getElementById("wiringModeIndicator");
      const statusTxt = document.getElementById("wiringStatusText");

      if (!simState.wiringFromPin) {
        simState.wiringFromPin = { key: pinKey };
        simState.wiringPreviewPt = null;
        if (indicator) {
          indicator.textContent = `ROUTING WIRE: ${pinKey}`;
          indicator.className = "px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 mono font-bold animate-pulse";
        }
        if (statusTxt) {
          statusTxt.innerHTML = `Source terminal <strong class="mono text-amber-300">${pinKey}</strong> selected. Click a target terminal on another component to route conductor (or press <kbd class="px-1 rounded bg-slate-800 text-slate-200">Esc</kbd> to cancel).`;
        }
        renderSchematicCanvas();
        return;
      }

      const fromKey = simState.wiringFromPin.key;
      simState.wiringFromPin = null;
      simState.wiringPreviewPt = null;
      if (indicator) {
        indicator.textContent = "INTERACTIVE MODE";
        indicator.className = "px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-300 mono font-semibold";
      }
      if (statusTxt) {
        statusTxt.innerHTML = `Click any transmitter/switch (<span class="mono text-cyan-300">US1</span>, <span class="mono text-cyan-300">US2</span>, <span class="mono text-amber-300">RTC</span>, <span class="mono text-emerald-300">Flow/Float</span>) to adjust process parameters, or click any conductor to inject an open-circuit fault.`;
      }

      if (fromKey === pinKey) {
        renderSchematicCanvas();
        return;
      }

      if (typeof pushSchematicHistory === "function") pushSchematicHistory("Route Wire");

      // Check if connection already exists
      const existingIdx = currentSchematic.connections.findIndex(
        c => (c[0] === fromKey && c[1] === pinKey) || (c[0] === pinKey && c[1] === fromKey)
      );
      if (existingIdx >= 0) {
        currentSchematic.connections[existingIdx][4] = currentSchematic.connections[existingIdx][4] || {};
        currentSchematic.connections[existingIdx][4].cut = false;
        showToast(`Reconnected conductor ${fromKey} ⇄ ${pinKey}`, "success");
      } else {
        const expMatch = getExpectedConnectionsForPreset().find(
          c => (c[0] === fromKey && c[1] === pinKey) || (c[0] === pinKey && c[1] === fromKey)
        );
        const wireColor = document.getElementById("wireColorSelect")?.value || (expMatch ? expMatch[2] : "#22d3ee");
        const wireMeta = expMatch && expMatch[4]
          ? { id: expMatch[4].id || `w_${expMatch[4].role}`, label: expMatch[4].label || `${fromKey} ⇄ ${pinKey}`, role: expMatch[4].role || "custom", cut: false }
          : { id: `w_custom_${Date.now()}`, label: `${fromKey} ⇄ ${pinKey}`, role: "custom", cut: false };
        currentSchematic.connections.push([
          fromKey,
          pinKey,
          wireColor,
          [],
          wireMeta
        ]);
        appendSerialLog("SCHEMATIC", `+ New conductor routed: ${fromKey} ⇄ ${pinKey}`, "text-cyan-300");
        showToast(`[OK] Routed new conductor: ${fromKey} ⇄ ${pinKey}`, "success");
      }

      if (isRoleConnected("uart_rx") && isRoleConnected("uart_tx")) {
        simState.mega1.manual_toren_invalid = false;
        const chkTv = document.getElementById("chkTorenValid");
        if (chkTv) chkTv.checked = true;
        simState.mega1.toren_lt5_valid = 1;
        if (simState.mega1.override_state === "FAIL_PASS") {
          simState.mega1.override_state = "NORMAL";
          simState.mega1.override_reason = "Telemetry restored";
        }
      }
      syncDiagramJsonTextFromSchematic();
      evaluateCircuitVerification();
      stepFirmwareSimulation(0.5);
      renderSchematicCanvas();
      pushTelemetryToLocalDashboard();
    }

    // ========================================================================
    // 8. WOKWI-STYLE FLOATING POPOVER ON SENSOR / COMPONENT CLICK
    // ========================================================================
    export function positionPopoverWithoutCoveringRect(popEl, targetRectRelToStage) {
      const stageWrap = document.getElementById("canvasViewportStageWrap") || document.getElementById("canvasStageCard");
      if (!stageWrap || !popEl) return;
      const stageW = stageWrap.clientWidth || 1100;
      const stageH = stageWrap.clientHeight || 680;
      // Reserve 56px at bottom so popover never overlaps #layoutBottomFloatingBar
      const bottomBarMargin = 96;
      const topSafe = 10;
      const usableH = Math.max(240, stageH - bottomBarMargin);

      // Constrain popover maxHeight so it always fits 100% inside the visible stage area
      popEl.style.maxHeight = `${Math.max(220, usableH - topSafe - 6)}px`;
      popEl.style.overflowY = "auto";
      popEl.style.zIndex = "50";

      const popW = popEl.offsetWidth || 320;
      const popH = Math.min(popEl.offsetHeight || 310, usableH - topSafe - 6);
      const gap = 16;

      // Always place to the RIGHT or LEFT of the selected part so the part stays visible
      const rightCandidate = targetRectRelToStage.right + gap;
      const leftCandidate = targetRectRelToStage.left - popW - gap;
      const rightSpace = (stageW - 12) - rightCandidate;
      const leftSpace = (targetRectRelToStage.left - gap) - 12;

      let leftPos;
      if (rightSpace >= popW) {
        leftPos = rightCandidate;
      } else if (leftSpace >= popW) {
        leftPos = leftCandidate;
      } else if (rightSpace >= leftSpace) {
        leftPos = Math.max(12, stageW - popW - 12);
      } else {
        leftPos = 12;
      }

      // Strictly clamp topPos inside [topSafe, usableH - popH] so bottom is NEVER hidden
      let topPos = Math.max(topSafe, Math.min(usableH - popH, targetRectRelToStage.top));
      if (leftPos < 172 && topPos < 60) {
        topPos = Math.max(60, Math.min(usableH - popH, topPos));
      }

      popEl.style.left = `${Math.round(leftPos)}px`;
      popEl.style.top = `${Math.round(topPos)}px`;
    }

    // Wokwi-Style Lock/Unlock, Rotate (R) & Duplicate (D) Component Operations
    window.updateComponentPopoverLockBtnUI = simideBind__("updateComponentPopoverLockBtnUI", function(part, btnEl) {
      const btn = btnEl || document.getElementById("btnHeaderLockPart");
      if (!btn || !part) return;
      const locked = isSchematicPartLocked(part);
      if (locked) {
        btn.title = "Locked (Fixed position during Auto-Arrange) — Click to Unlock";
        btn.setAttribute("aria-pressed", "true");
        btn.style.color = "#fbbf24";
        btn.style.borderColor = "rgba(251,191,36,0.65)";
        btn.style.background = "rgba(251,191,36,0.16)";
        // Closed Padlock SVG (Gembok Tertutup = Locked)
        btn.innerHTML = `
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
            <rect x="5" y="11" width="14" height="10" rx="2" ry="2" fill="rgba(251,191,36,0.22)"/>
            <path d="M8 11V7a4 4 0 0 1 8 0v4"/>
            <circle cx="12" cy="16" r="1.35" fill="currentColor" stroke="none"/>
          </svg>
        `;
      } else {
        btn.title = "Unlocked (Movable during Auto-Arrange) — Click to Lock";
        btn.setAttribute("aria-pressed", "false");
        btn.style.color = "";
        btn.style.borderColor = "";
        btn.style.background = "";
        // Open Padlock SVG (Gembok Terbuka = Unlocked)
        btn.innerHTML = `
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
            <rect x="5" y="11" width="14" height="10" rx="2" ry="2"/>
            <path d="M8 11V6.5a4 4 0 0 1 7.6-1.7"/>
            <circle cx="12" cy="16" r="1.25" fill="currentColor" stroke="none"/>
          </svg>
        `;
      }
    });

    window.toggleSchematicPartLock = simideBind__("toggleSchematicPartLock", function(partId) {
      const part = (currentSchematic?.parts || []).find(p => p.id === partId);
      if (!part) return;
      if (typeof pushSchematicHistory === "function") pushSchematicHistory("Toggle Component Lock");
      const isSchem = (typeof isSchematicSymbolMode === "function" && isSchematicSymbolMode());
      const nextLocked = !isSchematicPartLocked(part);
      if (!part.attrs || typeof part.attrs !== "object") part.attrs = {};
      if (isSchem) {
        part.schemLocked = nextLocked;
        if (nextLocked) part.attrs.schemLocked = "1";
        else delete part.attrs.schemLocked;
      } else {
        part.locked = nextLocked;
        if (nextLocked) part.attrs.locked = "1";
        else delete part.attrs.locked;
      }
      updateComponentPopoverLockBtnUI(part);
      syncDiagramJsonTextFromSchematic();
      const actNode = (simState.projectTree?.nodes || []).find(n => n.id === simState.projectTree?.active_node_id);
      if (actNode && typeof saveAllNodeJsonFiles === "function") {
        saveAllNodeJsonFiles(actNode.id, false);
      }
      simideNotifySchematicChanged("part-lock", { sync: true });
      showToast(
        nextLocked
          ? `Locked "${part.label || part.id}" — position fixed during Auto-Arrange.`
          : `Unlocked "${part.label || part.id}" — movable during Auto-Arrange.`,
        "info"
      );
    });

    window.rotateSchematicPartById = simideBind__("rotateSchematicPartById", function(partId) {
      const part = currentSchematic.parts.find(p => p.id === partId);
      if (!part) return;
      if (typeof pushSchematicHistory === "function") pushSchematicHistory("Rotate Component");
      const oldW = part.w || 200;
      const oldH = part.h || 120;
      const cx = (part.left || 0) + oldW / 2;
      const cy = (part.top || 0) + oldH / 2;

      // Swap part width & height for 90° clockwise rotation and keep center fixed
      part.w = oldH;
      part.h = oldW;
      part.left = Math.round(cx - part.w / 2);
      part.top = Math.round(cy - part.h / 2);
      part.rotate = ((Number(part.rotate ?? part.attrs?.rotate) || 0) + 90) % 360;
      part.attrs = part.attrs || {};
      part.attrs.rotate = String(part.rotate);

      // Rotate all pins 90° clockwise around the rectangle: (x, y) -> (oldH - y, x)
      if (Array.isArray(part.pins)) {
        part.pins.forEach(pin => {
          const oldSide = pin.side || "top";
          const oldOff = Number(pin.offset) || 20;
          if (oldSide === "top") {
            pin.side = "right";
            pin.offset = Math.max(8, Math.min(part.h - 8, Math.round(oldOff)));
          } else if (oldSide === "right") {
            pin.side = "bottom";
            pin.offset = Math.max(8, Math.min(part.w - 8, Math.round(oldH - oldOff)));
          } else if (oldSide === "bottom") {
            pin.side = "left";
            pin.offset = Math.max(8, Math.min(part.h - 8, Math.round(oldOff)));
          } else {
            pin.side = "top";
            pin.offset = Math.max(8, Math.min(part.w - 8, Math.round(oldH - oldOff)));
          }
        });
      }

      syncDiagramJsonTextFromSchematic();
      simideNotifySchematicChanged("part-rotate", { sync: true });
      openComponentPopover(part.id, null, false);
      showToast(`Rotated "${part.label || part.id}" to ${part.rotate}°`, "info");
    });

    window.duplicateSchematicPartById = simideBind__("duplicateSchematicPartById", function(partId) {
      const part = currentSchematic.parts.find(p => p.id === partId);
      if (!part) return;
      if (typeof pushSchematicHistory === "function") pushSchematicHistory("Duplicate Component");
      const clone = JSON.parse(JSON.stringify(part));
      // A copy never inherits a manual Device tag: it gets the next free automatic tag of the page.
      if (clone.attrs && clone.attrs.deviceTag !== undefined) delete clone.attrs.deviceTag;
      const baseId = String(part.id).replace(/_copy\d+$/i, "").replace(/_\d+$/i, "");
      let suffix = 2;
      let candidateId = `${baseId}_${suffix}`;
      while (currentSchematic.parts.some(p => p.id === candidateId)) {
        suffix++;
        candidateId = `${baseId}_${suffix}`;
      }
      clone.id = candidateId;
      clone.left = (part.left || 0) + 45;
      clone.top = (part.top || 0) + 45;
      if (clone.label && !clone.label.includes(candidateId)) {
        clone.label = `${clone.label} (${candidateId})`;
      }
      currentSchematic.parts.push(clone);
      simState.selectedPartId = clone.id;
      syncDiagramJsonTextFromSchematic();
      simideNotifySchematicChanged("part-duplicate", { sync: true });
      if (typeof renderProjectTreeSidebar === "function") renderProjectTreeSidebar();
      openComponentPopover(clone.id, null, true);
      appendSerialLog("SCHEMATIC", `Duplicated component: ${part.id} -> ${clone.id}`, "text-cyan-300");
      showToast(`Duplicated "${part.label || part.id}" as "${clone.id}"`, "success");
    });

    window.deleteSchematicPartById = simideBind__("deleteSchematicPartById", function(partId) {
      const part = currentSchematic.parts.find(p => p.id === partId);
      if (!part) return;
      if (typeof pushSchematicHistory === "function") pushSchematicHistory("Delete Component");
      const beforeConns = currentSchematic.connections.length;
      currentSchematic.parts = currentSchematic.parts.filter(p => p.id !== partId);
      currentSchematic.connections = currentSchematic.connections.filter(
        c => !String(c[0]).startsWith(partId + ":") && !String(c[1]).startsWith(partId + ":")
      );
      const removedWires = beforeConns - currentSchematic.connections.length;
      simState.selectedPartId = null;
      document.getElementById("componentPopover")?.classList.add("hidden");
      syncDiagramJsonTextFromSchematic();
      simideNotifySchematicChanged("part-delete", { sync: true });
      evaluateCircuitVerification();
      if (typeof renderProjectTreeSidebar === "function") renderProjectTreeSidebar();
      stepFirmwareSimulation(0.2);
      appendSerialLog("SCHEMATIC", `Del Component removed: ${part.label || part.id} (${removedWires} connected conductor(s) removed)`, "text-rose-400");
      showToast(`Del Deleted "${part.label || part.id}" (${removedWires} conductor(s) removed). Press Ctrl+Z to Undo.`, "warn");
    });

    // ---- Device tag field of the component popover (#popDeviceTagInput)
    //      empty = automatic numbering of the page, typed value = manual tag (part.attrs.deviceTag).
    //      Enter / leaving the field saves, Esc cancels, "Auto" removes the manual tag. Undo: Ctrl+Z.
    export let simideDeviceTagFieldWired = false;
    export function simideDeviceTagHint(text, tone) {
      const hint = document.getElementById("popDeviceTagHint");
      if (!hint) return;
      hint.textContent = text || "";
      hint.title = text || "";
      const toneCls = { ok: "text-emerald-300", warn: "text-amber-300", err: "text-rose-300" }[tone] || "text-slate-500";
      hint.className = "mono truncate min-w-0 flex-1 " + toneCls;
    }
    // P98: Abbreviation + meaning of the device (part.attrs.abbr / attrs.abbrMeaning) — "List of abbreviations" page
    export function simideSyncPopoverAbbr(part) {
      const a = document.getElementById("popAbbrInput"), m = document.getElementById("popAbbrMeaning");
      if (!a || !m || !part) return;
      const at = part.attrs || {};
      if (document.activeElement !== a) a.value = at.abbr || "";
      if (document.activeElement !== m) m.value = at.abbrMeaning || "";
      a.dataset.partId = part.id; m.dataset.partId = part.id;
      if (!a.dataset.wired) {
        a.dataset.wired = "1";
        const save = () => {
          const p = (currentSchematic.parts || []).find(x => x && x.id === a.dataset.partId);
          if (p && typeof simideSetPartAbbreviation === "function") simideSetPartAbbreviation(p, a.value, m.value);
        };
        [a, m].forEach(el => {
          el.addEventListener("change", save);
          el.addEventListener("keydown", e => { e.stopPropagation(); if (e.key === "Enter") el.blur(); });
        });
      }
    }
    // P181 SEL-1: the devices a popover field edits — the whole multi-selection, else the device itself
    function simidePopoverParts(part) {
      const ids = simideSelectedPartIds();
      const list = ids.length > 1 && ids.indexOf(String(part.id)) >= 0 ? ids : [String(part.id)];
      return list.map(id => (currentSchematic.parts || []).find(p => p && String(p.id) === id)).filter(Boolean);
    }
    // one undo step for the whole selection (none when nothing changes); returns the number of devices changed
    function simideSetPopoverField(part, key, value) {
      const parts = simidePopoverParts(part);
      const n = setFieldOnParts(parts, key, value, () => pushSchematicHistory(`${SELECTION_FIELDS[key].label}${parts.length > 1 ? ` (${parts.length} devices)` : ""}`));
      if (n) simideNotifySchematicChanged("device-props", { canvas: "full", sync: true });
      return n;
    }
    // the shared value, or an empty field showing *VARIES* when the selected devices differ (AutoCAD Properties)
    function simideShowPopoverField(el, parts, key, placeholder) {
      const st = commonField(parts, key);
      if (document.activeElement !== el) el.value = st.value;
      el.placeholder = st.varies ? VARIES : placeholder;
      el.title = st.varies ? `The ${parts.length} selected devices differ; a value typed here is set on all of them.` : "";
    }
    const partOfField = el => (currentSchematic.parts || []).find(x => x && String(x.id) === el.dataset.partId);
    // P181 SEL-1: location (IEC 81346 +), manufacturer, part number — for the device or the whole multi-selection
    const PROP_FIELDS = [["popLocation", "location", "+S1"], ["popManufacturer", "manufacturer", "Manufacturer"], ["popPartNumber", "partNumber", "Order / part number"]];
    function simideSyncPopoverProps(part) {
      const parts = simidePopoverParts(part);
      PROP_FIELDS.forEach(([id, key, ph]) => {
        const el = /** @type {HTMLInputElement|null} */ (document.getElementById(id));
        if (!el) return;
        el.dataset.partId = String(part.id);
        simideShowPopoverField(el, parts, key, ph);
        if (el.dataset.wired) return;
        el.dataset.wired = "1";
        el.addEventListener("change", () => { const p = partOfField(el); if (p) { simideSetPopoverField(p, key, el.value); simideSyncPopoverProps(p); } });
        el.addEventListener("keydown", e => { e.stopPropagation(); if (e.key === "Enter") el.blur(); });
      });
      document.querySelector('#popSimilarRow [data-similar="page"]')?.classList.toggle("hidden", !isSchematicSymbolMode());
    }
    // P101 (BENCH-10): function text + mechanical link; both rows only in the Pages view
    export function simideSyncPopoverFuncLink(part) {
      const ft = document.getElementById("popFuncText"), ml = document.getElementById("popMechLink");
      const rows = [document.getElementById("popFuncRow"), document.getElementById("popMechRow")];
      const schemNow = typeof isSchematicSymbolMode === "function" && isSchematicSymbolMode();
      rows.forEach(r => r && r.classList.toggle("hidden", !schemNow));
      if (!ft || !ml || !part || !schemNow) return;
      const at = part.attrs || {};
      simideShowPopoverField(ft, simidePopoverParts(part), "funcText", "Text above the device, e.g. Emergency stop"); // P181 SEL-1
      const pg = typeof getPartSchemPageId === "function" ? getPartSchemPageId(part, currentSchematic) : "";
      const others = (currentSchematic.parts || []).filter(q => q && q.id !== part.id && (!pg || getPartSchemPageId(q, currentSchematic) === pg));
      const H = simideEscapeHtml || String;
      const tag = q => { try { return (getIecDesignatorForPart(q, currentSchematic) || {}).code || q.id; } catch (e) { return q.id; } };
      ml.innerHTML = `<option value="">—</option>` + others.map(q => `<option value="${H(q.id)}">${H(tag(q))} ${H(String(q.label || "").slice(0, 28))}</option>`).join("");
      ml.value = at.mechLink || "";
      ft.dataset.partId = part.id; ml.dataset.partId = part.id;
      if (!ft.dataset.wired) {
        ft.dataset.wired = "1";
        // P181 SEL-1: the function text goes to the whole selection; the mechanical link stays a pair of two devices
        ft.addEventListener("change", () => { const p = partOfField(ft); if (p) simideSetPopoverField(p, "funcText", ft.value); });
        ml.addEventListener("change", () => { const p = partOfField(ml); if (p && typeof simideSetPartFunctionAndLink === "function") simideSetPartFunctionAndLink(p, null, ml.value); });
        ft.addEventListener("keydown", e => { e.stopPropagation(); if (e.key === "Enter") ft.blur(); });
      }
    }
    export function simideSyncPopoverDeviceTag(part, keepHint = false) {
      try { simideSyncPopoverAbbr(part); } catch (e) { /* field not in this popover */ }
      try { simideSyncPopoverFuncLink(part); } catch (e) { /* field not in this popover */ }
      try { simideSyncPopoverProps(part); } catch (e) { /* field not in this popover */ }
      const input = document.getElementById("popDeviceTagInput");
      if (!input || !part) return;
      if (!simideDeviceTagFieldWired) simideWireDeviceTagField(input);
      const d = (typeof getIecDesignatorForPart === "function") ? (getIecDesignatorForPart(part, currentSchematic) || {}) : {};
      const manual = (typeof simideNormalizeDeviceTag === "function") ? simideNormalizeDeviceTag(part.attrs && part.attrs.deviceTag) : "";
      input.setAttribute("data-part-id", String(part.id));
      input.setAttribute("data-original", manual);
      if (document.activeElement !== input) input.value = manual;
      input.placeholder = manual ? "" : String(d.code || "");
      const autoBtn = document.getElementById("popDeviceTagAutoBtn");
      if (autoBtn) { autoBtn.disabled = !manual; autoBtn.style.opacity = manual ? "1" : "0.45"; }
      if (!keepHint) simideDeviceTagHint(manual ? "Manual tag" : `Automatic (${d.code || "?"})`, manual ? "ok" : "");
    }
    export function simideCommitPopoverDeviceTag(rawOverride) {
      const input = document.getElementById("popDeviceTagInput");
      if (!input || typeof simideSetPartDeviceTag !== "function") return null;
      const partId = input.getAttribute("data-part-id");
      const part = (currentSchematic.parts || []).find(p => p && String(p.id) === partId);
      if (!part) return null;
      const res = simideSetPartDeviceTag(part, rawOverride !== undefined ? rawOverride : input.value);
      input.value = (typeof simideNormalizeDeviceTag === "function") ? simideNormalizeDeviceTag(part.attrs && part.attrs.deviceTag) : "";
      if (res && res.ok === false && /^iec-/.test(String(res.reason || ""))) {
        simideSyncPopoverDeviceTag(part, true);
        simideDeviceTagHint(res.reason === "iec-letter"
          ? `IEC 81346-2: this device type uses letter code ${String(res.expected).replace(/\d+$/, "")} — e.g. ${res.expected}`
          : `IEC 81346: a tag is <letter code><number>${res.expected ? ", e.g. " + res.expected : ""} (parent prefix is added automatically)`, "err");
        return res;
      }
      if (!res || !res.changed) { simideSyncPopoverDeviceTag(part, true); return res; }
      simideSyncPopoverDeviceTag(part);
      const manual = !!(part.attrs && part.attrs.deviceTag);
      if (res.conflictWith) {
        simideDeviceTagHint(`${res.code} is also set on ${res.conflictWith} — Check run: ERC-TAG-001`, "err");
      } else if (res.displaced && res.displaced.length) {
        simideDeviceTagHint(`${res.code} set · renumbered: ` + res.displaced.map(x => `${x.partId} ${x.from}→${x.to}`).join(", "), "warn");
      } else {
        simideDeviceTagHint(manual ? `Manual tag ${res.code}` : `Automatic (${res.code})`, manual ? "ok" : "");
      }
      if (typeof showToast === "function") {
        showToast(manual ? `🏷️ Device tag of "${part.label || part.id}" set to ${res.code}` : `🏷️ "${part.label || part.id}" uses the automatic Device tag ${res.code}`, res.conflictWith ? "warning" : "success");
      }
      if (typeof evaluateCircuitVerification === "function") { try { evaluateCircuitVerification(); } catch (e) { /* panel refresh only */ } }
      return res;
    }
    window.simideCommitPopoverDeviceTag = simideCommitPopoverDeviceTag;
    export function simideWireDeviceTagField(input) {
      simideDeviceTagFieldWired = true;
      input.addEventListener("keydown", e => {
        e.stopPropagation();
        if (e.key === "Enter") { e.preventDefault(); input.blur(); }
        else if (e.key === "Escape") { e.preventDefault(); input.value = input.getAttribute("data-original") || ""; input.blur(); }
      });
      input.addEventListener("change", () => simideCommitPopoverDeviceTag());
      ["mousedown", "pointerdown", "click", "dblclick"].forEach(t => input.addEventListener(t, e => e.stopPropagation()));
      const autoBtn = document.getElementById("popDeviceTagAutoBtn");
      if (autoBtn) autoBtn.addEventListener("click", e => { e.stopPropagation(); input.value = ""; simideCommitPopoverDeviceTag(""); });
    }

    window.openComponentPopover = openComponentPopover;
    export function openComponentPopover(partId, mouseEvt, keepExistingPosition = false) {
      const part = currentSchematic.parts.find(p => p.id === partId);
      if (!part) return;
      simState.ercHighlight = null;
      simState.selectedPartId = partId;
      simState.selectedWireIdx = null;
      document.getElementById("wirePopover")?.classList.add("hidden");
      if (typeof renderSchematicWires === "function") renderSchematicWires();

      const pop = document.getElementById("componentPopover");
      const titleEl = document.getElementById("popPartTitle");
      const subEl = document.getElementById("popPartSubtitle");
      const bodyEl = document.getElementById("popPartBody");
      if (!pop || !titleEl || !subEl || !bodyEl) return;

      const isMega2 = (simState.activePreset === "mega2");
      const activeNode = isMega2 ? simState.mega2 : simState.mega1;
      const maxTank = isMega2 ? 200 : 260;

      pop.classList.remove("hidden");
      titleEl.textContent = part.label || part.id;
      const cleanTypeSpec = PART_CATALOG_SPECS[part.type]?.label || (WOKWI_BOARDS.find(x => x.id === part.type)?.name) || sanitizeSimIdeType(part.type);
      subEl.textContent = `ID: ${part.id} · Type: ${cleanTypeSpec}`;
      simideSyncPopoverDeviceTag(part);

      // Wire Wokwi-style header buttons (Lock/Unlock, Rotate, Duplicate, Delete, Help)
      const hdrRotBtn = document.getElementById("btnHeaderRotatePart");
      let hdrLockBtn = document.getElementById("btnHeaderLockPart");
      if (!hdrLockBtn && hdrRotBtn && hdrRotBtn.parentElement) {
        hdrLockBtn = document.createElement("button");
        hdrLockBtn.id = "btnHeaderLockPart";
        hdrLockBtn.type = "button";
        hdrLockBtn.className = "wokwi-toolbar-btn";
        hdrRotBtn.parentElement.insertBefore(hdrLockBtn, hdrRotBtn);
      }
      if (hdrLockBtn) {
        updateComponentPopoverLockBtnUI(part, hdrLockBtn);
        hdrLockBtn.onclick = (ev) => {
          ev.stopPropagation();
          toggleSchematicPartLock(part.id);
        };
      }
      if (hdrRotBtn) {
        hdrRotBtn.onclick = (ev) => {
          ev.stopPropagation();
          rotateSchematicPartById(part.id);
        };
      }
      const hdrDupBtn = document.getElementById("btnHeaderDuplicatePart");
      if (hdrDupBtn) {
        hdrDupBtn.onclick = (ev) => {
          ev.stopPropagation();
          duplicateSchematicPartById(part.id);
        };
      }
      const hdrDelBtn = document.getElementById("btnHeaderDeletePart");
      if (hdrDelBtn) {
        hdrDelBtn.onclick = (ev) => {
          ev.stopPropagation();
          deleteSchematicPartById(part.id);
        };
      }
      const hdrHelpBtn = document.getElementById("btnHeaderHelpPart");
      if (hdrHelpBtn) {
        hdrHelpBtn.onclick = (ev) => {
          ev.stopPropagation();
          if (typeof simideOpenHardwarePartDoc === "function") {
            const pop = document.getElementById("componentPopover");
            if (pop) pop.classList.add("hidden");
            simideOpenHardwarePartDoc(part.type, part);
          } else {
            const pinSummary = (part.pins || []).map(p => `${p.name} (${p.side})`).join(", ") || "No pins";
            showToast(`${part.label || part.id} [${part.type}] — Pins: ${pinSummary}`, "info");
          }
        };
      }

      // 1. Ultrasonic Level Transmitter Popover (US1, US2, or custom HC-SR04)
      const sectionCtx = { partId, part, titleEl, bodyEl, isMega2, activeNode, maxTank };
      if (part.id === "us1" || part.id === "us2" || part.type === "simide-hc-sr04" || part.type === "simide-aj-sr04m") { SIMIDE_POPOVER_SECTIONS.ultrasonic(sectionCtx); }
      // 2. Slide Switch Popover (Flow Switch A/B/C, Float Switch Pin 5, Pressure Switch Pin 5, or Custom Switch)
      else if (part.type === "simide-slide-switch") { SIMIDE_POPOVER_SECTIONS.slideSwitch(sectionCtx); }
      // 3A. SH1106 128x64 I2C OLED Popover
      else if (part.id === "oled1" || part.type === "simide-ssd1306") { SIMIDE_POPOVER_SECTIONS.oled(sectionCtx); }
      // 3B. RTC DS3231SN I2C Popover
      else if (part.id === "rtc1" || part.type === "simide-ds1307") { SIMIDE_POPOVER_SECTIONS.rtc(sectionCtx); }
      // 4. ESP32 Bridge Popover (Chip Temp, WiFi RSSI & Hybrid SignalRouter GPIO Matrix)
      else if (part.id === "esp_bridge" || part.type.includes("esp32")) { SIMIDE_POPOVER_SECTIONS.esp32Board(sectionCtx); }
      // 5. Industrial 3-Phase AC Contactor Popover
      else if (part.type === "part-industrial-contactor") { SIMIDE_POPOVER_SECTIONS.contactor(sectionCtx); }
      // 6. Step-Down DC-to-DC Buck Converter Popover (Supports buck_5v, buck_3v3, part-dcdc-stepdown, part-dc-dc-stepdown, simide-lm2596-buck)
      else if (part.type === "part-dc-dc-stepdown" || part.type === "part-dcdc-stepdown" || part.type === "simide-lm2596-buck" || part.type === "part-lm2596-buck" || String(part.id || "").startsWith("buck_")) { SIMIDE_POPOVER_SECTIONS.dcdcConverter(sectionCtx); }
      // 6B. HW-532 / LR7843 Opto-Isolated MOSFET Driver & 12VDC Cooling Fan Popover
      else if (part.id === "mosfet_fan" || part.id === "fan_esp32" || part.type === "part-lr7843-mosfet" || part.type === "simide-lr7843-mosfet" || part.type === "part-dc-cooling-fan") { SIMIDE_POPOVER_SECTIONS.mosfetFan(sectionCtx); }
      // 7. Customizable Multi-Channel Relay Module Popover (1–16 Channels + Interactive Relay Controls)
      else if (part.type === "simide-relay-module") { SIMIDE_POPOVER_SECTIONS.relayModule(sectionCtx); }
      // 8. Operator Pushbutton & Pilot Panel Popover (Both Horizontal v1 and Vertical Actual Door Panel)
      else if (part.id === "btn_panel" || part.type === "part-operator-panel" || part.type === "part-operator-panel-vertical") { SIMIDE_POPOVER_SECTIONS.operatorPanel(sectionCtx); }
      // 9. Microcontroller Board Popover (mcu1 or any Arduino/Pico/STM32)
      else if (part.id === "mcu1" || part.type.includes("arduino") || part.type.includes("pico") || part.type.includes("nucleo") || part.type.includes("stm32")) { SIMIDE_POPOVER_SECTIONS.mcuBoard(sectionCtx); }
      // 9B. Customizable Barrier Terminal Strip Popover (1–24 Pins/Poles + Parallel Bus Mode + Sub-Assembly Sync!)
      else if (part.type === "part-terminal-block") { SIMIDE_POPOVER_SECTIONS.terminalBlock(sectionCtx); }
      // 9C. Custom Hierarchical Sub-Assembly Block Popover (on Main Schematic)
      else if (part.type === "part-sub-assembly") { SIMIDE_POPOVER_SECTIONS.subAssembly(sectionCtx); }
      // 10. Universal Interactive Wokwi Hardware-in-the-Loop (HIL) Component Popover
      else { SIMIDE_POPOVER_SECTIONS.generic(sectionCtx); }

      // If this component is a Sub-Assembly on the Main Schematic, add a prominent "Open Sub-Assembly Schematic" button!
      if (isPartSubAssembly(part) && !simState.activeSubAssemblyId) {
        const subPartsCount = part.sub_schematic?.parts?.length || 0;
        const subConnsCount = part.sub_schematic?.connections?.length || 0;
        const subWrapper = document.createElement("div");
        subWrapper.className = "pt-1 border-t border-slate-800/80";
        subWrapper.innerHTML = `
          <button id="popBtnOpenSubAssembly" type="button" class="w-full py-2 px-2.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 text-amber-300 border border-amber-500/40 font-bold text-xs cursor-pointer transition flex items-center justify-between">
            <span>Open Sub-Assembly Schematic</span>
            <span class="mono text-[10px] bg-slate-950/80 px-1.5 py-0.5 rounded">${subPartsCount} parts · ${subConnsCount} nets ↗</span>
          </button>
        `;
        bodyEl.appendChild(subWrapper);
        document.getElementById("popBtnOpenSubAssembly")?.addEventListener("click", () => {
          openSubAssemblyView(part.id);
        });
      }

      // Multi-Page Schematic "Move to Page" Button & Inline Page Selector/Creator inside #componentPopover!
      if (typeof getSchematicPages === "function") {
        const pages = getSchematicPages(currentSchematic).filter(isCircuitPage); // IEC-G1: no report pages as targets
        const curPageId = getPartSchemPageId(part, currentSchematic);
        const curPageObj = getSchemPageObjById(curPageId, currentSchematic);
        const isSchemNow = isSchematicSymbolMode();
        const nextPageNum = pages.length + 1;
        let moveWrapper = document.getElementById("popMoveToPageSection");
        if (!moveWrapper) {
          moveWrapper = document.createElement("div");
          moveWrapper.id = "popMoveToPageSection";
          }
        // P94: page assignment only exists in the Pages (schematic) view; one compact row.
        moveWrapper.classList.toggle("hidden", !isSchemNow);
        moveWrapper.className = isSchemNow ? "px-1" : "hidden";
        moveWrapper.innerHTML = !isSchemNow ? "" : `
          <div class="space-y-1.5">
            <div class="flex items-center gap-1.5 text-[10.5px]">
              <span class="text-slate-400 shrink-0" style="width:62px">Page</span>
              <span class="mono text-cyan-300 truncate min-w-0 flex-1" title="P.${simideA(curPageObj.num)} — ${simideA(curPageObj.title)}">P.${simideH(curPageObj.num)} — ${simideH(curPageObj.title)}</span>
              <button id="btnMovePartToPage" type="button" class="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 text-[10.5px] cursor-pointer shrink-0" title="Move this device to another page">Move to… ▾</button>
            </div>
            <div id="popMoveToPageDropdownPanel" class="hidden rounded p-1.5 space-y-1.5" style="background:#141a25;border:1px solid #334155">
              <div class="text-[10px] text-slate-400">Target page</div>
              <div class="space-y-1 max-h-32 overflow-y-auto pr-0.5">
                ${pages.map(pg => {
                  const isCur = (pg.id === curPageId);
                  const cnt = (currentSchematic.parts || []).filter(x => getPartSchemPageId(x, currentSchematic) === pg.id).length;
                  return `
                    <div class="flex items-center gap-1">
                      <button type="button" data-move-target-page="${simideA(pg.id)}" class="flex-1 px-2 py-1 rounded text-left text-[10px] mono font-semibold transition cursor-pointer flex items-center justify-between ${isCur ? 'bg-cyan-500/25 text-cyan-200 border border-cyan-400/60' : 'bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-800'}">
                        <span class="truncate">${isCur ? '✓ ' : ''}P.${pg.num} — ${simideH(pg.title)}</span>
                        <span class="text-[9px] text-slate-400 shrink-0 ml-1">${cnt} parts</span>
                      </button>
                      ${!isCur ? `
                        <button type="button" data-move-and-follow-page="${simideA(pg.id)}" class="px-1.5 py-1 rounded bg-amber-500/20 hover:bg-amber-500/35 text-amber-300 border border-amber-500/40 text-[9.5px] mono font-bold cursor-pointer shrink-0" title="Move component to P.${pg.num} and open that page immediately">↪ Buka</button>
                      ` : ''}
                    </div>
                  `;
                }).join("")}
              </div>
              <div class="pt-1.5 border-t border-slate-800/80 space-y-1">
                <div class="text-[10px] text-slate-400">New page and move</div>
                <div class="flex items-center gap-1">
                  <input id="inpMovePartNewPageTitle" type="text" value="Page ${nextPageNum} — Sub-Circuit" placeholder="New page name..." class="flex-1 min-w-0 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-[10px] mono text-white focus:outline-none focus:border-emerald-400">
                  <button id="btnMovePartCreateNewPage" type="button" class="px-2 py-1 rounded bg-emerald-500/25 hover:bg-emerald-500/40 text-emerald-200 border border-emerald-400/60 font-bold text-[10px] mono cursor-pointer shrink-0 whitespace-nowrap" title="Create new Schematic Page and move this component to it">
                    + New Page
                  </button>
                </div>
              </div>
            </div>
          </div>
        `;

        document.getElementById("btnMovePartToPage")?.addEventListener("click", (ev) => {
          ev.stopPropagation();
          const pnl = document.getElementById("popMoveToPageDropdownPanel");
          if (pnl) pnl.classList.toggle("hidden");
        });
        moveWrapper.querySelectorAll("[data-move-target-page]").forEach(btn => {
          btn.addEventListener("click", (ev) => {
            ev.stopPropagation();
            const targetPid = btn.getAttribute("data-move-target-page");
            movePartToSchematicPage(part.id, targetPid, "", { followToPage: false, keepPopoverOpen: false });
          });
        });
        moveWrapper.querySelectorAll("[data-move-and-follow-page]").forEach(btn => {
          btn.addEventListener("click", (ev) => {
            ev.stopPropagation();
            const targetPid = btn.getAttribute("data-move-and-follow-page");
            movePartToSchematicPage(part.id, targetPid, "", { followToPage: true, keepPopoverOpen: true });
          });
        });
        document.getElementById("btnMovePartCreateNewPage")?.addEventListener("click", (ev) => {
          ev.stopPropagation();
          const titleVal = (document.getElementById("inpMovePartNewPageTitle")?.value || "").trim();
          movePartToSchematicPage(part.id, "__new__", titleVal, { followToPage: false, keepPopoverOpen: false });
        });
      }

      // Universal "Save to Custom Part Library" (EPLAN Macro) Button on EVERY component / sub-assembly popover!
      const macroWrapper = document.createElement("div");
      macroWrapper.className = "pt-1.5 border-t border-slate-700/70 flex justify-end";
      macroWrapper.innerHTML = `
        <button id="popBtnSaveToCustomLibrary" type="button" class="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-slate-600 text-[10.5px] cursor-pointer" title="Save this device as a part macro in the custom part library">💾 Save as part macro…</button>
      `;
      bodyEl.appendChild(macroWrapper);
      // P107: multi-selection banner — the popover actions (rotate, duplicate, delete, lock, move to page) act on all
      const multiN = simideSelectedPartIds().length;
      if (multiN > 1) {
        const mb = document.createElement("div");
        mb.id = "popMultiSelectBanner";
        mb.className = "text-[10.5px] px-1.5 py-1 rounded border border-cyan-700/60 bg-cyan-500/10 text-cyan-200";
        mb.textContent = `⧉ ${multiN} devices selected — Rotate, Duplicate, Delete, Lock${simState.canvasViewMode === "schematic" ? ", Move to page, Function" : ""}, Location, Manufacturer and Part no. apply to all (${VARIES} = the devices differ). Esc or a click on empty canvas ends the selection.`; // Move to page: Pages view only (P94)
        bodyEl.insertBefore(mb, bodyEl.firstChild);
      }
      document.getElementById("popBtnSaveToCustomLibrary")?.addEventListener("click", () => {
        saveComponentToCustomPartLibrary(part.id);
      });

      renderSchematicCanvas();

      // Smart Non-Overlapping Placement relative to #canvasViewportStageWrap (always visible to the left or right of selected part)
      if (!keepExistingPosition) {
        const stageWrap = document.getElementById("canvasViewportStageWrap") || document.getElementById("canvasStageCard");
        const partDom = document.getElementById(`schem-part-${part.id}`);
        if (stageWrap && partDom) {
          const stageRect = stageWrap.getBoundingClientRect();
          const pRect = partDom.getBoundingClientRect();
          positionPopoverWithoutCoveringRect(pop, {
            left: pRect.left - stageRect.left,
            top: pRect.top - stageRect.top,
            right: pRect.right - stageRect.left,
            bottom: pRect.bottom - stageRect.top
          });
        }
      }
    }

    export const WOKWI_WIRE_COLOR_PALETTE = [
      { key: "0", hex: "#000000", fg: "#ffffff", name: "Black (0)" },
      { key: "1", hex: "#8b4513", fg: "#ffffff", name: "Brown (1)" },
      { key: "2", hex: "#ff0000", fg: "#000000", name: "Red (2)" },
      { key: "3", hex: "#ffa500", fg: "#000000", name: "Orange (3)" },
      { key: "4", hex: "#ffd700", fg: "#000000", name: "Yellow (4)" },
      { key: "5", hex: "#008000", fg: "#ffffff", name: "Green (5)" },
      { key: "6", hex: "#0000ff", fg: "#ffffff", name: "Blue (6)" },
      { key: "7", hex: "#da70d6", fg: "#000000", name: "Violet (7)" },
      { key: "8", hex: "#808080", fg: "#ffffff", name: "Grey (8)" },
      { key: "9", hex: "#ffffff", fg: "#000000", name: "White (9)" },
      { key: "",  hex: "#800080", fg: "#ffffff", name: "Purple" },
      { key: "",  hex: "#ff00ff", fg: "#000000", name: "Magenta" },
      { key: "",  hex: "#32cd32", fg: "#000000", name: "Lime Green" },
      { key: "",  hex: "#ffff00", fg: "#000000", name: "Bright Yellow" },
      { key: "",  hex: "#00ffff", fg: "#000000", name: "Cyan" }
    ];
    window.WOKWI_WIRE_COLOR_PALETTE = WOKWI_WIRE_COLOR_PALETTE;

    window.setSelectedWireColor = simideBind__("setSelectedWireColor", function(hexColor) {
      if (simState.selectedWireIdx === null || simState.selectedWireIdx === undefined) return;
      const conn = currentSchematic.connections[simState.selectedWireIdx];
      if (!conn) return;
      if (typeof pushSchematicHistory === "function") pushSchematicHistory("Change Wire Color");
      conn[2] = hexColor;
      syncDiagramJsonTextFromSchematic();
      const actNode = (simState.projectTree?.nodes || []).find(n => n.id === simState.projectTree?.active_node_id);
      if (actNode && typeof saveAllNodeJsonFiles === "function") {
        saveAllNodeJsonFiles(actNode.id, false);
      }
      simideNotifySchematicChanged("conductor-colour", { canvas: "wires", sync: true });
      // Update active highlight on swatches
      const swatchContainer = document.getElementById("wokwiWireColorSwatches");
      if (swatchContainer) {
        swatchContainer.querySelectorAll("[data-wire-hex]").forEach(btn => {
          const isMatch = btn.getAttribute("data-wire-hex").toLowerCase() === String(hexColor).toLowerCase();
          btn.classList.toggle("active-swatch", isMatch);
        });
      }
    });

    export function openWirePopover(wireIdx, mouseEvt) {
      const conn = currentSchematic.connections[wireIdx];
      if (!conn) return;
      simState.ercHighlight = null;
      simState.selectedWireIdx = wireIdx;
      simState.selectedPartId = null;
      simState.selectedPartIds = [];
      document.getElementById("componentPopover")?.classList.add("hidden");
      document.querySelectorAll(".schem-part.selected-part").forEach(el => el.classList.remove("selected-part"));
      renderSchematicWires();

      const pop = document.getElementById("wirePopover");
      const meta = conn[4] || {};
      const isCut = !!meta.cut;
      const curColor = String(conn[2] || "#22d3ee").toLowerCase();

      pop.classList.remove("hidden");
      if (typeof simideFillConductorDataForm === "function") simideFillConductorDataForm(wireIdx); // P68 (src/03k)

      const swatchBox = document.getElementById("wokwiWireColorSwatches");
      if (swatchBox) {
        swatchBox.innerHTML = WOKWI_WIRE_COLOR_PALETTE.map(sw => {
          const isAct = sw.hex.toLowerCase() === curColor;
          return `<button type="button" data-wire-hex="${sw.hex}" onclick="event.stopPropagation(); window.setSelectedWireColor('${sw.hex}')" style="background:${sw.hex}; color:${sw.fg};" class="wokwi-color-swatch ${isAct ? 'active-swatch' : ''}" title="${sw.name}">${sw.key}</button>`;
        }).join("");
      }

      if (typeof syncWirePopoverSchemModeUi === "function") syncWirePopoverSchemModeUi(conn);
      if (typeof syncWirePopoverLockUi === "function") syncWirePopoverLockUi(conn); // Request 53
      document.getElementById("popWireTitle").textContent = meta.label || "Netlist Conductor";
      const existingJumpEl = document.getElementById("popWireCrossPageJumpBar");
      if (existingJumpEl) existingJumpEl.remove();
      if (typeof isConnectionCrossPageInSchematic === "function" && isConnectionCrossPageInSchematic(conn, currentSchematic)) {
        const [fRef, tRef] = conn;
        const [fId] = String(fRef || "").split(":");
        const [tId] = String(tRef || "").split(":");
        const pA = (currentSchematic.parts || []).find(p => p.id === fId);
        const pB = (currentSchematic.parts || []).find(p => p.id === tId);
        if (pA && pB) {
          const actPageId = getActiveSchemPageId(currentSchematic);
          const pgA = getSchemPageObjById(getPartSchemPageId(pA, currentSchematic), currentSchematic);
          const pgB = getSchemPageObjById(getPartSchemPageId(pB, currentSchematic), currentSchematic);
          const otherPg = (pgA.id === actPageId) ? pgB : pgA;
          const otherPart = (pgA.id === actPageId) ? pB : pA;
          const jumpBar = document.createElement("div");
          jumpBar.id = "popWireCrossPageJumpBar";
          jumpBar.className = "bg-amber-500/15 border border-amber-400/50 rounded-lg p-2 flex items-center justify-between gap-2 text-[10px] mono";
          jumpBar.innerHTML = `
            <span class="text-amber-200 truncate">🔗 Cross-Page: <strong>P.${ simideH(pgA.num) } ⇄ P.${ simideH(pgB.num) }</strong> (${simideH(otherPart.id)})</span>
            <button type="button" onclick="event.stopPropagation(); document.getElementById('wirePopover')?.classList.add('hidden'); window.setActiveSchemPageId(${simideJsArg(otherPg.id)}, null, true);" class="px-2 py-1 rounded bg-amber-400 text-slate-950 font-bold cursor-pointer shrink-0">
              ↪ Buka P.${simideH(otherPg.num)} (${simideH(otherPg.title)})
            </button>
          `;
          const styleBox = document.getElementById("popWireSchemStyleBox");
          if (styleBox && styleBox.parentElement) {
            styleBox.parentElement.insertBefore(jumpBar, styleBox);
          }
        }
      }
      document.getElementById("popWireEndpoints").textContent = `${conn[0]} ⇄ ${conn[1]} (${isCut ? 'OPEN-CIRCUIT' : 'CONNECTED'})`;
      const popImpactEl = document.getElementById("popWireImpact");
      if (popImpactEl) {
        popImpactEl.style.whiteSpace = "pre-line";
        popImpactEl.textContent = getDynamicWireImpactForConnection(conn, wireIdx, currentSchematic);
      }

      const btnCut = document.getElementById("btnToggleWireCut");
      btnCut.textContent = isCut ? "Restore Conductor" : "Cut Open Conductor (Fault Injection)";
      btnCut.className = isCut
        ? "flex-1 px-2.5 py-1.5 rounded-lg font-bold text-xs bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-500/30 transition cursor-pointer"
        : "flex-1 px-2.5 py-1.5 rounded-lg font-bold text-xs bg-rose-500/20 text-rose-300 border border-rose-500/40 hover:bg-rose-500/30 transition cursor-pointer";

      // Smart Non-Overlapping Placement away from the clicked wire point!
      const stageWrap = document.getElementById("canvasViewportStageWrap") || document.getElementById("canvasStageCard");
      if (stageWrap && mouseEvt) {
        const stageRect = stageWrap.getBoundingClientRect();
        const cx = mouseEvt.clientX - stageRect.left;
        const cy = mouseEvt.clientY - stageRect.top;
        positionPopoverWithoutCoveringRect(pop, {
          left: cx - 52,
          top: cy - 52,
          right: cx + 52,
          bottom: cy + 52
        });
      }
    }



    // ========================================================================
    // AUTO-GENERATE SCHEMATIC PARTS & WIRING FROM ACTIVE .INO FIRMWARE
    // ========================================================================
    export const INO_AUTOGEN_CONFIG_STORAGE_KEY = "simide_ino_autogen_config_v1";

    window.getInoAutoGenConfig = simideBind__("getInoAutoGenConfig", function() {
      if (!simState.inoAutoGenConfig) {
        let saved = null;
        try {
          const raw = localStorage.getItem(INO_AUTOGEN_CONFIG_STORAGE_KEY);
          if (raw) saved = JSON.parse(raw);
        } catch (e) {}
        simState.inoAutoGenConfig = Object.assign({
          mode: "strict_ino", // "strict_ino" | "with_extras"
          includePsu220v: true,
          includeBuckStepDown: true,
          includeTerminalBlock: true,
          includeMccLoadPanel: true,
          includeLevelShifter: false,
          includeRs485: false,
          includeEspBridge: false,
          ultrasonicModel: "AJ-SR04M" // "HC-SR04" | "AJ-SR04M"
        }, saved || {});
      }
      return simState.inoAutoGenConfig;
    });

    window.saveInoAutoGenConfig = simideBind__("saveInoAutoGenConfig", function() {
      try {
        localStorage.setItem(INO_AUTOGEN_CONFIG_STORAGE_KEY, JSON.stringify(getInoAutoGenConfig()));
      } catch (e) {}
    });

    window.updateInoAutoGenConfig = simideBind__("updateInoAutoGenConfig", function(patch = {}, reRenderUi = true) {
      const cfg = getInoAutoGenConfig();
      Object.assign(cfg, patch);
      saveInoAutoGenConfig();
      if (reRenderUi) {
        syncInoAutoGenPopoverUi();
      }
    });

    window.selectAllInoAutoGenExtras = function(enableAll) {
      updateInoAutoGenConfig({
        mode: enableAll ? "with_extras" : "strict_ino",
        includePsu220v: !!enableAll,
        includeBuckStepDown: !!enableAll,
        includeTerminalBlock: !!enableAll,
        includeMccLoadPanel: !!enableAll,
        includeLevelShifter: !!enableAll,
        includeRs485: !!enableAll,
        includeEspBridge: !!enableAll
      }, true);
    };

    export let _inoAutoGenDragState = null;

    export function ensureInoAutoGenPopoverDom() {
      let pop = document.getElementById("inoAutoGenSettingsPopover");
      if (pop) return pop;
      pop = document.createElement("div");
      pop.id = "inoAutoGenSettingsPopover";
      pop.setAttribute("data-no-icons", "1");
      pop.style.cssText = "position:fixed; top:56px; left:360px; width:328px; z-index:9999; background-color:#23262b; border:1.5px solid rgba(34,211,238,0.65); border-radius:12px; box-shadow:0 20px 45px rgba(0,0,0,0.75); padding:12px; color:#f1f5f9; user-select:none;";
      pop.classList.add("simide-pop"); // P91 EPLAN-style popover frame
      pop.className = "hidden text-xs space-y-2.5 select-none";
      pop.addEventListener("mousedown", (e) => e.stopPropagation());
      pop.addEventListener("click", (e) => e.stopPropagation());

      pop.innerHTML = `
        <div id="inoAutoGenPopoverHeader" style="background-color:#2b2d30; border:1px solid #3f4246;" class="rounded-lg px-2.5 py-1.5 flex items-center justify-between cursor-move shadow-inner" title="Drag to move window">
          <span class="font-bold text-cyan-300 text-[11px] mono pointer-events-none">Auto-Generate Schematic Options (.ino)</span>
          <button type="button" id="btnCloseInoAutoGenPopover" style="background-color:#3a3d41;" class="text-slate-300 hover:text-white px-2 py-0.5 rounded text-[11px] font-bold cursor-pointer" title="Close (Esc)">✕</button>
        </div>

        <!-- Generation Mode Selector: Strict .ino vs Auxiliary Panel Components -->
        <div class="space-y-1.5">
          <label class="block text-[10px] text-slate-400 font-semibold uppercase tracking-wider">Generation Mode:</label>
          <label class="flex items-start gap-2 p-2 rounded-lg border cursor-pointer transition" id="lblModeStrictIno">
            <input type="radio" name="inoAutoGenMode" id="radModeStrictIno" value="strict_ino" class="mt-0.5 accent-cyan-400 cursor-pointer" onchange="window.updateInoAutoGenConfig({ mode: 'strict_ino' })">
            <div class="leading-tight">
              <div class="font-bold text-[11px] text-white">Strict .ino Firmware Only</div>
              <div class="text-[10px] text-slate-400 mt-0.5">Generate only components explicitly declared in .ino code (connects +5V/GND directly to MCU rails).</div>
            </div>
          </label>
          <label class="flex items-start gap-2 p-2 rounded-lg border cursor-pointer transition" id="lblModeWithExtras">
            <input type="radio" name="inoAutoGenMode" id="radModeWithExtras" value="with_extras" class="mt-0.5 accent-amber-400 cursor-pointer" onchange="window.updateInoAutoGenConfig({ mode: 'with_extras' })">
            <div class="leading-tight">
              <div class="font-bold text-[11px] text-amber-300">Include Auxiliary Panel Components</div>
              <div class="text-[10px] text-slate-400 mt-0.5">Automatically insert and wire the auxiliary panel modules selected below.</div>
            </div>
          </label>
        </div>

        <!-- Selectable Auxiliary Panel Components -->
        <div id="boxInoExtraPartsList" class="bg-slate-950/90 border border-slate-800 rounded-lg p-2.5 space-y-1.5">
          <div class="flex items-center justify-between pb-1 border-b border-slate-800">
            <span class="text-[10px] font-bold text-amber-300">Auxiliary Panel Components:</span>
            <div class="flex items-center gap-1">
              <button type="button" onclick="window.selectAllInoAutoGenExtras(true)" class="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[9px] text-cyan-300 cursor-pointer">Select All</button>
              <button type="button" onclick="window.selectAllInoAutoGenExtras(false)" class="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[9px] text-slate-400 cursor-pointer">Reset</button>
            </div>
          </div>

          <label class="flex items-center justify-between gap-2 py-0.5 cursor-pointer hover:text-cyan-200">
            <span class="text-[10.5px]">1. 220VAC to 12VDC Industrial PSU</span>
            <input type="checkbox" id="chkExtraPsu220v" class="accent-cyan-400 cursor-pointer" onchange="window.updateInoAutoGenConfig({ mode: 'with_extras', includePsu220v: this.checked })">
          </label>
          <label class="flex items-center justify-between gap-2 py-0.5 cursor-pointer hover:text-cyan-200">
            <span class="text-[10.5px]">2. 12V to 5V DC-DC Buck Regulator (LM2596)</span>
            <input type="checkbox" id="chkExtraBuck5v" class="accent-cyan-400 cursor-pointer" onchange="window.updateInoAutoGenConfig({ mode: 'with_extras', includeBuckStepDown: this.checked })">
          </label>
          <label class="flex items-center justify-between gap-2 py-0.5 cursor-pointer hover:text-cyan-200">
            <span class="text-[10.5px]">3. +5V &amp; GND Parallel Terminal Strip</span>
            <input type="checkbox" id="chkExtraTerminalBlock" class="accent-cyan-400 cursor-pointer" onchange="window.updateInoAutoGenConfig({ mode: 'with_extras', includeTerminalBlock: this.checked })">
          </label>
          <label class="flex items-center justify-between gap-2 py-0.5 cursor-pointer hover:text-cyan-200">
            <span class="text-[10.5px]">4. MCC Contactor &amp; Load Panel (NO/COM)</span>
            <input type="checkbox" id="chkExtraMccLoad" class="accent-cyan-400 cursor-pointer" onchange="window.updateInoAutoGenConfig({ mode: 'with_extras', includeMccLoadPanel: this.checked })">
          </label>
          <label class="flex items-center justify-between gap-2 py-0.5 cursor-pointer hover:text-cyan-200">
            <span class="text-[10.5px]">5. 4-Ch Logic Level Shifter (5V ⇄ 3.3V)</span>
            <input type="checkbox" id="chkExtraLevelShifter" class="accent-cyan-400 cursor-pointer" onchange="window.updateInoAutoGenConfig({ mode: 'with_extras', includeLevelShifter: this.checked })">
          </label>
          <label class="flex items-center justify-between gap-2 py-0.5 cursor-pointer hover:text-cyan-200">
            <span class="text-[10.5px]">6. MAX485 RS-485 Transceiver Module</span>
            <input type="checkbox" id="chkExtraRs485" class="accent-cyan-400 cursor-pointer" onchange="window.updateInoAutoGenConfig({ mode: 'with_extras', includeRs485: this.checked })">
          </label>
          <label class="flex items-center justify-between gap-2 py-0.5 cursor-pointer hover:text-cyan-200">
            <span class="text-[10.5px]">7. Companion ESP32 Telemetry Bridge</span>
            <input type="checkbox" id="chkExtraEspBridge" class="accent-cyan-400 cursor-pointer" onchange="window.updateInoAutoGenConfig({ mode: 'with_extras', includeEspBridge: this.checked })">
          </label>
        </div>

        <!-- Ultrasonic Transducer Model Preference -->
        <div class="flex items-center justify-between gap-2 bg-slate-950/90 border border-slate-800 rounded-lg px-2.5 py-1.5">
          <span class="text-[10.5px] text-slate-300">Ultrasonic Transducer Model:</span>
          <select id="selExtraUltrasonicModel" onchange="window.updateInoAutoGenConfig({ ultrasonicModel: this.value })" class="bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-[10px] mono text-cyan-300">
            <option value="HC-SR04">HC-SR04 (Board)</option>
            <option value="AJ-SR04M">AJ-SR04M (Mod+Probe)</option>
          </select>
        </div>

        <button type="button" id="btnRunConfiguredInoAutoGen" class="w-full py-2 px-3 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs cursor-pointer transition shadow-md">
          Generate Schematic Now
        </button>
      `;
      document.body.appendChild(pop);

      const closeBtn = document.getElementById("btnCloseInoAutoGenPopover");
      if (closeBtn) {
        closeBtn.addEventListener("mousedown", (e) => {
          e.stopPropagation();
        });
        closeBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          pop.classList.add("hidden");
        });
      }

      const hdrEl = document.getElementById("inoAutoGenPopoverHeader");
      if (hdrEl) {
        hdrEl.addEventListener("mousedown", (e) => {
          if (e.target && (e.target.id === "btnCloseInoAutoGenPopover" || e.target.closest?.("#btnCloseInoAutoGenPopover"))) return;
          e.preventDefault();
          e.stopPropagation();
          const rect = pop.getBoundingClientRect();
          _inoAutoGenDragState = {
            startX: e.clientX,
            startY: e.clientY,
            origLeft: parseFloat(pop.style.left) || rect.left || 360,
            origTop: parseFloat(pop.style.top) || rect.top || 56
          };
        });
      }

      window.addEventListener("mousemove", (e) => {
        if (!_inoAutoGenDragState) return;
        const dx = e.clientX - _inoAutoGenDragState.startX;
        const dy = e.clientY - _inoAutoGenDragState.startY;
        const maxL = Math.max(40, (window.innerWidth || 1200) - 340);
        const maxT = Math.max(40, (window.innerHeight || 800) - 120);
        pop.style.left = `${Math.max(8, Math.min(maxL, Math.round(_inoAutoGenDragState.origLeft + dx)))}px`;
        pop.style.top = `${Math.max(8, Math.min(maxT, Math.round(_inoAutoGenDragState.origTop + dy)))}px`;
      });

      window.addEventListener("mouseup", () => {
        _inoAutoGenDragState = null;
      });

      window.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && !pop.classList.contains("hidden")) {
          pop.classList.add("hidden");
        }
      });

      document.getElementById("btnRunConfiguredInoAutoGen")?.addEventListener("click", (e) => {
        e.stopPropagation();
        const targetNodeId = pop.getAttribute("data-target-node-id") || "";
        pop.classList.add("hidden");
        if (targetNodeId) {
          generateSchematicFromNodeIno(targetNodeId);
        } else {
          generateSchematicFromActiveIno();
        }
      });
      return pop;
    }

    window.syncInoAutoGenPopoverUi = simideBind__("syncInoAutoGenPopoverUi", function() {
      const cfg = getInoAutoGenConfig();
      const isStrict = (cfg.mode !== "with_extras");
      const rStrict = document.getElementById("radModeStrictIno");
      const rExtras = document.getElementById("radModeWithExtras");
      if (rStrict) rStrict.checked = isStrict;
      if (rExtras) rExtras.checked = !isStrict;

      const lblS = document.getElementById("lblModeStrictIno");
      const lblE = document.getElementById("lblModeWithExtras");
      if (lblS) lblS.className = `flex items-start gap-2 p-2 rounded-lg border cursor-pointer transition ${isStrict ? "bg-cyan-500/15 border-cyan-400/60" : "bg-slate-900/70 border-slate-800"}`;
      if (lblE) lblE.className = `flex items-start gap-2 p-2 rounded-lg border cursor-pointer transition ${!isStrict ? "bg-amber-500/15 border-amber-400/60" : "bg-slate-900/70 border-slate-800"}`;

      const boxExtras = document.getElementById("boxInoExtraPartsList");
      if (boxExtras) {
        boxExtras.style.opacity = isStrict ? "0.55" : "1";
      }

      const setChk = (id, v) => { const el = document.getElementById(id); if (el) el.checked = !!v; };
      setChk("chkExtraPsu220v", cfg.includePsu220v);
      setChk("chkExtraBuck5v", cfg.includeBuckStepDown);
      setChk("chkExtraTerminalBlock", cfg.includeTerminalBlock);
      setChk("chkExtraMccLoad", cfg.includeMccLoadPanel);
      setChk("chkExtraLevelShifter", cfg.includeLevelShifter);
      setChk("chkExtraRs485", cfg.includeRs485);
      setChk("chkExtraEspBridge", cfg.includeEspBridge);

      const selUs = document.getElementById("selExtraUltrasonicModel");
      if (selUs) selUs.value = cfg.ultrasonicModel || "HC-SR04";
    });

    window.toggleInoAutoGenPopover = simideBind__("toggleInoAutoGenPopover", function(evt, forceState, targetNodeId = "") {
      const pop = ensureInoAutoGenPopoverDom();
      if (!pop) return;
      if (targetNodeId) pop.setAttribute("data-target-node-id", targetNodeId);
      else if (evt) pop.setAttribute("data-target-node-id", "");
      syncInoAutoGenPopoverUi();
      const show = (forceState !== undefined) ? Boolean(forceState) : pop.classList.contains("hidden");
      if (show) {
        document.getElementById("arrangeSettingsPopover")?.classList.add("hidden");
        if (evt && evt.currentTarget && typeof evt.currentTarget.getBoundingClientRect === "function") {
          const rect = evt.currentTarget.getBoundingClientRect();
          const leftPx = Math.max(12, Math.min((window.innerWidth || 1200) - 340, rect.right + 8));
          const topPx = Math.max(12, Math.min((window.innerHeight || 800) - 470, rect.top));
          pop.style.left = `${Math.round(leftPx)}px`;
          pop.style.top = `${Math.round(topPx)}px`;
        }
        pop.classList.remove("hidden");
      } else {
        pop.classList.add("hidden");
      }
    });

    window.generateSchematicFromActiveIno = simideBind__("generateSchematicFromActiveIno", function(options = {}) {
      const actNode = (simState.projectTree?.nodes || []).find(n => n.id === simState.projectTree?.active_node_id) || (simState.projectTree?.nodes || [])[0];
      let inoCode = options.inoCode || "";
      let inoName = options.inoFilename || "";

      // STRICT NODE .INO CHECK: Never fall back to #codeEditorArea or preset mega1_ino if the active node has no assigned .ino file!
      if (!inoCode && actNode) {
        const activeMcuInoFromList = Array.isArray(actNode.ino_files)
          ? (actNode.ino_files.find(x => x && x.active && x.role === "mcu" && (x.content || "").trim().length > 10) ||
             actNode.ino_files.find(x => x && x.active && (x.content || "").trim().length > 10))
          : null;

        if ((actNode.ino_file || "").trim() !== "" && (actNode.ino_content || "").trim().length > 10) {
          inoName = actNode.ino_file.trim();
          inoCode = actNode.ino_content;
        } else if (activeMcuInoFromList) {
          inoName = activeMcuInoFromList.filename || actNode.ino_file || "firmware.ino";
          inoCode = activeMcuInoFromList.content || "";
        } else if ((actNode.ino_file || "").trim() !== "") {
          // Node has an assigned ino_file name — look up its specific firmwareFiles entry for this node only
          inoName = actNode.ino_file.trim();
          const matchFw = Object.values(simState.firmwareFiles || {}).find(
            fw => fw && fw.node_id === actNode.id && fw.filename === inoName && (fw.code || "").trim().length > 10
          );
          if (matchFw) {
            inoCode = matchFw.code;
          }
        }
      }

      if (!inoCode || inoCode.trim().length < 10) {
        const nodeLabel = actNode ? actNode.name : "Active Node";
        showToast(`Cannot auto-generate schematic: Node "${nodeLabel}" has no assigned .ino firmware file. Please select or import a .ino file first.`, "warn");
        return null;
      }

      if (typeof pushSchematicHistory === "function") {
        pushSchematicHistory("Auto-Generate Schematic from .ino");
      }

      const genCfg = Object.assign({}, getInoAutoGenConfig(), options.config || {});
      const useExtras = (genCfg.mode === "with_extras");
      const incPsu = useExtras && !!genCfg.includePsu220v;
      const incBuck = useExtras && !!genCfg.includeBuckStepDown;
      const incTb = useExtras && !!genCfg.includeTerminalBlock;
      const incMcc = useExtras && !!genCfg.includeMccLoadPanel;
      const incLls = useExtras && !!genCfg.includeLevelShifter;
      // P118: an extra is only drawn when the firmware can use it (no ESP32 "bridge" next to an ESP32 main MCU,
      // no RS485 transceiver without RS485/UART code) — see the isEsp32 / hasRs485Code guards below.
      const incRs485Opt = useExtras && !!genCfg.includeRs485;
      const incEspOpt = useExtras && !!genCfg.includeEspBridge;
      const usModel = (genCfg.ultrasonicModel === "AJ-SR04M") ? "AJ-SR04M" : "HC-SR04";
      const usPartType = (usModel === "AJ-SR04M") ? "simide-aj-sr04m" : "simide-hc-sr04";

      const cleanIno = inoCode.replace(/\/\*[\s\S]*?\*\//g, "");
      const lines = cleanIno.split(/\r?\n/);
      const defines = {};
      const pinModes = {};
      const relayInitPins = new Set();
      const ledInitPins = new Set();

      lines.forEach(rawLine => {
        const line = rawLine.replace(/\/\/.*$/, "").trim();
        if (!line) return;
        const mDef = line.match(/^#define\s+([A-Za-z0-9_]+)\s+([A-Za-z0-9_]+)\b/);
        if (mDef) {
          defines[mDef[1]] = mDef[2];
          return;
        }
        const mConst = line.match(/^(?:const\s+|static\s+)*(?:int|uint8_t|byte|short|long)\s+([A-Za-z0-9_]+)\s*=\s*([A-Za-z0-9_]+)\s*;/);
        if (mConst) {
          defines[mConst[1]] = defines[mConst[2]] || mConst[2];
          return;
        }
      });

      const pmRegex = /pinMode\s*\(\s*([A-Za-z0-9_]+)\s*,\s*(INPUT_PULLUP|INPUT|OUTPUT)\s*\)/g;
      let mPm;
      while ((mPm = pmRegex.exec(cleanIno)) !== null) {
        if (mPm[1] !== "SS") {
          pinModes[mPm[1]] = mPm[2];
        }
      }

      const dwRegex = /digitalWrite\s*\(\s*([A-Za-z0-9_]+)\s*,\s*([A-Za-z0-9_]+)\s*\)/g;
      let mDw;
      while ((mDw = dwRegex.exec(cleanIno)) !== null) {
        const sym = mDw[1];
        const val = mDw[2];
        if (val === "RELAY_ON" || val === "RELAY_OFF") relayInitPins.add(sym);
        if (val === "LED_ON" || val === "LED_OFF") ledInitPins.add(sym);
      }

      const resolvePin = (sym) => {
        let v = defines[sym] !== undefined ? defines[sym] : sym;
        if (defines[v] !== undefined) v = defines[v];
        return String(v).trim();
      };

      const isActiveLowRelay = (defines.RELAY_ON === "LOW" || defines.RELAY_OFF === "HIGH");

      // 1. Infer Microcontroller Board strictly from .ino headers, serial ports, and pin numbers (ignoring comments)
      const codeNoComments = cleanIno.replace(/\/\/.*$/gm, "");
      const hasAvrHeaders = /#include\s*<avr\//i.test(codeNoComments);
      // P118: same board classifier as the project tree (BLE, Preferences, esp_* APIs, file name …), not only WiFi headers
      const tgt = (typeof classifyInoRoleAndBoard === "function") ? (classifyInoRoleAndBoard(inoName, inoCode) || {}) : {};
      const isEsp32 = !hasAvrHeaders && (/esp32/i.test(String(tgt.board_id || "")) || /#include\s*<(?:WiFi|esp_now|WebServer|HTTPClient|BLEDevice|NimBLEDevice|BluetoothSerial|Preferences|esp_task_wdt)\.h>/i.test(codeNoComments));
      const allUsedPinVals = Object.keys(pinModes).map(k => resolvePin(k));
      const usesMegaFeatures = !isEsp32 && (hasAvrHeaders || allUsedPinVals.some(v => {
        const n = parseInt(v, 10);
        return (n >= 20 && n <= 53) || /^A([6-9]|1[0-5])$/.test(String(v));
      }) || /Serial[123]\s*\.\s*begin/.test(codeNoComments));

      const espBoard = /esp32/i.test(String(tgt.board_id || "")) ? tgt.board_id : "simide-esp32-devkit-v1";
      const hasRs485Code = /RS485|MAX485|\bDE_RE\b|\bRE_DE\b|Serial[12]\s*\.\s*begin/i.test(codeNoComments);
      const incRs485 = incRs485Opt && hasRs485Code;
      const incEsp = incEspOpt && !isEsp32;
      const boardType = isEsp32 ? espBoard : (usesMegaFeatures ? "simide-arduino-mega" : "simide-arduino-uno");
      const boardLabel = isEsp32 ? `${tgt.chip_label || "ESP32"} Controller (${inoName})` : (usesMegaFeatures ? `Arduino Mega 2560 (${inoName})` : `Arduino Uno (${inoName})`);

      const parts = [];
      const connections = [];
      const mcuPowerPinName = (incPsu || incBuck || incTb) ? "VIN_5V" : "5V";
      const mcuGndPinName = (incPsu || incBuck || incTb) ? "GND_IN" : "GND";
      const mcuPins = [
        { name: mcuPowerPinName, side: "top", offset: 32, desc: "+5V Board Supply Rail" },
        { name: mcuGndPinName, side: "top", offset: 72, desc: "0V Board Ground Rail" }
      ];

      // 2. Detect Ultrasonic Sensors strictly from TRIG/ECHO pins paired in pinMode
      const usedSymbols = new Set(["SS", "RELAY_ON", "RELAY_OFF", "LED_ON", "LED_OFF"]);
      const trigKeys = Object.keys(pinModes).filter(k => /^TRIG/i.test(k) && pinModes[k] === "OUTPUT");
      const usSensors = [];
      trigKeys.forEach((tk, idx) => {
        const suffix = tk.replace(/^TRIG_?/i, "");
        const ek = Object.keys(pinModes).find(k => new RegExp("^ECHO_?" + suffix + "$", "i").test(k))
          || Object.keys(pinModes).find(k => /^ECHO/i.test(k) && !usedSymbols.has(k));
        if (ek) {
          usedSymbols.add(tk);
          usedSymbols.add(ek);
          usSensors.push({
            id: `us${idx + 1}`,
            label: `${usModel} #${idx + 1} (${tk}/${ek})`,
            trigSym: tk,
            echoSym: ek,
            trigPin: resolvePin(tk),
            echoPin: resolvePin(ek)
          });
        }
      });

      // 3. Categorize all other pinMode-registered pins strictly by their role in .ino
      const switches = [];
      const buttons = [];
      const relays = [];
      const leds = [];
      const fans = [];

      Object.keys(pinModes).forEach(sym => {
        if (usedSymbols.has(sym)) return;
        const val = resolvePin(sym);
        if (!/^(?:\d+|A\d+)$/.test(val)) return;
        const mode = pinModes[sym];
        usedSymbols.add(sym);
        const role = String(sym).replace(/^(?:PIN|GPIO|IO)_/i, ""); // P118: PIN_BTN_ON -> BTN_ON

        if (mode === "INPUT" || mode === "INPUT_PULLUP") {
          if (/^(BTN|PB|BUTTON|TOMBOL)/i.test(role)) {
            buttons.push({ sym, pin: val, mode });
          } else {
            switches.push({ sym, pin: val, mode });
          }
        } else if (mode === "OUTPUT") {
          if (/^(FAN|KIPAS|BLOWER)/i.test(role) && /MOSFET|ledcWrite|analogWrite/i.test(inoCode)) {
            fans.push({ sym, pin: val });
          } else if (ledInitPins.has(sym) || /^(LED|LAMP|PILOT|IND)/i.test(role)) {
            leds.push({ sym, pin: val });
          } else if (relayInitPins.has(sym) || /^(RELAY|PUMP|SOL|VALVE|FAN|MOTOR|HEATER|CONTACTOR|UNLOAD)/i.test(role)) {
            relays.push({ sym, pin: val });
          } else if (/^(BUZZER|ALARM|SIREN)/i.test(role)) {
            leds.push({ sym, pin: val, isBuzzer: true });
          } else {
            relays.push({ sym, pin: val });
          }
        }
      });

      // 4. Optional Top Power Chain (PSU 220V -> Step-Down Buck -> Terminal Strip) if selected by user
      if (incPsu) {
        parts.push({
          type: "part-220v-psu",
          id: "pwr_adapter",
          label: "220VAC to 12VDC 5A Industrial Adapter",
          top: 24, left: 24, w: 220, h: 120,
          attrs: { vin: "220VAC", vout: "12VDC" },
          pins: [
            { name: "L_220V", side: "left", offset: 38, desc: "AC Line 220V" },
            { name: "N_220V", side: "left", offset: 82, desc: "AC Neutral" },
            { name: "VOUT_12V", side: "right", offset: 38, desc: "+12V DC Output" },
            { name: "GND_12V", side: "right", offset: 82, desc: "0V DC Ground" }
          ]
        });
      }
      if (incBuck) {
        parts.push({
          type: "part-lm2596-buck",
          id: "buck_5v",
          label: "LM2596 DC-DC Buck (12V -> 5.0V)",
          top: 24, left: 310, w: 185, h: 120,
          attrs: { vin: "12.0", vout: "5.0" },
          pins: [
            { name: "VIN_12V", side: "left", offset: 38, desc: "+12V Input" },
            { name: "VIN_GND", side: "left", offset: 82, desc: "Input GND" },
            { name: "VOUT_5V", side: "right", offset: 38, desc: "+5.0V Output" },
            { name: "VOUT_GND", side: "right", offset: 82, desc: "0V Output GND" }
          ]
        });
        if (incPsu) {
          connections.push(
            ["pwr_adapter:VOUT_12V", "buck_5v:VIN_12V", "#f59e0b", [], { role: "psu_12v_pos", label: "+12V DC Bus" }],
            ["pwr_adapter:GND_12V", "buck_5v:VIN_GND", "#64748b", [], { role: "psu_12v_gnd", label: "12V Ground" }]
          );
        }
      }
      if (incTb) {
        parts.push({
          type: "part-terminal-block",
          id: "tb_pwr_dist",
          label: "Terminal Strip (+5V & GND Parallel)",
          top: 10, left: 560, w: 186, h: 196,
          attrs: {
            strip: "TB-5V/GND",
            poles: "12",
            busMode: "split_5v_gnd",
            pinLayoutVer: "4",
            busGroups: "V5_IN,V5_US1,V5_MCU,V5_US2,V5_AUX,V5_RLY;GND_IN,GND_US1,GND_MCU,GND_US2,GND_AUX,GND_RLY"
          },
          pins: [
            { name: "V5_IN", side: "left", offset: 32, desc: "Row 1L: +5V Bus Input" },
            { name: "V5_US1", side: "right", offset: 32, desc: "Row 1R: +5V -> US1 VCC" },
            { name: "V5_MCU", side: "left", offset: 58, desc: "Row 2L: +5V -> MCU VIN_5V" },
            { name: "V5_US2", side: "right", offset: 58, desc: "Row 2R: +5V -> US2 VCC" },
            { name: "V5_AUX", side: "left", offset: 84, desc: "Row 3L: +5V Spare" },
            { name: "V5_RLY", side: "right", offset: 84, desc: "Row 3R: +5V -> Relay VCC" },
            { name: "GND_IN", side: "left", offset: 114, desc: "Row 4L: 0V GND Input" },
            { name: "GND_US1", side: "right", offset: 114, desc: "Row 4R: 0V -> US1 GND" },
            { name: "GND_MCU", side: "left", offset: 140, desc: "Row 5L: 0V -> MCU GND_IN" },
            { name: "GND_US2", side: "right", offset: 140, desc: "Row 5R: 0V -> US2 GND" },
            { name: "GND_AUX", side: "left", offset: 166, desc: "Row 6L: 0V Spare" },
            { name: "GND_RLY", side: "right", offset: 166, desc: "Row 6R: 0V -> Relay GND" }
          ]
        });
        if (incBuck) {
          connections.push(
            ["buck_5v:VOUT_5V", "tb_pwr_dist:V5_IN", "#ef4444", [], { role: "buck_5v_vcc", label: "+5V Main Bus" }],
            ["buck_5v:VOUT_GND", "tb_pwr_dist:GND_IN", "#64748b", [], { role: "buck_5v_gnd", label: "0V Main Ground" }]
          );
        } else if (incPsu) {
          connections.push(
            ["pwr_adapter:VOUT_12V", "tb_pwr_dist:V5_IN", "#f59e0b", [], { role: "psu_12v_pos", label: "+12V/5V Bus" }],
            ["pwr_adapter:GND_12V", "tb_pwr_dist:GND_IN", "#64748b", [], { role: "psu_12v_gnd", label: "0V Ground" }]
          );
        }
        connections.push(
          ["tb_pwr_dist:V5_MCU", `mcu1:${mcuPowerPinName}`, "#ef4444", [], { role: "tb_mcu_vcc", label: "+5V to MCU" }],
          ["tb_pwr_dist:GND_MCU", `mcu1:${mcuGndPinName}`, "#64748b", [], { role: "tb_mcu_gnd", label: "0V to MCU" }]
        );
      } else if (incBuck) {
        connections.push(
          ["buck_5v:VOUT_5V", `mcu1:${mcuPowerPinName}`, "#ef4444", [], { role: "buck_5v_vcc", label: "+5V to MCU" }],
          ["buck_5v:VOUT_GND", `mcu1:${mcuGndPinName}`, "#64748b", [], { role: "buck_5v_gnd", label: "0V to MCU" }]
        );
      } else if (incPsu) {
        connections.push(
          ["pwr_adapter:VOUT_12V", `mcu1:${mcuPowerPinName}`, "#f59e0b", [], { role: "psu_12v_pos", label: "+12V to MCU" }],
          ["pwr_adapter:GND_12V", `mcu1:${mcuGndPinName}`, "#64748b", [], { role: "psu_12v_gnd", label: "0V to MCU" }]
        );
      }

      // 5. Place Ultrasonic Sensors in Top Zone
      usSensors.forEach((us, idx) => {
        const tOff = 120 + idx * 90;
        const eOff = 160 + idx * 90;
        mcuPins.push(
          { name: us.trigPin, side: "top", offset: tOff, desc: `${us.trigSym} (Pin ${us.trigPin})` },
          { name: us.echoPin, side: "top", offset: eOff, desc: `${us.echoSym} (Pin ${us.echoPin})` }
        );
        parts.push({
          type: usPartType,
          id: us.id,
          label: us.label,
          top: 24, left: 380 + idx * 240, w: 205, h: 132,
          attrs: { distance: "60", waterLevelCm: "200", tankHeightCm: String(parseFloat(defines.TANK_HEIGHT_CM) || 260), sensorModel: usModel },
          pins: [
            { name: "VCC", side: "bottom", offset: 28, desc: "+5V" },
            { name: "TRIG", side: "bottom", offset: 78, desc: `${us.trigSym} (Pin ${us.trigPin})` },
            { name: "ECHO", side: "bottom", offset: 128, desc: `${us.echoSym} (Pin ${us.echoPin})` },
            { name: "GND", side: "bottom", offset: 178, desc: "GND" }
          ]
        });
        const vccSource = incTb ? (idx === 0 ? "tb_pwr_dist:V5_US1" : "tb_pwr_dist:V5_US2") : `mcu1:${mcuPowerPinName}`;
        const gndSource = incTb ? (idx === 0 ? "tb_pwr_dist:GND_US1" : "tb_pwr_dist:GND_US2") : `mcu1:${mcuGndPinName}`;
        connections.push(
          [vccSource, `${us.id}:VCC`, "#ef4444", [], { role: `${us.id}_vcc`, label: `${us.id.toUpperCase()} +5V` }],
          [gndSource, `${us.id}:GND`, "#64748b", [], { role: `${us.id}_gnd`, label: `${us.id.toUpperCase()} GND` }],
          [`mcu1:${us.trigPin}`, `${us.id}:TRIG`, "#22d3ee", [], { role: `${us.id}_trig`, label: `${us.trigSym} (Pin ${us.trigPin})` }],
          [`${us.id}:ECHO`, `mcu1:${us.echoPin}`, "#38bdf8", [], { role: `${us.id}_echo`, label: `${us.echoSym} (Pin ${us.echoPin})` }]
        );
      });

      // 6. Place Digital Input Switches in Left Zone
      if (switches.length > 0) {
        mcuPins.push({ name: "GND_L", side: "left", offset: 28, desc: "Switch Common Ground (0V)" });
        switches.forEach((sw, idx) => {
          const pOff = 62 + idx * 36;
          mcuPins.push({ name: sw.pin, side: "left", offset: pOff, desc: `${sw.sym} (Pin ${sw.pin})` });
          const swId = `sw_${sw.sym.toLowerCase()}`;
          parts.push({
            type: "simide-slide-switch",
            id: swId,
            label: `${sw.sym} (Pin ${sw.pin})`,
            top: 200 + idx * 76, left: 24, w: 155, h: 52,
            attrs: { closed: "0", pin: sw.pin },
            pins: [
              { name: "SIG", side: "right", offset: 16, desc: `${sw.sym} -> Pin ${sw.pin}` },
              { name: "GND", side: "right", offset: 36, desc: "GND (0V)" }
            ]
          });
          connections.push(
            [`${swId}:SIG`, `mcu1:${sw.pin}`, "#10b981", [], { role: `${swId}_sig`, label: `${sw.sym} (Pin ${sw.pin})` }],
            [`${swId}:GND`, "mcu1:GND_L", "#64748b", [], { role: `${swId}_gnd`, label: `${sw.sym} GND` }]
          );
        });
      }

      // 7. Place Relay Module (and optional MCC Load Panel) in Right Zone
      if (relays.length > 0) {
        const chCount = Math.max(1, Math.min(16, relays.length));
        const rlyW = Math.max(220, chCount * 76 + 32);
        const rlyPins = [
          { name: "GND", side: "bottom", offset: 24, desc: "Relay Opto GND (0V)" }
        ];
        const mccPins = [];
        if (!incTb) {
          mcuPins.push({ name: "5V_R", side: "right", offset: 26, desc: "+5V Relay Supply" });
        }
        relays.forEach((rl, idx) => {
          const chNum = idx + 1;
          mcuPins.push({ name: rl.pin, side: "right", offset: 56 + idx * 28, desc: `${rl.sym} (Pin ${rl.pin})` });
          const hdrOff = Math.round(56 + idx * ((rlyW - 96) / Math.max(1, chCount)));
          rlyPins.push({ name: `IN${chNum}`, side: "bottom", offset: hdrOff, desc: `${rl.sym} (Pin ${rl.pin})` });
          const cOff = Math.round(36 + idx * ((rlyW - 48) / Math.max(1, chCount)));
          rlyPins.push(
            { name: `NO${chNum}`, side: "top", offset: cOff - 14, desc: `CH${chNum} NO (${rl.sym})` },
            { name: `COM${chNum}`, side: "top", offset: cOff, desc: `CH${chNum} COM (${rl.sym})` },
            { name: `NC${chNum}`, side: "top", offset: cOff + 14, desc: `CH${chNum} NC (${rl.sym})` }
          );
          mccPins.push(
            { name: `NO${chNum}_LOAD`, side: "bottom", offset: cOff - 14, desc: `Load ${rl.sym}` },
            { name: `COM${chNum}_FEED`, side: "bottom", offset: cOff, desc: `Feed ${rl.sym}` }
          );
        });
        if (!incTb) {
          mcuPins.push({ name: "GND_R", side: "right", offset: 56 + relays.length * 28, desc: "Relay Common GND" });
        }
        rlyPins.push({ name: "VCC", side: "bottom", offset: rlyW - 24, desc: "+5V Opto Supply" });

        if (incMcc) {
          parts.push({
            type: "part-mcc-load-panel",
            id: "mcc_load_panel",
            label: `MCC Contactor & Actuator Load Panel (${chCount}-Ch)`,
            top: 180, left: 960, w: rlyW, h: 90,
            attrs: { channels: String(chCount) },
            pins: mccPins
          });
        }

        parts.push({
          type: "simide-relay-module",
          id: "relay_mod1",
          label: `${chCount}-Channel Relay Module (${isActiveLowRelay ? "ACTIVE_LOW" : "ACTIVE_HIGH"})`,
          top: 340, left: 960, w: rlyW, h: 185,
          attrs: {
            channels: String(chCount),
            triggerLevel: isActiveLowRelay ? "ACTIVE_LOW" : "ACTIVE_HIGH",
            channelLabels: relays.map(r => r.sym.replace(/^(PUMP_|RELAY_)/, "")).join(",")
          },
          pins: rlyPins
        });
        const rlyVccSrc = incTb ? "tb_pwr_dist:V5_RLY" : "mcu1:5V_R";
        const rlyGndSrc = incTb ? "tb_pwr_dist:GND_RLY" : "mcu1:GND_R";
        connections.push(
          [rlyVccSrc, "relay_mod1:VCC", "#ef4444", [], { role: "relay_mod1_vcc", label: "+5V Relay Supply" }],
          [rlyGndSrc, "relay_mod1:GND", "#64748b", [], { role: "relay_mod1_gnd", label: "Relay GND" }]
        );
        relays.forEach((rl, idx) => {
          const chNum = idx + 1;
          connections.push([`mcu1:${rl.pin}`, `relay_mod1:IN${chNum}`, "#f59e0b", [], { role: `relay_in_${chNum}`, label: `${rl.sym} (Pin ${rl.pin})` }]);
          if (incMcc) {
            connections.push(
              [`relay_mod1:COM${chNum}`, `mcc_load_panel:COM${chNum}_FEED`, "#94a3b8", [], { role: `relay_com_${chNum}`, label: `CH${chNum} COM (${rl.sym})` }],
              [`relay_mod1:NO${chNum}`, `mcc_load_panel:NO${chNum}_LOAD`, "#38bdf8", [], { role: `relay_no_${chNum}`, label: `CH${chNum} NO (${rl.sym})` }]
            );
          }
        });
      }

      // 7b. P118: 1-Wire DS18B20 sensors (OneWire <name>(PIN)) and MOSFET-driven fans, from the firmware only
      const owRe = /\bOneWire\s+[A-Za-z_]\w*\s*\(\s*([A-Za-z0-9_]+)\s*\)/g;
      let mOw, owIdx = 0;
      const hasDallas = /DallasTemperature|DS18B20/i.test(codeNoComments);
      while ((mOw = owRe.exec(codeNoComments)) !== null) {
        const pin = resolvePin(mOw[1]);
        if (!/^(?:\d+|A\d+)$/.test(pin) || mcuPins.some(p => p.name === pin)) continue;
        owIdx++;
        const id = `temp_ow${owIdx}`;
        mcuPins.push({ name: pin, side: "top", offset: 120 + (usSensors.length * 60) + owIdx * 40, desc: `${mOw[1]} 1-Wire DQ (Pin ${pin})` });
        if (!mcuPins.some(p => p.name === "3V3_OW")) mcuPins.push({ name: "3V3_OW", side: "top", offset: 132 + (usSensors.length * 60) + owIdx * 40 + 14, desc: "1-Wire sensor supply (3.3 V)" }, { name: "GND_OW", side: "top", offset: 132 + (usSensors.length * 60) + owIdx * 40 + 28, desc: "1-Wire sensor 0 V" });
        parts.push({ type: "board-ds18b20", id, label: `${hasDallas ? "DS18B20 temperature sensor" : "1-Wire device"} (${mOw[1]})`,
          top: 24, left: 520 + owIdx * 210, w: 185, h: 105, attrs: { temperature: "" },
          pins: [{ name: "GND", side: "bottom", offset: 45, desc: "Ground" }, { name: "DQ", side: "bottom", offset: 95, desc: "1-Wire Data (DQ)" }, { name: "VDD", side: "bottom", offset: 145, desc: "VDD 3.3V..5V" }] });
        connections.push([`${id}:DQ`, `mcu1:${pin}`, "#eab308", [], { role: `onewire_${owIdx}`, label: `${mOw[1]} 1-Wire DQ (Pin ${pin})` }]);
        // P121: complete 1-Wire wiring — VDD, 0 V and the bus pull-up DQ -> 3.3 V (value only when the firmware states it)
        connections.push([`${id}:VDD`, "mcu1:3V3_OW", "#ef4444", [], { role: `onewire_${owIdx}_vdd`, label: "1-Wire VDD 3.3 V" }]);
        connections.push([`${id}:GND`, "mcu1:GND_OW", "#64748b", [], { role: `onewire_${owIdx}_gnd`, label: "1-Wire 0 V" }]);
        const puM = inoCode.match(/pull-?up[^\n]{0,40}?(\d+[.,]?\d*)\s*k\s*(?:ohm|Ω|Ohm)?/i) || inoCode.match(/(\d+[.,]?\d*)\s*k\s*(?:ohm|Ω|Ohm)[^\n]{0,40}?pull-?up/i);
        const puVal = puM ? (puM[1].replace(",", ".") + "k") : "";
        const rid = `r_pu_ow${owIdx}`;
        parts.push({ type: "simide-resistor", id: rid, label: `1-Wire pull-up ${puVal ? puVal + "Ω" : "(value: see sensor datasheet)"} (${mOw[1]})`,
          top: 140, left: 520 + owIdx * 210, w: 165, h: 70, attrs: { value: puVal ? String(parseFloat(puVal) * 1000) : "" },
          pins: [{ name: "1", side: "left", offset: 35, desc: "to DQ" }, { name: "2", side: "right", offset: 35, desc: "to 3.3 V" }] });
        connections.push([`${rid}:1`, `${id}:DQ`, "#eab308", [], { role: `onewire_${owIdx}_pu_dq`, label: "pull-up to DQ" }]);
        connections.push([`${rid}:2`, "mcu1:3V3_OW", "#ef4444", [], { role: `onewire_${owIdx}_pu_vdd`, label: "pull-up to 3.3 V" }]);
      }
      fans.forEach((fn, idx) => {
        const id = `mosfet_fan${idx + 1}`;
        mcuPins.push({ name: fn.pin, side: "right", offset: 70 + (relays.length + 1) * 28 + idx * 56, desc: `${fn.sym} MOSFET trigger (Pin ${fn.pin})` });
        if (!mcuPins.some(p => p.name === "GND_FAN")) mcuPins.push({ name: "GND_FAN", side: "right", offset: 98 + (relays.length + 1) * 28 + fans.length * 56, desc: "MOSFET control GND" });
        parts.push({ type: "part-lr7843-mosfet", id, label: `MOSFET fan driver (${fn.sym})`, top: 560 + idx * 140, left: 1000, w: 220, h: 112,
          attrs: { model: "HW-532 / LR7843", activeHigh: "1" },
          pins: [{ name: "V_PLUS", side: "left", offset: 20.5, desc: "V+" }, { name: "LOAD", side: "left", offset: 52.5, desc: "LOAD" }, { name: "GND_OUT", side: "left", offset: 84.5, desc: "GND" },
            { name: "PWM", side: "right", offset: 45.5, desc: "PWM / trigger" }, { name: "GND_IN", side: "right", offset: 64.5, desc: "Control GND" }] });
        connections.push([`mcu1:${fn.pin}`, `${id}:PWM`, "#22d3ee", [], { role: `fan_trigger_${idx + 1}`, label: `${fn.sym} (Pin ${fn.pin})` }]);
        connections.push(["mcu1:GND_FAN", `${id}:GND_IN`, "#64748b", [], { role: `fan_gnd_${idx + 1}`, label: "MOSFET control GND" }]);
        // P121: load side — the fan and an external supply terminal (voltage from the fan's rating, not guessed)
        const fid = `fan${idx + 1}`, xid = `x_fan${idx + 1}`;
        parts.push({ type: "part-dc-cooling-fan", id: fid, label: `Fan (${fn.sym})`, top: 560 + idx * 140, left: 1290, w: 116, h: 116, attrs: {},
          pins: [{ name: "V_PLUS", side: "left", offset: 34, desc: "Fan +" }, { name: "LOAD_NEG", side: "left", offset: 82, desc: "Fan −" }] });
        parts.push({ type: "part-terminal-block", id: xid, label: `Fan supply terminal (voltage per fan rating) — ${fn.sym}`, top: 700 + idx * 140, left: 1290, w: 150, h: 80, attrs: {},
          pins: [{ name: "V_PLUS", side: "left", offset: 28, desc: "Fan supply +" }, { name: "GND", side: "left", offset: 56, desc: "Fan supply 0 V" }] });
        connections.push([`${xid}:V_PLUS`, `${id}:V_PLUS`, "#ef4444", [], { role: `fan_supply_${idx + 1}`, label: "Fan supply +" }]);
        connections.push([`${id}:V_PLUS`, `${fid}:V_PLUS`, "#ef4444", [], { role: `fan_plus_${idx + 1}`, label: "Fan +" }]);
        connections.push([`${id}:LOAD`, `${fid}:LOAD_NEG`, "#3b82f6", [], { role: `fan_load_${idx + 1}`, label: "Fan − (switched)" }]);
        connections.push([`${id}:GND_OUT`, `${xid}:GND`, "#64748b", [], { role: `fan_supply_gnd_${idx + 1}`, label: "Fan supply 0 V" }]);
      });

      // 8. Place Pushbutton & LED Station, RTC, OLED, and Optional UART/RS485/ESP32 in Bottom Zone
      const hasOled = /#include\s*<(?:U8g2lib|Adafruit_SSD1306|Adafruit_SH110X|LiquidCrystal_I2C)\.h>|\b(?:U8G2_|Adafruit_SSD1306)\b/i.test(codeNoComments);
      const hasRtc = /#include\s*<RTClib\.h>|\bRTC_DS(?:3231|1307)\b/i.test(codeNoComments);

      let botMcuOffset = 28;
      if (buttons.length > 0 || leds.length > 0) {
        const panelItems = buttons.concat(leds);
        const btnPins = [];
        panelItems.forEach((item, idx) => {
          mcuPins.push({ name: item.pin, side: "bottom", offset: botMcuOffset, desc: `${item.sym} (Pin ${item.pin})` });
          botMcuOffset += 26;
          btnPins.push({ name: item.pin, side: "top", offset: 24 + idx * 24, desc: `${item.sym} (Pin ${item.pin})` });
        });
        btnPins.push({ name: "GND", side: "top", offset: 24 + panelItems.length * 24, desc: "Common GND (0V)" });
        mcuPins.push({ name: "GND_BTN", side: "bottom", offset: botMcuOffset, desc: "Operator Panel Common GND" });
        botMcuOffset += 34;

        const btnW = Math.max(210, (panelItems.length + 1) * 24 + 32);
        parts.push({
          type: "part-operator-panel-vertical",
          id: "op_panel1",
          label: `Operator Pushbutton & LED Panel (${buttons.length} Btn, ${leds.length} LED)`,
          top: 660, left: 24, w: btnW, h: 320,
          attrs: { buttonCount: String(buttons.length), ledCount: String(leds.length) },
          pins: btnPins
        });
        panelItems.forEach(item => {
          const col = buttons.includes(item) ? "#a855f7" : "#38bdf8";
          connections.push([`op_panel1:${item.pin}`, `mcu1:${item.pin}`, col, [], { role: `panel_${item.sym.toLowerCase()}`, label: `${item.sym} (Pin ${item.pin})` }]);
        });
        connections.push(["op_panel1:GND", "mcu1:GND_BTN", "#64748b", [], { role: "op_panel1_gnd", label: "Operator Panel GND" }]);
      }

      if (hasOled || hasRtc) {
        const sdaPin = isEsp32 ? "21" : (usesMegaFeatures ? "20" : "A4");
        const sclPin = isEsp32 ? "22" : (usesMegaFeatures ? "21" : "A5");
        mcuPins.push(
          { name: "5V_I2C", side: "bottom", offset: botMcuOffset, desc: "+5V I2C Bus" },
          { name: "GND_I2C", side: "bottom", offset: botMcuOffset + 28, desc: "0V I2C Bus" },
          { name: sdaPin, side: "bottom", offset: botMcuOffset + 56, desc: `I2C SDA (Pin ${sdaPin})` },
          { name: sclPin, side: "bottom", offset: botMcuOffset + 84, desc: `I2C SCL (Pin ${sclPin})` }
        );
        botMcuOffset += 116;

        if (hasRtc) {
          parts.push({
            type: "simide-ds1307",
            id: "rtc1",
            label: "RTC DS3231 (I2C)",
            top: 660, left: 460, w: 165, h: 110,
            attrs: {},
            pins: [
              { name: "5V", side: "top", offset: 25, desc: "+5V" },
              { name: "GND", side: "top", offset: 60, desc: "GND" },
              { name: "SDA", side: "top", offset: 100, desc: "I2C SDA" },
              { name: "SCL", side: "top", offset: 140, desc: "I2C SCL" }
            ]
          });
          connections.push(
            ["mcu1:5V_I2C", "rtc1:5V", "#ef4444", [], { role: "rtc_vcc", label: "RTC +5V" }],
            ["mcu1:GND_I2C", "rtc1:GND", "#64748b", [], { role: "rtc_gnd", label: "RTC GND" }],
            [`mcu1:${sdaPin}`, "rtc1:SDA", "#10b981", [], { role: "rtc_sda", label: `I2C SDA (Pin ${sdaPin})` }],
            [`mcu1:${sclPin}`, "rtc1:SCL", "#f59e0b", [], { role: "rtc_scl", label: `I2C SCL (Pin ${sclPin})` }]
          );
        }
        if (hasOled) {
          parts.push({
            type: "simide-ssd1306",
            id: "oled1",
            label: "OLED Display 128x64 (I2C)",
            top: 660, left: 680, w: 210, h: 145,
            attrs: { i2cAddress: "0x3C" },
            pins: [
              { name: "GND", side: "top", offset: 35, desc: "GND" },
              { name: "VCC", side: "top", offset: 82, desc: "+5V" },
              { name: "SCL", side: "top", offset: 132, desc: "I2C SCL" },
              { name: "SDA", side: "top", offset: 178, desc: "I2C SDA" }
            ]
          });
          connections.push(
            ["mcu1:5V_I2C", "oled1:VCC", "#ef4444", [], { role: "oled_vcc", label: "OLED +5V" }],
            ["mcu1:GND_I2C", "oled1:GND", "#64748b", [], { role: "oled_gnd", label: "OLED GND" }],
            [`mcu1:${sdaPin}`, "oled1:SDA", "#10b981", [], { role: "oled_sda", label: `I2C SDA (Pin ${sdaPin})` }],
            [`mcu1:${sclPin}`, "oled1:SCL", "#f59e0b", [], { role: "oled_scl", label: `I2C SCL (Pin ${sclPin})` }]
          );
        }
      }

      // Optional Serial / RS-485 / Logic Level Shifter / ESP32 Bridge Chain
      if (incLls || incRs485 || incEsp) {
        const txPin = usesMegaFeatures ? "16" : "1";
        const rxPin = usesMegaFeatures ? "17" : "0";
        mcuPins.push(
          { name: "5V_SER", side: "bottom", offset: botMcuOffset, desc: "+5V Serial Bus" },
          { name: "GND_SER", side: "bottom", offset: botMcuOffset + 28, desc: "0V Serial GND" },
          { name: txPin, side: "bottom", offset: botMcuOffset + 56, desc: `UART TX (Pin ${txPin})` },
          { name: rxPin, side: "bottom", offset: botMcuOffset + 84, desc: `UART RX (Pin ${rxPin})` }
        );
        botMcuOffset += 112;

        if (incLls) {
          parts.push({
            type: "part-logic-level-shifter",
            id: "level_shifter",
            label: "Logic Level Shifter 4-Ch (5V ⇄ 3.3V)",
            top: 660, left: 940, w: 215, h: 125,
            attrs: { hv: "5.0", lv: "3.3" },
            pins: [
              { name: "HV", side: "top", offset: 28, desc: "+5V High Side" },
              { name: "HV1", side: "top", offset: 68, desc: "HV1 TX 5V" },
              { name: "HV2", side: "top", offset: 108, desc: "HV2 RX 5V" },
              { name: "GND", side: "top", offset: 148, desc: "Common GND" },
              { name: "LV", side: "bottom", offset: 38, desc: "+3.3V Low Side" },
              { name: "LV1", side: "bottom", offset: 98, desc: "LV1 TX 3.3V" },
              { name: "LV2", side: "bottom", offset: 158, desc: "LV2 RX 3.3V" }
            ]
          });
          connections.push(
            ["mcu1:5V_SER", "level_shifter:HV", "#ef4444", [], { role: "lls_hv", label: "+5V to Level Shifter" }],
            ["mcu1:GND_SER", "level_shifter:GND", "#64748b", [], { role: "lls_gnd", label: "Level Shifter GND" }],
            [`mcu1:${txPin}`, "level_shifter:HV1", "#38bdf8", [], { role: "uart_tx_hv", label: `UART TX (Pin ${txPin})` }],
            [`mcu1:${rxPin}`, "level_shifter:HV2", "#a855f7", [], { role: "uart_rx_hv", label: `UART RX (Pin ${rxPin})` }]
          );
        }

        if (incRs485) {
          parts.push({
            type: "part-rs485-max485",
            id: "rs485_mod",
            label: "MAX485 RS-485 Transceiver Module",
            top: 840, left: 940, w: 215, h: 125,
            attrs: { chip: "MAX485ESA" },
            pins: [
              { name: "VCC", side: "top", offset: 28, desc: "+5V Supply" },
              { name: "DI", side: "top", offset: 78, desc: "Driver Input (TX)" },
              { name: "RO", side: "top", offset: 128, desc: "Receiver Output (RX)" },
              { name: "GND", side: "top", offset: 178, desc: "Ground 0V" },
              { name: "A_POS", side: "right", offset: 42, desc: "RS-485 Differential A+" },
              { name: "B_NEG", side: "right", offset: 84, desc: "RS-485 Differential B-" }
            ]
          });
          if (incLls) {
            connections.push(
              ["level_shifter:LV", "rs485_mod:VCC", "#ef4444", [], { role: "rs485_vcc", label: "RS485 Supply" }],
              ["level_shifter:LV1", "rs485_mod:DI", "#38bdf8", [], { role: "rs485_di", label: "LV1 -> RS485 DI" }],
              ["level_shifter:LV2", "rs485_mod:RO", "#a855f7", [], { role: "rs485_ro", label: "LV2 <- RS485 RO" }],
              ["mcu1:GND_SER", "rs485_mod:GND", "#64748b", [], { role: "rs485_gnd", label: "RS485 GND" }]
            );
          } else {
            connections.push(
              ["mcu1:5V_SER", "rs485_mod:VCC", "#ef4444", [], { role: "rs485_vcc", label: "RS485 +5V" }],
              ["mcu1:GND_SER", "rs485_mod:GND", "#64748b", [], { role: "rs485_gnd", label: "RS485 GND" }],
              [`mcu1:${txPin}`, "rs485_mod:DI", "#38bdf8", [], { role: "rs485_di", label: `TX (Pin ${txPin}) -> DI` }],
              [`mcu1:${rxPin}`, "rs485_mod:RO", "#a855f7", [], { role: "rs485_ro", label: `RX (Pin ${rxPin}) <- RO` }]
            );
          }
        }

        if (incEsp) {
          parts.push({
            type: "board-esp32-c3-devkitm-1",
            id: "esp_bridge",
            label: "ESP32-C3 SuperMini Wi-Fi Telemetry Bridge",
            top: 660, left: 1220, w: 108, h: 141,
            attrs: { role: "bridge", boardModel: "ESP32-C3 SuperMini" },
            pins: [
              { name: "5",   side: "left",  offset: 16,  desc: "GPIO5 / A5 / SPI MISO" },
              { name: "6",   side: "left",  offset: 31,  desc: "GPIO6 / SPI MOSI" },
              { name: "7",   side: "left",  offset: 46,  desc: "GPIO7 / SPI SS" },
              { name: "8",   side: "left",  offset: 61,  desc: "GPIO8 / I2C SDA / Blue LED" },
              { name: "9",   side: "left",  offset: 77,  desc: "GPIO9 / I2C SCL / BOOT" },
              { name: "10",  side: "left",  offset: 92,  desc: "GPIO10 / General GPIO" },
              { name: "20",  side: "left",  offset: 107, desc: "GPIO20 / UART0 RX" },
              { name: "21",  side: "left",  offset: 122, desc: "GPIO21 / UART0 TX" },
              { name: "5V",  side: "right", offset: 16,  desc: "5V Power Input" },
              { name: "GND", side: "right", offset: 31,  desc: "Common Ground 0V" },
              { name: "3V3", side: "right", offset: 46,  desc: "+3.3V Regulated Output" },
              { name: "4",   side: "right", offset: 61,  desc: "GPIO4 / UART1 RX <- RS485 Bus A+" },
              { name: "3",   side: "right", offset: 77,  desc: "GPIO3 / UART1 TX -> RS485 Bus B-" },
              { name: "2",   side: "right", offset: 92,  desc: "GPIO2 / A2" },
              { name: "1",   side: "right", offset: 107, desc: "GPIO1 / A1" },
              { name: "0",   side: "right", offset: 122, desc: "GPIO0 / A0" }
            ]
          });
          connections.push(
            ["mcu1:5V_SER", "esp_bridge:5V", "#ef4444", [], { role: "esp_vcc", label: "ESP32 +5V" }],
            ["mcu1:GND_SER", "esp_bridge:GND", "#64748b", [], { role: "esp_gnd", label: "ESP32 GND" }]
          );
          if (incRs485) {
            connections.push(
              ["rs485_mod:A_POS", "esp_bridge:4", "#22d3ee", [], { role: "rs485_a", label: "RS-485 A+ -> GPIO4" }],
              ["rs485_mod:B_NEG", "esp_bridge:3", "#f59e0b", [], { role: "rs485_b", label: "RS-485 B- <- GPIO3" }]
            );
          } else if (incLls) {
            connections.push(
              ["esp_bridge:3V3", "level_shifter:LV", "#f97316", [], { role: "lls_lv_3v3", label: "+3.3V Ref" }],
              ["level_shifter:LV1", "esp_bridge:4", "#38bdf8", [], { role: "esp_rx", label: "LV1 -> ESP32 RX (Pin 4)" }],
              ["level_shifter:LV2", "esp_bridge:3", "#a855f7", [], { role: "esp_tx", label: "LV2 <- ESP32 TX (Pin 3)" }]
            );
          } else {
            connections.push(
              [`mcu1:${txPin}`, "esp_bridge:4", "#38bdf8", [], { role: "esp_rx", label: `TX (Pin ${txPin}) -> ESP RX (Pin 4)` }],
              [`mcu1:${rxPin}`, "esp_bridge:3", "#a855f7", [], { role: "esp_tx", label: `RX (Pin ${rxPin}) <- ESP TX (Pin 3)` }]
            );
          }
        }
      }

      const mcuW = Math.max(430, botMcuOffset + 36, 160 + usSensors.length * 95);
      const mcuH = Math.max(275, 84 + Math.max(switches.length * 36, relays.length * 28));
      parts.unshift({
        type: boardType,
        id: "mcu1",
        label: boardLabel,
        top: 220, left: 380, w: mcuW, h: mcuH,
        attrs: { generatedFromIno: inoName, strictInoParse: "1", autoGenMode: genCfg.mode },
        pins: mcuPins
      });

      const generatedSchem = {
        version: 1,
        author: `SimIDE Auto-Synthesizer (${inoName})`,
        editor: "simide",
        strictInoParse: true,
        parts,
        connections
      };

      simideSet__currentSchematic(generatedSchem);
      simState.mainSchematicRef = currentSchematic;
      simState.snapshotBaseline = JSON.parse(JSON.stringify(currentSchematic));

      arrangeSchematicWiresAndParts({ schematic: currentSchematic, silent: true });

      if (actNode) {
        if (!actNode.diagram_file) actNode.diagram_file = "diagram.json";
        actNode.diagram_content = JSON.stringify(serializeCleanSchematicObject(currentSchematic, true), null, 2);
        if (typeof saveTreeToLocalStorage === "function") saveTreeToLocalStorage();
      }
      syncDiagramJsonTextFromSchematic();
      renderSchematicCanvas();
      evaluateCircuitVerification();
      if (typeof renderProjectTreeSidebar === "function") renderProjectTreeSidebar();
      if (typeof centerViewportOnSchematic === "function") {
        setTimeout(() => centerViewportOnSchematic(false), 30);
      }

      const pCount = (currentSchematic.parts || []).length;
      const cCount = (currentSchematic.connections || []).length;
      const modeDesc = useExtras ? "with Auxiliary Panel Components" : "Strict .ino Mode";
      showToast(`Generated ${pCount} parts & ${cCount} connections (${modeDesc}) from ${inoName}!`, "success");
      return currentSchematic;
    });

    window.generateSchematicFromNodeIno = simideBind__("generateSchematicFromNodeIno", function(nodeId) {
      if (nodeId && simState.projectTree?.active_node_id !== nodeId && typeof loadNodeIntoWorkspace === "function") {
        loadNodeIntoWorkspace(nodeId, true);
      }
      return generateSchematicFromActiveIno();
    });


    // Request 66: no native text / element selection on the canvas (WebKit "select all" effect while dragging a
    // device). Selection starting inside the canvas is blocked, any stray selection is cleared when a drag starts,
    // native image / SVG drag is suppressed, and Esc clears a selection. Form fields keep normal selection.
    (function () {
      if (typeof document === "undefined") return;
      const isField = t => !!(t && t.closest && t.closest("input, textarea, select, [contenteditable='true']"));
      const inCanvas = t => !!(t && t.closest && t.closest("#schematicViewport"));
      const clearSel = () => { try { const sel = window.getSelection && window.getSelection(); if (sel && sel.rangeCount && !isField(document.activeElement)) sel.removeAllRanges(); } catch (e) { /* no selection API */ } };
      window.simideClearCanvasSelection = clearSel;
      document.addEventListener("selectstart", e => { if (inCanvas(e.target) && !isField(e.target)) e.preventDefault(); }, true);
      document.addEventListener("dragstart", e => { if (inCanvas(e.target) && !isField(e.target)) e.preventDefault(); }, true);
      document.addEventListener("mousedown", e => { if (inCanvas(e.target) && !isField(e.target)) clearSel(); }, true);
      document.addEventListener("mouseup", e => { if (inCanvas(e.target) && !isField(e.target)) clearSel(); }, true);
      document.addEventListener("keydown", e => { if (e.key === "Escape") clearSel(); }, true);
    })();

// Request 107: multi-selection like AutoCAD — Ctrl / Cmd / Shift + click adds or removes a device, a selection
// rectangle on empty canvas selects devices (drag left→right = window: fully inside; right→left = crossing: touched).
// The selection acts like a single device: drag, rotate, duplicate, delete, lock, move to page. Closing the popover keeps
// the selection; Esc or a click on empty canvas ends it. State: simState.selectedPartIds (+ primary simState.selectedPartId).
(function () {
  "use strict";
  if (typeof window === "undefined") return;
  const exists = id => ((currentSchematic && currentSchematic.parts) || []).some(p => p && String(p.id) === id);
  window.simideSelectedPartIds = simideBind__("simideSelectedPartIds", function () {
    const set = (Array.isArray(simState.selectedPartIds) ? simState.selectedPartIds : []).map(String).filter(exists);
    const prim = simState.selectedPartId != null ? String(simState.selectedPartId) : null;
    if (prim && exists(prim) && set.indexOf(prim) < 0) set.push(prim);
    return set;
  });
  window.simideIsPartSelected = simideBind__("simideIsPartSelected", function (id) {
    if (id == null) return false;
    if (String(simState.selectedPartId) === String(id)) return true;
    return Array.isArray(simState.selectedPartIds) && simState.selectedPartIds.map(String).indexOf(String(id)) >= 0;
  });
  window.simideSetSelection = simideBind__("simideSetSelection", function (ids, primary) {
    const list = Array.from(new Set((ids || []).map(String))).filter(exists);
    simState.selectedPartIds = list.length > 1 ? list : [];
    simState.selectedPartId = list.length ? (primary && list.indexOf(String(primary)) >= 0 ? String(primary) : list[list.length - 1]) : null;
    simState.selectedWireIdx = null;
    return list;
  });
  window.simideClearSelection = simideBind__("simideClearSelection", function () {
    simState.selectedPartIds = []; simState.selectedPartId = null; simState.selectedWireIdx = null;
    document.getElementById("componentPopover")?.classList.add("hidden");
  });
  // click on a device: plain click = single selection (a click on a member of the selection keeps it),
  // Ctrl / Cmd / Shift + click = add / remove
  window.simidePartClick = simideBind__("simidePartClick", function (partId, e) {
    const id = String(partId), cur = simideSelectedPartIds();
    const additive = simideShortcutMod(e, "add");
    if (additive) {
      if (cur.indexOf(id) >= 0) {
        const rest = simideSetSelection(cur.filter(x => x !== id));
        if (!rest.length) { simideClearSelection(); renderSchematicCanvas(); return; }
        openComponentPopover(simState.selectedPartId, null, true);
        return;
      }
      simideSetSelection(cur.concat([id]), id);
      openComponentPopover(id, e);
      return;
    }
    if (!(cur.length > 1 && cur.indexOf(id) >= 0)) simState.selectedPartIds = [];
    openComponentPopover(id, e);
  });
  // run a single-device action on every selected device, as one undo step and one message
  function groupRun(label, ids, each) {
    pushSchematicHistory(label);
    const hist = simideSwap__pushSchematicHistory(function () {});
    const toastFn = simideSwap__showToast(function () {});
    const out = [];
    try { ids.forEach((id, i) => out.push(each(id, i))); }
    finally { simideSwap__pushSchematicHistory(hist); simideSwap__showToast(toastFn); }
    return out;
  }
  const isGroup = id => { const ids = simideSelectedPartIds(); return ids.length > 1 && ids.indexOf(String(id)) >= 0 ? ids : null; };
  const wrap = (name, fn) => { const orig = window[name]; if (typeof orig !== "function" || orig.__multi) return; window[name] = fn(orig); window[name].__multi = true; };
  const msg = (t, k) => { if (typeof showToast === "function") showToast(t, k || "info"); };
  function install() {
    wrap("rotateSchematicPartById", orig => function (partId) {
      const ids = isGroup(partId); if (!ids) return orig.apply(this, arguments);
      const around = simideShortcuts().rotate === "group";
      // P116: centres in model coordinates (mode-aware position + drawn size) — no DOM read, so it does not
      // depend on whether the canvas has finished re-rendering (P111 measured the DOM and was timing-sensitive)
      const partOf = id => currentSchematic.parts.find(q => q && String(q.id) === id);
      const centre = id => {
        const p = partOf(id);
        if (!p) return null;
        const eff = typeof getEffectivePartLayout === "function" ? getEffectivePartLayout(p) : null;
        const w = (eff && eff.w) || p.w || 0, h = (eff && eff.h) || p.h || 0;
        return { x: getPartModeLeft(p) + w / 2, y: getPartModeTop(p) + h / 2 };
      };
      const before = {}; ids.forEach(id => { before[id] = centre(id); });
      const pts = ids.map(id => before[id]).filter(Boolean);
      const G = pts.length ? { x: pts.reduce((a, p) => a + p.x, 0) / pts.length, y: pts.reduce((a, p) => a + p.y, 0) / pts.length } : null;
      groupRun(`Rotate ${ids.length} devices`, ids, id => orig(id));
      if (around && G) {
        // P111: AutoCAD-style — each device's centre turns 90° clockwise around the centre of the selection
        ids.forEach(id => {
          const c0 = before[id], c1 = centre(id), p = partOf(id);
          if (!c0 || !c1 || !p) return;
          const tx = G.x - (c0.y - G.y), ty = G.y + (c0.x - G.x);
          setPartModeCoords(p, Math.round((getPartModeLeft(p) + tx - c1.x) / 5) * 5, Math.round((getPartModeTop(p) + ty - c1.y) / 5) * 5);
        });
        syncDiagramJsonTextFromSchematic();
        simideNotifySchematicChanged("group-rotate", { sync: true });
      }
      simideSetSelection(ids, partId); openComponentPopover(String(partId), null, true);
      msg(around ? `Rotated the group of ${ids.length} devices 90° around its centre` : `Rotated ${ids.length} devices by 90° (each in place)`);
    });
    wrap("duplicateSchematicPartById", orig => function (partId) {
      const ids = isGroup(partId); if (!ids) return orig.apply(this, arguments);
      const clones = groupRun(`Duplicate ${ids.length} devices`, ids, id => { orig(id); return simState.selectedPartId; }).filter(Boolean);
      simideSetSelection(clones); if (simState.selectedPartId) openComponentPopover(simState.selectedPartId, null, true);
      msg(`Duplicated ${ids.length} devices — the copies are selected`, "success");
    });
    wrap("deleteSchematicPartById", orig => function (partId) {
      const ids = isGroup(partId); if (!ids) return orig.apply(this, arguments);
      groupRun(`Delete ${ids.length} devices`, ids, id => orig(id));
      simideClearSelection(); renderSchematicCanvas();
      msg(`Deleted ${ids.length} devices. Press Ctrl+Z to undo.`, "warn");
    });
    wrap("toggleSchematicPartLock", orig => function (partId) {
      const ids = isGroup(partId); if (!ids) return orig.apply(this, arguments);
      // P181 SEL-1 (AutoCAD): one state for all — lock all when any is unlocked, else unlock all
      const lockedOf = id => isSchematicPartLocked(currentSchematic.parts.find(q => q && String(q.id) === id));
      const lock = groupLockTarget(ids.map(lockedOf));
      groupRun(`${lock ? "Lock" : "Unlock"} ${ids.length} devices`, ids.filter(id => lockedOf(id) !== lock), id => orig(id));
      simideSetSelection(ids, partId); openComponentPopover(String(partId), null, true);
    });
    wrap("movePartToSchematicPage", orig => function (partId, target, title, opts) {
      const ids = isGroup(partId); if (!ids) return orig.apply(this, arguments);
      const o = opts || {};
      let tgt = target, last = null;
      groupRun(`Move ${ids.length} devices to page`, ids, (id, i) => {
        const pg = orig(id, tgt, title, Object.assign({}, o, { silent: true, keepPopoverOpen: false, followToPage: !!o.followToPage && i === ids.length - 1 }));
        if (pg && pg.id) { tgt = pg.id; last = pg; }
        return pg;
      });
      if (o.followToPage) { simideSetSelection(ids, partId); renderSchematicCanvas(); openComponentPopover(String(partId), null, true); }
      else { simideClearSelection(); renderSchematicCanvas(); }
      if (last) msg(`📄 Moved ${ids.length} devices to ${last.title} (P.${last.num})`);
      return last;
    });
  }
  install();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", install); else setTimeout(install, 0);

  // selection rectangle
  const EMPTY = { schematicViewport: 1, schematicPlaneSizer: 1, schematicPlane: 1, schematicSvgLayer: 1 };
  let mq = null;
  // P109: configurable shortcuts (⚙ Settings › User › Shortcuts; per user, localStorage "simide.shortcuts")
  //   add     = modifier + click that adds / removes a device (default Cmd/Ctrl)
  //   selmode = modifier + click on the canvas that switches to select mode (default Shift)
  //   key     = key that toggles select mode (default none); Esc always returns to pan mode
  //   similar / similarBy = key that selects devices like the selected one, and by what (P181 SEL-2; default none / type)
  const SC_DEFAULT = { add: "meta-ctrl", selmode: "shift", key: "", rotate: "each", similar: "", similarBy: "type" }; // P111 rotate: "each" | "group"
  const RESERVED_KEYS = "fprdg0123456789"; // single-key canvas commands (src/06): fit, pins, rotate, duplicate, grid, wire colours
  const MODS = [["meta-ctrl", "Cmd / Ctrl"], ["shift", "Shift"], ["alt", "Alt / Option"], ["none", "None"]];
  window.SIMIDE_SHORTCUT_DEFAULTS = SC_DEFAULT;
  window.simideShortcuts = simideBind__("simideShortcuts", function () {
    let v = {}; try { v = JSON.parse(localStorage.getItem("simide.shortcuts") || "{}") || {}; } catch (e) { v = {}; }
    return Object.assign({}, SC_DEFAULT, v);
  });
  window.simideSaveShortcuts = simideBind__("simideSaveShortcuts", function (v) {
    const c = Object.assign(simideShortcuts(), v || {});
    if (c.add === "none") c.add = SC_DEFAULT.add; // adding to the selection always needs a modifier
    if (c.selmode !== "none" && c.selmode === c.add) return { error: "Add to selection and Select mode cannot use the same modifier." };
    c.key = String(c.key || "").slice(0, 1).toLowerCase().replace(/[^a-z0-9]/, "");
    if (c.rotate !== "group") c.rotate = "each";
    c.similar = String(c.similar || "").slice(0, 1).toLowerCase().replace(/[^a-z0-9]/, "");
    if (c.similar && (c.similar === c.key || RESERVED_KEYS.indexOf(c.similar) >= 0)) return { error: `Key "${c.similar.toUpperCase()}" already has a canvas command; choose another key for Select similar.` };
    if (SIMILAR_BY.indexOf(c.similarBy) < 0) c.similarBy = "type";
    try { localStorage.setItem("simide.shortcuts", JSON.stringify(c)); } catch (e) { /* private mode: session only */ }
    return c;
  });
  window.simideShortcutMod = simideBind__("simideShortcutMod", function (e, which) {
    if (!e) return false;
    const m = simideShortcuts()[which];
    return m === "meta-ctrl" ? !!(e.metaKey || e.ctrlKey) : m === "shift" ? !!e.shiftKey : m === "alt" ? !!e.altKey : false;
  });
  // modifier + click on the canvas = switch to select mode (capture: before the pan handler and the rectangle)
  document.addEventListener("mousedown", e => {
    if (e.button !== 0 || !e.target || !e.target.closest || !e.target.closest("#schematicViewport") || simState.canvasSelectMode) return;
    if (simideShortcutMod(e, "selmode")) simideToggleCanvasSelectMode(true);
  }, true);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => simideToggleCanvasSelectMode(false)); else setTimeout(() => simideToggleCanvasSelectMode(false), 0);
  document.addEventListener("keydown", e => {
    const k = simideShortcuts().key;
    if (!k || e.ctrlKey || e.metaKey || e.altKey || String(e.key || "").toLowerCase() !== k) return;
    if (e.target && /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
    if (e.target && e.target.isContentEditable) return;
    e.preventDefault(); e.stopPropagation();
    simideToggleCanvasSelectMode();
  }, true);
  // P181 SEL-2: Select similar (AutoCAD SELECTSIMILAR / Quick Select) among the devices shown on this canvas
  const SIMILAR_LABEL = { type: "type", code: "IEC class letter", page: "page", net: "net" };
  function simideSelectSimilar(by, refId) {
    const s = currentSchematic, ref = String(refId || simState.selectedPartId || "");
    if (!s || !ref) return [];
    const shown = new Set(getVisiblePartsForSchematicMode(s).map(p => String(p.id)));
    const ids = similarPartIds(s, ref, by, {
      codeOf: p => { try { return (getIecDesignatorForPart(p, s) || {}).code || ""; } catch (e) { return ""; } },
      pageOf: p => (isSchematicSymbolMode() ? getPartSchemPageId(p, s) : ""),
      candidate: p => shown.has(String(p.id)),
    });
    if (!ids.length) return [];
    simideSetSelection(ids, ref);
    document.getElementById("wirePopover")?.classList.add("hidden");
    openComponentPopover(ref, null, true);
    msg(ids.length > 1 ? `⧉ ${ids.length} devices with the same ${SIMILAR_LABEL[by]} selected` : `No other device with the same ${SIMILAR_LABEL[by]} on this canvas`, ids.length > 1 ? "success" : "info");
    return ids;
  }
  document.addEventListener("keydown", e => {
    const c = simideShortcuts(), t = /** @type {HTMLElement} */ (e.target);
    if (!c.similar || e.ctrlKey || e.metaKey || e.altKey || String(e.key || "").toLowerCase() !== c.similar || !simState.selectedPartId) return;
    if (t && (/^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName) || t.isContentEditable)) return;
    e.preventDefault(); e.stopPropagation();
    simideSelectSimilar(c.similarBy);
  }, true);
  document.addEventListener("click", e => {
    const b = /** @type {HTMLElement} */ (e.target).closest && /** @type {HTMLElement} */ (e.target).closest("#componentPopover [data-similar]");
    if (!b) return;
    e.stopPropagation();
    simideSelectSimilar(b.getAttribute("data-similar"), b.closest("#componentPopover") && simState.selectedPartId);
  });
  window.simideRenderShortcutSettings = simideBind__("simideRenderShortcutSettings", function () {
    const box = document.getElementById("settingsShortcutTools");
    if (!box) return;
    const c = simideShortcuts(), H = simideEscapeHtml || String;
    const sel = (k, opts) => `<select data-sc="${k}" style="padding:3px 6px;background:#0f172a;border:1px solid #475569;color:#f1f5f9;border-radius:2px;font-size:12px">${opts.map(([v, l]) => `<option value="${v}"${c[k] === v ? " selected" : ""}>${H(l)}</option>`).join("")}</select>`;
    const row = (t, d, ctl) => `<tr><td style="padding:5px 10px 5px 0;vertical-align:top"><div style="color:#e2e8f0">${H(t)}</div><div style="color:#94a3b8;font-size:11px">${H(d)}</div></td><td style="padding:5px 0;vertical-align:top;white-space:nowrap">${ctl}</td></tr>`;
    box.innerHTML = `<div class="text-[13px] font-semibold text-slate-100">Shortcuts &amp; selection</div>
      <div class="text-[11px] text-slate-400 -mt-1">Saved for this user on this computer.</div>
      <table style="width:100%;border-collapse:collapse;font-size:12px">
      ${row("Add / remove device (multi-selection)", "Modifier + click on a device. Also adds a selection rectangle to the current selection.", sel("add", MODS.filter(m => m[0] !== "none")))}
      ${row("Switch to select mode", "Modifier + click on the canvas = the cursor button: a drag then draws a selection rectangle.", sel("selmode", MODS))}
      ${row("Select mode on / off", "Key that toggles select mode (empty = none).", `<input data-sc="key" value="${H(c.key || "")}" maxlength="1" placeholder="—" style="width:42px;padding:3px 6px;background:#0f172a;border:1px solid #475569;color:#f1f5f9;border-radius:2px;font-size:12px;text-align:center">`)}
      ${row("Selection rectangle", "Left → right: window (device fully inside). Right → left: crossing (device touched). Works in select mode.", `<span style="color:#94a3b8">fixed</span>`)}
      ${row("Select similar", "Key that selects every device like the selected one on this canvas (AutoCAD Select similar); empty = none. Also as buttons in the device popover.", `<input data-sc="similar" value="${H(c.similar || "")}" maxlength="1" placeholder="—" style="width:42px;padding:3px 6px;background:#0f172a;border:1px solid #475569;color:#f1f5f9;border-radius:2px;font-size:12px;text-align:center">`)}
      ${row("Select similar by", "What the key compares with the selected device.", sel("similarBy", [["type", "Same type"], ["code", "Same IEC 81346 class letter (-K, -Q …)"], ["page", "Same page"], ["net", "Connected by a net"]]))}
      ${row("Rotate a multi-selection", "Each device 90° in its own place, or the whole group 90° around the centre of the selection (AutoCAD).", sel("rotate", [["each", "Each device in place"], ["group", "Whole group around its centre"]]))}
      ${row("End selection / back to pan mode", "Ends the selection and leaves select mode. A click on empty canvas also ends the selection.", `<span style="color:#94a3b8">Esc</span>`)}
      </table><div data-sc-msg style="font-size:11px;color:#fca5a5"></div>
      <div><button type="button" data-sc-reset style="padding:3px 8px;border-radius:5px;border:1px solid #334155;background:#1e293b;color:#e2e8f0;font:11px monospace;cursor:pointer">Restore defaults</button></div>`;
    if (!box.dataset.wired) {
      box.dataset.wired = "1";
      box.addEventListener("change", () => {
        const v = {}; box.querySelectorAll("[data-sc]").forEach(el => { v[el.getAttribute("data-sc")] = el.value; });
        const r = simideSaveShortcuts(v), msgEl = box.querySelector("[data-sc-msg]");
        if (r.error) { if (msgEl) msgEl.textContent = r.error; } else simideRenderShortcutSettings();
      });
      box.addEventListener("click", e => {
        if (!e.target.closest || !e.target.closest("[data-sc-reset]")) return;
        try { localStorage.removeItem("simide.shortcuts"); } catch (er) { /* ignore */ }
        simideRenderShortcutSettings();
      });
    }
  });
  // P108: the rectangle only works in select mode (cursor button left of the node dropdown); otherwise a left drag pans.
  window.simideToggleCanvasSelectMode = simideBind__("simideToggleCanvasSelectMode", function (on) {
    simState.canvasSelectMode = typeof on === "boolean" ? on : !simState.canvasSelectMode;
    const vp = document.getElementById("schematicViewport");
    // P110: Select / Pan pair in the menubar (right of Undo / Redo) — the active tool is highlighted
    [["btnCanvasSelectMode", !!simState.canvasSelectMode], ["btnCanvasPanMode", !simState.canvasSelectMode]].forEach(([id, on]) => {
      const b = document.getElementById(id);
      if (!b) return;
      b.setAttribute("aria-pressed", on ? "true" : "false");
      b.style.background = on ? "rgba(8,145,178,.35)" : ""; b.style.borderColor = on ? "#22d3ee" : ""; b.style.color = on ? "#e0f2fe" : "";
    });
    if (vp) vp.style.cursor = simState.canvasSelectMode ? "crosshair" : "";
    return simState.canvasSelectMode;
  });
  document.addEventListener("mousedown", e => {
    if (!simState.canvasSelectMode) return;
    if (e.button !== 0 || !e.target || !EMPTY[e.target.id] || !e.target.closest("#schematicViewport")) return;
    if (simState.wiringFromPin || simState.activeWireSegDrag || (typeof dragContext !== "undefined" && dragContext)) return;
    mq = { x0: e.clientX, y0: e.clientY, x1: e.clientX, y1: e.clientY, add: simideShortcutMod(e, "add"), el: null };
  });
  window.addEventListener("mousemove", e => {
    if (!mq) return;
    mq.x1 = e.clientX; mq.y1 = e.clientY;
    if (!mq.el && Math.hypot(mq.x1 - mq.x0, mq.y1 - mq.y0) < 5) return;
    if (!mq.el) { mq.el = document.createElement("div"); mq.el.id = "simideSelectionRect"; document.body.appendChild(mq.el); }
    const crossing = mq.x1 < mq.x0;
    mq.el.setAttribute("style", `position:fixed;z-index:9990;pointer-events:none;left:${Math.min(mq.x0, mq.x1)}px;top:${Math.min(mq.y0, mq.y1)}px;width:${Math.abs(mq.x1 - mq.x0)}px;height:${Math.abs(mq.y1 - mq.y0)}px;` +
      (crossing ? "border:1px dashed #22c55e;background:rgba(34,197,94,.10)" : "border:1px solid #38bdf8;background:rgba(56,189,248,.10)"));
  });
  window.addEventListener("mouseup", () => {
    const m = mq; mq = null;
    if (!m || !m.el) return;
    m.el.remove();
    simState._justMarqueeAt = Date.now();
    simideSelectInRect({ left: Math.min(m.x0, m.x1), top: Math.min(m.y0, m.y1), right: Math.max(m.x0, m.x1), bottom: Math.max(m.y0, m.y1) }, m.x1 < m.x0, m.add);
  });
  // rect in client coordinates; crossing = touched devices, window = fully enclosed devices
  window.simideSelectInRect = simideBind__("simideSelectInRect", function (r, crossing, additive) {
    const hits = [];
    document.querySelectorAll("#schematicPartsLayer .schem-part[data-part-id]").forEach(el => {
      const b = el.getBoundingClientRect();
      if (!b.width || !b.height) return;
      const inside = b.left >= r.left && b.right <= r.right && b.top >= r.top && b.bottom <= r.bottom;
      const touch = b.left <= r.right && b.right >= r.left && b.top <= r.bottom && b.bottom >= r.top;
      if (crossing ? touch : inside) hits.push(el.getAttribute("data-part-id"));
    });
    const ids = simideSetSelection(additive ? simideSelectedPartIds().concat(hits) : hits);
    document.getElementById("wirePopover")?.classList.add("hidden");
    // P111: the group popover opens on the primary device (its actions act on the whole selection)
    if (ids.length) openComponentPopover(simState.selectedPartId, null, false);
    else { document.getElementById("componentPopover")?.classList.add("hidden"); renderSchematicCanvas(); }
    if (ids.length) msg(`⧉ ${ids.length} device(s) selected — drag one to move all, R rotate, D duplicate, Del delete${simState.canvasViewMode === "schematic" ? "; click one for Move to page" : ""}.`);
    return ids;
  });
})();

export function simideSet__dragContext(v) {
  return (dragContext = v);
}
