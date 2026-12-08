// SimIDE ES module (P148 CLEAN-4b): netlist / BOM / design export and the design Check run rules (pure)
// Pure core moved verbatim from src/03f_design_export_and_checks.js (block @@SIMIDE_DESIGN_EXPORT_BEGIN/_END). Bundled by esbuild through src/00b_esm_core.js (FND-A2); src/03f_design_export_and_checks.js publishes SIMIDE_GLOBALS on window at its old load position via simideEsmPublish.


// ------------------------------------------------------------------ pin classification
function isGroundPin(name) {
  const n = String(name || "").trim();
  return /^(GND|0V|VSS|AGND|DGND|PGND)([._\- ]?\w*)?$/i.test(n) || /_GND$/i.test(n) ||
    /^(VIN|VOUT|OUT|IN|V)-$/i.test(n) || /^PE(_GND)?$/i.test(n) || /^GND_OUT$/i.test(n);
}
function isOutputSupplyPin(name) {
  const n = String(name || "").trim();
  if (!n || isGroundPin(n)) return false;
  return /^(VOUT|OUT|V_?OUT|DC_?OUT)([_+]?[0-9V.]*)?\+?$/i.test(n);
}
// "+" terminal of a source (adapter / PSU): output only on parts that declare vout / dcOut
function isSourcePlusPin(name) { return /^(V_?PLUS|V\+|\+V|DC\+)$/i.test(String(name || "").trim()); }
function isSupplyInputPin(name) {
  const n = String(name || "").trim();
  if (!n || isGroundPin(n) || isOutputSupplyPin(n)) return false;
  return /^(VCC|VDD|VIN|VBUS|VBAT|V_IN|VIN_PLUS|VIN\+|IN\+|3V3|3\.3V|5V|12V|24V|HV|LV|V\+|V_?PLUS|\+V)$/i.test(n) ||
    /^(VCC|VDD)[_.]\w+$/i.test(n) || /_(5V|3V3|12V|24V|VCC)$/i.test(n) || /^\+?\d+(\.\d+)?V$/i.test(n);
}
// "3.3V" / "5,0 V" / "12" -> number of volts, NaN when absent
function parseVolts(v) {
  if (v === null || v === undefined || v === "") return NaN;
  const m = String(v).replace(",", ".").match(/-?\d+(\.\d+)?/);
  return m ? parseFloat(m[0]) : NaN;
}
// "VOUT_3V3" -> 3.3, "VOUT_5V" -> 5, "+12V" -> 12
function voltsFromPinName(name) {
  const n = String(name || "");
  let m = n.match(/(\d+)V(\d+)/i);
  if (m) return parseFloat(`${m[1]}.${m[2]}`);
  m = n.match(/(\d+(?:\.\d+)?)V\b/i);
  return m ? parseFloat(m[1]) : NaN;
}
function formatRailName(v) {
  const r = Math.round(v * 10) / 10;
  const whole = Math.trunc(r);
  const frac = Math.round((r - whole) * 10);
  return frac ? `+${whole}V${frac}` : `+${whole}V`;
}

// ------------------------------------------------------------------ supply limits (extend at will)
// family: tested against the part type; pin: tested against the connection point name.
export const SUPPLY_PIN_LIMITS = [
  { id: "esp32-3v3", family: /esp32/i, pin: /^(3V3|3\.3V|VDD3V3|3V)$/i, max: 3.6, min: 3.0, label: "ESP32 3V3 supply (3.0–3.6 V)" },
  { id: "avr-5v", family: /arduino|mega|uno|nano(?!-rp)|attiny|franzininho/i, pin: /^5V$/i, max: 5.5, min: 4.5, label: "Arduino 5V rail (4.5–5.5 V)" },
  { id: "avr-vin", family: /arduino|mega|uno|nano(?!-rp)/i, pin: /^VIN$/i, max: 20, min: 6, recMin: 7, recMax: 12, label: "Arduino VIN (limit 6–20 V, recommended 7–12 V)" }
];

