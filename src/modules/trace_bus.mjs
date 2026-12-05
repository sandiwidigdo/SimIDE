// SimIDE ES module (CLEAN-4 pilot): pure signal trace + UART / RS485 bus timing (no DOM).
// Source of truth for what src/04b used to hold between @@SIMIDE_TRACE_BUS_BEGIN/_END. Linked into the classic
// script src/00b_esm_modules.gen.js by tools/build_esm_modules.py; src/04b publishes SIMIDE_GLOBALS via simideEsmPublish.

// ------------------------------------------------------------------ trace
// Lanes are change-only point lists [[t, value], ...]. kind: "digital" | "analog" | "text".
export function createTrace(opts) {
  const o = opts || {};
  const maxPoints = Number(o.maxPoints) > 0 ? Number(o.maxPoints) : 4000;
  const maxSerial = Number(o.maxSerial) > 0 ? Number(o.maxSerial) : 2000;
  const lanes = new Map();
  const serial = [];
  const trace = {
    startedAt: o.startedAt || 0,
    t: 0,
    lanes,
    serial,
    record(t, key, value, meta) {
      if (value === undefined) return;
      const lane = laneFor(lanes, key, value, meta);
      promoteToAnalog(lane, value, meta);
      if (appendChange(lane.points, t, value, maxPoints) && t > trace.t) trace.t = t;
    },
    recordSerial(t, tag, text) {
      serial.push({ t, tag: String(tag || ""), text: String(text || "") });
      if (serial.length > maxSerial) serial.splice(0, serial.length - maxSerial);
      if (t > trace.t) trace.t = t;
    },
    lane(key) { return lanes.get(key) || null; },
    keys() { return Array.from(lanes.keys()); },
    clear() { lanes.clear(); serial.length = 0; trace.t = 0; }
  };
  return trace;
}
// The lane for key, created on first use; a later meta.label renames it.
function laneFor(lanes, key, value, meta) {
  let lane = lanes.get(key);
  if (!lane) {
    const m = meta || {};
    lane = { key, label: m.label || key, group: m.group || "", kind: m.kind || kindOf(value), points: [] };
    lanes.set(key, lane);
  } else if (meta && meta.label && lane.label !== meta.label) {
    lane.label = meta.label;
  }
  return lane;
}
// A numeric lane that started at 0/1 becomes analog once another value appears (unless declared digital).
function promoteToAnalog(lane, value, meta) {
  const declaredDigital = !!(meta && meta.kind === "digital");
  if (lane.kind === "digital" && typeof value === "number" && value !== 0 && value !== 1 && !declaredDigital) lane.kind = "analog";
}
// Change-only point list: same value = nothing, same time = overwrite, else append (oldest dropped past max).
// Returns true when a new point was appended.
function appendChange(pts, t, value, maxPoints) {
  const last = pts.length ? pts[pts.length - 1] : null;
  if (last && last[1] === value) return false;
  if (last && last[0] === t) { last[1] = value; return false; }
  pts.push([t, value]);
  if (pts.length > maxPoints) pts.splice(0, pts.length - maxPoints);
  return true;
}
function kindOf(v) {
  if (typeof v === "boolean") return "digital";
  if (typeof v === "number") return (v === 0 || v === 1) ? "digital" : "analog";
  return "text";
}
function laneOf(traceOrLane, key) {
  if (traceOrLane && Array.isArray(traceOrLane.points)) return traceOrLane;
  return traceOrLane && typeof traceOrLane.lane === "function" ? traceOrLane.lane(key) : null;
}
// Value of a lane at time t (last change at or before t), undefined before the first point.
export function traceValueAt(traceOrLane, keyOrT, maybeT) {
  const lane = Array.isArray(traceOrLane && traceOrLane.points) ? traceOrLane : laneOf(traceOrLane, keyOrT);
  const t = Array.isArray(traceOrLane && traceOrLane.points) ? keyOrT : maybeT;
  if (!lane) return undefined;
  let v;
  for (const [pt, pv] of lane.points) { if (pt <= t) v = pv; else break; }
  return v;
}
export function traceTransitions(traceOrLane, key) {
  const lane = laneOf(traceOrLane, key);
  if (!lane) return [];
  const out = [];
  for (let i = 1; i < lane.points.length; i++) out.push({ t: lane.points[i][0], from: lane.points[i - 1][1], to: lane.points[i][1] });
  return out;
}

