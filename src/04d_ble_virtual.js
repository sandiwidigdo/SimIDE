import "./04c_scenario_runner.js";
import { currentSchematic, getRootMainSchematic } from "./02_boards_and_subassembly_presets.js";
import { showToast } from "./03_canvas_svg_and_wiring.js";
import { simideEscapeHtml } from "./00_simide_core_utils.js";
import { simideSwitchLevel, simideTwin } from "./04e_live_circuit_fx.js";
import { simideBleStatusChanged, updateServerFloatingAndHeaderUi } from "./05c_server_workspace_dashboard.js";
// FND-A2 M2 step C: names this module publishes on window, also exported (tools/refactor/promote_window_names.js)
export let SIMIDE_BLE_SHIM_JS, simideBleCanvasValue, simideBleDevice, simideBleFormatFields, simideBleProfileFromIno, simideBleRenderFormat, simideBleShimHtml, simideCloseBleDashboard, simideOpenBleDashboard;
function simideBind__(name, value) {
  switch (name) {
    case "SIMIDE_BLE_SHIM_JS":
      SIMIDE_BLE_SHIM_JS = value;
      break;
    case "simideBleCanvasValue":
      simideBleCanvasValue = value;
      break;
    case "simideBleDevice":
      simideBleDevice = value;
      break;
    case "simideBleFormatFields":
      simideBleFormatFields = value;
      break;
    case "simideBleProfileFromIno":
      simideBleProfileFromIno = value;
      break;
    case "simideBleRenderFormat":
      simideBleRenderFormat = value;
      break;
    case "simideBleShimHtml":
      simideBleShimHtml = value;
      break;
    case "simideCloseBleDashboard":
      simideCloseBleDashboard = value;
      break;
    case "simideOpenBleDashboard":
      simideOpenBleDashboard = value;
      break;
  }
  return value;
}
// SimIDE Studio v3.0 — Module 04d: virtual BLE peripheral + Web Bluetooth shim (BLE-1, Request 119)
// --------------------------------------------------------------------------------------------------
// Purpose: run a Web Bluetooth dashboard (plain HTML that calls navigator.bluetooth) inside SimIDE against a
//   virtual ESP32 BLE peripheral built from the node's main firmware — no PC server, no radio, 100% offline.
//   Behavioral, not an emulator: the GATT profile (device name, service / characteristic UUIDs, properties) and the
//   JSON payload formats (snprintf format strings) come from the firmware; the firmware's own logic (PIN check,
//   state machine) is NOT executed — field values are set in the BLE panel, writes are logged and can be auto-acked.
//   P132 (BLE-FW-1): when the bridge can build it, the node firmware runs as a host "firmware twin" (/sim/hostfw/*):
//   writes go to the real onWrite callback, notifies come from the firmware, Canvas inputs feed digitalRead/DS18B20.
// Main globals: window.simideBleProfileFromIno, window.simideBleFormatFields, window.simideBleRenderFormat,
//   window.SIMIDE_BLE_SHIM_JS, window.simideBleShimHtml, window.simideOpenBleDashboard, window.simideCloseBleDashboard,
//   window.simideBleDevice (state of the open session).
// Depends on: src/00 (simideEscapeHtml), src/05 (project tree, server workspace files) — runtime only.
(function () {
  "use strict";
  if (typeof window === "undefined") return;
  const H = v => (typeof simideEscapeHtml === "function" ? simideEscapeHtml(v) : String(v == null ? "" : v));

  // ---- 1. Firmware -> BLE profile ---------------------------------------------------------------------------
  function stripComments(code) { return String(code || "").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, ""); }
  function cString(lit) { // "a" "b" (adjacent C literals) -> decoded string
    let out = "", re = /"((?:\\.|[^"\\])*)"/g, m;
    while ((m = re.exec(lit)) !== null) out += m[1].replace(/\\(["\\nrt])/g, (_, c) => ({ n: "\n", r: "\r", t: "\t" }[c] || c));
    return out;
  }
  window.simideBleProfileFromIno = simideBind__("simideBleProfileFromIno", function (code) {
    const src = stripComments(code);
    if (!/\b(?:BLEDevice|NimBLEDevice)\s*::\s*init\b/.test(src)) return null;
    const strDefs = {};
    src.replace(/#define\s+([A-Za-z_]\w*)\s+("(?:\\.|[^"\\])*")/g, (_, k, v) => { strDefs[k] = cString(v); return ""; });
    src.replace(/(?:const\s+)?(?:char\s*\*|char\s+\w+\s*\[\s*\]|String|std::string)\s*(?:const\s+)?([A-Za-z_]\w*)\s*(?:\[\s*\])?\s*=\s*("(?:\\.|[^"\\])*")/g, (_, k, v) => { strDefs[k] = cString(v); return ""; });
    const numDefs = {};
    src.replace(/#define\s+([A-Za-z_]\w*)\s+(\d+)\b/g, (_, k, v) => { numDefs[k] = v; return ""; });
    src.replace(/\b(?:const\s+)?(?:uint8_t|int|byte|unsigned|uint16_t|const\s+int)\s+([A-Za-z_]\w*)\s*=\s*(\d+)\s*;/g, (_, k, v) => { numDefs[k] = v; return ""; });
    const val = tok => { tok = String(tok || "").trim(); if (/^"/.test(tok)) return cString(tok); return strDefs[tok] !== undefined ? strDefs[tok] : tok; };
    const nameM = src.match(/\b(?:BLEDevice|NimBLEDevice)\s*::\s*init\s*\(\s*([^)]*?)\s*\)/);
    const profile = { name: nameM ? val(nameM[1]) : "ESP32", services: [], formats: [], commands: [], statusUuid: "", commandUuid: "" };
    const svcVars = {};
    const svcRe = /(?:(\w+)\s*=\s*)?\w+\s*->\s*createService\s*\(\s*([^),]+)/g;
    let m;
    while ((m = svcRe.exec(src)) !== null) {
      const s = { uuid: val(m[2]).toLowerCase(), chars: [] };
      profile.services.push(s);
      if (m[1]) svcVars[m[1]] = s;
    }
    const chVars = {};
    const chRe = /(?:(\w+)\s*=\s*)?(\w+)\s*->\s*createCharacteristic\s*\(\s*([^,]+?)\s*,\s*([^;]+?)\)\s*;/g;
    while ((m = chRe.exec(src)) !== null) {
      const props = [];
      [["READ", "read"], ["NOTIFY", "notify"], ["INDICATE", "indicate"], ["WRITE_NR", "writeWithoutResponse"], ["WRITE_NO_RESPONSE", "writeWithoutResponse"]].forEach(([k, p]) => { if (new RegExp("PROPERTY_" + k + "\\b|\\b" + k + "\\b").test(m[4])) props.push(p); });
      if (/PROPERTY_WRITE\b(?!_)|\bWRITE\b(?!_)/.test(m[4])) props.push("write");
      const c = { uuid: val(m[3]).toLowerCase(), var: m[1] || "", props };
      (svcVars[m[2]] || profile.services[profile.services.length - 1] || (profile.services[0] = { uuid: "", chars: [] })).chars.push(c);
      if (m[1]) chVars[m[1]] = c;
    }
    // notify target = the characteristic that gets setValue/notify; command target = writable one with callbacks
    Object.keys(chVars).forEach(v => {
      const c = chVars[v];
      if (new RegExp("\\b" + v + "\\s*->\\s*notify\\s*\\(").test(src) || c.props.indexOf("notify") >= 0) { if (!profile.statusUuid) profile.statusUuid = c.uuid; }
      if (c.props.indexOf("write") >= 0 || c.props.indexOf("writeWithoutResponse") >= 0) { if (!profile.commandUuid) profile.commandUuid = c.uuid; }
    });
    // JSON payload formats from snprintf/sprintf, with the enclosing function name
    const inits = firmwareInitialValues(src); // P130: start values of globals / #define / enum -> payload defaults
    const fnRe = /\b(?:void|bool|int|String)\s+([A-Za-z_]\w*)\s*\([^)]*\)\s*\{/g, fns = [];
    while ((m = fnRe.exec(src)) !== null) fns.push({ name: m[1], at: m.index });
    const fmtRe = /\bs?n?printf\s*\(\s*\w+\s*,\s*(?:sizeof\s*\(?\s*\w+\s*\)?|\d+)\s*,\s*((?:"(?:\\.|[^"\\])*"\s*)+)/g;
    while ((m = fmtRe.exec(src)) !== null) {
      const fmt = cString(m[1]);
      if (!/^\s*\{/.test(fmt)) continue;
      const fn = fns.filter(f => f.at < m.index).pop();
      const fields = simideBleFormatFields(fmt);
      // P121: the argument expressions behind each %-field, to link fields to the Canvas (inputs, sensors)
      const args = topLevelArgs(src, m.index + m[0].length - m[1].length + m[1].length);
      let ai = 0;
      fields.forEach(f => { if (f.spec) { f.expr = (args[ai++] || "").trim(); f.link = linkOf(src, f.expr, numDefs); const d = initialValueOf(f.expr, inits); if (d !== null) f.dflt = d; } });
      profile.formats.push({ fn: fn ? fn.name : "", fmt, fields });
    }
    // commands the firmware compares against
    const cmdSet = new Set();
    src.replace(/\bstrn?cmp\s*\(\s*\w+\s*,\s*"([A-Za-z0-9_:\-]+)"/g, (_, c) => { cmdSet.add(c); return ""; });
    src.replace(/\b\w+\s*==\s*"([A-Za-z0-9_:\-]+)"/g, (_, c) => { cmdSet.add(c); return ""; });
    profile.commands = Array.from(cmdSet);
    return profile;
  });
  // P130: initial values the firmware starts with (#define NAME expr, global `type name = expr;`, enum members),
  // so the virtual peripheral answers with the sketch's own defaults instead of zeros (e.g. a "remote start
  // enabled" flag or an oil interval the dashboard needs before it enables its controls).
  function firmwareInitialValues(src) {
    const raw = {};
    src.replace(/^[ \t]*#define[ \t]+([A-Za-z_]\w*)[ \t]+([^\n"]+?)[ \t]*$/gm, (_, k, v) => { raw[k] = v; return ""; });
    src.replace(/^(?:static\s+|const\s+|constexpr\s+|volatile\s+)*(?:bool|float|double|int|long|short|byte|char|unsigned(?:\s+(?:long|int|char|short))?|u?int(?:8|16|32|64)_t|size_t)\s+([A-Za-z_]\w*)\s*=\s*([^;{]+);/gm, (_, k, v) => { if (!(k in raw)) raw[k] = v; return ""; });
    src.replace(/\benum\s+(?:class\s+)?\w*\s*(?::\s*\w+\s*)?\{([^}]*)\}/g, (_, body) => {
      let n = 0;
      body.split(",").forEach(part => {
        const m = part.trim().match(/^([A-Za-z_]\w*)\s*(?:=\s*(.+))?$/);
        if (!m) return;
        if (m[2] !== undefined && /^-?\d+$/.test(m[2].trim())) n = Number(m[2].trim());
        raw[m[1]] = String(n++);
      });
      return "";
    });
    // enum-typed globals: `State state = ST_IDLE;`
    src.replace(/^(?:static\s+|volatile\s+)*([A-Z]\w*)\s+([A-Za-z_]\w*)\s*=\s*([A-Za-z_]\w*)\s*;/gm, (_, t, k, v) => { if (!(k in raw) && v in raw) raw[k] = v; return ""; });
    return raw;
  }
  function initialValueOf(expr, raw, depth) {
    depth = depth || 0;
    if (depth > 6 || !expr) return null;
    let e = String(expr)
      .replace(/\(\s*(?:unsigned\s+)?(?:long\s+)?(?:int|long|float|double|bool|char|short|byte|u?int(?:8|16|32|64)_t|size_t|unsigned)\s*\)/g, "")
      .replace(/\b(?:static_cast|reinterpret_cast)\s*<[^>]+>/g, "")
      .replace(/\b(?:lroundf|lround|roundf|round)\s*\(/g, "Math.round(")
      .replace(/\b(?:fabsf|fabs|abs)\s*\(/g, "Math.abs(")
      .replace(/\btrue\b/g, "1").replace(/\bfalse\b/g, "0");
    let unknown = false;
    e = e.replace(/(\d+(?:\.\d*)?(?:[eE][-+]?\d+)?)[uUlLfF]+\b/g, "$1");
    e = e.replace(/\b(?!Math\b)([A-Za-z_]\w*)\b(?!\s*\()/g, (all, id, off, str) => {
      if (str[off - 1] === ".") return all; // Math.round
      if (!(id in raw)) { unknown = true; return "0"; }
      const v = initialValueOf(raw[id], raw, depth + 1);
      if (v === null) { unknown = true; return "0"; }
      return "(" + v + ")";
    });
    if (unknown || /(?<![.\w])(?!Math\.)[A-Za-z_]\w*\s*\(/.test(e)) return null;
    if (!/^[\d\s.+\-*/%()?:<>=!&|,]*(?:Math\.(?:round|abs)[\d\s.+\-*/%()?:<>=!&|,]*)*$/.test(e)) return null;
    try {
      const v = Function('"use strict";return (' + e + ");")();
      return (typeof v === "number" && Number.isFinite(v)) ? v : (typeof v === "boolean" ? (v ? 1 : 0) : null);
    } catch (err) { return null; }
  }
  window.simideBleInitialValueOf = (expr, code) => initialValueOf(expr, firmwareInitialValues(stripComments(code || "")));

  // text after the format literal up to the closing ")" of the printf call -> top-level argument expressions
  function topLevelArgs(src, from) {
    const out = []; let depth = 0, cur = "", i = from;
    for (; i < src.length; i++) {
      const ch = src[i];
      if (ch === "(") depth++;
      else if (ch === ")") { if (depth === 0) break; depth--; }
      if (ch === "," && depth === 0) { if (cur.trim()) out.push(cur); cur = ""; continue; }
      cur += ch;
    }
    if (cur.trim()) out.push(cur);
    return out;
  }
  // P121: a field fed by a digital input (digitalRead(PIN) / obj.isHigh()/isLow() with obj.begin(PIN) or Type obj(PIN))
  // or by a 1-Wire temperature (a function or variable fed from getTempC*) can follow the Canvas; others stay manual.
  function linkOf(src, expr, numDefs) {
    const pinVal = t => numDefs[t] !== undefined ? numDefs[t] : (/^\d+$/.test(t) ? t : null);
    let m = expr.match(/digitalRead\s*\(\s*(\w+)\s*\)/);
    if (m && pinVal(m[1])) return { kind: "pin", pin: pinVal(m[1]), invert: /!\s*digitalRead/.test(expr), source: m[1] };
    m = expr.match(/\b(\w+)\s*\.\s*is(High|Low)\s*\(\s*\)/);
    if (m) {
      const b = src.match(new RegExp("\\b" + m[1] + "\\s*\\.\\s*begin\\s*\\(\\s*(\\w+)")) || src.match(new RegExp("\\b\\w+\\s+" + m[1] + "\\s*\\(\\s*(\\w+)"));
      if (b && pinVal(b[1])) return { kind: "pin", pin: pinVal(b[1]), invert: m[2] === "Low", source: b[1] };
    }
    const tempVars = [];
    src.replace(/\b(\w+)\s*=\s*[^;]*getTemp[CF]\w*\s*\(/g, (_, v) => { tempVars.push(v); return ""; });
    src.replace(/\bfloat\s+(\w+)\s*=\s*\w+\s*\.\s*getTemp[CF]/g, (_, v) => { tempVars.push(v); return ""; });
    // follow plain copies (float t = sensor.getTempCByIndex(0); … tempC = t;) a few levels
    for (let k = 0; k < 3; k++) tempVars.slice().forEach(v => { src.replace(new RegExp("\\b(\\w+)\\s*=\\s*" + v + "\\s*;", "g"), (_, w) => { if (tempVars.indexOf(w) < 0) tempVars.push(w); return ""; }); });
    const tv = tempVars;
    m = expr.match(/\b(\w+)\s*\(\s*\)/);
    if (m) {
      const body = (src.match(new RegExp("\\b" + m[1] + "\\s*\\([^)]*\\)\\s*\\{([\\s\\S]*?)\\n\\}")) || [])[1] || "";
      if (/getTemp[CF]/.test(body) || tv.some(v => new RegExp("\\b" + v + "\\b").test(body)))
        return { kind: "temp", scale: /\*\s*10(?:\.0f?)?\b/.test(body) ? 10 : 1, source: m[1] + "()" };
    }
    if (tv.some(v => new RegExp("\\b" + v + "\\b").test(expr))) return { kind: "temp", scale: /\*\s*10(?:\.0f?)?\b/.test(expr) ? 10 : 1, source: expr };
    return null;
  }
  // value of a linked field from the Canvas (root schematic of the node), or null when nothing is wired / known
  window.simideBleCanvasValue = simideBind__("simideBleCanvasValue", function (link) {
    if (!link) return null;
    const s = (typeof getRootMainSchematic === "function" && getRootMainSchematic()) || (typeof currentSchematic !== "undefined" ? currentSchematic : null);
    if (!s) return null;
    const parts = s.parts || [];
    if (link.kind === "temp") {
      const t = parts.find(p => p && /ds18b20|tmp102/i.test(String(p.type || "")) && p.attrs && p.attrs.temperature !== undefined && p.attrs.temperature !== "");
      const v = t ? parseFloat(t.attrs.temperature) : NaN;
      return Number.isFinite(v) ? Math.round(v * link.scale) : null;
    }
    if (link.kind === "pin") {
      const mcu = parts.find(p => p && p.id === "mcu1") || parts.find(p => p && /esp32|arduino|board-/i.test(String(p.type || "")));
      if (!mcu) return null;
      const key = `${mcu.id}:${link.pin}`;
      const c = (s.connections || []).find(c => c && !(c[4] && c[4].cut) && (c[0] === key || c[1] === key));
      if (!c) return null;
      const other = String(c[0] === key ? c[1] : c[0]).split(":")[0];
      const part = parts.find(p => p && p.id === other);
      if (!part || !part.attrs || part.attrs.value === undefined) return null;
      const sw = typeof simideSwitchLevel === "function" && /switch|button|reed|float|pir|limit/i.test(String(part.type || "")) ? simideSwitchLevel(part, s) : null; // P134: contact to 0 V = LOW when ON
      const level = sw !== null && sw !== undefined ? sw : (String(part.attrs.value) === "1" ? 1 : 0);
      return link.invert ? 1 - level : level;
    }
    return null;
  });
  // '{"t":"s","st":%u,"tc":%d,"e":"%s"}' -> [{key:"t", constant:"s"}, {key:"st", spec:"u"}, …]
  window.simideBleFormatFields = simideBind__("simideBleFormatFields", function (fmt) {
    const out = [], re = /"([A-Za-z0-9_]+)"\s*:\s*("?)(%[-+ #0]*\d*(?:\.\d+)?(?:hh|h|ll|l|z)?([duisfxXc])|[^,"}]*)\2/g;
    let m;
    while ((m = re.exec(fmt)) !== null) {
      if (m[4]) out.push({ key: m[1], spec: m[4], quoted: m[2] === '"' });
      else out.push({ key: m[1], constant: m[3] });
    }
    return out;
  });
  window.simideBleRenderFormat = simideBind__("simideBleRenderFormat", function (fmt, values) {
    let i = 0;
    const fields = simideBleFormatFields(fmt).filter(f => f.spec);
    return fmt.replace(/%[-+ #0]*\d*(?:\.\d+)?(?:hh|h|ll|l|z)?([duisfxXc%])/g, (all, t) => {
      if (t === "%") return "%";
      const f = fields[i++], v = f ? values[f.key] : "";
      if (t === "s" || t === "c") return String(v == null ? "" : v).replace(/["\\]/g, "");
      const n = Number(v);
      return String(Number.isFinite(n) ? (t === "f" ? n : Math.trunc(n)) : 0);
    });
  });

  // ---- 2. Web Bluetooth shim (runs inside the sandboxed dashboard iframe) ------------------------------------
  window.SIMIDE_BLE_SHIM_JS = simideBind__("SIMIDE_BLE_SHIM_JS", "(" + function () {
    var seq = 0, pending = {}, chars = {}, device = null;
    function call(op, args) {
      return new Promise(function (resolve, reject) {
        var id = ++seq; pending[id] = { resolve: resolve, reject: reject };
        parent.postMessage({ type: "simide:ble", id: id, op: op, args: args || {} }, "*");
      });
    }
    function dv(bytes) { var u = new Uint8Array(bytes || []); return new DataView(u.buffer); }
    function bytesOf(data) {
      if (data instanceof DataView) return Array.from(new Uint8Array(data.buffer, data.byteOffset, data.byteLength));
      if (data instanceof ArrayBuffer) return Array.from(new Uint8Array(data));
      if (ArrayBuffer.isView(data)) return Array.from(new Uint8Array(data.buffer, data.byteOffset, data.byteLength));
      return [];
    }
    function Emitter() { this._l = {}; }
    Emitter.prototype.addEventListener = function (t, f) { (this._l[t] = this._l[t] || []).push(f); };
    Emitter.prototype.removeEventListener = function (t, f) { this._l[t] = (this._l[t] || []).filter(function (x) { return x !== f; }); };
    Emitter.prototype.dispatchEvent = function (ev) { var self = this; (this._l[ev.type] || []).forEach(function (f) { try { f.call(self, ev); } catch (e) { setTimeout(function () { throw e; }); } }); if (typeof this["on" + ev.type] === "function") this["on" + ev.type](ev); return true; };
    function Char(service, info) {
      Emitter.call(this); this.service = service; this.uuid = info.uuid; this.value = null;
      var p = {}; (info.props || []).forEach(function (k) { p[k] = true; }); this.properties = p;
    }
    Char.prototype = Object.create(Emitter.prototype);
    Char.prototype.startNotifications = function () { var self = this; return call("start", { uuid: this.uuid }).then(function () { return self; }); };
    Char.prototype.stopNotifications = function () { var self = this; return call("stop", { uuid: this.uuid }).then(function () { return self; }); };
    Char.prototype.readValue = function () { var self = this; return call("read", { uuid: this.uuid }).then(function (b) { self.value = dv(b); return self.value; }); };
    Char.prototype.writeValue = function (d) { return call("write", { uuid: this.uuid, bytes: bytesOf(d), response: true }).then(function () {}); };
    Char.prototype.writeValueWithResponse = Char.prototype.writeValue;
    Char.prototype.writeValueWithoutResponse = function (d) { return call("write", { uuid: this.uuid, bytes: bytesOf(d), response: false }).then(function () {}); };
    function Service(server, uuid) { this.device = server.device; this.uuid = uuid; this.isPrimary = true; }
    Service.prototype.getCharacteristic = function (uuid) {
      var self = this; uuid = String(uuid).toLowerCase();
      return call("char", { service: this.uuid, uuid: uuid }).then(function (info) { var c = chars[uuid] || (chars[uuid] = new Char(self, info)); return c; });
    };
    Service.prototype.getCharacteristics = function () {
      var self = this;
      return call("chars", { service: this.uuid }).then(function (list) { return list.map(function (info) { return chars[info.uuid] || (chars[info.uuid] = new Char(self, info)); }); });
    };
    function Server(dev) { this.device = dev; this.connected = false; }
    Server.prototype.connect = function () { var self = this; return call("connect").then(function () { self.connected = true; return self; }); };
    Server.prototype.disconnect = function () { this.connected = false; call("disconnect"); var d = this.device; setTimeout(function () { d.dispatchEvent({ type: "gattserverdisconnected", target: d }); }); };
    Server.prototype.getPrimaryService = function (uuid) { var self = this; uuid = String(uuid).toLowerCase(); return call("service", { uuid: uuid }).then(function () { return new Service(self, uuid); }); };
    Server.prototype.getPrimaryServices = function () { var self = this; return call("services").then(function (l) { return l.map(function (u) { return new Service(self, u); }); }); };
    function Device(info) { Emitter.call(this); this.id = info.id; this.name = info.name; this.gatt = new Server(this); }
    Device.prototype = Object.create(Emitter.prototype);
    var bt = {
      requestDevice: function (opts) { return call("request", { options: JSON.parse(JSON.stringify(opts || {})) }).then(function (info) { device = new Device(info); return device; }); },
      getAvailability: function () { return Promise.resolve(true); },
      getDevices: function () { return Promise.resolve(device ? [device] : []); },
      addEventListener: function () {}, removeEventListener: function () {}
    };
    try { Object.defineProperty(navigator, "bluetooth", { value: bt, configurable: true }); } catch (e) { navigator.bluetooth = bt; }
    window.addEventListener("message", function (ev) {
      var d = ev.data || {};
      if (ev.source !== parent) return;
      if (d.type === "simide:ble-reply" && pending[d.id]) { var p = pending[d.id]; delete pending[d.id]; if (d.ok) p.resolve(d.result); else { var e = new Error(d.error || "GATT operation failed"); e.name = d.errorName || "NetworkError"; p.reject(e); } }
      else if (d.type === "simide:ble-notify" && chars[d.uuid]) { var c = chars[d.uuid]; c.value = dv(d.bytes); c.dispatchEvent({ type: "characteristicvaluechanged", target: c }); }
      else if (d.type === "simide:ble-disconnect" && device) { device.gatt.connected = false; device.dispatchEvent({ type: "gattserverdisconnected", target: device }); }
    });
  } + ")();");
  window.simideBleShimHtml = simideBind__("simideBleShimHtml", function (html) {
    const tag = "<script data-simide-ble-shim=\"1\">" + SIMIDE_BLE_SHIM_JS + "<\/script>";
    const s = String(html || "");
    if (/<head[^>]*>/i.test(s)) return s.replace(/<head[^>]*>/i, m => m + tag);
    if (/<html[^>]*>/i.test(s)) return s.replace(/<html[^>]*>/i, m => m + "<head>" + tag + "</head>");
    return tag + s;
  });

  // ---- 3. Virtual peripheral (parent side) ------------------------------------------------------------------
  const enc = new TextEncoder(), dec = new TextDecoder();
  let dev = null; // { profile, iframe, connected, subscribed:Set, values:[{}], log:[], autoAck, heartbeatFmt, timer }
  window.simideBleDevice = simideBind__("simideBleDevice", () => dev);
  function log(dir, text) {
    if (!dev) return;
    dev.log.unshift({ t: new Date().toLocaleTimeString(), dir, text });
    if (dev.log.length > 80) dev.log.pop();
    renderLog();
  }
  function post(msg) { try { dev && dev.iframe && dev.iframe.contentWindow && dev.iframe.contentWindow.postMessage(msg, "*"); } catch (e) { /* closed */ } }
  function sendFormat(i, why) {
    if (!dev || !dev.connected) return false;
    const f = dev.profile.formats[i];
    if (!f) return false;
    const txt = simideBleRenderFormat(f.fmt, Object.assign({}, dev.values[i] || {}, canvasValues(i)));
    const uuid = dev.profile.statusUuid;
    if (!dev.subscribed.has(uuid)) { log("·", `not subscribed — ${why || "notify"} dropped`); return false; }
    post({ type: "simide:ble-notify", uuid, bytes: Array.from(enc.encode(txt)) });
    if (why) log("↑", txt + `  (${why})`); else dev.heartbeats = (dev.heartbeats || 0) + 1; // heartbeats are counted, not logged
    return true;
  }
  // P121: linked fields follow the Canvas (switch / button / sensor parts wired to the firmware's input pins)
  function canvasValues(i) {
    const out = {};
    if (!dev || !dev.linkCanvas) return out;
    (dev.profile.formats[i].fields || []).forEach(f => { if (f.link) { const v = simideBleCanvasValue(f.link); if (v !== null && v !== undefined) out[f.key] = v; } });
    return out;
  }
  function pollCanvas() {
    if (!dev || !dev.linkCanvas) return;
    const snap = JSON.stringify(dev.profile.formats.map((f, i) => canvasValues(i)));
    if (snap === dev.lastCanvas) return;
    const first = dev.lastCanvas === undefined;
    dev.lastCanvas = snap;
    renderPanel();
    if (!first && dev.connected && dev.heartbeatFmt >= 0 && !twinRunning()) sendFormat(dev.heartbeatFmt, "canvas changed");
  }
  window.simideBlePollCanvas = pollCanvas;
  // ---- P132 (BLE-FW-1) / P133: firmware twin — the node's .ino compiled for this computer runs the real logic. The
  // process is shared with ▶ Start Simulation through window.simideTwin (src/04e, owner "ble").
  const toHex = txt => Array.from(enc.encode(String(txt))).map(b => b.toString(16).padStart(2, "0")).join("");
  const T = () => simideTwin;
  function twinRunning() { return !!(dev && dev.fw && T() && T().running()); }
  function twinSend(lines) { if (T()) T().send(lines); }
  function twinOnEvent(e) {
    if (!dev || !dev.fw) return;
    if (e.tid && T() && e.tid !== T().id) return; // P135: other MCUs' twins (e.g. the ESP bridge) are not this BLE device
    const fw = dev.fw;
    if (e.ev === "notify") {
      const uuid = String(e.uuid || "").toLowerCase(), txt = String(e.data == null ? "" : e.data);
      fw.lastValue[uuid] = txt;
      try { // mirror the payload into the panel fields of the matching format
        const obj = JSON.parse(txt), keys = Object.keys(obj);
        const i = dev.profile.formats.findIndex(f => { const k = f.fields.map(x => x.key); return keys.every(x => k.indexOf(x) >= 0); });
        if (i >= 0) dev.values[i] = Object.assign({}, dev.values[i], obj);
      } catch (err) { /* not JSON */ }
      const delivered = dev.connected && dev.subscribed.has(uuid);
      if (delivered) post({ type: "simide:ble-notify", uuid, bytes: Array.from(enc.encode(txt)) });
      // log a payload only when it really changed (uptime / timestamp counters alone do not count)
      const sig = (fw.writes || 0) + "#" + txt.replace(/"(up|uptime|ms|ts|time|millis)"\s*:\s*-?\d+/gi, "");
      const lk = uuid + "|" + ((txt.match(/^\{\s*"[^"]+"\s*:\s*"?([^,"}]*)/) || [])[1] || ""); // one slot per payload type
      if (fw.lastLogged[lk] !== sig) { fw.lastLogged[lk] = sig; log("↑", txt + (delivered ? "  (firmware)" : "  (firmware — not subscribed)")); }
      fw.dirty = true;
    } else if (e.ev === "gpio" || e.ev === "pwm") { fw.dirty = true; }
    else if (e.ev === "serial") { String(e.text || "").split(/\r?\n/).filter(x => x.trim()).slice(0, 20).forEach(x => log("⌨", x.slice(0, 160))); }
    else if (e.ev === "ready") { log("·", "firmware setup() done — loop() running"); }
    else if (e.ev === "exit") { log("·", "firmware twin stopped (" + (e.reason || "stopped") + ")"); fw.dirty = true; }
    else if (e.ev === "warn") { log("·", String(e.text || "")); }
    if (fw.dirty) { fw.dirty = false; if (!fw.renderQueued) { fw.renderQueued = true; setTimeout(() => { if (dev && dev.fw) { dev.fw.renderQueued = false; renderPanel(); } }, 120); } }
  }
  function twinStart(firmware, opts, restart) {
    if (!T()) return;
    if (dev.fw && dev.fw.unsub) dev.fw.unsub();
    dev.fw = { lastValue: {}, lastLogged: {}, unsub: T().subscribe(twinOnEvent) };
    const mine = dev;
    const joined = T().running();
    log("·", joined ? "firmware twin already running (▶ Simulation) — joining it" : "firmware twin: building the firmware for this computer (first time can take ~20 s; unchanged firmware starts instantly)…");
    renderPanel();
    const o = { owner: "ble", filename: (opts && opts.filename) || "ble_firmware.ino", board: (opts && opts.board) || "" };
    (restart ? T().restart(firmware, o) : T().start(firmware, o)).then(r => {
      if (dev !== mine) return;
      if (r && r.ok) {
        log("·", `firmware twin running (${r.reused ? "shared with the Canvas simulation" : (r.cached ? "unchanged firmware, cached build" : "built in " + r.seconds + " s")}) — commands go to the real firmware logic`);
        if (dev.connected) twinSend(["C 1"]);
      } else log("·", "firmware twin unavailable — " + ((r && r.message) || "host build failed") + " Falling back to behavioral mode (auto-ack).");
      renderPanel();
    });
  }
  window.simideBleTwinState = () => (dev && dev.fw && T() ? { state: T().state, reason: T().reason, outputs: Object.assign({}, ...Object.keys(T().outputs).map(k => ({ [k]: T().outputs[k].v }))) } : null);
  function ackFormatIndex() {
    return dev.profile.formats.findIndex(f => {
      const k = f.fields.map(x => x.key);
      return k.some(x => /^(c|cmd|command)$/i.test(x)) && k.some(x => /^(ok|res|result)$/i.test(x));
    });
  }
  function handleWrite(text, uuid) {
    log("↓", text);
    if (twinRunning()) { dev.fw.writes = (dev.fw.writes || 0) + 1; twinSend(["W " + String(uuid || dev.profile.commandUuid || "").toLowerCase() + " " + toHex(text)]); return; }
    const head = String(text).split(/[:\s]/)[0];
    if (/^GET/i.test(head)) { // a "get" command: answer with the format whose function name matches (e.g. GETP -> SendParams)
      const want = head.slice(3).toLowerCase();
      const i = dev.profile.formats.findIndex(f => want && f.fn.toLowerCase().indexOf(want) >= 0 && f.fn.toLowerCase().indexOf("ack") < 0)
        ;
      const j = i >= 0 ? i : dev.profile.formats.findIndex(f => /param/i.test(f.fn));
      if (j >= 0) { setTimeout(() => sendFormat(j, "reply to " + head), 30); return; }
    }
    const ai = ackFormatIndex();
    if (dev.autoAck && ai >= 0) {
      const vals = {};
      dev.profile.formats[ai].fields.forEach(f => { if (!f.spec) return; vals[f.key] = /^(c|cmd|command)$/i.test(f.key) ? head : (/^(ok|res|result)$/i.test(f.key) ? 1 : ""); });
      dev.values[ai] = Object.assign({}, dev.values[ai], vals);
      setTimeout(() => sendFormat(ai, "auto-ack — firmware logic not executed"), 30);
    }
  }
  function onMessage(ev) {
    const d = ev.data || {};
    if (!dev || !dev.iframe || ev.source !== dev.iframe.contentWindow || d.type !== "simide:ble") return;
    const P = dev.profile, a = d.args || {};
    const reply = (ok, result, error, errorName) => post({ type: "simide:ble-reply", id: d.id, ok, result, error, errorName });
    const svc = u => P.services.find(s => s.uuid === String(u || "").toLowerCase());
    const chr = u => { for (const s of P.services) { const c = s.chars.find(x => x.uuid === String(u || "").toLowerCase()); if (c) return c; } return null; };
    switch (d.op) {
      case "request": {
        const f = (a.options && a.options.filters) || [], acceptAll = a.options && a.options.acceptAllDevices;
        const match = acceptAll || !f.length || f.some(x => (x.services || []).some(u => svc(u)) || (x.name && x.name === P.name) || (x.namePrefix && P.name.indexOf(x.namePrefix) === 0));
        if (!match) { log("·", "requestDevice: filter does not match the virtual device"); return reply(false, null, "User cancelled the requestDevice() chooser.", "NotFoundError"); }
        log("·", `requestDevice → ${P.name} (virtual)`);
        return reply(true, { id: "simide-virtual-" + P.name, name: P.name });
      }
      case "connect": dev.connected = true; log("·", "GATT connected"); if (twinRunning()) twinSend(["C 1"]); renderPanel(); return reply(true, null);
      case "disconnect": dev.connected = false; dev.subscribed.clear(); log("·", "GATT disconnected by dashboard"); if (twinRunning()) twinSend(["C 0"]); renderPanel(); return reply(true, null);
      case "services": return reply(true, P.services.map(s => s.uuid));
      case "service": return svc(a.uuid) ? reply(true, null) : reply(false, null, "No Services matching UUID found in Device.", "NotFoundError");
      case "chars": { const s = svc(a.service); return reply(true, s ? s.chars.map(c => ({ uuid: c.uuid, props: c.props })) : []); }
      case "char": { const c = chr(a.uuid); return c ? reply(true, { uuid: c.uuid, props: c.props }) : reply(false, null, "No Characteristics matching UUID found in Service.", "NotFoundError"); }
      case "start": dev.subscribed.add(String(a.uuid).toLowerCase()); log("·", "notifications on " + a.uuid); renderPanel(); return reply(true, null);
      case "stop": dev.subscribed.delete(String(a.uuid).toLowerCase()); return reply(true, null);
      case "read": { if (twinRunning() && dev.fw.lastValue[String(a.uuid || "").toLowerCase()] !== undefined) return reply(true, Array.from(enc.encode(dev.fw.lastValue[String(a.uuid).toLowerCase()])));
        const i = dev.heartbeatFmt; return reply(true, Array.from(enc.encode(i >= 0 && P.formats[i] ? simideBleRenderFormat(P.formats[i].fmt, dev.values[i] || {}) : ""))); }
      case "write": reply(true, null); handleWrite(dec.decode(new Uint8Array(a.bytes || [])), a.uuid); return undefined;
      default: return reply(false, null, "unsupported op " + d.op);
    }
  }
  window.addEventListener("message", onMessage);

  // ---- 4. Dialog: dashboard (left) + virtual device panel (right) --------------------------------------------
  function renderLog() {
    const box = document.getElementById("simideBleLog");
    if (box && dev) box.innerHTML = dev.log.map(l => `<div><span style="color:#64748b">${H(l.t)}</span> <b style="color:${l.dir === "↓" ? "#fbbf24" : (l.dir === "↑" ? "#22d3ee" : "#94a3b8")}">${H(l.dir)}</b> ${H(l.text)}</div>`).join("");
  }
  function twinPanelHtml() {
    const fw = dev.fw ? { state: T() ? T().state : "off", reason: T() ? T().reason : "", outputs: T() ? T().outputs : {} } : null;
    if (fw && fw.state === "running") {
      const outs = Object.keys(fw.outputs).sort((a, b) => a - b).map(p => { const o = fw.outputs[p]; return `<code title="GPIO ${H(p)}">GPIO${H(p)}=${H(o.pwm !== undefined ? "pwm " + o.pwm : o.v)}</code>`; }).join(" ");
      return `<div style="color:#34d399">Firmware logic: <b>running</b> — the node firmware runs on this computer (firmware twin); commands, PIN and state machine are the real code.</div>`
        + (outs ? `<div style="color:#94a3b8;margin-top:2px">Outputs: ${outs}</div>` : "")
        + `<button type="button" data-ble-twin="restart" style="margin-top:3px;padding:1px 6px;border:1px solid #475569;background:#1e293b;color:#e2e8f0;border-radius:4px;font:11px monospace;cursor:pointer" title="Restart the firmware (power cycle): setup() runs again">⟳ Restart firmware</button>`;
    }
    if (fw && fw.state === "building") return `<div style="color:#fbbf24">Firmware logic: building the firmware twin…</div>`;
    const why = fw && fw.reason ? ` (${H(fw.reason)})` : "";
    return `<div style="color:#94a3b8">Behavioral BLE${why}: profile & payload formats from the firmware; firmware logic (PIN, state machine) is not executed.</div>`
      + `<button type="button" data-ble-twin="restart" style="margin-top:3px;padding:1px 6px;border:1px solid #475569;background:#1e293b;color:#e2e8f0;border-radius:4px;font:11px monospace;cursor:pointer">▶ Run firmware logic</button>`;
  }
  function renderPanel() {
    const box = document.getElementById("simideBlePanel");
    if (!box || !dev) return;
    const P = dev.profile;
    const inp = "width:72px;padding:1px 4px;background:#0f172a;border:1px solid #475569;color:#f1f5f9;border-radius:2px;font:11px monospace";
    box.innerHTML = `<div style="color:#38bdf8;font-weight:bold">${H(P.name)} <span style="color:${dev.connected ? "#34d399" : "#94a3b8"}">● ${dev.connected ? "connected" : "advertising"}</span></div>
      ${twinPanelHtml()}
      ${P.services.map(s => `<div style="margin-top:4px">Service <code>${H(s.uuid)}</code>${s.chars.map(c => `<div style="padding-left:10px"><code>${H(c.uuid)}</code> ${H(c.props.join(" · "))}${dev.subscribed.has(c.uuid) ? ' <span style="color:#34d399">(subscribed)</span>' : ""}</div>`).join("")}</div>`).join("")}
      <label style="display:block;margin-top:6px"><input type="checkbox" data-ble-link ${dev.linkCanvas ? "checked" : ""}> follow the Canvas (fields fed by input pins / sensors)</label>
      ${twinRunning() ? "" : `<label style="display:block"><input type="checkbox" data-ble-autoack ${dev.autoAck ? "checked" : ""}> auto-ack writes</label>`}
      <label style="display:block">heartbeat every 2 s: <select data-ble-hb style="background:#0f172a;color:#f1f5f9;border:1px solid #475569;font:11px monospace"><option value="-1">off</option>${P.formats.map((f, i) => `<option value="${i}" ${i === dev.heartbeatFmt ? "selected" : ""}>${H(f.fn || "format " + (i + 1))}</option>`).join("")}</select></label>
      ${P.formats.map((f, i) => `<div style="margin-top:6px;border-top:1px solid #1e293b;padding-top:4px"><b>${H(f.fn || "format " + (i + 1))}</b> <button type="button" data-ble-send="${i}" style="padding:1px 6px;border:1px solid #f59e0b;background:#78350f;color:#fde68a;border-radius:4px;font:11px monospace;cursor:pointer">notify</button>
        <div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:3px">${f.fields.map(x => { if (!x.spec) return null; const cv = dev.linkCanvas && x.link ? simideBleCanvasValue(x.link) : null; return cv !== null && cv !== undefined
          ? `<label title="${H(x.expr || "")} — follows the Canvas (${H(x.link.kind === "pin" ? "GPIO " + x.link.pin : "temperature ×" + x.link.scale)})" style="color:#34d399">${H(x.key)} <input data-ble-canvas="${H(x.key)}" value="${H(cv)}" disabled style="${inp};color:#34d399;border-color:#065f46"> ⟵ ${H(x.link.kind === "pin" ? "GPIO" + x.link.pin : "°C")}</label>`
          : `<label title="%${H(x.spec)} ${H(x.expr || "")}">${H(x.key)} <input data-ble-f="${i}" data-ble-k="${H(x.key)}" value="${H((dev.values[i] || {})[x.key] == null ? "" : dev.values[i][x.key])}" style="${inp}"></label>`; }).filter(Boolean).join("") + f.fields.filter(x => !x.spec).map(x => `<span style="color:#64748b">${H(x.key)}=${H(x.constant)}</span>`).join("")}</div></div>`).join("")}
      ${P.commands.length ? `<div style="margin-top:6px;color:#94a3b8">Commands in firmware: ${P.commands.map(c => `<code>${H(c)}</code>`).join(" ")}</div>` : ""}`;
  }
  // P120: the BLE dashboard lives inside the Server tab (like a running Python dashboard), so it keeps running while
  // the user switches to the Canvas; outside the app shell (no #serverBleDashboardView) it falls back to an overlay.
  function serverViews(showBle) {
    const host = document.getElementById("serverBleDashboardView"), cfg = document.getElementById("serverWorkspaceConfigView"), live = document.getElementById("serverLiveDashboardView");
    if (!host) return null;
    if (showBle) {
      [cfg, live].forEach(v => { if (v) { v.classList.add("hidden"); v.classList.remove("flex"); } });
      host.classList.remove("hidden"); host.classList.add("flex");
    } else {
      host.classList.add("hidden"); host.classList.remove("flex"); host.innerHTML = "";
      if (typeof updateServerFloatingAndHeaderUi === "function") updateServerFloatingAndHeaderUi();
      else if (cfg) { cfg.classList.remove("hidden"); cfg.classList.add("flex"); }
    }
    return host;
  }
  window.simideCloseBleDashboard = simideBind__("simideCloseBleDashboard", function () {
    if (dev && dev.timer) clearInterval(dev.timer);
    if (dev && dev.canvasTimer) clearInterval(dev.canvasTimer);
    if (dev && dev.fw) { if (dev.fw.unsub) dev.fw.unsub(); if (dev.connected) twinSend(["C 0"]); if (T()) T().stop("ble"); }
    if (dev && dev.connected) post({ type: "simide:ble-disconnect" });
    const had = !!dev;
    dev = null;
    const o = document.getElementById("simideBleDialog");
    if (o) o.remove();
    if (had || document.getElementById("serverBleDashboardView")) serverViews(false);
    if (typeof simideBleStatusChanged === "function") simideBleStatusChanged(false);
  });
  // html: dashboard source; firmware: main firmware source of the node (the virtual peripheral)
  window.simideOpenBleDashboard = simideBind__("simideOpenBleDashboard", function (html, firmware, title, opts) {
    simideCloseBleDashboard();
    const profile = simideBleProfileFromIno(firmware || "");
    if (!profile) { if (typeof showToast === "function") showToast("📡 The node's main firmware has no BLE server (BLEDevice::init) — set the BLE firmware as 🎯 Main first.", "warn"); return null; }
    const hb = profile.formats.findIndex(f => /status/i.test(f.fn));
    dev = { profile, iframe: null, connected: false, subscribed: new Set(), values: profile.formats.map(f => { const v = {}; (f.fields || []).forEach(x => { if (x.dflt !== undefined) v[x.key] = x.dflt; }); return v; }), log: [], autoAck: true, heartbeatFmt: hb, timer: null, linkCanvas: true, canvasTimer: null };
    const host = serverViews(true);
    const o = document.createElement("div");
    o.id = "simideBleDialog";
    o.setAttribute("style", host ? "flex:1;min-height:0;display:flex;flex-direction:column;font:11px monospace"
      : "position:fixed;inset:0;z-index:99990;background:rgba(2,6,23,0.6);display:flex;align-items:center;justify-content:center;font:11px monospace");
    o.innerHTML = `<div style="${host ? "flex:1;min-height:0;width:100%" : "width:min(1280px,96vw);height:min(820px,92vh);border:1px solid #38bdf8;border-radius:10px"};display:flex;flex-direction:column;background:#0f172a;overflow:hidden">
      <div style="padding:6px 10px;border-bottom:1px solid #1e293b;color:#38bdf8;font:bold 12px monospace;display:flex;justify-content:space-between;align-items:center"><span><span style="color:#34d399">●</span> 📡 BLE Dashboard — ${H(title || "dashboard")} ↔ virtual ${H(profile.name)} <span style="color:#94a3b8;font-weight:normal">(keeps running while you work on the Canvas)</span></span><button type="button" data-ble-close style="padding:2px 8px;border:1px solid #ef4444;background:#374151;color:#fecaca;border-radius:5px;cursor:pointer" title="Stop the BLE dashboard and return to the Server files">⏹ Stop</button></div>
      <div style="flex:1;min-height:0;display:flex"><iframe id="simideBleFrame" sandbox="allow-scripts allow-forms allow-modals" style="flex:1;border:0;background:#fff"></iframe>
      <div style="width:360px;display:flex;flex-direction:column;border-left:1px solid #1e293b;color:#e2e8f0"><div id="simideBlePanel" style="padding:8px;overflow:auto;max-height:55%"></div>
      <div style="padding:4px 8px;border-top:1px solid #1e293b;color:#94a3b8">Log (↓ write from dashboard, ↑ notify to dashboard)</div><div id="simideBleLog" style="flex:1;overflow:auto;padding:0 8px 8px"></div></div></div></div>`;
    (host || document.body).appendChild(o);
    dev.iframe = o.querySelector("#simideBleFrame");
    o.addEventListener("click", ev => {
      const t = ev.target;
      if (t.closest("[data-ble-close]")) return simideCloseBleDashboard();
      const s = t.closest("[data-ble-send]");
      if (s) sendFormat(Number(s.getAttribute("data-ble-send")), "manual");
      if (t.closest("[data-ble-twin]")) twinStart(firmware, opts, true);
    });
    o.addEventListener("change", ev => {
      const t = ev.target;
      if (t.matches("[data-ble-autoack]")) dev.autoAck = t.checked;
      else if (t.matches("[data-ble-link]")) { dev.linkCanvas = t.checked; dev.lastCanvas = undefined; renderPanel(); }
      else if (t.matches("[data-ble-hb]")) dev.heartbeatFmt = Number(t.value);
      else if (t.matches("[data-ble-f]")) { const i = Number(t.getAttribute("data-ble-f")); dev.values[i] = Object.assign({}, dev.values[i], { [t.getAttribute("data-ble-k")]: t.value }); sendFormat(i, "value changed"); }
    });
    o.addEventListener("keydown", ev => ev.stopPropagation()); // canvas shortcuts must not fire while typing here
    dev.timer = setInterval(() => { if (dev && dev.connected && dev.heartbeatFmt >= 0 && !twinRunning()) sendFormat(dev.heartbeatFmt, null); }, 2000); // the twin sends its own status
    dev.canvasTimer = setInterval(pollCanvas, 400); // the twin's Canvas inputs are fed by src/04e
    dev.iframe.srcdoc = simideBleShimHtml(html);
    renderPanel();
    if (typeof simideBleStatusChanged === "function") simideBleStatusChanged(true, profile.name);
    log("·", `virtual ${profile.name} advertising (${profile.services.length} service, ${profile.formats.length} payload formats)`);
    if (!(opts && opts.behavioralOnly)) twinStart(firmware, opts);
    return dev;
  });
})();