// ------------------------------------------------------------------ helpers
function splitKey(key) {
  const s = String(key || "");
  const i = s.indexOf(":");
  return i > 0 ? { partId: s.slice(0, i), pin: s.slice(i + 1) } : null;
}
function makeUnionFind() {
  const parent = Object.create(null);
  const find = a => {
    if (parent[a] === undefined) parent[a] = a;
    while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a]; }
    return a;
  };
  const union = (a, b) => { const ra = find(a), rb = find(b); if (ra !== rb) parent[rb] = ra; };
  return { find, union };
}
// Connection-only graph (Node tests / fallback). The browser passes the src/03 design net graph,
// which also knows board rails and module pin aliases.
function defaultGetRoot(schem) {
  const uf = makeUnionFind();
  (schem.connections || []).forEach(c => { if (Array.isArray(c) && c[0] && c[1]) uf.union(String(c[0]), String(c[1])); });
  return uf.find;
}
function defaultPinsOf(part) {
  return (Array.isArray(part.pins) ? part.pins : []).map(p => (p && typeof p === "object") ? String(p.name) : String(p)).filter(Boolean);
}
function defaultDesignator(part) {
  const manual = part && part.attrs && part.attrs.deviceTag;
  return { code: manual ? String(manual) : "-" + String(part.id || "?"), title: part.label || part.type || part.id, family: "" };
}
function tagToRef(code) {
  const r = String(code || "").replace(/^[-=+]+/, "").replace(/[^A-Za-z0-9_.]/g, "_");
  return r || "U";
}
function naturalCompare(a, b) {
  const ax = String(a).match(/(\d+|\D+)/g) || [];
  const bx = String(b).match(/(\d+|\D+)/g) || [];
  for (let i = 0; i < Math.max(ax.length, bx.length); i++) {
    const x = ax[i], y = bx[i];
    if (x === undefined) return -1;
    if (y === undefined) return 1;
    const nx = /^\d+$/.test(x), ny = /^\d+$/.test(y);
    if (nx && ny && Number(x) !== Number(y)) return Number(x) - Number(y);
    if (x !== y) return x < y ? -1 : 1;
  }
  return 0;
}
const RATING_KEYS = ["vin", "vout", "dcOut", "acIn", "maxA", "ic", "chip", "channels", "color", "resistance", "capacitance", "address", "i2cAddress"];
function ratingOf(part) {
  const a = (part && part.attrs) || {};
  const out = [];
  if (/resistor|capacitor|inductor/i.test(String(part.type || "")) && a.value !== undefined && a.value !== "") out.push(`value=${a.value}`);
  RATING_KEYS.forEach(k => { if (a[k] !== undefined && a[k] !== "" && typeof a[k] !== "object") out.push(`${k}=${a[k]}`); });
  return out.join("; ");
}

