import "./02b_wokwi_offline_svgs.js";
import { createDefaultSchematic, currentSchematic, getRootMainSchematic, isInternalSubRoleConnected, simState } from "./02_boards_and_subassembly_presets.js";
import { getEffectivePartLayout, getPartSchemPageId, getSchemPageNumber } from "./02d_schematic_pages_and_part_specs.js";
import { WIRE_ROLE_IMPACT, analyzeUniversalInoAndPyForWire, buildRoleDynamicImpact, extractLiveInoAndDashboardMeta, parseAndCompileInoInBrowser } from "./02e_ino_parser_and_wire_roles.js";
import { resolveWokwiElementTag } from "./03b_canvas_part_renderers.js";
import { renderSchematicWires } from "./03c_canvas_wire_router.js";
import { WOKWI_DIRECT_NATURAL_SIZES, _liveWokwiSpecCache, getPartModeLeft, getPartModeTop, resolveCanonicalPinForPart, resolveWokwiPinFromPinInfo } from "./02c_wokwi_pin_catalog_and_layout.js";
import { isSchematicSymbolMode } from "./03e_canvas_erc_crossprobe.js";
import { renderSchematicCanvas } from "./03b4_part_render_api_and_live_canvas.js";
import { simideEscapeAttr, simideEscapeHtml } from "./00_simide_core_utils.js";
import { SimIdeProIcons, renderActiveCadLayout } from "./06_cad_paper_layout_and_custom_parts.js";
import { simideDisplayPageNumber } from "./03h_schematic_tree.js";
// FND-A2 M2 step C: names this module publishes on window, also exported (tools/refactor/promote_window_names.js)
export let SIMIDE_WIRE_STYLE, simideNotifySchematicChanged, simideRequestPaperRefresh;
function simideBind__(name, value) {
  switch (name) {
    case "SIMIDE_WIRE_STYLE":
      SIMIDE_WIRE_STYLE = value;
      break;
    case "simideNotifySchematicChanged":
      simideNotifySchematicChanged = value;
      break;
    case "simideRequestPaperRefresh":
      simideRequestPaperRefresh = value;
      break;
  }
  return value;
}
Object.assign(window, { simideH, simideA, simideJsArg, simideObjToken, simideGeometryPartView, simideSchematicGeometryKey, simideWokwiSpecFingerprint, simideConnectivitySig, simideDefaultPresetConnections, simideRafThrottle, simideClaimRenderedNodes, simideApplyProIconsIfNeeded, showToast, copyTextSafe, fallbackCopy, appendSerialLog, simideExpectedConnectionsKey, getExpectedConnectionsForPreset, simideComputeExpectedConnectionsForPreset, buildSchematicNetGraph, simideBuildDesignNetGraph, simideBuildSchematicNetGraphUncached, isPinPairConnected, getDynamicWireImpactForConnection, isRoleConnected, isActualPartPinMode, isMcuBoardPart, getPinPadInset, getConnModeWaypoints, hasConnModeCustomRoute, setConnModeWaypoints, getPinCoordinates, getIecDesignatorForPart, simideLocalDesignatorForPart, simideSubAssemblyParentOfPage, simideSubAssemblyParentTag, simideSubAssemblyXrefText, simideNormalizeDeviceTag, simideIecLetterForType, simideDeviceTagPages, simideFindPageOfPart, simideComputeDeviceTagMap, simideDeviceTagMap, simideEnforceIecDeviceTag, simideSetPartDeviceTag, simideAutoDesignatorForPart });
Object.defineProperties(window, {
  SIMIDE_LIVE_ATTR_KEYS: { configurable: true, get: () => SIMIDE_LIVE_ATTR_KEYS, set: (v) => simideWindowValue("SIMIDE_LIVE_ATTR_KEYS", v) },
  SIMIDE_GEOMETRY_SKIP_TOP_KEYS: { configurable: true, get: () => SIMIDE_GEOMETRY_SKIP_TOP_KEYS, set: (v) => simideWindowValue("SIMIDE_GEOMETRY_SKIP_TOP_KEYS", v) },
  simideObjTokenMap: { configurable: true, get: () => simideObjTokenMap, set: (v) => simideWindowValue("simideObjTokenMap", v) },
  simideObjTokenSeq: { configurable: true, get: () => simideObjTokenSeq, set: (v) => { simideObjTokenSeq = v; } },
  simideGeomKeyMemo: { configurable: true, get: () => simideGeomKeyMemo, set: (v) => { simideGeomKeyMemo = v; } },
  simideDefaultPresetConnCache: { configurable: true, get: () => simideDefaultPresetConnCache, set: (v) => simideWindowValue("simideDefaultPresetConnCache", v) },
  simideWireLayerState: { configurable: true, get: () => simideWireLayerState, set: (v) => simideWindowValue("simideWireLayerState", v) },
  simideExpectedConnCache: { configurable: true, get: () => simideExpectedConnCache, set: (v) => { simideExpectedConnCache = v; } },
  simideNetGraphCache: { configurable: true, get: () => simideNetGraphCache, set: (v) => simideWindowValue("simideNetGraphCache", v) },
  CANVAS_PAD_X: { configurable: true, get: () => CANVAS_PAD_X, set: (v) => simideWindowValue("CANVAS_PAD_X", v) },
  CANVAS_PAD_Y: { configurable: true, get: () => CANVAS_PAD_Y, set: (v) => simideWindowValue("CANVAS_PAD_Y", v) },
  simideDeviceTagCache: { configurable: true, get: () => simideDeviceTagCache, set: (v) => simideWindowValue("simideDeviceTagCache", v) },
});
// SimIDE Studio v3.0 — Module 03 (core): shared render contracts, render caches, connectivity engine, canvas geometry
// ------------------------------------------------------------------------------------------------------------------
// Module 03 is split into classic scripts that share globals and load in this order (see simide_studio_modular.html):
//   03  core (this file)   03b part renderers + Model canvas render   03c auto-arrange, wire router, conductors
//   03d canvas interaction, component / wire popovers, .ino auto-generate   03e Check run (ERC), cross-probe, view toolbar
//   03f design export (BOM / KiCad / SPICE) + design Check run rules (ERC-CON/PWR/DRC/TAG)
// Main globals: simideH / simideA / simideJsArg, window.SIMIDE_WIRE_STYLE, window.simideNotifySchematicChanged,
//   window.simideRequestPaperRefresh, window.SIMIDE_ERC_RULES, simideRafThrottle, simideSchematicGeometryKey,
//   simideConnectivitySig, showToast / appendSerialLog, getExpectedConnectionsForPreset (cached),
//   buildSchematicNetGraph (cached), simideBuildDesignNetGraph (exports / design checks), isRoleConnected, CANVAS_PAD_X / CANVAS_PAD_Y, getPinCoordinates,
//   getIecDesignatorForPart.
// Depends on: src/00 (escaping, simideScopeSvgIds), src/02 (simState, currentSchematic, createDefaultSchematic,
//   getRootMainSchematic, getEffectivePartLayout, WOKWI_NATIVE_PIN_INFO). Other 03* / 04-06 functions are used at
//   runtime only (never while this file loads).
    // ========================================================================
    // 0. SHARED RENDER CONTRACTS (used by canvas 03, Paper Layout 06 and PDF 06)
    //    - simideH / simideA / simideJsArg : escaping for innerHTML text, attributes, inline JS args
    //    - window.SIMIDE_WIRE_STYLE         : single wire / pin style table (canvas look is the reference)
    //    - window.simideRequestPaperRefresh : rAF-coalesced Paper Layout refresh after model edits
    //    - window.SIMIDE_ERC_RULES          : pluggable Check run rules, executed by computeLiveErcSummary
    // ========================================================================
    export function simideH(value) {
      if (typeof simideEscapeHtml === "function") return simideEscapeHtml(value);
      if (value === null || value === undefined) return "";
      return String(value).replace(/[&<>"'`]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;", "`": "&#96;" }[ch]));
    }
    export function simideA(value) {
      return (typeof simideEscapeAttr === "function") ? simideEscapeAttr(value) : simideH(value);
    }
    // Inline handler argument: JSON string literal, then attribute-escaped (safe inside onclick="...").
    export function simideJsArg(value) {
      return simideA(JSON.stringify(value === null || value === undefined ? "" : String(value)));
    }

    window.SIMIDE_WIRE_STYLE = simideBind__("SIMIDE_WIRE_STYLE", Object.freeze({
      strokeWidth: 3.2,            // conductor stroke (canvas .wire-path)
      hoverStrokeWidth: 5.2,
      hitStrokeWidth: 14,
      linecap: "round",
      linejoin: "round",
      defaultColor: "#22d3ee",
      cutColor: "#f43f5e",
      cutDash: "5 6",              // opened conductor dash + opacity
      cutOpacity: 0.78,
      cutMarkerRadius: 9,
      cutMarkerStrokeWidth: 1.8,
      cutMarkerFill: "#0f172a",
      cutMarkerFontSize: 10,
      signalDash: "8 4",
      endpointRadius: 3.2,         // dot where a conductor lands on a connection point
      endpointRadiusExact: 2.0,
      junctionRadius: 3.8,         // T-junction dot
      junctionStroke: "#090d16",
      junctionStrokeWidth: 0.9,
      pinRadius: 5.5,              // .pin-terminal (11 px, border-box)
      pinRadiusDirect: 4.5,        // .pin-terminal.pin-wokwi-direct (9 px, hover only)
      pinStrokeWidth: 2,
      pinFill: "#0f172a",
      pinStroke: "#94a3b8",
      pinCutFill: "#f43f5e",
      pinCutStroke: "#fecdd3",
      pinLabelFontSize: 8.5,
      pinLabelCompactFontSize: 6.8,
      pinLabelPadX: 3.5,
      pinLabelCompactPadX: 2,
      pinLabelLineHeight: 1.2,
      pinLabelCompactLineHeight: 1.1,
      pinLabelRadius: 3,
      pinLabelFill: "rgba(9, 13, 22, 0.90)",
      pinLabelStroke: "rgba(51, 65, 85, 0.75)",
      pinLabelColor: "#cbd5e1"
    }));
    (function syncSimideWireStyleCssVars() {
      try {
        const ws = SIMIDE_WIRE_STYLE;
        const st = document.documentElement.style;
        st.setProperty("--simide-wire-stroke-width", String(ws.strokeWidth));
        st.setProperty("--simide-wire-hover-stroke-width", String(ws.hoverStrokeWidth));
        st.setProperty("--simide-wire-hit-stroke-width", String(ws.hitStrokeWidth));
        st.setProperty("--simide-wire-cut-dash", ws.cutDash);
        st.setProperty("--simide-wire-cut-opacity", String(ws.cutOpacity));
        st.setProperty("--simide-wire-signal-dash", ws.signalDash);
        st.setProperty("--simide-pin-size", `${ws.pinRadius * 2}px`);
        st.setProperty("--simide-pin-direct-size", `${ws.pinRadiusDirect * 2}px`);
        st.setProperty("--simide-pin-border", `${ws.pinStrokeWidth}px`);
      } catch (e) { /* non-browser test harness */ }
    })();

    // Paper Layout refresh: real state is simState.canvasSpaceMode ("model" | "paper"), set by
    // switchCanvasSpaceMode (06). Calls are coalesced into one renderActiveCadLayout per frame;
    // a timeout fallback keeps it working while the tab is in the background (rAF paused).
    (function () {
      let pending = false;
      window.simideRequestPaperRefresh = simideBind__("simideRequestPaperRefresh", function (reason = "") {
        if (typeof simState === "undefined" || !simState) return false;
        if (simState.canvasSpaceMode !== "paper") {
          simState._paperRefreshDirty = true;
          return false;
        }
        simState._paperRefreshLastReason = String(reason || "");
        if (pending) return true;
        pending = true;
        const run = () => {
          if (!pending) return;
          pending = false;
          if (simState.canvasSpaceMode === "paper" && typeof renderActiveCadLayout === "function") {
            simState._paperRefreshDirty = false;
            renderActiveCadLayout();
          }
        };
        if (typeof requestAnimationFrame === "function") requestAnimationFrame(run);
        setTimeout(run, 120);
        return true;
      });

      // Single entry point after any model edit (arrange, conductor drag / colour / display, pin mode,
      // part edits): re-renders the Model canvas and, when Paper Space is active, the Paper Layout.
      // opts.canvas: "full" (default) | "wires" | false. opts.sync: render the canvas now (callers that
      // read the canvas DOM right after); otherwise canvas + paper are coalesced into the next frame.
      let pendingCanvas = null;
      let canvasScheduled = false;
      function flushCanvas() {
        if (!canvasScheduled) return;
        canvasScheduled = false;
        const mode = pendingCanvas;
        pendingCanvas = null;
        if (mode === "wires") renderSchematicWires();
        else if (mode) renderSchematicCanvas();
      }
      window.simideNotifySchematicChanged = simideBind__("simideNotifySchematicChanged", function (reason = "", opts = {}) {
        const mode = (opts.canvas === undefined) ? "full" : opts.canvas;
        if (mode) {
          if (opts.sync) {
            if (mode === "wires") renderSchematicWires();
            else renderSchematicCanvas();
          } else {
            pendingCanvas = (pendingCanvas === "full" || mode === "full") ? "full" : "wires";
            if (!canvasScheduled) {
              canvasScheduled = true;
              if (typeof requestAnimationFrame === "function") requestAnimationFrame(flushCanvas);
              setTimeout(flushCanvas, 120);
            }
          }
        }
        const paperScheduled = simideRequestPaperRefresh(reason);
        return { reason: String(reason || ""), canvas: mode || false, sync: !!opts.sync, paper: paperScheduled };
      });
    })();

    // Check run (ERC) rule registry. Contract for rule authors (e.g. src/04 firmware-vs-diagram):
    //   window.SIMIDE_ERC_RULES.push(function myRule(ctx) { return [ { severity, code, text, deviceTag?, pin? } ]; });
    //   ctx = { schematic, netGraph, activeNode, simNode, isRoot }; severity: "error" | "warning" | "info".
    //   Rules run synchronously on every Check run / toolbar refresh: keep them cheap and side-effect free.
    if (!Array.isArray(window.SIMIDE_ERC_RULES)) window.SIMIDE_ERC_RULES = [];

    // ========================================================================
    // 0B. SCHEMATIC REVISION KEYS + RENDER CACHES (performance)
    //    Caches are keyed by content signatures, never by "someone remembered to bump a counter":
    //    - geometry key  : parts (minus sub_schematic and live simulation attrs) + conductors +
    //                      page fields -> wire router cache (computeAllArrangedWirePolylines)
    //    - connectivity  : endpoints, cut flags and the few attrs that change connectivity
    //                      (pressed, values, coilEnergized, bus groups) -> net graph cache
    //    - expected list : ERC mode, preset, root part ids, baseline / firmware identities
    //    Live simulation attrs (LED lit, readings, relay coil...) never invalidate geometry; they are
    //    picked up per part by the live canvas patcher (simideRenderLiveCanvas).
    // ========================================================================
    export const SIMIDE_LIVE_ATTR_KEYS = new Set([
      "value", "values", "lit", "pwmBrightness", "angle", "active", "running", "busActive", "hasSignal",
      "pressed", "coilEnergized", "regOk", "temperature", "humidity", "red", "green", "blue", "activeColor",
      "raw24", "liveText", "liveLine1", "liveLine2", "liveLine3", "liveLine4", "litBars", "lastKey", "lastCode",
      "keyActive", "echoUs", "distanceCm", "distance", "waterLevelCm"
    ]);
    export const SIMIDE_GEOMETRY_SKIP_TOP_KEYS = new Set(["parts", "connections", "layouts", "layouts_file", "active_layout_id", "node_manifest", "author", "editor", "version"]);
    export const simideObjTokenMap = new WeakMap();
    export let simideObjTokenSeq = 0;
    export function simideObjToken(obj) {
      if (!obj || (typeof obj !== "object" && typeof obj !== "function")) return "-";
      let t = simideObjTokenMap.get(obj);
      if (!t) { t = "o" + (++simideObjTokenSeq); simideObjTokenMap.set(obj, t); }
      return t;
    }
    export function simideGeometryPartView(p) {
      if (!p || typeof p !== "object") return p;
      const out = {};
      for (const k in p) {
        if (k === "sub_schematic") continue;
        if (k === "attrs" && p.attrs && typeof p.attrs === "object") {
          const a = {};
          for (const ak in p.attrs) if (!SIMIDE_LIVE_ATTR_KEYS.has(ak)) a[ak] = p.attrs[ak];
          out.attrs = a;
        } else {
          out[k] = p[k];
        }
      }
      return out;
    }
    // One synchronous render pass may ask for the same key twice (structure check + router);
    // simideRenderLiveCanvas sets this memo for the duration of the pass only.
    export let simideGeomKeyMemo = null;
    export function simideSchematicGeometryKey(schem) {
      if (!schem || typeof schem !== "object") return "";
      if (simideGeomKeyMemo && simideGeomKeyMemo.schem === schem) return simideGeomKeyMemo.key;
      try {
        const top = {};
        for (const k in schem) if (!SIMIDE_GEOMETRY_SKIP_TOP_KEYS.has(k)) top[k] = schem[k];
        const parts = Array.isArray(schem.parts) ? schem.parts.map(simideGeometryPartView) : [];
        return JSON.stringify([simideObjToken(schem), top, parts, schem.connections || []]);
      } catch (e) {
        // Not serialisable (should not happen): never reuse a cache entry for it.
        return "!uncacheable:" + (++simideObjTokenSeq);
      }
    }
    window.simideSchematicGeometryKey = simideSchematicGeometryKey;
    export function simideWokwiSpecFingerprint() {
      let s = "";
      const live = _liveWokwiSpecCache;
      if (live) for (const k in live) { const v = live[k] || {}; s += k + ":" + v.w + "x" + v.h + ":" + (Array.isArray(v.pins) ? v.pins.length : 0) + ";"; }
      const nat = WOKWI_DIRECT_NATURAL_SIZES;
      if (nat) for (const k in nat) { const v = nat[k] || {}; s += k + "=" + v.w + "x" + v.h + ";"; }
      return s;
    }
    // Everything buildSchematicNetGraph reads (keep in sync when that function learns a new input).
    export function simideConnectivitySig(schem) {
      if (!schem) return "";
      let s = "";
      const parts = schem.parts || [];
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        if (!p) { s += "\u0002"; continue; }
        const a = p.attrs || {};
        s += p.id + "\u0001" + (p.type || "") + "\u0001" + (a.sensorModel || "") + "\u0001" + (a.busMode || "") + "\u0001" + (a.busGroups || "") +
          "\u0001" + (a.unified8Ch || "") + "\u0001" + (a.channels || "") + "\u0001" + (a.pressed || "") + "\u0001" + (a.values || "") + "\u0001" + (a.coilEnergized || "");
        if (p.type === "part-terminal-block" && Array.isArray(p.pins)) {
          for (let j = 0; j < p.pins.length; j++) { const pin = p.pins[j] || {}; s += "\u0003" + pin.name + "/" + pin.side + "/" + pin.offset; }
        }
        s += "\u0002";
      }
      const conns = schem.connections || [];
      for (let i = 0; i < conns.length; i++) {
        const c = conns[i] || [];
        s += c[0] + "\u0001" + c[1] + "\u0001" + ((c[4] && c[4].cut) ? 1 : 0) + "\u0002";
      }
      return s;
    }
    window.simideConnectivitySig = simideConnectivitySig;

    // createDefaultSchematic() is pure per preset: build its conductor list once.
    export const simideDefaultPresetConnCache = new Map();
    export function simideDefaultPresetConnections(preset) {
      const key = String(preset || "mega1");
      let conns = simideDefaultPresetConnCache.get(key);
      if (!conns) {
        conns = createDefaultSchematic(key).connections || [];
        simideDefaultPresetConnCache.set(key, conns);
      }
      return conns;
    }

    // Coalesce a burst of calls (slider "input" events) into one call per animation frame.
    // The latest arguments win. flush() runs a pending call now, cancel() drops it.
    // A timeout fallback keeps it working while the tab is hidden (rAF paused).
    export function simideRafThrottle(fn) {
      let scheduled = false, lastArgs = null, lastThis = null;
      const run = () => {
        if (!scheduled) return;
        scheduled = false;
        const args = lastArgs || [];
        lastArgs = null;
        fn.apply(lastThis, args);
      };
      const throttled = function () {
        lastArgs = Array.prototype.slice.call(arguments);
        lastThis = this;
        if (scheduled) return;
        scheduled = true;
        if (typeof requestAnimationFrame === "function") requestAnimationFrame(run);
        setTimeout(run, 120);
      };
      throttled.flush = run;
      throttled.cancel = () => { scheduled = false; lastArgs = null; };
      return throttled;
    }
    window.simideRafThrottle = simideRafThrottle;

    // Icon normaliser hand-off (SimIdeProIcons, src/06). The Model canvas and the Paper viewports
    // apply it themselves, only to markup that contains a colour emoji / brand text, and claim the
    // nodes they insert so the page-wide MutationObserver does not re-scan ~20k canvas nodes per render.
    export function simideClaimRenderedNodes(nodes) {
      const pi = SimIdeProIcons;
      if (pi && typeof pi.claim === "function") pi.claim(nodes);
    }
    export function simideApplyProIconsIfNeeded(rootEl, markup) {
      const pi = SimIdeProIcons;
      if (!rootEl || !pi || typeof pi.run !== "function" || typeof pi.needsFix !== "function") return false;
      if (!pi.needsFix(markup)) return false;
      pi.run(rootEl);
      return true;
    }
    window.simideApplyProIconsIfNeeded = simideApplyProIconsIfNeeded;
    window.simideClaimRenderedNodes = simideClaimRenderedNodes;
    export const simideWireLayerState = new WeakMap();

    // ========================================================================
    // 4. HELPER TOAST, CLIPBOARD & SERIAL LOG (Sandbox-safe)
    // ========================================================================
    function showToast__base(msg, type = "info") {
      const area = document.getElementById("toastArea");
      if (!area) return;
      const el = document.createElement("div");
      const colors = {
        info: "bg-slate-900 border-cyan-500/50 text-cyan-200",
        success: "bg-slate-900 border-emerald-500/50 text-emerald-200",
        warn: "bg-slate-900 border-amber-500/50 text-amber-200",
        error: "bg-slate-900 border-rose-500/50 text-rose-200"
      };
      el.className = `px-3.5 py-2 rounded-xl border shadow-xl text-xs font-medium transition-all duration-300 ${colors[type] || colors.info}`;
      el.textContent = msg;
      area.appendChild(el);
      setTimeout(() => {
        el.style.opacity = "0";
        setTimeout(() => el.remove(), 300);
      }, 3200);
    }

    export function copyTextSafe(text, label) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => {
          showToast(`[OK] Copied ${label} to clipboard`, "success");
        }).catch(() => fallbackCopy(text, label));
      } else {
        fallbackCopy(text, label);
      }
    }

    export function fallbackCopy(text, label) {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand("copy");
        showToast(`[OK] Copied ${label} to clipboard`, "success");
      } catch (e) {
        showToast(`Failed to copy ${label}`, "error");
      }
      ta.remove();
    }

    function appendSerialLog__base(tag, text, color = "text-slate-300") {
      const box = document.getElementById("serialMonitorOutput");
      if (!box) return;
      const now = new Date();
      const ts = now.toTimeString().split(" ")[0] + "." + String(now.getMilliseconds()).padStart(3, "0");
      const line = document.createElement("div");
      line.className = `leading-relaxed ${color}`;
      line.innerHTML = `<span class="text-slate-500">[${ts}]</span> <span class="font-semibold text-cyan-400">[${tag}]</span> ${text.replace(/</g, "&lt;")}`;
      box.appendChild(line);
      while (box.children.length > 80) {
        box.removeChild(box.firstChild);
      }
      box.scrollTop = box.scrollHeight;
    }

    // ========================================================================
    // 5. NETLIST QUERY & CIRCUIT VERIFICATION ENGINE (ERC)
    // ========================================================================
    // Cached per input identity (ERC mode, preset, root part ids, baseline / firmware objects): the
    // simulation tick asks for this list hundreds of times. Callers treat the result as read-only
    // (they JSON-clone before inserting a conductor), exactly like the dynamic-mode array before.
    export let simideExpectedConnCache = null;
    export function simideExpectedConnectionsKey() {
      const mode = simState.ercMode || "hybrid";
      const preset = simState.activePreset === "mega2" ? "mega2" : "mega1";
      const rootSchem = (typeof getRootMainSchematic === "function") ? getRootMainSchematic() : currentSchematic;
      const base = simState.snapshotBaseline;
      const dyn = simState.dynamicInoConnections;
      let fwKey = "";
      if (mode === "dynamic") {
        const fwObj = simState.firmwareFiles && simState.firmwareFiles[preset === "mega2" ? "mega2_ino" : "mega1_ino"];
        fwKey = simideObjToken(fwObj) + ":" + (fwObj && fwObj.code ? String(fwObj.code).length : 0);
      }
      const rootParts = (rootSchem && rootSchem.parts) || [];
      let idsKey = "";
      for (let i = 0; i < rootParts.length; i++) idsKey += (rootParts[i] && rootParts[i].id) + "\u0001";
      return mode + "|" + preset + "|" + idsKey + "|" + simideObjToken(base) + ":" + simideObjToken(base && base.connections) + ":" +
        ((base && Array.isArray(base.connections)) ? base.connections.length : -1) + "|" + simideObjToken(dyn) + ":" + (Array.isArray(dyn) ? dyn.length : -1) + "|" + fwKey;
    }
    export function getExpectedConnectionsForPreset() {
      const key = simideExpectedConnectionsKey();
      if (simideExpectedConnCache && simideExpectedConnCache.key === key) return simideExpectedConnCache.list;
      const list = simideComputeExpectedConnectionsForPreset();
      // Dynamic mode may parse the firmware and replace simState.dynamicInoConnections: key on the state after the call.
      simideExpectedConnCache = { key: simideExpectedConnectionsKey(), list };
      return list;
    }

    export function simideComputeExpectedConnectionsForPreset() {
      const mode = simState.ercMode || "hybrid";
      const defaultConns = simideDefaultPresetConnections(simState.activePreset === "mega2" ? "mega2" : "mega1");
      const rootSchem = (typeof getRootMainSchematic === "function") ? getRootMainSchematic() : currentSchematic;
      const validPartIds = new Set(((rootSchem && rootSchem.parts) || []).map(p => p.id));
      // P121 (universal): the example presets' "expected wiring" only describes the example projects; a schematic
      // generated from the project's own .ino (mcu attrs.generatedFromIno) is checked by the design rules instead.
      if (((rootSchem && rootSchem.parts) || []).some(p => p && p.attrs && p.attrs.generatedFromIno)) return [];

      // Combine canonical default connections with any custom-component non-custom roles in snapshotBaseline
      // so deleting a wire and reloading the page NEVER erases expected roles like us2_gnd or us1_gnd!
      const baseConns = [];
      const seenRoles = new Set();
      defaultConns.forEach(dc => {
        const pA = String(dc[0] || "").split(":")[0];
        const pB = String(dc[1] || "").split(":")[0];
        if (validPartIds.size === 0 || (validPartIds.has(pA) && validPartIds.has(pB))) {
          baseConns.push(JSON.parse(JSON.stringify(dc)));
          if (dc[4]?.role) seenRoles.add(dc[4].role);
        }
      });
      if (simState.snapshotBaseline && Array.isArray(simState.snapshotBaseline.connections)) {
        simState.snapshotBaseline.connections.forEach(sc => {
          const role = sc[4]?.role;
          if (!role || role === "custom" || seenRoles.has(role)) return;
          const pA = String(sc[0] || "").split(":")[0];
          const pB = String(sc[1] || "").split(":")[0];
          if (validPartIds.size === 0 || (validPartIds.has(pA) && validPartIds.has(pB))) {
            baseConns.push(JSON.parse(JSON.stringify(sc)));
            seenRoles.add(role);
          }
        });
      }
      const snapConns = baseConns;

      if (mode === "snapshot") {
        return snapConns;
      }
      if (mode === "dynamic") {
        if (simState.dynamicInoConnections && simState.dynamicInoConnections.length > 0) {
          return simState.dynamicInoConnections;
        }
        const activeKey = simState.activePreset === "mega2" ? "mega2_ino" : "mega1_ino";
        const fwObj = simState.firmwareFiles[activeKey];
        if (fwObj && fwObj.code) {
          const rep = parseAndCompileInoInBrowser(fwObj.filename, fwObj.board_id, fwObj.code);
          simState.dynamicInoConnections = rep.dynamic_expected_connections || [];
          if (simState.dynamicInoConnections.length > 0) return simState.dynamicInoConnections;
        }
        return snapConns;
      }
      // Hybrid Mode: combine Snapshot baseline with Dynamic .ino pin overrides
      const merged = JSON.parse(JSON.stringify(snapConns));

      if (simState.dynamicInoConnections && simState.dynamicInoConnections.length > 0) {
        simState.dynamicInoConnections.forEach(dc => {
          const role = dc[4]?.role;
          if (!role) return;
          // Normalize legacy mega1:/mega2: prefixes to mcu1:
          const normFrom = String(dc[0] || "").replace(/^mega[12]:/i, "mcu1:");
          const normTo = String(dc[1] || "").replace(/^mega[12]:/i, "mcu1:");
          const mcuEndpoint = normFrom.startsWith("mcu1:") ? normFrom : (normTo.startsWith("mcu1:") ? normTo : normFrom);

          const idx = merged.findIndex(mc => mc[4]?.role && mc[4].role === role);
          if (idx >= 0) {
            if (String(merged[idx][0] || "").startsWith("mcu1:")) {
              merged[idx][0] = mcuEndpoint;
            } else if (String(merged[idx][1] || "").startsWith("mcu1:")) {
              merged[idx][1] = mcuEndpoint;
            }
            if (dc[4]?.label) merged[idx][4].label = dc[4].label;
          } else {
            // Only add a new dynamic net if both component IDs actually exist on the main schematic!
            const pA = normFrom.split(":")[0];
            const pB = normTo.split(":")[0];
            if (validPartIds.has(pA) && validPartIds.has(pB)) {
              const copyDc = JSON.parse(JSON.stringify(dc));
              copyDc[0] = normFrom;
              copyDc[1] = normTo;
              merged.push(copyDc);
            }
          }
        });
      }
      return merged;
    }

    // Transitive Electrical Net Connectivity (Union-Find)
    // Supports multi-drop daisy chains (e.g. mcu1:GND -> us1:GND -> us2:GND) and shared board rails (GND, 5V, 3.3V)
    // The graph is immutable once built, so it is cached per schematic object and reused while
    // simideConnectivitySig(schem) is unchanged (what-if graphs with an override cut state are never cached).
    export const simideNetGraphCache = new WeakMap();
    export function buildSchematicNetGraph(schemObj = null, overrideWireIdx = -1, overrideCutState = null) {
      const rootSchem = schemObj || getRootMainSchematic() || currentSchematic;
      if (typeof overrideCutState === "boolean" || !rootSchem || typeof rootSchem !== "object") {
        return simideBuildSchematicNetGraphUncached(rootSchem, overrideWireIdx, overrideCutState);
      }
      const sig = simideConnectivitySig(rootSchem);
      const hit = simideNetGraphCache.get(rootSchem);
      if (hit && hit.sig === sig) return hit.graph;
      const graph = simideBuildSchematicNetGraphUncached(rootSchem, -1, null);
      simideNetGraphCache.set(rootSchem, { sig, graph });
      return graph;
    }

    // Design topology (exports, design Check run rules): every conductor counts, opened ("cut") conductors
    // included, and switch / pushbutton / relay contacts are left open whatever their live state.
    export function simideBuildDesignNetGraph(schemObj = null) {
      const rootSchem = schemObj || getRootMainSchematic() || currentSchematic;
      return simideBuildSchematicNetGraphUncached(rootSchem, -1, null, { designTopology: true });
    }
    window.simideBuildDesignNetGraph = simideBuildDesignNetGraph;

    export function simideBuildSchematicNetGraphUncached(rootSchem, overrideWireIdx = -1, overrideCutState = null, graphOpts = null) {
      const designTopology = !!(graphOpts && graphOpts.designTopology);
      // Device ids that only exist as aliases of another device on this page (legacy names kept by old
      // conductors), e.g. relay_failover:* on the unified 8-channel relay module.
      const aliasDeviceIds = new Set();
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

      // Unite internal board power/ground rail aliases so any GND pin connects to any other GND pin
      const parts = rootSchem?.parts || [];
      parts.forEach(p => {
        const pid = p.id;
        const gndAliases = ["GND", "GND_IN", "GND_L", "GND_R", "GND_B", "GND_1", "GND_2", "GND_3", "GND_4"];
        const pwr5VAliases = ["5V", "5V_R", "5V_B", "VIN_5V", "VOUT_5V", "VCC"];
        const pwr3V3Aliases = ["3.3V", "3V3"];
        if (pid === "buck_5v" || p.type === "part-dcdc-stepdown" || p.type === "part-dc-dc-stepdown") {
          ufUnion(`${pid}:VIN_PLUS`, `${pid}:IN+`); ufUnion(`${pid}:VIN_PLUS`, `${pid}:VIN+`);
          ufUnion(`${pid}:VIN_GND`, `${pid}:IN-`);  ufUnion(`${pid}:VIN_GND`, `${pid}:VIN-`);
          ufUnion(`${pid}:VOUT_5V`, `${pid}:OUT+`); ufUnion(`${pid}:VOUT_5V`, `${pid}:VOUT+`);
          ufUnion(`${pid}:VOUT_GND`, `${pid}:OUT-`); ufUnion(`${pid}:VOUT_GND`, `${pid}:VOUT-`);
          ufUnion(`${pid}:VIN_GND`, `${pid}:VOUT_GND`);
        }
        if (pid === "level_shifter" || p.type === "part-logic-level-shifter") {
          ufUnion(`${pid}:HV_TX`, `${pid}:HV1`);
          ufUnion(`${pid}:HV_RX`, `${pid}:HV2`);
          ufUnion(`${pid}:HV_5V`, `${pid}:HV`);
          ufUnion(`${pid}:LV_DI`, `${pid}:LV1`);
          ufUnion(`${pid}:LV_RO`, `${pid}:LV2`);
          ufUnion(`${pid}:LV_3V3`, `${pid}:LV`);
          ufUnion(`${pid}:GND`, `${pid}:GND_LV`);
        }
        if (pid === "rs485_mod" || p.type === "part-rs485-transceiver" || p.type === "part-rs485-max485") {
          ufUnion(`${pid}:DI_IN`, `${pid}:TXD`); ufUnion(`${pid}:DI_IN`, `${pid}:DI`);
          ufUnion(`${pid}:RO_OUT`, `${pid}:RXD`); ufUnion(`${pid}:RO_OUT`, `${pid}:RO`);
          ufUnion(`${pid}:BUS_A`, `${pid}:A+`);   ufUnion(`${pid}:BUS_A`, `${pid}:A`); ufUnion(`${pid}:BUS_A`, `${pid}:A_POS`);
          ufUnion(`${pid}:BUS_B`, `${pid}:B-`);   ufUnion(`${pid}:BUS_B`, `${pid}:B`); ufUnion(`${pid}:BUS_B`, `${pid}:B_NEG`);
          ufUnion(`${pid}:GND`, `${pid}:GND_TTL`);
        }
        if (pid === "esp_bridge" || String(p.type || "").includes("esp32-c3") || String(p.type || "").includes("supermini")) {
          ufUnion(`${pid}:4`, `${pid}:RX4`); ufUnion(`${pid}:4`, `${pid}:IO4`); ufUnion(`${pid}:4`, `${pid}:GPIO4`); ufUnion(`${pid}:4`, `${pid}:RX_A`);
          ufUnion(`${pid}:3`, `${pid}:TX3`); ufUnion(`${pid}:3`, `${pid}:IO3`); ufUnion(`${pid}:3`, `${pid}:GPIO3`); ufUnion(`${pid}:3`, `${pid}:TX_B`);
        }
        for (let i = 1; i < gndAliases.length; i++) ufUnion(`${pid}:${gndAliases[0]}`, `${pid}:${gndAliases[i]}`);
        for (let i = 1; i < pwr5VAliases.length; i++) ufUnion(`${pid}:${pwr5VAliases[0]}`, `${pid}:${pwr5VAliases[i]}`);
        for (let i = 1; i < pwr3V3Aliases.length; i++) ufUnion(`${pid}:${pwr3V3Aliases[0]}`, `${pid}:${pwr3V3Aliases[i]}`);

        // Unite parallel bus jumper groups on Customizable Barrier Terminal Strips (part-terminal-block)
        if (p.type === "part-terminal-block") {
          const pinObjs = p.pins || [];
          const pinList = pinObjs.map(pin => pin.name);
          const busMode = (p.attrs && p.attrs.busMode) || "split_5v_gnd";
          // Always bridge Left & Right screws that sit on the same horizontal barrier row (same offset)
          for (let i = 0; i < pinObjs.length; i++) {
            for (let j = i + 1; j < pinObjs.length; j++) {
              if (pinObjs[i].side !== pinObjs[j].side && Math.abs((pinObjs[i].offset || 0) - (pinObjs[j].offset || 0)) <= 2) {
                ufUnion(`${pid}:${pinObjs[i].name}`, `${pid}:${pinObjs[j].name}`);
              }
            }
          }
          if (busMode === "all_parallel" && pinList.length > 1) {
            for (let i = 1; i < pinList.length; i++) ufUnion(`${pid}:${pinList[0]}`, `${pid}:${pinList[i]}`);
          } else if (busMode !== "independent") {
            const v5Pins = pinList.filter(n => /^(V5|5V|VCC|\+5V)/i.test(n));
            const gndPins = pinList.filter(n => /^(GND|0V)/i.test(n));
            for (let i = 1; i < v5Pins.length; i++) ufUnion(`${pid}:${v5Pins[0]}`, `${pid}:${v5Pins[i]}`);
            for (let i = 1; i < gndPins.length; i++) ufUnion(`${pid}:${gndPins[0]}`, `${pid}:${gndPins[i]}`);
          }
          if (p.attrs && p.attrs.busGroups) {
            String(p.attrs.busGroups).split(";").forEach(grpStr => {
              const members = grpStr.split(",").map(s => s.trim()).filter(Boolean);
              for (let i = 1; i < members.length; i++) {
                ufUnion(`${pid}:${members[0]}`, `${pid}:${members[i]}`);
              }
            });
          }
        }

        // If relay_pumps is the Unified 8-Channel Relay Module, alias legacy relay_failover terminals to relay_pumps
        if (pid === "relay_pumps" && p.attrs && (p.attrs.unified8Ch === "1" || parseInt(p.attrs.channels || "0", 10) >= 6)) {
          ["VCC", "GND", "SERI", "PARA", "PARB"].forEach(pinName => {
            ufUnion(`relay_pumps:${pinName}`, `relay_failover:${pinName}`);
          });
          aliasDeviceIds.add("relay_failover");
        }
      });

      const conns = rootSchem?.connections || [];
      conns.forEach((c, idx) => {
        const isCut = designTopology ? false : ((idx === overrideWireIdx && typeof overrideCutState === "boolean")
          ? overrideCutState
          : !!(c[4] && c[4].cut));
        if (!isCut) {
          ufUnion(String(c[0]), String(c[1]));
        }
      });

      // Unite internal mechanical/relay contacts for Wokwi switches, pushbuttons, DIP-8, and DPDT relays
      parts.forEach(p => {
        if (!p || !p.id) return;
        const pid = p.id;
        const wTag = (typeof resolveWokwiElementTag === "function") ? resolveWokwiElementTag(p) : String(p.type || "");
        if (wTag === "wokwi-pushbutton" || wTag === "wokwi-pushbutton-6mm") {
          ufUnion(`${pid}:1.l`, `${pid}:1.r`);
          ufUnion(`${pid}:2.l`, `${pid}:2.r`);
          if (!designTopology && p.attrs && p.attrs.pressed === "1") {
            ufUnion(`${pid}:1.l`, `${pid}:2.l`);
          }
        } else if (designTopology) {
          // contacts stay open in the design view
        } else if (wTag === "wokwi-dip-switch-8") {
          const bits = String(p.attrs?.values || "0,0,0,0,0,0,0,0").split(",").map(v => v.trim() === "1" ? 1 : 0);
          for (let i = 0; i < 8; i++) {
            if (bits[i]) ufUnion(`${pid}:${i + 1}a`, `${pid}:${i + 1}b`);
          }
        } else if (wTag === "wokwi-ks2e-m-dc5") {
          if (p.attrs && p.attrs.coilEnergized === "1") {
            ufUnion(`${pid}:P1`, `${pid}:S1`);
            ufUnion(`${pid}:P2`, `${pid}:S2`);
          } else {
            ufUnion(`${pid}:P1`, `${pid}:O1`);
            ufUnion(`${pid}:P2`, `${pid}:O2`);
          }
        }
      });

      // Net membership index, built on first use. No union happens after construction, so every pin
      // queried later that was unknown at build time is a singleton net (no peers), as before.
      let peerIndex = null;
      const peersByTarget = new Map();
      return {
        aliasDeviceIds,
        isConnected: function(pinA, pinB) {
          if (!pinA || !pinB) return false;
          return ufFind(String(pinA)) === ufFind(String(pinB));
        },
        getRoot: ufFind,
        getConnectedPeers: function(pinA) {
          if (!pinA) return [];
          const target = String(pinA);
          if (!peerIndex) {
            peerIndex = new Map();
            Object.keys(ufParent).forEach(k => {
              const r = ufFind(k);
              const list = peerIndex.get(r);
              if (list) list.push(k); else peerIndex.set(r, [k]);
            });
          }
          let peers = peersByTarget.get(target);
          if (!peers) {
            const members = peerIndex.get(ufFind(target));
            peers = members ? members.filter(k => k !== target) : [];
            peersByTarget.set(target, peers);
          }
          return peers.slice();
        }
      };
    }

    export function isPinPairConnected(pinA, pinB) {
      const graph = buildSchematicNetGraph();
      return graph.isConnected(pinA, pinB);
    }

    export function getDynamicWireImpactForConnection(conn, wireIdx, schemObj) {
      if (!conn) return "Electrical netlist connection between component terminals in diagram.json.";
      const metaObj = conn[4] || {};
      const explicitRole = metaObj.role || "";
      const activeSchem = schemObj || currentSchematic;
      const inoPyMeta = typeof extractLiveInoAndDashboardMeta === "function"
        ? extractLiveInoAndDashboardMeta()
        : null;

      if (!inoPyMeta || typeof buildRoleDynamicImpact !== "function") {
        return WIRE_ROLE_IMPACT[explicitRole] || "Electrical netlist connection between component terminals in diagram.json.";
      }

      // Perform live Transitive Graph-Cut Simulation when in Main Schematic
      const brokenRoles = [];
      let expectedList = [];
      if (!simState.activeSubSheetPartId) {
        expectedList = getExpectedConnectionsForPreset();
        const graphIntact = buildSchematicNetGraph(activeSchem, wireIdx, false);
        const graphCut = buildSchematicNetGraph(activeSchem, wireIdx, true);

        expectedList.forEach(exp => {
          const r = exp[4] && exp[4].role;
          if (!r || r === "custom") return;
          if (graphIntact.isConnected(exp[0], exp[1]) && !graphCut.isConnected(exp[0], exp[1])) {
            if (!brokenRoles.includes(r)) brokenRoles.push(r);
          }
        });

        // Check if active .ino is a custom/non-toren project (no TRIG1/PUMP_TRA/PUMP_TR_LAB_A macros)
        const isPresetTorenIno = !!(inoPyMeta.inoDefines && (inoPyMeta.inoDefines.TRIG1 || inoPyMeta.inoDefines.PUMP_TRA || inoPyMeta.inoDefines.PUMP_TR_LAB_A));
        if (!isPresetTorenIno && typeof analyzeUniversalInoAndPyForWire === "function") {
          const univText = analyzeUniversalInoAndPyForWire(conn, activeSchem, inoPyMeta, graphIntact, graphCut);
          if (univText) return univText;
        }

        const breaksUs1 = brokenRoles.some(r => r.startsWith("us1_"));
        const breaksUs2 = brokenRoles.some(r => r.startsWith("us2_"));

        if (breaksUs1 && breaksUs2) {
          const baseRole = brokenRoles.find(r => r.startsWith("us1_")) || explicitRole || "us1_gnd";
          return buildRoleDynamicImpact(baseRole, inoPyMeta, {
            affectsBothUs1AndUs2: true,
            endpointsLabel: `${conn[0]} ⇄ ${conn[1]}, supplying both US1 & daisy-chained US2`
          });
        }

        const checkUsSensorOkInGraph = (prefix, g) => {
          return [`${prefix}_vcc`, `${prefix}_gnd`, `${prefix}_trig`, `${prefix}_echo`].every(r => {
            const exp = expectedList.find(e => e[4] && e[4].role === r);
            return exp ? g.isConnected(exp[0], exp[1]) : true;
          });
        };

        const us1OkAfterCut = checkUsSensorOkInGraph("us1", graphCut);
        const us2OkAfterCut = checkUsSensorOkInGraph("us2", graphCut);
        const otherUsAlreadyFaulted = (breaksUs1 && !us2OkAfterCut) || (breaksUs2 && !us1OkAfterCut);

        let effectiveRole = (explicitRole && explicitRole !== "custom")
          ? explicitRole
          : (brokenRoles[0] || "");

        // If custom wire doesn't uniquely break a role (e.g. redundant parallel wire), infer role from connected terminals
        if (!effectiveRole) {
          const matchExp = expectedList.find(exp =>
            graphIntact.isConnected(conn[0], exp[0]) && graphIntact.isConnected(conn[1], exp[1]) &&
            (conn[0] === exp[0] || conn[0] === exp[1] || conn[1] === exp[0] || conn[1] === exp[1])
          );
          if (matchExp && matchExp[4] && matchExp[4].role) {
            effectiveRole = matchExp[4].role;
          }
        }

        if (effectiveRole) {
          const canonicalExp = expectedList.find(e => e[4] && e[4].role === effectiveRole);
          const isDirectMatch = canonicalExp && (
            (conn[0] === canonicalExp[0] && conn[1] === canonicalExp[1]) ||
            (conn[0] === canonicalExp[1] && conn[1] === canonicalExp[0])
          );
          const dynText = buildRoleDynamicImpact(effectiveRole, inoPyMeta, {
            otherUsAlreadyFaulted,
            isViaDaisyChain: !isDirectMatch,
            endpointsLabel: `via daisy-chain ${conn[0]} ⇄ ${conn[1]}`
          });
          if (dynText) return dynText;
        }
      }

      if (typeof analyzeUniversalInoAndPyForWire === "function") {
        const gIntact = buildSchematicNetGraph(activeSchem, wireIdx, false);
        const gCut = buildSchematicNetGraph(activeSchem, wireIdx, true);
        const univText = analyzeUniversalInoAndPyForWire(conn, activeSchem, inoPyMeta, gIntact, gCut);
        if (univText) return univText;
      }

      if (explicitRole && explicitRole !== "custom") {
        const dynText = buildRoleDynamicImpact(explicitRole, inoPyMeta, {});
        if (dynText) return dynText;
      }

      return WIRE_ROLE_IMPACT[explicitRole] || "Electrical netlist connection between component terminals in diagram.json.";
    }
    window.getDynamicWireImpactForConnection = getDynamicWireImpactForConnection;

    export function isRoleConnected(role) {
      const rootSchem = getRootMainSchematic();
      const conns = rootSchem?.connections || [];
      const hasUnified8Ch = (rootSchem?.parts || []).some(p => p.id === "relay_pumps" && p.attrs && p.attrs.unified8Ch === "1") && !(rootSchem?.parts || []).some(p => p.id === "relay_failover");
      if (hasUnified8Ch) {
        if (role === "relay_failover_vcc") role = "relay_pumps_vcc";
        if (role === "relay_failover_gnd") role = "relay_pumps_gnd";
      }
      // For buck_5v_vcc and buck_5v_gnd when tb_pwr_dist is present, verify full transitive connection from buck_5v to mcu1!
      const hasTbDist = (rootSchem?.parts || []).some(p => p.id === "tb_pwr_dist");
      if (hasTbDist && (role === "buck_5v_vcc" || role === "tb_mcu_vcc")) {
        const graph = buildSchematicNetGraph(rootSchem);
        return graph.isConnected("buck_5v:VOUT_5V", "mcu1:VIN_5V");
      }
      if (hasTbDist && (role === "buck_5v_gnd" || role === "tb_mcu_gnd")) {
        const graph = buildSchematicNetGraph(rootSchem);
        return graph.isConnected("buck_5v:VOUT_GND", "mcu1:GND_IN");
      }

      let mainConnected = false;

      // 1. Check if ANY explicit connection has this role and is uncut
      for (const conn of conns) {
        const meta = conn[4] || {};
        if (meta.role === role && !meta.cut) {
          mainConnected = true;
          break;
        }
      }

      // 2. If not connected by explicit role, evaluate transitive electrical connectivity between expected endpoints
      if (!mainConnected) {
        let expected = getExpectedConnectionsForPreset().find(c => c[4] && c[4].role === role);
        if (!expected) {
          const defConns = simideDefaultPresetConnections(simState.activePreset === "mega2" ? "mega2" : "mega1");
          expected = defConns.find(c => c[4] && c[4].role === role);
        }
        if (expected) {
          const graph = buildSchematicNetGraph(rootSchem);
          mainConnected = graph.isConnected(expected[0], expected[1]);
        }
      }
      if (!mainConnected) return false;

      // Also verify internal Sub-Assembly wiring continuity!
      if (role === "btn_oled") return isInternalSubRoleConnected("btn_panel", ["sub_btn_oled", "sub_btn_gnd"], ["tb_door", "pb_oled"]);
      if (role === "btn_mode") return isInternalSubRoleConnected("btn_panel", ["sub_btn_mode", "sub_btn_gnd", "sub_btn_gnd_1"], ["tb_door", "pb_mode"]);
      if (role === "btn_tra") return isInternalSubRoleConnected("btn_panel", ["sub_btn_tra", "sub_btn_gnd", "sub_btn_gnd_1", "sub_btn_gnd_2"], ["tb_door", "pb_pump_a"]);
      if (role === "btn_trb") return isInternalSubRoleConnected("btn_panel", ["sub_btn_trb", "sub_btn_gnd", "sub_btn_gnd_1", "sub_btn_gnd_2", "sub_btn_gnd_3"], ["tb_door", "pb_pump_b"]);
      if (role === "btn_sub") return isInternalSubRoleConnected("btn_panel", ["sub_btn_sub", "sub_btn_gnd", "sub_btn_gnd_1", "sub_btn_gnd_2", "sub_btn_gnd_3", "sub_btn_gnd_4"], ["tb_door", "pb_sub"]);
      if (role === "btn_gnd") return isInternalSubRoleConnected("btn_panel", ["sub_btn_gnd"], ["tb_door"]);
      const hasMccLoad = (rootSchem?.parts || []).some(p => p.id === "mcc_load_panel");
      if (role === "pump_a") {
        if (hasMccLoad && (!isRoleConnected("contact_no1_tra") || !isRoleConnected("contact_com1_tra"))) return false;
        return isInternalSubRoleConnected("relay_pumps", ["sub_rp_vcc", "sub_rp_gnd", "sub_pump_a", "sub_km_a", "sub_km_n", "sub_motor_a"], ["tb_mcc", "rly_drv_a", "km_pump_a", "motor_pump_a"]);
      }
      if (role === "pump_b") {
        if (hasMccLoad && (!isRoleConnected("contact_no2_trb") || !isRoleConnected("contact_com2_trb"))) return false;
        return isInternalSubRoleConnected("relay_pumps", ["sub_rp_vcc", "sub_rp_gnd", "sub_pump_b", "sub_km_b", "sub_km_n", "sub_motor_b"], ["tb_mcc", "rly_drv_b", "km_pump_b", "motor_pump_b"]);
      }
      if (role === "pump_sub") {
        if (hasMccLoad && (!isRoleConnected("contact_no3_sub") || !isRoleConnected("contact_com3_sub"))) return false;
        return isInternalSubRoleConnected("relay_pumps", ["sub_rp_vcc", "sub_rp_gnd", "sub_pump_sub", "sub_km_sub", "sub_km_n", "sub_motor_sub"], ["tb_mcc", "rly_drv_sub", "km_pump_sub", "motor_pump_sub"]);
      }
      if (role === "relay_seri") {
        if (hasMccLoad && (!isRoleConnected("contact_com4_rad") || !isRoleConnected("contact_nc4_rad"))) return false;
        return isInternalSubRoleConnected("relay_failover", ["sub_fo_vcc", "sub_fo_gnd", "sub_relay_seri", "sub_seri_nc"], ["tb_failover", "rly_seri_31"]);
      }
      if (role === "relay_para") {
        if (hasMccLoad && (!isRoleConnected("contact_no5_para") || !isRoleConnected("contact_com5_para"))) return false;
        return isInternalSubRoleConnected("relay_failover", ["sub_fo_vcc", "sub_fo_gnd", "sub_relay_para", "sub_byp_a"], ["tb_failover", "rly_para_41", "km_bypass_a"]);
      }
      if (role === "relay_parb") {
        if (hasMccLoad && (!isRoleConnected("contact_no6_parb") || !isRoleConnected("contact_com6_parb"))) return false;
        return isInternalSubRoleConnected("relay_failover", ["sub_fo_vcc", "sub_fo_gnd", "sub_relay_parb", "sub_byp_b"], ["tb_failover", "rly_parb_42", "km_bypass_b"]);
      }
      if (role === "fan_mega") {
        if (hasMccLoad && (!isRoleConnected("contact_no7_fan") || !isRoleConnected("contact_com7_fan"))) return false;
        return true;
      }
      if (role === "toren_radar") {
        if (hasMccLoad && (!isRoleConnected("contact_com4_rad") || !isRoleConnected("contact_nc4_rad"))) return false;
        return true;
      }
      return true;
    }

    // ========================================================================
    // 6. INTERACTIVE WOKWI SCHEMATIC RENDERER (PARTS + PINS + ORTHOGONAL WIRES)
    // ========================================================================
    // Virtual Canvas Margin Offset so users can scroll freely to the LEFT and ABOVE (0,0) objects!
    export const CANVAS_PAD_X = 10000;
    export const CANVAS_PAD_Y = 7500;

    if (!simState.pinPlacementMode || simState.pinPlacementMode === "authored") {
      try {
        const savedPinMode = localStorage.getItem("simide_pin_placement_mode_v2");
        simState.pinPlacementMode = (savedPinMode === "bbox") ? "bbox" : "actual";
      } catch (e) {
        simState.pinPlacementMode = "actual";
      }
    }

    export function isActualPartPinMode() {
      return (simState.pinPlacementMode || "actual") !== "bbox";
    }
    window.isActualPartPinMode = isActualPartPinMode;

    export function isMcuBoardPart(part) {
      if (!part) return false;
      const t = String(part.type || "").toLowerCase();
      return part.id === "mcu1" || part.id === "esp_bridge" || t.includes("arduino") || t.includes("esp32") || t.includes("pico") || t.includes("nucleo") || t.includes("stm32") || t.includes("attiny");
    }
    window.isMcuBoardPart = isMcuBoardPart;

    export function getPinPadInset(part, pin) {
      if (!isActualPartPinMode()) return 0;
      if (part && part.type === "simide-relay-module" && part.id !== "relay_failover") {
        if (pin && pin.side === "top") return 26;
        if (pin && pin.side === "bottom") return 22;
      }
      return isMcuBoardPart(part) ? 8 : 0;
    }
    window.getPinPadInset = getPinPadInset;

    export function getConnModeWaypoints(conn, forceMode = null) {
      if (!conn) return [];
      const isSchem = forceMode ? (forceMode === "schematic") : (typeof isSchematicSymbolMode === "function" && isSchematicSymbolMode());
      if (isSchem) {
        return (conn[4] && Array.isArray(conn[4].schemWaypoints)) ? conn[4].schemWaypoints : [];
      }
      return Array.isArray(conn[3]) ? conn[3] : [];
    }
    window.getConnModeWaypoints = getConnModeWaypoints;

    export function hasConnModeCustomRoute(conn, forceMode = null) {
      if (!conn || !conn[4]) return false;
      const isSchem = forceMode ? (forceMode === "schematic") : (typeof isSchematicSymbolMode === "function" && isSchematicSymbolMode());
      if (isSchem) {
        return Boolean(conn[4].schemCustomRoute && Array.isArray(conn[4].schemWaypoints) && conn[4].schemWaypoints.length >= 2);
      }
      return Boolean(conn[4].customRoute && Array.isArray(conn[3]) && conn[3].length >= 2);
    }
    window.hasConnModeCustomRoute = hasConnModeCustomRoute;

    export function setConnModeWaypoints(conn, pts, isCustom = null, forceMode = null) {
      if (!conn) return;
      conn[4] = conn[4] || {};
      const isSchem = forceMode ? (forceMode === "schematic") : (typeof isSchematicSymbolMode === "function" && isSchematicSymbolMode());
      if (isSchem) {
        conn[4].schemWaypoints = pts;
        if (isCustom !== null) {
          if (isCustom) conn[4].schemCustomRoute = true;
          else delete conn[4].schemCustomRoute;
        }
      } else {
        conn[3] = pts;
        if (isCustom !== null) {
          if (isCustom) conn[4].customRoute = true;
          else delete conn[4].customRoute;
        }
      }
    }
    window.setConnModeWaypoints = setConnModeWaypoints;

    export function getPinCoordinates(part, pinName) {
      const eff = getEffectivePartLayout(part);
      const pins = eff.pins || [];
      let p = pins.find(x => x.name === pinName);
      if (!p && typeof resolveCanonicalPinForPart === "function") {
        p = resolveCanonicalPinForPart(part, pinName, pins);
      }
      if (!p && typeof resolveWokwiPinFromPinInfo === "function") {
        p = resolveWokwiPinFromPinInfo(part, pinName, pins);
      }
      if (!p && pinName) {
        const up = String(pinName).toUpperCase();
        p = pins.find(x => String(x.name).toUpperCase() === up);
      }
      if (!p) p = pins[0];
      const w = eff.w;
      const h = eff.h;
      const pLeft = (typeof getPartModeLeft === "function") ? getPartModeLeft(part) : (part.left || 0);
      const pTop = (typeof getPartModeTop === "function") ? getPartModeTop(part) : (part.top || 0);
      const px = pLeft + CANVAS_PAD_X;
      const py = pTop + CANVAS_PAD_Y;
      if (!p) {
        return { x: px + w / 2, y: py + h / 2, side: "top" };
      }
      if (p.isExactXY) {
        return {
          x: Math.round((px + p.x) * 10) / 10,
          y: Math.round((py + p.y) * 10) / 10,
          side: p.side || "top",
          isExactXY: true
        };
      }
      const inset = getPinPadInset(part, p);
      const isTB = (p.side === "top" || p.side === "bottom");
      const off = (typeof p.offset === "number" && !Number.isNaN(p.offset))
        ? p.offset
        : (isTB ? (Number(p.x) || 24) : (Number(p.y) || 24));
      if (p.side === "top") return { x: px + off, y: py + inset, side: "top" };
      if (p.side === "bottom") return { x: px + off, y: py + h - inset, side: "bottom" };
      if (p.side === "left") return { x: px + inset, y: py + off, side: "left" };
      return { x: px + w - inset, y: py + off, side: "right" };
    }


    // IEC 81346 / EPLAN Device tag of a part (used by part renderers, Paper Layout / PDF, cross-probe, Check run,
    // BOM / netlist export). Resolution order on a page (simideComputeDeviceTagMap):
    //   1. manual tag part.attrs.deviceTag (popover "Device tag" field, Renumber) — always wins;
    //   2. automatic tag with a real number (e.g. led1 -> -P1, or the fixed tags of the sample devices) while unique;
    //   3. every other device gets the next free number of its IEC 81346-2 letter code (-P1, -P2, ...).
    // page: the schematic page the part sits on; found automatically when omitted.
    //   4. (IEC-SA1, IEC 81346-1) a device inside a sub-assembly is identified relative to the sub-assembly
    //      product, so its tag is prefixed with the parent's tag: -Q1 inside -K1 -> "-K1-Q1". Tags that start
    //      with "=" (function) or "+" (location) are absolute and never prefixed. `local` keeps the short tag.
    export function getIecDesignatorForPart(part, page = null) {
      const pg = (page && Array.isArray(page.parts)) ? page : simideFindPageOfPart(part);
      const d = simideLocalDesignatorForPart(part, pg);
      const parentCode = simideSubAssemblyParentTag(pg);
      d.local = d.code;
      if (parentCode && /^-/.test(d.code) && d.code.toUpperCase().indexOf(parentCode.toUpperCase() + "-") !== 0) {
        d.code = parentCode + d.code;
        d.parentCode = parentCode;
      } else if (parentCode) d.parentCode = parentCode;
      return d;
    }
    export function simideLocalDesignatorForPart(part, pg) {
      const auto = simideAutoDesignatorForPart(part);
      const manual = simideNormalizeDeviceTag(part && part.attrs && part.attrs.deviceTag);
      if (manual) return Object.assign({}, auto, { code: manual, manual: true });
      if (pg && part && part.id !== undefined) {
        const code = simideDeviceTagMap(pg).get(String(part.id));
        if (code) return Object.assign({}, auto, { code, autoNumbered: code !== auto.code || !!auto.unnumbered });
      }
      // not on any page (library preview, detached copy): an unnumbered tag is shown as "-P?"
      return auto.unnumbered ? Object.assign({}, auto, { code: auto.code.replace(/\d+$/, "") + "?" }) : Object.assign({}, auto);
    }
    // Parent part of a sub-assembly page (null for the main page / unknown pages).
    export function simideSubAssemblyParentOfPage(pg) {
      if (!pg || !Array.isArray(pg.parts)) return null;
      let root = null;
      try { root = (typeof getRootMainSchematic === "function") ? getRootMainSchematic() : null; } catch (e) { root = null; }
      if (!root || pg === root || !Array.isArray(root.parts)) return null;
      const hit = root.parts.find(p => p && (p.sub_schematic === pg || p.failover_sub_schematic === pg));
      if (hit) return { parent: hit, root };
      try {
        if (typeof currentSchematic !== "undefined" && pg === currentSchematic && simState && simState.activeSubAssemblyId) {
          const byId = root.parts.find(p => p && String(p.id) === String(simState.activeSubAssemblyId));
          if (byId) return { parent: byId, root };
        }
      } catch (e) { /* not loaded */ }
      return null;
    }
    export function simideSubAssemblyParentTag(pg) {
      const info = simideSubAssemblyParentOfPage(pg);
      if (!info) return "";
      const d = simideLocalDesignatorForPart(info.parent, info.root);
      return (d && d.code && !/\?$/.test(d.code)) ? d.code : "";
    }
    window.simideSubAssemblyParentOfPage = simideSubAssemblyParentOfPage;
    window.simideFindPageOfPart = simideFindPageOfPart;
    // IEC-SA3 (IEC 61082-1 cross-reference): "→ /N" on a parent symbol (first page of its sub-assembly) and
    // "↑ -K1 /M" on an interface terminal strip inside a sub-assembly (page of the parent symbol). "" otherwise.
    export function simideSubAssemblyXrefText(part) {
      if (!part) return "";
      const pageNo = (schem, pageId, localNum) => (typeof simideDisplayPageNumber === "function") ? simideDisplayPageNumber(schem, pageId, localNum) : localNum;
      try {
        const sub = part.sub_schematic;
        if (sub && Array.isArray(sub.parts) && sub.parts.length) {
          const pg = Array.isArray(sub.schemPages) && sub.schemPages[0];
          const n = pageNo(sub, pg ? pg.id : "page_1", pg ? (pg.num || 1) : 1);
          return "\u2192 /" + n;
        }
        if (!/terminal/i.test(String(part.type || ""))) return "";
        const info = simideSubAssemblyParentOfPage(simideFindPageOfPart(part));
        if (!info) return "";
        const pid = (typeof getPartSchemPageId === "function") ? getPartSchemPageId(info.parent, info.root) : "page_1";
        const local = (typeof getSchemPageNumber === "function") ? getSchemPageNumber(pid, info.root) : 1;
        return "\u2191 " + simideSubAssemblyParentTag(simideFindPageOfPart(part)) + " /" + pageNo(info.root, pid, local);
      } catch (e) { return ""; }
    }
    window.simideSubAssemblyXrefText = simideSubAssemblyXrefText;

    // "k5" -> "-k5", "=A1+B2-K3" kept, unsafe characters removed, "" when empty.
    export function simideNormalizeDeviceTag(raw) {
      if (raw === null || raw === undefined) return "";
      const t = String(raw).trim().replace(/[^A-Za-z0-9_.+=-]/g, "").slice(0, 24);
      if (!t || /^[-=+]+$/.test(t)) return "";
      return /^[-=+]/.test(t) ? t : "-" + t;
    }

    // IEC 81346-2 letter code by part type for devices without a dedicated mapping.
    export function simideIecLetterForType(type) {
      const t = String(type || "").toLowerCase();
      if (/resistor|potentiometer|rheostat/.test(t)) return "R";
      if (/capacitor/.test(t)) return "C";
      if (/inductor|choke/.test(t)) return "L";
      if (/diode|rectifier/.test(t)) return "V";
      if (/fuse|breaker/.test(t)) return "F";
      if (/led|lamp|neopixel|segment|lcd|oled|display|matrix|bar-graph|led-ring|buzzer|speaker|beeper|tm1637|max7219/.test(t)) return "P";
      if (/sensor|dht|ntc|pir|ldr|photo|ultrasonic|sr04|mpu|accel|gyro|hx711|load-cell|thermo|bmp|bme|ds18b20|encoder|microphone|flame|gas|soil|rain|hall|current/.test(t)) return "B";
      if (/switch|button|keypad|dip|joystick|key/.test(t)) return "S";
      if (/relay/.test(t)) return "K";
      if (/contactor|transistor|mosfet|npn|pnp|triac|thyristor/.test(t)) return "Q";
      if (/motor|servo|stepper|fan|pump|actuator|solenoid/.test(t)) return "M";
      if (/power|supply|battery|adapter|psu|regulator|buck|boost|dc-?dc|stepdown|ldo/.test(t)) return "G";
      if (/terminal|connector|header|jack|plug|socket/.test(t)) return "X";
      return "U";
    }

    // Pages that can hold a part: the shown page, the root page and every sub-assembly page.
    export function simideDeviceTagPages() {
      const pages = [];
      const add = s => { if (s && Array.isArray(s.parts) && pages.indexOf(s) === -1) pages.push(s); };
      try { if (typeof currentSchematic !== "undefined") add(currentSchematic); } catch (e) { /* not loaded */ }
      let root = null;
      try { root = (typeof getRootMainSchematic === "function") ? getRootMainSchematic() : null; } catch (e) { root = null; }
      add(root);
      ((root && root.parts) || []).forEach(p => { if (p) { add(p.sub_schematic); add(p.failover_sub_schematic); } });
      return pages;
    }
    export function simideFindPageOfPart(part) {
      if (!part) return null;
      const pages = simideDeviceTagPages();
      for (const pg of pages) if (pg.parts.indexOf(part) !== -1) return pg;
      const id = String(part.id === undefined ? "" : part.id);
      if (!id) return null;
      for (const pg of pages) if (pg.parts.some(p => p && String(p.id) === id)) return pg;
      return null;
    }

    // partId -> device tag for one page (pure; cached per parts array + content signature).
    export function simideComputeDeviceTagMap(parts) {
      const list = (parts || []).filter(p => p && p.id !== undefined && p.id !== null && p.id !== "");
      const out = new Map();
      const taken = new Set();
      const used = Object.create(null);
      const parse = code => { const m = String(code).match(/^[-=+]?([A-Za-z]+)(\d+)$/); return m ? { letters: m[1].toUpperCase(), n: Number(m[2]) } : null; };
      const reserve = code => {
        taken.add(String(code).toUpperCase());
        const q = parse(code);
        if (q) (used[q.letters] || (used[q.letters] = new Set())).add(q.n);
      };
      list.forEach(p => {
        const m = simideNormalizeDeviceTag(p.attrs && p.attrs.deviceTag);
        if (m) { out.set(String(p.id), m); reserve(m); }
      });
      const pending = [];
      list.forEach(p => {
        if (out.has(String(p.id))) return;
        const a = simideAutoDesignatorForPart(p);
        if (a.unnumbered || taken.has(String(a.code).toUpperCase())) { pending.push({ id: String(p.id), code: String(a.code) }); return; }
        out.set(String(p.id), a.code);
        reserve(a.code);
      });
      pending.forEach(a => {
        const q = parse(a.code);
        const letters = q ? q.letters : (((String(a.code).match(/^[-=+]?([A-Za-z]+)/) || [])[1]) || "U").toUpperCase();
        const set = used[letters] || (used[letters] = new Set());
        let n = 1;
        while (set.has(n) || taken.has(`-${letters}${n}`)) n++;
        const code = `-${letters}${n}`;
        out.set(a.id, code);
        reserve(code);
      });
      return out;
    }
    export const simideDeviceTagCache = new WeakMap();
    export function simideDeviceTagMap(page) {
      const parts = (page && Array.isArray(page.parts)) ? page.parts : [];
      let sig = "";
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        if (p) sig += p.id + "\u0001" + (p.type || "") + "\u0001" + ((p.attrs && p.attrs.deviceTag) || "") + "\u0002";
      }
      const hit = simideDeviceTagCache.get(parts);
      if (hit && hit.sig === sig) return hit.map;
      const map = simideComputeDeviceTagMap(parts);
      simideDeviceTagCache.set(parts, { sig, map });
      return map;
    }

    // Sets (raw non-empty) or clears (raw "") the manual Device tag of a part on a page (default: shown page).
    // Returns { ok, changed, code, conflictWith (manual tag twin), displaced: [{ partId, from, to }] }.
    // Enforced IEC 81346 rules for a manual Device tag (always on, the user cannot opt out):
    //  - the parent prefix of a sub-assembly is added automatically; a typed parent prefix is removed so the
    //    stored tag stays local (renaming the parent re-prefixes every inner device);
    //  - the letter code must be the IEC 81346-2 class of the device type (a relay stays -K, a terminal -X ...);
    //  - the tag ends in <letters><number>; "=" (function) / "+" (location) aspects may precede it.
    // Returns { ok, tag } or { ok:false, reason: "iec-format" | "iec-letter", expected }.
    export function simideEnforceIecDeviceTag(part, raw, page) {
      let tag = simideNormalizeDeviceTag(raw);
      if (!tag) return { ok: true, tag: "" };
      const parentCode = simideSubAssemblyParentTag(page && Array.isArray(page.parts) ? page : simideFindPageOfPart(part));
      if (parentCode) {
        const up = tag.toUpperCase(), pre = parentCode.toUpperCase();
        while (tag.toUpperCase().indexOf(pre + "-") === 0) tag = tag.slice(parentCode.length);
        if (up === pre) return { ok: false, reason: "iec-format", expected: "" };
      }
      const want = ((String(simideAutoDesignatorForPart(part).code).match(/^-?([A-Za-z]+)/) || [])[1] || "U").toUpperCase();
      const m = tag.match(/(?:^|-)([A-Za-z]+)(\d+)$/);
      if (!m) return { ok: false, reason: "iec-format", expected: "-" + want + "1" };
      if (m[1].toUpperCase() !== want) return { ok: false, reason: "iec-letter", expected: "-" + want + m[2] };
      tag = tag.slice(0, tag.length - m[0].length) + (m[0].charAt(0) === "-" ? "-" : "") + want + String(parseInt(m[2], 10));
      if (!/^[-=+]/.test(tag)) tag = "-" + tag;
      return { ok: true, tag };
    }
    window.simideEnforceIecDeviceTag = simideEnforceIecDeviceTag;

    export function simideSetPartDeviceTag(partOrId, raw, opts = {}) {
      const shown = (typeof currentSchematic !== "undefined") ? currentSchematic : null;
      const page = (opts.page && Array.isArray(opts.page.parts)) ? opts.page : shown;
      if (!page || !Array.isArray(page.parts)) return { ok: false, reason: "no-page" };
      const part = (partOrId && typeof partOrId === "object") ? partOrId : page.parts.find(p => p && String(p.id) === String(partOrId));
      if (!part) return { ok: false, reason: "not-found" };
      const before = simideNormalizeDeviceTag(part.attrs && part.attrs.deviceTag);
      const chk = simideEnforceIecDeviceTag(part, raw, page);
      if (!chk.ok) return { ok: false, changed: false, reason: chk.reason, expected: chk.expected, code: getIecDesignatorForPart(part, page).code };
      const tag = chk.tag;
      if (tag === before) return { ok: true, changed: false, code: getIecDesignatorForPart(part, page).code, conflictWith: null, displaced: [] };
      const othersBefore = new Map(page.parts.filter(p => p && p !== part).map(p => [String(p.id), getIecDesignatorForPart(p, page).code]));
      if (opts.history !== false && page === shown && typeof window.pushSchematicHistory === "function") window.pushSchematicHistory("Device tag");
      part.attrs = part.attrs || {};
      if (tag) part.attrs.deviceTag = tag; else delete part.attrs.deviceTag;
      const twin = tag ? page.parts.find(p => p && p !== part && simideNormalizeDeviceTag(p.attrs && p.attrs.deviceTag).toUpperCase() === tag.toUpperCase()) : null;
      const displaced = [];
      othersBefore.forEach((from, id) => {
        const p = page.parts.find(x => x && String(x.id) === id);
        const to = p ? getIecDesignatorForPart(p, page).code : from;
        if (to !== from) displaced.push({ partId: id, from, to });
      });
      if (opts.notify !== false && typeof simideNotifySchematicChanged === "function") simideNotifySchematicChanged("device-tag", { sync: true });
      return { ok: true, changed: true, code: getIecDesignatorForPart(part, page).code, conflictWith: twin ? String(twin.id) : null, displaced };
    }

    // IEC-SA5: chosen by part TYPE / attributes only (never by sample-project ids). The numbers below are
    // preferred numbers; simideComputeDeviceTagMap renumbers any clash on the page.
    export function simideAutoDesignatorForPart(part) {
      if (!part) return { code: "-U?", family: "MODULE", std: "IEC 60617", title: "Component" };
      const pid = String(part.id || "");
      const t = String(part.type || "").toLowerCase();
      const trailNum = () => ((pid.match(/(\d+)\D*$/) || [])[1] || "");
      const numbered = (letter, fallback, rest) => { const n = trailNum(); return Object.assign({ code: "-" + letter + (n ? String(parseInt(n, 10)) : fallback), unnumbered: !n }, rest); };
      if (t.includes("arduino")) {
        return { code: "-U1", family: "PLC / MCU", std: "IEC 60617 / EPLAN", title: part.label || "Microcontroller Board" };
      }
      if (t.includes("esp32")) {
        return { code: "-U2", family: "IOT BRIDGE", std: "IEC 60617 / EPLAN", title: part.label || "ESP32 WiFi/UART Module" };
      }
      if (t === "part-power-supply" || /psu|power-adapter|power-supply/.test(t)) {
        return { code: "-G1", family: "SMPS PSU", std: "IEC 60617", title: part.label || "DC Power Supply" };
      }
      if (t.includes("lm2596") || t.includes("stepdown") || t.includes("buck")) {
        const is3v3 = /3[.,]?3/.test(String(part.attrs && part.attrs.vout || "")) || (part.pins || []).some(hp => hp && hp.name === "VOUT_3V3");
        const voutTxt = (part.attrs && part.attrs.vout) || (is3v3 ? "3.3V" : "5.0V");
        return { code: is3v3 ? "-G3" : "-G2", family: "DC/DC BUCK", std: "IEC 60617", title: `Step-Down DC/DC (${voutTxt})` };
      }
      if (t.includes("lr7843") || t.includes("mosfet")) {
        return { code: "-Q2", family: "OPTO MOSFET", std: "IEC 60617", title: part.label || "Opto-MOSFET Driver" };
      }
      if (t === "part-dc-cooling-fan") {
        return { code: "-M4", family: "COOLING FAN", std: "IEC 60617", title: part.label || "DC Cooling Fan" };
      }
      if (t.includes("level-shifter")) {
        return { code: "-U3", family: "LVL TRANS", std: "IEC 60617", title: "Logic Level Shifter (3.3V⇄5V)" };
      }
      if (t.includes("rs485")) {
        return { code: "-U4", family: "RS-485 TX/RX", std: "IEC 60617", title: "RS-485 Differential Transceiver" };
      }
      if (t.includes("aj-sr04m") || t.includes("hc-sr04")) {
        return numbered("B", "1", { family: "ULTRASONIC", std: "IEC 60617", title: part.label || "Ultrasonic Level Transmitter" });
      }
      if (t === "simide-relay-module" || (t.includes("relay") && t.includes("module"))) {
        return numbered("K", "1", { family: "OPTO RELAY 8CH", std: "IEC 60617 / EPLAN", title: part.label || "Opto-Relay Module" });
      }
      if (t.includes("relay")) {
        return numbered("K", "1", { family: "RELAY", std: "IEC 60617", title: part.label || "Relay" });
      }
      if (t === "part-mcc-load-panel") {
        return { code: "-Q1", family: "MCC PANEL", std: "IEC 60617", title: part.label || "Motor Control Centre Load Panel" };
      }
      if (t.includes("contactor")) {
        return numbered("Q", "1", { family: "CONTACTOR", std: "IEC 60617", title: part.label || "Power Contactor" });
      }
      if (t.includes("terminal")) {
        // the strip name (attrs.strip, e.g. "X2-MCC") carries the terminal-strip number (IEC-SA2)
        const sm = String((part.attrs && part.attrs.strip) || "").match(/^-?X(\d+)/i);
        if (sm) return { code: "-X" + parseInt(sm[1], 10), family: "TERMINAL STRIP", std: "IEC 60617 / EPLAN", title: part.label || "Terminal Strip" };
        return numbered("X", "1", { family: "TERMINAL STRIP", std: "IEC 60617 / EPLAN", title: part.label || "Terminal Strip" });
      }
      if (t.includes("operator-panel")) {
        return numbered("A", "1", { family: "OPERATOR HMI", std: "IEC 60617 / EPLAN", title: part.label || "Operator Station" });
      }
      if (t.includes("switch") || t.includes("pushbutton")) {
        const lbl = String(part.label || "");
        const fam = /flow/i.test(lbl) ? "FLOW SWITCH" : (/level|radar|float/i.test(lbl) ? "LEVEL SWITCH" : (/press/i.test(lbl) ? "PRESS SWITCH" : "SWITCH"));
        return numbered("S", "1", { family: fam, std: "IEC 60617", title: part.label || "Control Switch" });
      }
      if (t.includes("ssd1306") || t.includes("lcd") || t.includes("ili9341")) {
        return { code: "-P1", family: "HMI DISPLAY", std: "IEC 60617", title: part.label || "Graphic Display" };
      }
      if (t.includes("ds1307") || t.includes("ds3231")) {
        return { code: "-U5", family: "RTC CLOCK", std: "IEC 60617", title: part.label || "I2C Real-Time Clock" };
      }
      // Generic device: IEC 81346-2 letter by type + the trailing number of its id (led1 -> -P1, r_10 -> -R10).
      const trail = trailNum();
      return {
        code: "-" + simideIecLetterForType(t) + (trail ? String(parseInt(trail, 10)) : "9"),
        unnumbered: !trail,
        family: "SCHEM BLOCK",
        std: "IEC 60617",
        title: part.label || pid || "Electronic Sub-Assembly"
      };
    }
    window.simideNormalizeDeviceTag = simideNormalizeDeviceTag;
    window.simideComputeDeviceTagMap = simideComputeDeviceTagMap;
    window.simideSetPartDeviceTag = simideSetPartDeviceTag;
    window.simideIecLetterForType = simideIecLetterForType;
    window.getIecDesignatorForPart = getIecDesignatorForPart;

