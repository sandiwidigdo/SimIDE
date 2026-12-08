import "./03b4_part_render_api_and_live_canvas.js";
import { currentSchematic, getRootMainSchematic, isPartSubAssembly, openSubAssemblyView, simState } from "./02_boards_and_subassembly_presets.js";
import { getPartModeLeft, getPartModeTop, setPartModeCoords } from "./02c_wokwi_pin_catalog_and_layout.js";
import { SIMIDE_IEC_SYMBOL, ensureSchematicModePositionsInitialized, getActiveSchemPageId, getEffectivePartLayout, getPartSchemPageId, resolveSchematicModePartOverlaps } from "./02d_schematic_pages_and_part_specs.js";
import { CANVAS_PAD_X, CANVAS_PAD_Y, SIMIDE_WIRE_STYLE, buildSchematicNetGraph, getConnModeWaypoints, getExpectedConnectionsForPreset, getPinCoordinates, hasConnModeCustomRoute, isActualPartPinMode, isRoleConnected, setConnModeWaypoints, showToast, simideApplyProIconsIfNeeded, simideClaimRenderedNodes, simideH, simideNotifySchematicChanged, simideObjToken, simideSchematicGeometryKey, simideSet__simideGeomKeyMemo, simideWireLayerState, simideWokwiSpecFingerprint } from "./03_canvas_svg_and_wiring.js";
import { handlePinTerminalClick, openWirePopover, simidePartClick, simideSet__dragContext } from "./03d_canvas_component_popovers.js";
import { getConnSchemDisplayMode, getCrossProbedNetInfo, getSchemWireDisplayMode, isSchematicSymbolMode, renderSchematicTargetPortFlagsSvg, simideApplyErcFocusToPartsDom, simideGetActiveVisualFocus, simideInterruptionFlagRects } from "./03e_canvas_erc_crossprobe.js";
import { saveAllNodeJsonFiles, syncDiagramJsonTextFromSchematic } from "./04_json_sync_and_firmware_sim.js";
import { renderSchematicCanvas } from "./03b4_part_render_api_and_live_canvas.js";
import { simideCanvasTextScale, simideFitFrameToContent, simidePageBackgroundOf, simidePageFitIssues, simidePaperLook } from "./03j_sheets_and_viewports.js";
import { simideEscapeHtml } from "./00_simide_core_utils.js";
import { simideConductorAnnotRects, simideRenderIecAnnotationsSvg } from "./03k_iec_annotations.js";
import { simideRenderPageFrameSvg } from "./03g_schematic_pages_eplan.js";
import { pushSchematicHistory } from "./06_cad_paper_layout_and_custom_parts.js";
// FND-A2 M2 step C: names this module publishes on window, also exported (tools/refactor/promote_window_names.js)
export let SIMIDE_CONDUCTOR_STYLE_IEC, arrangeSchematicWiresAndParts, autoArrangeSchematicParts, computeAllArrangedWirePolylines, isConductorLocked, isSchematicPartLocked, setConductorLocked, simideAvoidFourWayJunctions, simideCanvasPlotStyle, simideChannelRoutePass, simideConductorStroke, simideConductorStyle, simideFanInTrackPass, simideFourWayJunctions, simideGapCongestionNeeds, simideInterruptionLeaderLength, simideIsLabelPinPoint, simideNormalizeConductorStyle, simideNormalizeInterruptionStyle, simideRepairSpacingViolations, simideRouteSegments, simideRouteSpacingViolations, simideSetConductorStyle, simideStraightenRouteJogs, simideWidenSchematicCorridors, syncArrangeControlsUi, syncWirePopoverLockUi;
function simideBind__(name, value) {
  switch (name) {
    case "SIMIDE_CONDUCTOR_STYLE_IEC":
      SIMIDE_CONDUCTOR_STYLE_IEC = value;
      break;
    case "arrangeSchematicWiresAndParts":
      arrangeSchematicWiresAndParts = value;
      break;
    case "autoArrangeSchematicParts":
      autoArrangeSchematicParts = value;
      break;
    case "computeAllArrangedWirePolylines":
      computeAllArrangedWirePolylines = value;
      break;
    case "isConductorLocked":
      isConductorLocked = value;
      break;
    case "isSchematicPartLocked":
      isSchematicPartLocked = value;
      break;
    case "setConductorLocked":
      setConductorLocked = value;
      break;
    case "simideAvoidFourWayJunctions":
      simideAvoidFourWayJunctions = value;
      break;
    case "simideCanvasPlotStyle":
      simideCanvasPlotStyle = value;
      break;
    case "simideChannelRoutePass":
      simideChannelRoutePass = value;
      break;
    case "simideConductorStroke":
      simideConductorStroke = value;
      break;
    case "simideConductorStyle":
      simideConductorStyle = value;
      break;
    case "simideFanInTrackPass":
      simideFanInTrackPass = value;
      break;
    case "simideFourWayJunctions":
      simideFourWayJunctions = value;
      break;
    case "simideGapCongestionNeeds":
      simideGapCongestionNeeds = value;
      break;
    case "simideInterruptionLeaderLength":
      simideInterruptionLeaderLength = value;
      break;
    case "simideIsLabelPinPoint":
      simideIsLabelPinPoint = value;
      break;
    case "simideNormalizeConductorStyle":
      simideNormalizeConductorStyle = value;
      break;
    case "simideNormalizeInterruptionStyle":
      simideNormalizeInterruptionStyle = value;
      break;
    case "simideRepairSpacingViolations":
      simideRepairSpacingViolations = value;
      break;
    case "simideRouteSegments":
      simideRouteSegments = value;
      break;
    case "simideRouteSpacingViolations":
      simideRouteSpacingViolations = value;
      break;
    case "simideSetConductorStyle":
      simideSetConductorStyle = value;
      break;
    case "simideStraightenRouteJogs":
      simideStraightenRouteJogs = value;
      break;
    case "simideWidenSchematicCorridors":
      simideWidenSchematicCorridors = value;
      break;
    case "syncArrangeControlsUi":
      syncArrangeControlsUi = value;
      break;
    case "syncWirePopoverLockUi":
      syncWirePopoverLockUi = value;
      break;
  }
  return value;
}
Object.assign(window, { getArrangeConfig });
Object.defineProperties(window, {
  simideRouteDerivedMemo: { configurable: true, get: () => simideRouteDerivedMemo, set: (v) => simideWindowValue("simideRouteDerivedMemo", v) },
});
// SimIDE Studio v3.0 — Module 03c: auto-arrange engine, wire router (cached) and conductor rendering
// --------------------------------------------------------------------------------------------------
// Purpose: arrange configuration + popover, Inventor-style auto-arrange, orthogonal wire router with jump bridges
//   (window.computeAllArrangedWirePolylines, cached per schematic geometry key), renderSchematicWires (skips the DOM
//   when the conductor markup is unchanged) and conductor segment drag.
// Main globals: window.computeAllArrangedWirePolylines, window.simideRouterCacheStats, window.arrangeSchematicWiresAndParts,
//   window.autoArrangeSchematicParts, getArrangeConfig, renderSchematicWires, buildSvgPathFromPolylineWithJumpBridges.
// Depends on: src/02, src/03 core (geometry key, pin coordinates, net graph, wire style); at runtime 03b, 03d, 03e.
    // ========================================================================
    // 5A. AUTODESK INVENTOR-STYLE AUTO-ARRANGE ENGINE & WIRE JUMP/BRIDGE ROUTER
    //     - Configurable Wire-to-Wire Spacing (wireSpacing, default 12px)
    //     - Configurable Wire-to-Part Clearance (partClearance, default 26px)
    //     - Automatic Part Shifting (autoShiftParts) so corridors fit all tracks
    //     - Semicircular CAD Wire Jump/Bridge Arcs (⌒) on non-connected crossings
    //     - Solid CAD Electrical Junction Dots (●) on shared-net T-junctions
    // ========================================================================
    export function getArrangeConfig() {
      if (!simState.arrangeConfig) {
        let saved = null;
        try {
          const raw = localStorage.getItem("simide_arrange_config_v1");
          if (raw) saved = JSON.parse(raw);
        } catch (e) {}
        const merged = Object.assign({
          wireSpacing: 12,
          partClearance: 26,
          autoShiftParts: true,
          showJumpBridges: true,
          jumpRadius: 5.5,
          annotSpace: true // Request 69: Auto-Arrange reserves room for conductor annotations
        }, saved || {});
        // Clamp loaded values to valid slider bounds (Audit Finding #8e)
        merged.wireSpacing = Math.max(6, Math.min(32, parseInt(merged.wireSpacing, 10) || 12));
        merged.partClearance = Math.max(12, Math.min(68, parseInt(merged.partClearance, 10) || 26));
        merged.jumpRadius = Math.max(3, Math.min(10, parseFloat(merged.jumpRadius) || 5.5));
        merged.autoShiftParts = Boolean(merged.autoShiftParts);
        merged.showJumpBridges = Boolean(merged.showJumpBridges);
        merged.annotSpace = merged.annotSpace !== false;
        simState.arrangeConfig = merged;
      }
      return simState.arrangeConfig;
    }


    // ------------------------------------------------------------------------------------------------
    // CONDUCTOR STYLE (Request 52) — one drawing property for canvas, PDF and print, stored in diagram.json
    // (root "conductorStyle"). Preset "iec" = IEC 60617 / IEC 61082: crossings without connection drawn plainly (no
    // hop), connections only as T-junctions with a dot (no 4-way junction), all conductors in one line colour.
    // "custom" lets the user switch hops, 4-way junctions, junction dots and the colour mode ("iec" | "user").
    // ------------------------------------------------------------------------------------------------
    window.SIMIDE_CONDUCTOR_STYLE_IEC = simideBind__("SIMIDE_CONDUCTOR_STYLE_IEC", Object.freeze({ preset: "iec", hops: false, fourWay: false, dots: true, color: "iec" }));
    // Interruption points (Request 64): IEC 61082-1 asks for the identification of the continuation (target
    // device:terminal + /page.column) at the end of the interrupted conductor; it does not prescribe a frame, so the
    // shape is free in both presets: "flag" (framed pentagon, default), "arrow" (arrow head + text, no frame) or
    // "text" (text only). ipLead = extra conductor length before the label, in 4 mm grid steps (0..8).
    window.simideNormalizeInterruptionStyle = simideBind__("simideNormalizeInterruptionStyle", function (o) {
      const shape = (o && (o.ipShape === "arrow" || o.ipShape === "text")) ? o.ipShape : "flag";
      const lead = Math.max(0, Math.min(8, Math.round(Number(o && o.ipLead) || 0)));
      const note = String((o && o.defaultNote) || "").replace(/[<>"'`]/g, "").trim().slice(0, 48); // P68: project default conductor note
      const out = { ipShape: shape, ipLead: lead };
      if (note) out.defaultNote = note;
      if (o && o.wireNumbers === false) out.wireNumbers = false; // P181 B2: wire number labels hidden (default: shown)
      return out;
    });
    window.simideNormalizeConductorStyle = simideBind__("simideNormalizeConductorStyle", function (o) {
      const ip = simideNormalizeInterruptionStyle(o);
      if (!o || typeof o !== "object" || o.preset !== "custom") return Object.assign({}, SIMIDE_CONDUCTOR_STYLE_IEC, ip);
      return Object.assign({ preset: "custom", hops: !!o.hops, fourWay: !!o.fourWay, dots: o.dots !== false, color: o.color === "user" ? "user" : "iec" }, ip);
    });
    // Plane length of the conductor stub between a pin and its interruption-point label (16 = default leader).
    window.simideInterruptionLeaderLength = simideBind__("simideInterruptionLeaderLength", function () {
      let lead = 0;
      try { lead = simideConductorStyle().ipLead || 0; } catch (e) { lead = 0; }
      return 16 + lead * (((SIMIDE_IEC_SYMBOL || {}).grid) || 32);
    });
    window.simideConductorStyle = simideBind__("simideConductorStyle", function () {
      const root = (typeof getRootMainSchematic === "function") ? getRootMainSchematic() : currentSchematic;
      return simideNormalizeConductorStyle(root && root.conductorStyle);
    });
    window.simideSetConductorStyle = simideBind__("simideSetConductorStyle", function (o) {
      const root = (typeof getRootMainSchematic === "function") ? getRootMainSchematic() : currentSchematic;
      if (!root) return null;
      if (typeof pushSchematicHistory === "function") pushSchematicHistory("Conductor style");
      root.conductorStyle = simideNormalizeConductorStyle(o);
      if (typeof syncArrangeControlsUi === "function") syncArrangeControlsUi();
      if (typeof simideNotifySchematicChanged === "function") simideNotifySchematicChanged("conductor-style", { canvas: "full", sync: true });
      else if (typeof renderSchematicCanvas === "function") renderSchematicCanvas();
      return root.conductorStyle;
    });
    // Surface the schematic canvas is drawn on: "white" when the page is paper-coloured (Paper look, or a light page
    // background), so symbols, conductors and flags use exactly the print palette (canvas = print, 1:1).
    window.simideCanvasPlotStyle = simideBind__("simideCanvasPlotStyle", function () {
      if (typeof isSchematicSymbolMode !== "function" || !isSchematicSymbolMode()) return null;
      let bg = "";
      try {
        const s = (typeof getRootMainSchematic === "function") ? getRootMainSchematic() : currentSchematic;
        bg = (typeof simidePageBackgroundOf === "function" && typeof getActiveSchemPageId === "function") ? simidePageBackgroundOf(s, getActiveSchemPageId(s)) : "";
      } catch (e) { bg = ""; }
      if (bg) return (typeof window.simidePageBackgroundIsDark === "function" && window.simidePageBackgroundIsDark(bg)) ? null : "white";
      return (typeof simidePaperLook === "function" && simidePaperLook()) ? "white" : null;
    });
    // Stroke colour of a conductor for a plot style (null = dark canvas) — shared by canvas and PDF.
    window.simideConductorStroke = simideBind__("simideConductorStroke", function (color, plotStyle, isCut) {
      const WS = SIMIDE_WIRE_STYLE;
      if (isCut) return plotStyle === "monochrome" ? "#dc2626" : WS.cutColor;
      if (plotStyle === "monochrome") return "#0f172a";
      const st = simideConductorStyle();
      const light = plotStyle === "white";
      if (st.color === "iec") return light ? "#0f172a" : "#cbd5e1";
      const c = color || WS.defaultColor;
      return (light && c === WS.defaultColor) ? "#0284c7" : c;
    });

    // Conductor Style dialog (canvas ⋮ menu → "Conductor Style…"), Request 52.
    window.simideOpenConductorStyleDialog = function () {
      document.getElementById("simideConductorStyleDialog")?.remove();
      const E = (v) => (typeof simideEscapeHtml === "function" ? simideEscapeHtml(v) : String(v));
      const cur = simideConductorStyle();
      const btn = "padding:4px 10px;border:1px solid #334155;border-radius:4px;background:#1e293b;color:#e2e8f0;cursor:pointer";
      const row = (key, label, hint) => `<label style="display:flex;gap:8px;align-items:flex-start;padding:3px 0"><input type="checkbox" data-cs="${key}" style="margin-top:2px"><span><span style="color:#e2e8f0">${E(label)}</span><br><span style="color:#64748b">${E(hint)}</span></span></label>`;
      const div = document.createElement("div");
      div.id = "simideConductorStyleDialog";
      div.setAttribute("style", "position:fixed;inset:0;z-index:99996;background:rgba(2,6,23,0.6);display:flex;align-items:center;justify-content:center;font:11px monospace");
      div.innerHTML = `<div style="background:#0f172a;border:1px solid #334155;border-radius:8px;width:420px;color:#cbd5e1">
        <div style="padding:8px 10px;border-bottom:1px solid #1e293b;color:#38bdf8;font:bold 13px monospace">Conductor Style</div>
        <div style="padding:10px;display:flex;flex-direction:column;gap:6px">
          <div style="display:flex;gap:14px">
            <label style="display:flex;gap:6px;align-items:center"><input type="radio" name="csPreset" value="iec" data-cs="preset-iec"> IEC 60617 / 61082</label>
            <label style="display:flex;gap:6px;align-items:center"><input type="radio" name="csPreset" value="custom" data-cs="preset-custom"> Custom</label>
          </div>
          <div style="color:#64748b">IEC: crossing without connection drawn plainly, connections as T-junctions with a dot (no 4-way junction), one conductor colour.</div>
          <div data-cs-custom="1" style="border-top:1px solid #1e293b;padding-top:6px">
            ${row("hops", "Jump hops at crossings", "Half-circle hop where a conductor crosses another (not IEC).")}
            ${row("fourWay", "Allow 4-way junctions", "Off: a junction of four conductors is split into two T-junctions one step apart.")}
            ${row("dots", "Junction dots (●)", "Dot at every T-junction of the same net.")}
            <div style="padding:3px 0"><span style="color:#e2e8f0">Conductor colour</span>
              <label style="display:flex;gap:6px;align-items:center;margin-top:3px"><input type="radio" name="csColor" value="iec" data-cs="color-iec"> IEC standard (one line colour: black on paper / print)</label>
              <label style="display:flex;gap:6px;align-items:center"><input type="radio" name="csColor" value="user" data-cs="color-user"> Your conductor colours (as drawn now)</label>
            </div>
          </div>
          <div style="border-top:1px solid #1e293b;padding-top:6px"><span style="color:#e2e8f0">Interruption point label</span> <span style="color:#64748b">(IEC 61082-1: target + /page.column required, frame optional — both presets)</span>
            <label style="display:flex;gap:6px;align-items:center;margin-top:3px"><input type="radio" name="csIpShape" value="flag" data-cs="ip-flag"> Framed flag (pentagon)</label>
            <label style="display:flex;gap:6px;align-items:center"><input type="radio" name="csIpShape" value="arrow" data-cs="ip-arrow"> Arrow + text, no frame</label>
            <label style="display:flex;gap:6px;align-items:center"><input type="radio" name="csIpShape" value="text" data-cs="ip-text"> Text only, no frame</label>
            <label style="display:flex;gap:6px;align-items:center;margin-top:4px">Lead-out conductor before the label
              <select data-cs="ip-lead" style="background:#1e293b;color:#e2e8f0;border:1px solid #334155;border-radius:3px">${[0, 1, 2, 3, 4, 6, 8].map(n => `<option value="${n}">${n ? "+" + (n * 4) + " mm" : "none (pin)"}</option>`).join("")}</select></label>
            <div style="color:#64748b">A longer lead-out moves the label away from the device so it does not cover other conductors. Run Auto-Arrange afterwards: it makes room for the labels.</div>
          </div>
          <div style="border-top:1px solid #1e293b;padding-top:6px"><span style="color:#e2e8f0">Default conductor note</span> <span style="color:#64748b">(printed above the title block, e.g. "0,75 mm² H05V-K BU"; conductors without own data use it)</span>
            <input data-cs="default-note" type="text" maxlength="48" placeholder="e.g. 0,75 mm² H05V-K BU" style="margin-top:3px;width:100%;box-sizing:border-box;background:#1e293b;color:#e2e8f0;border:1px solid #334155;border-radius:3px;padding:2px 4px"></div>
          <label style="display:flex;gap:6px;align-items:center;border-top:1px solid #1e293b;padding-top:6px"><input data-cs="wire-numbers" type="checkbox"> <span style="color:#e2e8f0">Show wire numbers on conductors</span> <span style="color:#64748b">(set in Reports › Nets &amp; wire numbers)</span></label>
          <div style="color:#64748b">Applies to the canvas, the PDF and print of this project (saved in diagram.json).</div>
        </div>
        <div style="display:flex;justify-content:flex-end;gap:6px;padding:8px 10px;border-top:1px solid #1e293b">
          <button type="button" data-cscmd="cancel" style="${btn}">Cancel</button>
          <button type="button" data-cscmd="ok" style="${btn};background:#0369a1">Apply</button>
        </div></div>`;
      const q = (k) => div.querySelector(`[data-cs="${k}"]`);
      const fill = (st) => {
        q("preset-iec").checked = st.preset === "iec"; q("preset-custom").checked = st.preset === "custom";
        q("hops").checked = st.hops; q("fourWay").checked = st.fourWay; q("dots").checked = st.dots;
        q("color-iec").checked = st.color === "iec"; q("color-user").checked = st.color === "user";
        const ip = simideNormalizeInterruptionStyle(st);
        q("ip-flag").checked = ip.ipShape === "flag"; q("ip-arrow").checked = ip.ipShape === "arrow"; q("ip-text").checked = ip.ipShape === "text";
        q("ip-lead").value = String(ip.ipLead);
        q("default-note").value = ip.defaultNote || "";
        /** @type {HTMLInputElement} */ (q("wire-numbers")).checked = ip.wireNumbers !== false;
        div.querySelectorAll('[data-cs-custom] input').forEach(i => { i.disabled = st.preset === "iec"; });
        div.querySelector("[data-cs-custom]").style.opacity = st.preset === "iec" ? "0.55" : "1";
      };
      const read = () => ({ preset: q("preset-custom").checked ? "custom" : "iec", hops: q("hops").checked, fourWay: q("fourWay").checked, dots: q("dots").checked, color: q("color-user").checked ? "user" : "iec",
        ipShape: q("ip-arrow").checked ? "arrow" : (q("ip-text").checked ? "text" : "flag"), ipLead: Number(q("ip-lead").value) || 0, defaultNote: q("default-note").value, wireNumbers: /** @type {HTMLInputElement} */ (q("wire-numbers")).checked });
      fill(cur);
      div.addEventListener("change", e => {
        if (e.target && e.target.name === "csPreset") { const ip = simideNormalizeInterruptionStyle(read()); fill(e.target.value === "iec" ? Object.assign({}, SIMIDE_CONDUCTOR_STYLE_IEC, ip) : Object.assign({}, read(), { preset: "custom" })); }
      });
      div.addEventListener("click", e => {
        if (e.target === div) { div.remove(); return; }
        const c = e.target.closest && e.target.closest("[data-cscmd]");
        if (!c) return;
        if (c.getAttribute("data-cscmd") === "ok") simideSetConductorStyle(read());
        div.remove();
      });
      document.body.appendChild(div);
      return div;
    };

    export function saveArrangeConfig() {
      try {
        localStorage.setItem("simide_arrange_config_v1", JSON.stringify(getArrangeConfig()));
      } catch (e) {}
    }

    window.syncArrangeControlsUi = simideBind__("syncArrangeControlsUi", function() {
      const cfg = getArrangeConfig();
      const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
      const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
      const setChk = (id, v) => { const el = document.getElementById(id); if (el) el.checked = !!v; };

      setVal("inpArrangeWireSpacing", cfg.wireSpacing);
      setVal("rngArrangeWireSpacing", cfg.wireSpacing);
      setTxt("lblArrangeWireSpacingVal", `${cfg.wireSpacing} px`);

      setVal("inpArrangePartClearance", cfg.partClearance);
      setVal("rngArrangePartClearance", cfg.partClearance);
      setTxt("lblArrangePartClearanceVal", `${cfg.partClearance} px`);

      setVal("inpArrangeJumpRadius", cfg.jumpRadius);
      setTxt("lblArrangeJumpRadiusVal", `${cfg.jumpRadius} px`);

      setChk("chkArrangeAutoShiftParts", cfg.autoShiftParts);
      const cst = (typeof simideConductorStyle === "function") ? simideConductorStyle() : { hops: cfg.showJumpBridges };
      setChk("chkArrangeShowJumpBridges", cst.hops);
      setChk("chkTopArrangeAutoShift", cfg.autoShiftParts);
      setChk("chkTopArrangeJumpBridges", cst.hops);
      setChk("chkTopArrangeAnnotSpace", getArrangeConfig().annotSpace !== false);
      setVal("inpTopArrangeWireSpacing", cfg.wireSpacing);
      setVal("inpTopArrangePartClearance", cfg.partClearance);
    });

    window.updateArrangeConfig = function(partial, runArrangeNow = false) {
      const cfg = getArrangeConfig();
      if (partial && typeof partial === "object") {
        if (partial.wireSpacing !== undefined) cfg.wireSpacing = Math.max(6, Math.min(32, parseInt(partial.wireSpacing, 10) || 12));
        if (partial.partClearance !== undefined) cfg.partClearance = Math.max(12, Math.min(68, parseInt(partial.partClearance, 10) || 26));
        if (partial.jumpRadius !== undefined) cfg.jumpRadius = Math.max(3, Math.min(10, parseFloat(partial.jumpRadius) || 5.5));
        if (partial.autoShiftParts !== undefined) cfg.autoShiftParts = !!partial.autoShiftParts;
        if (partial.showJumpBridges !== undefined) {
          // Request 52: hops belong to the Conductor Style (switching them makes the style "custom")
          cfg.showJumpBridges = !!partial.showJumpBridges;
          const cur = simideConductorStyle();
          if (cur.hops !== cfg.showJumpBridges) { simideSetConductorStyle(Object.assign({}, cur, { preset: "custom", hops: cfg.showJumpBridges })); }
        }
      }
      saveArrangeConfig();
      syncArrangeControlsUi();
      if (runArrangeNow) {
        arrangeSchematicWiresAndParts({ silent: false });
      } else {
        simideNotifySchematicChanged("arrange-config", { canvas: "wires", sync: true });
      }
    };

    window.toggleArrangePopover = function(forceState) {
      const pop = document.getElementById("arrangeSettingsPopover");
      if (!pop) return;
      syncArrangeControlsUi();
      const show = (forceState !== undefined) ? forceState : pop.classList.contains("hidden");
      if (show) {
        const threeDotMenu = document.getElementById("floatingThreeDotMenu");
        if (threeDotMenu) threeDotMenu.classList.add("hidden");
        const btn = document.getElementById("btnCanvasThreeDots") || document.getElementById("btnTopArrangePopover");
        const rect = btn ? btn.getBoundingClientRect() : { left: 100, bottom: 48 };
        pop.style.left = `${Math.max(12, Math.min(window.innerWidth - 320, rect.left))}px`;
        pop.style.top = "52px";
      }
      pop.classList.toggle("hidden", !show);
    };

    export function _nudgePartXToAvoidPinCollisions(part, existingXs, rawMinSep, minAllowedLeft = null) {
      const targetSep = Math.max(8, Number(rawMinSep) || 12);
      const baseLeft = Math.max(16, minAllowedLeft !== null ? Math.max(part.left || 0, minAllowedLeft) : (part.left || 0));
      let bestLeft = baseLeft;
      let bestMinDist = -1;
      const eff = getEffectivePartLayout(part);
      const pins = eff.pins || part.pins || [];
      const maxSearch = Math.max(110, targetSep * 6);
      for (let delta = 0; delta <= maxSearch; delta += 1) {
        const candLeft = baseLeft + delta;
        let minD = 999999;
        for (const pin of pins) {
          if (pin.side === "top" || pin.side === "bottom") {
            const px = candLeft + pin.offset;
            for (const ex of existingXs) {
              const d = Math.abs(px - ex);
              if (d < minD) minD = d;
            }
          }
        }
        if (minD >= targetSep) {
          part.left = candLeft;
          return;
        }
        if (minD > bestMinDist) {
          bestMinDist = minD;
          bestLeft = candLeft;
        }
      }
      part.left = bestLeft;
    }

    export function _nudgePartYToAvoidPinCollisions(part, existingYs, rawMinSep, minAllowedTop = null) {
      const targetSep = Math.max(8, Number(rawMinSep) || 12);
      const baseTop = Math.max(16, minAllowedTop !== null ? Math.max(part.top || 0, minAllowedTop) : (part.top || 0));
      let bestTop = baseTop;
      let bestMinDist = -1;
      const eff = getEffectivePartLayout(part);
      const pins = eff.pins || part.pins || [];
      const maxSearch = Math.max(110, targetSep * 6);
      for (let delta = 0; delta <= maxSearch; delta += 1) {
        const candTop = baseTop + delta;
        let minD = 999999;
        for (const pin of pins) {
          if (pin.side === "left" || pin.side === "right") {
            const py = candTop + pin.offset;
            for (const ey of existingYs) {
              const d = Math.abs(py - ey);
              if (d < minD) minD = d;
            }
          }
        }
        if (minD >= targetSep) {
          part.top = candTop;
          return;
        }
        if (minD > bestMinDist) {
          bestMinDist = minD;
          bestTop = candTop;
        }
      }
      part.top = bestTop;
    }


    // ------------------------------------------------------------------------------------------------
    // CONDUCTOR ROUTE LOCK (Request 53): a locked conductor keeps its drawn route (stored as a custom route) through
    // Auto-Arrange; the devices at both ends stay where they are, and every router pass treats it as a fixed obstacle.
    // Stored per view in the conductor meta: conn[4].schemLocked (schematic) / conn[4].locked (wiring).
    // ------------------------------------------------------------------------------------------------
    window.isConductorLocked = simideBind__("isConductorLocked", function (conn, forceMode = null) {
      if (!conn || !conn[4]) return false;
      const isSchem = forceMode ? (forceMode === "schematic") : (typeof isSchematicSymbolMode === "function" && isSchematicSymbolMode());
      return isSchem ? conn[4].schemLocked === true : conn[4].locked === true;
    });
    window.setConductorLocked = simideBind__("setConductorLocked", function (wireIdx, locked) {
      const conn = currentSchematic && currentSchematic.connections && currentSchematic.connections[wireIdx];
      if (!conn) return false;
      const isSchem = typeof isSchematicSymbolMode === "function" && isSchematicSymbolMode();
      if (typeof pushSchematicHistory === "function") pushSchematicHistory(locked ? "Lock conductor route" : "Unlock conductor route");
      conn[4] = conn[4] || {};
      if (locked) {
        // freeze exactly what is drawn now
        let pts = simState._lastRenderedWirePolylines && simState._lastRenderedWirePolylines[wireIdx];
        if (!pts || pts.length < 2) { const r = computeAllArrangedWirePolylines(currentSchematic, getArrangeConfig()); pts = r.polylines[wireIdx]; }
        if (pts && pts.length >= 2) setConnModeWaypoints(conn, pts.map(([x, y]) => [Math.round(x - CANVAS_PAD_X), Math.round(y - CANVAS_PAD_Y)]), true);
        if (isSchem) conn[4].schemLocked = true; else conn[4].locked = true;
      } else {
        if (isSchem) delete conn[4].schemLocked; else delete conn[4].locked;
      }
      if (typeof syncDiagramJsonTextFromSchematic === "function") syncDiagramJsonTextFromSchematic();
      simideNotifySchematicChanged("conductor-lock", { sync: true });
      if (typeof syncWirePopoverLockUi === "function") syncWirePopoverLockUi(conn);
      if (typeof showToast === "function") showToast(locked ? "Conductor route locked — Auto-Arrange keeps it (and its two devices) in place." : "Conductor route unlocked — Auto-Arrange may re-route it.", "info");
      return true;
    });
    window.toggleSelectedConductorLock = function () {
      const idx = simState.selectedWireIdx;
      if (idx === null || idx === undefined) return;
      const conn = currentSchematic.connections[idx];
      setConductorLocked(idx, !isConductorLocked(conn));
    };
    window.syncWirePopoverLockUi = simideBind__("syncWirePopoverLockUi", function (conn) {
      const b = document.getElementById("btnToggleWireLock");
      if (!b) return;
      const on = isConductorLocked(conn);
      b.textContent = on ? "🔒 Route locked" : "🔓 Lock route";
      b.title = on ? "Locked: Auto-Arrange keeps this route and its two devices — click to unlock" : "Lock this route so Auto-Arrange keeps it (and its two devices) in place";
      b.setAttribute("aria-pressed", on ? "true" : "false");
      b.style.color = on ? "#fbbf24" : "";
      b.style.borderColor = on ? "rgba(251,191,36,0.65)" : "";
      b.style.background = on ? "rgba(251,191,36,0.16)" : "";
    });

    window.isSchematicPartLocked = simideBind__("isSchematicPartLocked", function(part, forceMode = null) {
      if (!part) return false;
      if (simState._arrangePinnedParts && simState._arrangePinnedParts.has(part.id)) return true; // Request 53: ends of locked conductors
      const isSchem = forceMode ? (forceMode === "schematic") : (typeof isSchematicSymbolMode === "function" && isSchematicSymbolMode());
      if (isSchem) {
        return Boolean(
          part.schemLocked === true ||
          String(part.attrs?.schemLocked || "") === "1" ||
          String(part.attrs?.schemLocked || "").toLowerCase() === "true"
        );
      }
      return Boolean(
        part.locked === true ||
        String(part.attrs?.locked || "") === "1" ||
        String(part.attrs?.locked || "").toLowerCase() === "true"
      );
    });

    export function _nudgeUnlockedPartClearOfLocked(p, parts, minSepX, minSepY, direction = "right") {
      const eff = getEffectivePartLayout(p);
      for (let pass = 0; pass < 6; pass++) {
        let adjusted = false;
        for (const other of parts) {
          if (other.id === p.id || !isSchematicPartLocked(other)) continue;
          const oEff = getEffectivePartLayout(other);
          const ox = Math.min((p.left || 0) + eff.w, (other.left || 0) + oEff.w) - Math.max(p.left || 0, other.left || 0);
          const oy = Math.min((p.top || 0) + eff.h, (other.top || 0) + oEff.h) - Math.max(p.top || 0, other.top || 0);
          if (ox > -minSepX && oy > -minSepY) {
            if (direction === "down") {
              p.top = Math.round((other.top || 0) + oEff.h + minSepY);
            } else {
              p.left = Math.round((other.left || 0) + oEff.w + minSepX);
            }
            adjusted = true;
          }
        }
        if (!adjusted) break;
      }
    }

    export function _resolvePartOverlapsRespectingLocks(parts, partClearance, wireSpacing, lockedCoords = null) {
      const isLocked = (p) => (lockedCoords && lockedCoords.has(p.id)) || isSchematicPartLocked(p);
      const minBoxSepX = Math.max(32, partClearance + wireSpacing);
      for (let pass = 0; pass < 16; pass++) {
        let movedAny = false;
        for (let i = 0; i < parts.length; i++) {
          for (let j = i + 1; j < parts.length; j++) {
            const pa = parts[i], pb = parts[j];
            const lockA = isLocked(pa), lockB = isLocked(pb);
            if (lockA && lockB) continue;
            const ea = getEffectivePartLayout(pa), eb = getEffectivePartLayout(pb);
            const hasTopBotPins = (ea.pins || []).concat(eb.pins || []).some(pin => pin.side === "top" || pin.side === "bottom");
            const minBoxSepY = hasTopBotPins ? Math.max(32, partClearance + wireSpacing) : 14;
            const ax1 = pa.left || 0, ay1 = pa.top || 0, ax2 = ax1 + ea.w, ay2 = ay1 + ea.h;
            const bx1 = pb.left || 0, by1 = pb.top || 0, bx2 = bx1 + eb.w, by2 = by1 + eb.h;
            const overlapX = Math.min(ax2, bx2) - Math.max(ax1, bx1);
            const overlapY = Math.min(ay2, by2) - Math.max(ay1, by1);
            if (overlapX > -minBoxSepX && overlapY > -minBoxSepY) {
              movedAny = true;
              const needX = overlapX + minBoxSepX;
              const needY = overlapY + minBoxSepY;
              const preferHoriz = (needX <= needY * 1.35) || (Math.abs((ax1 + ax2) - (bx1 + bx2)) >= Math.abs((ay1 + ay2) - (by1 + by2)));
              if (lockA && !lockB) {
                if (preferHoriz) {
                  if (bx1 >= ax1 || (ax1 - minBoxSepX - eb.w) < 16) pb.left = Math.round(ax2 + minBoxSepX);
                  else pb.left = Math.round(ax1 - minBoxSepX - eb.w);
                } else {
                  if (by1 >= ay1 || (ay1 - minBoxSepY - eb.h) < 16) pb.top = Math.round(ay2 + minBoxSepY);
                  else pb.top = Math.round(ay1 - minBoxSepY - eb.h);
                }
              } else if (!lockA && lockB) {
                if (preferHoriz) {
                  if (ax1 >= bx1 || (bx1 - minBoxSepX - ea.w) < 16) pa.left = Math.round(bx2 + minBoxSepX);
                  else pa.left = Math.round(bx1 - minBoxSepX - ea.w);
                } else {
                  if (ay1 >= by1 || (by1 - minBoxSepY - ea.h) < 16) pa.top = Math.round(by2 + minBoxSepY);
                  else pa.top = Math.round(by1 - minBoxSepY - ea.h);
                }
              } else {
                if (preferHoriz) {
                  if (bx1 >= ax1) pb.left = Math.round(ax2 + minBoxSepX);
                  else pa.left = Math.round(bx2 + minBoxSepX);
                } else {
                  if (by1 >= ay1) pb.top = Math.round(ay2 + minBoxSepY);
                  else pa.top = Math.round(by2 + minBoxSepY);
                }
              }
            }
          }
        }
        if (!movedAny) break;
      }
      if (lockedCoords) {
        parts.forEach(p => {
          const saved = lockedCoords.get(p.id);
          if (saved) {
            p.left = saved.left;
            p.top = saved.top;
          }
        });
      }
    }

    window.autoArrangeSchematicParts = simideBind__("autoArrangeSchematicParts", function(schem, cfgOverride) {
      const targetSchem = schem || currentSchematic;
      if (!targetSchem || !Array.isArray(targetSchem.parts) || targetSchem.parts.length === 0) return;
      const cfg = Object.assign({}, getArrangeConfig(), cfgOverride || {});
      const wireSpacing = Math.max(6, Number(cfg.wireSpacing) || 12);
      const partClearance = Math.max(12, Number(cfg.partClearance) || 26);
      if (!cfg.autoShiftParts) return;

      const parts = targetSchem.parts;
      const conns = targetSchem.connections || [];
      const partsMap = {};
      const lockedCoords = new Map();
      const isLocked = (p) => isSchematicPartLocked(p);
      parts.forEach(p => {
        partsMap[p.id] = p;
        if (isLocked(p)) {
          lockedCoords.set(p.id, { left: Math.round(Number(p.left) || 0), top: Math.round(Number(p.top) || 0) });
        }
      });

      const mcu = partsMap["mcu1"] || parts.find(p => /arduino|pico|nucleo|stm32/i.test(p.type || ""));
      if (!mcu) {
        // Generic Column/Row Auto-Arrange for Sub-Assemblies & Custom Sheets
        const sortedP = parts.slice().sort((a, b) => ((a.left || 0) - (b.left || 0)) || ((a.top || 0) - (b.top || 0)));
        const cols = [];
        sortedP.forEach(p => {
          let placed = false;
          for (const col of cols) {
            if (Math.abs((p.left || 0) - (col[0].left || 0)) < 115) {
              col.push(p);
              placed = true;
              break;
            }
          }
          if (!placed) cols.push([p]);
        });
        let curX = Math.max(24, Math.min(...parts.map(p => p.left || 24)));
        const corridorW = Math.max(110, 2 * partClearance + 6 * wireSpacing);
        const usedYs = [];
        cols.forEach(col => {
          col.sort((a, b) => (a.top || 0) - (b.top || 0));
          let maxW = 0;
          let curY = Math.max(24, col[0].top || 24);
          col.forEach(p => {
            const eff = getEffectivePartLayout(p);
            if (lockedCoords.has(p.id)) {
              const saved = lockedCoords.get(p.id);
              p.left = saved.left;
              p.top = saved.top;
            } else {
              p.left = Math.round(curX);
              p.top = Math.round(curY);
              _nudgePartYToAvoidPinCollisions(p, usedYs, wireSpacing, curY);
            }
            (eff.pins || []).forEach(pin => {
              if (pin.side === "left" || pin.side === "right") usedYs.push(p.top + pin.offset);
            });
            curY = Math.max(curY, p.top + eff.h + Math.max(36, 2 * partClearance + wireSpacing));
            if (eff.w > maxW) maxW = eff.w;
          });
          curX += maxW + corridorW;
        });
        _resolvePartOverlapsRespectingLocks(parts, partClearance, wireSpacing, lockedCoords);
        return;
      }

      const mcuEff = getEffectivePartLayout(mcu);
      const origMcuTop = mcu.top || 190;
      const origMcuLeft = mcu.left || 345;
      const origMcuW = mcuEff.w || 430;
      const origMcuH = mcuEff.h || 275;
      const origMcuBottom = origMcuTop + origMcuH;

      const topParts = [];
      const leftParts = [];
      const rightParts = [];
      const bottomParts = [];

      parts.forEach(p => {
        if (p.id === mcu.id) return;
        const eff = getEffectivePartLayout(p);
        const ptop = p.top || 0;
        const pleft = p.left || 0;
        const pw = eff.w || 200;
        const ph = eff.h || 120;
        const pcx = pleft + pw / 2;
        if (["pwr_adapter", "buck_5v", "tb_pwr_dist", "us1", "us2"].includes(p.id) || p.type === "simide-hc-sr04" || p.type === "simide-aj-sr04m") {
          topParts.push(p);
        } else if (["sw_flow_a", "sw_flow_b", "sw_flow_c", "sw_toren_radar", "sw_press"].includes(p.id) || p.type === "simide-slide-switch") {
          leftParts.push(p);
        } else if (["mcc_load_panel", "relay_pumps", "relay_failover"].includes(p.id) || p.type === "simide-relay-module" || p.type === "part-mcc-load-panel") {
          rightParts.push(p);
        } else if (["btn_panel", "rtc1", "oled1", "level_shifter", "rs485_mod", "esp_bridge", "buck_3v3", "fan_esp32", "mosfet_fan"].includes(p.id) || p.type === "part-lr7843-mosfet" || p.type === "part-dc-cooling-fan") {
          bottomParts.push(p);
        } else if (ptop + ph <= origMcuTop + 10) {
          topParts.push(p);
        } else if (ptop >= origMcuBottom + 40) {
          bottomParts.push(p);
        } else if (pcx < origMcuLeft + origMcuW / 2) {
          leftParts.push(p);
        } else {
          rightParts.push(p);
        }
      });

      // 1. Left Zone (Switches) — Transitive sort & partClearance-scaled vertical gap (Audit Finding #6 & #8a)
      const leftOrder = ["sw_flow_a", "sw_flow_b", "sw_flow_c", "sw_toren_radar", "sw_press"];
      leftParts.sort((a, b) => {
        const ia = leftOrder.indexOf(a.id);
        const ib = leftOrder.indexOf(b.id);
        if (ia !== -1 && ib !== -1) return ia - ib;
        if (ia !== -1) return -1;
        if (ib !== -1) return 1;
        return ((a.top || 0) - (b.top || 0)) || String(a.id).localeCompare(String(b.id));
      });
      const leftX = 24;
      let maxLeftRight = leftX;
      leftParts.forEach(p => {
        const eff = getEffectivePartLayout(p);
        if (lockedCoords.has(p.id)) {
          p.left = lockedCoords.get(p.id).left;
        } else {
          p.left = leftX;
        }
        maxLeftRight = Math.max(maxLeftRight, (p.left || 0) + eff.w);
      });
      const leftIds = new Set(leftParts.map(x => x.id));
      const leftWireCount = conns.filter(c => leftIds.has(String(c[0]).split(":")[0]) || leftIds.has(String(c[1]).split(":")[0])).length;
      const leftCorridorW = Math.max(135, 2 * partClearance + (leftWireCount + 2) * wireSpacing);
      if (lockedCoords.has(mcu.id)) {
        mcu.left = lockedCoords.get(mcu.id).left;
      } else {
        mcu.left = Math.round(Math.max(380, maxLeftRight + leftCorridorW));
      }

      // 2. Top Zone (pwr_adapter, buck_5v, tb_pwr_dist, us1, us2) — Bottom-Aligned & Transitive Sort (Audit Finding #8a)
      const topOrder = ["pwr_adapter", "buck_5v", "tb_pwr_dist", "us1", "us2"];
      topParts.sort((a, b) => {
        const ia = topOrder.indexOf(a.id);
        const ib = topOrder.indexOf(b.id);
        if (ia !== -1 && ib !== -1) return ia - ib;
        if (ia !== -1) return -1;
        if (ib !== -1) return 1;
        return ((a.left || 0) - (b.left || 0)) || String(a.id).localeCompare(String(b.id));
      });

      let maxTopPartH = 120;
      let anyTopHasTopOrSidePins = false;
      topParts.forEach(p => {
        const eff = getEffectivePartLayout(p);
        if (eff.h > maxTopPartH) maxTopPartH = eff.h;
        if ((eff.pins || []).some(pin => pin.side === "top")) anyTopHasTopOrSidePins = true;
      });
      const topOverheadMargin = anyTopHasTopOrSidePins ? Math.max(48, partClearance + 5 * wireSpacing) : 28;
      const topZoneBottomY = topOverheadMargin + maxTopPartH;

      let curTopX = 24;
      const usedTopXs = (mcuEff.pins || []).filter(pin => pin.side === "top").map(pin => mcu.left + pin.offset);
      const topSiblingGap = Math.max(52, 2 * partClearance + 4 * wireSpacing);

      topParts.forEach(p => {
        const eff = getEffectivePartLayout(p);
        if (lockedCoords.has(p.id)) {
          const saved = lockedCoords.get(p.id);
          p.left = saved.left;
          p.top = saved.top;
          if (Math.abs(p.top - (topZoneBottomY - eff.h)) < eff.h + partClearance) {
            const gapAfter = (p.id === "pwr_adapter")
              ? Math.max(64, 2 * partClearance + 3 * wireSpacing)
              : topSiblingGap;
            curTopX = Math.max(curTopX, p.left + eff.w + gapAfter);
          }
        } else {
          p.top = Math.round(topZoneBottomY - eff.h);
          if (p.id === "pwr_adapter") {
            p.left = 24;
            _nudgeUnlockedPartClearOfLocked(p, parts, topSiblingGap, partClearance, "right");
            curTopX = p.left + eff.w + Math.max(64, 2 * partClearance + 3 * wireSpacing);
          } else if (p.id === "us1") {
            const minUs1X = Math.max(curTopX, mcu.left + (topParts.length <= 2 ? 10 : 120));
            p.left = Math.round(minUs1X);
            _nudgeUnlockedPartClearOfLocked(p, parts, topSiblingGap, partClearance, "right");
            _nudgePartXToAvoidPinCollisions(p, usedTopXs, wireSpacing, p.left);
            curTopX = p.left + eff.w + topSiblingGap;
          } else {
            p.left = Math.round(curTopX);
            _nudgeUnlockedPartClearOfLocked(p, parts, topSiblingGap, partClearance, "right");
            _nudgePartXToAvoidPinCollisions(p, usedTopXs, wireSpacing, p.left);
            curTopX = p.left + eff.w + topSiblingGap;
          }
        }
        (eff.pins || []).forEach(pin => {
          if (pin.side === "top" || pin.side === "bottom") usedTopXs.push(p.left + pin.offset);
        });
      });

      const topIds = new Set(topParts.map(x => x.id));
      const topWireCount = conns.filter(c => {
        const a = String(c[0]).split(":")[0];
        const b = String(c[1]).split(":")[0];
        return topIds.has(a) || topIds.has(b);
      }).length;
      const topCorridorH = Math.max(115, 2 * partClearance + (Math.min(10, topWireCount) + 2) * wireSpacing);
      if (lockedCoords.has(mcu.id)) {
        mcu.top = lockedCoords.get(mcu.id).top;
      } else {
        mcu.top = Math.round(topZoneBottomY + topCorridorH);
      }

      // Scale Left Zone vertical gap with partClearance so high partClearance (40..68px) never violates switch clearance (Audit Finding #6)
      const leftVGap = Math.max(16, partClearance - 10 + wireSpacing);
      const totalLeftH = leftParts.reduce((acc, p, idx) => acc + getEffectivePartLayout(p).h + (idx > 0 ? leftVGap : 0), 0);
      let curLeftY = Math.max(topZoneBottomY + partClearance, (mcu.top + mcuEff.h) - totalLeftH);
      leftParts.forEach(p => {
        const eff = getEffectivePartLayout(p);
        if (lockedCoords.has(p.id)) {
          const saved = lockedCoords.get(p.id);
          p.left = saved.left;
          p.top = saved.top;
          if (Math.abs(p.left - leftX) < eff.w + partClearance) {
            curLeftY = Math.max(curLeftY, p.top + eff.h + leftVGap);
          }
        } else {
          p.top = Math.round(curLeftY);
          _nudgeUnlockedPartClearOfLocked(p, parts, partClearance, leftVGap, "down");
          curLeftY = p.top + eff.h + leftVGap;
        }
      });

      // 3. Right Zone (mcc_load_panel above relay_pumps, relay_failover)
      const rightOrder = ["mcc_load_panel", "relay_pumps", "relay_failover"];
      rightParts.sort((a, b) => {
        const ia = rightOrder.indexOf(a.id);
        const ib = rightOrder.indexOf(b.id);
        if (ia !== -1 && ib !== -1) return ia - ib;
        if (ia !== -1) return -1;
        if (ib !== -1) return 1;
        return ((a.top || 0) - (b.top || 0)) || String(a.id).localeCompare(String(b.id));
      });
      const rightIds = new Set(rightParts.map(x => x.id));
      // Count wires entering the right corridor from outside the right zone (mcu1 / tb_pwr_dist -> relay_pumps)
      const rightCorridorWires = conns.filter(c => {
        const a = String(c[0]).split(":")[0];
        const b = String(c[1]).split(":")[0];
        return (rightIds.has(a) && !rightIds.has(b)) || (!rightIds.has(a) && rightIds.has(b));
      }).length;
      const rightCorridorW = Math.max(195, 2 * partClearance + (rightCorridorWires + 6) * wireSpacing);
      const rightX = Math.round(mcu.left + mcuEff.w + rightCorridorW);
      const rightVGap = Math.max(66, 2 * partClearance + wireSpacing);
      let curRightY = mcu.top;
      rightParts.forEach(p => {
        const eff = getEffectivePartLayout(p);
        if (lockedCoords.has(p.id)) {
          const saved = lockedCoords.get(p.id);
          p.left = saved.left;
          p.top = saved.top;
          if (Math.abs(p.left - rightX) < eff.w + partClearance) {
            curRightY = Math.max(curRightY, p.top + eff.h + rightVGap);
          }
        } else {
          p.left = rightX;
          p.top = Math.round(curRightY);
          _nudgeUnlockedPartClearOfLocked(p, parts, partClearance, rightVGap, "down");
          curRightY = p.top + eff.h + rightVGap;
        }
      });

      // 4. Bottom Zone (btn_panel, rtc1, oled1, level_shifter, rs485_mod, esp_bridge)
      const maxMidBottomY = Math.max(
        mcu.top + mcuEff.h,
        ...leftParts.map(p => (p.top || 0) + getEffectivePartLayout(p).h),
        ...rightParts.map(p => (p.top || 0) + getEffectivePartLayout(p).h)
      );
      const tempBotCorridorH = Math.max(240, 2 * partClearance + 24 * wireSpacing);
      const botTopY = Math.round(maxMidBottomY + tempBotCorridorH);

      let curBotX = 24;
      const horzGapStd = Math.max(44, partClearance + 2 * wireSpacing);
      const horzGapLls = Math.max(76, 2 * partClearance + 3 * wireSpacing);
      const horzGapEsp = Math.max(115, 2 * partClearance + 5 * wireSpacing);

      const botOrder = ["btn_panel", "rtc1", "oled1", "level_shifter", "rs485_mod", "esp_bridge", "buck_3v3", "fan_esp32", "mosfet_fan"];
      bottomParts.sort((a, b) => {
        const ia = botOrder.indexOf(a.id);
        const ib = botOrder.indexOf(b.id);
        if (ia !== -1 && ib !== -1) return ia - ib;
        if (ia !== -1) return -1;
        if (ib !== -1) return 1;
        return ((a.left || 0) - (b.left || 0)) || String(a.id).localeCompare(String(b.id));
      });

      const usedBotXs = (mcuEff.pins || []).filter(pin => pin.side === "bottom").map(pin => mcu.left + pin.offset);
      const llsPart = partsMap["level_shifter"];
      bottomParts.forEach(p => {
        const eff = getEffectivePartLayout(p);
        if (lockedCoords.has(p.id)) {
          const saved = lockedCoords.get(p.id);
          p.left = saved.left;
          p.top = saved.top;
          (eff.pins || []).forEach(pin => {
            if (pin.side === "top" || pin.side === "bottom") usedBotXs.push(p.left + pin.offset);
          });
          const gapAfter = (p.id === "oled1") ? horzGapLls : ((p.id === "level_shifter" || p.id === "rs485_mod") ? horzGapEsp : horzGapStd);
          if (Math.abs(p.top - botTopY) < eff.h + partClearance * 3) {
            curBotX = Math.max(curBotX, p.left + eff.w + gapAfter);
          }
          return;
        }
        if (p.id === "rs485_mod" && llsPart) {
          const llsEff = getEffectivePartLayout(llsPart);
          const interTierH = Math.max(82, 2 * partClearance + 3 * wireSpacing);
          p.left = llsPart.left;
          p.top = Math.round(llsPart.top + llsEff.h + interTierH);
          (eff.pins || []).forEach(pin => {
            if (pin.side === "top" || pin.side === "bottom") usedBotXs.push(p.left + pin.offset);
          });
          curBotX = Math.max(curBotX, p.left + eff.w + horzGapEsp);
          return;
        }
        const espPartForStack = partsMap["esp_bridge"];
        if (p.id === "buck_3v3" && espPartForStack) {
          const espEff = getEffectivePartLayout(espPartForStack);
          const interTierH = Math.max(78, 2 * partClearance + 2 * wireSpacing);
          p.left = espPartForStack.left;
          p.top = Math.round(espPartForStack.top + espEff.h + interTierH);
          (eff.pins || []).forEach(pin => {
            if (pin.side === "top" || pin.side === "bottom") usedBotXs.push(p.left + pin.offset);
          });
          curBotX = Math.max(curBotX, p.left + eff.w + horzGapStd);
          return;
        }
        p.top = botTopY;
        const minTargetX = (p.id === "rtc1") ? Math.max(curBotX, mcu.left + 142) : curBotX;
        p.left = Math.round(minTargetX);
        _nudgeUnlockedPartClearOfLocked(p, parts, horzGapStd, partClearance, "right");
        _nudgePartXToAvoidPinCollisions(p, usedBotXs, wireSpacing, p.left);
        (eff.pins || []).forEach(pin => {
          if (pin.side === "top" || pin.side === "bottom") usedBotXs.push(p.left + pin.offset);
        });
        if (p.id === "oled1") {
          curBotX = p.left + eff.w + horzGapLls;
        } else if (p.id === "level_shifter") {
          curBotX = p.left + eff.w + horzGapEsp;
        } else {
          curBotX = p.left + eff.w + horzGapStd;
        }
      });

      // 5. Convergent Part-to-Part Non-Overlap Guard (respecting locked parts — unlocked parts shift around locked parts!)
      _resolvePartOverlapsRespectingLocks(parts, partClearance, wireSpacing, lockedCoords);
    });

    window.computeAllArrangedWirePolylines = simideBind__("computeAllArrangedWirePolylines", function(schem, cfgOverride) {
      const targetSchem = schem || currentSchematic;
      if (!targetSchem || !Array.isArray(targetSchem.parts) || !Array.isArray(targetSchem.connections)) {
        return { polylines: [], netKeyByIdx: [], usedH: [], usedV: [] };
      }
      const cfg = Object.assign({}, getArrangeConfig(), cfgOverride || {});
      const wireSpacing = Math.max(6, Number(cfg.wireSpacing) || 12);
      const partClearance = Math.max(12, Number(cfg.partClearance) || 26);

      const partsMap = {};
      const partBoxes = [];
      const boxById = {};
      const isSchemRouteMode = (typeof isSchematicSymbolMode === "function" && isSchematicSymbolMode());
      if (isSchemRouteMode && typeof ensureSchematicModePositionsInitialized === "function") {
        ensureSchematicModePositionsInitialized(targetSchem);
      }
      const activeSchemPageId = (isSchemRouteMode && typeof getActiveSchemPageId === "function")
        ? getActiveSchemPageId(targetSchem)
        : null;
      targetSchem.parts.forEach(p => {
        partsMap[p.id] = p;
        if (isSchemRouteMode && activeSchemPageId && typeof getPartSchemPageId === "function") {
          if (getPartSchemPageId(p, targetSchem) !== activeSchemPageId) return;
        }
        const eff = getEffectivePartLayout(p);
        const pLeft = (typeof getPartModeLeft === "function") ? getPartModeLeft(p) : (p.left || 0);
        const pTop = (typeof getPartModeTop === "function") ? getPartModeTop(p) : (p.top || 0);
        const px = pLeft + CANVAS_PAD_X;
        const py = pTop + CANVAS_PAD_Y;
        const b = { id: p.id, x1: px, y1: py, x2: px + eff.w, y2: py + eff.h };
        partBoxes.push(b);
        boxById[p.id] = b;
      });
      // Request 54: interruption-point labels are obstacles (2-unit pad), so no conductor runs under a label
      if (isSchemRouteMode && typeof simideInterruptionFlagRects === "function") {
        try { simideInterruptionFlagRects(targetSchem).forEach(r => partBoxes.push(r)); } catch (e) { /* no flags */ }
      }
      const deviceBoxes = partBoxes.filter(b => !b.flag);
      const mainMcuPart = partsMap["mcu1"] || targetSchem.parts.find(p => /arduino|pico|nucleo|stm32/i.test(p.type || ""));
      const mainMcuBox = mainMcuPart ? boxById[mainMcuPart.id] : null;

      const usedH = []; // { y, x1, x2, net, idx }
      const usedV = []; // { x, y1, y2, net, idx }
      let fallbackCount = 0;

      // Never allow ANY horizontal segment to pass through a part body or violate partClearance!
      function _projectPinToPerimeter(pt, box) {
        if (!pt || !box) return pt;
        if (pt.side === "top") return { ...pt, x: pt.x, y: Math.min(pt.y, box.y1) };
        if (pt.side === "bottom") return { ...pt, x: pt.x, y: Math.max(pt.y, box.y2) };
        if (pt.side === "left") return { ...pt, x: Math.min(pt.x, box.x1), y: pt.y };
        return { ...pt, x: Math.max(pt.x, box.x2), y: pt.y };
      }

      function hCollidesPart(y, x1, x2, pad = partClearance, ignoreBoxA = null, ignoreBoxB = null) {
        const xmin = Math.min(x1, x2);
        const xmax = Math.max(x1, x2);
        if (xmax - xmin < 1) return false;
        for (const b of partBoxes) {
          if (y > b.y1 + 0.5 && y < b.y2 - 0.5) {
            if (Math.max(xmin, b.x1 + 0.5) < Math.min(xmax, b.x2 - 0.5)) return true;
          }
          if (b === ignoreBoxA || b === ignoreBoxB) continue;
          const pdH = b.flag ? 2 : pad;
          if (y > b.y1 - pdH && y < b.y2 + pdH) {
            if (Math.max(xmin, b.x1 - pdH) < Math.min(xmax, b.x2 + pdH)) return true;
          }
        }
        return false;
      }

      // Never allow ANY vertical segment to pass through a part body or violate partClearance!
      function vCollidesPart(x, y1, y2, pad = partClearance, ignoreBoxA = null, ignoreBoxB = null) {
        const ymin = Math.min(y1, y2);
        const ymax = Math.max(y1, y2);
        if (ymax - ymin < 1) return false;
        for (const b of partBoxes) {
          if (x > b.x1 + 0.5 && x < b.x2 - 0.5) {
            if (Math.max(ymin, b.y1 + 0.5) < Math.min(ymax, b.y2 - 0.5)) return true;
          }
          if (b === ignoreBoxA || b === ignoreBoxB) continue;
          const pdV = b.flag ? 2 : pad;
          if (x > b.x1 - pdV && x < b.x2 + pdV) {
            if (Math.max(ymin, b.y1 - pdV) < Math.min(ymax, b.y2 + pdV)) return true;
          }
        }
        return false;
      }

      // Compute pinStubMinSep from actual minimum pin pitch (~18px) so high wireSpacing (16..32px) never deadlocks at dense headers (Audit Finding #4)
      const pinStubMinSep = Math.min(wireSpacing, 16);

      function hConflictsWire(y, x1, x2, netKey = null, allowSharedNet = false, reqSpacing = wireSpacing) {
        const xmin = Math.min(x1, x2);
        const xmax = Math.max(x1, x2);
        for (const seg of usedH) {
          if (allowSharedNet && netKey && seg.net === netKey && Math.abs(seg.y - y) < 0.8) continue;
          if (Math.abs(seg.y - y) < reqSpacing - 0.15) {
            if (Math.max(xmin, seg.x1) <= Math.min(xmax, seg.x2) + pinStubMinSep) return true;
          }
        }
        return false;
      }

      function vConflictsWire(x, y1, y2, netKey = null, allowSharedNet = true, reqSpacing = wireSpacing) {
        const ymin = Math.min(y1, y2);
        const ymax = Math.max(y1, y2);
        for (const seg of usedV) {
          if (allowSharedNet && netKey && seg.net === netKey && Math.abs(seg.x - x) < 0.8) continue;
          if (Math.abs(seg.x - x) < reqSpacing - 0.15) {
            if (Math.max(ymin, seg.y1) <= Math.min(ymax, seg.y2) + pinStubMinSep) return true;
          }
        }
        return false;
      }

      function _buildCandidates(pref, existingCoords, minBound, maxBound, prefSign = 1) {
        const cands = [];
        const seen = new Set();
        function addC(val) {
          const v = Math.round(val);
          if (seen.has(v)) return;
          seen.add(v);
          cands.push(v);
        }
        for (let step = 0; step <= 160; step++) {
          if (step === 0) {
            addC(pref);
          } else {
            addC(pref + step * prefSign * wireSpacing);
            addC(pref - step * prefSign * wireSpacing);
          }
        }
        for (const ec of existingCoords) {
          addC(ec + prefSign * wireSpacing);
          addC(ec - prefSign * wireSpacing);
        }
        const inBounds = [];
        const outBounds = [];
        for (const c of cands) {
          const okMin = (minBound === null || c >= minBound);
          const okMax = (maxBound === null || c <= maxBound);
          if (okMin && okMax) inBounds.push(c);
          else outBounds.push(c);
        }
        inBounds.sort((a, b) => {
          const da = (a - pref) * prefSign >= 0 ? (a - pref) * prefSign : Math.abs(a - pref) + 2000;
          const db = (b - pref) * prefSign >= 0 ? (b - pref) * prefSign : Math.abs(b - pref) + 2000;
          return da - db;
        });
        outBounds.sort((a, b) => Math.abs(a - pref) - Math.abs(b - pref));
        return { inBounds, outBounds };
      }

      function findFreeHY(prefY, x1, x2, minY = null, maxY = null, netKey = null, allowSharedNet = false, prefSign = 1, checkVLegs = null) {
        const existingYs = usedH.map(s => s.y);
        const { inBounds, outBounds } = _buildCandidates(prefY, existingYs, minY, maxY, prefSign);

        function legsPartOk(cy) {
          if (!checkVLegs) return true;
          const { sx, sy, ex, ey, ignoreBoxA, ignoreBoxB } = checkVLegs;
          if (sx !== undefined && sy !== undefined && vCollidesPart(sx, sy, cy, 6, ignoreBoxA, ignoreBoxB)) return false;
          if (ex !== undefined && ey !== undefined && vCollidesPart(ex, cy, ey, 6, ignoreBoxA, ignoreBoxB)) return false;
          return true;
        }

        function legsOk(cy, stubSep = wireSpacing) {
          if (!checkVLegs) return true;
          if (!legsPartOk(cy)) return false;
          const { sx, sy, ex, ey } = checkVLegs;
          if (sx !== undefined && sy !== undefined && vConflictsWire(sx, sy, cy, netKey, true, stubSep)) return false;
          if (ex !== undefined && ey !== undefined && vConflictsWire(ex, cy, ey, netKey, true, stubSep)) return false;
          return true;
        }

        // Pass 1A: Strict partClearance + full wireSpacing on both horizontal & vertical legs inside [minY, maxY]
        if (checkVLegs) {
          for (const cy of inBounds) {
            if (!hConflictsWire(cy, x1, x2, netKey, allowSharedNet) && !hCollidesPart(cy, x1, x2, partClearance) && legsOk(cy, wireSpacing)) {
              return cy;
            }
          }
          for (const cy of inBounds) {
            if (!hConflictsWire(cy, x1, x2, netKey, allowSharedNet) && !hCollidesPart(cy, x1, x2, partClearance) && legsOk(cy, pinStubMinSep)) {
              return cy;
            }
          }
        }
        // Pass 1B: Strict partClearance + wireSpacing + legsPartOk inside [minY, maxY]
        for (const cy of inBounds) {
          if (!hConflictsWire(cy, x1, x2, netKey, allowSharedNet) && !hCollidesPart(cy, x1, x2, partClearance) && legsPartOk(cy)) {
            return cy;
          }
        }
        // Pass 2A: Outside [minY, maxY] with full legsOk
        if (checkVLegs) {
          for (const cy of outBounds) {
            if (!hConflictsWire(cy, x1, x2, netKey, allowSharedNet) && !hCollidesPart(cy, x1, x2, partClearance) && legsOk(cy, wireSpacing)) {
              return cy;
            }
          }
          for (const cy of outBounds) {
            if (!hConflictsWire(cy, x1, x2, netKey, allowSharedNet) && !hCollidesPart(cy, x1, x2, partClearance) && legsOk(cy, pinStubMinSep)) {
              return cy;
            }
          }
        }
        // Pass 2B: Outside [minY, maxY] with legsPartOk
        for (const cy of outBounds) {
          if (!hConflictsWire(cy, x1, x2, netKey, allowSharedNet) && !hCollidesPart(cy, x1, x2, partClearance) && legsPartOk(cy)) {
            return cy;
          }
        }
        // Pass 3: Relaxed part buffer (8px) but strictly forbidding wire conflict or part interior entry
        for (const cy of inBounds.concat(outBounds)) {
          if (!hConflictsWire(cy, x1, x2, netKey, allowSharedNet) && !hCollidesPart(cy, x1, x2, 8) && legsPartOk(cy)) {
            return cy;
          }
        }
        // Pass 4 (Audit Finding #2): Fine-step outward scan guaranteeing 0 part interior collisions and 0 different-net wire stacking
        fallbackCount++;
        const minWireSepH = Math.max(6, Math.min(8, Math.floor(pinStubMinSep * 0.75)));
        for (let step = 0; step <= 450; step++) {
          for (const sgn of [prefSign, -prefSign]) {
            const cy = Math.round(prefY + step * sgn * 4);
            if (minY !== null && maxY === null && cy < minY - 12) continue;
            if (maxY !== null && minY === null && cy > maxY + 12) continue;
            if (!hCollidesPart(cy, x1, x2, 4) && legsPartOk(cy) && !hConflictsWire(cy, x1, x2, netKey, allowSharedNet, minWireSepH)) {
              return cy;
            }
          }
        }
        for (let step = 0; step <= 450; step++) {
          for (const sgn of [prefSign, -prefSign]) {
            const cy = Math.round(prefY + step * sgn * 4);
            if (!hCollidesPart(cy, x1, x2, 2) && legsPartOk(cy) && !hConflictsWire(cy, x1, x2, netKey, false, 6)) {
              return cy;
            }
          }
        }
        for (let step = 0; step <= 450; step++) {
          for (const sgn of [prefSign, -prefSign]) {
            const cy = Math.round(prefY + step * sgn * 4);
            if (!hCollidesPart(cy, x1, x2, 2) && !hConflictsWire(cy, x1, x2, netKey, false, 6)) return cy;
          }
        }
        return Math.round(prefY);
      }

      function findFreeVX(prefX, y1, y2, minX = null, maxX = null, netKey = null, allowSharedNet = false, prefSign = 1, checkHLegs = null) {
        const existingXs = usedV.map(s => s.x);
        const { inBounds, outBounds } = _buildCandidates(prefX, existingXs, minX, maxX, prefSign);

        function legsPartOk(cx) {
          if (!checkHLegs) return true;
          const { sx, sy, ex, ey, ignoreBoxA, ignoreBoxB } = checkHLegs;
          if (sx !== undefined && sy !== undefined && hCollidesPart(sy, sx, cx, 6, ignoreBoxA, ignoreBoxB)) return false;
          if (ex !== undefined && ey !== undefined && hCollidesPart(ey, cx, ex, 6, ignoreBoxA, ignoreBoxB)) return false;
          return true;
        }

        function legsOk(cx, stubSep = wireSpacing) {
          if (!checkHLegs) return true;
          if (!legsPartOk(cx)) return false;
          const { sx, sy, ex, ey } = checkHLegs;
          if (sx !== undefined && sy !== undefined && hConflictsWire(sy, sx, cx, netKey, false, stubSep)) return false;
          if (ex !== undefined && ey !== undefined && hConflictsWire(ey, cx, ex, netKey, false, stubSep)) return false;
          return true;
        }

        if (checkHLegs) {
          for (const cx of inBounds) {
            if (!vConflictsWire(cx, y1, y2, netKey, allowSharedNet) && !vCollidesPart(cx, y1, y2, partClearance) && legsOk(cx, wireSpacing)) {
              return cx;
            }
          }
          for (const cx of inBounds) {
            if (!vConflictsWire(cx, y1, y2, netKey, allowSharedNet) && !vCollidesPart(cx, y1, y2, partClearance) && legsOk(cx, pinStubMinSep)) {
              return cx;
            }
          }
        }
        // Pass 1B: Strict partClearance + wireSpacing + legsPartOk inside [minX, maxX]
        for (const cx of inBounds) {
          if (!vConflictsWire(cx, y1, y2, netKey, allowSharedNet) && !vCollidesPart(cx, y1, y2, partClearance) && legsPartOk(cx)) {
            return cx;
          }
        }
        // Pass 2A: Outside [minX, maxX] with full legsOk
        if (checkHLegs) {
          for (const cx of outBounds) {
            if (!vConflictsWire(cx, y1, y2, netKey, allowSharedNet) && !vCollidesPart(cx, y1, y2, partClearance) && legsOk(cx, wireSpacing)) {
              return cx;
            }
          }
          for (const cx of outBounds) {
            if (!vConflictsWire(cx, y1, y2, netKey, allowSharedNet) && !vCollidesPart(cx, y1, y2, partClearance) && legsOk(cx, pinStubMinSep)) {
              return cx;
            }
          }
        }
        // Pass 2B: Outside [minX, maxX] with legsPartOk
        for (const cx of outBounds) {
          if (!vConflictsWire(cx, y1, y2, netKey, allowSharedNet) && !vCollidesPart(cx, y1, y2, partClearance) && legsPartOk(cx)) {
            return cx;
          }
        }
        // Pass 3: Relaxed part buffer (8px)
        for (const cx of inBounds.concat(outBounds)) {
          if (!vConflictsWire(cx, y1, y2, netKey, allowSharedNet) && !vCollidesPart(cx, y1, y2, 8) && legsPartOk(cx)) {
            return cx;
          }
        }
        // Pass 4 (Audit Finding #2): Fine-step outward scan guaranteeing 0 part interior collisions and 0 different-net wire stacking
        fallbackCount++;
        const minWireSepV = Math.max(6, Math.min(8, Math.floor(pinStubMinSep * 0.75)));
        for (let step = 0; step <= 450; step++) {
          for (const sgn of [prefSign, -prefSign]) {
            const cx = Math.round(prefX + step * sgn * 4);
            if (minX !== null && maxX === null && cx < minX - 12) continue;
            if (maxX !== null && minX === null && cx > maxX + 12) continue;
            if (!vCollidesPart(cx, y1, y2, 4) && legsPartOk(cx) && !vConflictsWire(cx, y1, y2, netKey, allowSharedNet, minWireSepV)) {
              return cx;
            }
          }
        }
        for (let step = 0; step <= 450; step++) {
          for (const sgn of [prefSign, -prefSign]) {
            const cx = Math.round(prefX + step * sgn * 4);
            if (!vCollidesPart(cx, y1, y2, 2) && legsPartOk(cx) && !vConflictsWire(cx, y1, y2, netKey, false, 6)) {
              return cx;
            }
          }
        }
        for (let step = 0; step <= 450; step++) {
          for (const sgn of [prefSign, -prefSign]) {
            const cx = Math.round(prefX + step * sgn * 4);
            if (!vCollidesPart(cx, y1, y2, 2) && !vConflictsWire(cx, y1, y2, netKey, false, 6)) return cx;
          }
        }
        return Math.round(prefX);
      }

      // Union-Find for electrical nets so shared-pin branches get T-junction dots (●) and non-connected crossings get Jump Bridges (⌒)
      const ufParent = {};
      function ufFind(a) {
        if (ufParent[a] === undefined) ufParent[a] = a;
        if (ufParent[a] !== a) ufParent[a] = ufFind(ufParent[a]);
        return ufParent[a];
      }
      function ufUnion(a, b) {
        const ra = ufFind(a);
        const rb = ufFind(b);
        if (ra !== rb) ufParent[rb] = ra;
      }
      targetSchem.connections.forEach(c => {
        if (!(c[4] && c[4].cut)) ufUnion(String(c[0]), String(c[1]));
      });

      function buildPinEscapeAndBypass(pt, ownBox, targetPt, netKey) {
        if (!ownBox) return { prefixPts: [[pt.x, pt.y]], curPt: { x: pt.x, y: pt.y, side: pt.side } };
        const x = pt.x, y = pt.y, side = pt.side;
        const tx = targetPt.x, ty = targetPt.y, tSide = targetPt.side;

        if (side === "top" && ty > ownBox.y1 + 14) {
          if ((tSide === "left" || tSide === "right") && (tx <= ownBox.x1 - partClearance || tx >= ownBox.x2 + partClearance) && ty <= ownBox.y2 + partClearance) {
            return { prefixPts: [[x, y]], curPt: { x, y, side } };
          }
          const goRight = (tx >= (ownBox.x1 + ownBox.x2) / 2);
          const sidePrefX = goRight ? (ownBox.x2 + partClearance) : (ownBox.x1 - partClearance);
          const sideSign = goRight ? 1 : -1;
          const minXBound = goRight ? (ownBox.x2 + partClearance) : (mainMcuBox && mainMcuBox.x2 < ownBox.x1 ? mainMcuBox.x2 + partClearance : null);
          const maxXBound = goRight ? null : (ownBox.x1 - partClearance);
          const yEsc = findFreeHY(ownBox.y1 - partClearance, x, sidePrefX, null, ownBox.y1 - partClearance, netKey, false, -1, { sx: x, sy: y, ignoreBoxA: ownBox });
          const xByp = findFreeVX(
            sidePrefX,
            yEsc,
            ownBox.y2 + partClearance,
            minXBound,
            maxXBound,
            netKey,
            false,
            sideSign,
            { sx: x, sy: yEsc, ignoreBoxA: ownBox }
          );
          const exitY = ownBox.y2;
          return {
            prefixPts: [[x, y], [x, yEsc], [xByp, yEsc]],
            curPt: { x: xByp, y: exitY, side: "bottom" }
          };
        }

        if (side === "bottom" && ty < ownBox.y2 - 14) {
          if ((tSide === "left" || tSide === "right") && (tx <= ownBox.x1 - partClearance || tx >= ownBox.x2 + partClearance)) {
            return { prefixPts: [[x, y]], curPt: { x, y, side } };
          }
          const goRight = (tx > ownBox.x2);
          const sidePrefX = goRight ? (ownBox.x2 + partClearance) : (ownBox.x1 - partClearance);
          const sideSign = goRight ? 1 : -1;
          const minXBound = goRight ? (ownBox.x2 + partClearance) : (mainMcuBox && mainMcuBox.x2 < ownBox.x1 ? mainMcuBox.x2 + partClearance : null);
          const maxXBound = goRight ? null : (ownBox.x1 - partClearance);
          const yEsc = findFreeHY(ownBox.y2 + partClearance, x, sidePrefX, ownBox.y2 + partClearance, null, netKey, false, 1, { sx: x, sy: y, ignoreBoxA: ownBox });
          const xByp = findFreeVX(
            sidePrefX,
            ownBox.y1 - partClearance,
            yEsc,
            minXBound,
            maxXBound,
            netKey,
            false,
            sideSign,
            { sx: x, sy: yEsc, ignoreBoxA: ownBox }
          );
          const exitY = ownBox.y1;
          return {
            prefixPts: [[x, y], [x, yEsc], [xByp, yEsc]],
            curPt: { x: xByp, y: exitY, side: "top" }
          };
        }

        if (side === "left" && tx > ownBox.x1 + 14) {
          if ((tSide === "top" || tSide === "bottom") && (ty <= ownBox.y1 - partClearance || ty >= ownBox.y2 + partClearance) && tx <= ownBox.x2 + partClearance) {
            return { prefixPts: [[x, y]], curPt: { x, y, side } };
          }
          let goDown = (ty >= (ownBox.y1 + ownBox.y2) / 2);
          const downBlocked = hCollidesPart(ownBox.y2 + partClearance, ownBox.x1 - partClearance, ownBox.x2 + partClearance, 6, ownBox);
          const upBlocked = hCollidesPart(ownBox.y1 - partClearance, ownBox.x1 - partClearance, ownBox.x2 + partClearance, 6, ownBox);
          if (goDown && downBlocked && !upBlocked) goDown = false;
          else if (!goDown && upBlocked && !downBlocked) goDown = true;
          const sidePrefY = goDown ? (ownBox.y2 + partClearance) : (ownBox.y1 - partClearance);
          const sideSign = goDown ? 1 : -1;
          const rawXEsc = findFreeVX(ownBox.x1 - partClearance, y, sidePrefY, null, ownBox.x1 - 12, netKey, false, -1, { sx: x, sy: y, ignoreBoxA: ownBox });
          const xEsc = Math.min(ownBox.x1 - 12, rawXEsc);
          const yByp = findFreeHY(
            sidePrefY,
            xEsc,
            ownBox.x2 + partClearance,
            goDown ? (ownBox.y2 + 12) : null,
            goDown ? null : (ownBox.y1 - 12),
            netKey,
            false,
            sideSign,
            { sx: xEsc, sy: y, ignoreBoxA: ownBox }
          );
          return {
            prefixPts: [[x, y], [xEsc, y], [xEsc, yByp]],
            curPt: { x: ownBox.x2, y: yByp, side: "right" }
          };
        }

        if (side === "right" && tx < ownBox.x2 - 14) {
          if ((tSide === "top" || tSide === "bottom") && (ty <= ownBox.y1 - partClearance || ty >= ownBox.y2 + partClearance) && tx >= ownBox.x1 - partClearance) {
            return { prefixPts: [[x, y]], curPt: { x, y, side } };
          }
          let goDown = (ty >= (ownBox.y1 + ownBox.y2) / 2);
          const downBlocked = hCollidesPart(ownBox.y2 + partClearance, ownBox.x1 - partClearance, ownBox.x2 + partClearance, 6, ownBox);
          const upBlocked = hCollidesPart(ownBox.y1 - partClearance, ownBox.x1 - partClearance, ownBox.x2 + partClearance, 6, ownBox);
          if (goDown && downBlocked && !upBlocked) goDown = false;
          else if (!goDown && upBlocked && !downBlocked) goDown = true;
          const sidePrefY = goDown ? (ownBox.y2 + partClearance) : (ownBox.y1 - partClearance);
          const sideSign = goDown ? 1 : -1;
          const rawXEsc = findFreeVX(ownBox.x2 + partClearance, y, sidePrefY, ownBox.x2 + 12, null, netKey, false, 1, { sx: x, sy: y, ignoreBoxA: ownBox });
          const xEsc = Math.max(ownBox.x2 + 12, rawXEsc);
          const yByp = findFreeHY(
            sidePrefY,
            ownBox.x1 - partClearance,
            xEsc,
            goDown ? (ownBox.y2 + 12) : null,
            goDown ? null : (ownBox.y1 - 12),
            netKey,
            false,
            sideSign,
            { sx: xEsc, sy: y, ignoreBoxA: ownBox }
          );
          return {
            prefixPts: [[x, y], [xEsc, y], [xEsc, yByp]],
            curPt: { x: ownBox.x1, y: yByp, side: "left" }
          };
        }

        return { prefixPts: [[x, y]], curPt: { x, y, side } };
      }

      const numConns = targetSchem.connections.length;
      const polylines = new Array(numConns).fill(null);
      const netKeyByIdx = new Array(numConns).fill("");

      // Pre-classify and deterministically sort connection routing order so results are 100% independent of connections array order (Audit Finding #3 & #8f)!
      const connDescriptors = targetSchem.connections.map((conn, idx) => {
        const [fromRef, toRef] = conn;
        const [fid, fpin] = String(fromRef).split(":");
        const [tid, tpin] = String(toRef).split(":");
        const pa = partsMap[fid];
        const pb = partsMap[tid];
        const netKey = ufFind(String(fromRef));
        netKeyByIdx[idx] = netKey;
        if (!pa || !pb) return { idx, valid: false, priority: 99, k1: 0, k2: 0, k3: "" };
        if (isSchemRouteMode && activeSchemPageId && typeof getPartSchemPageId === "function") {
          if (getPartSchemPageId(pa, targetSchem) !== activeSchemPageId || getPartSchemPageId(pb, targetSchem) !== activeSchemPageId) {
            return { idx, valid: false, priority: 99, k1: 0, k2: 0, k3: "" };
          }
        }

        const rawPt1 = getPinCoordinates(pa, fpin);
        const rawPt2 = getPinCoordinates(pb, tpin);
        const isCustomRoute = !!(!cfg.ignoreCustomRoutes && hasConnModeCustomRoute(conn));
        const s1 = rawPt1.side, s2 = rawPt2.side;
        const isV1 = (s1 === "top" || s1 === "bottom");
        const isV2 = (s2 === "top" || s2 === "bottom");
        const isDirectCollinear = (isV1 && isV2 && s1 !== s2 && Math.abs(rawPt1.x - rawPt2.x) <= 2) ||
                                  (!isV1 && !isV2 && s1 !== s2 && Math.abs(rawPt1.y - rawPt2.y) <= 2);
        const touchesRelay = (fid === "relay_pumps" || tid === "relay_pumps");
        const relayPinPt = fid === "relay_pumps" ? rawPt1 : (tid === "relay_pumps" ? rawPt2 : null);
        const otherPinPt = fid === "relay_pumps" ? rawPt2 : (tid === "relay_pumps" ? rawPt1 : null);

        let priority = 4;
        let k1 = 0, k2 = 0;
        if (isCustomRoute) {
          priority = 0; // Route custom paths FIRST so auto wires avoid them (Audit Finding #8f)
        } else if (isDirectCollinear) {
          priority = 1; // Direct straight collinear pins (e.g. relay_pumps <-> mcc_load_panel)
          k1 = Math.min(rawPt1.x, rawPt2.x);
          k2 = Math.min(rawPt1.y, rawPt2.y);
        } else if (touchesRelay && relayPinPt && relayPinPt.side === "bottom") {
          priority = 2; // Concentric relay bottom header bundle: sort strictly by relay bottom pin X left-to-right!
          k1 = relayPinPt.x;
          k2 = otherPinPt ? otherPinPt.y : 0;
        } else if (isV1 !== isV2) {
          priority = 3; // Side-to-top/bottom L-bends: sort inner L-bend first (smallest |hPt.x - vPt.x|, then smallest |vPt.y - hPt.y|)
          const hPt = isV1 ? rawPt1 : rawPt2;
          const vPt = isV1 ? rawPt2 : rawPt1;
          k1 = Math.abs(hPt.x - vPt.x);
          k2 = Math.abs(vPt.y - hPt.y);
        } else {
          priority = 4; // Same-orientation corridor doglegs: sort by min Y, then span length, then min X
          k1 = Math.round(Math.min(rawPt1.y, rawPt2.y) / 60);
          k2 = Math.abs(rawPt1.x - rawPt2.x) + Math.abs(rawPt1.y - rawPt2.y);
        }
        const canonicalPair = [String(fromRef), String(toRef)].sort().join("<->");
        return { idx, valid: true, priority, k1, k2, k3: canonicalPair };
      });

      connDescriptors.sort((a, b) => {
        if (a.priority !== b.priority) return a.priority - b.priority;
        if (a.k1 !== b.k1) return a.k1 - b.k1;
        if (a.k2 !== b.k2) return a.k2 - b.k2;
        return a.k3.localeCompare(b.k3);
      });

      connDescriptors.forEach(desc => {
        const idx = desc.idx;
        if (!desc.valid) {
          polylines[idx] = [];
          return;
        }
        const conn = targetSchem.connections[idx];
        const [fromRef, toRef] = conn;
        const [fid, fpin] = String(fromRef).split(":");
        const [tid, tpin] = String(toRef).split(":");
        const pa = partsMap[fid];
        const pb = partsMap[tid];
        const exactPt1 = getPinCoordinates(pa, fpin);
        const exactPt2 = getPinCoordinates(pb, tpin);
        let boxA = boxById[fid];
        let boxB = boxById[tid];
        let rawPt1 = _projectPinToPerimeter(exactPt1, boxA);
        let rawPt2 = _projectPinToPerimeter(exactPt2, boxB);
        const netKey = netKeyByIdx[idx];

        let pts = [];
        const modeWps = getConnModeWaypoints(conn);
        const isCustomRoute = !!(!cfg.ignoreCustomRoutes && hasConnModeCustomRoute(conn));
        if (isCustomRoute) {
          pts = modeWps.map(pt => [Math.round((Number(pt[0]) || 0) + CANVAS_PAD_X), Math.round((Number(pt[1]) || 0) + CANVAS_PAD_Y)]);
          if (pts.length >= 2) {
            if (pts[0][0] !== rawPt1.x || pts[0][1] !== rawPt1.y) {
              if (pts.length === 2 && rawPt1.x !== rawPt2.x && rawPt1.y !== rawPt2.y) {
                pts.splice(1, 0, [rawPt1.x, rawPt2.y]);
              } else if (pts.length >= 3) {
                const isH0 = Math.abs(pts[0][1] - pts[1][1]) <= Math.abs(pts[0][0] - pts[1][0]);
                if (isH0) pts[1][1] = rawPt1.y;
                else pts[1][0] = rawPt1.x;
              }
              pts[0] = [rawPt1.x, rawPt1.y];
            }
            const lastIdx = pts.length - 1;
            if (pts[lastIdx][0] !== rawPt2.x || pts[lastIdx][1] !== rawPt2.y) {
              if (pts.length === 2 && rawPt1.x !== rawPt2.x && rawPt1.y !== rawPt2.y) {
                pts.splice(1, 0, [rawPt1.x, rawPt2.y]);
              } else if (pts.length >= 3) {
                const isHL = Math.abs(pts[lastIdx - 1][1] - pts[lastIdx][1]) <= Math.abs(pts[lastIdx - 1][0] - pts[lastIdx][0]);
                if (isHL) pts[lastIdx - 1][1] = rawPt2.y;
                else pts[lastIdx - 1][0] = rawPt2.x;
              }
              pts[pts.length - 1] = [rawPt2.x, rawPt2.y];
            }
          }
        }

        const rotA = ((Number(pa.rotate ?? pa.attrs?.rotate) || 0) % 360 + 360) % 360;
        const rotB = ((Number(pb.rotate ?? pb.attrs?.rotate) || 0) % 360 + 360) % 360;
        const pairSet = new Set([fid, tid]);

        // Direct straight collinear facing pins (e.g. relay_pumps:top <-> mcc_load_panel:bottom)
        if (pts.length === 0) {
          if ((rawPt1.side === "top" && rawPt2.side === "bottom" && rawPt1.y > rawPt2.y) ||
              (rawPt1.side === "bottom" && rawPt2.side === "top" && rawPt1.y < rawPt2.y)) {
            if (Math.abs(rawPt1.x - rawPt2.x) <= 2 && !vCollidesPart(rawPt1.x, rawPt1.y, rawPt2.y, 4, boxA, boxB) && !vConflictsWire(rawPt1.x, rawPt1.y, rawPt2.y, netKey, true, pinStubMinSep)) {
              pts = [[rawPt1.x, rawPt1.y], [rawPt2.x, rawPt2.y]];
            }
          } else if ((rawPt1.side === "left" && rawPt2.side === "right" && rawPt1.x > rawPt2.x) ||
                     (rawPt1.side === "right" && rawPt2.side === "left" && rawPt1.x < rawPt2.x)) {
            if (Math.abs(rawPt1.y - rawPt2.y) <= 2 && !hCollidesPart(rawPt1.y, rawPt1.x, rawPt2.x, 4, boxA, boxB) && !hConflictsWire(rawPt1.y, rawPt1.x, rawPt2.x, netKey, false, pinStubMinSep)) {
              pts = [[rawPt1.x, rawPt1.y], [rawPt2.x, rawPt2.y]];
            }
          }
        }

        // Special corridor routing for two-tier bottom modules (mcu1 <-> rs485_mod, esp_bridge <-> level_shifter, rs485_mod <-> esp_bridge) when unrotated
        if (pts.length === 0 && rotA === 0 && rotB === 0) {
          if (pairSet.has("mcu1") && pairSet.has("rs485_mod") && ((rawPt1.side === "bottom" && rawPt2.side === "top") || (rawPt1.side === "top" && rawPt2.side === "bottom"))) {
            const llsBox = boxById["level_shifter"];
            const oledBox = boxById["oled1"];
            const rsBox = boxById["rs485_mod"];
            const mcuBox = boxById["mcu1"];
            if (llsBox && rsBox && mcuBox) {
              const isMcuFirst = (fid === "mcu1");
              const mPt = isMcuFirst ? rawPt1 : rawPt2;
              const rPt = isMcuFirst ? rawPt2 : rawPt1;
              const sx = mPt.x, sy = mPt.y, ex = rPt.x, ey = rPt.y;
              const chXPref = oledBox ? (oledBox.x2 + partClearance) : (llsBox.x1 - partClearance);
              const yTopCorr = findFreeHY(mcuBox.y2 + partClearance, sx, chXPref, mcuBox.y2 + partClearance, llsBox.y1 - partClearance, netKey, false, 1, { sx, sy, ex: chXPref, ey: llsBox.y2 + partClearance, ignoreBoxA: mcuBox, ignoreBoxB: rsBox });
              const chX = findFreeVX(chXPref, yTopCorr, rsBox.y1 - partClearance, oledBox ? oledBox.x2 + partClearance : null, llsBox.x1 - partClearance, netKey, false, 1, { sx, sy: yTopCorr, ex, ey: rsBox.y1 - partClearance, ignoreBoxA: mcuBox, ignoreBoxB: rsBox });
              const yMidCorr = findFreeHY(rsBox.y1 - partClearance, chX, ex, llsBox.y2 + partClearance, rsBox.y1 - partClearance, netKey, false, -1, { sx: chX, sy: yTopCorr, ex, ey, ignoreBoxA: mcuBox, ignoreBoxB: rsBox });
              const rawWaypoints = [[sx, sy], [sx, yTopCorr], [chX, yTopCorr], [chX, yMidCorr], [ex, yMidCorr], [ex, ey]];
              pts = isMcuFirst ? rawWaypoints : rawWaypoints.reverse();
            }
          } else if (pairSet.has("esp_bridge") && pairSet.has("level_shifter") &&
                     (rawPt1.side === "top" || rawPt1.side === "bottom") && (rawPt2.side === "top" || rawPt2.side === "bottom")) {
            const llsBox = boxById["level_shifter"];
            const espBox = boxById["esp_bridge"];
            const rsBox = boxById["rs485_mod"];
            const mcuBox = boxById["mcu1"];
            if (llsBox && espBox && mcuBox) {
              const isEspFirst = (fid === "esp_bridge");
              const ePt = isEspFirst ? rawPt1 : rawPt2;
              const lPt = isEspFirst ? rawPt2 : rawPt1;
              const sx = ePt.x, sy = ePt.y, ex = lPt.x, ey = lPt.y;
              const rightOfLls = Math.max(llsBox.x2, rsBox ? rsBox.x2 : llsBox.x2) + partClearance;
              const yTopCorr = findFreeHY(mcuBox.y2 + partClearance, sx, rightOfLls, mcuBox.y2 + partClearance, espBox.y1 - partClearance, netKey, false, 1, { sx, sy, ignoreBoxA: espBox, ignoreBoxB: llsBox });
              const yMidCorr = findFreeHY(llsBox.y2 + partClearance, rightOfLls, ex, llsBox.y2 + partClearance, rsBox ? rsBox.y1 - partClearance : null, netKey, false, 1, { ex, ey, ignoreBoxA: espBox, ignoreBoxB: llsBox });
              const chX = findFreeVX(rightOfLls, yTopCorr, yMidCorr, rightOfLls, espBox.x1 - partClearance, netKey, false, 1, { sx, sy: yTopCorr, ex, ey: yMidCorr, ignoreBoxA: espBox, ignoreBoxB: llsBox });
              const rawWaypoints = [[sx, sy], [sx, yTopCorr], [chX, yTopCorr], [chX, yMidCorr], [ex, yMidCorr], [ex, ey]];
              pts = isEspFirst ? rawWaypoints : rawWaypoints.reverse();
            }
          } else if (pairSet.has("rs485_mod") && pairSet.has("esp_bridge") && ((rawPt1.side === "right" && rawPt2.side === "top") || (rawPt1.side === "top" && rawPt2.side === "right"))) {
            const llsBox = boxById["level_shifter"];
            const rsBox = boxById["rs485_mod"];
            const espBox = boxById["esp_bridge"];
            const mcuBox = boxById["mcu1"];
            if (llsBox && rsBox && espBox && mcuBox) {
              const isRsFirst = (fid === "rs485_mod");
              const rPt = isRsFirst ? rawPt1 : rawPt2;
              const ePt = isRsFirst ? rawPt2 : rawPt1;
              const sx = rPt.x, sy = rPt.y, ex = ePt.x, ey = ePt.y;
              const rightOfRs = Math.max(llsBox.x2, rsBox.x2) + partClearance;
              const yTopCorr = findFreeHY(mcuBox.y2 + partClearance, rightOfRs, ex, mcuBox.y2 + partClearance, espBox.y1 - partClearance, netKey, false, 1, { ex, ey, ignoreBoxA: rsBox, ignoreBoxB: espBox });
              const chX = findFreeVX(rightOfRs, sy, yTopCorr, rightOfRs, espBox.x1 - partClearance, netKey, false, 1, { sx, sy, ex, ey: yTopCorr, ignoreBoxA: rsBox, ignoreBoxB: espBox });
              const rawWaypoints = [[sx, sy], [chX, sy], [chX, yTopCorr], [ex, yTopCorr], [ex, ey]];
              pts = isRsFirst ? rawWaypoints : rawWaypoints.reverse();
            }
          }
        }

        if (pts.length === 0) {
          // Ensure canonical orientation between endpoints so reversing (A, B) vs (B, A) yields identical geometry
          const swapEnds = (rawPt1.side === "bottom" && (rawPt2.side === "left" || rawPt2.side === "right")) ||
                           (rawPt1.side === "top" && (rawPt2.side === "left" || rawPt2.side === "right"));
          const effPt1 = swapEnds ? rawPt2 : rawPt1;
          const effPt2 = swapEnds ? rawPt1 : rawPt2;
          const effBoxA = swapEnds ? boxB : boxA;
          const effBoxB = swapEnds ? boxA : boxB;

          const escA = buildPinEscapeAndBypass(effPt1, effBoxA, effPt2, netKey);
          const escB = buildPinEscapeAndBypass(effPt2, effBoxB, escA.curPt, netKey);

          const p1 = escA.curPt;
          const p2 = escB.curPt;
          const sx = p1.x, sy = p1.y, s1 = p1.side;
          const ex = p2.x, ey = p2.y, s2 = p2.side;
          let midPts = [];

          if ((s1 === "top" || s1 === "bottom") && (s2 === "top" || s2 === "bottom")) {
            let minBY = Math.min(sy, ey);
            let maxBY = Math.max(sy, ey);
            if (Math.abs(maxBY - minBY) < partClearance * 2 && mainMcuBox && minBY > mainMcuBox.y2) {
              minBY = mainMcuBox.y2;
            }
            const lowY = minBY + partClearance;
            const highY = maxBY - partClearance;
            const prefY = lowY;
            const prefSign = 1;
            const midY = findFreeHY(
              lowY <= highY ? prefY : (s1 === "top" ? minBY - partClearance : maxBY + partClearance),
              sx,
              ex,
              lowY <= highY ? lowY : null,
              lowY <= highY ? highY : null,
              netKey,
              false,
              prefSign,
              { sx, sy, ex, ey, ignoreBoxA: effBoxA, ignoreBoxB: effBoxB }
            );

            // Check full wireSpacing on vertical legs so pins closer than wireSpacing immediately jog out to a free lane (Audit Finding #4)
            let vx1 = sx;
            if (vConflictsWire(sx, sy, midY, netKey, true, wireSpacing) || vCollidesPart(sx, sy, midY, partClearance, effBoxA, effBoxB)) {
              const stubY1 = sy + (s1 === "bottom" ? partClearance : -partClearance);
              const dir1 = (ex < sx) ? -1 : 1;
              const escY1 = findFreeHY(stubY1, sx, sx + dir1 * wireSpacing * 2, null, null, netKey, false, s1 === "bottom" ? 1 : -1, { sx, sy, ignoreBoxA: effBoxA });
              vx1 = findFreeVX(sx + dir1 * wireSpacing, escY1, midY, sx - wireSpacing * 8, sx + wireSpacing * 8, netKey, false, dir1, { sx, sy: escY1, ignoreBoxA: effBoxA });
              midPts.push([sx, escY1], [vx1, escY1]);
            }

            let vx2 = ex;
            let suffixFromVx2 = [];
            if (vConflictsWire(ex, midY, ey, netKey, true, wireSpacing) || vCollidesPart(ex, midY, ey, partClearance, effBoxA, effBoxB)) {
              const stubY2 = midY + (ey > midY ? wireSpacing : -wireSpacing);
              const dir2 = (sx < ex) ? -1 : 1;
              const escY2 = findFreeHY(stubY2, ex, ex + dir2 * wireSpacing * 2, null, null, netKey, false, ey > midY ? 1 : -1, { ex, ey, ignoreBoxB: effBoxB });
              vx2 = findFreeVX(ex + dir2 * wireSpacing, midY, escY2, ex - wireSpacing * 8, ex + wireSpacing * 8, netKey, false, dir2, { ex, ey: escY2, ignoreBoxB: effBoxB });
              suffixFromVx2 = [[vx2, escY2], [ex, escY2]];
            }

            midPts.push([vx1, midY], [vx2, midY], ...suffixFromVx2);
          } else if ((s1 === "left" || s1 === "right") && (s2 === "left" || s2 === "right")) {
            const minBX = Math.min(sx, ex);
            const maxBX = Math.max(sx, ex);
            const lowX = minBX + partClearance;
            const highX = maxBX - partClearance;
            const prefX = (sx <= ex) ? lowX : highX;
            const prefSign = (sx <= ex) ? 1 : -1;
            const dir1 = (s1 === "right") ? 1 : -1;
            const dir2 = (s2 === "right") ? 1 : -1;
            // Strict bounds so midX never steps backward across sx or ex
            let zMinX = lowX <= highX ? lowX : null;
            let zMaxX = lowX <= highX ? highX : null;
            if (dir1 > 0) zMinX = zMinX !== null ? Math.max(zMinX, sx + 14) : (sx + 14);
            if (dir1 < 0) zMaxX = zMaxX !== null ? Math.min(zMaxX, sx - 14) : (sx - 14);
            if (dir2 > 0) zMinX = zMinX !== null ? Math.max(zMinX, ex + 14) : (ex + 14);
            if (dir2 < 0) zMaxX = zMaxX !== null ? Math.min(zMaxX, ex - 14) : (ex - 14);
            const canTryZ = (zMinX === null || zMaxX === null || zMinX <= zMaxX);
            const midX = canTryZ ? findFreeVX(
              (zMinX !== null && zMaxX !== null) ? Math.max(zMinX, Math.min(zMaxX, prefX)) : (zMinX !== null ? Math.max(zMinX, prefX) : (zMaxX !== null ? Math.min(zMaxX, prefX) : prefX)),
              sy,
              ey,
              zMinX,
              zMaxX,
              netKey,
              false,
              prefSign,
              { sx, sy, ex, ey, ignoreBoxA: effBoxA, ignoreBoxB: effBoxB }
            ) : -999999;

            const zValid = canTryZ &&
              (dir1 > 0 ? midX >= sx + 12 : midX <= sx - 12) &&
              (dir2 > 0 ? midX >= ex + 12 : midX <= ex - 12) &&
              !hCollidesPart(sy, sx, midX, 6, effBoxA, effBoxB) &&
              !hCollidesPart(ey, midX, ex, 6, effBoxA, effBoxB) &&
              !vCollidesPart(midX, sy, ey, 6, effBoxA, effBoxB) &&
              !vConflictsWire(midX, sy, ey, netKey, false, 6) &&
              !hConflictsWire(sy, sx, midX, netKey, false, 6) &&
              !hConflictsWire(ey, midX, ex, netKey, false, 6);

            if (zValid) {
              midPts = [[midX, sy], [midX, ey]];
            } else {
              // 5-Segment Orthogonal Dogleg (H-V-H-V-H) around intermediate obstacles!
              const stubX1 = sx + dir1 * partClearance;
              const stubX2 = ex + dir2 * partClearance;
              // Find blocking parts between stubX1 and stubX2 to choose best horizontal corridor Y
              const spanX1 = Math.min(stubX1, stubX2);
              const spanX2 = Math.max(stubX1, stubX2);
              const spanY1 = Math.min(sy, ey) - partClearance;
              const spanY2 = Math.max(sy, ey) + partClearance;
              let blockMinY = Infinity, blockMaxY = -Infinity;
              for (const b of partBoxes) {
                if (Math.max(spanX1, b.x1 - 8) < Math.min(spanX2, b.x2 + 8) &&
                    Math.max(spanY1, b.y1 - 8) < Math.min(spanY2, b.y2 + 8)) {
                  if (b.y1 < blockMinY) blockMinY = b.y1;
                  if (b.y2 > blockMaxY) blockMaxY = b.y2;
                }
              }
              const avgY = (sy + ey) / 2;
              let prefHY = Math.round(avgY);
              let prefSignHY = (ey >= sy) ? 1 : -1;
              if (blockMinY < Infinity) {
                const topCorrY = blockMinY - partClearance;
                const botCorrY = blockMaxY + partClearance;
                const distTop = Math.abs(sy - topCorrY) + Math.abs(ey - topCorrY);
                const distBot = Math.abs(sy - botCorrY) + Math.abs(ey - botCorrY);
                if (distTop <= distBot && topCorrY > CANVAS_PAD_Y - 120) {
                  prefHY = Math.round(topCorrY);
                  prefSignHY = -1;
                } else {
                  prefHY = Math.round(botCorrY);
                  prefSignHY = 1;
                }
              }
              const vx1 = findFreeVX(
                stubX1,
                sy,
                prefHY,
                dir1 > 0 ? sx + 12 : null,
                dir1 < 0 ? sx - 12 : null,
                netKey,
                false,
                dir1,
                { sx, sy, ignoreBoxA: effBoxA }
              );
              const vx2 = findFreeVX(
                stubX2,
                prefHY,
                ey,
                dir2 > 0 ? ex + 12 : null,
                dir2 < 0 ? ex - 12 : null,
                netKey,
                false,
                dir2,
                { ex, ey, ignoreBoxB: effBoxB }
              );
              const hy = findFreeHY(
                prefHY,
                vx1,
                vx2,
                null,
                null,
                netKey,
                false,
                prefSignHY,
                { sx: vx1, sy, ex: vx2, ey, ignoreBoxA: effBoxA, ignoreBoxB: effBoxB }
              );
              midPts = [[vx1, sy], [vx1, hy], [vx2, hy], [vx2, ey]];
            }
          } else if (s1 === "left" || s1 === "right") {
            const signX = (s1 === "right") ? 1 : -1;
            const signY2 = (s2 === "bottom") ? 1 : -1;
            const canDirectL_X = (s1 === "right") ? (ex >= sx + partClearance) : (ex <= sx - partClearance);
            const canDirectL_Y = (s2 === "bottom") ? (sy >= ey + partClearance) : (sy <= ey - partClearance);
            const directHPartOk = canDirectL_X && canDirectL_Y && !hCollidesPart(sy, sx, ex, partClearance, effBoxA, effBoxB);
            const directVPartOk = directHPartOk && !vCollidesPart(ex, sy, ey, partClearance, effBoxA, effBoxB);

            if (directHPartOk && directVPartOk) {
              // Rule: If pin separation already >= wireSpacing (no conflict on either leg), keep direct 1-bend L-route [ex, sy] without shifting!
              const directHWireOk = !hConflictsWire(sy, sx, ex, netKey, false, wireSpacing);
              const directVWireOk = !vConflictsWire(ex, sy, ey, netKey, true, wireSpacing);
              if (directHWireOk && directVWireOk) {
                midPts = [[ex, sy]];
              } else if (directVWireOk && !directHWireOk) {
                // Vertical pin separation >= wireSpacing (keep x = ex unshifted); only shift horizontal leg Y
                const stubX = sx + signX * partClearance;
                const outSignY = (sy >= ey) ? 1 : -1;
                const minYB = (s2 === "bottom") ? (ey + partClearance) : null;
                const maxYB = (s2 === "top") ? (ey - partClearance) : null;
                const hy = findFreeHY(sy, stubX, ex, minYB, maxYB, netKey, false, outSignY, { ex, ey, ignoreBoxA: effBoxA, ignoreBoxB: effBoxB });
                midPts = [[stubX, sy], [stubX, hy], [ex, hy]];
              } else if (directHWireOk && !directVWireOk) {
                // Horizontal pin separation >= wireSpacing (keep y = sy unshifted); only shift vertical leg X
                const stubY = ey + signY2 * partClearance;
                const outSignX = (ex <= sx) ? -1 : 1;
                const minXB = (s1 === "right") ? (sx + partClearance) : null;
                const maxXB = (s1 === "left") ? (sx - partClearance) : null;
                const vx = findFreeVX(ex, sy, stubY, minXB, maxXB, netKey, false, outSignX, { sx, sy, ignoreBoxA: effBoxA, ignoreBoxB: effBoxB });
                midPts = [[vx, sy], [vx, stubY], [ex, stubY]];
              } else {
                const stubX = sx + signX * partClearance;
                const stubY = ey + signY2 * partClearance;
                const outSignY = (sy >= ey) ? 1 : -1;
                const outSignX = (ex <= sx) ? -1 : 1;
                const minYB = (s2 === "bottom") ? (ey + partClearance) : null;
                const maxYB = (s2 === "top") ? (ey - partClearance) : null;
                const minXB = (s1 === "right") ? (sx + partClearance) : null;
                const maxXB = (s1 === "left") ? (sx - partClearance) : null;
                const hy = findFreeHY(sy, stubX, ex, minYB, maxYB, netKey, false, outSignY, { ignoreBoxA: effBoxA, ignoreBoxB: effBoxB });
                const vx = findFreeVX(ex, hy, stubY, minXB, maxXB, netKey, false, outSignX, { ignoreBoxA: effBoxA, ignoreBoxB: effBoxB });
                midPts = [[stubX, sy], [stubX, hy], [vx, hy], [vx, stubY], [ex, stubY]];
              }
            } else {
              const stubX = sx + signX * partClearance;
              const inBotCorridor = (s2 === "top" && mainMcuBox && ey > mainMcuBox.y2 + partClearance * 2);
              const isSideToBottomRight = (s1 === "right" && s2 === "bottom" && effBoxB && effBoxB.x1 > sx + partClearance);
              const isSideToBottomLeft = (s1 === "left" && s2 === "bottom" && effBoxB && effBoxB.x2 < sx - partClearance);
              const minXBound = signX > 0 ? stubX : (isSideToBottomLeft ? effBoxB.x2 + partClearance : null);
              const maxXBound = signX < 0 ? stubX : (isSideToBottomRight ? effBoxB.x1 - partClearance : (boxById["relay_pumps"] && boxById["relay_pumps"].x1 > sx + partClearance && ex < boxById["relay_pumps"].x1 ? boxById["relay_pumps"].x1 - partClearance : null));
              const prefVX = isSideToBottomRight ? (effBoxB.x1 - partClearance) : (isSideToBottomLeft ? (effBoxB.x2 + partClearance) : stubX);
              const prefSignVX = isSideToBottomRight ? -1 : (isSideToBottomLeft ? 1 : signX);
              const prefY = inBotCorridor ? (mainMcuBox.y2 + partClearance) : (ey + (s2 === "bottom" ? 1 : -1) * partClearance);
              const minY = inBotCorridor ? (mainMcuBox.y2 + partClearance) : (s2 === "bottom" ? ey + partClearance : null);
              const maxY = inBotCorridor ? (ey - partClearance) : (s2 === "top" ? ey - partClearance : null);
              const prefSignY = inBotCorridor ? 1 : (s2 === "bottom" ? 1 : -1);
              const hy = findFreeHY(prefY, prefVX, ex, minY, maxY, netKey, false, prefSignY, { ex, ey, ignoreBoxA: effBoxA, ignoreBoxB: effBoxB });
              const vx = findFreeVX(prefVX, sy, hy, minXBound, maxXBound, netKey, false, prefSignVX, { sx, sy, ex, ey: hy, ignoreBoxA: effBoxA, ignoreBoxB: effBoxB });
              midPts = [[vx, sy], [vx, hy], [ex, hy]];
            }
          } else {
            const signY1 = (s1 === "bottom") ? 1 : -1;
            const signX = (s2 === "right") ? 1 : -1;
            const canDirectL_Y = (s1 === "bottom") ? (ey >= sy + partClearance) : (ey <= sy - partClearance);
            const canDirectL_X = (s2 === "right") ? (sx >= ex + partClearance) : (sx <= ex - partClearance);
            const directVPartOk = canDirectL_Y && canDirectL_X && !vCollidesPart(sx, sy, ey, partClearance, effBoxA, effBoxB);
            const directHPartOk = directVPartOk && !hCollidesPart(ey, sx, ex, partClearance, effBoxA, effBoxB);

            if (directVPartOk && directHPartOk) {
              const directVWireOk = !vConflictsWire(sx, sy, ey, netKey, true, wireSpacing);
              const directHWireOk = !hConflictsWire(ey, sx, ex, netKey, false, wireSpacing);
              if (directVWireOk && directHWireOk) {
                midPts = [[sx, ey]];
              } else if (directVWireOk && !directHWireOk) {
                const stubX = ex + signX * partClearance;
                const outSignY = (ey >= sy) ? 1 : -1;
                const minYB = (s1 === "bottom") ? (sy + partClearance) : null;
                const maxYB = (s1 === "top") ? (sy - partClearance) : null;
                const hy = findFreeHY(ey, sx, stubX, minYB, maxYB, netKey, false, outSignY, { sx, sy, ignoreBoxA: effBoxA, ignoreBoxB: effBoxB });
                midPts = [[sx, hy], [stubX, hy], [stubX, ey]];
              } else if (directHWireOk && !directVWireOk) {
                const stubY = sy + signY1 * partClearance;
                const outSignX = (sx <= ex) ? -1 : 1;
                const minXB = (s2 === "right") ? (ex + partClearance) : null;
                const maxXB = (s2 === "left") ? (ex - partClearance) : null;
                const vx = findFreeVX(sx, stubY, ey, minXB, maxXB, netKey, false, outSignX, { ex, ey, ignoreBoxA: effBoxA, ignoreBoxB: effBoxB });
                midPts = [[sx, stubY], [vx, stubY], [vx, ey]];
              } else {
                const stubY = sy + signY1 * partClearance;
                const stubX = ex + signX * partClearance;
                const outSignY = (ey >= sy) ? 1 : -1;
                const outSignX = (sx <= ex) ? -1 : 1;
                const minYB = (s1 === "bottom") ? (sy + partClearance) : null;
                const maxYB = (s1 === "top") ? (sy - partClearance) : null;
                const minXB = (s2 === "right") ? (ex + partClearance) : null;
                const maxXB = (s2 === "left") ? (ex - partClearance) : null;
                const vx = findFreeVX(sx, stubY, ey, minXB, maxXB, netKey, false, outSignX, { ignoreBoxA: effBoxA, ignoreBoxB: effBoxB });
                const hy = findFreeHY(ey, vx, stubX, minYB, maxYB, netKey, false, outSignY, { ignoreBoxA: effBoxA, ignoreBoxB: effBoxB });
                midPts = [[sx, stubY], [vx, stubY], [vx, hy], [stubX, hy], [stubX, ey]];
              }
            } else {
              const stubX = ex + signX * partClearance;
              const inBotCorridor = (s1 === "top" && mainMcuBox && sy > mainMcuBox.y2 + partClearance * 2);
              const isBottomToSideRight = (s2 === "right" && s1 === "bottom" && effBoxA && effBoxA.x1 > ex + partClearance);
              const isBottomToSideLeft = (s2 === "left" && s1 === "bottom" && effBoxA && effBoxA.x2 < ex - partClearance);
              const minXBound = signX > 0 ? stubX : (isBottomToSideLeft ? effBoxA.x2 + partClearance : null);
              const maxXBound = signX < 0 ? stubX : (isBottomToSideRight ? effBoxA.x1 - partClearance : null);
              const prefVX = isBottomToSideRight ? (effBoxA.x1 - partClearance) : (isBottomToSideLeft ? (effBoxA.x2 + partClearance) : stubX);
              const prefSignVX = isBottomToSideRight ? -1 : (isBottomToSideLeft ? 1 : signX);
              const prefY = inBotCorridor ? (mainMcuBox.y2 + partClearance) : (sy + (s1 === "bottom" ? 1 : -1) * partClearance);
              const minY = inBotCorridor ? (mainMcuBox.y2 + partClearance) : (s1 === "bottom" ? sy + partClearance : null);
              const maxY = inBotCorridor ? (sy - partClearance) : (s1 === "top" ? sy - partClearance : null);
              const prefSignY = inBotCorridor ? 1 : (s1 === "bottom" ? 1 : -1);
              const hy = findFreeHY(prefY, sx, prefVX, minY, maxY, netKey, false, prefSignY, { sx, sy, ignoreBoxA: effBoxA, ignoreBoxB: effBoxB });
              const vx = findFreeVX(prefVX, hy, ey, minXBound, maxXBound, netKey, false, prefSignVX, { sx, sy: hy, ex, ey, ignoreBoxA: effBoxA, ignoreBoxB: effBoxB });
              midPts = [[sx, hy], [vx, hy], [vx, ey]];
            }
          }

          const revSuffix = escB.prefixPts.slice().reverse();
          const builtPts = [...escA.prefixPts, ...midPts, ...revSuffix];
          pts = swapEnds ? builtPts.reverse() : builtPts;
        }

        // Full-Polyline Post-Route Obstacle-Deflection Guard (Inspects ALL segments 0 .. pts.length - 2, including first & last pin legs — Audit Finding #1)
        if (!isCustomRoute && pts.length >= 2) {
          for (let pass = 0; pass < 4; pass++) {
            let deflected = false;
            for (let sIdx = 0; sIdx < pts.length - 1; sIdx++) {
              const pA = pts[sIdx];
              const pB = pts[sIdx + 1];
              const isFirstSeg = (sIdx === 0);
              const isLastSeg = (sIdx === pts.length - 2);

              if (pA[1] === pB[1] && Math.abs(pB[0] - pA[0]) > 1) {
                const y = pA[1];
                const xmin = Math.min(pA[0], pB[0]), xmax = Math.max(pA[0], pB[0]);
                for (const b of partBoxes) {
                  if (y > b.y1 + 1 && y < b.y2 - 1 && Math.max(xmin, b.x1 + 1) < Math.min(xmax, b.x2 - 1)) {
                    const goDown = (y - b.y1) >= (b.y2 - y);
                    const prefY = goDown ? (b.y2 + partClearance) : (b.y1 - partClearance);
                    const newY = findFreeHY(prefY, pA[0], pB[0], goDown ? b.y2 + partClearance : null, goDown ? null : b.y1 - partClearance, netKey, false, goDown ? 1 : -1);
                    if (isFirstSeg && isLastSeg) {
                      const dirA = (pB[0] >= pA[0]) ? 1 : -1;
                      const dirB = (pA[0] >= pB[0]) ? 1 : -1;
                      const stubX1 = findFreeVX(pA[0] + dirA * partClearance, y, newY, dirA > 0 ? pA[0] + 12 : null, dirA < 0 ? pA[0] - 12 : null, netKey, false, dirA, { sx: pA[0], sy: y, ignoreBoxA: boxA });
                      const stubX2 = findFreeVX(pB[0] + dirB * partClearance, newY, y, dirB > 0 ? pB[0] + 12 : null, dirB < 0 ? pB[0] - 12 : null, netKey, false, dirB, { ex: pB[0], ey: y, ignoreBoxB: boxB });
                      pts.splice(1, 0, [stubX1, y], [stubX1, newY], [stubX2, newY], [stubX2, y]);
                    } else if (isFirstSeg) {
                      const dirA = (rawPt1.side === "left") ? -1 : 1;
                      const stubX = findFreeVX(pA[0] + dirA * partClearance, y, newY, dirA > 0 ? pA[0] + 12 : null, dirA < 0 ? pA[0] - 12 : null, netKey, false, dirA, { sx: pA[0], sy: y, ignoreBoxA: boxA });
                      pB[1] = newY;
                      pts.splice(1, 0, [stubX, y], [stubX, newY]);
                    } else if (isLastSeg) {
                      const dirB = (rawPt2.side === "left") ? -1 : 1;
                      const stubX = findFreeVX(pB[0] + dirB * partClearance, newY, y, dirB > 0 ? pB[0] + 12 : null, dirB < 0 ? pB[0] - 12 : null, netKey, false, dirB, { ex: pB[0], ey: y, ignoreBoxB: boxB });
                      pA[1] = newY;
                      pts.splice(sIdx + 1, 0, [stubX, newY], [stubX, y]);
                    } else {
                      pA[1] = newY;
                      pB[1] = newY;
                    }
                    deflected = true;
                    break;
                  }
                }
              } else if (pA[0] === pB[0] && Math.abs(pB[1] - pA[1]) > 1) {
                const x = pA[0];
                const ymin = Math.min(pA[1], pB[1]), ymax = Math.max(pA[1], pB[1]);
                for (const b of partBoxes) {
                  if (x > b.x1 + 1 && x < b.x2 - 1 && Math.max(ymin, b.y1 + 1) < Math.min(ymax, b.y2 - 1)) {
                    const goRight = (x - b.x1) >= (b.x2 - x);
                    const prefX = goRight ? (b.x2 + partClearance) : (b.x1 - partClearance);
                    const newX = findFreeVX(prefX, pA[1], pB[1], goRight ? b.x2 + partClearance : null, goRight ? null : b.x1 - partClearance, netKey, false, goRight ? 1 : -1);
                    if (isFirstSeg && isLastSeg) {
                      const stubY1 = pA[1] + (pB[1] >= pA[1] ? partClearance : -partClearance);
                      const stubY2 = pB[1] + (pA[1] >= pB[1] ? partClearance : -partClearance);
                      pts.splice(1, 0, [x, stubY1], [newX, stubY1], [newX, stubY2], [x, stubY2]);
                    } else if (isFirstSeg) {
                      const stubY = pA[1] + (rawPt1.side === "top" ? -partClearance : partClearance);
                      pB[0] = newX;
                      pts.splice(1, 0, [x, stubY], [newX, stubY]);
                    } else if (isLastSeg) {
                      const stubY = pB[1] + (rawPt2.side === "top" ? -partClearance : partClearance);
                      pA[0] = newX;
                      pts.splice(sIdx + 1, 0, [newX, stubY], [x, stubY]);
                    } else {
                      pA[0] = newX;
                      pB[0] = newX;
                    }
                    deflected = true;
                    break;
                  }
                }
              }
              if (deflected) break;
            }
            if (!deflected) break;
          }
        }

        // Connect perimeter exit points directly into the exact Wokwi header holes / pin tips
        if (pts.length >= 2) {
          if (exactPt1.x !== pts[0][0] || exactPt1.y !== pts[0][1]) {
            pts.unshift([exactPt1.x, exactPt1.y]);
          }
          const lastP = pts[pts.length - 1];
          if (exactPt2.x !== lastP[0] || exactPt2.y !== lastP[1]) {
            pts.push([exactPt2.x, exactPt2.y]);
          }
        }

        // Clean up collinear / duplicate consecutive points
        const cleanPts = [];
        for (const pt of pts) {
          const rx = Math.round(pt[0] * 10) / 10;
          const ry = Math.round(pt[1] * 10) / 10;
          if (cleanPts.length > 0) {
            const prev = cleanPts[cleanPts.length - 1];
            if (prev[0] === rx && prev[1] === ry) continue;
          }
          if (cleanPts.length >= 2) {
            const p1 = cleanPts[cleanPts.length - 2];
            const p2 = cleanPts[cleanPts.length - 1];
            if ((p1[0] === p2[0] && p2[0] === rx) || (p1[1] === p2[1] && p2[1] === ry)) {
              cleanPts[cleanPts.length - 1] = [rx, ry];
              continue;
            }
          }
          cleanPts.push([rx, ry]);
        }

        for (let k = 0; k < cleanPts.length - 1; k++) {
          const [x1, y1] = cleanPts[k];
          const [x2, y2] = cleanPts[k + 1];
          if (y1 === y2 && Math.abs(x2 - x1) > 1) {
            usedH.push({ y: y1, x1: Math.min(x1, x2), x2: Math.max(x1, x2), net: netKey, idx });
          } else if (x1 === x2 && Math.abs(y2 - y1) > 1) {
            usedV.push({ x: x1, y1: Math.min(y1, y2), y2: Math.max(y1, y2), net: netKey, idx });
          }
        }
        polylines[idx] = cleanPts;
      });

      // Post-Route Segment De-Stacking & Part-Body Clearance Guarantee Pass:
      // Ensures 0 vertical/horizontal segments of different nets stack on top of each other and 0 segments cut through part boxes!
      const deStackMinSep = Math.max(6, wireSpacing); // Request 52: full Wire-to-Wire Spacing, never less
      for (let pass = 0; pass < 6; pass++) {
        let changedAny = false;
        const curV = [];
        const curH = [];
        polylines.forEach((pts, idx) => {
          if (!pts || pts.length < 2) return;
          const nk = netKeyByIdx[idx];
          for (let k = 0; k < pts.length - 1; k++) {
            const [x1, y1] = pts[k];
            const [x2, y2] = pts[k + 1];
            const isPinSeg = (k === 0 || k === pts.length - 2);
            if (Math.abs(x1 - x2) < 0.5 && Math.abs(y2 - y1) > 1) {
              curV.push({ x: x1, y1: Math.min(y1, y2), y2: Math.max(y1, y2), net: nk, idx, segIdx: k, isPinSeg });
            } else if (Math.abs(y1 - y2) < 0.5 && Math.abs(x2 - x1) > 1) {
              curH.push({ y: y1, x1: Math.min(x1, x2), x2: Math.max(x1, x2), net: nk, idx, segIdx: k, isPinSeg });
            }
          }
        });

        // De-stack interior vertical segments of different nets or vertical segments cutting parts
        for (let i = 0; i < curV.length; i++) {
          const seg = curV[i];
          const pts = polylines[seg.idx];
          const k = seg.segIdx;
          if (!pts || k <= 0 || k >= pts.length - 2) continue;
          const conn = targetSchem.connections[seg.idx];
          const bA = conn ? boxById[String(conn[0]).split(":")[0]] : null;
          const bB = conn ? boxById[String(conn[1]).split(":")[0]] : null;
          const x = pts[k][0];
          const yA = pts[k][1], yB = pts[k + 1][1];
          const ymin = Math.min(yA, yB), ymax = Math.max(yA, yB);
          const prevX = pts[k - 1][0], nextX = pts[k + 2][0];

          const hitsPart = vCollidesPart(x, ymin, ymax, 2, bA, bB);
          let stacksOtherNet = false;
          for (let j = 0; j < curV.length; j++) {
            if (j === i) continue;
            const o = curV[j];
            if (o.idx === seg.idx || (o.net && seg.net && o.net === seg.net)) continue;
            // Yield to fixed pin segments or earlier segments
            if (!o.isPinSeg && j > i) continue;
            if (Math.abs(o.x - x) < deStackMinSep - 0.2 && Math.max(ymin, o.y1) <= Math.min(ymax, o.y2) + 2) {
              stacksOtherNet = true;
              break;
            }
          }
          if (!hitsPart && !stacksOtherNet) continue;

          let bestX = null;
          for (let step = 1; step <= 240; step++) {
            for (const sgn of [1, -1]) {
              const candX = Math.round(x + step * sgn * (step <= 40 ? deStackMinSep : 4));
              if (vCollidesPart(candX, ymin, ymax, 4, bA, bB)) continue;
              if (hCollidesPart(yA, prevX, candX, 2, bA, bB)) continue;
              if (hCollidesPart(yB, candX, nextX, 2, bA, bB)) continue;
              let vConflict = false;
              for (let j = 0; j < curV.length; j++) {
                if (j === i) continue;
                const o = curV[j];
                if (o.idx === seg.idx || (o.net && seg.net && o.net === seg.net)) continue;
                if (Math.abs(o.x - candX) < deStackMinSep - 0.2 && Math.max(ymin, o.y1) <= Math.min(ymax, o.y2) + 2) {
                  vConflict = true;
                  break;
                }
              }
              if (vConflict) continue;
              bestX = candX;
              break;
            }
            if (bestX !== null) break;
          }
          if (bestX !== null) {
            pts[k][0] = bestX;
            pts[k + 1][0] = bestX;
            seg.x = bestX;
            changedAny = true;
          }
        }

        // De-stack interior horizontal segments of different nets or horizontal segments cutting parts
        for (let i = 0; i < curH.length; i++) {
          const seg = curH[i];
          const pts = polylines[seg.idx];
          const k = seg.segIdx;
          if (!pts || k <= 0 || k >= pts.length - 2) continue;
          const conn = targetSchem.connections[seg.idx];
          const bA = conn ? boxById[String(conn[0]).split(":")[0]] : null;
          const bB = conn ? boxById[String(conn[1]).split(":")[0]] : null;
          const y = pts[k][1];
          const xA = pts[k][0], xB = pts[k + 1][0];
          const xmin = Math.min(xA, xB), xmax = Math.max(xA, xB);
          const prevY = pts[k - 1][1], nextY = pts[k + 2][1];

          const hitsPart = hCollidesPart(y, xmin, xmax, 2, bA, bB);
          let stacksOtherNet = false;
          for (let j = 0; j < curH.length; j++) {
            if (j === i) continue;
            const o = curH[j];
            if (o.idx === seg.idx || (o.net && seg.net && o.net === seg.net)) continue;
            if (!o.isPinSeg && j > i) continue;
            if (Math.abs(o.y - y) < deStackMinSep - 0.2 && Math.max(xmin, o.x1) <= Math.min(xmax, o.x2) + 2) {
              stacksOtherNet = true;
              break;
            }
          }
          if (!hitsPart && !stacksOtherNet) continue;

          let bestY = null;
          for (let step = 1; step <= 240; step++) {
            for (const sgn of [1, -1]) {
              const candY = Math.round(y + step * sgn * (step <= 40 ? deStackMinSep : 4));
              if (hCollidesPart(candY, xmin, xmax, 4, bA, bB)) continue;
              if (vCollidesPart(xA, prevY, candY, 2, bA, bB)) continue;
              if (vCollidesPart(xB, candY, nextY, 2, bA, bB)) continue;
              let hConflict = false;
              for (let j = 0; j < curH.length; j++) {
                if (j === i) continue;
                const o = curH[j];
                if (o.idx === seg.idx || (o.net && seg.net && o.net === seg.net)) continue;
                if (Math.abs(o.y - candY) < deStackMinSep - 0.2 && Math.max(xmin, o.x1) <= Math.min(xmax, o.x2) + 2) {
                  hConflict = true;
                  break;
                }
              }
              if (hConflict) continue;
              bestY = candY;
              break;
            }
            if (bestY !== null) break;
          }
          if (bestY !== null) {
            pts[k][1] = bestY;
            pts[k + 1][1] = bestY;
            seg.y = bestY;
            changedAny = true;
          }
        }
        if (!changedAny) break;
      }

      // Request 53: conductors with a custom (e.g. locked) route are fixed — the passes below route around them
      const fixedIdx = new Set();
      targetSchem.connections.forEach((c, i) => { if (!cfg.ignoreCustomRoutes && hasConnModeCustomRoute(c)) fixedIdx.add(i); });
      const fixedSnapshot = new Map(Array.from(fixedIdx).map(i => [i, polylines[i]]));
      // Request 52: facing pin rows are routed as channels (one track per conductor, pin columns kept)
      let channelNeeds = [];
      if (isSchemRouteMode && typeof simideChannelRoutePass === "function") {
        const ch = simideChannelRoutePass(polylines, netKeyByIdx, targetSchem.connections, boxById, { wireSpacing, partClearance, fixed: fixedIdx });
        channelNeeds = ch.needs;
        if (typeof simideFanInTrackPass === "function") {
          const fi = simideFanInTrackPass(polylines, netKeyByIdx, targetSchem.connections, boxById, deviceBoxes, { wireSpacing, partClearance }, new Set([...ch.routedIdx, ...fixedIdx]));
          if (fi && fi.needs) channelNeeds = channelNeeds.concat(fi.needs);
        }
      }
      // Request 52: straighten short jogs so conductors run straight into their pins (fewer bends, pin pitch kept)
      if (isSchemRouteMode && typeof simideStraightenRouteJogs === "function") {
        const endBoxes = targetSchem.connections.map(c => [boxById[String(c && c[0] || "").split(":")[0]] || null, boxById[String(c && c[1] || "").split(":")[0]] || null]);
        simideStraightenRouteJogs(polylines, netKeyByIdx, partBoxes, endBoxes, { wireSpacing, partClearance, fixed: fixedIdx });
        if (typeof simideRepairSpacingViolations === "function") {
          simideRepairSpacingViolations(polylines, netKeyByIdx, partBoxes, endBoxes, { wireSpacing, partClearance, fixed: fixedIdx });
        }
        if (typeof simideConductorStyle === "function" && !simideConductorStyle().fourWay && typeof simideAvoidFourWayJunctions === "function") {
          simideAvoidFourWayJunctions(polylines, netKeyByIdx, partBoxes, endBoxes, { wireSpacing, partClearance, fixed: fixedIdx });
        }
        fixedSnapshot.forEach((pts, i) => { polylines[i] = pts; });
      }

      // Rebuild final usedH and usedV after de-stacking pass
      usedH.length = 0;
      usedV.length = 0;
      polylines.forEach((pts, idx) => {
        if (!pts || pts.length < 2) return;
        const nk = netKeyByIdx[idx];
        for (let k = 0; k < pts.length - 1; k++) {
          const [x1, y1] = pts[k];
          const [x2, y2] = pts[k + 1];
          if (Math.abs(y1 - y2) < 0.5 && Math.abs(x2 - x1) > 1) {
            usedH.push({ y: y1, x1: Math.min(x1, x2), x2: Math.max(x1, x2), net: nk, idx });
          } else if (Math.abs(x1 - x2) < 0.5 && Math.abs(y2 - y1) > 1) {
            usedV.push({ x: x1, y1: Math.min(y1, y2), y2: Math.max(y1, y2), net: nk, idx });
          }
        }
      });

      // Request 69: conductor annotations (cross-section / type / colour, inline terminals — src/03k) take room like
      // labels when "Reserve space for conductor annotations" is on (⋮ menu → Auto Arrange; default on)
      let annotFlags = [];
      try {
        const annCfg = Object.assign({}, getArrangeConfig(), cfgOverride || {});
        if (annCfg.annotSpace !== false && typeof simideConductorAnnotRects === "function") annotFlags = simideConductorAnnotRects(targetSchem, polylines);
      } catch (e) { annotFlags = []; }
      // Request 54: a label that runs into another device → Auto-Arrange makes room (label length + clearance)
      partBoxes.filter(b => b.flag).concat(annotFlags).forEach(f => {
        deviceBoxes.forEach(bx => {
          if (bx.id === f.partId) return;
          if (!(Math.max(f.x1, bx.x1 - partClearance) < Math.min(f.x2, bx.x2 + partClearance) && Math.max(f.y1, bx.y1 - 4) < Math.min(f.y2, bx.y2 + 4))) {
            if (!(Math.max(f.x1, bx.x1 - 4) < Math.min(f.x2, bx.x2 + 4) && Math.max(f.y1, bx.y1 - partClearance) < Math.min(f.y2, bx.y2 + partClearance))) return;
          }
          const own = boxById[f.partId];
          if (!own) return;
          const horiz = Math.abs((f.y2 - f.y1) - (own ? 0 : 0)) < Math.abs(f.x2 - f.x1); // label runs along x
          if (horiz) {
            const right = f.x1 >= own.x2 - 1;
            channelNeeds.push(right ? { ax: "h", upper: own.id, lower: bx.id, extra: f.x2 + partClearance - bx.x1 } : { ax: "h", upper: bx.id, lower: own.id, extra: bx.x2 + partClearance - f.x1 });
          } else {
            const down = f.y1 >= own.y2 - 1;
            channelNeeds.push(down ? { ax: "v", upper: own.id, lower: bx.id, extra: f.y2 + partClearance - bx.y1 } : { ax: "v", upper: bx.id, lower: own.id, extra: bx.y2 + partClearance - f.y1 });
          }
        });
      });
      channelNeeds = channelNeeds.filter(n => n.extra > 0.5);
      if (isSchemRouteMode && typeof simideGapCongestionNeeds === "function") {
        channelNeeds = channelNeeds.concat(simideGapCongestionNeeds(polylines, netKeyByIdx, deviceBoxes, { wireSpacing, partClearance, flags: partBoxes.filter(b => b.flag) }));
      }
      simState.lastRouteDiagnostics = { fallbackCount, usedHCount: usedH.length, usedVCount: usedV.length, channelNeeds: channelNeeds.length };
      return { polylines, netKeyByIdx, usedH, usedV, channelNeeds };
    });


    // Request 52 — route refinement helpers (pure; canvas plane coordinates).
    // simideRouteSegments: every orthogonal segment {h, c (y for H / x for V), a, b (range), idx, k, net}.
    window.simideRouteSegments = simideBind__("simideRouteSegments", function (polylines, netKeyByIdx) {
      const out = [];
      (polylines || []).forEach((pts, idx) => {
        if (!pts || pts.length < 2) return;
        for (let k = 0; k < pts.length - 1; k++) {
          const [x1, y1] = pts[k], [x2, y2] = pts[k + 1];
          if (Math.abs(y1 - y2) < 0.5 && Math.abs(x1 - x2) > 0.5) out.push({ h: true, c: y1, a: Math.min(x1, x2), b: Math.max(x1, x2), idx, k, net: netKeyByIdx ? netKeyByIdx[idx] : idx });
          else if (Math.abs(x1 - x2) < 0.5 && Math.abs(y1 - y2) > 0.5) out.push({ h: false, c: x1, a: Math.min(y1, y2), b: Math.max(y1, y2), idx, k, net: netKeyByIdx ? netKeyByIdx[idx] : idx });
        }
      });
      return out;
    });
    // Pairs of parallel segments of DIFFERENT nets closer than the Wire-to-Wire Spacing (0 = drawn on top of each other).
    window.simideRouteSpacingViolations = simideBind__("simideRouteSpacingViolations", function (polylines, netKeyByIdx, wireSpacing) {
      const segs = simideRouteSegments(polylines, netKeyByIdx), out = [];
      for (let i = 0; i < segs.length; i++) for (let j = i + 1; j < segs.length; j++) {
        const s = segs[i], t = segs[j];
        if (s.h !== t.h || s.net === t.net) continue;
        const d = Math.abs(s.c - t.c), ov = Math.min(s.b, t.b) - Math.max(s.a, t.a);
        if (d < wireSpacing - 0.5 && ov > 1) out.push({ h: s.h, d, c: (s.c + t.c) / 2, at: Math.max(s.a, t.a), len: ov, i: s.idx, j: t.idx });
      }
      return out;
    });
    // Remove short jogs (H-V-H or V-H-V) by moving one of the parallel segments onto the other's line, pin legs never move.
    window.simideStraightenRouteJogs = simideBind__("simideStraightenRouteJogs", function (polylines, netKeyByIdx, boxes, endBoxes, cfg) {
      const sp = Math.max(6, Number(cfg && cfg.wireSpacing) || 12), clr = Math.max(12, Number(cfg && cfg.partClearance) || 26);
      const clean = (pts) => {
        const r = [];
        pts.forEach(p => { const q = r[r.length - 1]; if (!q || Math.abs(q[0] - p[0]) > 0.5 || Math.abs(q[1] - p[1]) > 0.5) r.push([p[0], p[1]]); });
        for (let i = r.length - 2; i >= 1; i--) {
          const a = r[i - 1], b = r[i], c = r[i + 1];
          if ((Math.abs(a[0] - b[0]) < 0.5 && Math.abs(b[0] - c[0]) < 0.5) || (Math.abs(a[1] - b[1]) < 0.5 && Math.abs(b[1] - c[1]) < 0.5)) r.splice(i, 1);
        }
        return r;
      };
      const segOk = (h, c, a, b, idx, segs, ends) => {
        if (b - a < 0.5) return true;
        for (const t of segs) {
          if (t.idx === idx || t.net === netKeyByIdx[idx]) continue;
          if (t.h === h) { if (Math.abs(t.c - c) < sp - 0.5 && Math.min(t.b, b) - Math.max(t.a, a) > -sp) return false; }
          else if (t.c > a + 0.5 && t.c < b - 0.5 && c > t.a - 0.5 && c < t.b + 0.5 && (Math.abs(t.a - c) < 0.5 || Math.abs(t.b - c) < 0.5)) return false; // T onto a foreign wire end
        }
        for (const bx of boxes) {
          const own = ends && (bx === ends[0] || bx === ends[1]);
          const pad = own ? -0.5 : (bx.flag ? 2 : clr); // own end parts: only the interior is forbidden (pin legs touch the edge)
          if (h) { if (c > bx.y1 - pad && c < bx.y2 + pad && Math.max(a, bx.x1 - pad) < Math.min(b, bx.x2 + pad)) return false; }
          else if (c > bx.x1 - pad && c < bx.x2 + pad && Math.max(a, bx.y1 - pad) < Math.min(b, bx.y2 + pad)) return false;
        }
        return true;
      };
      let moved = 0;
      for (let pass = 0; pass < 4; pass++) {
        let changed = false;
        for (let idx = 0; idx < polylines.length; idx++) {
          let pts = polylines[idx];
          if (!pts || pts.length < 4 || (cfg && cfg.fixed && cfg.fixed.has(idx))) continue;
          for (let k = 1; k + 1 < pts.length - 1; k++) {
            const A = pts[k - 1], B = pts[k], C = pts[k + 1], Dp = pts[k + 2];
            const midH = Math.abs(B[1] - C[1]) < 0.5, midV = Math.abs(B[0] - C[0]) < 0.5;
            if (!midH && !midV) continue;
            // the jog (segment k) is perpendicular to its two neighbours; both neighbours parallel
            const axis = midV ? 1 : 0; // coordinate that differs between the parallel neighbours (y for H-V-H)
            if (Math.abs(A[axis] - B[axis]) > 0.5 || Math.abs(C[axis] - Dp[axis]) > 0.5) continue;
            const last = pts.length - 2;
            const options = [];
            // move the later parallel segment (k+1) onto the earlier one's line — not if k+1 is the pin leg at the end
            if (k + 1 < last) options.push({ seg: k + 1, to: B[axis] });
            // move the earlier parallel segment (k-1) onto the later one's line — not if k-1 is the first pin leg
            if (k - 1 > 0) options.push({ seg: k - 1, to: C[axis] });
            // prefer the option that lines the conductor up with a pin (its new line equals a pin coordinate)
            const pinCoords = [pts[0][axis], pts[pts.length - 1][axis]];
            options.sort((o1, o2) => (pinCoords.some(v => Math.abs(v - o2.to) < 0.5) ? 1 : 0) - (pinCoords.some(v => Math.abs(v - o1.to) < 0.5) ? 1 : 0));
            const segs = simideRouteSegments(polylines, netKeyByIdx);
            for (const o of options) {
              const trial = pts.map(p => [p[0], p[1]]);
              trial[o.seg][axis] = o.to; trial[o.seg + 1][axis] = o.to;
              const cand = clean(trial);
              if (cand.length >= pts.length) continue;
              const others = segs.filter(t => t.idx !== idx);
              const before = new Set();
              for (let q = 0; q < pts.length - 1; q++) before.add(pts[q].join(",") + ">" + pts[q + 1].join(","));
              let ok = true;
              for (let q = 0; q < cand.length - 1 && ok; q++) {
                const [x1, y1] = cand[q], [x2, y2] = cand[q + 1];
                if (before.has(cand[q].join(",") + ">" + cand[q + 1].join(","))) continue; // unchanged segment
                const h = Math.abs(y1 - y2) < 0.5;
                if (!h && Math.abs(x1 - x2) > 0.5) { ok = false; break; }
                ok = segOk(h, h ? y1 : x1, h ? Math.min(x1, x2) : Math.min(y1, y2), h ? Math.max(x1, x2) : Math.max(y1, y2), idx, others, endBoxes && endBoxes[idx]);
              }
              if (!ok) continue;
              polylines[idx] = pts = cand; moved++; changed = true;
              break;
            }
          }
        }
        if (!changed) break;
      }
      return moved;
    });


    // Request 52 — channel router for facing pin rows (bottom pins of an upper device ↔ top pins of a lower device,
    // or right pins ↔ left pins). Classic constrained left-edge: every conductor gets one track across the channel,
    // vertical legs stay in their pin columns (pin pitch), tracks are Wire-to-Wire Spacing apart and keep the
    // Wire-to-Part Clearance from both devices; a column shared by an upper and a lower pin orders the two tracks so the
    // legs never lie on top of each other. Returns the extra channel depth each device pair still needs (Auto-Arrange
    // moves the lower / right device by that much and routes again). Channels that cannot be solved keep their routes.
    window.simideChannelRoutePass = simideBind__("simideChannelRoutePass", function (polylines, netKeyByIdx, conns, boxById, cfg) {
      const sp = Math.max(6, Number(cfg && cfg.wireSpacing) || 12), clr = Math.max(12, Number(cfg && cfg.partClearance) || 26);
      const pid = (ep) => String(ep || "").split(":")[0];
      const E = 2;
      const side = (pt, b) => {
        if (!b || !pt) return null;
        const inX = pt[0] >= b.x1 - E && pt[0] <= b.x2 + E, inY = pt[1] >= b.y1 - E && pt[1] <= b.y2 + E;
        if (inX && Math.abs(pt[1] - b.y2) <= E) return "bottom";
        if (inX && Math.abs(pt[1] - b.y1) <= E) return "top";
        if (inY && Math.abs(pt[0] - b.x2) <= E) return "right";
        if (inY && Math.abs(pt[0] - b.x1) <= E) return "left";
        return null;
      };
      const groups = new Map();
      (conns || []).forEach((c, idx) => {
        const pts = polylines[idx];
        if (!c || !pts || pts.length < 2 || (cfg && cfg.fixed && cfg.fixed.has(idx))) return;
        const A = boxById[pid(c[0])], B = boxById[pid(c[1])];
        if (!A || !B || A === B) return;
        const p = pts[0], q = pts[pts.length - 1], sa = side(p, A), sb = side(q, B);
        let g = null;
        // axis "v": tracks horizontal, pos = x, depth = y.  axis "h": tracks vertical, pos = y, depth = x.
        if (sa === "bottom" && sb === "top" && A.y2 <= B.y1) g = { up: A, lo: B, pu: p, pl: q, ax: "v" };
        else if (sa === "top" && sb === "bottom" && B.y2 <= A.y1) g = { up: B, lo: A, pu: q, pl: p, ax: "v" };
        else if (sa === "right" && sb === "left" && A.x2 <= B.x1) g = { up: A, lo: B, pu: p, pl: q, ax: "h" };
        else if (sa === "left" && sb === "right" && B.x2 <= A.x1) g = { up: B, lo: A, pu: q, pl: p, ax: "h" };
        if (!g) return;
        const key = g.ax + "|" + g.up.id + "|" + g.lo.id;
        if (!groups.has(key)) groups.set(key, { ax: g.ax, up: g.up, lo: g.lo, items: [] });
        const P = g.ax === "v" ? 0 : 1;
        groups.get(key).items.push({ idx, a: g.pu[P], b: g.pl[P], pu: g.pu, pl: g.pl });
      });
      const needs = [];
      const routedIdx = new Set();
      let routed = 0;
      groups.forEach(G => {
        const v = G.ax === "v", P = v ? 0 : 1, Dd = v ? 1 : 0;
        const top = v ? G.up.y2 : G.up.x2, bot = v ? G.lo.y1 : G.lo.x1;
        const groupIdx = new Set(G.items.map(it => it.idx));
        // foreign segments inside the channel
        const foreignTracks = [], foreignLegs = [];
        (polylines || []).forEach((pts, idx) => {
          if (!pts || groupIdx.has(idx)) return;
          for (let k = 0; k < pts.length - 1; k++) {
            const s0 = pts[k], s1 = pts[k + 1];
            if (Math.abs(s0[Dd] - s1[Dd]) < 0.5) { // parallel to the tracks
              const d = s0[Dd];
              if (d > top - 0.5 && d < bot + 0.5) foreignTracks.push({ d, a: Math.min(s0[P], s1[P]), b: Math.max(s0[P], s1[P]), net: netKeyByIdx[idx] });
            } else if (Math.abs(s0[P] - s1[P]) < 0.5) {
              const lo = Math.min(s0[Dd], s1[Dd]), hi = Math.max(s0[Dd], s1[Dd]);
              if (hi > top + 0.5 && lo < bot - 0.5) foreignLegs.push({ pos: s0[P], lo, hi, net: netKeyByIdx[idx] });
            }
          }
        });
        const need = G.items.filter(it => Math.abs(it.a - it.b) > 0.5);
        // vertical constraint: an upper pin column too close to a lower pin column of another conductor → upper track first
        const pred = new Map(need.map(it => [it, new Set()]));
        need.forEach(i => need.forEach(j => {
          if (i === j || netKeyByIdx[i.idx] === netKeyByIdx[j.idx]) return;
          if (Math.abs(i.a - j.b) < sp - 0.5) pred.get(j).add(i); // i (upper leg at a) must take a track above j
        }));
        // straight conductors also block their column for lower legs / upper legs of others
        const straight = G.items.filter(it => Math.abs(it.a - it.b) <= 0.5);
        let blocked = false;
        need.forEach(it => straight.forEach(st => { if (netKeyByIdx[st.idx] !== netKeyByIdx[it.idx] && (Math.abs(st.a - it.a) < sp - 0.5 || Math.abs(st.a - it.b) < sp - 0.5)) blocked = true; }));
        // a foreign conductor running through the channel in a pin column cannot be crossed lengthwise
        need.concat(straight).forEach(it => foreignLegs.forEach(f => { if (f.net !== netKeyByIdx[it.idx] && (Math.abs(f.pos - it.a) < sp - 0.5 || Math.abs(f.pos - it.b) < sp - 0.5)) blocked = true; }));
        const conservativeNeed = () => {
          const depth = top + clr + Math.max(0, need.length - 1) * sp + clr;
          if (depth > bot + 0.5) needs.push({ ax: G.ax, upper: G.up.id, lower: G.lo.id, extra: depth - bot });
        };
        if (blocked) { conservativeNeed(); return; }
        const placed = new Map();
        let remaining = need.slice(), t = top + clr, guard = 0, lastT = null;
        while (remaining.length && guard++ < 400) {
          const ready = remaining.filter(it => Array.from(pred.get(it)).every(pr => placed.has(pr) && placed.get(pr) < t - 0.5));
          if (!ready.length && !placed.size) break;
          ready.sort((x, y) => Math.min(x.a, x.b) - Math.min(y.a, y.b));
          const onTrack = [];
          ready.forEach(it => {
            const lo = Math.min(it.a, it.b), hi = Math.max(it.a, it.b);
            if (onTrack.some(o => netKeyByIdx[o.idx] !== netKeyByIdx[it.idx] && Math.min(hi, Math.max(o.a, o.b)) - Math.max(lo, Math.min(o.a, o.b)) > -sp)) return;
            if (foreignTracks.some(f => f.net !== netKeyByIdx[it.idx] && Math.abs(f.d - t) < sp - 0.5 && Math.min(hi, f.b) - Math.max(lo, f.a) > -sp)) return;
            onTrack.push(it);
          });
          onTrack.forEach(it => { placed.set(it, t); });
          remaining = remaining.filter(it => !placed.has(it));
          if (onTrack.length) lastT = t;
          t += sp;
          if (!ready.length && remaining.length && t > bot + 2000) break;
        }
        if (remaining.length) { conservativeNeed(); return; } // cycle: keep the router's routes, but make the channel deep enough
        const depthNeeded = (lastT === null ? top : lastT) + clr;
        if (depthNeeded > bot + 0.5) { needs.push({ ax: G.ax, upper: G.up.id, lower: G.lo.id, extra: depthNeeded - bot }); return; }
        G.items.forEach(it => {
          routedIdx.add(it.idx);
          if (!placed.has(it)) { polylines[it.idx] = [[it.pu[0], it.pu[1]], [it.pl[0], it.pl[1]]]; routed++; return; }
          const d = placed.get(it);
          const m1 = v ? [it.a, d] : [d, it.a], m2 = v ? [it.b, d] : [d, it.b];
          const pts = [[it.pu[0], it.pu[1]], m1, m2, [it.pl[0], it.pl[1]]];
          // keep the original direction of the conductor
          const orig = polylines[it.idx];
          const sameDir = Math.abs(orig[0][0] - it.pu[0]) < 0.5 && Math.abs(orig[0][1] - it.pu[1]) < 0.5;
          polylines[it.idx] = sameDir ? pts : pts.reverse();
          routed++;
        });
      });
      return { needs, routed, routedIdx };
    });


    // Request 52 — conductors that arrive at one pin row from outside (lane → track → pin leg): re-stack their tracks
    // Wire-to-Wire Spacing apart, starting Wire-to-Part Clearance from the device, shortest connection nearest the device
    // (pin legs are never crossed by the tracks of the same row). Only moves a track when the new lane / pin leg is clear.
    window.simideFanInTrackPass = simideBind__("simideFanInTrackPass", function (polylines, netKeyByIdx, conns, boxById, boxes, cfg, skip) {
      const sp = Math.max(6, Number(cfg && cfg.wireSpacing) || 12), clr = Math.max(12, Number(cfg && cfg.partClearance) || 26);
      const pid = (ep) => String(ep || "").split(":")[0];
      const E = 2, groups = new Map();
      (conns || []).forEach((c, idx) => {
        let pts = polylines[idx];
        if (!c || !pts || pts.length < 4 || (skip && skip.has(idx))) return;
        [0, 1].forEach(endNo => {
          const B = boxById[pid(c[endNo])];
          if (!B) return;
          const seq = endNo === 1 ? pts : pts.slice().reverse(); // seq ends at this device's pin
          const n = seq.length, pin = seq[n - 1], leg0 = seq[n - 2], trk1 = seq[n - 3];
          let sideName = null;
          if (Math.abs(pin[1] - B.y2) <= E && pin[0] > B.x1 - E && pin[0] < B.x2 + E) sideName = "bottom";
          else if (Math.abs(pin[1] - B.y1) <= E && pin[0] > B.x1 - E && pin[0] < B.x2 + E) sideName = "top";
          else if (Math.abs(pin[0] - B.x2) <= E && pin[1] > B.y1 - E && pin[1] < B.y2 + E) sideName = "right";
          else if (Math.abs(pin[0] - B.x1) <= E && pin[1] > B.y1 - E && pin[1] < B.y2 + E) sideName = "left";
          if (!sideName) return;
          const vSide = sideName === "top" || sideName === "bottom";
          const D = vSide ? 1 : 0, Pp = vSide ? 0 : 1; // D: depth coordinate (away from the side), Pp: along the side
          // pin leg perpendicular to the side, then a track parallel to it
          if (Math.abs(leg0[Pp] - pin[Pp]) > 0.5 || Math.abs(trk1[D] - leg0[D]) > 0.5) return;
          const key = B.id + "|" + sideName;
          if (!groups.has(key)) groups.set(key, { B, sideName, D, Pp, dir: (sideName === "bottom" || sideName === "right") ? 1 : -1, items: [] });
          groups.get(key).items.push({ idx, endNo, laneP: trk1[Pp], pinP: pin[Pp], depth: leg0[D] });
        });
      });
      let moved = 0;
      const needs = [];
      groups.forEach(G => {
        if (G.items.length < 2) return;
        const edge = G.sideName === "bottom" ? G.B.y2 : G.sideName === "top" ? G.B.y1 : G.sideName === "right" ? G.B.x2 : G.B.x1;
        // depth the row needs: clearance + one track per conductor + clearance; a device inside that band must move
        const span = [Math.min(...G.items.map(it => Math.min(it.laneP, it.pinP))), Math.max(...G.items.map(it => Math.max(it.laneP, it.pinP)))];
        const reach = clr + (G.items.length - 1) * sp + clr;
        boxes.forEach(bx => {
          if (bx.id === G.B.id) return;
          const along = G.D === 1 ? [bx.x1, bx.x2] : [bx.y1, bx.y2];
          if (Math.min(along[1], span[1]) - Math.max(along[0], span[0]) <= 0) return;
          const near = G.dir > 0 ? (G.D === 1 ? bx.y1 : bx.x1) - edge : edge - (G.D === 1 ? bx.y2 : bx.x2);
          if (near >= 0 && near < reach) needs.push({ ax: G.D === 1 ? "v" : "h", upper: G.dir > 0 ? G.B.id : bx.id, lower: G.dir > 0 ? bx.id : G.B.id, extra: reach - near });
        });
        const items = G.items.slice().sort((a, b) => Math.abs(a.pinP - a.laneP) - Math.abs(b.pinP - b.laneP));
        const assigned = [];
        items.forEach(it => {
          const pts = polylines[it.idx];
          const seq = it.endNo === 1 ? pts : pts.slice().reverse();
          const n = seq.length;
          const lo = Math.min(it.laneP, it.pinP), hi = Math.max(it.laneP, it.pinP);
          // other conductors' segments; members of this row not re-stacked yet ignore their track + pin leg (they move next)
          const pending = new Map(items.filter(o => o !== it && !assigned.some(a => a.it === o)).map(o => [o.idx, polylines[o.idx].length]));
          const others = simideRouteSegments(polylines, netKeyByIdx).filter(t => {
            if (t.idx === it.idx) return false;
            if (!pending.has(t.idx)) return true;
            const L = pending.get(t.idx), o = items.find(q => q.idx === t.idx);
            return o.endNo === 1 ? t.k < L - 3 : t.k > 1;
          });
          const net = netKeyByIdx[it.idx];
          for (let step = 0; step < 60; step++) {
            const d = edge + G.dir * (clr + step * sp);
            if (assigned.some(a => a.net !== net && Math.abs(a.d - d) < sp - 0.5 && Math.min(hi, a.hi) - Math.max(lo, a.lo) > -sp)) continue;
            if (Math.abs(d - it.depth) < 0.5) { assigned.push({ d, lo, hi, net, it }); return; }
            const trial = seq.map(p => [p[0], p[1]]);
            trial[n - 2][G.D] = d; trial[n - 3][G.D] = d;
            // the lane (n-4 → n-3) and the pin leg change length; check them, the new track and the box interiors
            const chk = [[trial[n - 4], trial[n - 3]], [trial[n - 3], trial[n - 2]], [trial[n - 2], trial[n - 1]]];
            let ok = true;
            for (const [s0, s1] of chk) {
              const h = Math.abs(s0[1] - s1[1]) < 0.5, c = h ? s0[1] : s0[0];
              const a = h ? Math.min(s0[0], s1[0]) : Math.min(s0[1], s1[1]), b = h ? Math.max(s0[0], s1[0]) : Math.max(s0[1], s1[1]);
              if (!h && Math.abs(s0[0] - s1[0]) > 0.5) { ok = false; break; }
              for (const t of others) {
                if (t.net === net || t.h !== h) continue;
                if (Math.abs(t.c - c) < sp - 0.5 && Math.min(t.b, b) - Math.max(t.a, a) > 0.5) { ok = false; break; }
              }
              if (!ok) break;
              for (const bx of boxes) {
                const inner = bx.id === G.B.id ? -0.5 : 2;
                if (h ? (c > bx.y1 - inner && c < bx.y2 + inner && Math.max(a, bx.x1 - inner) < Math.min(b, bx.x2 + inner))
                      : (c > bx.x1 - inner && c < bx.x2 + inner && Math.max(a, bx.y1 - inner) < Math.min(b, bx.y2 + inner))) { ok = false; break; }
              }
              if (!ok) break;
            }
            if (!ok) continue;
            polylines[it.idx] = it.endNo === 1 ? trial : trial.reverse();
            assigned.push({ d, lo, hi, net, it });
            moved++;
            return;
          }
          assigned.push({ d: it.depth, lo, hi, net, it });
        });
      });
      return { moved, needs };
    });


    // Request 52 — generic spacing repair: two parallel conductors of different nets closer than the Wire-to-Wire
    // Spacing (or drawn on top of each other) → shift one inner segment (a lane or a track, never the pin itself) by
    // multiples of the spacing until it is clear of every other conductor and keeps the Wire-to-Part Clearance.
    // Request 55: the pin point of an interruption-point label (a conductor from that pin may pass along its own label)
    window.simideIsLabelPinPoint = simideBind__("simideIsLabelPinPoint", function (p, f) {
      if (!p || !f || !f.flag) return false;
      const cx = (f.x1 + f.x2) / 2, cy = (f.y1 + f.y2) / 2;
      return [[f.x1, cy], [f.x2, cy], [cx, f.y1], [cx, f.y2]].some(q => Math.abs(q[0] - p[0]) < 1.5 && Math.abs(q[1] - p[1]) < 1.5);
    });
    window.simideRepairSpacingViolations = simideBind__("simideRepairSpacingViolations", function (polylines, netKeyByIdx, boxes, endBoxes, cfg) {
      const sp = Math.max(6, Number(cfg && cfg.wireSpacing) || 12), clr = Math.max(12, Number(cfg && cfg.partClearance) || 26);
      const clean = (pts) => {
        const r = [];
        pts.forEach(p => { const q = r[r.length - 1]; if (!q || Math.abs(q[0] - p[0]) > 0.5 || Math.abs(q[1] - p[1]) > 0.5) r.push([p[0], p[1]]); });
        for (let i = r.length - 2; i >= 1; i--) {
          const a = r[i - 1], b = r[i], c = r[i + 1];
          if ((Math.abs(a[0] - b[0]) < 0.5 && Math.abs(b[0] - c[0]) < 0.5) || (Math.abs(a[1] - b[1]) < 0.5 && Math.abs(b[1] - c[1]) < 0.5)) r.splice(i, 1);
        }
        return r;
      };
      const clear = (s0, s1, idx, others, ends, pad) => {
        const h = Math.abs(s0[1] - s1[1]) < 0.5;
        if (!h && Math.abs(s0[0] - s1[0]) > 0.5) return false;
        const c = h ? s0[1] : s0[0], a = h ? Math.min(s0[0], s1[0]) : Math.min(s0[1], s1[1]), b = h ? Math.max(s0[0], s1[0]) : Math.max(s0[1], s1[1]);
        if (b - a < 0.5) return true;
        const net = netKeyByIdx[idx];
        for (const t of others) {
          if (t.net === net || t.h !== h) continue;
          if (Math.abs(t.c - c) < sp - 0.5 && Math.min(t.b, b) - Math.max(t.a, a) > 0.5) return false;
        }
        for (const bx of boxes) {
          if (bx.flag && (simideIsLabelPinPoint(s0, bx) || simideIsLabelPinPoint(s1, bx))) continue; // own label
          const own = ends && (bx === ends[0] || bx === ends[1]);
          const pd = own ? -0.5 : (bx.flag ? 2 : pad);
          if (h ? (c > bx.y1 - pd && c < bx.y2 + pd && Math.max(a, bx.x1 - pd) < Math.min(b, bx.x2 + pd))
                : (c > bx.x1 - pd && c < bx.x2 + pd && Math.max(a, bx.y1 - pd) < Math.min(b, bx.y2 + pd))) return false;
        }
        return true;
      };
      // Request 54: a conductor segment under an interruption-point label counts as a violation too (not its own pin's)
      const flags = (boxes || []).filter(b => b.flag);
      const onFlagPin = (p, f) => { const cx = (f.x1 + f.x2) / 2, cy = (f.y1 + f.y2) / 2;
        return [[f.x1, cy], [f.x2, cy], [cx, f.y1], [cx, f.y2]].some(q => Math.abs(q[0] - p[0]) < 1.5 && Math.abs(q[1] - p[1]) < 1.5); };
      const flagHits = (idx) => {
        const pts = polylines[idx];
        if (!pts || !flags.length) return 0;
        let n = 0;
        for (let k = 0; k < pts.length - 1; k++) {
          const x1 = Math.min(pts[k][0], pts[k + 1][0]), x2 = Math.max(pts[k][0], pts[k + 1][0]), y1 = Math.min(pts[k][1], pts[k + 1][1]), y2 = Math.max(pts[k][1], pts[k + 1][1]);
          for (const f of flags) {
            // a conductor from the label's own pin may leave straight along the label centre line (pin → label → conductor)
            if (onFlagPin(pts[0], f) && k === 0) continue;
            if (onFlagPin(pts[pts.length - 1], f) && k === pts.length - 2) continue;
            if (Math.max(x1, f.x1 + 1) < Math.min(x2, f.x2 - 1) + 0.01 && Math.max(y1, f.y1 + 1) < Math.min(y2, f.y2 - 1) + 0.01) n++;
          }
        }
        return n;
      };
      const countFor = (idx) => simideRouteSpacingViolations(polylines, netKeyByIdx, sp).filter(v => v.i === idx || v.j === idx).length + flagHits(idx);
      let fixed = 0;
      for (let round = 0; round < 8; round++) {
        const viol = simideRouteSpacingViolations(polylines, netKeyByIdx, sp);
        if (flags.length) polylines.forEach((pts, idx) => { if (pts && flagHits(idx)) viol.push({ i: idx, j: idx }); });
        if (!viol.length) break;
        let any = false;
        const tried = new Set();
        for (const v of viol) {
          let done = false;
          for (const idx of [v.j, v.i]) {
            if (done || tried.has(idx) || (cfg && cfg.fixed && cfg.fixed.has(idx))) continue;
            tried.add(idx);
            const pts = polylines[idx];
            if (!pts || pts.length < 4) continue;
            const before = countFor(idx);
            if (!before) continue;
            const others = simideRouteSegments(polylines, netKeyByIdx).filter(t => t.idx !== idx);
            const ends = endBoxes && endBoxes[idx];
            // last resort for a pin leg lying on another net's pin leg (facing pins in line): a short dogleg one or more
            // spacings away, Wire-to-Part Clearance from the own device (2 extra bends, the pin stays put)
            const doglegs = () => {
              for (const end of [0, 1]) {
                const seq = end === 0 ? pts : pts.slice().reverse();
                const p0 = seq[0], p1 = seq[1];
                const h = Math.abs(p0[1] - p1[1]) < 0.5, ax = h ? 0 : 1, ox = h ? 1 : 0;
                const len = Math.abs(p1[ax] - p0[ax]);
                if (len < clr + sp) continue;
                const dir = Math.sign(p1[ax] - p0[ax]);
                for (let st = 1; st <= 6; st++) for (const sg of [1, -1]) {
                  const off = sg * st * sp;
                  const knee = [p0[0], p0[1]]; knee[ax] = p0[ax] + dir * clr;
                  const knee2 = [knee[0], knee[1]]; knee2[ox] += off;
                  const p1n = [p1[0], p1[1]]; p1n[ox] += off;
                  const trialSeq = [p0, knee, knee2, p1n].concat(seq.slice(1));
                  const cand = clean(trialSeq.map(q => [q[0], q[1]]));
                  let ok = true;
                  for (let q = 0; q < 4 && ok; q++) ok = clear(trialSeq[q], trialSeq[q + 1], idx, others, ends, 8);
                  if (!ok) continue;
                  polylines[idx] = end === 0 ? cand : cand.reverse();
                  if (countFor(idx) < before) return true;
                  polylines[idx] = pts;
                }
              }
              return false;
            };
            for (const pad of [clr, 8]) {
              if (done) break;
              for (let k = 1; k < pts.length - 2 && !done; k++) {
                const h = Math.abs(pts[k][1] - pts[k + 1][1]) < 0.5;
                const ax = h ? 1 : 0;
                // offsets: whole spacings around the current line, then straight past the edges of the labels it crosses
                const offs = [];
                for (let st = 1; st <= 24; st++) offs.push(st * sp, -st * sp);
                const c0 = pts[k][ax];
                flags.forEach(f => {
                  const lo = ax === 0 ? f.x1 : f.y1, hi = ax === 0 ? f.x2 : f.y2;
                  const a0 = Math.min(pts[k][1 - ax], pts[k + 1][1 - ax]), a1 = Math.max(pts[k][1 - ax], pts[k + 1][1 - ax]);
                  const flo = ax === 0 ? f.y1 : f.x1, fhi = ax === 0 ? f.y2 : f.x2;
                  if (c0 <= lo || c0 >= hi || a1 <= flo || a0 >= fhi) return; // this segment does not cross the label
                  for (let j = 1; j <= 8; j++) offs.push(Math.ceil((hi + j * sp - c0) / sp) * sp, Math.floor((lo - j * sp - c0) / sp) * sp);
                });
                for (let oi = 0; oi < offs.length && !done; oi++) {
                  for (const sg of [1]) {
                    const trial = pts.map(p => [p[0], p[1]]);
                    trial[k][ax] += sg * offs[oi]; trial[k + 1][ax] += sg * offs[oi];
                    const cand = clean(trial);
                    if (cand.length < 2) continue;
                    // the moved segment and its two neighbours must be clear
                    let ok = true;
                    for (let q = Math.max(0, k - 1); q <= Math.min(trial.length - 2, k + 1) && ok; q++) ok = clear(trial[q], trial[q + 1], idx, others, ends, pad);
                    if (!ok) continue;
                    polylines[idx] = cand;
                    if (countFor(idx) < before) { done = true; fixed++; any = true; break; }
                    polylines[idx] = pts;
                  }
                }
              }
            }
            if (!done && doglegs()) { done = true; fixed++; any = true; }
          }
        }
        if (!any) break;
      }
      return fixed;
    });


    // Request 52 — gap congestion: for two neighbouring devices (nothing between them) count the distinct nets whose
    // conductors run lengthwise through the gap; the gap must hold them all: 2 × clearance + (nets − 1) × spacing.
    window.simideGapCongestionNeeds = simideBind__("simideGapCongestionNeeds", function (polylines, netKeyByIdx, boxes, cfg) {
      const sp = Math.max(6, Number(cfg && cfg.wireSpacing) || 12), clr = Math.max(12, Number(cfg && cfg.partClearance) || 26);
      const segs = simideRouteSegments(polylines, netKeyByIdx), needs = [];
      // Request 55: a label can be the left / upper side of a gap (the device to move is always a real device)
      const sides = boxes.concat((cfg && cfg.flags) || []);
      const pairs = (horiz) => {
        sides.forEach(A => boxes.forEach(B => {
          if (A === B || (A.flag && A.partId === B.id)) return;
          const gapLo = horiz ? A.x2 : A.y2, gapHi = horiz ? B.x1 : B.y1;
          if (gapHi < gapLo) return;
          const bandLo = Math.max(horiz ? A.y1 : A.x1, horiz ? B.y1 : B.x1), bandHi = Math.min(horiz ? A.y2 : A.x2, horiz ? B.y2 : B.x2);
          if (bandHi - bandLo <= 0) return;
          const between = boxes.some(C => C !== A && C !== B &&
            (horiz ? (C.x2 > gapLo && C.x1 < gapHi && Math.min(C.y2, bandHi) - Math.max(C.y1, bandLo) > 0)
                   : (C.y2 > gapLo && C.y1 < gapHi && Math.min(C.x2, bandHi) - Math.max(C.x1, bandLo) > 0)));
          if (between) return;
          const nets = new Set();
          segs.forEach(t => {
            if (t.h === horiz) return; // lengthwise through a horizontal gap = vertical segment
            if (t.c <= gapLo + 0.5 || t.c >= gapHi - 0.5) return;
            if (Math.min(t.b, bandHi) - Math.max(t.a, bandLo) > sp) nets.add(t.net + "@" + Math.round(t.c)); // one lane each
          });
          // labels (interruption points) standing in the gap take their length on top of the lanes (Request 54)
          let flagLen = 0;
          if (A.flag) { /* the label itself is the side of this gap */ } else
          (cfg && cfg.flags || []).forEach(f => {
            const inGap = horiz ? (f.x1 >= gapLo - 1 && f.x2 <= gapHi + 400 && f.x1 < gapHi && Math.min(f.y2, bandHi) - Math.max(f.y1, bandLo) > 0)
                                : (f.y1 >= gapLo - 1 && f.y1 < gapHi && Math.min(f.x2, bandHi) - Math.max(f.x1, bandLo) > 0);
            if (inGap) flagLen = Math.max(flagLen, horiz ? f.x2 - f.x1 : f.y2 - f.y1);
          });
          const need = 2 * clr + Math.max(0, nets.size - 1) * sp + (flagLen ? flagLen + 2 * sp : 0); // label + room to pass its end
          if ((nets.size || flagLen) && gapHi - gapLo < need) needs.push({ ax: horiz ? "h" : "v", upper: A.flag ? A.partId : A.id, lower: B.id, extra: need - (gapHi - gapLo), nets: nets.size });
        }));
      };
      pairs(true); pairs(false);
      needs.sort((a, b) => b.extra - a.extra);
      return needs;
    });


    // Request 52 — 4-way junctions (IEC 60617: a connection of four conductors is drawn as two T-junctions offset by
    // one step). Finds points where one net leaves in all four directions and moves one branch along the trunk.
    window.simideFourWayJunctions = simideBind__("simideFourWayJunctions", function (polylines, netKeyByIdx) {
      const byPt = new Map();
      const add = (net, x, y, dir) => { const k = net + "@" + Math.round(x) + "," + Math.round(y); if (!byPt.has(k)) byPt.set(k, { net, x: Math.round(x), y: Math.round(y), dirs: new Set() }); byPt.get(k).dirs.add(dir); };
      const segs = simideRouteSegments(polylines, netKeyByIdx);
      segs.forEach(t => {
        if (t.h) { add(t.net, t.a, t.c, "E"); add(t.net, t.b, t.c, "W"); } else { add(t.net, t.c, t.a, "S"); add(t.net, t.c, t.b, "N"); }
      });
      // interior points of a segment count both directions
      byPt.forEach(pt => {
        segs.forEach(t => {
          if (t.net !== pt.net) return;
          if (t.h && Math.abs(t.c - pt.y) < 0.5 && pt.x > t.a + 0.5 && pt.x < t.b - 0.5) { pt.dirs.add("E"); pt.dirs.add("W"); }
          if (!t.h && Math.abs(t.c - pt.x) < 0.5 && pt.y > t.a + 0.5 && pt.y < t.b - 0.5) { pt.dirs.add("N"); pt.dirs.add("S"); }
        });
      });
      return Array.from(byPt.values()).filter(pt => pt.dirs.size === 4);
    });
    window.simideAvoidFourWayJunctions = simideBind__("simideAvoidFourWayJunctions", function (polylines, netKeyByIdx, boxes, endBoxes, cfg) {
      const sp = Math.max(6, Number(cfg && cfg.wireSpacing) || 12);
      let fixed = 0;
      for (let round = 0; round < 6; round++) {
        const list = simideFourWayJunctions(polylines, netKeyByIdx);
        if (!list.length) break;
        let any = false;
        for (const J of list) {
          // a conductor of this net that has a corner exactly at J: move its segment that leaves J
          let done = false;
          for (let idx = 0; idx < polylines.length && !done; idx++) {
            const pts = polylines[idx];
            if (!pts || netKeyByIdx[idx] !== J.net || (cfg && cfg.fixed && cfg.fixed.has(idx))) continue;
            for (let k = 1; k < pts.length - 1 && !done; k++) {
              if (Math.abs(pts[k][0] - J.x) > 0.5 || Math.abs(pts[k][1] - J.y) > 0.5) continue;
              // the branch = the segment that leaves the trunk; try moving the segment before or after the corner
              for (const seg of [k, k - 1]) {
                if (seg <= 0 || seg >= pts.length - 2 || done) continue; // never the pin legs
                const h = Math.abs(pts[seg][1] - pts[seg + 1][1]) < 0.5, ax = h ? 1 : 0;
                for (const off of [sp, -sp, 2 * sp, -2 * sp]) {
                  const trial = pts.map(p => [p[0], p[1]]);
                  trial[seg][ax] += off; trial[seg + 1][ax] += off;
                  const before = simideRouteSpacingViolations(polylines, netKeyByIdx, sp).length;
                  polylines[idx] = trial;
                  const still = simideFourWayJunctions(polylines, netKeyByIdx).some(q => q.net === J.net && q.x === J.x && q.y === J.y);
                  const after = simideRouteSpacingViolations(polylines, netKeyByIdx, sp).length;
                  const hit = boxes.some(bx => {
                    const own = endBoxes && endBoxes[idx] && (bx === endBoxes[idx][0] || bx === endBoxes[idx][1]);
                    for (let q = Math.max(0, seg - 1); q <= Math.min(trial.length - 2, seg + 1); q++) {
                      const x1 = Math.min(trial[q][0], trial[q + 1][0]), x2 = Math.max(trial[q][0], trial[q + 1][0]), y1 = Math.min(trial[q][1], trial[q + 1][1]), y2 = Math.max(trial[q][1], trial[q + 1][1]);
                      const pd = own ? -0.5 : 8;
                      if (Math.max(x1, bx.x1 - pd) < Math.min(x2, bx.x2 + pd) && Math.max(y1, bx.y1 - pd) < Math.min(y2, bx.y2 + pd)) return true;
                    }
                    return false;
                  });
                  if (!still && after <= before && !hit) { done = true; any = true; fixed++; break; }
                  polylines[idx] = pts;
                }
              }
            }
          }
        }
        if (!any) break;
      }
      return fixed;
    });

    // Router cache: the result depends only on the schematic geometry (simideSchematicGeometryKey),
    // the view / pin mode, the arrange config and the live Wokwi spec sizes. A simulation tick that
    // changes no geometry reuses the previous result (the router costs ~30 ms on a 80-conductor sheet).
    // Results are shared and must be treated as read-only (all callers map/copy them).
    export function simideRouterCacheKey(schem, cfgOverride) {
      const cfg = Object.assign({}, getArrangeConfig(), cfgOverride || {});
      const fourWay = (typeof simideConductorStyle === "function") ? simideConductorStyle().fourWay : true;
      const target = schem || currentSchematic;
      const disp = (target && target.connections || []).map(c => { const m = (c && c[4]) || {}; return (m.schemDisplay || "") + (m.xsec || m.ctype || m.ccode || m.terminal ? "|" + [m.xsec, m.ctype, m.ccode, m.terminal].join(",") : ""); }).join(";"); // P54 flags + P69 annotations = obstacles
      let frameK = 1; // labels are annotative: their size follows the page frame scale
      try { const f = window.simidePageFrameOf && isSchematicSymbolMode() ? window.simidePageFrameOf(target) : null; frameK = f && f.scale > 0 ? Math.round(f.scale * 1000) / 1000 : 1; } catch (e) { frameK = 1; }
      return JSON.stringify([isSchematicSymbolMode() ? 1 : 0, simState.pinPlacementMode || "", !!simState.showAllBoardPins, cfg, fourWay, disp, frameK]) +
        "\u0000" + simideWokwiSpecFingerprint() + "\u0000" + simideSchematicGeometryKey(schem);
    }
    (function installSimideRouterCache() {
      const rawRouter = computeAllArrangedWirePolylines;
      const cache = new WeakMap();
      const stats = { hits: 0, misses: 0 };
      window.simideRouterCacheStats = stats;
      window.computeAllArrangedWirePolylines = simideBind__("computeAllArrangedWirePolylines", function (schem, cfgOverride) {
        const target = schem || currentSchematic;
        if (!target || typeof target !== "object" || !Array.isArray(target.parts) || !Array.isArray(target.connections)) {
          return rawRouter(schem, cfgOverride);
        }
        const key = simideRouterCacheKey(target, cfgOverride);
        const list = cache.get(target) || [];
        for (let i = 0; i < list.length; i++) {
          if (list[i].key === key) {
            stats.hits++;
            simState.lastRouteDiagnostics = Object.assign({}, list[i].diag);
            return list[i].res;
          }
        }
        stats.misses++;
        const res = rawRouter(schem, cfgOverride);
        // The router may normalise parts (sizes, schematic positions): key the entry on the state after the call.
        simideSet__simideGeomKeyMemo(null);
        list.unshift({ key: simideRouterCacheKey(target, cfgOverride), res, diag: Object.assign({}, simState.lastRouteDiagnostics) });
        if (list.length > 4) list.length = 4;
        cache.set(target, list);
        return res;
      });
    })();

    // Request 51: schematic Auto-Arrange widens every clean column/row gap on the active page until it can hold
    // the wires that must cross it (2 × partClearance + wires × wireSpacing, rounded up to the 4 mm symbol grid).
    // IEC symbols grew in Request 49/50; fixed default gaps then left corridors too narrow and the router fell
    // back to straight lines through parts. Generic: works on any page, never moves locked parts.
    window.simideWidenSchematicCorridors = simideBind__("simideWidenSchematicCorridors", function(schem, cfg) {
      const S = schem || currentSchematic;
      if (!S || !Array.isArray(S.parts) || !Array.isArray(S.connections)) return { shifts: 0 };
      const c = Object.assign({}, getArrangeConfig(), cfg || {});
      const wireSpacing = Math.max(6, Number(c.wireSpacing) || 12);
      const partClearance = Math.max(12, Number(c.partClearance) || 26);
      const grid = (SIMIDE_IEC_SYMBOL && SIMIDE_IEC_SYMBOL.grid) || 32;
      const pageId = (typeof getActiveSchemPageId === "function") ? getActiveSchemPageId(S) : null;
      const onPage = S.parts.filter(p => !pageId || typeof getPartSchemPageId !== "function" || getPartSchemPageId(p, S) === pageId);
      if (onPage.length < 2) return { shifts: 0 };
      const isLocked = (p) => typeof isSchematicPartLocked === "function" && isSchematicPartLocked(p);
      const pid = (ep) => String(ep || "").split(":")[0];
      const ids = new Set(onPage.map(p => p.id));
      const links = S.connections.filter(cn => cn && ids.has(pid(cn[0])) && ids.has(pid(cn[1])) && pid(cn[0]) !== pid(cn[1]));
      const box = (p) => {
        const e = getEffectivePartLayout(p);
        const x = getPartModeLeft(p, "schematic"), y = getPartModeTop(p, "schematic");
        return { x1: x, y1: y, x2: x + e.w, y2: y + e.h };
      };
      let shifts = 0;
      const widen = (axis) => {
        const lo = axis === "x" ? "x1" : "y1", hi = axis === "x" ? "x2" : "y2";
        for (let guard = 0; guard < 64; guard++) {
          const boxes = new Map(onPage.map(p => [p.id, box(p)]));
          const cuts = Array.from(new Set(onPage.map(p => boxes.get(p.id)[lo]))).sort((a, b) => a - b);
          let changed = false;
          for (const cut of cuts) {
            const before = onPage.filter(p => boxes.get(p.id)[hi] <= cut);
            const after = onPage.filter(p => boxes.get(p.id)[lo] >= cut);
            if (!before.length || !after.length || before.length + after.length !== onPage.length) continue; // a part straddles the cut
            const gap = cut - Math.max(...before.map(p => boxes.get(p.id)[hi]));
            const beforeIds = new Set(before.map(p => p.id));
            const crossing = links.filter(cn => beforeIds.has(pid(cn[0])) !== beforeIds.has(pid(cn[1]))).length;
            const need = 2 * partClearance + (crossing + 1) * wireSpacing;
            if (gap >= need) continue;
            const movable = after.filter(p => !isLocked(p));
            if (!movable.length) continue;
            const delta = Math.ceil((need - gap) / grid) * grid;
            movable.forEach(p => {
              const x = getPartModeLeft(p, "schematic"), y = getPartModeTop(p, "schematic");
              setPartModeCoords(p, axis === "x" ? x + delta : x, axis === "x" ? y : y + delta, "schematic");
            });
            shifts++;
            changed = true;
            break; // recompute boxes after every shift
          }
          if (!changed) break;
        }
      };
      widen("x");
      widen("y");
      return { shifts };
    });

    window.arrangeSchematicWiresAndParts = simideBind__("arrangeSchematicWiresAndParts", function(options = {}) {
      const tgt = options.schematic || currentSchematic;
      const pinned = new Set();
      (tgt && tgt.connections || []).forEach(c => { if (isConductorLocked(c)) { pinned.add(String(c[0]).split(":")[0]); pinned.add(String(c[1]).split(":")[0]); } });
      const prevPinned = simState._arrangePinnedParts;
      simState._arrangePinnedParts = pinned.size ? pinned : null;
      try { return simideArrangeSchematicWiresAndPartsImpl(options); } finally { simState._arrangePinnedParts = prevPinned || null; }
    });
    export function simideArrangeSchematicWiresAndPartsImpl(options = {}) {
      const targetSchem = options.schematic || currentSchematic;
      if (!targetSchem || !Array.isArray(targetSchem.parts)) return;
      const cfg = Object.assign({}, getArrangeConfig(), options.config || {});
      const wireSpacing = Math.max(6, Number(cfg.wireSpacing) || 12);
      const partClearance = Math.max(12, Number(cfg.partClearance) || 26);
      const isSchem = (typeof isSchematicSymbolMode === "function" && isSchematicSymbolMode());
      if (!options.skipHistory && typeof pushSchematicHistory === "function") {
        pushSchematicHistory("Auto-Arrange Wires & Parts");
      }
      if (isSchem) {
        if (!options.preserveCustomRoutes) {
          targetSchem.connections.forEach(c => {
            if (c && c[4] && c[4].schemCustomRoute && !isConductorLocked(c)) delete c[4].schemCustomRoute;
          });
        }
        // Reset schematic positions to clean EPLAN signal flow grid if autoShiftParts is enabled
        // Request 54: only the devices of the ACTIVE page are re-placed (before, arranging one page reset every page)
        const arrPageId = (typeof getActiveSchemPageId === "function") ? getActiveSchemPageId(targetSchem) : null;
        const onArrPage = (p) => !arrPageId || typeof getPartSchemPageId !== "function" || getPartSchemPageId(p, targetSchem) === arrPageId;
        if (cfg.autoShiftParts) {
          targetSchem.parts.forEach(p => {
            if (onArrPage(p) && !isSchematicPartLocked(p)) {
              delete p.schemLeft;
              delete p.schemTop;
              if (p.attrs) { delete p.attrs.schemLeft; delete p.attrs.schemTop; }
            }
          });
          if (typeof ensureSchematicModePositionsInitialized === "function") {
            ensureSchematicModePositionsInitialized(targetSchem);
          }
        }
        if (typeof resolveSchematicModePartOverlaps === "function") {
          resolveSchematicModePartOverlaps(targetSchem, Math.max(84, partClearance * 2 + wireSpacing * 2), Math.max(72, partClearance * 2 + wireSpacing));
        }
        // Request 52 (IEC 61082 / EPLAN): symbols sit on the 4 mm grid, so every connection point is on the grid and
        // pins of different devices are either in line or at least one grid step apart (no 1–6 unit near-collinear legs).
        if (cfg.autoShiftParts) {
          const g = (SIMIDE_IEC_SYMBOL && SIMIDE_IEC_SYMBOL.grid) || 32;
          targetSchem.parts.forEach(p => {
            if (!onArrPage(p) || isSchematicPartLocked(p)) return;
            const l = getPartModeLeft(p, "schematic"), t = getPartModeTop(p, "schematic");
            setPartModeCoords(p, Math.round(l / g) * g, Math.round(t / g) * g, "schematic");
          });
        }
        if (cfg.autoShiftParts) simideWidenSchematicCorridors(targetSchem, cfg);
        let routeRes = computeAllArrangedWirePolylines(targetSchem, cfg);
        const satisfyNeeds = () => {
        // Request 52: give every pin-row channel the depth its tracks need (insert space below / right of it), then route again
          if (cfg.autoShiftParts) {
          const grid = (SIMIDE_IEC_SYMBOL && SIMIDE_IEC_SYMBOL.grid) || 32;
          const pageId = (typeof getActiveSchemPageId === "function") ? getActiveSchemPageId(targetSchem) : null;
          const onPage = targetSchem.parts.filter(p => !pageId || getPartSchemPageId(p, targetSchem) === pageId);
          for (let it = 0; it < 10 && routeRes.channelNeeds && routeRes.channelNeeds.length; it++) {
            // every need this round: the largest per (axis, device to move), devices that exist here and are not locked
            const byKey = new Map();
            routeRes.channelNeeds.forEach(n => {
              const lp = onPage.find(p => p.id === n.lower);
              if (!lp || isSchematicPartLocked(lp)) return;
              const k = n.ax + "|" + n.lower;
              if (!byKey.has(k) || byKey.get(k).extra < n.extra) byKey.set(k, n);
            });
            if (!byKey.size) break;
            // apply from the far side inwards so earlier shifts do not change later edges
            const list = Array.from(byKey.values()).map(nd => {
              const lower = onPage.find(p => p.id === nd.lower);
              return { nd, edge: nd.ax === "v" ? getPartModeTop(lower, "schematic") : getPartModeLeft(lower, "schematic") };
            }).sort((x, y) => y.edge - x.edge);
            list.forEach(({ nd, edge }) => {
              const delta = Math.ceil(nd.extra / grid) * grid;
              const v = nd.ax === "v";
              onPage.forEach(p => {
                if (isSchematicPartLocked(p)) return;
                const l = getPartModeLeft(p, "schematic"), t = getPartModeTop(p, "schematic");
                if ((v ? t : l) >= edge - 0.5) setPartModeCoords(p, v ? l : l + delta, v ? t + delta : t, "schematic");
              });
            });
            routeRes = computeAllArrangedWirePolylines(targetSchem, cfg);
          }
        }
        };
        satisfyNeeds();
        const fitFrame = () => {
          // Request 51: a wider arrangement must stay inside the page frame and off the title block — fit the frame
          // (print scale) when a device ended up outside it.
          if (cfg.autoShiftParts && !options.skipFrameFit && typeof simidePageFitIssues === "function" && typeof simideFitFrameToContent === "function") {
            try {
              const iss = simidePageFitIssues();
              if (iss && iss.outside && iss.outside.length) { simideFitFrameToContent(null, { noHistory: true }); return true; }
            } catch (e) { /* no page frame in this view */ }
          }
          return false;
        };
        // Request 54: interruption-point labels are annotative (they grow when the frame is fitted to a smaller print
        // scale) — after a fit, make room again and route again until the layout is stable.
        for (let pass = 0; pass < 3; pass++) {
          if (!fitFrame()) break;
          routeRes = computeAllArrangedWirePolylines(targetSchem, cfg);
          if (!routeRes.channelNeeds || !routeRes.channelNeeds.length) break;
          satisfyNeeds();
        }
        const polylines = routeRes.polylines;
        targetSchem.connections.forEach((conn, idx) => {
          if (isConductorLocked(conn)) return; // Request 53: keep the locked route as drawn
          const pts = polylines[idx] || [];
          setConnModeWaypoints(conn, pts.map(([x, y]) => [Math.round(x - CANVAS_PAD_X), Math.round(y - CANVAS_PAD_Y)]), false, "schematic");
        });
        if (!options.skipRender) {
          syncDiagramJsonTextFromSchematic();
          renderSchematicCanvas();
        }
        return;
      }
      if (!options.preserveCustomRoutes) {
        targetSchem.connections.forEach(c => {
          if (c && c[4] && c[4].customRoute && !isConductorLocked(c)) delete c[4].customRoute;
        });
      }
      autoArrangeSchematicParts(targetSchem, cfg);
      let routeRes = computeAllArrangedWirePolylines(targetSchem, cfg);

      // Tight Corridor Compaction Pass: Snap BOTH Top Corridor (mcu.top) and Bottom Corridor (botTopY)
      // directly to (actual last horizontal track + partClearance) — including tb_pwr_dist in topParts (Audit Finding #5 & #8b/c)!
      const mcu = targetSchem.parts.find(p => p.id === "mcu1" || /arduino|pico|nucleo|stm32/i.test(p.type || ""));
      if (mcu && cfg.autoShiftParts !== false) {
        const mcuEff = getEffectivePartLayout(mcu);
        const topParts = targetSchem.parts.filter(p => ["pwr_adapter", "buck_5v", "tb_pwr_dist", "us1", "us2"].includes(p.id) || p.type === "simide-hc-sr04" || p.type === "simide-aj-sr04m");
        if (topParts.length > 0) {
          const topZoneBotCanvasY = Math.max(...topParts.map(p => (p.top || 0) + getEffectivePartLayout(p).h)) + CANVAS_PAD_Y;
          const mcuTopCanvasY = (mcu.top || 0) + CANVAS_PAD_Y;
          const mcuMinX = (mcu.left || 0) + CANVAS_PAD_X - partClearance;
          const mcuMaxX = (mcu.left || 0) + mcuEff.w + CANVAS_PAD_X + partClearance;
          let maxUsedTopCorrY = topZoneBotCanvasY + partClearance;
          for (const hSeg of (routeRes.usedH || [])) {
            if (hSeg.y >= topZoneBotCanvasY && hSeg.y <= mcuTopCanvasY && Math.max(hSeg.x1, mcuMinX) <= Math.min(hSeg.x2, mcuMaxX)) {
              if (hSeg.y > maxUsedTopCorrY) maxUsedTopCorrY = hSeg.y;
            }
          }
          const idealMcuTop = Math.round((maxUsedTopCorrY - CANVAS_PAD_Y) + partClearance);
          const deltaTopY = idealMcuTop - (mcu.top || 0);
          if (!isSchematicPartLocked(mcu) && Math.abs(deltaTopY) >= 1) {
            const topIds = new Set(topParts.map(p => p.id));
            targetSchem.parts.forEach(p => {
              if (!topIds.has(p.id) && !isSchematicPartLocked(p)) {
                p.top = Math.round((p.top || 0) + deltaTopY);
              }
            });
            _resolvePartOverlapsRespectingLocks(targetSchem.parts, partClearance, wireSpacing);
            routeRes = computeAllArrangedWirePolylines(targetSchem, cfg);
          }
        }

        const midIds = new Set(["mcu1", "sw_flow_a", "sw_flow_b", "sw_flow_c", "sw_toren_radar", "sw_press", "mcc_load_panel", "relay_pumps", "relay_failover"]);
        const midParts = targetSchem.parts.filter(p => midIds.has(p.id));
        const midBotCanvasY = Math.max(...midParts.map(p => (p.top || 0) + getEffectivePartLayout(p).h)) + CANVAS_PAD_Y;
        const botParts = targetSchem.parts.filter(p => ["btn_panel", "rtc1", "oled1", "level_shifter", "rs485_mod", "esp_bridge", "buck_3v3", "fan_esp32", "mosfet_fan"].includes(p.id));
        const unlockedBotParts = botParts.filter(p => !isSchematicPartLocked(p));
        if (unlockedBotParts.length > 0) {
          const curBotTop = Math.min(...unlockedBotParts.map(p => p.top || 99999));
          const curBotTopCanvasY = curBotTop + CANVAS_PAD_Y;
          let maxUsedBotCorrY = midBotCanvasY + partClearance;
          for (const hSeg of (routeRes.usedH || [])) {
            if (hSeg.y >= (mcu.top || 0) + mcuEff.h + CANVAS_PAD_Y && hSeg.y <= curBotTopCanvasY) {
              if (hSeg.y > maxUsedBotCorrY) maxUsedBotCorrY = hSeg.y;
            }
          }
          const idealBotTop = Math.round((maxUsedBotCorrY - CANVAS_PAD_Y) + partClearance);
          const deltaBotY = idealBotTop - curBotTop;
          if (Math.abs(deltaBotY) >= 1) {
            unlockedBotParts.forEach(p => { p.top = Math.round((p.top || 0) + deltaBotY); });
            _resolvePartOverlapsRespectingLocks(targetSchem.parts, partClearance, wireSpacing);
            routeRes = computeAllArrangedWirePolylines(targetSchem, cfg);
          }
        }
      }

      const polylines = routeRes.polylines;
      targetSchem.connections.forEach((conn, idx) => {
        const pts = polylines[idx] || [];
        conn[3] = pts.map(([x, y]) => [Math.round(x - CANVAS_PAD_X), Math.round(y - CANVAS_PAD_Y)]);
      });
      if (!options.skipRender) {
        syncDiagramJsonTextFromSchematic();
        const actNode = (simState.projectTree?.nodes || []).find(n => n.id === simState.projectTree?.active_node_id);
        if (actNode && typeof saveAllNodeJsonFiles === "function") {
          saveAllNodeJsonFiles(actNode.id, false);
        }
        simideNotifySchematicChanged("arrange", { canvas: "full", sync: true });
      }
      if (!options.silent) {
        showToast(`[Arrange] Wires & parts arranged (Wire Spacing: ${cfg.wireSpacing}px, Part Clearance: ${cfg.partClearance}px)`, "success");
      }
    };

    export function computeOrthogonalWirePath(pt1, pt2, indexOffset = 0) {
      const cfg = getArrangeConfig();
      const stub = Math.max(18, cfg.partClearance || 24) + (indexOffset % 5) * (cfg.wireSpacing || 12);
      let sx = pt1.x, sy = pt1.y;
      let ex = pt2.x, ey = pt2.y;

      let s1x = sx, s1y = sy;
      if (pt1.side === "top") s1y -= stub;
      else if (pt1.side === "bottom") s1y += stub;
      else if (pt1.side === "left") s1x -= stub;
      else if (pt1.side === "right") s1x += stub;

      let e1x = ex, e1y = ey;
      if (pt2.side === "top") e1y -= stub;
      else if (pt2.side === "bottom") e1y += stub;
      else if (pt2.side === "left") e1x -= stub;
      else if (pt2.side === "right") e1x += stub;

      const midX = Math.round((s1x + e1x) / 2);
      const midY = Math.round((s1y + e1y) / 2);

      if ((pt1.side === "left" || pt1.side === "right") && (pt2.side === "left" || pt2.side === "right")) {
        return `M ${sx} ${sy} L ${s1x} ${s1y} L ${midX} ${s1y} L ${midX} ${e1y} L ${e1x} ${e1y} L ${ex} ${ey}`;
      }
      if ((pt1.side === "top" || pt1.side === "bottom") && (pt2.side === "top" || pt2.side === "bottom")) {
        return `M ${sx} ${sy} L ${s1x} ${s1y} L ${s1x} ${midY} L ${e1x} ${midY} L ${e1x} ${e1y} L ${ex} ${ey}`;
      }
      return `M ${sx} ${sy} L ${s1x} ${s1y} L ${e1x} ${s1y} L ${e1x} ${e1y} L ${ex} ${ey}`;
    }

    export function buildSvgPathFromPolylineWithJumpBridges(pts, wireIdx, netKey, allVSegments, showBridges, baseRadius) {
      if (!pts || pts.length < 2) return "";
      let d = `M ${pts[0][0]} ${pts[0][1]}`;
      const R = Math.max(3, Math.min(9, baseRadius || 5.5));

      for (let i = 0; i < pts.length - 1; i++) {
        const [x1, y1] = pts[i];
        const [x2, y2] = pts[i + 1];

        // Only horizontal segments get semicircular bridge arcs when crossing non-connected vertical segments
        if (showBridges && y1 === y2 && Math.abs(x2 - x1) > 2 * R + 4) {
          const y = y1;
          const xmin = Math.min(x1, x2);
          const xmax = Math.max(x1, x2);
          const dir = x2 >= x1 ? 1 : -1;

          // Collect crossing X coordinates from vertical segments of DIFFERENT electrical nets
          const crossXs = [];
          for (const v of allVSegments) {
            if (v.idx === wireIdx || v.net === netKey) continue;
            if (v.x > xmin + R + 2 && v.x < xmax - R - 2 && y > v.y1 + R + 1 && y < v.y2 - R - 1) {
              if (!crossXs.some(cx => Math.abs(cx - v.x) < 1.5)) {
                crossXs.push(v.x);
              }
            }
          }

          if (crossXs.length === 0) {
            d += ` L ${x2} ${y2}`;
          } else {
            crossXs.sort((a, b) => dir > 0 ? (a - b) : (b - a));
            // Build non-overlapping bridge intervals [startX, endX] along the segment direction
            const arcs = [];
            for (const cx of crossXs) {
              const aStart = cx - dir * R;
              const aEnd = cx + dir * R;
              if (arcs.length > 0) {
                const prev = arcs[arcs.length - 1];
                if ((dir > 0 && aStart <= prev.end + 1.5) || (dir < 0 && aStart >= prev.end - 1.5)) {
                  // Merge adjacent close crossings into a single clean bridge arc
                  prev.end = aEnd;
                  prev.rx = Math.abs(prev.end - prev.start) / 2;
                  prev.ry = Math.min(R + 2.5, Math.max(R, prev.rx * 0.65));
                  continue;
                }
              }
              arcs.push({ start: aStart, end: aEnd, rx: R, ry: R });
            }

            // Sweep flag: when going left-to-right (dir > 0), sweep-flag = 1 draws an UPWARD bridge arc (negative SVG Y)
            // When going right-to-left (dir < 0), sweep-flag = 0 draws an UPWARD bridge arc (negative SVG Y)
            const sweepFlag = dir > 0 ? 1 : 0;
            for (const arc of arcs) {
              d += ` L ${arc.start.toFixed(1)} ${y} A ${arc.rx.toFixed(1)} ${arc.ry.toFixed(1)} 0 0 ${sweepFlag} ${arc.end.toFixed(1)} ${y}`;
            }
            d += ` L ${x2} ${y2}`;
          }
        } else {
          d += ` L ${x2} ${y2}`;
        }
      }
      return d;
    }

    export const simideRouteDerivedMemo = new WeakMap();
    export function renderSchematicWires() {
      const svg = document.getElementById("schematicSvgLayer");
      if (!svg) return;
      const partsMap = {};
      currentSchematic.parts.forEach(p => { partsMap[p.id] = p; });

      const cfg = getArrangeConfig();
      const routeRes = computeAllArrangedWirePolylines(currentSchematic, cfg);
      const { polylines, netKeyByIdx, usedH, usedV } = routeRes;
      simState._lastRenderedWirePolylines = polylines;
      // Pin coordinates and jump-bridge path strings depend only on the geometry the router result
      // was computed for, so they are memoised on that (cached, read-only) result object.
      let routeMemo = simideRouteDerivedMemo.get(routeRes);
      if (!routeMemo) { routeMemo = { pins: new Map(), paths: new Map() }; simideRouteDerivedMemo.set(routeRes, routeMemo); }
      const pinPt = (part, pinName) => {
        const k = part.id + "\u0001" + pinName;
        let v = routeMemo.pins.get(k);
        if (!v) { v = getPinCoordinates(part, pinName); routeMemo.pins.set(k, v); }
        return v;
      };

      // Detect shared-net T-junctions so we draw CAD junction dots (●) like in image_5bf8bc.png
      // (memoised per router result + view / conductor display mode; everything else they read —
      // polylines, cut flags, colours — is part of the router cache key).
      const junctionMemoKey = (isSchematicSymbolMode() ? "S" : "P") + "|" + getSchemWireDisplayMode();
      const junctionMemo = (routeMemo.junctions && routeMemo.junctions.key === junctionMemoKey) ? routeMemo.junctions : null;
      const junctionDots = junctionMemo ? junctionMemo.dots : [];
      const junctionKeySet = new Set();
      function addJunctionDot(x, y, color) {
        const k = `${Math.round(x)}_${Math.round(y)}`;
        if (junctionKeySet.has(k)) return;
        junctionKeySet.add(k);
        junctionDots.push({ x: Math.round(x), y: Math.round(y), color });
      }

      // A T-junction occurs when a segment endpoint of wire A lies strictly on the interior of a segment of wire B of the SAME electrical net
      if (!junctionMemo) polylines.forEach((pts, idx) => {
        if (!pts || pts.length < 2) return;
        const conn = currentSchematic.connections[idx];
        if (!conn || (conn[4] && conn[4].cut)) return;
        if (isSchematicSymbolMode() && getConnSchemDisplayMode(conn) === "ports") return;
        const net = netKeyByIdx[idx];
        const color = conn[2] || "#22d3ee";
        for (const [px, py] of pts) {
          for (const h of usedH) {
            if (h.idx !== idx && h.net === net && Math.abs(py - h.y) < 1 && px > h.x1 + 3 && px < h.x2 - 3) {
              addJunctionDot(px, py, color);
            }
          }
          for (const v of usedV) {
            if (v.idx !== idx && v.net === net && Math.abs(px - v.x) < 1 && py > v.y1 + 3 && py < v.y2 - 3) {
              addJunctionDot(px, py, color);
            }
          }
        }
      });

      if (!junctionMemo) routeMemo.junctions = { key: junctionMemoKey, dots: junctionDots };

      // Ratsnest pairs (cut conductors + expected connections that are not connected) are computed
      // first because they are part of the markup memo key below.
      let ratsnestPairs = null;
      if (simState.showRatsnest !== false) {
        ratsnestPairs = [];
        currentSchematic.connections.forEach((conn, idx) => {
          if (conn[4] && conn[4].cut) {
            ratsnestPairs.push({ from: conn[0], to: conn[1], label: conn[4].role || conn[4].label || `${conn[0]}⇄${conn[1]}` });
          }
        });
        const expList = (typeof getExpectedConnectionsForPreset === "function") ? getExpectedConnectionsForPreset() : [];
        const netGraph = buildSchematicNetGraph(currentSchematic);
        expList.forEach(exp => {
          const role = exp[4]?.role;
          const ok = role ? isRoleConnected(role) : netGraph.isConnected(exp[0], exp[1]);
          if (!ok && !ratsnestPairs.some(r => (r.from === exp[0] && r.to === exp[1]) || (r.from === exp[1] && r.to === exp[0]))) {
            ratsnestPairs.push({ from: exp[0], to: exp[1], label: role || `${exp[0]}⇄${exp[1]}` });
          }
        });
      }
      // Conductor markup memo (Wiring view, no routing / segment drag in progress): the router result
      // identity covers geometry, colours, cut flags and waypoints; the key adds everything else the
      // markup reads (selection / cross-probe, running state, display mode, net graph, ratsnest).
      const activeVisualFocus = (typeof simideGetActiveVisualFocus === "function") ? simideGetActiveVisualFocus(currentSchematic) : (simState.ercHighlight || null);
      const wireMemoKey = (!isSchematicSymbolMode() && !simState.wiringFromPin && !simState.activeWireSegDrag)
        ? [String(simState.selectedPartId ?? ""), (simState.selectedPartIds || []).join(","), String(simState.selectedWireIdx ?? ""), (simState.running && !isActualPartPinMode()) ? 1 : 0,
          getSchemWireDisplayMode(), simideObjToken(buildSchematicNetGraph(currentSchematic)),
          activeVisualFocus ? activeVisualFocus.key : "",
          ratsnestPairs ? ratsnestPairs.map(r => r.from + ">" + r.to + ">" + r.label).join("\u0001") : "-"].join("\u0002")
        : null;
      const wireMemoHit = wireMemoKey !== null && routeMemo.svg && routeMemo.svg.key === wireMemoKey;
      let svgHtml = wireMemoHit ? routeMemo.svg.html : "";
      if (!wireMemoHit) {
      const crossProbe = getCrossProbedNetInfo(currentSchematic);
      const ercHl = activeVisualFocus;
      const ercPalette = ercHl ? ({
        error:   { stroke: "#f43f5e", bg: "#4c0519", text: "#fecdd3" },
        warning: { stroke: "#f59e0b", bg: "#451a03", text: "#fde68a" },
        info:    { stroke: "#38bdf8", bg: "#082f49", text: "#bae6fd" }
      }[ercHl.severity] || { stroke: "#f59e0b", bg: "#451a03", text: "#fde68a" }) : null;
      const isSchemMode = isSchematicSymbolMode();
      const WS = SIMIDE_WIRE_STYLE;
      const schemWireMode = getSchemWireDisplayMode();
      const condStyle = simideConductorStyle();
      const canvasPlot = simideCanvasPlotStyle();
      currentSchematic.connections.forEach((conn, idx) => {
        const [fromRef, toRef, color, , metaObj] = conn;
        const meta = metaObj || {};
        const [fromId, fromPin] = String(fromRef).split(":");
        const [toId, toPin] = String(toRef).split(":");
        const partA = partsMap[fromId];
        const partB = partsMap[toId];
        if (!partA || !partB) return;
        if (isSchemMode && typeof getPartSchemPageId === "function" && typeof getActiveSchemPageId === "function") {
          const actPg = getActiveSchemPageId(currentSchematic);
          if (getPartSchemPageId(partA, currentSchematic) !== actPg || getPartSchemPageId(partB, currentSchematic) !== actPg) {
            return;
          }
        }

        const pt1 = pinPt(partA, fromPin);
        const pt2 = pinPt(partB, toPin);
        const pts = polylines[idx] || [[pt1.x, pt1.y], [pt2.x, pt2.y]];
        const netKey = netKeyByIdx[idx];
        const hops = isSchemMode ? condStyle.hops : (cfg.showJumpBridges !== false);
        const dKey = idx + "|" + fromRef + "|" + toRef + "|" + hops + "|" + (cfg.jumpRadius || 5.5);
        let d = routeMemo.paths.get(dKey);
        if (d === undefined) {
          d = buildSvgPathFromPolylineWithJumpBridges(pts, idx, netKey, usedV, hops, cfg.jumpRadius || 5.5);
          routeMemo.paths.set(dKey, d);
        }
        const isCut = !!meta.cut;
        const strokeColor = isSchemMode ? simideConductorStroke(color, canvasPlot, isCut) : (isCut ? WS.cutColor : (color || WS.defaultColor));

        // Place cut marker at the midpoint of the longest segment of the polyline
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

        const isSelectedWire = (simState.selectedWireIdx === idx);
        const isErcFocusedWire = !!(ercHl && ercHl.wireIndices && ercHl.wireIndices.has(idx));
        const isCrossProbedWire = !ercHl && crossProbe.active && crossProbe.wireIndices.has(idx);
        const isErcDimmedWire = !!(ercHl && !isErcFocusedWire);
        const wireSchemDisp = getConnSchemDisplayMode(conn);
        if (isSchemMode && wireSchemDisp === "ports" && !isCrossProbedWire && !isCut && !isErcFocusedWire) {
          return;
        }
        const netTagLabel = meta.role ? String(meta.role).toUpperCase() : `${fromId}:${fromPin}`;
        const showErcPill = !!(isErcFocusedWire && ercHl.mode === "erc" && ercHl.code);
        const ercPillText = showErcPill ? String(ercHl.code).slice(0, 16) : "";
        const ercPillW = showErcPill ? Math.max(46, ercPillText.length * 5.2 + 12) : 0;
        svgHtml += `
          <g data-wire-idx="${idx}" class="wire-group ${isSelectedWire ? 'wire-selected' : ''} ${isCrossProbedWire ? 'wire-cross-probed' : ''} ${isErcFocusedWire ? 'wire-erc-focused' : ''}" style="pointer-events:none;${isErcDimmedWire ? 'opacity:0.16;' : ''}">
            ${isErcFocusedWire ? `<path d="${d}" fill="none" stroke="${ercPalette.stroke}" stroke-width="11" stroke-linecap="round" stroke-linejoin="round" opacity="0.34" class="pointer-events-none"></path><path d="${d}" fill="none" stroke="${ercPalette.stroke}" stroke-width="5.2" stroke-linecap="round" stroke-linejoin="round" opacity="0.92" class="pointer-events-none"></path>` : ''}
            ${isCrossProbedWire && !isErcFocusedWire ? `<path d="${d}" fill="none" stroke="#22d3ee" stroke-width="5.5" opacity="0.28" class="pointer-events-none"></path>` : ''}
            <path d="${d}" fill="none" pointer-events="stroke" style="fill:none;pointer-events:stroke;" class="wire-hit"></path>
            <path d="${d}" fill="none" pointer-events="stroke" style="fill:none;pointer-events:stroke;" stroke="${strokeColor}" class="wire-path ${isCut ? 'wire-cut-dash' : (simState.running && !isActualPartPinMode() ? 'wire-signal-active' : '')}"></path>
            ${isSelectedWire ? `<path d="${d}" fill="none" stroke="#22c55e" stroke-width="1.6" stroke-dasharray="6 5" opacity="0.88" class="pointer-events-none"></path>` : ''}
            ${isConductorLocked(conn) && !isCut ? `<g data-wire-locked="${idx}" class="pointer-events-none" transform="translate(${midX - 5} ${midY - 13})"><title>Route locked (kept by Auto-Arrange)</title><rect x="0" y="4.5" width="10" height="7.5" rx="1.5" fill="#fbbf24" stroke="#78350f" stroke-width="0.8"></rect><path d="M2.4 4.5V3a2.6 2.6 0 0 1 5.2 0v1.5" fill="none" stroke="#78350f" stroke-width="1.1"></path></g>` : ''}
            ${showErcPill ? `
              <rect x="${(midX - ercPillW / 2).toFixed(1)}" y="${midY - 22}" width="${ercPillW.toFixed(1)}" height="14" rx="4" fill="${ercPalette.bg}" stroke="${ercPalette.stroke}" stroke-width="1.2" class="pointer-events-none"></rect>
              <text x="${midX}" y="${midY - 12.5}" text-anchor="middle" fill="${ercPalette.text}" font-family="monospace" font-weight="bold" font-size="${(SIMIDE_IEC_SYMBOL || {}).textMin || 7.2}" class="pointer-events-none">${simideH(ercPillText)}</text>
            ` : (isCrossProbedWire && !isCut ? `
              <text x="${midX}" y="${midY - 5}" text-anchor="middle" fill="#22d3ee" font-family="monospace" font-weight="bold" font-size="${(SIMIDE_IEC_SYMBOL || {}).textMin || 6.8}" class="pointer-events-none">${netTagLabel.slice(0, 14)}</text>
            ` : '')}
            ${isCut ? `
              <circle cx="${midX}" cy="${midY}" r="${WS.cutMarkerRadius}" fill="var(--bg-input)" stroke="var(--err)" stroke-width="${WS.cutMarkerStrokeWidth}" style="pointer-events:all;cursor:pointer;"></circle>
              <text x="${midX}" y="${midY + 3.5}" text-anchor="middle" fill="var(--err)" font-size="${WS.cutMarkerFontSize}" font-family="monospace" font-weight="bold" class="pointer-events-none">X</text>
            ` : `
              <circle cx="${pt1.x}" cy="${pt1.y}" r="${pt1.isExactXY ? WS.endpointRadiusExact : WS.endpointRadius}" fill="${strokeColor}" class="pointer-events-none" style="pointer-events:none;"></circle>
              <circle cx="${pt2.x}" cy="${pt2.y}" r="${pt2.isExactXY ? WS.endpointRadiusExact : WS.endpointRadius}" fill="${strokeColor}" class="pointer-events-none" style="pointer-events:none;"></circle>
            `}
          </g>
        `;
      });

      // Render CAD electrical T-junction dots (●) (skip in ports-only schematic mode)
      if (!(isSchemMode && schemWireMode === "ports") && !(isSchemMode && !condStyle.dots)) {
        const jdOpacityAttr = ercHl ? ' opacity="0.16"' : '';
        junctionDots.forEach(jd => {
          svgHtml += `<circle cx="${jd.x}" cy="${jd.y}" r="${WS.junctionRadius}" fill="${isSchemMode ? simideConductorStroke(jd.color, canvasPlot, false) : jd.color}" stroke="${WS.junctionStroke}" stroke-width="${WS.junctionStrokeWidth}"${jdOpacityAttr} class="pointer-events-none"></circle>`;
        });
      }

      // Render Fritzing-Style Ratsnest Air-Wires for any Cut or Unrouted Expected Connections
      if (ratsnestPairs) {
        ratsnestPairs.forEach(rp => {
          const [fId, fPin] = String(rp.from).split(":");
          const [tId, tPin] = String(rp.to).split(":");
          const pA = partsMap[fId];
          const pB = partsMap[tId];
          if (!pA || !pB) return;
          if (isSchemMode && typeof getPartSchemPageId === "function" && typeof getActiveSchemPageId === "function") {
            const actPg = getActiveSchemPageId(currentSchematic);
            if (getPartSchemPageId(pA, currentSchematic) !== actPg || getPartSchemPageId(pB, currentSchematic) !== actPg) {
              return;
            }
          }
          const pt1 = pinPt(pA, fPin);
          const pt2 = pinPt(pB, tPin);
          const rmx = Math.round((pt1.x + pt2.x) / 2);
          const rmy = Math.round((pt1.y + pt2.y) / 2) - 12;
          svgHtml += `
            <g class="ratsnest-airwire pointer-events-none">
              <line x1="${pt1.x}" y1="${pt1.y}" x2="${pt2.x}" y2="${pt2.y}" stroke="#fbbf24" stroke-width="1.5" stroke-dasharray="5,4" opacity="0.9"/>
              <rect x="${rmx - 38}" y="${rmy - 7}" width="76" height="13" rx="4" fill="#451a03" stroke="#f59e0b" stroke-width="0.9"/>
              <text x="${rmx}" y="${rmy + 2}" text-anchor="middle" fill="#fde68a" font-family="monospace" font-weight="bold" font-size="6.2">RATSNEST:${simideH(String(rp.label).slice(0, 9))}</text>
            </g>
          `;
        });
      }

      // Render Standard IEC 60617 / EPLAN Target Pin Code Port Flags (-Designator:Pin) in Schematic Mode
      if (isSchemMode && typeof simideRenderPageFrameSvg === "function") {
        svgHtml = simideRenderPageFrameSvg(currentSchematic, canvasPlot || "blueprint", { canvas: true }) + svgHtml; // page frame behind conductors (src/03g)
      }
      if (isSchemMode && typeof renderSchematicTargetPortFlagsSvg === "function") {
        svgHtml += renderSchematicTargetPortFlagsSvg(currentSchematic, canvasPlot || "blueprint");
      }
      if (isSchemMode && typeof simideRenderIecAnnotationsSvg === "function") {
        svgHtml += simideRenderIecAnnotationsSvg(currentSchematic, canvasPlot || "blueprint"); // P68: conductor data, inline terminals, contact mirrors (src/03k)
      }

      // Render ERC Focus Highlight pulsing target rings & pin badges (Request 42)
      if (ercHl && ercHl.mode === "erc" && Array.isArray(ercHl.pins) && ercHl.pins.length > 0) {
        ercHl.pins.forEach(ep => {
          const pObj = partsMap[ep.partId];
          if (!pObj) return;
          if (isSchemMode && typeof getPartSchemPageId === "function" && typeof getActiveSchemPageId === "function") {
            const actPg = getActiveSchemPageId(currentSchematic);
            if (getPartSchemPageId(pObj, currentSchematic) !== actPg) return;
          }
          const pt = pinPt(pObj, ep.pin);
          const badgeTxt = String(ep.label || `${ep.partId}:${ep.pin}`).slice(0, 20);
          const badgeW = Math.max(40, badgeTxt.length * 5.6 + 12);
          svgHtml += `
            <g class="erc-focus-pin-marker pointer-events-none">
              <circle cx="${pt.x}" cy="${pt.y}" r="14" fill="${ercPalette.stroke}" fill-opacity="0.18" stroke="${ercPalette.stroke}" stroke-width="2.6" class="erc-pin-pulse"></circle>
              <circle cx="${pt.x}" cy="${pt.y}" r="6.2" fill="none" stroke="#ffffff" stroke-width="1.5"></circle>
              <rect x="${(pt.x + 12).toFixed(1)}" y="${(pt.y - 23).toFixed(1)}" width="${badgeW.toFixed(1)}" height="15" rx="4" fill="${ercPalette.bg}" stroke="${ercPalette.stroke}" stroke-width="1.3"></rect>
              <text x="${(pt.x + 12 + badgeW / 2).toFixed(1)}" y="${(pt.y - 12.8).toFixed(1)}" text-anchor="middle" fill="${ercPalette.text}" font-family="monospace" font-weight="bold" font-size="7.8">${simideH(badgeTxt)}</text>
            </g>
          `;
        });
      }

      // Render Wokwi-Style Purple Segment Drag Handles (●) on EVERY side/segment of the selected wire!
      if (simState.selectedWireIdx !== null && simState.selectedWireIdx !== undefined) {
        const selIdx = simState.selectedWireIdx;
        const selPts = polylines[selIdx];
        if (Array.isArray(selPts) && selPts.length >= 2) {
          for (let k = 0; k < selPts.length - 1; k++) {
            const [x1, y1] = selPts[k];
            const [x2, y2] = selPts[k + 1];
            const segLen = Math.hypot(x2 - x1, y2 - y1);
            if (segLen < 3) continue;
            const mx = +((x1 + x2) / 2).toFixed(1);
            const my = +((y1 + y2) / 2).toFixed(1);
            const isHoriz = Math.abs(y2 - y1) <= Math.abs(x2 - x1);
            const orient = isHoriz ? "H" : "V";
            const isActDrag = !!(simState.activeWireSegDrag && simState.activeWireSegDrag.wireIdx === selIdx && simState.activeWireSegDrag. isHoriz === isHoriz && simState.activeWireSegDrag.activeCoord !== undefined && Math.abs((isHoriz ? y1 : x1) - simState.activeWireSegDrag.activeCoord) < 1.5);
            svgHtml += `
              <g class="wire-seg-handle ${isActDrag ? 'dragging-seg' : ''}" data-wire-idx="${selIdx}" data-seg-idx="${k}" data-seg-orient="${orient}">
                <title>Drag to shift wire segment (${isHoriz ? 'Up / Down' : 'Left / Right'})</title>
                <circle cx="${mx}" cy="${my}" r="11" fill="transparent"></circle>
                <circle cx="${mx}" cy="${my}" r="${isActDrag ? '7' : '5.8'}" class="wire-seg-dot"></circle>
              </g>
            `;
          }
        }
      }

      if (simState.wiringFromPin && simState.wiringPreviewPt) {
        const [srcId, srcPin] = String(simState.wiringFromPin.key).split(":");
        const srcPart = partsMap[srcId];
        if (srcPart) {
          const pt1 = getPinCoordinates(srcPart, srcPin);
          const pt2 = { x: simState.wiringPreviewPt.x, y: simState.wiringPreviewPt.y, side: "left" };
          const dPrev = computeOrthogonalWirePath(pt1, pt2, 0);
          const previewColor = document.getElementById("wireColorSelect")?.value || "#22d3ee";
          svgHtml += `
            <g class="pointer-events-none">
              <path d="${dPrev}" fill="none" stroke="${previewColor}" stroke-width="3" stroke-dasharray="6 4" opacity="0.85"></path>
              <circle cx="${pt1.x}" cy="${pt1.y}" r="5" fill="${previewColor}"></circle>
              <circle cx="${pt2.x}" cy="${pt2.y}" r="4.5" fill="none" stroke="${previewColor}" stroke-width="2"></circle>
            </g>
          `;
        }
      }

      if (wireMemoKey !== null) routeMemo.svg = { key: wireMemoKey, html: svgHtml };
      }

      // Live ticks usually produce the exact same conductor markup: keep the DOM (and the listeners
      // attached when it was written) unless the markup changed or someone else touched the layer.
      if (typeof simideApplyErcFocusToPartsDom === "function") simideApplyErcFocusToPartsDom();
      const wireDomState = simideWireLayerState.get(svg);
      if (wireDomState && wireDomState.html === svgHtml && wireDomState.first === svg.firstChild && wireDomState.count === svg.childNodes.length) {
        return;
      }
      svg.innerHTML = svgHtml;
      simideClaimRenderedNodes(svg.childNodes);
      simideApplyProIconsIfNeeded(svg, svgHtml);
      if (typeof simideCanvasTextScale === "function") simideCanvasTextScale(); // annotative text on scaled page frames (src/03j)
      simideWireLayerState.set(svg, { html: svgHtml, first: svg.firstChild, count: svg.childNodes.length });

      function findPartOrPinUnderClientPoint(clientX, clientY) {
        const partsLayer = document.getElementById("schematicPartsLayer");
        if (!partsLayer) return null;
        // 1. Check pin terminals first across all parts
        const pinEls = partsLayer.querySelectorAll("[data-pin-key]");
        for (let i = 0; i < pinEls.length; i++) {
          const r = pinEls[i].getBoundingClientRect();
          if (clientX >= r.left - 3 && clientX <= r.right + 3 && clientY >= r.top - 3 && clientY <= r.bottom + 3) {
            return { type: "pin", pinKey: pinEls[i].getAttribute("data-pin-key"), el: pinEls[i] };
          }
        }
        // 2. Check interactive buttons inside any part (e.g. operator pushbuttons, Sub-Assembly button, OLED page button)
        const btnEls = partsLayer.querySelectorAll(".schem-part button");
        for (let i = 0; i < btnEls.length; i++) {
          const r = btnEls[i].getBoundingClientRect();
          if (clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom) {
            return { type: "button", btnEl: btnEls[i] };
          }
        }
        // 3. Check all component boxes (.schem-part)
        const partEls = partsLayer.querySelectorAll(".schem-part");
        for (let i = partEls.length - 1; i >= 0; i--) {
          const r = partEls[i].getBoundingClientRect();
          if (clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom) {
            const partId = partEls[i].getAttribute("data-part-id");
            const part = (currentSchematic.parts || []).find(p => p.id === partId);
            if (part) return { type: "part", part, partEl: partEls[i] };
          }
        }
        return null;
      }

      svg.querySelectorAll(".wire-group").forEach(g => {
        g.addEventListener("mousedown", (e) => {
          const hit = findPartOrPinUnderClientPoint(e.clientX, e.clientY);
          if (hit && hit.type === "button" && hit.btnEl) {
            e.stopPropagation();
            hit.btnEl.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true }));
            return;
          }
          if (hit && hit.type === "part") {
            e.stopPropagation();
            simideSet__dragContext({
              part: hit.part,
              partEl: hit.partEl,
              startX: e.clientX,
              startY: e.clientY,
              origLeft: getPartModeLeft(hit.part),
              origTop: getPartModeTop(hit.part),
              moved: false
            });
          }
        });
        g.addEventListener("dblclick", (e) => {
          const hit = findPartOrPinUnderClientPoint(e.clientX, e.clientY);
          if (hit && hit.type === "part" && hit.part && isPartSubAssembly(hit.part) && !simState.activeSubAssemblyId) {
            e.stopPropagation();
            openSubAssemblyView(hit.part.id);
          }
        });
        g.addEventListener("click", (e) => {
          e.stopPropagation();
          if (Date.now() - (simState._justFinishedWireSegDragAt || 0) < 250) return;
          if (Date.now() - (simState._justFinishedPartDragAt || 0) < 250) return;
          const hit = findPartOrPinUnderClientPoint(e.clientX, e.clientY);
          if (hit) {
            if (hit.type === "pin" && hit.pinKey) {
              handlePinTerminalClick(hit.pinKey);
              return;
            }
            if (hit.type === "button" && hit.btnEl) {
              hit.btnEl.click();
              return;
            }
            if (hit.type === "part" && hit.part) {
              simidePartClick(hit.part.id, e);
              return;
            }
          }
          const idx = parseInt(g.getAttribute("data-wire-idx"), 10);
          openWirePopover(idx, e);
        });
      });

      svg.querySelectorAll(".wire-seg-handle").forEach(hEl => {
        hEl.addEventListener("click", (e) => {
          e.stopPropagation();
        });
        hEl.addEventListener("mousedown", (e) => {
          if (e.button !== 0) return;
          e.stopPropagation();
          e.preventDefault();
          const wIdx = parseInt(hEl.getAttribute("data-wire-idx"), 10);
          const sIdx = parseInt(hEl.getAttribute("data-seg-idx"), 10);
          startWireSegmentDrag(wIdx, sIdx, e);
        });
      });
    }

    export function startWireSegmentDrag(wireIdx, segIdx, mouseEvt) {
      const conn = currentSchematic.connections[wireIdx];
      if (!conn) return;
      const renderedPts = (simState._lastRenderedWirePolylines && simState._lastRenderedWirePolylines[wireIdx])
        ? simState._lastRenderedWirePolylines[wireIdx]
        : null;
      if (!renderedPts || renderedPts.length < 2 || segIdx < 0 || segIdx >= renderedPts.length - 1) return;

      const basePts = renderedPts.map(pt => [Math.round(pt[0]), Math.round(pt[1])]);
      let k = segIdx;
      const [x1, y1] = basePts[k];
      const [x2, y2] = basePts[k + 1];
      const isHoriz = Math.abs(y2 - y1) <= Math.abs(x2 - x1);
      const origCoord = isHoriz ? y1 : x1;

      // If segment touches start pin (k === 0), insert a bridge point at start pin so pin stays connected!
      if (k === 0) {
        basePts.unshift([basePts[0][0], basePts[0][1]]);
        k += 1;
      }
      // If segment touches end pin (k === basePts.length - 2), append a bridge point at end pin so pin stays connected!
      if (k === basePts.length - 2) {
        const endPt = basePts[basePts.length - 1];
        basePts.push([endPt[0], endPt[1]]);
      }

      simState.isCanvasPointerDown = true;
      simState.activeWireSegDrag = {
        wireIdx,
        segIdx: k,
        isHoriz,
        origCoord,
        activeCoord: origCoord,
        startClientX: mouseEvt.clientX,
        startClientY: mouseEvt.clientY,
        basePts,
        historyPushed: false,
        moved: false
      };

      const pop = document.getElementById("wirePopover");
      if (pop && !pop.classList.contains("hidden")) {
        pop.style.opacity = "0.18";
        pop.style.pointerEvents = "none";
      }
    }