// ------------------------------------------------------------------ design netlist
// Connection points used by conductors, per part id.
function usedPinsByPart(conns, partById) {
  const usedPins = new Map();
  conns.forEach(c => [c[0], c[1]].forEach(ep => {
    const k = splitKey(ep);
    if (!k || !partById.has(k.partId)) return;
    (usedPins.get(k.partId) || usedPins.set(k.partId, new Set()).get(k.partId)).add(k.pin);
  }));
  return usedPins;
}
const designationOf = (p, designator) => {
  let d = null;
  try { d = designator(p) || null; } catch (e) { d = null; }
  return d || defaultDesignator(p);
};
// KiCad-style reference from the device tag; a repeated tag gets _2, _3 … and a warning.
function uniqueRef(tag, p, refCount, warnings) {
  const ref = tagToRef(tag);
  const seen = refCount[ref.toUpperCase()] = (refCount[ref.toUpperCase()] || 0) + 1;
  if (seen <= 1) return ref;
  warnings.push(`Duplicate device tag ${tag} (${p.id}) exported as ${ref}_${seen}`);
  return `${ref}_${seen}`;
}
// The part's pins (catalogue order) plus any other pin a conductor lands on, each once.
function componentPins(p, pinsOf, used) {
  let pinList = [];
  try { pinList = (pinsOf(p) || []).map(String); } catch (e) { pinList = defaultPinsOf(p); }
  const pins = [];
  const seenPin = new Set();
  pinList.concat(Array.from(used || [])).forEach(n => {
    if (n && !seenPin.has(n)) { seenPin.add(n); pins.push(n); }
  });
  return pins;
}
// src: { designator, pinsOf, page }
// P181 SEL-1: manufacturer / order number of a device (popover fields; orderNumber = older projects)
function orderData(p) {
  const a = p.attrs || {};
  return { manufacturer: String(a.manufacturer || ""), partNumber: String(a.partNumber || a.orderNumber || "") };
}
function buildComponents(parts, usedPins, src, warnings) {
  const refCount = Object.create(null);
  return parts.map(p => {
    const d = designationOf(p, src.designator);
    const tag = String(d.code || "-" + p.id);
    return {
      ref: uniqueRef(tag, p, refCount, warnings), tag, partId: String(p.id), type: String(p.type || ""), title: String(d.title || p.label || p.type || p.id),
      family: String(d.family || ""), rating: ratingOf(p), ...orderData(p), page: src.page, pins: componentPins(p, src.pinsOf, usedPins.get(String(p.id))), part: p
    };
  });
}
// root -> { nodes: Map(key -> node), conductors, roles: Set, names: Set } for every net a conductor lands on.
function netsFromConductors(conns, getRoot) {
  const netMap = new Map();
  const ensureNet = r => netMap.get(r) || netMap.set(r, { nodes: new Map(), conductors: 0, roles: new Set(), names: new Set() }).get(r);
  conns.forEach(c => {
    const r = getRoot(String(c[0]));
    const net = ensureNet(r);
    net.conductors++;
    const meta = (c[4] && typeof c[4] === "object") ? c[4] : {};
    if (meta.netName || meta.net) net.names.add(String(meta.netName || meta.net));
    if (meta.role) net.roles.add(String(meta.role));
    // cannot happen for a consistent graph; keep the second end on its own net
    if (getRoot(String(c[1])) !== r) ensureNet(getRoot(String(c[1]))).conductors++;
  });
  return netMap;
}
function attachComponentPins(netMap, components, getRoot) {
  components.forEach(comp => comp.pins.forEach(pin => {
    const net = netMap.get(getRoot(`${comp.partId}:${pin}`));
    if (!net) return;
    const key = `${comp.ref}\u0000${pin}`;
    if (!net.nodes.has(key)) net.nodes.set(key, { ref: comp.ref, pin, partId: comp.partId, tag: comp.tag });
  }));
}
// Source voltages per net (regulators / adapters with vout or dcOut, or a voltage in the pin name).
function sourceVoltsByNet(components, getRoot) {
  const netVolts = new Map();
  components.forEach(comp => {
    const a = (comp.part.attrs) || {};
    if (String(a.enabled) === "0") return;
    const v = Number.isFinite(parseVolts(a.vout)) ? parseVolts(a.vout) : parseVolts(a.dcOut);
    const declared = Number.isFinite(v);
    comp.pins.filter(pin => isOutputSupplyPin(pin) || (declared && isSourcePlusPin(pin))).forEach(pin => {
      const pv = declared ? v : voltsFromPinName(pin);
      if (!Number.isFinite(pv)) return;
      const r = getRoot(`${comp.partId}:${pin}`);
      (netVolts.get(r) || netVolts.set(r, []).get(r)).push({ volts: pv, ref: comp.ref, tag: comp.tag, pin, partId: comp.partId });
    });
  });
  return netVolts;
}
// Net name priority: explicit conductor name, GND, source rail, conductor role, else Net-(ref-pin).
function netName(net, nodes, sources) {
  if (net.names.size) return Array.from(net.names).sort()[0];
  if (nodes.some(n => isGroundPin(n.pin))) return "GND";
  if (sources.length) return formatRailName(sources[0].volts);
  if (net.roles.size) return Array.from(net.roles).sort()[0].toUpperCase().replace(/[^A-Z0-9_+]/g, "_");
  return `Net-(${nodes[0].ref}-${nodes[0].pin})`;
}
// Sorted nets with unique names (repeated names get _2, _3 …) and codes 1..N.
function finalizeNets(netMap, netVolts) {
  const nets = [];
  netMap.forEach((net, r) => {
    const nodes = Array.from(net.nodes.values()).sort((a, b) => naturalCompare(a.ref, b.ref) || naturalCompare(a.pin, b.pin));
    if (nodes.length === 0) return;
    const sources = netVolts.get(r) || [];
    const name = netName(net, nodes, sources);
    nets.push({ root: r, name, nodes, conductors: net.conductors, sources, isGround: name === "GND" || nodes.some(n => isGroundPin(n.pin)) && !sources.length });
  });
  nets.sort((a, b) => naturalCompare(a.name, b.name) || naturalCompare(a.nodes[0].ref, b.nodes[0].ref));
  const nameCount = Object.create(null);
  nets.forEach((n, i) => {
    const k = n.name.toUpperCase();
    nameCount[k] = (nameCount[k] || 0) + 1;
    if (nameCount[k] > 1) n.name = `${n.name}_${nameCount[k]}`;
    n.code = i + 1;
  });
  return nets;
}
const fnOr = (f, fallback) => typeof f === "function" ? f : fallback;
// opts: { getRoot(key) -> root, pinsOf(part) -> [names], designator(part) -> {code,title,family},
//         title, page }
export function buildDesignNetlist(schem, opts) {
  const o = opts || {};
  const sc = schem || {};
  const parts = Array.isArray(sc.parts) ? sc.parts.filter(p => p && p.id) : [];
  const conns = Array.isArray(sc.connections) ? sc.connections.filter(c => Array.isArray(c) && c[0] && c[1]) : [];
  const getRoot = typeof o.getRoot === "function" ? o.getRoot : defaultGetRoot(sc);
  const warnings = [];
  const partById = new Map(parts.map(p => [String(p.id), p]));
  const components = buildComponents(parts, usedPinsByPart(conns, partById), { designator: fnOr(o.designator, defaultDesignator), pinsOf: fnOr(o.pinsOf, defaultPinsOf), page: o.page || "" }, warnings);
  const compById = new Map(components.map(c => [c.partId, c]));
  const netMap = netsFromConductors(conns, getRoot);
  attachComponentPins(netMap, components, getRoot);
  const nets = finalizeNets(netMap, sourceVoltsByNet(components, getRoot));
  components.sort((a, b) => naturalCompare(a.ref, b.ref));
  return { title: String(o.title || "SimIDE design"), page: o.page || "", components, nets, warnings, compById, getRoot };
}