export function simideSet__simideObjTokenSeq(v) {
  return (simideObjTokenSeq = v);
}
export function simideSet__simideGeomKeyMemo(v) {
  return (simideGeomKeyMemo = v);
}

// FND-A2 M2 step B: showToast is a replaceable hook. Callers always call showToast(); a module that wraps or silences it swaps the
// implementation with simideSwap__showToast(fn), which returns the previous one (classic code did this through window.showToast).
// The current implementation lives on the hoisted function itself, so the hook works from the first line of any module.
export function showToast(...args) {
  return (/** @type {any} */ (showToast).__impl || showToast__base).apply(this, args);
}
export function simideSwap__showToast(fn) {
  const prev = /** @type {any} */ (showToast).__impl || showToast__base;
  /** @type {any} */ (showToast).__impl = fn;
  return prev;
}

// FND-A2 M2 step B: appendSerialLog is a replaceable hook. Callers always call appendSerialLog(); a module that wraps or silences it swaps the
// implementation with simideSwap__appendSerialLog(fn), which returns the previous one (classic code did this through window.appendSerialLog).
// The current implementation lives on the hoisted function itself, so the hook works from the first line of any module.
export function appendSerialLog(...args) {
  return (/** @type {any} */ (appendSerialLog).__impl || appendSerialLog__base).apply(this, args);
}
export function simideSwap__appendSerialLog(fn) {
  const prev = /** @type {any} */ (appendSerialLog).__impl || appendSerialLog__base;
  /** @type {any} */ (appendSerialLog).__impl = fn;
  return prev;
}
