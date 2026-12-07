import "./04_json_sync_and_firmware_sim.js";
import { currentSchematic, getRootMainSchematic, simState } from "./02_boards_and_subassembly_presets.js";
import { getIecDesignatorForPart } from "./03_canvas_svg_and_wiring.js";
import { simideSwap__appendSerialLog } from "./03_canvas_svg_and_wiring.js";
import { simideEscapeHtml } from "./00_simide_core_utils.js";
import { pinManager, simideModelFirmware } from "./04_json_sync_and_firmware_sim.js";
// FND-A2 M2 step C: names this module publishes on window, also exported (tools/refactor/promote_window_names.js)
export let simideAfterSimStep, simideAnalyzerState, simideDownloadTrace, simideRefreshAnalyzerLive, simideRenderBusTiming, simideRenderLogicAnalyzer, simideRenderSerialPlotter, simideSampleTrace, simideTrace;
function simideBind__(name, value) {
  switch (name) {
    case "simideAfterSimStep":
      simideAfterSimStep = value;
      break;
    case "simideAnalyzerState":
      simideAnalyzerState = value;
      break;
    case "simideDownloadTrace":
      simideDownloadTrace = value;
      break;
    case "simideRefreshAnalyzerLive":
      simideRefreshAnalyzerLive = value;
      break;
    case "simideRenderBusTiming":
      simideRenderBusTiming = value;
      break;
    case "simideRenderLogicAnalyzer":
      simideRenderLogicAnalyzer = value;
      break;
    case "simideRenderSerialPlotter":
      simideRenderSerialPlotter = value;
      break;
    case "simideSampleTrace":
      simideSampleTrace = value;
      break;
    case "simideTrace":
      simideTrace = value;
      break;
  }
  return value;
}
// SimIDE Studio v3.0 — Module 04b: signal trace recorder, UART / RS485 bus timing, logic analyzer, serial plotter
// ---------------------------------------------------------------------------------------------
// Purpose: record every simulation step into a trace (MCU pins from SimIdePinManager, behavioural model fields,
//   live part attributes, Serial Monitor lines and "name:value" plot lines), compute UART / RS485 timing from
//   the firmware (baud, frame format, DE/RE handling, frame length) and draw the Analyzer tab: logic analyzer
//   (digital lanes), serial plotter (numeric lanes) and the bus timing view. Bus problems are reported in the
//   Check run as ERC-BUS-001..003.
// Time base: the behavioural model steps in whole seconds (stepFirmwareSimulation(dt)), so trace lanes have a
//   1 s resolution; UART / RS485 frame timing is computed analytically in microseconds from the firmware.
// Layout: the pure core is the ES module src/modules/trace_bus.mjs (linked into src/00b_esm_modules.gen.js),
//   tested by tests_js/test_trace_scenarios.js; this file is the browser glue wiring it to the live simulation.
// Main globals: simideCreateTrace, simideTraceValueAt, simideTraceTransitions, simideParsePlotLine,
//   simideTraceToCsv, simideTraceToVcd, simideUartTiming, simideExtractSerialConfigs, simideExtractRs485Control,
//   simideRs485FrameTimeline, simideBusTimingMessages (pure); window.simideTrace (live recorder),
//   window.simideSampleTrace, window.simideAfterSimStep (hook called by src/04), window.simideBusReport,
//   window.simideRenderLogicAnalyzer, window.simideRenderSerialPlotter, window.simideRenderBusTiming.
// Depends on: src/04 (SimIdePinManager instance window.pinManager, simState, stepFirmwareSimulation calls the
//   hook), src/03 (appendSerialLog, SIMIDE_ERC_RULES, simideEscapeHtml via simideH); at runtime src/05 (tree).

    // The pure trace / bus timing core lives in src/modules/trace_bus.mjs (CLEAN-4), linked into the generated
    // src/00b_esm_modules.gen.js; its simide* globals are published here, at the old load position.
    window.simideEsmPublish("trace_bus");

    // ========================================================================
    // Browser glue: live recorder, serial capture, Check run rule, Analyzer views
    // ========================================================================
    (function () {
      if (typeof window === "undefined" || typeof document === "undefined") return;
      const H = v => (typeof simideEscapeHtml === "function" ? simideEscapeHtml(v) : String(v == null ? "" : v).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])));

      // ---- live recorder (always on while the simulation runs; one hour at 1 s steps)
      window.simideTrace = simideBind__("simideTrace", window.simideCreateTrace({ maxPoints: 3600 }));
      window.simideTraceClock = 0;
      const LIVE_ATTRS = ["lit", "running", "coilEnergized", "busActive", "pressed", "active", "hasSignal"];

      function pinLabelMap() {
        const map = Object.create(null);
        try {
          ["mega1", "mega2"].forEach(target => {
            ["mcu", "bridge"].forEach(role => {
              const fw = (typeof simideModelFirmware === "function") ? simideModelFirmware(target, role) : null;
              const usage = fw && fw.usage;
              if (!usage || !usage.pins) return;
              const dev = role === "bridge" ? "esp_bridge" : "mcu1";
              Object.keys(usage.pins).forEach(g => {
                const p = usage.pins[g];
                const sym = (p.symbols || []).filter(s => !/^Serial/.test(s))[0];
                if (sym && !map[`${dev}:${g}`]) map[`${dev}:${g}`] = sym;
              });
            });
          });
        } catch (e) { /* labels are optional */ }
        return map;
      }
      let labelCache = { at: -1, map: Object.create(null) };

      // Samples the current simulation state into a trace at time t.
      window.simideSampleTrace = simideBind__("simideSampleTrace", function (trace, t) {
        const tr = trace || simideTrace;
        if (!tr) return;
        if (labelCache.at !== Math.floor(t / 10)) labelCache = { at: Math.floor(t / 10), map: pinLabelMap() };
        const pm = pinManager;
        if (pm && pm.pins) {
          pm.pins.forEach((st, key) => {
            if (!st || (st.mode !== "OUTPUT" && !st.drivenBy)) return;
            const sym = labelCache.map[key];
            tr.record(t, "pin:" + key, st.digital ? 1 : 0, { label: sym ? `${sym} (${key})` : key, group: "pin", kind: "digital" });
            if (st.pwmDuty > 0 && st.pwmDuty < 1) tr.record(t, "pwm:" + key, Math.round(st.pwmDuty * 100), { label: `${sym || key} PWM %`, group: "pin", kind: "analog" });
          });
        }
        ["mega1", "mega2"].forEach(target => {
          const m = (typeof simState !== "undefined") ? simState[target] : null;
          if (!m) return;
          Object.keys(m).forEach(k => {
            const v = m[k];
            if (v === null || v === undefined) return;
            const tv = typeof v;
            if (tv === "boolean") tr.record(t, `${target}.${k}`, v ? 1 : 0, { group: target, kind: "digital" });
            else if (tv === "number" && Number.isFinite(v)) tr.record(t, `${target}.${k}`, Math.round(v * 100) / 100, { group: target });
            else if (tv === "string" && v.length <= 40) tr.record(t, `${target}.${k}`, v, { group: target, kind: "text" });
          });
        });
        const root = (typeof getRootMainSchematic === "function" && getRootMainSchematic()) || (typeof currentSchematic !== "undefined" ? currentSchematic : null);
        ((root && root.parts) || []).forEach(p => {
          if (!p || !p.attrs) return;
          LIVE_ATTRS.forEach(a => {
            if (p.attrs[a] === undefined) return;
            const v = String(p.attrs[a]);
            tr.record(t, `part:${p.id}.${a}`, v === "1" || v === "true" ? 1 : 0, { group: "part", kind: "digital" });
          });
        });
      });

      // Called by stepFirmwareSimulation (src/04) after every model step.
      window.simideAfterSimStep = simideBind__("simideAfterSimStep", function (dt) {
        const ctx = window.__simideScenarioContext;
        if (ctx && ctx.trace) return; // scenario runner samples its own trace
        if (window.simideTraceRecording === false) return;
        window.simideTraceClock += Math.max(0, Number(dt) || 0);
        simideSampleTrace(simideTrace, Math.round(window.simideTraceClock * 1000) / 1000);
        if (window.simideAnalyzerVisible && typeof simideRefreshAnalyzerLive === "function") simideRefreshAnalyzerLive();
      });

      // ---- Serial Monitor capture (plot lines become "plot:<name>" lanes)
      {
        let original = null;
        const traced = function (tag, text, color) {
          const ctx = window.__simideScenarioContext;
          const tr = (ctx && ctx.trace) || simideTrace;
          const t = (ctx && ctx.trace) ? ctx.t : window.simideTraceClock;
          try {
            if (tr) {
              tr.recordSerial(t, tag, text);
              const plot = window.simideParsePlotLine(text);
              if (plot) Object.keys(plot).forEach(k => tr.record(t, `plot:${k}`, plot[k], { group: "plot", kind: "analog", label: k }));
            }
          } catch (e) { /* capture is best effort */ }
          if (ctx && ctx.quiet) return;
          return original.apply(this, arguments);
        };
        traced.__simideTraced = true;
        original = simideSwap__appendSerialLog(traced);
      }

      // ---- bus timing for the active node (MCU firmware + bridge firmware)
      function activeNode() {
        const t = (typeof simState !== "undefined") ? simState.projectTree : null;
        return (t && Array.isArray(t.nodes)) ? (t.nodes.find(n => n.id === t.active_node_id) || null) : null;
      }
      function busEndpoints() {
        const node = activeNode();
        if (!node) return [];
        const files = Array.isArray(node.ino_files) ? node.ino_files : [];
        const mcu = node.ino_content || ((files.find(f => f && f.active && f.role !== "bridge") || {}).content) || "";
        const bridge = node.companion_ino_content || ((files.find(f => f && f.active && f.role === "bridge") || {}).content) || "";
        const label = (part) => { try { return getIecDesignatorForPart(part).code; } catch (e) { return part.id; } };
        const root = (typeof getRootMainSchematic === "function" && getRootMainSchematic()) || currentSchematic;
        const parts = (root && root.parts) || [];
        const mcuPart = parts.find(p => p && (p.id === "mcu1" || /arduino|mega|uno|nano/i.test(String(p.type || ""))));
        const brPart = parts.find(p => p && (p.id === "esp_bridge" || /esp32|esp8266/i.test(String(p.type || ""))));
        return [
          mcu ? { label: mcuPart ? label(mcuPart) : (node.ino_file || "MCU"), file: node.ino_file || "", code: mcu } : null,
          bridge ? { label: brPart ? label(brPart) : (node.companion_ino_file || "Bridge"), file: node.companion_ino_file || "", code: bridge } : null
        ].filter(Boolean);
      }
      let busCache = { key: "", messages: [], report: [] };
      function busState() {
        const eps = busEndpoints();
        const key = eps.map(e => e.label + ":" + e.code.length + ":" + e.code.slice(0, 64)).join("|");
        if (busCache.key !== key) {
          busCache = { key, messages: window.simideBusTimingMessages(eps), report: window.simideBusReportFor(eps) };
        }
        return busCache;
      }
      window.simideBusReport = function () { return busState(); };
      function simideBusTimingRule(ctx) {
        if (ctx && ctx.isRoot === false) return [];
        try { return busState().messages; } catch (e) { return []; }
      }
      simideBusTimingRule.ruleId = "simide-bus-timing";
      window.SIMIDE_ERC_RULES = window.SIMIDE_ERC_RULES || [];
      if (!window.SIMIDE_ERC_RULES.some(r => r && r.ruleId === simideBusTimingRule.ruleId)) window.SIMIDE_ERC_RULES.push(simideBusTimingRule);

      // ---- Analyzer views (SVG, theme-neutral colours)
      const COLORS = ["#22d3ee", "#34d399", "#fbbf24", "#f472b6", "#a78bfa", "#fb923c", "#60a5fa", "#4ade80"];
      window.simideAnalyzerState = simideBind__("simideAnalyzerState", simideAnalyzerState || { source: "live", lanes: null, plotLanes: null });

      function currentTrace() {
        const st = simideAnalyzerState;
        return (st.source === "scenario" && st.scenarioTrace) ? st.scenarioTrace : simideTrace;
      }
      function defaultDigitalLanes(tr) {
        const keys = tr.keys();
        const pins = keys.filter(k => k.startsWith("pin:") && tr.lane(k).points.length > 0).slice(0, 10);
        const states = keys.filter(k => /^(mega[12])\.(state_|override_state|data_src|mode$)/.test(k)).slice(0, 4);
        return pins.concat(states).slice(0, 14);
      }
      function defaultPlotLanes(tr) {
        const keys = tr.keys();
        const plots = keys.filter(k => k.startsWith("plot:"));
        if (plots.length) return plots.slice(0, 6);
        return keys.filter(k => {
          const l = tr.lane(k);
          return l.kind === "analog" && /(gl|level|temp|_cm|pct|age)/i.test(k) && l.points.length > 1;
        }).slice(0, 6);
      }
      function timeWindow(tr, spanS) {
        const tEnd = Math.max(1, tr.t);
        const span = Math.max(10, spanS || 120);
        return [Math.max(0, tEnd - span), tEnd];
      }

      window.simideRenderLogicAnalyzer = simideBind__("simideRenderLogicAnalyzer", function (hostId, opts) {
        const host = document.getElementById(hostId || "logicAnalyzerView");
        if (!host) return;
        const tr = (opts && opts.trace) || currentTrace();
        const st = simideAnalyzerState;
        let lanes = (st.lanes && st.lanes.length ? st.lanes : defaultDigitalLanes(tr)).filter(k => tr.lane(k));
        const [t0, t1] = timeWindow(tr, st.spanS);
        const W = 760, labelW = 210, laneH = 22, top = 18;
        const x = t => labelW + ((t - t0) / Math.max(1e-9, t1 - t0)) * (W - labelW - 8);
        const H2 = top + lanes.length * laneH + 8;
        const parts = [];
        parts.push(`<svg viewBox="0 0 ${W} ${H2}" width="100%" role="img" aria-label="Logic analyzer" data-simide-analyzer="logic" style="font-family:ui-monospace,monospace">`);
        for (let s = Math.ceil(t0 / 10) * 10; s <= t1; s += 10) {
          parts.push(`<line x1="${x(s).toFixed(1)}" y1="${top - 4}" x2="${x(s).toFixed(1)}" y2="${H2 - 4}" stroke="#334155" stroke-width="0.5"/>`);
          parts.push(`<text x="${x(s).toFixed(1)}" y="11" fill="#94a3b8" font-size="9" text-anchor="middle">${s}s</text>`);
        }
        lanes.forEach((k, i) => {
          const lane = tr.lane(k);
          const y0 = top + i * laneH;
          const yHi = y0 + 4, yLo = y0 + laneH - 6;
          parts.push(`<text x="4" y="${y0 + laneH / 2 + 3}" fill="#cbd5e1" font-size="10">${H(String(lane.label).slice(0, 34))}</text>`);
          const col = COLORS[i % COLORS.length];
          if (lane.kind === "text") {
            let prev = traceValueSafe(lane, t0), px = x(t0);
            const segs = lane.points.filter(p => p[0] > t0 && p[0] <= t1).concat([[t1, null]]);
            segs.forEach(([tt, vv]) => {
              const nx = x(tt);
              parts.push(`<rect x="${px.toFixed(1)}" y="${yHi}" width="${Math.max(0, nx - px).toFixed(1)}" height="${yLo - yHi}" fill="none" stroke="${col}" stroke-width="1"/>`);
              if (nx - px > 24 && prev !== undefined) parts.push(`<text x="${(px + 3).toFixed(1)}" y="${yLo - 3}" fill="${col}" font-size="9">${H(String(prev).slice(0, 14))}</text>`);
              px = nx; prev = vv;
            });
          } else {
            let v = traceValueSafe(lane, t0);
            let d = `M${x(t0).toFixed(1)},${(v ? yHi : yLo)}`;
            lane.points.filter(p => p[0] > t0 && p[0] <= t1).forEach(([tt, vv]) => {
              d += ` L${x(tt).toFixed(1)},${(v ? yHi : yLo)} L${x(tt).toFixed(1)},${(vv ? yHi : yLo)}`;
              v = vv;
            });
            d += ` L${x(t1).toFixed(1)},${(v ? yHi : yLo)}`;
            parts.push(`<path d="${d}" fill="none" stroke="${col}" stroke-width="1.6"/>`);
          }
        });
        if (!lanes.length) parts.push(`<text x="${W / 2}" y="${top + 14}" fill="#94a3b8" font-size="11" text-anchor="middle">No signal recorded yet — start the simulation or run a scenario.</text>`);
        parts.push(`</svg>`);
        host.innerHTML = parts.join("");
        st.renderedLanes = lanes;
      });
      function traceValueSafe(lane, t) { return window.simideTraceValueAt(lane, t); }

      window.simideRenderSerialPlotter = simideBind__("simideRenderSerialPlotter", function (hostId, opts) {
        const host = document.getElementById(hostId || "serialPlotterView");
        if (!host) return;
        const tr = (opts && opts.trace) || currentTrace();
        const st = simideAnalyzerState;
        const lanes = (st.plotLanes && st.plotLanes.length ? st.plotLanes : defaultPlotLanes(tr)).filter(k => tr.lane(k));
        const [t0, t1] = timeWindow(tr, st.spanS);
        let lo = Infinity, hi = -Infinity;
        lanes.forEach(k => tr.lane(k).points.forEach(([tt, v]) => { if (tt >= t0 - 1 && Number.isFinite(Number(v))) { lo = Math.min(lo, Number(v)); hi = Math.max(hi, Number(v)); } }));
        if (!Number.isFinite(lo)) { lo = 0; hi = 1; }
        if (hi - lo < 1e-6) { hi += 1; lo -= 1; }
        const W = 760, Hh = 200, padL = 46, padT = 10, padB = 18;
        const x = t => padL + ((t - t0) / Math.max(1e-9, t1 - t0)) * (W - padL - 8);
        const y = v => padT + (1 - (v - lo) / (hi - lo)) * (Hh - padT - padB);
        const parts = [`<svg viewBox="0 0 ${W} ${Hh}" width="100%" role="img" aria-label="Serial plotter" data-simide-analyzer="plot" style="font-family:ui-monospace,monospace">`];
        for (let i = 0; i <= 4; i++) {
          const v = lo + (hi - lo) * i / 4;
          parts.push(`<line x1="${padL}" y1="${y(v).toFixed(1)}" x2="${W - 8}" y2="${y(v).toFixed(1)}" stroke="#334155" stroke-width="0.5"/>`);
          parts.push(`<text x="${padL - 4}" y="${(y(v) + 3).toFixed(1)}" fill="#94a3b8" font-size="9" text-anchor="end">${+v.toFixed(1)}</text>`);
        }
        lanes.forEach((k, i) => {
          const lane = tr.lane(k);
          let v = traceValueSafe(lane, t0);
          let d = v === undefined ? "" : `M${x(t0).toFixed(1)},${y(Number(v)).toFixed(1)}`;
          lane.points.filter(p => p[0] > t0 && p[0] <= t1).forEach(([tt, vv]) => {
            d += d ? ` L${x(tt).toFixed(1)},${y(Number(v)).toFixed(1)} L${x(tt).toFixed(1)},${y(Number(vv)).toFixed(1)}` : `M${x(tt).toFixed(1)},${y(Number(vv)).toFixed(1)}`;
            v = vv;
          });
          if (v !== undefined) d += ` L${x(t1).toFixed(1)},${y(Number(v)).toFixed(1)}`;
          const col = COLORS[i % COLORS.length];
          if (d) parts.push(`<path d="${d}" fill="none" stroke="${col}" stroke-width="1.6"/>`);
          parts.push(`<text x="${padL + 6 + i * 120}" y="${Hh - 4}" fill="${col}" font-size="10">■ ${H(String(lane.label).slice(0, 18))}</text>`);
        });
        if (!lanes.length) parts.push(`<text x="${W / 2}" y="${Hh / 2}" fill="#94a3b8" font-size="11" text-anchor="middle">No numeric signal yet. Serial lines like "temp:31.5,level:120" are plotted automatically.</text>`);
        parts.push(`</svg>`);
        host.innerHTML = parts.join("");
        st.renderedPlotLanes = lanes;
      });

      window.simideRenderBusTiming = simideBind__("simideRenderBusTiming", function (hostId) {
        const host = document.getElementById(hostId || "busTimingView");
        if (!host) return;
        const bus = busState();
        if (!bus.report.length) { host.innerHTML = `<div class="text-[11px] text-slate-400">No firmware loaded for the active node — load an .ino to see UART / RS485 timing.</div>`; return; }
        const rows = [];
        bus.report.forEach(ep => {
          ep.ports.forEach(p => {
            const tm = p.timing;
            const rs = p.rs485;
            rows.push(`<tr data-bus-port="${H(ep.label + ":" + p.port)}">
              <td class="px-1.5 py-1 mono text-slate-200">${H(ep.label)}</td>
              <td class="px-1.5 py-1 mono">${H(p.port)}${p.usb ? ' <span class="text-slate-500">(USB)</span>' : ""}</td>
              <td class="px-1.5 py-1 mono">${H(p.baud)} ${H(tm ? tm.format : p.config)}</td>
              <td class="px-1.5 py-1 mono">${tm ? tm.charUs.toFixed(1) + " µs" : "—"}</td>
              <td class="px-1.5 py-1 mono">${tm ? (p.frame.max + " B ≈ " + (p.frameUs / 1000).toFixed(2) + " ms") : "—"}</td>
              <td class="px-1.5 py-1 mono">${tm ? (tm.t35Us / 1000).toFixed(2) + " ms" : "—"}</td>
              <td class="px-1.5 py-1 mono">${p.usb ? "—" : (rs ? H(rs.deSymbol) + (rs.flushAfterLastWrite ? " · flush ✓" : " · <span class='text-rose-300'>no flush</span>") : '<span class="text-slate-400">auto-direction / none</span>')}</td>
            </tr>`);
          });
        });
        const msgs = bus.messages.map(m => `<div class="border-l-2 ${m.severity === "error" ? "border-rose-500 text-rose-300" : "border-amber-400 text-amber-300"} pl-2 text-[11px]">[${m.severity === "error" ? "E" : "W"}] ${H(m.code)} — ${H(m.text)}</div>`).join("");
        // Frame timeline for the first DE-controlled port (else the first non-USB port)
        let tlHtml = "";
        const pick = (() => { for (const ep of bus.report) for (const p of ep.ports) if (p.rs485) return { ep, p }; for (const ep of bus.report) for (const p of ep.ports) if (!p.usb) return { ep, p }; return null; })();
        if (pick && pick.p.timing) {
          const rs = pick.p.rs485;
          const tl = window.simideRs485FrameTimeline({ baud: pick.p.baud, config: pick.p.config, bytes: Math.min(pick.p.frame.max, 256), deLeadUs: rs && rs.delaysUs[0] || 0, deTailUs: rs && rs.delaysUs[1] || 0, flush: rs ? rs.flushAfterLastWrite : true });
          const W = 760, labelW = 60, total = tl.totalUs * 1.05;
          const x = us => labelW + (us / total) * (W - labelW - 8);
          const lane = (name, y, segs) => {
            let d = `M${x(0)},${y + 14}`;
            let v = 0;
            segs.forEach(([t, vv]) => { d += ` L${x(t).toFixed(1)},${y + (v ? 2 : 14)} L${x(t).toFixed(1)},${y + (vv ? 2 : 14)}`; v = vv; });
            d += ` L${x(total).toFixed(1)},${y + (v ? 2 : 14)}`;
            return `<text x="2" y="${y + 11}" fill="#cbd5e1" font-size="10">${name}</text><path d="${d}" fill="none" stroke="#22d3ee" stroke-width="1.5"/>`;
          };
          const bytesSvg = tl.byteMarks.slice(0, 256).map(([t, ok]) => `<rect x="${x(t).toFixed(1)}" y="40" width="${Math.max(0.6, x(t + tl.timing.charUs) - x(t) - 0.4).toFixed(1)}" height="12" fill="${ok > 0 ? "#34d399" : "#f43f5e"}" opacity="0.75"/>`).join("");
          tlHtml = `<div class="text-[11px] text-slate-300 mt-2">Frame timeline — ${H(pick.ep.label)} ${H(pick.p.port)}: ${tl.bytes} B at ${pick.p.baud} baud = ${(tl.txEndUs - tl.txStartUs) / 1000 >= 1 ? ((tl.txEndUs - tl.txStartUs) / 1000).toFixed(2) + " ms" : (tl.txEndUs - tl.txStartUs).toFixed(0) + " µs"}${tl.truncatedBytes ? ` · <span class="text-rose-300">${tl.truncatedBytes} bytes cut off (DE released early)</span>` : ""}</div>
            <svg viewBox="0 0 ${W} 60" width="100%" role="img" aria-label="RS485 frame timeline" data-simide-analyzer="bus" style="font-family:ui-monospace,monospace">
              ${rs ? lane("DE/RE", 2, tl.lanes.DE) : `<text x="2" y="13" fill="#94a3b8" font-size="10">DE/RE: none (auto-direction transceiver or direct UART)</text>`}${lane("TX", 20, tl.lanes.TX)}
              <text x="2" y="50" fill="#cbd5e1" font-size="10">bytes</text>${bytesSvg}
            </svg>`;
        }
        host.innerHTML = `
          <div class="overflow-x-auto"><table class="w-full text-[11px] text-slate-300" data-simide-bus-table="1">
            <thead><tr class="text-slate-400 text-left"><th class="px-1.5">Device</th><th class="px-1.5">Port</th><th class="px-1.5">Baud / format</th><th class="px-1.5">1 byte</th><th class="px-1.5">Largest frame</th><th class="px-1.5">t3.5</th><th class="px-1.5">DE/RE</th></tr></thead>
            <tbody>${rows.join("")}</tbody></table></div>
          <div class="space-y-1 mt-1">${msgs || '<div class="text-[11px] text-emerald-300">No bus timing problems found (ERC-BUS-001..003).</div>'}</div>
          ${tlHtml}`;
      });

      let liveTimer = 0;
      window.simideRefreshAnalyzerLive = simideBind__("simideRefreshAnalyzerLive", function () {
        const st = simideAnalyzerState;
        if (st.source !== "live") return;
        const now = Date.now();
        if (now - liveTimer < 900) return;
        liveTimer = now;
        simideRenderLogicAnalyzer();
        simideRenderSerialPlotter();
      });

      window.simideDownloadTrace = simideBind__("simideDownloadTrace", function (format) {
        const tr = currentTrace();
        const keys = (simideAnalyzerState.renderedLanes || []).concat(simideAnalyzerState.renderedPlotLanes || []);
        const text = format === "vcd" ? window.simideTraceToVcd(tr, keys, { date: new Date().toISOString() }) : window.simideTraceToCsv(tr, keys);
        const blob = new Blob([text], { type: format === "vcd" ? "text/plain;charset=utf-8" : "text/csv;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `simide_trace_${Date.now()}.${format === "vcd" ? "vcd" : "csv"}`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        return text.length;
      });
    })();