// Arduino Serial Plotter formats: "a:1,b:2", "a=1 b=2", "1 2 3", "1,2,3" (unnamed -> v1, v2, ...).
export function parsePlotLine(text) {
  const s = String(text || "").trim();
  if (!s || s.length > 400) return null;
  const out = {};
  if (/[:=]/.test(s)) {
    const parts = s.split(/[,;\t]|\s+(?=[A-Za-z_][\w.\-]*\s*[:=])/).map(x => x.trim()).filter(Boolean);
    for (const p of parts) {
      const m = p.match(/^([A-Za-z_][\w.\-]{0,31})\s*[:=]\s*(-?\d+(?:\.\d+)?(?:[eE][-+]?\d+)?)$/);
      if (!m) return null;
      out[m[1]] = parseFloat(m[2]);
    }
  } else {
    const nums = s.split(/[\s,;\t]+/);
    if (!nums.every(n => /^-?\d+(?:\.\d+)?(?:[eE][-+]?\d+)?$/.test(n))) return null;
    nums.forEach((n, i) => { out["v" + (i + 1)] = parseFloat(n); });
  }
  return Object.keys(out).length ? out : null;
}

export function traceToCsv(trace, keys) {
  const ks = (keys && keys.length ? keys : trace.keys()).filter(k => trace.lane(k));
  const times = new Set([0]);
  ks.forEach(k => trace.lane(k).points.forEach(p => times.add(p[0])));
  const ts = Array.from(times).sort((a, b) => a - b);
  const esc = v => { const s = v === undefined ? "" : String(v); return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const lines = [["t_s"].concat(ks).map(esc).join(",")];
  ts.forEach(t => lines.push([t].concat(ks.map(k => traceValueAt(trace, k, t))).map(esc).join(",")));
  return lines.join("\r\n") + "\r\n";
}

// VCD identifier for the i-th signal: printable ASCII 33..126, base-94 digits.
const vcdId = i => { let n = i, s = ""; do { s = String.fromCharCode(33 + (n % 94)) + s; n = Math.floor(n / 94) - 1; } while (n >= 0); return s; };
const vcdName = k => String(k).replace(/[^A-Za-z0-9_.:]/g, "_").replace(/[.:]/g, "_");
function vcdHeader(trace, ks, ids, date) {
  const L = [`$date ${date || ""} $end`, `$version SimIDE Studio trace $end`, `$timescale 1 ms $end`, `$scope module simide $end`];
  ks.forEach(k => L.push(trace.lane(k).kind === "digital" ? `$var wire 1 ${ids.get(k)} ${vcdName(k)} $end` : `$var real 64 ${ids.get(k)} ${vcdName(k)} $end`));
  L.push(`$upscope $end`, `$enddefinitions $end`);
  return L;
}
// ms -> [[key, value], …] in lane order.
function vcdEventsByMs(trace, ks) {
  const events = new Map();
  ks.forEach(k => trace.lane(k).points.forEach(([t, v]) => {
    const ms = Math.round(t * 1000);
    (events.get(ms) || events.set(ms, []).get(ms)).push([k, v]);
  }));
  return events;
}
const vcdValue = (lane, v, id) => lane.kind === "digital" ? `${v ? 1 : 0}${id}` : `r${Number(v) || 0} ${id}`;
// Value Change Dump (GTKWave / PulseView). Digital lanes as 1-bit wires, numbers as reals.
export function traceToVcd(trace, keys, opts) {
  const o = opts || {};
  const ks = (keys && keys.length ? keys : trace.keys()).filter(k => trace.lane(k) && trace.lane(k).kind !== "text");
  const ids = new Map();
  ks.forEach((k, i) => ids.set(k, vcdId(i)));
  const L = vcdHeader(trace, ks, ids, o.date);
  const events = vcdEventsByMs(trace, ks);
  Array.from(events.keys()).sort((a, b) => a - b).forEach(ms => {
    L.push(`#${ms}`);
    events.get(ms).forEach(([k, v]) => L.push(vcdValue(trace.lane(k), v, ids.get(k))));
  });
  return L.join("\n") + "\n";
}

// ------------------------------------------------------------------ UART / RS485 timing
// "SERIAL_8E2" / "8N1" / undefined -> { dataBits, parity, stopBits, bits } (bits incl. start bit)
export function uartFrameBits(cfg) {
  const m = String(cfg || "8N1").toUpperCase().match(/([5-8])([NEO])([12])/);
  const dataBits = m ? Number(m[1]) : 8;
  const parity = m ? m[2] : "N";
  const stopBits = m ? Number(m[3]) : 1;
  return { dataBits, parity, stopBits, bits: 1 + dataBits + (parity === "N" ? 0 : 1) + stopBits, format: `${dataBits}${parity}${stopBits}` };
}
export function uartTiming(baud, cfg) {
  const b = Number(baud);
  const f = uartFrameBits(cfg);
  if (!(b > 0)) return null;
  const bitUs = 1e6 / b;
  const charUs = bitUs * f.bits;
  return {
    baud: b, format: f.format, bits: f.bits, bitUs, charUs,
    bytesPerSec: b / f.bits,
    // Modbus RTU silent intervals (fixed above 19200 baud)
    t15Us: b > 19200 ? 750 : 1.5 * charUs,
    t35Us: b > 19200 ? 1750 : 3.5 * charUs
  };
}
function stripComments(code) {
  return String(code || "").replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, " ")).replace(/\/\/[^\n]*/g, m => " ".repeat(m.length));
}
function lineAt(text, idx) { return text.slice(0, idx).split("\n").length; }
function constantValue(code, name) {
  const s = String(code || "");
  const re = new RegExp(`(?:#define\\s+${name}\\s+\\(?\\s*(-?\\d+)\\s*[uUlL]*\\s*\\)?|(?:const(?:expr)?\\s+)?(?:static\\s+)?(?:unsigned\\s+)?(?:long|int|uint\\d+_t|int\\d+_t|size_t|auto)\\s+${name}\\s*=\\s*(-?\\d+)\\s*[uUlL]*\\s*;)`);
  const m = s.match(re);
  return m ? Number(m[1] || m[2]) : NaN;
}
// [{ port, baud, config, rxPin, txPin, line }] for Serial.begin / Serial1.begin(…, SERIAL_8N1, rx, tx) / SoftwareSerial
export function extractSerialConfigs(code) {
  const src = stripComments(code);
  const out = [];
  const soft = new Set();
  src.replace(/\b(?:SoftwareSerial|HardwareSerial|AltSoftSerial)\s+([A-Za-z_]\w*)\s*[({;]/g, (m, n) => { soft.add(n); return m; });
  const re = /\b([A-Za-z_]\w*)\s*\.\s*begin\s*\(([^;]*?)\)\s*;/g;
  let m;
  while ((m = re.exec(src))) {
    const port = m[1];
    if (!/^Serial\d*$/.test(port) && !soft.has(port)) continue;
    const args = m[2].split(",").map(x => x.trim());
    let baud = Number(String(args[0]).replace(/[uUlL]+$/, ""));
    if (!Number.isFinite(baud)) baud = constantValue(src, args[0]);
    if (!Number.isFinite(baud) || baud <= 0) continue;
    const cfgArg = (args[1] || "").match(/SERIAL_([5-8][NEO][12])/);
    out.push({ port, baud, config: cfgArg ? cfgArg[1] : "8N1", rxPin: args[2] || null, txPin: args[3] || null, line: lineAt(src, m.index), usb: port === "Serial" });
  }
  return out;
}
// Largest literal / buffer written to a port: { typical, max, estimated }
export function estimateFrameBytes(code, port) {
  const src = String(code || "");
  let typical = 0, max = 0;
  const re = new RegExp(`\\b${port}\\s*\\.\\s*(print|println|write)\\s*\\(([^;]*)\\)\\s*;`, "g");
  let m;
  while ((m = re.exec(src))) {
    const arg = m[2].trim();
    const lit = arg.match(/^(?:F\()?\s*"((?:[^"\\]|\\.)*)"/);
    let n = 0;
    if (lit) n = lit[1].replace(/\\./g, "x").length;
    else {
      const buf = src.match(new RegExp(`\\bchar\\s+${arg.replace(/[^\w]/g, "")}\\s*\\[\\s*(\\d+)\\s*\\]`));
      n = buf ? Number(buf[1]) : 8;
    }
    if (m[1] === "println") n += 2;
    typical = Math.max(typical, Math.min(n, 64));
    max = Math.max(max, n);
  }
  return { typical: typical || 32, max: max || 32, estimated: true };
}
// RS485 driver-enable handling in the firmware.
const DE_PIN_DECL_RE = /#define\s+([A-Za-z_]\w*)\s+(\d+)\b|\b(?:const\s+)?(?:static\s+)?(?:uint8_t|int|byte|unsigned\s+int|const\s+int)\s+([A-Za-z_]\w*)\s*=\s*(\d+)\s*;/g;
const isDePinName = (name) => /(^|_)(DE|RE|DE_?RE|RE_?DE|TX_?EN|TXEN|DIR|RS485_?(EN|DIR|DE|RE|CTRL|CONTROL)?)(_PIN)?$/i.test(name) && /DE|RE|EN|DIR|RS485/i.test(name);
// Pins declared with a driver-enable name (DE, RE, TX_EN, RS485_DIR …).
function findDePins(src) {
  const dePins = [];
  src.replace(DE_PIN_DECL_RE, (m, a, av, b, bv) => {
    const name = a || b;
    if (isDePinName(name)) dePins.push({ symbol: name, pin: Number(av || bv) });
    return m;
  });
  return dePins;
}
// Every digitalWrite(<DE pin>, HIGH|LOW) in source order.
function findDeWrites(src, deNames) {
  const deRe = new RegExp(`digitalWrite\\s*\\(\\s*(${deNames.join("|")})\\s*,\\s*(HIGH|LOW|1|0|true|false)\\s*\\)`, "g");
  const events = [];
  let m;
  while ((m = deRe.exec(src))) events.push({ idx: m.index, end: deRe.lastIndex, sym: m[1], high: /HIGH|1|true/.test(m[2]) });
  return events;
}
const lastOffsetOf = (body, re) => { let li = -1; body.replace(re, (...args) => { li = args[args.length - 2]; return args[0]; }); return li; };
const enclosingFunctionName = (src, idx) => { const fm = [...src.slice(0, idx).matchAll(/\b(?:void|bool|int|size_t|static\s+void)\s+([A-Za-z_]\w*)\s*\([^;{]*\)\s*\{/g)].pop(); return fm ? fm[1] : ""; };
// What the sketch does while DE is HIGH: which port it writes, whether it flushes after the last write, delays.
function describeDeWindow(src, high, low) {
  const body = src.slice(high.end, low.idx);
  const writes = [];
  body.replace(/\b([A-Za-z_]\w*)\s*\.\s*(print|println|write)\s*\(/g, (mm, port) => { writes.push(port); return mm; });
  const flushes = [];
  body.replace(/\b([A-Za-z_]\w*)\s*\.\s*flush\s*\(\s*\)/g, (mm, port) => { flushes.push(port); return mm; });
  const lastWrite = lastOffsetOf(body, /\b[A-Za-z_]\w*\s*\.\s*(print|println|write)\s*\(/g);
  const lastFlush = lastOffsetOf(body, /\b[A-Za-z_]\w*\s*\.\s*flush\s*\(\s*\)/g);
  const delays = [];
  body.replace(/delayMicroseconds\s*\(\s*(\d+)\s*\)|delay\s*\(\s*(\d+)\s*\)/g, (mm, us, ms) => { delays.push(us ? Number(us) : Number(ms) * 1000); return mm; });
  return { func: enclosingFunctionName(src, high.idx), deSymbol: high.sym, port: writes[0] || flushes[0] || null, writes: writes.length, flush: flushes.length > 0,
    flushAfterLastWrite: lastWrite >= 0 && lastFlush > lastWrite, lineHigh: lineAt(src, high.idx), lineLow: lineAt(src, low.idx), delaysUs: delays };
}
// Writes to an RS485 port outside every DE HIGH … LOW window never reach the bus.
function findBypassWrites(src, helpers, windows) {
  const bypass = [];
  const ports = new Set(helpers.map(h => h.port).filter(Boolean));
  if (!ports.size) return bypass;
  const wr = /\b([A-Za-z_]\w*)\s*\.\s*(print|println|write)\s*\(/g;
  let m;
  while ((m = wr.exec(src))) {
    const at = m.index;
    if (ports.has(m[1]) && !windows.some(([a, b]) => at > a && at < b)) bypass.push({ port: m[1], line: lineAt(src, at) });
  }
  return bypass;
}
export function extractRs485Control(code) {
  const src = stripComments(String(code || ""));
  const dePins = findDePins(src);
  if (!dePins.length) return { dePins, helpers: [], bypass: [], autoDirection: true };
  const events = findDeWrites(src, dePins.map(d => d.symbol));
  const helpers = [], windows = [];
  events.forEach((e, i) => {
    const low = e.high && events.slice(i + 1).find(x => !x.high && x.sym === e.sym);
    if (!low) return;
    windows.push([e.idx, low.idx]);
    helpers.push(describeDeWindow(src, e, low));
  });
  return { dePins, helpers, bypass: findBypassWrites(src, helpers, windows), autoDirection: false };
}
// Microsecond timeline of one RS485 frame: DE (driver enable) and TX lanes.
export function rs485FrameTimeline(p) {
  const o = p || {};
  const tm = uartTiming(o.baud, o.config);
  if (!tm) return null;
  const bytes = Math.max(1, Math.round(Number(o.bytes) || 1));
  const lead = Math.max(0, Number(o.deLeadUs) || 0);
  const tail = Math.max(0, Number(o.deTailUs) || 0);
  const txStart = lead;
  const txEnd = txStart + bytes * tm.charUs;
  // Without flush() the sketch drops DE as soon as print() has queued the bytes.
  const deLow = o.flush === false ? lead + tail : txEnd + tail;
  const sent = Math.max(0, Math.min(bytes, Math.floor((deLow - txStart) / tm.charUs)));
  const truncatedBytes = bytes - sent;
  const byteMarks = [];
  for (let i = 0; i < bytes; i++) byteMarks.push([txStart + i * tm.charUs, i < sent ? 1 : -1]);
  return {
    timing: tm, bytes, totalUs: Math.max(txEnd, deLow), txStartUs: txStart, txEndUs: txEnd, deLowUs: deLow,
    truncatedBytes, byteMarks,
    lanes: { DE: [[0, 1], [deLow, 0]], TX: [[txStart, 1], [txEnd, 0]] }
  };
}
// ERC-BUS-001: DE released before the UART has shifted the last byte out.
function missingFlushMessage(ep, h, cfg, est) {
  const tm = cfg ? uartTiming(cfg.baud, cfg.config) : null;
  const tl = tm ? rs485FrameTimeline({ baud: cfg.baud, config: cfg.config, bytes: est.typical, deLeadUs: (h.delaysUs[0] || 0), deTailUs: 0, flush: false }) : null;
  return { severity: "error", code: "ERC-BUS-001", deviceTag: ep.label, pin: h.deSymbol,
    text: `${ep.label}: ${h.func || "RS485 send"}() releases ${h.deSymbol} (line ${h.lineLow}) without ${h.port || "Serial"}.flush() after the last write — the transceiver stops driving A/B while bytes are still being shifted out` +
      (tl ? ` (≈${tl.truncatedBytes} of ${tl.bytes} bytes lost at ${cfg.baud} baud, 1 byte = ${tm.charUs.toFixed(1)} µs).` : ".") };
}
// ERC-BUS-003: bytes written while the transceiver is not driving.
const bypassMessage = (ep, b) => ({ severity: "warning", code: "ERC-BUS-003", deviceTag: ep.label, pin: b.port,
  text: `${ep.label}: ${b.port} is written at line ${b.line} outside the DE HIGH … LOW window — with a DE/RE controlled transceiver these bytes never reach the bus.` });
// ERC-BUS-002: baud/frame mismatch, only when the pairing is unambiguous (one non-USB UART on each side).
function baudMismatchMessage(links) {
  if (links.length !== 2 || links[0].nonUsb.length !== 1 || links[1].nonUsb.length !== 1) return null;
  const a = links[0].nonUsb[0], b = links[1].nonUsb[0];
  if (a.baud === b.baud && a.config === b.config) return null;
  return { severity: "error", code: "ERC-BUS-002", deviceTag: links[0].ep.label, pin: a.port,
    text: `UART link mismatch: ${links[0].ep.label} ${a.port} ${a.baud} ${a.config} (line ${a.line}) vs ${links[1].ep.label} ${b.port} ${b.baud} ${b.config} (line ${b.line}).` };
}
// Check run messages for one MCU / bridge pair. endpoints: [{ label, code }]
export function busTimingMessages(endpoints) {
  const out = [];
  const links = [];
  (endpoints || []).filter(e => e && e.code).forEach(ep => {
    const cfgs = extractSerialConfigs(ep.code);
    const rs = extractRs485Control(ep.code);
    const byPort = new Map(cfgs.map(c => [c.port, c]));
    rs.helpers.filter(h => !h.flushAfterLastWrite)
      .forEach(h => out.push(missingFlushMessage(ep, h, byPort.get(h.port) || null, estimateFrameBytes(ep.code, h.port || "Serial"))));
    rs.bypass.forEach(b => out.push(bypassMessage(ep, b)));
    links.push({ ep, nonUsb: cfgs.filter(c => !c.usb) });
  });
  const mismatch = baudMismatchMessage(links);
  if (mismatch) out.push(mismatch);
  return out;
}
// Summary for the bus panel: per endpoint the UART configs, DE handling and frame estimates.
export function busReport(endpoints) {
  return (endpoints || []).filter(e => e && e.code).map(ep => {
    const cfgs = extractSerialConfigs(ep.code);
    const rs = extractRs485Control(ep.code);
    return {
      label: ep.label,
      ports: cfgs.map(c => {
        const tm = uartTiming(c.baud, c.config);
        const est = estimateFrameBytes(ep.code, c.port);
        const helper = rs.helpers.find(h => h.port === c.port) || null;
        return Object.assign({}, c, { timing: tm, frame: est, rs485: helper, frameUs: tm ? est.max * tm.charUs : null });
      }),
      rs485: rs
    };
  });
}

export const SIMIDE_GLOBALS = Object.freeze({
  simideCreateTrace: createTrace,
  simideTraceValueAt: traceValueAt,
  simideTraceTransitions: traceTransitions,
  simideParsePlotLine: parsePlotLine,
  simideTraceToCsv: traceToCsv,
  simideTraceToVcd: traceToVcd,
  simideUartFrameBits: uartFrameBits,
  simideUartTiming: uartTiming,
  simideExtractSerialConfigs: extractSerialConfigs,
  simideEstimateFrameBytes: estimateFrameBytes,
  simideExtractRs485Control: extractRs485Control,
  simideRs485FrameTimeline: rs485FrameTimeline,
  simideBusTimingMessages: busTimingMessages,
  simideBusReportFor: busReport
});