// ------------------------------------------------------------------ BOM (CSV)
// Device tags are written without the IEC 81346 "-" prefix ("U1 U2") so spreadsheets never read
// them as formulas; any other cell starting with = + - @ gets a leading apostrophe (CSV injection).
export function csvCell(v) {
  let s = String(v === null || v === undefined ? "" : v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
// pages: [{ netlist, assembly }] — assembly = parent device tag for sub-assembly pages ("" for the root)
export function bomRows(pages) {
  const groups = new Map();
  (pages || []).forEach(pg => {
    (pg.netlist.components || []).forEach(c => {
      const key = [c.type, c.title, c.rating, c.manufacturer, c.partNumber, pg.assembly || ""].join("\u0000");
      const g = groups.get(key) || groups.set(key, { qty: 0, tags: [], designation: c.title, family: c.family, type: c.type, rating: c.rating, manufacturer: c.manufacturer || "", partNumber: c.partNumber || "", assembly: pg.assembly || "" }).get(key);
      g.qty++;
      g.tags.push(tagToRef(c.tag));
    });
  });
  const rows = Array.from(groups.values());
  rows.forEach(r => r.tags.sort(naturalCompare));
  rows.sort((a, b) => naturalCompare(a.assembly, b.assembly) || naturalCompare(a.tags[0], b.tags[0]));
  return rows;
}
// Assembly: "-A1" (sub-assembly tag) -> "A1"; "Node name / -A1" (project BOM) keeps the node name and cleans the tag.
function assemblyText(a) {
  return String(a || "").split(" / ").map(seg => (/^[-=+]/.test(seg) ? tagToRef(seg) : seg)).join(" / ");
}
export function bomCsv(pages) {
  const header = ["Item", "Qty", "Device tags", "Designation", "Family", "Part type", "Rating", "Assembly", "Manufacturer", "Part no."];
  const lines = [header.map(csvCell).join(",")];
  bomRows(pages).forEach((r, i) => {
    lines.push([i + 1, r.qty, r.tags.join(" "), r.designation, r.family, r.type, r.rating, assemblyText(r.assembly), r.manufacturer, r.partNumber].map(csvCell).join(","));
  });
  return "﻿" + lines.join("\r\n") + "\r\n";
}

// ------------------------------------------------------------------ KiCad netlist (.net, version "E")
function sx(v) { return `"${String(v === null || v === undefined ? "" : v).replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`; }
function fnv1a(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h >>> 0;
}
function pseudoUuid(seed) {
  const hex = [0, 1, 2, 3].map(i => fnv1a(`${seed}#${i}`).toString(16).padStart(8, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}
function pinType(name) { return (isGroundPin(name) || isSupplyInputPin(name)) ? "power_in" : (isOutputSupplyPin(name) ? "power_out" : "passive"); }
export function kicadNetlist(nl, opts) {
  const o = opts || {};
  const date = o.date || "";
  const L = [];
  L.push(`(export (version "E")`);
  L.push(`  (design`);
  L.push(`    (source ${sx(o.source || nl.title)})`);
  L.push(`    (date ${sx(date)})`);
  L.push(`    (tool "SimIDE Studio (structural export)")`);
  L.push(`    (sheet (number "1") (name "/") (tstamps "/")`);
  L.push(`      (title_block (title ${sx(nl.title)}) (company "") (rev "") (date ${sx(date)}) (source ${sx(o.source || "")}))))`);
  L.push(`  (components`);
  nl.components.forEach(c => {
    L.push(`    (comp (ref ${sx(c.ref)})`);
    L.push(`      (value ${sx(c.title)})`);
    L.push(`      (footprint "")`);
    L.push(`      (libsource (lib "SimIDE") (part ${sx(c.type)}) (description ${sx(c.family || c.title)}))`);
    L.push(`      (property (name "SimIDE_DeviceTag") (value ${sx(c.tag)}))`);
    L.push(`      (property (name "SimIDE_PartId") (value ${sx(c.partId)}))`);
    if (c.rating) L.push(`      (property (name "SimIDE_Rating") (value ${sx(c.rating)}))`);
    L.push(`      (sheetpath (names "/") (tstamps "/"))`);
    L.push(`      (tstamps ${sx(pseudoUuid(c.partId))}))`);
  });
  L.push(`  )`);
  L.push(`  (libparts`);
  const seenLib = new Set();
  nl.components.forEach(c => {
    if (seenLib.has(c.type)) return;
    seenLib.add(c.type);
    L.push(`    (libpart (lib "SimIDE") (part ${sx(c.type)})`);
    L.push(`      (description ${sx(c.family || c.title)})`);
    L.push(`      (pins`);
    c.pins.forEach(p => L.push(`        (pin (num ${sx(p)}) (name ${sx(p)}) (type ${sx(pinType(p))}))`));
    L.push(`      ))`);
  });
  L.push(`  )`);
  L.push(`  (nets`);
  nl.nets.forEach(n => {
    L.push(`    (net (code ${sx(n.code)}) (name ${sx(n.name)})`);
    n.nodes.forEach(nd => L.push(`      (node (ref ${sx(nd.ref)}) (pin ${sx(nd.pin)}) (pintype ${sx(pinType(nd.pin))}))`));
    L[L.length - 1] += ")";
  });
  L.push(`  )`);
  L.push(`)`);
  return L.join("\n") + "\n";
}

// ------------------------------------------------------------------ SPICE (.cir, structural)
function spiceId(s) {
  let t = String(s || "").replace(/^\+/, "P").replace(/[^A-Za-z0-9_]/g, "_");
  if (!t) t = "N";
  return t;
}
// SPICE node name per "ref\0pin": GND = 0, other net names made unique (case-insensitive).
function spiceNodeNames(nets) {
  const netOf = new Map();
  const usedNames = new Set(["0"]);
  nets.forEach(n => {
    let id = n.name === "GND" ? "0" : spiceId(n.name);
    if (id !== "0") { let k = id, i = 2; while (usedNames.has(k.toUpperCase())) k = `${id}_${i++}`; id = k; usedNames.add(id.toUpperCase()); }
    n.nodes.forEach(nd => netOf.set(`${nd.ref}\u0000${nd.pin}`, id));
  });
  return netOf;
}
// SPICE continuation lines: 8 tokens per line, then "+".
function spiceWrap(head, tokens, tail) {
  const out = [];
  let line = head;
  tokens.concat(tail ? [tail] : []).forEach((t, i) => {
    if (i > 0 && i % 8 === 0) { out.push(line); line = "+"; }
    line += " " + t;
  });
  out.push(line);
  return out;
}
const subcktSignature = c => c.type + "\u0000" + c.pins.join("\u0001");
// Port names p_<pin>, unique case-insensitively (_2, _3 …).
function subcktPorts(pins) {
  const ports = [];
  const seen = new Set();
  pins.forEach(p => { let id = "p_" + spiceId(p), k = id, i = 2; while (seen.has(k.toUpperCase())) k = `${id}_${i++}`; seen.add(k.toUpperCase()); ports.push(k); });
  return ports;
}
// One pin-only subcircuit stub per (type, pin list); names SIMIDE_<TYPE>, then _2, _3 … for other pin lists.
function spiceSubckts(components) {
  const subckts = new Map();
  const typeNames = new Map();
  components.forEach(c => {
    const sig = subcktSignature(c);
    if (subckts.has(sig)) return;
    const base = "SIMIDE_" + spiceId(c.type || "PART").toUpperCase();
    const n = (typeNames.get(base) || 0) + 1;
    typeNames.set(base, n);
    subckts.set(sig, { name: n > 1 ? `${base}_${n}` : base, ports: subcktPorts(c.pins), pins: c.pins.slice(), type: c.type });
  });
  return subckts;
}
export function spiceNetlist(nl, opts) {
  const o = opts || {};
  const L = [];
  L.push(`* ${nl.title} — structural netlist exported by SimIDE Studio${o.date ? " on " + o.date : ""}`);
  L.push(`* Every device is a PIN-ONLY subcircuit stub (no electrical model): replace the stubs with vendor`);
  L.push(`* models before running an analysis. Net 0 = GND. Unconnected pins use NC_<ref>_<pin>.`);
  const netOf = spiceNodeNames(nl.nets);
  const subckts = spiceSubckts(nl.components);
  L.push("");
  L.push("* ---- device stubs (pin order = connection points)");
  subckts.forEach(s => {
    spiceWrap(`.subckt ${s.name}`, s.ports).forEach(l => L.push(l));
    L.push(`* ${s.type}: ` + s.pins.map((p, i) => `${s.ports[i]}=${p}`).join(" ").slice(0, 2000));
    L.push(`.ends ${s.name}`);
  });
  L.push("");
  L.push("* ---- instances");
  nl.components.forEach(c => {
    const s = subckts.get(subcktSignature(c));
    const nodes = c.pins.map(p => netOf.get(`${c.ref}\u0000${p}`) || `NC_${spiceId(c.ref)}_${spiceId(p)}`);
    L.push(`* ${c.tag} ${c.title}`);
    spiceWrap(`X${spiceId(c.ref)}`, nodes, s.name).forEach(l => L.push(l));
  });
  L.push("");
  L.push(".end");
  return L.join("\n") + "\n";
}

// ------------------------------------------------------------------ design Check run rules
// opts: { getRoot, pinsOf, designator, isMcu(part), boardSpec(part) -> spec|null,
//         mapPin(pin, spec) -> gpio|null, limits, aliasDeviceIds: Set }
// Which parts have a conductor at all, and whether a pin's net reaches any other part.
function createConnectivity(comps, conns, getRoot) {
  const partsOnRoot = new Map();
  const addOnRoot = (r, pid) => (partsOnRoot.get(r) || partsOnRoot.set(r, new Set()).get(r)).add(pid);
  comps.forEach(c => c.pins.forEach(p => addOnRoot(getRoot(`${c.partId}:${p}`), c.partId)));
  const wiredParts = new Set();
  conns.forEach(c => [c[0], c[1]].forEach(ep => { const k = splitKey(ep); if (k) wiredParts.add(k.partId); }));
  return {
    isWired: pid => wiredParts.has(pid),
    connectedExternally(comp, pin) {
      const set = partsOnRoot.get(getRoot(`${comp.partId}:${pin}`));
      if (!set) return false;
      for (const pid of set) if (pid !== comp.partId) return true;
      return false;
    }
  };
}
// ERC-CON-004: conductor end on a device that is not on this page (declared alias devices are fine).
function conductorEndMessages(conns, compById, aliasIds) {
  const out = [];
  conns.forEach(c => [c[0], c[1]].forEach(ep => {
    const k = splitKey(ep);
    if (!k) {
      out.push({ severity: "error", code: "ERC-CON-004", text: `Conductor end '${ep}' is not a connection point (expected <device>:<pin>).` });
      return;
    }
    if (compById.has(k.partId) || aliasIds.has(k.partId)) return;
    out.push({ severity: "error", code: "ERC-CON-004", pin: k.pin, text: `Conductor ${c[0]} ⇄ ${c[1]} ends on device '${k.partId}', which is not on this page.` });
  }));
  return out;
}
const PASSIVE_RE = /terminal|switch|pushbutton|button|led|resistor|capacitor|buzzer|jumper|connector|fuse|wire-label/;
const pinListText = pins => `${pins.slice(0, 4).join(", ")}${pins.length > 4 ? ", …" : ""}`;
const noneConnected = (comp, pins, cx) => pins.length && !pins.some(p => cx.connectedExternally(comp, p));
// ERC-CON-003 (no conductor), -001 (no 0 V point connected), -002 (no supply point connected; MCU boards may be USB-powered).
function deviceConnectionMessages(comp, cx, isMcu) {
  if (!cx.isWired(comp.partId)) return [{ severity: "info", code: "ERC-CON-003", deviceTag: comp.tag, text: `Device ${comp.tag} (${comp.title}) has no connections on this page.` }];
  if (PASSIVE_RE.test(comp.type.toLowerCase())) return [];
  const out = [];
  const gndPins = comp.pins.filter(isGroundPin);
  if (noneConnected(comp, gndPins, cx)) {
    out.push({ severity: "warning", code: "ERC-CON-001", deviceTag: comp.tag, pin: gndPins[0],
      text: `Device ${comp.tag} is wired but none of its 0 V connection points (${pinListText(gndPins)}) is connected — no common reference.` });
  }
  if (isMcu(comp.part)) return out;
  const supPins = comp.pins.filter(isSupplyInputPin);
  if (noneConnected(comp, supPins, cx)) {
    out.push({ severity: "warning", code: "ERC-CON-002", deviceTag: comp.tag, pin: supPins[0],
      text: `Device ${comp.tag} is wired but none of its supply connection points (${pinListText(supPins)}) is connected.` });
  }
  return out;
}
// ERC-PWR-001 for one device pin against one limit (over max = error, under min / outside recommended = warning).
function supplyLimitMessage(comp, nd, lim, net) {
  const volts = net.sources.map(s => s.volts);
  const vMax = Math.max(...volts), vMin = Math.min(...volts);
  const src = net.sources.find(s => s.volts === vMax) || net.sources[0];
  const at = { code: "ERC-PWR-001", deviceTag: comp.tag, pin: nd.pin };
  if (vMax > lim.max) return Object.assign({ severity: "error" }, at, { text: `${comp.tag}:${nd.pin} receives ${vMax} V from ${src.tag}:${src.pin} — exceeds ${lim.label}.` });
  if (vMin < lim.min) return Object.assign({ severity: "warning" }, at, { text: `${comp.tag}:${nd.pin} receives only ${vMin} V — below ${lim.label}.` });
  const outsideRecommended = (lim.recMax && vMax > lim.recMax) || (lim.recMin && vMin < lim.recMin);
  return outsideRecommended ? Object.assign({ severity: "warning" }, at, { text: `${comp.tag}:${nd.pin} receives ${vMax} V — outside the recommended range of ${lim.label}.` }) : null;
}
// ERC-PWR-002 conflicting sources on one net, then ERC-PWR-001 for every device pin on it.
function netSupplyMessages(net, compById, limits) {
  const out = [];
  const volts = net.sources.map(s => s.volts);
  if (Math.max(...volts) - Math.min(...volts) > 0.2) {
    out.push({ severity: "error", code: "ERC-PWR-002", deviceTag: net.sources[0].tag, pin: net.sources[0].pin,
      text: `Supply conflict on net ${net.name}: ` + net.sources.map(s => `${s.tag}:${s.pin} = ${s.volts} V`).join(", ") + "." });
  }
  net.nodes.forEach(nd => {
    const comp = compById.get(nd.partId);
    if (!comp) return;
    limits.forEach(lim => {
      if (!lim.family.test(comp.type) || !lim.pin.test(nd.pin)) return;
      const m = supplyLimitMessage(comp, nd, lim, net);
      if (m) out.push(m);
    });
  });
  return out;
}
const tryOr = (f, fallback) => { try { return f(); } catch (e) { return fallback; } };
// ERC-DRC-001: conductor on an SPI-flash GPIO of the module (ESP32-C3 GPIO12–17, ESP32 GPIO6–11, ...).
function flashPinMessages(comp, conns, o) {
  const spec = tryOr(() => o.boardSpec(comp.part), null);
  if (!spec || !spec.flashSet || !spec.flashSet.size) return [];
  const flash = Array.from(spec.flashSet).map(Number).sort((a, b) => a - b);
  const range = flash.length > 1 ? `GPIO${flash[0]}–${flash[flash.length - 1]}` : `GPIO${flash[0]}`;
  const wired = new Set();
  conns.forEach(c => [c[0], c[1]].forEach(ep => { const k = splitKey(ep); if (k && k.partId === comp.partId) wired.add(k.pin); }));
  const out = [];
  Array.from(wired).sort(naturalCompare).forEach(pin => {
    const g = tryOr(() => o.mapPin(pin, spec), null);
    if (g === null || g === undefined || !/^\d+$/.test(String(g)) || !spec.flashSet.has(Number(g))) return;
    out.push({ severity: "error", code: "ERC-DRC-001", deviceTag: comp.tag, pin,
      text: `${comp.tag}:${pin} is GPIO${g}, wired to the SPI flash of ${spec.label || comp.type} (${range}) — do not connect conductors here.` });
  });
  return out;
}
// ERC-TAG-001: duplicate device tags on this page.
function duplicateTagMessages(comps) {
  const byTag = new Map();
  comps.forEach(c => { const k = c.tag.toUpperCase(); (byTag.get(k) || byTag.set(k, []).get(k)).push(c); });
  const out = [];
  byTag.forEach(list => {
    if (list.length < 2) return;
    out.push({ severity: "error", code: "ERC-TAG-001", deviceTag: list[0].tag,
      text: `Device tag ${list[0].tag} is used by ${list.length} devices on this page (${list.map(c => c.partId).join(", ")}). Use "Renumber duplicate device tags" in the Verify tab.` });
  });
  return out;
}
const DEFAULT_IS_MCU = p => /arduino|esp32|pico|nucleo|stm32|attiny/i.test(String(p.type || ""));
export function buildDesignCheckMessages(schem, opts) {
  const o = opts || {};
  if (!schem || !Array.isArray(schem.parts)) return [];
  const nl = buildDesignNetlist(schem, o);
  const comps = nl.components;
  const isMcu = typeof o.isMcu === "function" ? o.isMcu : DEFAULT_IS_MCU;
  const limits = Array.isArray(o.limits) ? o.limits : SUPPLY_PIN_LIMITS;
  const conns = Array.isArray(schem.connections) ? schem.connections.filter(c => Array.isArray(c) && c[0] && c[1]) : [];
  const cx = createConnectivity(comps, conns, nl.getRoot);
  const aliasIds = (o.aliasDeviceIds && typeof o.aliasDeviceIds.has === "function") ? o.aliasDeviceIds : new Set();
  const out = conductorEndMessages(conns, nl.compById, aliasIds);
  comps.forEach(comp => out.push(...deviceConnectionMessages(comp, cx, isMcu)));
  nl.nets.filter(net => net.sources.length).forEach(net => out.push(...netSupplyMessages(net, nl.compById, limits)));
  if (typeof o.boardSpec === "function" && typeof o.mapPin === "function") comps.filter(c => isMcu(c.part)).forEach(comp => out.push(...flashPinMessages(comp, conns, o)));
  out.push(...duplicateTagMessages(comps));
  return out;
}

// Plan for renumbering duplicate device tags: [{ partId, from, to }]. The first device keeps its tag.
// "-K12" / "K12" -> { letters: "K", n: 12 }; anything else -> null.
const parseDeviceTag = code => { const m = String(code).match(/^-?([A-Za-z]+)(\d+)$/); return m ? { letters: m[1].toUpperCase(), n: Number(m[2]) } : null; };
const tagLetters = (code, q) => q ? q.letters : ((String(code).match(/^-?([A-Za-z]+)/) || [])[1] || "U").toUpperCase();
// Smallest number not yet used for these letters (reserved immediately).
function claimFreeNumber(used, letters) {
  const set = used[letters] || (used[letters] = new Set());
  let n = 1;
  while (set.has(n)) n++;
  set.add(n);
  return n;
}
export function planDeviceTagRenumber(parts, designator) {
  const des = typeof designator === "function" ? designator : defaultDesignator;
  const list = (parts || []).filter(p => p && p.id).map(p => { const d = des(p) || {}; return { p, code: String(d.local || d.code || "-" + p.id) }; }); // local tag: the parent prefix of a sub-assembly is added on display
  const used = Object.create(null);
  list.forEach(x => { const q = parseDeviceTag(x.code); if (q) (used[q.letters] || (used[q.letters] = new Set())).add(q.n); });
  const seen = new Set();
  const plan = [];
  list.forEach(x => {
    const k = x.code.toUpperCase();
    if (!seen.has(k)) { seen.add(k); return; }
    const letters = tagLetters(x.code, parseDeviceTag(x.code));
    const to = `-${letters}${claimFreeNumber(used, letters)}`;
    seen.add(to.toUpperCase());
    plan.push({ partId: x.p.id, from: x.code, to });
  });
  return plan;
}

// ------------------------------------------------------------------ IEC-G1: devices only on circuit pages
// A page with a `kind` (toc, cover, partslist, terminals, cables, abbrev, iolist) is a generated report page.
export const isCircuitPage = pg => !!pg && !pg.kind;
export function firstCircuitPageId(pages) {
  const list = Array.isArray(pages) ? pages : [];
  const pg = list.find(isCircuitPage) || list[0];
  return pg ? pg.id : "page_1";
}
// ERC-PAGE-001 (error): a device assigned to a report page (reports are generated; devices belong on circuit pages).
export function reportPageDeviceMessages(schem) {
  const pages = (schem && Array.isArray(schem.schemPages)) ? schem.schemPages : [];
  const report = new Map(pages.filter(pg => pg && pg.kind).map(pg => [pg.id, pg]));
  if (!report.size || !Array.isArray(schem.parts)) return [];
  const out = [];
  schem.parts.forEach(p => {
    const pid = p && (p.schemPageId || (p.attrs && p.attrs.schemPageId));
    const pg = pid && report.get(pid);
    if (!pg) return;
    out.push({ severity: "error", code: "ERC-PAGE-001", deviceTag: p.id,
      text: `Device ${p.id} is on report page "${pg.title || pg.id}" — report pages are generated; move it to a circuit page (Move to…).` });
  });
  return out;
}

// ------------------------------------------------------------------ IEC-G2: IEC 60445 conductor colours
const PE_PIN_RE = /^(PE|PEN)([._]\d+)?$/i;
const NEUTRAL_PIN_RE = /^N([._]\d+)?$/i;
// conductor index -> net root, plus which roots carry a PE / neutral connection point
function conductorNets(conns) {
  const uf = makeUnionFind();
  conns.forEach(c => uf.union(c[0], c[1]));
  const pe = new Set(), neutral = new Set();
  conns.forEach(c => [c[0], c[1]].forEach(ep => {
    const k = splitKey(ep);
    if (k && PE_PIN_RE.test(k.pin)) pe.add(uf.find(ep));
    if (k && NEUTRAL_PIN_RE.test(k.pin)) neutral.add(uf.find(ep));
  }));
  return { rootOf: c => uf.find(c[0]), pe, neutral };
}
// ERC-COL-001 (error): GNYE on a conductor that is not PE, or a PE conductor coded in another colour.
// ERC-COL-002 (info): BU on a conductor that is not the neutral although the design has a neutral (IEC 60445 6.2.2).
export function conductorColourMessages(schem) {
  const raw = (schem && Array.isArray(schem.connections)) ? schem.connections : [];
  const conns = raw.filter(c => Array.isArray(c) && c[0] && c[1]);
  if (!conns.length) return [];
  const nets = conductorNets(conns);
  const out = [];
  conns.forEach(c => {
    const code = String((c[4] && c[4].ccode) || "").trim().toUpperCase().replace(/[^A-Z]/g, "");
    if (!code) return;
    const root = nets.rootOf(c), isPe = nets.pe.has(root);
    const at = `${c[0]} ⇄ ${c[1]}`;
    if (code === "GNYE" && !isPe) out.push({ severity: "error", code: "ERC-COL-001", text: `Conductor ${at} is green-yellow (GNYE), which IEC 60445 reserves for the protective conductor PE.` });
    else if (isPe && code !== "GNYE") out.push({ severity: "error", code: "ERC-COL-001", text: `Conductor ${at} is part of PE but coded ${code} — the protective conductor must be green-yellow (GNYE, IEC 60445).` });
    else if (code === "BU" && nets.neutral.size && !nets.neutral.has(root)) out.push({ severity: "info", code: "ERC-COL-002", text: `Conductor ${at} is blue (BU) but is not the neutral N — IEC 60445 recommends BU for N when a neutral exists.` });
  });
  return out;
}

export const SIMIDE_GLOBALS = Object.freeze({
  simideIsCircuitPage: isCircuitPage,
  simideFirstCircuitPageId: firstCircuitPageId,
  simideReportPageDeviceMessages: reportPageDeviceMessages,
  simideConductorColourMessages: conductorColourMessages,
  simideBuildDesignNetlist: buildDesignNetlist,
  simideBuildDesignCheckMessages: buildDesignCheckMessages,
  simideDesignBomRows: bomRows,
  simideDesignBomCsv: bomCsv,
  simideDesignKicadNetlist: kicadNetlist,
  simideDesignSpiceNetlist: spiceNetlist,
  simidePlanDeviceTagRenumber: planDeviceTagRenumber,
  simideDesignPinClass: { isGroundPin, isSupplyInputPin, isOutputSupplyPin, isSourcePlusPin, voltsFromPinName, parseVolts },
  SIMIDE_SUPPLY_PIN_LIMITS: SUPPLY_PIN_LIMITS
});
