import "./04d_ble_virtual.js";
import { currentSchematic, getRootMainSchematic, simState } from "./02_boards_and_subassembly_presets.js";
import { isMcuBoardPart, showToast } from "./03_canvas_svg_and_wiring.js";
import { simideRenderLiveCanvas } from "./03b4_part_render_api_and_live_canvas.js";
import { simideEscapeHtml } from "./00_simide_core_utils.js";
import { SimIdeAvr8Engine } from "./04_json_sync_and_firmware_sim.js";
import { simideBleCanvasValue } from "./04d_ble_virtual.js";
import { SimideAvrTwin, simideAvrBoardSpec } from "./04f_avr_emulator.js";
import { setSimIdeSimulationEngine } from "./05b_project_tree_sidebar.js";
import { simideCurrent__triggerCanvasPanelButton, simideSwap__triggerCanvasPanelButton } from "./05_project_tree_and_node_bundle.js";
// FND-A2 M2 step C: names this module publishes on window, also exported (tools/refactor/promote_window_names.js)
export let simideGenericPanelHtml, simideSwitchLevel, simideTwin, simideTwinApplyPartAttrs;
function simideBind__(name, value) {
  switch (name) {
    case "simideGenericPanelHtml":
      simideGenericPanelHtml = value;
      break;
    case "simideSwitchLevel":
      simideSwitchLevel = value;
      break;
    case "simideTwin":
      simideTwin = value;
      break;
    case "simideTwinApplyPartAttrs":
      simideTwinApplyPartAttrs = value;
      break;
  }
  return value;
}
// SimIDE Studio v3.0 — Module 04e: shared firmware twin client + live circuit effects on the Canvas (Request 133)
// --------------------------------------------------------------------------------------------------
// Purpose:
//   1. window.simideTwin — ONE client for the host "firmware twin" (bridge /sim/hostfw/*, P132). Owners ("canvas" =
//      ▶ Start Simulation, "ble" = BLE dashboard) share the same running process; it stops when the last owner leaves.
//      It polls events, keeps the GPIO outputs / pin modes, and feeds the Canvas inputs (switches, operator-panel
//      buttons, DS18B20 temperature) to the firmware.
//   2. Part states from the firmware: relay channels (IN<n>, trigger level), MOSFET driver, fan behind it, LEDs and the
//      generated operator panel (LEDs lit, momentary buttons) — written to part.attrs so the existing renderers show it.
//   3. Live circuit effects (both Wiring and Schematic views), drawn as an overlay <g id="simideLiveFx"> inside
//      #schematicSvgLayer: conductor colour by voltage (supply / 0 V / logic HIGH / LOW / data), moving dots where
//      current flows (direction source → load), small value labels at the MCU pins (HIGH / LOW / PWM / °C).
//   The overlay only re-renders when the firmware / input state or the wire layer changes; dots move by CSS animation,
//   so the simulation tick budget (QA R11.1 < 16 ms) is not touched. Paper Space / PDF stay static.
// Main globals: window.simideTwin, window.simideTwinApplyPartAttrs, window.simideLiveFxRefresh, window.simideLiveFxModel.
(function () {
  "use strict";
  const H = v => (typeof simideEscapeHtml === "function" ? simideEscapeHtml(v) : String(v == null ? "" : v));

  // ---------------------------------------------------------------------------------------------------------------
  // 1. Firmware twin client — P135 (TWIN-ALL): one twin per MCU on the Canvas (main + companion, …), all polled in
  //    one request; GPIO state is kept per MCU part under "<mcuPartId>:<gpio>" keys. UARTs of twins that open ports
  //    with the same baud rate are linked automatically (bridge routes the bytes).
  // ---------------------------------------------------------------------------------------------------------------
  function bridgeBase() {
    const st = typeof simState !== "undefined" ? simState : null;
    if (st && st.bridgeUrl) return String(st.bridgeUrl).replace(/\/$/, "");
    if (window.location && /^https?:/i.test(window.location.origin)) return window.location.origin.replace(/\/$/, "");
    return "http://127.0.0.1:5055";
  }
  function call(route, body) {
    return fetch(bridgeBase() + route, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body || {}) }).then(r => r.json());
  }
  const twins = {};   // tid -> { tid, mcuId, nodeId, role, state, reason, seq, outputs, modes, uarts, display, key, owners, startPromise, httpPort }
  // aggregate view used by the effects: outputs / modes keyed "<mcuPartId>:<gpio>"
  const twin = { state: "off", reason: "", outputs: {}, modes: {}, displays: {}, version: 0, subs: new Set(), timer: null, inputTimer: null, polling: false, lastInputs: "", links: "" };
  function emit(e) { twin.subs.forEach(fn => { try { fn(e); } catch (err) { /* subscriber error must not stop the poller */ } }); }
  function rebuild() {
    const outs = {}, modes = {}, displays = {};
    let state = "off", reason = "";
    Object.values(twins).forEach(t => {
      if (t.state === "running") {
        state = "running";
        Object.keys(t.outputs).forEach(g => { outs[t.mcuId + ":" + g] = t.outputs[g]; });
        Object.keys(t.modes).forEach(g => { modes[t.mcuId + ":" + g] = t.modes[g]; });
        if (t.display) displays[t.mcuId] = t.display;
      } else if (t.state === "building" && state !== "running") state = "building";
      else if (t.state === "failed" && state === "off") { state = "failed"; reason = t.reason; }
    });
    twin.state = state; twin.reason = reason; twin.outputs = outs; twin.modes = modes; twin.displays = displays;
  }
  function changed() {
    rebuild(); twin.version++; scheduleFx();
    if (SimIdeAvr8Engine && typeof SimIdeAvr8Engine.updateAvr8TelemetryUi === "function") SimIdeAvr8Engine.updateAvr8TelemetryUi();
  }
  function onEvent(t, e) {
    if (e.ev === "gpio") t.outputs[e.pin] = { v: e.v };
    else if (e.ev === "pwm") t.outputs[e.pin] = { v: e.duty > 0 ? 1 : 0, pwm: e.duty };
    else if (e.ev === "mode") t.modes[e.pin] = e.mode;
    else if (e.ev === "display") t.display = { power: e.power, lines: e.lines || [] };
    else if (e.ev === "uart_begin") t.uarts[e.port] = e.baud;
    else if (e.ev === "http_server") t.httpPort = e.port;
    else if (e.ev === "exit") { t.state = "stopped"; t.reason = e.reason || "stopped"; }
    else if (e.ev === "uart") { routeUart(t, e); return; }
    else if (e.ev === "stats") { t.mhz = e.mhz; t.cycles = e.cycles; return; } // bridge ↔ bridge is routed by the bridge; emulator links here
    else { emit(Object.assign({ tid: t.tid }, e)); return; }
    changed();
    emit(Object.assign({ tid: t.tid }, e));
  }
  function poll() {
    const live = Object.values(twins).filter(t => t.state === "running" && t.engine !== "avr8js");
    if (!live.length || twin.polling) return;
    twin.polling = true;
    const since = {};
    live.forEach(t => { since[t.tid] = t.seq; });
    call("/sim/hostfw/events", { id: "*", since }).then(r => {
      twin.polling = false;
      if (!r || !r.twins) return;
      live.forEach(t => {
        const x = r.twins[t.tid];
        if (!x) return;
        (x.events || []).forEach(e => { t.seq = Math.max(t.seq, e.seq || 0); onEvent(t, e); });
        if (!x.running && t.state === "running") { t.state = "stopped"; t.reason = t.reason || "process ended"; changed(); emit({ tid: t.tid, ev: "exit", reason: t.reason }); }
      });
      autoLink();
    }).catch(() => { twin.polling = false; });
  }
  // UART bytes from one twin to its linked partner when an emulator (browser worker) is on either side
  function routeUart(t, e) {
    (twin.linkList || []).forEach(([a, pa, b, pb]) => {
      let to = null, port = null;
      if (a === t.tid && pa === Number(e.port)) { to = twins[b]; port = pb; }
      else if (b === t.tid && pb === Number(e.port)) { to = twins[a]; port = pa; }
      if (!to || to.state !== "running") return;
      if (to.engine === "avr8js") to.emu.input({ rx: { port, hex: e.hex } });
      else if (t.engine === "avr8js") call("/sim/hostfw/send", { id: to.tid, lines: ["R " + port + " " + e.hex] }).catch(() => {});
    });
  }
  // UART links between the running twins of a node: ports (not the Serial monitor) opened at the same baud rate
  function autoLink() {
    const live = Object.values(twins).filter(t => t.state === "running");
    const links = [], used = new Set();
    for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) {
      const a = live[i], b = live[j];
      if (a.nodeId !== b.nodeId) continue;
      Object.keys(a.uarts).forEach(pa => {
        if (pa === "0" || used.has(a.tid + pa)) return;
        const pb = Object.keys(b.uarts).find(p => p !== "0" && !used.has(b.tid + p) && b.uarts[p] === a.uarts[pa]);
        if (pb === undefined) return;
        used.add(a.tid + pa); used.add(b.tid + pb);
        links.push([a.tid, Number(pa), b.tid, Number(pb)]);
      });
    }
    const sig = JSON.stringify(links);
    if (sig === twin.links) return;
    twin.links = sig;
    twin.linkList = links;
    const isEmu = id => twins[id] && twins[id].engine === "avr8js";
    call("/sim/hostfw/link", { links: links.filter(l => !isEmu(l[0]) && !isEmu(l[2])) }).catch(() => {});
    if (links.length) emit({ ev: "links", links });
  }
  // Canvas -> firmware inputs, per MCU part
  function rootSchem() {
    return (typeof getRootMainSchematic === "function" && getRootMainSchematic()) || (typeof currentSchematic !== "undefined" ? currentSchematic : null);
  }
  function canvasInputs(mcuId) {
    const pins = {};
    const s = rootSchem(), pulses = {}, sensors = [];
    const parts = (s && s.parts) || [];
    liveConns(s).forEach(c => {
      const a = String(c[0]).split(":"), b = String(c[1]).split(":");
      [[a, b], [b, a]].forEach(([me, other]) => {
        const mcu = parts.find(p => p && p.id === me[0]);
        if (!mcu || !isMcu(mcu) || (mcuId && mcu.id !== mcuId)) return;
        const g = mcuPinNum(mcu, me[1]);
        const part = parts.find(p => p && p.id === other[0]);
        if (g === null || !part || !part.attrs || isMcu(part)) return;
        if (/^ECHO$/i.test(other[1]) && /sr04|ultrason|hcsr|jsn/i.test(String(part.type || ""))) {
          const cm = parseFloat(part.attrs.distance);
          if (Number.isFinite(cm)) {
            pulses[g] = Math.round(cm * 58);
            const trig = liveConns(s).map(c2 => [String(c2[0]).split(":"), String(c2[1]).split(":")]).map(([x, y]) => (x[0] === part.id && /^TRIG$/i.test(x[1]) && y[0] === mcu.id) ? y : ((y[0] === part.id && /^TRIG$/i.test(y[1]) && x[0] === mcu.id) ? x : null)).find(Boolean);
            const tg = trig ? mcuPinNum(mcu, trig[1]) : null;
            if (tg !== null) sensors.push({ trig: tg, echo: g, us: Math.round(cm * 58) });
          }
        } else if (/switch|button|reed|float|pir|limit/i.test(String(part.type || ""))) {
          const lv = switchLevel(part, s);
          if (lv !== null) pins[g] = lv;
        }
      });
    });
    Object.keys(legacyPress).forEach(k => { const [m, g] = k.split(":"); if (!mcuId || m === mcuId) pins[g] = 0; });
    // generated operator panel: a pressed momentary button pulls its pin to 0 V (INPUT_PULLUP wiring)
    parts.forEach(p => {
      if (!p || p.type !== "part-operator-panel-vertical" || !p.attrs) return;
      const mp = mcuPinsOf(s, p);
      Object.keys(p.attrs).forEach(k => {
        const m = k.match(/^btn_(\w+)$/);
        if (!m || mp[m[1]] === undefined) return;
        const [mid, g] = mp[m[1]].split(":");
        if (!mcuId || mid === mcuId) pins[g] = p.attrs[k] === "1" ? 0 : 1;
      });
    });
    let t = typeof simideBleCanvasValue === "function" ? simideBleCanvasValue({ kind: "temp", scale: 100 }) : null;
    if (t === null || t === undefined) { // a DS18B20 on the Canvas with no temperature set reads room temperature (25 °C)
      if (parts.some(p => p && /ds18b20|tmp102/i.test(String(p.type || "")))) t = 2500;
    }
    return { pins, pulses, sensors, temp: t === null || t === undefined ? null : t / 100 };
  }
  const legacyPress = {};
  const LEGACY_BTN_PIN = { oled: "A0", mode: "A1", pump_a: "A2", pump_b: "A3", pump_sub: "A4" };
  function wrapLegacyPanel() {
    const orig = simideCurrent__triggerCanvasPanelButton();
    if (typeof orig !== "function" || orig.__simideTwin) return;
    const wrapped = function (act) {
      const s = rootSchem(), mcu = (s && s.parts || []).find(p => isMcu(p) && Object.values(twins).some(t => t.mcuId === p.id && t.role === "mcu" && t.state === "running"));
      if (mcu && LEGACY_BTN_PIN[act]) {
        const g = mcuPinNum(mcu, LEGACY_BTN_PIN[act]);
        if (g !== null) { const k = mcu.id + ":" + g; legacyPress[k] = 1; pushInputs(true); setTimeout(() => { delete legacyPress[k]; pushInputs(true); }, 350); return; }
      }
      return orig.apply(this, arguments);
    };
    wrapped.__simideTwin = true;
    simideSwap__triggerCanvasPanelButton(wrapped);
  }
  setInterval(wrapLegacyPanel, 1000);
  function pushInputs(force) {
    const all = {};
    Object.values(twins).forEach(t => {
      if (t.state !== "running") return;
      const inp = canvasInputs(t.mcuId), snap = JSON.stringify(inp);
      all[t.mcuId] = inp;
      if (!force && snap === t.lastInputs) return;
      t.lastInputs = snap;
      if (t.engine === "avr8js") t.emu.input({ pins: inp.pins, sensors: inp.sensors });
      else call("/sim/hostfw/send", { id: t.tid, inputs: inp }).catch(() => {});
    });
    twin.lastInputs = JSON.stringify(Object.values(all)[0] || {});
    scheduleFx();
  }
  function ensureTimers() {
    if (!twin.timer) twin.timer = setInterval(poll, 150);
    if (!twin.inputTimer) twin.inputTimer = setInterval(() => pushInputs(false), 300);
  }
  function startTwin(tid, code, opts) {
    const t = twins[tid] || (twins[tid] = { tid, mcuId: opts.mcuId || "mcu1", nodeId: opts.nodeId || "", role: opts.role || "mcu", state: "off", reason: "",
      seq: 0, outputs: {}, modes: {}, uarts: {}, owners: new Set(), key: "", startPromise: null, lastInputs: "" });
    t.owners.add(opts.owner || "canvas");
    if (opts.mcuId) t.mcuId = opts.mcuId;
    const key = (opts.filename || "") + "\u0001" + (opts.board || "") + "\u0001" + String(code || "").length + "\u0001" + String(code || "").slice(0, 64) + String(code || "").slice(-64);
    if (t.state === "running" && t.key === key && !opts.restart) return Promise.resolve({ ok: true, reused: true, cached: true, id: tid });
    if (t.startPromise && t.key === key) return t.startPromise;
    t.key = key; t.state = "building"; t.reason = ""; changed();
    emit({ tid, ev: "building" });
    const isAvr = typeof simideAvrBoardSpec === "function" && !!simideAvrBoardSpec(opts.board || "");
    const wantEmu = isAvr && avrEngine() === "emulator";
    const host = wantEmu ? Promise.resolve({ ok: false, reason: "emulator_selected", message: "AVR emulator selected" })
      : call("/sim/hostfw/start", { id: tid, code, filename: opts.filename || "firmware.ino", board_id: opts.board || "simide-esp32-devkit-v1", inputs: canvasInputs(t.mcuId), reuse: !opts.restart });
    t.startPromise = host
      .then(r => (r && r.ok) || !isAvr ? r : startEmulator(t, code, opts, r)) // P136: AVR without a host twin → real binary in avr8js
      .then(r => {
        t.startPromise = null;
        if (!t.owners.size) { call("/sim/hostfw/stop", { id: tid }).catch(() => {}); t.state = "off"; changed(); return r; }
        if (r && r.ok && r.engine === "avr8js") { t.state = "running"; t.lastInputs = ""; ensureTimers(); }
        else if (r && r.ok) {
          t.engine = "host";
          t.state = "running"; t.seq = 0; t.outputs = {}; t.modes = {}; t.uarts = {}; t.lastInputs = "";
          ensureTimers();
          if (r.reused) call("/sim/hostfw/events", { id: tid, since: 1e12 }).then(x => { // join a running twin: take its current state
            if (!x || !x.state) return;
            Object.assign(t.outputs, x.state.outputs || {}); Object.assign(t.modes, x.state.modes || {}); Object.assign(t.uarts, x.state.uarts || {});
            t.seq = Math.max(t.seq, x.seq || 0); changed();
          }).catch(() => {});
        } else { t.state = "failed"; t.reason = (r && r.message) || "host build failed"; if (r && r.detail) console.warn("[SimIDE firmware twin " + tid + "]", r.detail); }
        changed();
        emit({ tid, ev: "started", result: r });
        return Object.assign({ id: tid }, r);
      })
      .catch(() => { t.startPromise = null; t.state = "failed"; t.reason = "SimIDE bridge not reachable"; changed(); emit({ tid, ev: "started", result: { ok: false, message: t.reason } }); return { ok: false, message: t.reason, id: tid }; });
    return t.startPromise;
  }
  // AVR engine: "twin" (host build, default; the emulator is the automatic fallback) or "emulator" (always avr8js)
  // the Settings › Simulation engine selector (simState.simEngine, saved per project): "avr8js" = AVR emulator
  function avrEngine() { return (typeof simState !== "undefined" && simState.simEngine === "avr8js") ? "emulator" : "twin"; }
  function startEmulator(t, code, opts, hostResult) {
    if (typeof SimideAvrTwin !== "function") return Promise.resolve(hostResult || { ok: false, message: "AVR emulator not loaded" });
    return call("/sim/avr/hex", { code, filename: opts.filename || "firmware.ino", board_id: opts.board }).then(h => {
      if (!h || !h.ok) return { ok: false, message: (hostResult && hostResult.message ? hostResult.message + "; " : "") + "AVR compile: " + ((h && h.message) || "failed"), detail: h && h.detail };
      if (t.emu) t.emu.stop();
      t.engine = "avr8js"; t.seq = 0; t.outputs = {}; t.modes = {}; t.uarts = {};
      t.emu = new SimideAvrTwin(ev => onEvent(t, ev));
      t.emu.load(h.hex, opts.board);
      t.emu.input(Object.assign({}, canvasInputs(t.mcuId)));
      return { ok: true, engine: "avr8js", cached: h.cached, seconds: h.seconds || 0, fallbackFrom: hostResult && hostResult.reason !== "emulator_selected" ? hostResult.message : null };
    }).catch(() => hostResult || { ok: false, message: "SimIDE bridge not reachable" });
  }
  function stopTwin(tid, owner) {
    const t = twins[tid];
    if (!t) return;
    t.owners.delete(owner || "canvas");
    if (t.owners.size) return;
    const was = t.state;
    delete twins[tid];
    if (t.emu) { t.emu.stop(); t.emu = null; }
    else if (was === "running" || was === "building") call("/sim/hostfw/stop", { id: tid }).catch(() => {});
    if (!Object.keys(twins).length) {
      if (twin.timer) { clearInterval(twin.timer); twin.timer = null; }
      if (twin.inputTimer) { clearInterval(twin.inputTimer); twin.inputTimer = null; }
      twin.links = "";
      clearPartAttrs();
    }
    changed();
  }
  // ---- MCUs of the active node and their firmware ----
  function activeNode() {
    const t = typeof simState !== "undefined" ? simState.projectTree : null;
    return t ? ((t.nodes || []).find(n => n.id === t.active_node_id) || (t.nodes || [])[0]) : null;
  }
  function boardForPart(p, fallback) {
    const t = String((p && p.type) || "").toLowerCase();
    if (/c3/.test(t)) return "simide-esp32-c3-supermini";
    if (/esp32/.test(t)) return "simide-esp32-devkit-v1";
    if (/mega/.test(t)) return "simide-arduino-mega";
    if (/uno/.test(t)) return "simide-arduino-uno";
    if (/nano/.test(t)) return "simide-arduino-nano";
    return fallback || "simide-esp32-devkit-v1";
  }
  const fname = f => String(f || "firmware.ino").split(/[\\/]/).pop();
  // [{tid, mcuId, role, code, filename, board}] — the node's main firmware on its main MCU part, the companion firmware
  // (ESP bridge) on the other MCU part; any further MCU part without firmware gets no twin.
  function nodeTwinPlan(n) {
    if (!n) return [];
    const s = rootSchem();
    const mcus = ((s && s.parts) || []).filter(isMcu);
    const plan = [];
    const hasComp = !!(n.companion_ino_content && String(n.companion_ino_content).trim());
    const compPart = hasComp ? (mcus.find(p => p.id === "esp_bridge") || mcus.find(p => /esp32|c3/i.test(String(p.type || "")) && boardForPart(p) !== n.board_id && mcus.length > 1)) : null;
    const mainPart = mcus.find(p => p !== compPart) || mcus[0];
    if (n.ino_content && mainPart) plan.push({ tid: n.id + "/mcu", mcuId: mainPart.id, role: "mcu", code: n.ino_content, filename: fname(n.ino_file), board: n.board_id || boardForPart(mainPart) });
    if (hasComp && compPart) plan.push({ tid: n.id + "/bridge", mcuId: compPart.id, role: "bridge", code: n.companion_ino_content, filename: fname(n.companion_ino_file), board: boardForPart(compPart) });
    return plan;
  }
  function bleTid() { const n = activeNode(); return (n ? n.id : "node") + "/mcu"; }
  function bleTwin() { return twins[bleTid()] || null; }
  // window.simideTwin: the BLE dashboard (src/04d) talks to the active node's main twin through this facade
  window.simideTwin = simideBind__("simideTwin", {
    get state() { const t = bleTwin(); return t ? t.state : "off"; },
    get reason() { const t = bleTwin(); return t ? t.reason : ""; },
    get outputs() { const t = bleTwin(); return t ? t.outputs : {}; },
    get modes() { const t = bleTwin(); return t ? t.modes : {}; },
    get version() { return twin.version; },
    get id() { return bleTid(); },
    running() { const t = bleTwin(); return !!(t && t.state === "running"); },
    owners() { const t = bleTwin(); return t ? Array.from(t.owners) : []; },
    get avrEngine() { return avrEngine(); },
    setAvrEngine(v) { if (typeof setSimIdeSimulationEngine === "function") setSimIdeSimulationEngine(v === "emulator" ? "avr8js" : "behavioral_js", true); },
    list() { return Object.values(twins).map(t => ({ id: t.tid, mcu: t.mcuId, role: t.role, state: t.state, engine: t.engine || "host", mhz: t.mhz || null, reason: t.reason, uarts: Object.assign({}, t.uarts), http: t.httpPort || null, outputs: Object.keys(t.outputs).length })); },
    links() { try { return JSON.parse(twin.links || "[]"); } catch (e) { return []; } },
    subscribe(fn) { twin.subs.add(fn); return () => twin.subs.delete(fn); },
    send(lines, tid) { const id = tid || bleTid(); const t = twins[id]; return t && t.state === "running" ? call("/sim/hostfw/send", { id, lines }).catch(() => {}) : Promise.resolve(null); },
    pushInputs,
    canvasInputs,
    start(code, opts) {
      opts = Object.assign({}, opts || {});
      const n = activeNode(), plan = nodeTwinPlan(n).find(p => p.role === "mcu");
      return startTwin(opts.id || bleTid(), code, Object.assign({ mcuId: plan ? plan.mcuId : "mcu1", nodeId: n ? n.id : "", role: "mcu" }, opts));
    },
    restart(code, opts) { return simideTwin.start(code, Object.assign({}, opts || {}, { restart: true })); },
    stop(owner, tid) { stopTwin(tid || bleTid(), owner); }
  });

  // P189: Windows without g++ → offer the portable compiler (w64devkit), install after the user confirms, restart the twins
  let hostCxxOffered = false;
  function offerHostCxx() {
    if (hostCxxOffered || document.getElementById("simideHostCxxDialog")) return;
    hostCxxOffered = true;
    const ov = document.createElement("div");
    ov.id = "simideHostCxxDialog";
    ov.className = "fixed inset-0 flex items-center justify-center"; ov.style.zIndex = "10000";
    ov.innerHTML = `<div style="width:min(560px,94vw)"><div style="padding:6px 10px">🛠 Install C++ compiler for firmware logic</div>
      <div style="padding:10px;font-size:12px;color:#cbd5e1">An MCU needs a C++ compiler on this computer to run its real firmware logic. SimIDE can install <b>w64devkit</b> (portable g++, ~70 MB, from github.com/skeeto/w64devkit, SHA-256 verified) into its own data folder. Needs internet once; simulation stays offline.
      <pre data-cx-log class="mono" style="display:none;margin-top:8px;max-height:140px;overflow:auto;background:#0b1220;padding:6px;font-size:10.5px;white-space:pre-wrap"></pre></div>
      <div style="display:flex;justify-content:flex-end;gap:6px;padding:8px 10px;border-top:1px solid #334155">
        <button data-cx-cancel style="padding:3px 12px;border-radius:3px;border:1px solid #475569;background:#1e293b;color:#e2e8f0">Not now</button>
        <button data-cx-install style="padding:3px 12px;border-radius:3px;border:1px solid #0e7490;background:#0e7490;color:#fff">Install</button></div></div>`;
    document.body.appendChild(ov);
    const close = () => ov.remove();
    const cancelBtn = /** @type {HTMLButtonElement} */ (ov.querySelector("[data-cx-cancel]"));
    const btn = /** @type {HTMLButtonElement} */ (ov.querySelector("[data-cx-install]"));
    const log = /** @type {HTMLElement} */ (ov.querySelector("[data-cx-log]"));
    cancelBtn.onclick = close;
    btn.onclick = async () => {
      btn.disabled = true; btn.textContent = "⏳ Installing…"; log.style.display = "block";
      const start = await call("/sim/hostcxx/setup", {}).catch(() => null);
      let job = null;
      while (start && start.job_id) {
        await new Promise(res => setTimeout(res, 1500));
        job = await call("/sim/toolchain/job", { job_id: start.job_id }).catch(() => null);
        if (job) log.textContent = (job.lines || []).join("\n");
        if (!job || job.state !== "running") break;
      }
      if (job && job.ok) {
        showToast("🛠 C++ compiler installed. Restarting firmware logic…", "success");
        close();
        const ids = canvasTids; canvasTids = []; ids.forEach(id => stopTwin(id, "canvas")); // the 400 ms loop starts them again
      } else {
        log.textContent += `\n❌ ${(job && job.message) || (start && start.message) || "Bridge not responding."}`;
        btn.disabled = false; btn.textContent = "Retry";
      }
    };
  }

  // ▶ Start Simulation on the Canvas runs a twin for every MCU of the active node (owner "canvas")
  let canvasTids = [];
  setInterval(() => {
    const run = typeof simState !== "undefined" && !!simState.running && !simState.firmwareCompileError;
    if (run && !canvasTids.length) {
      const n = activeNode(), plan = nodeTwinPlan(n);
      if (!plan.length) return;
      canvasTids = plan.map(p => p.tid);
      Promise.all(plan.map(p => startTwin(p.tid, p.code, { owner: "canvas", mcuId: p.mcuId, nodeId: n.id, role: p.role, filename: p.filename, board: p.board }))).then(rs => {
        if (typeof showToast !== "function") return;
        const ok = rs.filter(r => r && r.ok).length, bad = rs.filter(r => !(r && r.ok));
        const emu = rs.filter(r => r && r.ok && r.engine === "avr8js").length;
        if (ok) showToast(`🧠 Firmware logic running on this computer for ${ok} of ${rs.length} MCU${rs.length > 1 ? "s" : ""}${emu ? ` (${emu} as the real AVR binary in the emulator)` : ""} — the Canvas follows the real firmware outputs.`, "success");
        if (bad.some(r => r && r.reason === "no_compiler" && r.installable)) offerHostCxx(); // P189
        bad.forEach(r => showToast("⚠️ Firmware logic not available for " + (r && r.id ? r.id.split("/").pop() : "an MCU") + " (" + ((r && r.message) || "host build failed") + "). That MCU uses the behavioural model.", "warn"));
      });
    } else if (!run && canvasTids.length) {
      const ids = canvasTids; canvasTids = [];
      ids.forEach(id => stopTwin(id, "canvas"));
    }
  }, 400);

  // ---------------------------------------------------------------------------------------------------------------
  // 2. Part states from the firmware outputs
  // ---------------------------------------------------------------------------------------------------------------
  const isMcu = p => !!p && (typeof isMcuBoardPart === "function" ? isMcuBoardPart(p) : /esp32|arduino|pico|stm32|attiny/i.test(String(p.type || "")));
  function liveConns(s) { return (s && s.connections || []).filter(c => c && !(c[4] && c[4].cut)); }
  // Electrical level a switch puts on the MCU pin (P134). A contact wired between the pin and 0 V (no supply terminal
  // wired) works with INPUT_PULLUP: ON = closed = LOW, OFF = open = HIGH. A switch with a supply terminal drives the
  // pin itself: ON = HIGH. Returns null when the part has no 0/1 value.
  function switchLevel(part, s) {
    if (!part || !part.attrs || (part.attrs.value !== "0" && part.attrs.value !== "1")) return null;
    const on = part.attrs.value === "1";
    let gnd = false, sup = false;
    liveConns(s || rootSchem()).forEach(c => [c[0], c[1]].forEach(e => {
      const [id, pin] = String(e).split(":");
      if (id !== part.id) return;
      if (/^(GND|0V|VSS|GND\w*)$/i.test(pin)) gnd = true;
      if (/^(VCC|VDD|5V|3V3|V\+|VIN)$/i.test(pin)) sup = true;
    }));
    return (gnd && !sup) ? (on ? 0 : 1) : (on ? 1 : 0);
  }
  window.simideSwitchLevel = simideBind__("simideSwitchLevel", switchLevel);
  // part pin -> MCU GPIO number, for pins wired directly to a numeric MCU pin
  // MCU pin name -> GPIO number as the firmware sees it ("26" -> 26, "A0" -> 54 on a Mega, 14 on an Uno, 36 on an ESP32)
  const ESP32_A = { 0: 36, 3: 39, 4: 32, 5: 33, 6: 34, 7: 35, 10: 4, 11: 0, 12: 2, 13: 15, 14: 13, 15: 12, 16: 14, 17: 27, 18: 25, 19: 26 };
  function mcuPinNum(mcu, name) {
    const n = String(name || "");
    if (/^\d+$/.test(n)) return Number(n);
    const m = n.match(/^A(\d{1,2})$/i);
    if (!m) return null;
    const a = Number(m[1]), t = String((mcu && mcu.type) || "").toLowerCase();
    if (/mega/.test(t)) return 54 + a;
    if (/uno|nano|attiny/.test(t)) return 14 + a;
    if (/c3/.test(t)) return a;
    return ESP32_A[a] !== undefined ? ESP32_A[a] : null;
  }
  // where pin levels come from: the firmware twin, or (fallback) the behavioural model's MCU pin states
  let src = { outputs: {}, modes: {}, twin: false };
  function levelSource() {
    // twins first; MCUs without a running twin fall back to the behavioural model's pin states ("<mcuPartId>:<pin>")
    const outs = Object.assign({}, twin.outputs), modes = Object.assign({}, twin.modes);
    const twinMcus = new Set(Object.values(twins).filter(t => t.state === "running").map(t => t.mcuId));
    const ps = (typeof simState !== "undefined" && simState.mcuPinStates) || {};
    const parts = (rootSchem() && rootSchem().parts) || [];
    Object.keys(ps).forEach(k => {
      const m = k.match(/^([^:]+):(\w+)$/);
      const st = ps[k];
      if (!m || !st || twinMcus.has(m[1])) return;
      const n = mcuPinNum(parts.find(p => p && p.id === m[1]), m[2]);
      if (n === null || n === undefined) return;
      if (st.mode === "OUTPUT" || st.role) { outs[m[1] + ":" + n] = { v: st.digital ? 1 : 0 }; modes[m[1] + ":" + n] = "OUTPUT"; }
    });
    return { outputs: outs, modes, twin: twinMcus.size > 0 };
  }
  function mcuPinsOf(s, part) {
    const out = {};
    const parts = (s && s.parts) || [];
    liveConns(s).forEach(c => {
      const a = String(c[0]).split(":"), b = String(c[1]).split(":");
      [[a, b], [b, a]].forEach(([me, other]) => {
        if (me[0] !== part.id) return;
        const op = parts.find(p => p && p.id === other[0]);
        const n = op && isMcu(op) ? mcuPinNum(op, other[1]) : null;
        if (n !== null && n !== undefined) out[me[1]] = op.id + ":" + n;
      });
    });
    return out;
  }
  const level = pin => { const o = src.outputs[pin]; return o ? (o.v ? 1 : 0) : null; };
  const isActiveLow = p => /ACTIVE_?LOW|LOW/i.test(String((p.attrs || {}).triggerLevel || (p.attrs || {}).activeLevel || (p.attrs || {}).mode || ""));
  // computes the firmware-driven state of every part; returns { [partId]: { active, pins:{pin:{level,active,flow}} } }
  function computePartStates(s) {
    const res = {};
    src = levelSource();
    if (!s || (!src.twin && !Object.keys(src.outputs).length)) return res;
    const parts = s.parts || [];
    parts.forEach(p => {
      if (!p || isMcu(p)) return;
      const mp = mcuPinsOf(s, p), st = { active: false, pins: {}, attrs: {} };
      const t = String(p.type || "");
      if (/relay-module|ks2e|relay/.test(t)) {
        const low = isActiveLow(p);
        const labels = String((p.attrs || {}).channelLabels || "").split(",").map(x => x.trim().split(/[\s(]/)[0].toUpperCase());
        const named = (p.pins || []).map(x => x && x.name).filter(n => n && !/^(VCC|GND|JD-?VCC|NO\d*|NC\d*|COM\d*|IN\d+)$/i.test(n));
        Object.keys(mp).forEach(pn => {
          let m = pn.match(/^IN(\d+)$/i) || (/^(IN|SIG|COIL1?)$/i.test(pn) ? [pn, "1"] : null);
          if (!m && !/^(VCC|GND|JD-?VCC)$/i.test(pn)) {
            const li = labels.indexOf(pn.toUpperCase()), ni = named.indexOf(pn);
            const idx = li >= 0 ? li : ni;
            if (idx >= 0) m = [pn, String(idx + 1)];
          }
          if (!m) return;
          const lv = level(mp[pn]);
          if (lv === null) return;
          const on = low ? lv === 0 : lv === 1;
          st.attrs["ch" + m[1]] = on ? "1" : "0";
          st.pins[pn] = { level: lv, active: on, sink: low };
          if (on) st.active = true;
        });
        if (Object.keys(st.attrs).length) st.attrs.coilEnergized = st.active ? "1" : "0";
      } else if (/lr7843|mosfet/.test(t)) {
        const pn = Object.keys(mp).find(x => /^(PWM|SIG|IN|GATE)$/i.test(x));
        if (pn) {
          const lv = level(mp[pn]);
          const hi = String((p.attrs || {}).activeHigh || "1") !== "0";
          const on = lv !== null && (hi ? lv === 1 : lv === 0);
          st.active = on; st.attrs.active = on ? "1" : "0"; st.pins[pn] = { level: lv, active: on };
        }
      } else if (/led/.test(t) && !/panel/.test(t)) {
        const pn = Object.keys(mp).find(x => /^(A|ANODE|\+|SIG|IN)$/i.test(x));
        if (pn) { const lv = level(mp[pn]); const on = lv === 1; st.active = on; st.attrs.lit = on ? "1" : "0"; st.pins[pn] = { level: lv, active: on }; }
      } else if (t === "part-operator-panel-vertical") {
        Object.keys(mp).forEach(pn => {
          const g = mp[pn], mode = src.modes[g];
          if (mode === "OUTPUT") { const on = level(g) === 1; st.attrs["led_" + pn] = on ? "1" : "0"; st.pins[pn] = { level: level(g), active: on }; if (on) st.active = true; }
          else { const pressed = (p.attrs || {})["btn_" + pn] === "1"; st.pins[pn] = { level: pressed ? 0 : 1, active: pressed, input: true }; if (pressed) st.active = true; }
        });
        st.attrs.fxGeneric = "1";
      } else if (/switch/.test(t)) {
        const pn = Object.keys(mp)[0];
        const lv = switchLevel(p, s);
        if (pn && lv !== null) { st.pins[pn] = { level: lv, active: lv === 0, input: true }; st.active = lv === 0; }
      }
      if (Object.keys(st.pins).length || Object.keys(st.attrs).length) res[p.id] = st;
    });
    if (Object.keys(twin.displays).length) {
      parts.forEach(p => {
        if (!p || !/ssd1306|sh1106|oled|lcd|st7735|ili9341/i.test(String(p.type || ""))) return;
        const owners = Object.values(mcuPinsOf(s, p)).map(k => String(k).split(":")[0]);
        const d = twin.displays[owners.find(m => twin.displays[m]) || Object.keys(twin.displays)[0]];
        if (!d) return;
        const L = d.power === 0 ? [] : d.lines || [];
        const a = { liveLine1: L[0] || " ", liveLine2: L[1] || " ", liveLine3: L[2] || " ", liveLine4: L.slice(3).join("  ") || " " };
        res[p.id] = { active: d.power !== 0, pins: {}, attrs: a };
      });
    }
    // loads behind a switching part (fan / motor / pump on a MOSFET LOAD or relay contact): running when the driver is on
    parts.forEach(p => {
      if (!p || res[p.id] || isMcu(p)) return;
      const t = String(p.type || "");
      if (!/fan|motor|pump|lamp|buzzer|solenoid|valve|load-panel|mcc/.test(t)) return;
      let on = false;
      liveConns(s).forEach(c => {
        const a = String(c[0]).split(":"), b = String(c[1]).split(":");
        [[a, b], [b, a]].forEach(([me, other]) => {
          if (me[0] !== p.id) return;
          const drv = res[other[0]];
          if (!drv || !drv.active) return;
          const ch = other[1].match(/^(?:NO|COM)(\d+)$/i);
          if (ch ? drv.attrs["ch" + ch[1]] === "1" : /LOAD|OUT/i.test(other[1])) on = true;
        });
      });
      res[p.id] = { active: on, pins: {}, attrs: { running: on ? "1" : "0" }, load: true };
    });
    return res;
  }
  let lastStates = {};
  const touched = new Map(); // partId -> { attr: value before the twin wrote it (undefined = absent) }
  function applyPartAttrs(s) {
    s = s || rootSchem();
    if (!s) return false;
    const states = computePartStates(s);
    lastStates = states;
    if (twin.state !== "running") { if (touched.size) clearPartAttrs(); lastStates = states; return false; }
    let dirty = false;
    (s.parts || []).forEach(p => {
      const st = states[p && p.id];
      if (!st) return;
      p.attrs = p.attrs || {};
      const next = Object.assign({ fwTwin: "1", fxActive: st.active ? "1" : "0" }, st.attrs);
      const orig = touched.get(p.id) || {};
      Object.keys(next).forEach(k => {
        if (!(k in orig)) orig[k] = p.attrs[k];
        if (p.attrs[k] !== next[k]) { p.attrs[k] = next[k]; dirty = true; }
      });
      touched.set(p.id, orig);
    });
    return dirty;
  }
  function clearPartAttrs() {
    const s = rootSchem();
    if (!s || !touched.size) return;
    (s.parts || []).forEach(p => {
      if (!p || !touched.has(p.id) || !p.attrs) return;
      const orig = touched.get(p.id);
      Object.keys(orig).forEach(k => { if (orig[k] === undefined) delete p.attrs[k]; else p.attrs[k] = orig[k]; }); // restore: nothing the twin wrote is saved
      Object.keys(p.attrs).forEach(k => { if (/^btn_\w+$/.test(k)) delete p.attrs[k]; });
    });
    touched.clear(); lastStates = {};
    if (typeof simideRenderLiveCanvas === "function") simideRenderLiveCanvas("twin-stop");
  }
  window.simideTwinApplyPartAttrs = simideBind__("simideTwinApplyPartAttrs", applyPartAttrs);
  window.simideTwinPartStates = () => lastStates;

  // ---------------------------------------------------------------------------------------------------------------
  // 3. Live circuit effects overlay
  // ---------------------------------------------------------------------------------------------------------------
  const SUPPLY_RE = /^(5V|5V_\w+|3V3|3V3_\w+|3\.3V|VCC|VDD|VIN|V_?PLUS|VPLUS|12V|24V|V\+|VBAT|VBUS)$/i;
  const GND_RE = /^(GND|GND_\w+|0V|VSS|\w*_GND|GND\d*)$/i;
  // P137: supply pins named after their rail (VOUT_5V, V5_MCU, VIN_5V, 5V_B, VOUT_3V3 …) are supplies too
  const isSupplyPin = pin => !GND_RE.test(pin) && (SUPPLY_RE.test(pin) || /(?:^|_)(?:V?5V|3V3|12V|24V|VOUT|VIN|VCC|VDD|V_?PLUS)(?:_|\d|$)|^V(?:5|3V?3|12|24)_/i.test(pin));
  // how far upstream a part sits on the power path: current flows from the higher rank to the lower one
  const powerRank = p => { const t = String((p && p.type) || ""); return /adapter|psu|supply|battery/i.test(t) ? 4 : (/buck|dcdc|stepdown|regulator/i.test(t) ? 3 : (/terminal/i.test(t) ? 2 : (isMcu(p) ? 1 : 0))); };
  // serial / bus signal pins between interface modules (level shifter, RS485, CAN …)
  const BUS_RE = /^(?:\w+_)?(?:DI|RO|TXD?|RXD?|SDA|SCL|BUS_[AB]|[AB]|CANH|CANL|MOSI|MISO|SCK)(?:_\w+)?$/i;
  function supplyVolts(pin) {
    const n = String(pin).toUpperCase();
    if (/3V3|3\.3/.test(n)) return 3.3;
    if (/^5V|VBUS/.test(n)) return 5;
    if (/24V/.test(n)) return 24;
    if (/12V|V_?PLUS|VPLUS|V\+/.test(n)) return 12;
    return 5;
  }
  // ---- P139: estimated current per conductor (mA), EveryCircuit style: dot speed follows the current ----
  // A part's own draw comes from its parameters when the user set them (currentA / current_mA / currentMa / mA /
  // powerW + volt); otherwise a typical datasheet figure for its type and state.
  const num = v => { const n = parseFloat(String(v == null ? "" : v).replace(",", ".")); return Number.isFinite(n) ? n : null; };
  function paramMa(p) {
    const a = (p && p.attrs) || {};
    const A = num(a.currentA) ?? num(a.current_a), mA = num(a.current_mA) ?? num(a.currentMa) ?? num(a.current_ma) ?? num(a.mA) ?? num(a.ma);
    if (A !== null && A > 0) return A * 1000;
    if (mA !== null && mA > 0) return mA;
    const W = num(a.powerW) ?? num(a.power) ?? num(a.watt), V = num(a.volt) ?? num(a.voltage);
    if (W !== null && W > 0 && V) return (W / V) * 1000;
    return null;
  }
  function partDrawMa(p, st) {
    if (!p) return 0;
    const t = String(p.type || "").toLowerCase(), on = !!(st && st.active), set = paramMa(p);
    if (/relay/.test(t)) { // driver board: ~8 mA idle + coil per energised channel (set current = per coil)
      const chOn = st ? Object.keys(st.attrs || {}).filter(k => /^ch\d+$/.test(k) && st.attrs[k] === "1").length : 0;
      return 8 + chOn * (set || 72);
    }
    if (set !== null) return /fan|motor|pump|lamp|buzzer|solenoid|valve|led/.test(t) && !on ? 0 : set;
    if (isMcu(p)) return /mega/.test(t) ? 75 : (/c3/.test(t) ? 45 : (/esp32/.test(t) ? 110 : (/uno|nano/.test(t) ? 45 : 50)));
    if (/fan|motor|pump/.test(t)) return on ? 180 : 0;
    if (/lamp|solenoid|valve/.test(t)) return on ? 250 : 0;
    if (/buzzer/.test(t)) return on ? 30 : 0;
    if (/led/.test(t) && !/panel/.test(t)) return on ? 15 : 0;
    if (/oled|ssd1306|sh1106|lcd/.test(t)) return 20;
    if (/sr04|ultrason|hcsr|jsn/.test(t)) return 8;
    if (/rs485|max485|can/.test(t)) return 5;
    if (/rtc|ds1307|ds3231/.test(t)) return 2;
    if (/ds18b20|tmp102|dht|sensor/.test(t)) return 2;
    if (/shifter/.test(t)) return 1;
    if (/switch|button|reed|float|limit/.test(t)) return on ? 0.15 : 0; // closed contact: the MCU pull-up current
    if (/panel/.test(t)) return on ? 12 : 2;
    return 0;
  }
  // current through each supply / 0 V conductor = draw of everything downstream of it (KCL); a converter (buck) draws
  // its output power from its input at ~90 % efficiency.
  function powerCurrents(s) {
    const parts = {}; (s.parts || []).forEach(p => { if (p) parts[p.id] = p; });
    const st = lastStates, kids = {}, vIn = {};
    liveConns(s).forEach(c => {
      const a = String(c[0]).split(":"), b = String(c[1]).split(":");
      const pa = parts[a[0]], pb = parts[b[0]];
      if (!pa || !pb || !isSupplyPin(a[1]) || !isSupplyPin(b[1])) return;
      const [up, dn, upPin, dnPin] = powerRank(pa) >= powerRank(pb) ? [pa, pb, a[1], b[1]] : [pb, pa, b[1], a[1]];
      if (powerRank(up) === powerRank(dn) && up !== pa) return;
      (kids[up.id] = kids[up.id] || []).push({ id: dn.id, vUp: supplyVolts(upPin), vDn: supplyVolts(dnPin) });
      vIn[dn.id] = supplyVolts(upPin);
    });
    const memo = {}, busy = {};
    const feed = id => { // mA drawn from the rail that feeds part `id`
      if (memo[id] !== undefined) return memo[id];
      if (busy[id]) return 0;
      busy[id] = 1;
      const p = parts[id], t = String((p && p.type) || "");
      let total = partDrawMa(p, st[id]);
      (kids[id] || []).forEach(k => {
        const down = feed(k.id);
        total += down; // same rail through a terminal / MCU pin
      });
      if (/buck|dcdc|stepdown|regulator/i.test(t)) { // output rail → input rail
        const out = (kids[id] || [])[0], vin = vIn[id] || 12, vout = out ? out.vUp : 5;
        total = total * (vout / vin) / 0.9;
      }
      return (memo[id] = total);
    };
    return { feed, parts };
  }
  // dot speed (px/s) from current: logarithmic like the eye reads it; 0.2 mA ≈ 14 px/s, 20 mA ≈ 60, 200 mA ≈ 110, 1 A+ ≈ 150
  const speedOf = mA => Math.max(10, Math.min(160, 14 + 22 * Math.log10(1 + Math.max(0, mA) / 0.2)));
  window.simideFxSpeedOf = speedOf;
  // classify every conductor of the sheet being drawn
  function wireModel(s) {
    const parts = {}; (s.parts || []).forEach(p => { if (p) parts[p.id] = p; });
    const st = lastStates;
    const out = [];
    const pc = powerCurrents(s);
    (s.connections || []).forEach((c, idx) => {
      if (!c || (c[4] && c[4].cut)) return;
      const ends = [String(c[0]).split(":"), String(c[1]).split(":")];
      const pa = parts[ends[0][0]], pb = parts[ends[1][0]];
      if (!pa || !pb) return;
      const m = { idx, kind: "idle", flow: 0, label: null, labelEnd: 0 };
      const pinAt = e => ends[e][1], partAt = e => (e === 0 ? pa : pb);
      const gpioEnd = [0, 1].find(e => isMcu(partAt(e)) && mcuPinNum(partAt(e), pinAt(e)) !== null);
      const supEnd = [0, 1].find(e => isSupplyPin(pinAt(e)));
      const gndEnd = [0, 1].find(e => GND_RE.test(pinAt(e)));
      const otherActive = e => { const o = st[partAt(1 - e).id]; return !!(o && o.active); };
      const farType = e => String(partAt(1 - e).type || "").toLowerCase();
      if (gpioEnd !== undefined) {
        const g = partAt(gpioEnd).id + ":" + mcuPinNum(partAt(gpioEnd), pinAt(gpioEnd)), mode = src.modes[g], o = src.outputs[g];
        const far = st[partAt(1 - gpioEnd).id], farPin = far && far.pins[pinAt(1 - gpioEnd)];
        if (/ds18b20|onewire|tmp102/i.test(String(partAt(1 - gpioEnd).type || ""))) {
          const inp = twin.lastInputs ? JSON.parse(twin.lastInputs) : null;
          m.kind = "data"; m.label = inp && inp.temp !== null && inp.temp !== undefined ? inp.temp.toFixed(1) + " °C" : "1-Wire";
        } else if (mode === "OUTPUT" || o) {
          const lv = o ? (o.v ? 1 : 0) : 0;
          m.kind = lv ? "hi" : "lo";
          m.label = o && o.pwm !== undefined ? "PWM " + Math.round(o.pwm / 2.55) + "%" : (lv ? "HIGH" : "LOW");
          // optocoupler input of a relay board ≈ 3 mA, LED ≈ 15 mA, MOSFET gate / logic input ≈ 0.5 mA
          m.mA = /relay/.test(farType(gpioEnd)) ? 3 : (/led/.test(farType(gpioEnd)) ? 15 : 0.5);
          if (farPin && farPin.active) m.flow = farPin.sink ? -1 : 1; // sinking input (active-low relay): load → MCU
          else if (!farPin && lv) m.flow = 1;
          if (m.flow && gpioEnd === 1) m.flow = -m.flow;
        } else if (src.twin && mode === undefined && /relay|mosfet|lr7843|led|buzzer/i.test(String(partAt(1 - gpioEnd).type || ""))) {
          m.kind = "idle"; m.label = "not used by firmware"; // P137: wired on the drawing, never set up by the firmware
        } else if (BUS_RE.test(pinAt(1 - gpioEnd))) {
          m.kind = "data"; m.label = /SDA|SCL/i.test(pinAt(1 - gpioEnd)) ? "I²C" : (/BUS_|^[AB]$/i.test(pinAt(1 - gpioEnd)) ? "RS485" : "UART");
        } else {
          const lv = farPin ? farPin.level : 1;
          m.kind = lv ? "hi" : "lo";
          m.label = "IN " + (lv ? "HIGH" : "LOW");
          if (lv === 0) m.flow = gpioEnd === 0 ? 1 : -1; // pull-up current flows MCU → closed contact → 0 V
          m.mA = 0.15; // 5 V over the ~35 kΩ internal pull-up
        }
        m.labelEnd = gpioEnd;
      } else if (supEnd !== undefined && gndEnd === undefined) {
        m.kind = supplyVolts(pinAt(supEnd)) <= 3.4 ? "v3" : "vhi";
        const src = powerRank(partAt(1 - supEnd)) > powerRank(partAt(supEnd)) ? 1 - supEnd : supEnd;
        // P137: every powered module draws current while the circuit runs (not only switched loads)
        if (powerRank(partAt(src)) > powerRank(partAt(1 - src)) || otherActive(src) || (st[partAt(src).id] && st[partAt(src).id].active)) m.flow = src === 0 ? 1 : -1;
        m.mA = pc.feed(partAt(1 - src).id);
        if (isMcu(partAt(supEnd))) { m.label = supplyVolts(pinAt(supEnd)) + " V"; m.labelEnd = supEnd; }
        if (m.flow && m.mA >= 1) { m.label = (m.label ? m.label + " · " : "") + (m.mA >= 1000 ? (m.mA / 1000).toFixed(2) + " A" : Math.round(m.mA) + " mA"); m.labelEnd = m.label.indexOf("V ·") > 0 ? m.labelEnd : 1 - src; }
      } else if (gndEnd !== undefined) {
        m.kind = "gnd";
        const sink = powerRank(partAt(1 - gndEnd)) > powerRank(partAt(gndEnd)) ? 1 - gndEnd : gndEnd;
        if (powerRank(partAt(sink)) > powerRank(partAt(1 - sink)) || otherActive(sink) || (st[partAt(sink).id] && st[partAt(sink).id].active)) m.flow = sink === 1 ? 1 : -1;
        m.mA = pc.feed(partAt(1 - sink).id); // return current of everything on the far side
      } else {
        if (BUS_RE.test(pinAt(0)) && BUS_RE.test(pinAt(1))) { m.kind = "data"; m.label = /BUS_|^[AB]$|CAN/i.test(pinAt(0) + pinAt(1)) ? "RS485" : (/SDA|SCL/i.test(pinAt(0)) ? "I²C" : "UART"); out.push(m); return; }
        // relay contact conductors (NO / COM / NC of channel n): power passes while the channel is on (NC: while off)
        const cEnd = [0, 1].find(e => /^(NO|NC|COM)\d+$/i.test(pinAt(e)) && st[partAt(e).id] && !st[partAt(e).id].load);
        if (cEnd !== undefined) {
          const mm = pinAt(cEnd).match(/^(NO|NC|COM)(\d+)$/i), on = st[partAt(cEnd).id].attrs["ch" + mm[2]] === "1";
          const kindC = mm[1].toUpperCase(), rp = partAt(cEnd).id;
          const wired = k => (s.connections || []).some(c2 => c2 && !(c2[4] && c2[4].cut) && (c2[0] === rp + ":" + k + mm[2] || c2[1] === rp + ":" + k + mm[2]));
          // COM carries power through whichever contact is closed and wired (NO while on, NC while off)
          const conducts = kindC === "NC" ? !on : (kindC === "COM" ? ((on && wired("NO")) || (!on && wired("NC"))) : on);
          m.kind = conducts ? "vhi" : "idle";
          if (conducts) m.flow = cEnd === 0 ? 1 : -1;
          m.mA = paramMa(partAt(1 - cEnd)) || 100; // contactor / pilot coil behind the contact
          out.push(m);
          return;
        }
        // switched load conductor (e.g. MOSFET LOAD → fan −): pulled to 0 V and carrying current while the driver is on
        const drv = [0, 1].map(e => st[partAt(e).id]).find(x => x && !x.load);
        const load = [0, 1].find(e => st[partAt(e).id] && st[partAt(e).id].load);
        if (drv) {
          m.kind = drv.active ? "lo" : "vhi";
          if (drv.active && load !== undefined) { m.flow = load === 0 ? 1 : -1; m.mA = partDrawMa(partAt(load), st[partAt(load).id]); }
        }
      }
      if (m.flow && m.mA != null && m.mA < 0.05) m.flow = 0; // no current, no dots (EveryCircuit)
      out.push(m);
    });
    return out;
  }
  window.simideLiveFxModel = () => { const s = typeof currentSchematic !== "undefined" ? currentSchematic : null; return s ? wireModel(s) : []; };

  function pathEnds(d) {
    const nums = String(d || "").match(/-?\d+(?:\.\d+)?/g);
    if (!nums || nums.length < 4) return null;
    const n = nums.map(Number);
    return [[n[0], n[1]], [n[n.length - 2], n[n.length - 1]]];
  }
  let fxSig = "", fxQueued = false, observer = null, observedSvg = null;
  function fxEnabled() { return typeof simState !== "undefined" && !!simState.running && twin.state !== "building"; } // twin, or the behavioural model as fallback
  function render() {
    fxQueued = false;
    const svg = document.getElementById("schematicSvgLayer");
    if (!svg) return;
    ensureObserver(svg);
    let g = svg.querySelector(":scope > #simideLiveFx");
    const parts = document.getElementById("schematicPartsLayer");
    if (!fxEnabled()) {
      if (g) g.remove();
      if (parts) parts.querySelectorAll(".simide-fx-active").forEach(el => el.classList.remove("simide-fx-active"));
      fxSig = "";
      return;
    }
    const s = typeof currentSchematic !== "undefined" ? currentSchematic : null;
    if (!s) return;
    const model = wireModel(s);
    // P138: wires / current dots are kept as persistent elements keyed by conductor and only their attributes change.
    // Rebuilding them on every firmware event restarted the CSS animation, so the dots jumped back and seemed to
    // shuffle in place instead of flowing (EveryCircuit style). New dots join a shared clock (negative delay).
    const NS = "http://www.w3.org/2000/svg";
    if (!g) { g = document.createElementNS(NS, "g"); g.id = "simideLiveFx"; g.setAttribute("pointer-events", "none"); svg.appendChild(g); fxSig = ""; }
    else if (g !== svg.lastElementChild) svg.appendChild(g);
    let wiresG = g.querySelector(":scope > g.simide-fx-wires"), labelsG = g.querySelector(":scope > g.simide-fx-labels");
    if (!wiresG || !labelsG) {
      g.textContent = ""; fxSig = "";
      wiresG = document.createElementNS(NS, "g"); wiresG.setAttribute("class", "simide-fx-wires"); g.appendChild(wiresG);
      labelsG = document.createElementNS(NS, "g"); labelsG.setAttribute("class", "simide-fx-labels"); g.appendChild(labelsG);
    }
    const keep = new Set();
    const put = (key, d, cls) => {
      keep.add(key);
      let el = wiresG.querySelector(`:scope > path[data-fx="${key}"]`);
      if (!el) {
        el = document.createElementNS(NS, "path");
        el.setAttribute("data-fx", key);
        wiresG.appendChild(el);
      }
      if (el.getAttribute("d") !== d) el.setAttribute("d", d);
      if (el.getAttribute("class") !== cls) el.setAttribute("class", cls);
    };
    let labels = "";
    model.forEach(m => {
      const grp = svg.querySelector(`:scope > g[data-wire-idx="${m.idx}"]`);
      const path = grp && grp.querySelector("path.wire-path");
      if (!path) return;
      const d = path.getAttribute("d");
      if (!d) return;
      put("w" + m.idx, d, "simide-fx-wire simide-fx-" + m.kind);
      if (m.flow) {
        put("f" + m.idx, d, "simide-fx-flow simide-fx-flow-" + m.kind + (m.flow < 0 ? " simide-fx-rev" : ""));
        const el = wiresG.querySelector(`:scope > path[data-fx="f${m.idx}"]`);
        // one dot spacing (16 px) per cycle → duration = 16 / speed; quantised so small changes don't jolt the phase
        const ms = String(Math.round(16000 / speedOf(m.mA == null ? 10 : m.mA) / 10) * 10) + "ms";
        if (el.style.animationDuration !== ms) el.style.animationDuration = ms;
        const tip = m.mA == null ? "" : (m.mA >= 1000 ? (m.mA / 1000).toFixed(2) + " A" : (m.mA >= 10 ? Math.round(m.mA) : m.mA.toFixed(m.mA < 1 ? 2 : 1)) + " mA");
        if (el.getAttribute("data-ma") !== tip) el.setAttribute("data-ma", tip);
      }
      if (m.label) {
        const e = pathEnds(d);
        if (e) {
          const [x, y] = e[m.labelEnd], [x2, y2] = e[1 - m.labelEnd];
          const dx = Math.sign(x2 - x) * 14, dy = Math.sign(y2 - y) * 10;
          const w = Math.max(22, m.label.length * 4.6 + 8);
          const lx = x + dx - w / 2, ly = y + dy - (dy ? 0 : 12) - 5;
          labels += `<g class="simide-fx-label simide-fx-lbl-${m.kind}"><rect x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" width="${w.toFixed(1)}" height="10" rx="3"/><text x="${(lx + w / 2).toFixed(1)}" y="${(ly + 7.4).toFixed(1)}">${H(m.label)}</text></g>`;
        }
      }
    });
    wiresG.querySelectorAll(":scope > path[data-fx]").forEach(el => { if (!keep.has(el.getAttribute("data-fx"))) el.remove(); });
    if (labels !== fxSig) { labelsG.innerHTML = labels; fxSig = labels; } // labels are static: rebuilding them is harmless
    // Lock every current-dot animation to the document clock: the canvas re-renders its SVG (and our overlay with it)
    // whenever a part changes, which restarts CSS animations — anchored at startTime 0 their phase stays continuous,
    // so the dots keep drifting one way instead of jumping back.
    wiresG.querySelectorAll(":scope > path.simide-fx-flow").forEach(el => {
      if (typeof el.getAnimations !== "function") return;
      el.getAnimations().forEach(an => { if (an.startTime !== 0) an.startTime = 0; });
    });
    if (parts) {
      parts.querySelectorAll(".schem-part[data-part-id]").forEach(el => {
        const st = lastStates[el.getAttribute("data-part-id")];
        el.classList.toggle("simide-fx-active", !!(st && st.active));
      });
    }
  }
  function scheduleFx() {
    if (fxQueued) return;
    fxQueued = true;
    let done = false;
    const run = () => {
      if (done) return;
      done = true;
      try {
        if (applyPartAttrs() && typeof simideRenderLiveCanvas === "function") simideRenderLiveCanvas("twin");
        render();
      } catch (err) {
        console.warn("[SimIDE live FX]", err);
      } finally { fxQueued = false; }
    };
    if (typeof requestAnimationFrame === "function") requestAnimationFrame(run);
    setTimeout(run, 120); // requestAnimationFrame never fires while the window is hidden / minimised
  }
  function ensureObserver(svg) {
    if (observedSvg === svg || typeof MutationObserver !== "function") return;
    if (observer) observer.disconnect();
    observedSvg = svg;
    observer = new MutationObserver(muts => {
      // the wire layer was redrawn (its children replaced): put the overlay back on top
      if (muts.some(m => Array.from(m.removedNodes).some(n => n.id === "simideLiveFx") || Array.from(m.addedNodes).some(n => n.nodeType === 1 && n.id !== "simideLiveFx"))) scheduleFx();
    });
    observer.observe(svg, { childList: true });
  }
  window.simideLiveFxRefresh = scheduleFx;
  window.simideLiveFxState = () => ({ queued: fxQueued, enabled: fxEnabled(), twin: twin.state, source: src.twin ? "twin" : "model", lastRun, sigLen: fxSig.length });
  // inputs / switches clicked on the Canvas and the simulation run state change the effects too
  let lastRun = null;
  setInterval(() => {
    const run = fxEnabled();
    if (run !== lastRun) { lastRun = run; scheduleFx(); return; }
    // the whole wire <svg> can be replaced (page / view switch): re-attach the overlay if it went missing
    if (run) { const svg = document.getElementById("schematicSvgLayer"); if (svg && !svg.querySelector(":scope > #simideLiveFx")) { fxSig = ""; scheduleFx(); } }

  }, 250);

  // operator panel momentary buttons (generated panel): press = pin to 0 V while held
  function btnTarget(ev) { return ev.target && ev.target.closest ? ev.target.closest("[data-fx-btn]") : null; }
  function setBtn(el, down) {
    const s = rootSchem();
    const p = s && (s.parts || []).find(x => x && x.id === el.getAttribute("data-fx-part"));
    if (!p) return;
    p.attrs = p.attrs || {};
    const k = "btn_" + el.getAttribute("data-fx-btn");
    if ((p.attrs[k] === "1") === down) return;
    p.attrs[k] = down ? "1" : "0";
    pushInputs(true);
    if (typeof simideRenderLiveCanvas === "function") simideRenderLiveCanvas("panel-button");
  }
  let heldBtn = null;
  document.addEventListener("pointerdown", ev => {
    const b = btnTarget(ev);
    if (!b) return;
    ev.stopPropagation(); ev.preventDefault();
    heldBtn = b; setBtn(b, true);
  }, true);
  document.addEventListener("pointerup", () => { if (heldBtn) { const b = heldBtn; heldBtn = null; const s = rootSchem(); const p = s && (s.parts || []).find(x => x && x.id === b.getAttribute("data-fx-part")); if (p) { p.attrs["btn_" + b.getAttribute("data-fx-btn")] = "0"; pushInputs(true); if (typeof simideRenderLiveCanvas === "function") simideRenderLiveCanvas("panel-button"); } } }, true);

  // generic operator panel (generated from firmware: pins "SYM (Pin N)") — LEDs follow the firmware, buttons are momentary
  window.simideGenericPanelHtml = simideBind__("simideGenericPanelHtml", function (part) {
    const pins = (part.pins || []).filter(p => p && p.name !== "GND");
    const s = rootSchem();
    const mp = s ? mcuPinsOf(s, part) : {};
    const running = twin.state === "running";
    const w = part.w || 210, h = part.h || 320;
    const rows = pins.map((p, i) => {
      const sym = String(p.desc || p.name).replace(/\s*\(Pin\s*\w+\)\s*$/i, "");
      const g = mp[p.name], mode = running && g !== undefined ? twin.modes[g] : null; // g = "<mcuPartId>:<gpio>"
      const isLed = mode ? mode === "OUTPUT" : /LED|LAMP|PILOT/i.test(sym);
      const y = 44 + i * 34;
      if (isLed) {
        const on = (part.attrs || {})["led_" + p.name] === "1";
        const col = /RED|STOP|ERR|ALARM/i.test(sym) ? "#ef4444" : (/YEL|IDLE|WARN|AMBER/i.test(sym) ? "#facc15" : (/BLU|OLI|OIL|INFO/i.test(sym) ? "#38bdf8" : "#22c55e"));
        return `<g><circle cx="26" cy="${y}" r="9" fill="${on ? col : "#1f2937"}" stroke="${on ? col : "#475569"}" stroke-width="1.5"${on ? ` style="filter:drop-shadow(0 0 6px ${col})"` : ""}/>
          <text x="44" y="${y + 3}" fill="${on ? "#f8fafc" : "#94a3b8"}" font-family="monospace" font-size="8" font-weight="bold">${H(sym)}</text>
          <text x="${w - 12}" y="${y + 3}" text-anchor="end" fill="${on ? col : "#64748b"}" font-family="monospace" font-size="7">${on ? "ON" : "OFF"}</text></g>`;
      }
      const down = (part.attrs || {})["btn_" + p.name] === "1";
      return `<g data-fx-btn="${H(p.name)}" data-fx-part="${H(part.id)}" style="cursor:pointer;pointer-events:all"><title>Press and hold (pin ${H(p.name)} to 0 V)</title>
        <rect x="14" y="${y - 11}" width="${w - 28}" height="22" rx="5" fill="${down ? "#7c3aed" : "#312e81"}" stroke="#a78bfa" stroke-width="1.2"/>
        <text x="${w / 2}" y="${y + 3}" text-anchor="middle" fill="#ede9fe" font-family="monospace" font-size="8" font-weight="bold">${H(sym)}${down ? " ●" : ""}</text></g>`;
    }).join("");
    return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" style="position:absolute;left:0;top:0;width:100%;height:100%;z-index:0">
      <rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="10" fill="#0b1220" stroke="#6366f1" stroke-width="1.6"/>
      <text x="12" y="20" fill="#c7d2fe" font-family="monospace" font-size="8.5" font-weight="bold">OPERATOR PANEL</text>
      <text x="${w - 12}" y="20" text-anchor="end" fill="${running ? "#34d399" : "#64748b"}" font-family="monospace" font-size="7">${running ? "FIRMWARE LIVE" : "IDLE"}</text>
      ${rows}</svg>`;
  });
})();
